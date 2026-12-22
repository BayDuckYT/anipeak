import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
};
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key + ':' + ip));
    const bucket = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    const { data: allowed, error: limitError } = await admin.rpc('mahora_login_attempt', { p_bucket: bucket });
    if (limitError || !allowed) return reply(429, { error: 'Too many attempts' });
    if (Number(req.headers.get('content-length') || 0) > 4096) return reply(400, { error: 'Invalid request' });
    const body = await req.json();
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || username.length > 100 || !password || password.length > 1024) return reply(401, { error: 'Invalid credentials' });
    const escaped = username.replace(/[\\%_]/g, '\\$&');
    const { data: profiles, error: lookupError } = await admin.from('profiles')
      .select('id,username').ilike('username', escaped).limit(2);
    if (lookupError || profiles?.length !== 1 || profiles[0].username.toLowerCase() !== username.toLowerCase()) return reply(401, { error: 'Invalid credentials' });
    const { data: account, error: accountError } = await admin.auth.admin.getUserById(profiles[0].id);
    if (accountError || !account.user?.email) return reply(401, { error: 'Invalid credentials' });
    const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signInWithPassword({ email: account.user.email, password });
    if (error || !data.session) return reply(401, { error: 'Invalid credentials' });
    return reply(200, { session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token } });
  } catch {
    return reply(400, { error: 'Invalid request' });
  }
});
