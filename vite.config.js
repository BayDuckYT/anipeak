// Build trigger: 2026-05-09 12:18
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), 'scraper', '.env'), override: false });

function adminApiPlugin() {
  const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://yrcrgkdikkaeccikdzvw.supabase.co';
  const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  async function getAdminAuthorizationStatus(sbAdmin, authorization) {
    const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return 401;
    const { data: authData, error: authError } = await sbAdmin.auth.getUser(accessToken);
    if (authError || !authData?.user) return 401;
    const { data: profile } = await sbAdmin.from('profiles').select('role').eq('id', authData.user.id).maybeSingle();
    return ['Baş Admin', 'Yönetici'].includes(profile?.role) ? 200 : 403;
  }

  return {
    name: 'admin-api-dev-server',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ? req.url.split('?')[0] : '';
        if (url === '/api/admin/change-password' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const { target_user_id, new_password } = JSON.parse(body || '{}');
              if (!target_user_id || !new_password || new_password.length < 6) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'target_user_id ve en az 6 karakterli new_password zorunludur.' }));
              }
              if (!SUPABASE_SERVICE_KEY) {
                res.statusCode = 503;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Yönetim servisi yapılandırılmadı.' }));
              }
              const { createClient } = await import('@supabase/supabase-js');
              const sbAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
              const authStatus = await getAdminAuthorizationStatus(sbAdmin, req.headers.authorization);
              if (authStatus !== 200) {
                res.statusCode = authStatus;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: authStatus === 401 ? 'Oturum doğrulanamadı.' : 'Bu işlem için yönetici yetkisi gerekiyor.' }));
              }
              const { data, error } = await sbAdmin.auth.admin.updateUserById(target_user_id, {
                password: new_password
              });
              if (error) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: error.message }));
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: true, user: data.user }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        if (url === '/api/admin/update-user' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              const { target_user_id, updates } = JSON.parse(body || '{}');
              if (!target_user_id || !updates) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'target_user_id ve updates zorunludur.' }));
              }
              if (!SUPABASE_SERVICE_KEY) {
                res.statusCode = 503;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Yönetim servisi yapılandırılmadı.' }));
              }
              const { createClient } = await import('@supabase/supabase-js');
              const sbAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
              const authStatus = await getAdminAuthorizationStatus(sbAdmin, req.headers.authorization);
              if (authStatus !== 200) {
                res.statusCode = authStatus;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: authStatus === 401 ? 'Oturum doğrulanamadı.' : 'Bu işlem için yönetici yetkisi gerekiyor.' }));
              }
              
              if (updates.email) {
                await sbAdmin.auth.admin.updateUserById(target_user_id, {
                  email: updates.email
                });
              }

              const { data, error } = await sbAdmin.from('profiles').update(updates).eq('id', target_user_id).select();
              if (error) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: error.message }));
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: true, data }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }

        next();
      });
    }
  };
}

// The production policy upgrades HTTP requests. Vite needs local HTTP/WebSockets.
function localDevCsp() {
  return {
    name: 'mahora-local-dev-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, tag =>
        tag.replace('upgrade-insecure-requests; block-all-mixed-content;', '')
          .replace("connect-src 'self'", "connect-src 'self' ws://localhost:* ws://127.0.0.1:*")
      );
    }
  };
}

export default defineConfig({
  plugins: [react(), adminApiPlugin(), localDevCsp()],

  esbuild: {
    drop: ['debugger'],
  },

  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        secure: false,
      },
    },
  },

  build: {
    target: 'esnext',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 2
      },
      mangle: {
        toplevel: true
      },
      format: {
        comments: false
      }
    },
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          const ext = assetInfo.name ? assetInfo.name.split('.').pop() : '';
          if (/png|jpe?g|svg|gif|webp/.test(ext)) return 'assets/i/[hash][extname]';
          if (/woff2?|ttf|eot/.test(ext)) return 'assets/f/[hash][extname]';
          if (ext === 'css') return 'assets/c/[hash][extname]';
          return 'assets/a/[hash][extname]';
        },
        chunkFileNames: 'assets/m/[hash].js',
        entryFileNames: 'assets/m/[hash].js',
        manualChunks(id) {
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/motion-dom') || id.includes('node_modules/motion-utils')) {
            return 'mp-motion';
          }
          if (id.includes('node_modules/@supabase')) {
            return 'mp-data';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'mp-icons';
          }
          if (id.includes('node_modules/react-easy-crop') || id.includes('node_modules/tslib')) {
            return 'mp-cropper';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'mp-runtime';
          }
          return undefined;
        },
      },
    },

    chunkSizeWarningLimit: 800,
    cssCodeSplit: true,

    // Source map production'da kapali (guvenlik + hiz)
    sourcemap: false,
  },

  // Bagimlilik on-paketleme optimizasyonu
  optimizeDeps: {
    entries: ['index.html'],
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'framer-motion',
      'lucide-react',
      '@supabase/supabase-js',
    ],
    // Cobe sadece talep edilince yüklensin
    exclude: ['cobe'],
  },
});
