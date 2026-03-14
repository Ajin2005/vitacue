import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react()
  ],
  server: {
    host: true, // Listen on all local IPs
    allowedHosts: ['.trycloudflare.com', 'harmony-might-doctors-trees.trycloudflare.com', 'ready-collecting-mentor-watching.trycloudflare.com'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true
      }
    }
  }
})
