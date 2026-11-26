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
  {
    // Every <img> left in the code renders a user asset (logo, product photo, hero) that the v4
    // contract allows as an inline `data:` URL or any https host. next/image cannot optimize data
    // URLs nor unknown hosts, so the rule only adds noise. The design system is framework-agnostic.
    files: ['packages/matrizlib/**', 'apps/matrizlib/**', 'apps/seumei/erp/src/screens/**'],
    rules: { '@next/next/no-img-element': 'off' },
  },
  { ignores: ['**/.next/**', '**/.next-build/**', 'node_modules/**', '**/next-env.d.ts'] },
]

export default config
