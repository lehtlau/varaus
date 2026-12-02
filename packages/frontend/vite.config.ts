import { lingui } from '@lingui/vite-plugin'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    // The router plugin must come before the React plugin
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    // Compiles .po catalogs on import and transforms the t`...` / <Trans> macros
    lingui({ macroTransform: true }),
  ],
  server: {
    // Forward API calls to the Spring Boot backend so the browser sees a single origin (no CORS).
    // Set API_URL to point at a backend on another host/port.
    proxy: {
      '/api': {
        target: process.env.API_URL ?? 'http://localhost:8080',
        changeOrigin: true,
        // Spring rejects requests whose Origin differs from the backend's own host as
        // "Invalid CORS request"; behind this proxy the call is same-origin, so drop it.
        configure: (proxy) => proxy.on('proxyReq', (req) => req.removeHeader('origin')),
      },
    },
  },
})
