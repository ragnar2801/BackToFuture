import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingleFile = process.env.SINGLE_FILE === '1';

export default defineConfig({
  plugins: isSingleFile ? [viteSingleFile()] : [cloudflare()],
  base: './',
  build: {
    outDir: isSingleFile ? 'dist-single' : 'dist',
    target: 'es2022',
  },
});
