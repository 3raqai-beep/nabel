import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets and public CMS snapshot into dist/ so root-relative
      // URLs and static hosts (like GitHub Pages) resolve all assets & content.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          // Copy public uploaded media into dist/uploads (never copies auth/messages)
          const dataUploads = path.resolve(__dirname, 'data/uploads');
          const distUploads = path.resolve(distDir, 'uploads');
          if (fs.existsSync(distDir) && fs.existsSync(dataUploads)) {
            fs.cpSync(dataUploads, distUploads, {recursive: true, force: true});
          }

          // Copy public cms-content.json snapshot for static fallback
          const cmsContent = path.resolve(__dirname, 'data/cms-content.json');
          const distDataDir = path.resolve(distDir, 'data');
          if (fs.existsSync(distDir) && fs.existsSync(cmsContent)) {
            fs.mkdirSync(distDataDir, {recursive: true});
            fs.copyFileSync(cmsContent, path.join(distDataDir, 'cms-content.json'));
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/')
            ) {
              return 'react-vendor';
            }
            if (id.includes('node_modules/motion/')) {
              return 'motion-vendor';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'icons';
            }
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
