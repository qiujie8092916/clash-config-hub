import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
fs.mkdirSync('.local', { recursive: true })
execFileSync(
  process.execPath,
  [
    'node_modules/@tailwindcss/cli/dist/index.mjs',
    '-i',
    'ui/style.css',
    '-o',
    '.local/admin.css',
    '--minify',
  ],
  { stdio: 'inherit' },
)
const result = await build({
  entryPoints: ['ui/app.tsx'],
  jsx: 'automatic',
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  write: false,
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const css = fs.readFileSync('.local/admin.css', 'utf8')
fs.writeFileSync(
  '.local/admin.mjs',
  'export const code=' + JSON.stringify(js) + ',css=' + JSON.stringify(css),
)
