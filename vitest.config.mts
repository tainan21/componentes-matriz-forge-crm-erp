import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: at('./apps/seumei/erp/src/$1') },
      { find: /^@matriz\/blocks\/charts$/, replacement: at('./packages/matrizlib/blocks/src/charts/index.ts') },
      { find: /^@matriz\/product-ui\/seumei-erp$/, replacement: at('./packages/matrizlib/product-ui/src/seumei-erp/index.ts') },
      { find: /^@matriz\/([a-z-]+)$/, replacement: at('./packages/matrizlib/$1/src/index.ts') },
    ],
  },
  test: { include: ['apps/**/*.test.ts', 'packages/**/*.test.ts'], environment: 'node' },
})
