import fs from 'node:fs/promises'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { createRequire } from 'node:module'
const fromProject = createRequire(import.meta.url)
// The adjacent frontend already installs the same esbuild version.
const { build } = fromProject(
  fromProject.resolve('esbuild', {
    paths: [process.cwd(), path.resolve('../repos/Expense-Tracker')],
  }),
)
const files = {}
for (const p of await fs.readdir('public', { recursive: true, withFileTypes: true })) {
  if (!p.isFile()) continue
  const full = path.join(p.parentPath, p.name)
  const key = '/' + path.relative('public', full).split(path.sep).join('/')
  if (!/\.(css|js|html|json|jpeg|png|webp|pdf|txt)$/.test(key))
    throw Error('Unexpected public file: ' + key)
  files[key] = gzipSync(await fs.readFile(full), { level: 9 }).toString('base64')
}
if (Object.keys(files).length !== 30) throw Error('Unexpected public file count')
await fs.writeFile('files.json', JSON.stringify(files))
await fs.mkdir('dist/.openai', { recursive: true })
await fs.copyFile('.openai/hosting.json', 'dist/.openai/hosting.json')
await fs.cp('drizzle', 'dist/.openai/drizzle', { recursive: true })
await build({
  entryPoints: ['worker.mjs'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  outfile: 'dist/server/index.js',
  minify: true,
})
console.log('Built Worker with both APIs and', Object.keys(files).length, 'public files.')
