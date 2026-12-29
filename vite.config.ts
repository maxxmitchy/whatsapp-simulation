import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'lucide-react',
      'zod',
      'clsx',
      'tailwind-merge',
      '@radix-ui/react-slot',
      'gifenc',
      'html2canvas',
      'mediabunny',
      'uuid',
      'three',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'three/examples/jsm/libs/meshopt_decoder.module.js',
      'three/examples/jsm/loaders/GLTFLoader.js',
      'three/examples/jsm/loaders/RGBELoader.js',
      'three/examples/jsm/postprocessing/EffectComposer.js',
      'three/examples/jsm/postprocessing/OutputPass.js',
      'three/examples/jsm/postprocessing/RenderPass.js',
      'three/examples/jsm/postprocessing/ShaderPass.js',
      'three/examples/jsm/postprocessing/UnrealBloomPass.js',
      'three/examples/jsm/utils/SkeletonUtils.js',
    ],
  },
  server: {
    // Set VITE_ALLOWED_HOSTS to a comma-separated list of trusted preview hostnames.
    // Leave unset locally so Vite's built-in host-header protection remains enabled.
    allowedHosts: (process.env.VITE_ALLOWED_HOSTS ?? '').split(',').map(host => host.trim()).filter(Boolean),
    hmr: process.env.DISABLE_HMR !== 'true' && !process.env.K_SERVICE,
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
  },
});
