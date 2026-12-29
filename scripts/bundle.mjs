import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
const rev = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
if (!/^[a-f0-9]{40}$/.test(rev)) throw Error('Expected a commit SHA')
await build({
  entryPoints: ['worker.mjs'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  outfile: '.local/worker.mjs',
  plugins: [
    {
      name: 'revision',
      setup(api) {
        api.onLoad({ filter: /revision\.mjs$/ }, () => ({
          contents: 'export default ' + JSON.stringify(rev),
        }))
      },
    },
  ],
})
