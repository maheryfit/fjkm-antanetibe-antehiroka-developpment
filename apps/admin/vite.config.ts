import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: Number(env.ADMIN_PORT || 5173),
      strictPort: true,
      // Même origine en développement : les cookies SameSite=Strict fonctionnent (AUTH §3).
      proxy: { [env.VITE_API_BASE_PATH || '/api/v1']: { target: env.DEV_API_PROXY_TARGET || 'http://localhost:4000' } },
    },
  };
});
