import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE');
  const supabaseUrl = env.VITE_SUPABASE_URL;

  return {
    plugins: [react()],
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
    server: {
      // Dev-only: browser calls same-origin `/functions/v1/...` so no CORS preflight to Supabase.
      // Production still uses full `VITE_SUPABASE_URL` in `selfdecode.ts`.
      proxy: supabaseUrl
        ? {
            '/functions/v1/selfdecode-proxy': {
              target: supabaseUrl,
              changeOrigin: true,
              secure: true,
            },
          }
        : undefined,
    },
  };
});
