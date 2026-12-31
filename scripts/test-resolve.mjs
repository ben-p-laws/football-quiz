// Test helper: lets `node --experimental-strip-types` follow the app's imports.
// Extensionless relative imports and the `@/` alias resolve to .ts files, as the bundler does.
// Use: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs <file>.test.ts
import { register } from 'node:module'
register('data:text/javascript,' + encodeURIComponent(`
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
const ROOT = ${JSON.stringify(new URL('../', import.meta.url).href)}
export async function resolve(spec, ctx, next) {
  let s = spec
  if (s.startsWith('@/')) s = ROOT + s.slice(2)
  if (s.startsWith('.') || s.startsWith('file:')) {
    const base = new URL(s, s.startsWith('file:') ? undefined : ctx.parentURL)
    const p = fileURLToPath(base)
    for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
      if (existsSync(p + ext) && !(ext === '' && !/\\.[a-z]+$/.test(p))) return next(pathToFileURL(p + ext).href, ctx)
    }
  }
  return next(s, ctx)
}`))
