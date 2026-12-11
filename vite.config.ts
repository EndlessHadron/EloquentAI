import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  build: {
    // Keeps media queries and syntax as broadly supported as the reference's own build.
    target: 'es2020',
    cssTarget: 'safari14',
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
})
