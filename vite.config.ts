import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const upstreamTarget = env.UPSTREAM_TARGET || process.env.UPSTREAM_TARGET || 'http://localhost:3005'

  const proxy = {
    target: upstreamTarget,
    changeOrigin: true,
    secure: false,
  }

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5176,
      strictPort: true,
      proxy: {
        '/login': proxy,
        '/auth': proxy,
        '/crm': proxy,
        '/content': proxy,
        '/admin': proxy,
      },
    },
  }
})
