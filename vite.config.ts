import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // kokoro-js's default export is the Node entry; CraftOS must use its browser bundle.
      'kokoro-js': resolve(projectRoot, 'node_modules/kokoro-js/dist/kokoro.web.js')
    }
  },
  build: { target: 'es2022' }
});
