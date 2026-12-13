import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Tests unitaires : logique pure (validation, construction du mail) et handler API avec dépendances mockées.
export default defineConfig({
  // Vitest ne connaît pas les alias de Nuxt : on déclare #shared pour les imports de shared/
  resolve: {
    alias: {
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['test/unit/**/*.spec.ts'],
  },
})
