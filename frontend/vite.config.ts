/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Vitest vacía los .css por defecto, también con ?raw: los tests del tema leen index.css, así que ese se carga.
  test: { css: { include: [/index\.css/] } },
  server: {
    // El navegador le pide /api (y las fotos y las banderas históricas) a Vite y Vite se lo reenvía a Django:
    // mismo origen, sin CORS.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/media': 'http://127.0.0.1:8000',
      '/banderas-historicas': 'http://127.0.0.1:8000',
    },
  },
})
