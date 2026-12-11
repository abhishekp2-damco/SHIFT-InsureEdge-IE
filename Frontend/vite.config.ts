import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_API_PROXY points /api at another API, so parallel worktree sessions can each run
// their own pair, e.g.: VITE_API_PROXY=http://localhost:5002 npm run dev -- --port 3002
const apiTarget = process.env.VITE_API_PROXY || 'http://localhost:5000';

export default defineConfig({
  plugins: [
    react(),
  ],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
