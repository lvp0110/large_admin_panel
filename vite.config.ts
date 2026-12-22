import { defineConfig, loadEnv, type ProxyOptions } from 'vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage } from 'node:http'

function rewriteProxyCookies(proxyRes: IncomingMessage) {
  const raw = proxyRes.headers['set-cookie']
  if (!raw) return
  const cookies = Array.isArray(raw) ? raw : [raw]
  proxyRes.headers['set-cookie'] = cookies.map((cookie) =>
    cookie
      .replace(/;\s*Domain=[^;]*/gi, '')
      .replace(/;\s*Secure/gi, '')
      .replace(/;\s*SameSite=None/gi, '; SameSite=Lax'),
  )
}

function createProxy(target: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    secure: false,
    configure(proxy) {
      proxy.on('proxyRes', (proxyRes: IncomingMessage) => {
        rewriteProxyCookies(proxyRes)
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const upstreamTarget = env.UPSTREAM_TARGET || process.env.UPSTREAM_TARGET || 'http://localhost:3005'
  const proxy = createProxy(upstreamTarget)
  const proxyMap = {
    '/login': proxy,
    '/auth': proxy,
    '/crm': proxy,
    '/content': proxy,
    '/admin': proxy,
    '/api': proxy,
    '/commerce': proxy,
  }

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5176,
      strictPort: true,
      proxy: proxyMap,
    },
    preview: {
      host: '127.0.0.1',
      port: 5176,
      strictPort: true,
      proxy: proxyMap,
    },
  }
})
