import React, { useState, useEffect, useRef, memo } from 'react';
import { supabase } from '../lib/supabaseClient';
import { trackActivity } from '../lib/achievementService';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext.jsx';
import { isLocalPreview } from '../lib/localPreview';
import { readLocalPreviewComments, readLocalPreviewLikes, removeLocalPreviewComment, saveLocalPreviewComment, toggleLocalPreviewLike } from '../lib/localPreviewComments';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Send, MessageSquare, Heart, Trash2, Clock, AlertTriangle, ChevronDown, ChevronUp, AtSign, Reply, Loader2 } from 'lucide-react';
import AnimeAvatar from './AnimeAvatar';
import UserBadges from './UserBadges';
import effectsData from '../data/effects.json';
import { getNameFontStyle, getCommentTextFontStyle } from '../data/nameFonts.js';

// ─── @Mention renderer ──────────────────────────────
function RenderText({ text, navigate }) {
  if (!text) return null;
  return text.split(/(@\w+)/g).map((p, i) =>
    p.startsWith('@') ? <span key={i} onClick={() => navigate(`/profil/${p.slice(1)}`)} className="text-blue-400 hover:text-blue-300 cursor-pointer font-bold hover:underline">{p}</span> : <span key={i}>{p}</span>
  );
}

// ─── Style helper ───────────────────────────────────
function getStyle(profile) {
  const isAdmin = ['Baş Admin', 'Yönetici', 'Admin Yardımcısı'].includes(profile?.role);
  const isAethe = profile?.active_plan_id === 'aethe';
  const isElite = profile?.is_elite;
  if (isAdmin || isAethe) return { name: 'text-violet-200 drop-shadow-[0_0_10px_rgba(167,139,250,0.45)] drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]', card: 'bg-violet-950/10 border border-violet-400/20', badge: 'bg-violet-400/10 border-violet-300/20 text-violet-200' };
  if (isElite) return { name: 'text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.8)] drop-shadow-[0_2px_2px_rgba(0,0,0,1)]', card: 'bg-amber-950/10 border border-amber-500/20', badge: 'bg-amber-500/20 border-amber-500/40 text-amber-300' };
  return { name: 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]', card: 'bg-card-navy/60 border border-white/5', badge: 'bg-white/5 border-white/10 text-slate-500' };
}

// ─── Color helper ───────────────────────────────────
function hexToRgba(hex, alpha) {
  if (!hex || hex === 'none') return undefined;
  if (hex.startsWith('rgba')) return hex;
  var r = parseInt(hex.slice(1, 3), 16),
      g = parseInt(hex.slice(3, 5), 16),
      b = parseInt(hex.slice(5, 7), 16);
  if (isNaN(r)) return hex;
  return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
}
function CommentSkeleton() {
  return (
    <div className="animate-pulse space-y-5">
      {[1,2,3].map(i => (
        <div key={i} className="bg-card-navy/60 border border-white/5 rounded-[2.5rem] p-6 flex gap-5">
          <div className="w-14 h-14 rounded-full bg-zinc-800" />
          <div className="flex-1 space-y-3">
            <div className="h-4 bg-zinc-800 rounded w-1/4" />
            <div className="h-3 bg-zinc-800 rounded w-3/4" />
            <div className="h-3 bg-zinc-800 rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function CommentNameplateBackdrop({ src, hue = 0, isReply = false }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [isNearViewport, setIsNearViewport] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => setIsNearViewport(entry.isIntersecting), { rootMargin: '120px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isNearViewport) video.play().catch(() => {});
    else video.pause();
  }, [isNearViewport, src]);

  return (
    <div ref={containerRef} aria-hidden="true" className={`absolute inset-0 z-0 pointer-events-none overflow-hidden ${isReply ? 'rounded-2xl' : 'rounded-[2.5rem]'}`}>
      <video
        ref={videoRef}
        src={isNearViewport ? src : undefined}
        autoPlay={isNearViewport}
        muted
        loop
        playsInline
        preload="none"
        className="absolute inset-0 h-full w-full object-fill opacity-75"
        style={{
          filter: `hue-rotate(${Number(hue) || 0}deg)`,
          objectFit: 'fill',
          objectPosition: 'center center'
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#090812]/45 via-[#090812]/28 to-[#090812]/45" />
    </div>
  );
}

export default function CommentSystem({ seriesId, chapterNum }) {
  const { user } = useAuth();
  const { series = [] } = useApp();
  const navigate = useNavigate();
  const requestSequence = useRef(0);
  const chapterWasProvided = chapterNum !== undefined && chapterNum !== null && String(chapterNum).trim() !== '';
  const parsedChapterNum = chapterWasProvided ? Number(chapterNum) : null;
  const hasChapterScope = chapterWasProvided && Number.isFinite(parsedChapterNum);
  const currentSeries = series.find((item) => String(item.id) === String(seriesId));
  const commentLink = currentSeries?.slug
    ? (hasChapterScope
      ? `/manga/${currentSeries.slug}/bolum-${parsedChapterNum}#comments-section`
      : `/manga/${currentSeries.slug}#comments-section`)
    : null;
  const scopeLabel = hasChapterScope ? `Bölüm ${parsedChapterNum} · ` : '';

  const createPersonalNotification = async (payload) => {
    try {
      const { error } = await supabase.from('notifications').insert([payload]);
      if (!error) return;
      if (!/column|schema cache/i.test(error.message || '')) throw error;
      const fallback = { ...payload };
      delete fallback.title;
      delete fallback.link;
      delete fallback.chapter_num;
      const { error: fallbackError } = await supabase.from('notifications').insert([fallback]);
      if (fallbackError) throw fallbackError;
    } catch (error) {
      console.warn('[Comments] Bildirim gönderilemedi:', error?.message || error);
    }
  };

  const [comments, setComments] = useState([]);
  const [sortMode, setSortMode] = useState('new');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = useState(new Set());
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [expandedReplies, setExpandedReplies] = useState(new Set());
  const [likedByMe, setLikedByMe] = useState(new Set());
  const [likeCounts, setLikeCounts] = useState({});
  const replyRef = useRef(null);

  // ─── FETCH ────────────────────────────────────────
  const fetchComments = async (showLoading = false) => {
    const requestId = ++requestSequence.current;
    if (showLoading) {
      setInitialLoading(true);
      setComments([]);
      setLikeCounts({});
      setLikedByMe(new Set());
    }
    try {
      const sid = parseInt(seriesId);
      if (isNaN(sid)) return;
      if (chapterWasProvided && !hasChapterScope) return;

      let q = supabase.from('comments').select('*').eq('series_id', sid).order('created_at', { ascending: false });
      if (hasChapterScope) q = q.eq('chapter_num', parsedChapterNum);
      else q = q.is('chapter_num', null);

      const { data: raw, error } = await q;
      if (requestId !== requestSequence.current) return;
      if (error && !isLocalPreview) { console.error('[C] fetch:', error); return; }

      // Profiles
      const remoteComments = raw || [];
      const localChapterScope = hasChapterScope ? parsedChapterNum : null;
      const localComments = isLocalPreview ? readLocalPreviewComments(sid, localChapterScope) : [];
      const uids = [...new Set(remoteComments.map(c => c.user_id).filter(Boolean))];
      let pMap = {};
      if (uids.length) {
        const { data: profiles } = await supabase.from('mahora_public_profiles').select('*').in('id', uids);
        pMap = (profiles || []).reduce((a, p) => ({ ...a, [p.id]: p }), {});
      }

      // Likes (safe)
      try {
        const { data: likes } = remoteComments.length
          ? await supabase.from('comment_likes').select('comment_id, user_id').in('comment_id', remoteComments.map(c => c.id))
          : { data: [] };
        if (requestId !== requestSequence.current) return;
        const cnt = {}, my = new Set();
        (likes || []).forEach(l => {
          cnt[l.comment_id] = (cnt[l.comment_id] || 0) + 1;
          if (!isLocalPreview && user?.id === l.user_id) my.add(l.comment_id);
        });
        if (isLocalPreview) {
          const localLikeIds = readLocalPreviewLikes(sid, localChapterScope, user?.id);
          localLikeIds.forEach(id => { cnt[id] = (cnt[id] || 0) + 1; my.add(id); });
        }
        setLikeCounts(cnt);
        setLikedByMe(my);
      } catch(e) { /* table may not exist yet */ }
      if (requestId !== requestSequence.current) return;

      setComments([
        ...remoteComments.map(c => ({ ...c, _profile: pMap[c.user_id] || null })),
        ...localComments.map(c => ({ ...c, _profile: c._profile || { username: c.username, avatar_url: c.avatar_url } }))
      ]);
    } catch (err) { console.error('[C]:', err); }
    finally { if (requestId === requestSequence.current) setInitialLoading(false); }
  };

  useEffect(() => {
    fetchComments(true);
    return () => { requestSequence.current += 1; };
  }, [seriesId, chapterNum]);

  // ─── SUBMIT ───────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !text.trim()) return;
    setSubmitting(true);
    try {
      const p = { user_id: user.id, username: user.username || 'Gezgin', avatar_url: user.avatar_url || '', text: text.trim(), series_id: parseInt(seriesId), chapter_num: hasChapterScope ? parsedChapterNum : null, is_spoiler: isSpoiler };
      if (isLocalPreview) {
        const comment = { ...p, id: `preview-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, created_at: new Date().toISOString(), _profile: user };
        saveLocalPreviewComment(seriesId, hasChapterScope ? parsedChapterNum : null, comment);
        setComments(current => [comment, ...current]);
        setText(''); setIsSpoiler(false);
        return;
      }
      const { data: ins, error } = await supabase.from('comments').insert([p]).select();
      if (error) throw error;
      trackActivity(user.id, 'comment');
      if (ins?.[0]) processMentions(ins[0]);
      setText(''); setIsSpoiler(false);
      setTimeout(() => fetchComments(), 300);
    } catch (err) { alert('Hata: ' + err.message); }
    finally { setSubmitting(false); }
  };

  // ─── REPLY (Instagram-style: all replies go under ROOT comment) ─
  const getRootParentId = (comment) => {
    // If this comment is already a reply, find its root parent
    if (comment.parent_id) return comment.parent_id;
    return comment.id;
  };

  const handleReply = async (targetComment) => {
    if (!user || !replyText.trim()) return;
    setSubmitting(true);
    try {
      const rootId = getRootParentId(targetComment);
      const p = { user_id: user.id, username: user.username || 'Gezgin', avatar_url: user.avatar_url || '', text: replyText.trim(), series_id: parseInt(seriesId), chapter_num: hasChapterScope ? parsedChapterNum : null, parent_id: rootId, is_spoiler: false };
      if (isLocalPreview) {
        const reply = { ...p, id: `preview-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, created_at: new Date().toISOString(), _profile: user };
        saveLocalPreviewComment(seriesId, hasChapterScope ? parsedChapterNum : null, reply);
        setComments(current => [reply, ...current]);
        setReplyText(''); setReplyingTo(null);
        setExpandedReplies(prev => new Set([...prev, rootId]));
        return;
      }
      const { data: ins, error } = await supabase.from('comments').insert([p]).select();
      if (error) throw error;
      trackActivity(user.id, 'comment');
      // Notify the person being replied to
      if (targetComment.user_id && targetComment.user_id !== user.id) {
        void createPersonalNotification({
          user_id: targetComment.user_id,
          from_user_id: user.id,
          from_username: user.username,
          type: 'reply',
          title: `${scopeLabel}Yorumuna yanıt geldi`,
          comment_id: targetComment.id,
          series_id: parseInt(seriesId),
          chapter_num: hasChapterScope ? parsedChapterNum : null,
          link: commentLink,
          message: `${user.username} yorumuna yanıt verdi`,
        });
      }
      if (ins?.[0]) processMentions(ins[0]);
      setReplyText(''); setReplyingTo(null);
      setExpandedReplies(prev => new Set([...prev, rootId]));
      setTimeout(() => fetchComments(), 300);
    } catch (err) { alert('Hata: ' + err.message); }
    finally { setSubmitting(false); }
  };

  // ─── MENTIONS ─────────────────────────────────────
  const processMentions = async (comment) => {
    const mentions = (comment.text || '').match(/@(\w+)/g);
    if (!mentions) return;
    for (const m of [...new Set(mentions.map(x => x.slice(1)))]) {
      if (m.toLocaleLowerCase('tr-TR') === String(user.username || '').toLocaleLowerCase('tr-TR')) continue;
      const { data } = await supabase.from('profiles').select('id').eq('username', m).limit(1);
      if (data?.[0]) {
        void createPersonalNotification({
          user_id: data[0].id,
          from_user_id: user.id,
          from_username: user.username,
          type: 'mention',
          title: `${scopeLabel}Bir yorumda etiketlendin`,
          comment_id: comment.id,
          series_id: parseInt(seriesId),
          chapter_num: hasChapterScope ? parsedChapterNum : null,
          link: commentLink,
          message: `${user.username} seni etiketledi`,
        });
      }
    }
  };

  // ─── LIKE TOGGLE ──────────────────────────────────
  const toggleLike = async (cid) => {
    if (!user) return;
    const liked = likedByMe.has(cid);
    if (isLocalPreview) {
      try {
        const nowLiked = toggleLocalPreviewLike(seriesId, chapterNum, user.id, cid);
        setLikedByMe(p => { const n = new Set(p); nowLiked ? n.add(cid) : n.delete(cid); return n; });
        setLikeCounts(p => ({ ...p, [cid]: Math.max(0, (p[cid] || 0) + (nowLiked ? 1 : -1)) }));
      } catch (err) { console.error('[PREVIEW LIKE]', err); }
      return;
    }
    setLikedByMe(p => { const n = new Set(p); liked ? n.delete(cid) : n.add(cid); return n; });
    setLikeCounts(p => ({ ...p, [cid]: (p[cid] || 0) + (liked ? -1 : 1) }));
    try {
      if (liked) {
        const { error } = await supabase.from('comment_likes').delete().eq('user_id', user.id).eq('comment_id', cid);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('comment_likes').insert([{ user_id: user.id, comment_id: cid }]);
        if (error) throw error;
        trackActivity(user.id, 'like');
        const target = comments.find((comment) => String(comment.id) === String(cid));
        if (target?.user_id && target.user_id !== user.id) {
          void createPersonalNotification({
            user_id: target.user_id,
            from_user_id: user.id,
            from_username: user.username,
            type: 'like',
            title: `${scopeLabel}Yorumun beğenildi`,
            comment_id: target.id,
            series_id: parseInt(seriesId),
            chapter_num: hasChapterScope ? parsedChapterNum : null,
            link: commentLink,
            message: `${user.username} yorumunu beğendi`,
          });
        }
      }
    } catch(e) { /* revert */ setLikedByMe(p => { const n = new Set(p); liked ? n.add(cid) : n.delete(cid); return n; }); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Bu yorumu silmek istiyor musun?')) return;
    try {
      if (isLocalPreview) {
        const removed = removeLocalPreviewComment(seriesId, chapterNum, id);
        setComments(current => current.filter(comment => !removed.has(comment.id)));
        setLikeCounts(current => Object.fromEntries(Object.entries(current).filter(([commentId]) => !removed.has(commentId))));
        setLikedByMe(current => new Set([...current].filter(commentId => !removed.has(commentId))));
        return;
      }
      const { error } = await supabase.from('comments').delete().eq('id', id);
      if (error) throw error;
      fetchComments();
    } catch (err) {
      console.error('[DELETE]', err);
      alert('Yorum silinemedi: ' + err.message);
    }
  };

  const handleMuteUser = async (targetUserId, targetUsername) => {
    if (isLocalPreview) {
      alert('Susturma işlemi yalnızca canlı sitede kullanılabilir.');
      return;
    }
    if (!window.confirm(`${targetUsername} kullanıcısını 24 saat susturmak istediğinize emin misiniz?`)) return;
    try {
      const { error } = await supabase.from('profiles').update({
        muted_until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        mute_reason: 'Moderatör tarafından yorum kuralları ihlali sebebiyle susturuldu.'
      }).eq('id', targetUserId);
      if (error) throw error;
      alert(`${targetUsername} başarıyla 24 saat susturuldu.`);
      await supabase.from('notifications').insert([{ user_id: targetUserId, from_user_id: user.id, from_username: user.username, type: 'system', message: `Yorum kurallarını ihlal ettiğiniz için 24 saat susturuldunuz.` }]).catch(() => {});
    } catch (err) {
      alert('Susturma başarısız: ' + err.message);
    }
  };

  // ─── DERIVED DATA ─────────────────────────────────
  const topLevel = comments.filter(c => !c.parent_id).sort((a, b) =>
    (sortMode === 'liked' ? (likeCounts[b.id] || 0) - (likeCounts[a.id] || 0) : 0)
    || new Date(b.created_at) - new Date(a.created_at));
  const repliesOf = {};
  comments.filter(c => c.parent_id).forEach(c => { (repliesOf[c.parent_id] = repliesOf[c.parent_id] || []).push(c); });
  Object.values(repliesOf).forEach(a => a.sort((x, y) => new Date(x.created_at) - new Date(y.created_at)));

  // ─── RENDER SINGLE COMMENT ────────────────────────
  const renderComment = (comment, isReply = false) => {
    const prof = comment._profile;
    const mix = prof?.active_mix || {};
    const s = getStyle(prof);
    const isOwner = user?.id === comment.user_id;
    const replies = repliesOf[comment.id] || [];
    const expanded = expandedReplies.has(comment.id);
    const liked = likedByMe.has(comment.id);
    const lc = likeCounts[comment.id] || 0;
    const isAethe = prof?.active_plan_id === 'aethe';
    const hasCustomColor = mix.commentColor && mix.commentColor !== 'none';
    const nameplateFile = typeof mix.nameplate === 'string' && mix.nameplate !== 'none'
      ? mix.nameplate.replace(/^nameplate_/, '')
      : '';

    // Keep the Aethe card accent subtle so the nameplate stays readable.
    const aetheStyle = isAethe ? {
      boxShadow: '0 0 20px rgba(139,92,246,0.18), inset 0 0 15px rgba(139,92,246,0.06)',
      borderColor: 'rgba(167,139,250,0.32)',
      backgroundColor: 'rgba(27, 20, 48, 0.34)'
    } : {};

    const customColorStyle = hasCustomColor ? { 
      backgroundColor: hexToRgba(mix.commentColor, 0.08), 
      borderColor: hexToRgba(mix.commentColor, 0.2),
      ...(isAethe ? {
        boxShadow: `0 0 20px ${hexToRgba(mix.commentColor, 0.4)}, inset 0 0 15px ${hexToRgba(mix.commentColor, 0.1)}`
      } : {})
    } : {};

    const combinedStyle = isReply ? {} : { ...aetheStyle, ...customColorStyle };
    const nameFont = getNameFontStyle(
      mix,
      mix.nametag && mix.nametag !== 'none'
        ? { backgroundImage: `url(${effectsData.find(e => e.id === mix.nametag)?.url})`, filter: `hue-rotate(${mix.hue || 0}deg)` }
        : {}
    );
    const commentBodyFont = getCommentTextFontStyle(mix);

    return (
      <div key={comment.id} style={combinedStyle} className={`relative transition-all duration-300 mt-2 ${isReply ? 'rounded-2xl' : 'rounded-[2.5rem] shadow-2xl'} w-full group ${isReply ? 'bg-white/[0.02] border border-white/5' : (!mix.commentColor || mix.commentColor === 'none' ? s.card : '')}`}>
        {/* Equipped nameplates fill the comment card while preserving text contrast. */}
        {nameplateFile && (
          <CommentNameplateBackdrop
            src={`/nameplates/${nameplateFile}`}
            hue={mix.nameplateHue}
            isReply={isReply}
          />
        )}

        <div className={`relative z-10 ${isReply ? 'p-4' : 'p-6'} flex gap-4 items-start`}>
          <div className="shrink-0 cursor-pointer" onClick={() => navigate(`/profil/${prof?.username || comment.username}`)}>
            <AnimeAvatar src={prof?.avatar_url || comment.avatar_url} effect={mix.avatar ? effectsData.find(e => e.id === mix.avatar) : null} size={isReply ? 'w-10 h-10' : 'w-14 h-14'} forcePlay={true} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span 
                    onClick={() => navigate(`/profil/${prof?.username || comment.username}`)} 
                    className={`font-black ${isReply ? 'text-sm' : 'text-lg md:text-xl'} italic tracking-tight uppercase truncate cursor-pointer hover:underline ${s.name} ${mix.nametag && mix.nametag !== 'none' ? 'name-effect-text' : ''} ${nameFont.className}`}
                    style={nameFont.style}
                  >
                    {prof?.username || comment.username || 'Gezgin'}
                  </span>
                  <UserBadges user={prof || comment} showCrown={true} iconSize={isReply ? 20 : 42} />
                  <div className={`px-3 py-1 rounded-xl border text-[9px] md:text-[10px] font-black uppercase tracking-widest ${s.badge}`}>
                    {prof?.role === 'Moderatör' ? `Moderatör · ${prof?.rank || 'Çaylak'}` :
                     (prof?.is_elite && !(prof?.rank || '').toLowerCase().includes('elite')) ? `Elite ${prof?.rank || 'Çaylak'}` :
                     prof?.rank || 'Çaylak'}
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Clock size={10} className="text-slate-400" />
                  <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{new Date(comment.created_at).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                {(!isOwner && ['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Moderatör'].includes(user?.role) && !['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Moderatör'].includes(prof?.role)) && (
                  <button onClick={() => handleMuteUser(comment.user_id, prof?.username || comment.username)} title="Sustur (24 Saat)" className="p-2 text-slate-400 hover:text-orange-500 rounded-xl transition-all">
                    <AlertTriangle size={13} />
                  </button>
                )}
                {(isOwner || ['Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Moderatör'].includes(user?.role)) && (
                  <button onClick={() => handleDelete(comment.id)} title="Yorumu Sil" className="p-2 text-slate-400 hover:text-red-500 rounded-xl transition-all">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Text */}
            <div className="relative mt-3">
              <p
                className={`text-slate-200 ${isReply ? 'text-sm' : 'text-[15px] md:text-base'} leading-relaxed font-medium whitespace-pre-wrap ${commentBodyFont.className} ${comment.is_spoiler && !revealedSpoilers.has(comment.id) ? 'blur-2xl opacity-5 select-none' : ''}`}
                style={commentBodyFont.style}
              >
                <RenderText text={comment.text} navigate={navigate} />
              </p>
              {comment.is_spoiler && !revealedSpoilers.has(comment.id) && (
                <div onClick={() => setRevealedSpoilers(p => new Set([...p, comment.id]))} className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/40 backdrop-blur-3xl cursor-pointer rounded-2xl border border-red-500/20">
                  <AlertTriangle size={18} className="text-red-500 mb-1 animate-bounce" />
                  <span className="text-[8px] font-black text-white uppercase tracking-widest">SPOILER - DOKUN</span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-5 mt-3 pt-3 border-t border-white/5">
              <button onClick={() => toggleLike(comment.id)} className={`group flex items-center gap-1.5 transition-all ${liked ? 'text-red-500' : 'text-slate-500 hover:text-red-400'}`}>
                <Heart size={isReply ? 14 : 16} className={`transition-transform group-hover:scale-125 ${liked ? 'fill-red-500' : ''}`} />
                {lc > 0 && <span className="text-[10px] font-black">{lc}</span>}
              </button>
              {user && (
                <button onClick={() => {
                  const targetName = prof?.username || comment.username || '';
                  setReplyingTo(comment);
                  setReplyText(targetName ? `@${targetName} ` : '');
                  setTimeout(() => replyRef.current?.focus(), 50);
                }} className={`flex items-center gap-1.5 text-slate-500 hover:text-white transition-all ${isReply ? 'text-[9px]' : 'text-[10px]'} font-black uppercase tracking-widest`}>
                  <Reply size={isReply ? 14 : 16} /> Yanıtla
                </button>
              )}
            </div>

            {/* Replies expand */}
            {!isReply && replies.length > 0 && (
              <div className="mt-4">
                <button onClick={() => setExpandedReplies(p => { const n = new Set(p); n.has(comment.id) ? n.delete(comment.id) : n.add(comment.id); return n; })} className="flex items-center gap-2 text-slate-500 hover:text-purple-400 transition-all text-[10px] font-black uppercase tracking-widest mb-3">
                  <div className="w-8 h-[1px] bg-slate-700" />
                  {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  {expanded ? 'Gizle' : `${replies.length} yanıt`}
                </button>
                {expanded && (
                  <div className="space-y-3 pl-4 border-l-2 border-purple-500/20">
                    {replies.map(r => renderComment(r, true))}
                  </div>
                )}
              </div>
            )}

            {/* Reply input — OUTSIDE CommentCard to prevent re-render flicker */}
            {replyingTo?.id === comment.id && (
              <div className="mt-4 flex gap-3 items-start" onClick={e => e.stopPropagation()}>
                <AnimeAvatar src={user?.avatar_url} size="w-8 h-8" />
                <div className="flex-1">
                  <input
                    ref={replyRef}
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleReply(replyingTo); } }}
                    placeholder="Yanıtını yaz..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-xs font-medium focus:outline-none focus:border-purple-500/50"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <button onClick={() => { setReplyingTo(null); setReplyText(''); }} className="px-3 py-1.5 text-[9px] font-black text-slate-500 uppercase tracking-widest hover:text-white">İptal</button>
                    <button onClick={() => handleReply(replyingTo)} disabled={submitting || !replyText.trim()} className="px-5 py-1.5 bg-purple-600 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-purple-500 disabled:opacity-40 flex items-center gap-2">
                      <Send size={11} /> Yanıtla
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );

  };

  // ─── MAIN ─────────────────────────────────────────
  return (
    <div className="mp-comments w-full space-y-6 py-8">
      {/* Header */}
      <div className="flex items-center gap-5">
        <div className="w-14 h-14 rounded-[1.5rem] bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-white shadow-2xl shadow-purple-500/20">
          <MessageSquare size={28} />
        </div>
        <div>
          <h2 className="mp-comments-title">{hasChapterScope ? `Bölüm ${parsedChapterNum} yorumları` : 'Seri yorumları'}</h2>
          <div className="flex items-center gap-2 mt-0.5">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.2em]">{topLevel.length} YORUM</p>
          </div>
        </div>
      </div>

      {/* Input */}
      {user ? (
        user.isMuted ? (
          <div className="glass p-10 rounded-[2.5rem] text-center border border-red-500/20 bg-red-500/5">
            <AlertTriangle size={48} className="mx-auto mb-4 text-red-500 animate-pulse" />
            <h3 className="text-red-400 font-black text-xl uppercase tracking-widest mb-2">Yorum Yapma Engeli</h3>
            <p className="text-slate-400 text-sm font-medium">Hesabınız geçici olarak susturulmuştur. Lütfen kurallara dikkat edin.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="relative group">
            {isLocalPreview && <p className="mb-3 px-1 text-xs font-medium text-purple-200/80">Yerel önizleme: yorum, yanıt ve beğeniler yalnızca bu tarayıcıda saklanır.</p>}
            <div className="absolute -inset-0.5 bg-gradient-to-r from-purple-600/50 to-blue-600/50 rounded-[2.5rem] blur opacity-20 group-hover:opacity-40 transition-opacity duration-500" />
            <div className="relative glass p-6 md:p-8 rounded-[2.5rem] border border-white/5 space-y-5">
              <div className="flex gap-5 items-start">
                <div className="shrink-0">
                  <AnimeAvatar src={user.avatar_url} effect={user.active_mix?.avatar ? effectsData.find(e => e.id === user.active_mix.avatar) : null} size="w-12 h-12" />
                </div>
                <textarea value={text} onChange={e => setText(e.target.value)} maxLength={3000} aria-label="Yorumun" placeholder="Düşüncelerini paylaş... (@kullanıcı ile etiketle)" className="flex-1 bg-white/5 border border-white/5 rounded-2xl p-4 text-white text-sm font-medium focus:outline-none focus:border-purple-500/50 min-h-[100px] transition-all resize-none" />
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-white/5">
                <div className="flex items-center gap-3">
                  <button type="button" aria-pressed={isSpoiler} onClick={() => setIsSpoiler(!isSpoiler)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${isSpoiler ? 'bg-red-500 text-white' : 'bg-white/5 text-slate-500 hover:text-white border border-white/5'}`}>
                    <AlertTriangle size={13} /> {isSpoiler ? 'SPOILER AKTİF' : 'SPOILER'}
                  </button>
                  <span className="text-slate-400 text-[9px] font-bold flex items-center gap-1"><AtSign size={12} />etiketle</span>
                </div>
                <button type="submit" disabled={submitting || !text.trim()} className="flex items-center gap-2 px-8 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg disabled:opacity-40">
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <><Send size={13} /> GÖNDER</>}
                </button>
              </div>
            </div>
          </form>
        )
      ) : (
        <div className="glass p-10 rounded-[2.5rem] text-center border border-dashed border-white/10">
          <p className="text-slate-500 text-sm font-black uppercase tracking-widest">Tartışmaya katılmak için giriş yap.</p>
        </div>
      )}

      {/* Comments */}
      <div className="mp-comments-sort"><label htmlFor="comment-sort">Sıralama</label>
        <select id="comment-sort" value={sortMode} onChange={e => setSortMode(e.target.value)}>
          <option value="new">En yeni</option><option value="liked">En çok beğenilen</option>
        </select>
      </div>
      <div className="flex flex-col gap-5">
        {initialLoading ? (
          <CommentSkeleton />
        ) : topLevel.length > 0 ? (
          topLevel.map(c => renderComment(c))
        ) : (
          <div className="text-center py-20 opacity-20 flex flex-col items-center">
            <MessageSquare size={56} className="mb-3 text-slate-500" />
            <p className="text-xs font-black uppercase tracking-[0.3em] text-slate-400">İlk tartışmayı sen başlat!</p>
          </div>
        )}
      </div>
    </div>
  );
}
