import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const apiProxy = (target) => ({
  '/api': {
    target,
    changeOrigin: true,
  },
})

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Wajib sama dengan port uvicorn (biasanya --port 8000). Jika pakai port lain, set VITE_API_PROXY_TARGET di .env.local
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000'

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: apiProxy(proxyTarget),
    },
    preview: {
      port: 5173,
      proxy: apiProxy(proxyTarget),
    },
  }
})
