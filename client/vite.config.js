import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: Number(env.CLIENT_PORT || 4782),
      proxy: {
        '/api': `http://localhost:${env.PORT || 4781}`,
        '/uploads': `http://localhost:${env.PORT || 4781}`
      }
    }
  };
});
