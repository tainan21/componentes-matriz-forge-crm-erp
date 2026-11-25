import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

const config = [
  ...nextVitals,
  ...nextTs,
  { settings: { next: { rootDir: 'apps/seumei/erp' } } },
  {
    // `_name` marks a value that is intentionally ignored (destructured-out keys, unused tuple slots).
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  { ignores: ['**/.next/**', '**/.next-build/**', 'node_modules/**', '**/next-env.d.ts'] },
]

export default config
