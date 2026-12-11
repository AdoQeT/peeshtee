import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/database'],
          'vendor-icons': ['lucide-react'],
          'vendor-confetti': ['canvas-confetti']
        }
      }
    }
  },
  server: {
    port: 5173,
    host: true,
    watch: {
      // Large archives/backups dropped into the repo folder must never be watched:
      // a locked .rar/.zip makes chokidar crash the dev server with EBUSY.
      ignored: ['**/*.rar', '**/*.zip', '**/*.7z', '**/*.bak', '**/dist/**']
    }
  }
})
