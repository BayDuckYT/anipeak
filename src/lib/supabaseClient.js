import { isLocalPreview } from './localPreview.js';
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://yrcrgkdikkaeccikdzvw.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_hic5fR71xFLQ4TE7ycVBXQ_xdQHkJGO'

// [KOZMİK TEŞHİS]
if (typeof window !== 'undefined') {
  window.__SUPABASE_DEBUG__ = {
    url: supabaseUrl.slice(0, 15) + '...',
    domain: window.location.hostname
  };
}

// Güvenli istemci oluşturma (Değişkenler eksik olsa bile uygulamayı çökertmemesi için)
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co', 
  supabaseAnonKey || 'placeholder', 
  {
    global: {
      fetch: (input, init) => {
        const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
        const url = new URL(input instanceof Request ? input.url : String(input), supabaseUrl);
        const authRequest = url.origin === new URL(supabaseUrl).origin && method === 'POST' && (
          (url.pathname === '/auth/v1/token' && ['password', 'refresh_token', 'pkce'].includes(url.searchParams.get('grant_type'))) ||
          url.pathname === '/auth/v1/logout' ||
          url.pathname === '/functions/v1/username-login'
        );
        const readOnlyRpc = url.origin === new URL(supabaseUrl).origin && method === 'POST'
          && ['/rest/v1/rpc/mahora_my_profile', '/rest/v1/rpc/mahora_admin_profiles'].includes(url.pathname);
        if (isLocalPreview && !authRequest && !readOnlyRpc && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
          return Promise.resolve(new Response(JSON.stringify({
            message: 'Yerel önizleme salt okunur.',
            code: 'LOCAL_PREVIEW_READ_ONLY',
            details: null,
            hint: null,
          }), {
            status: 403,
            statusText: 'Forbidden',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }));
        }
        return fetch(input, init);
      }
    },
    auth: {
      // The local preview blocks app data writes, but auth still needs to
      // survive a refresh and support OAuth callbacks like the live site.
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== 'undefined' ? window.localStorage : undefined
    }
  }
)
