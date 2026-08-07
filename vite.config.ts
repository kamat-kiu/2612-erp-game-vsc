import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/2608-erp-game-demo/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
})
