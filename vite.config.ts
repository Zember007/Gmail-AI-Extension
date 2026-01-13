import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { copyFileSync, existsSync } from 'fs'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'copy-manifest',
      writeBundle() {
        // Копируем manifest.json в dist
        const manifestPath = resolve(__dirname, 'manifest.json');
        const distPath = resolve(__dirname, 'dist/manifest.json');
        
        if (existsSync(manifestPath)) {
          copyFileSync(manifestPath, distPath);
          console.log('✅ manifest.json скопирован в dist/');
        }
      }
    }
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/popup.html'),
        content: resolve(__dirname, 'src/content.ts'),
        background: resolve(__dirname, 'src/background.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          return chunkInfo.name === 'popup' ? 'src/popup/[name].js' : '[name].js'
        },
        chunkFileNames: '[name].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith('.html')) {
            return 'src/popup/[name].[ext]'
          }
          return '[name].[ext]'
        },
        inlineDynamicImports: false
      }
    }
  },
  define: {
    global: 'globalThis',
  }
})
