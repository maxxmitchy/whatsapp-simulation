import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'zod', 'clsx', 'tailwind-merge'],
  },
  server: {
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true' && !process.env.K_SERVICE,
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
  },
});
