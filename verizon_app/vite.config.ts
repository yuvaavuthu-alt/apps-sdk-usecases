import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

// Fix for ES modules - get __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'assets',
    rollupOptions: {
      input: {
        'verizon-plans': resolve(__dirname, 'src/verizon-plans/index.tsx'),
        'verizon-stores': resolve(__dirname, 'src/verizon-stores/index.tsx'),
        'verizon-phones': resolve(__dirname, 'src/verizon-phones/index.tsx'),
        'verizon-coverage': resolve(__dirname, 'src/verizon-coverage/index.tsx'),
      },
    },
  },
  server: {
    cors: true,
    port: 5173,
  },
});
