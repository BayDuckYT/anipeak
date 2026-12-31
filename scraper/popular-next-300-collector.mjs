import axios from 'axios';
import * as cheerio from 'cheerio';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

dotenv.config();
const normalize = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g,'i').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const csvQuote = (s) => `"${String(s).replaceAll('"','""')}"`;
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const {data:rows,error}=await db.from('series').select('title');
if(error) throw error;
const exclude=new Set((rows||[]).map(x=>normalize(x.title)));
const prior=await fs.readFile('popular-100-manifest.csv','utf8');
for(const line of prior.split(/\r?\n/).slice(1)) { const m=line.match(/^\s*"?\d+"?,"[^"]*","((?:[^"]|"")*)","((?:[^"]|"")*)"\s*$/); if(m){exclude.add(normalize(m[1].replaceAll('""','"'))); exclude.add(m[2].replaceAll('""','"'));} }
const chosen=[],seen=new Set();
for(let page=1;page<=30 && chosen.length<300;page++) {
 const response=await axios.get(`https://trmanga.com/webtoon-listesi?page=${page}`,{timeout:30000,headers:{'User-Agent':'Mozilla/5.0 (compatible; MahoraPeakCatalogCheck/1.0)'}});
 const $=cheerio.load(response.data);
 $('a[href*="/webtoon/"]').each((_,a)=>{
  const href=$(a).attr('href')||''; let u;
  try{u=new URL(href,'https://trmanga.com')}catch{return}
  const parts=u.pathname.split('/').filter(Boolean);
  if(parts.length!==2 || parts[0]!=='webtoon') return;
  const slug=parts[1]; if(!slug || slug==='listesi') return;
  const title=($(a).attr('title')||$(a).find('img').attr('alt')||$(a).find('span').first().text()||$(a).text()).trim().replace(/\s+/g,' ');
  const key=normalize(title),url=u.href.split('?')[0];
  if(!key || !title || seen.has(url)||exclude.has(key)) return;
  seen.add(url); exclude.add(key);
  chosen.push({rank:chosen.length+1,source:'trmanga',title,url});
 });
 await new Promise(r=>setTimeout(r,300));
}
if(chosen.length<300) throw new Error(`Yalnızca ${chosen.length} yeni/popüler seri bulunabildi; eksik manifest yazılmadı.`);
const selected=chosen.slice(0,300);
await fs.writeFile('popular-next-300-manifest.csv',['rank,source,title,url',...selected.map(x=>`${x.rank},${csvQuote(x.source)},${csvQuote(x.title)},${csvQuote(x.url)}`)].join('\n'),'utf8');
await fs.writeFile('popular-next-300-trmanga.txt',selected.map(x=>x.url).join('\n')+'\n','utf8');
console.log(JSON.stringify({databaseTitles:rows?.length||0,found:selected.length,first:selected.slice(0,5),last:selected.slice(-3)},null,2));
