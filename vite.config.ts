import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/2612-erp-game-vsc/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
})
