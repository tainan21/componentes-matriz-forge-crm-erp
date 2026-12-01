import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Lab root: packages/matrizlib lives two levels above the app, like platform/packages in Matriz2027. */
const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')

// `next dev apps/seumei/erp` only reads .env files from the app folder, but integrations
// (Stripe, etc.) write theirs to the repo root. Load them without overriding real env vars.
for (const file of ['.env.development.local', '.env.local', '.env']) {
  const full = path.join(workspaceRoot, file)
  if (!fs.existsSync(full)) continue
  for (const line of fs.readFileSync(full, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!m || process.env[m[1]] !== undefined) continue
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets CI/agents build into a separate folder while `next dev` keeps using .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  turbopack: { root: workspaceRoot },
  outputFileTracingRoot: workspaceRoot,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    // Products carry up to 8 inline images (sandbox asset adapter), each capped by the asset contract.
    serverActions: { bodySizeLimit: '4mb' },
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
