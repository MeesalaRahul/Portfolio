import { api } from './api.mjs'
import files from './files.json'

const mime = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  json: 'application/json',
  txt: 'text/plain; charset=utf-8',
  pdf: 'application/pdf',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const endpoint = /^\/(cars|expenses)\/api\/(.+)$/.exec(url.pathname)
    if (endpoint) return api(request, env, endpoint[1], endpoint[2])
    if (!['GET', 'HEAD'].includes(request.method))
      return new Response('Method not allowed', { status: 405 })
    if (/^\/(cars|expenses|films|cohorts)$/.test(url.pathname)) {
      url.pathname += '/'
      return Response.redirect(url.href, 308)
    }
    const path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname
    if (!Object.hasOwn(files, path)) return new Response('Not found', { status: 404 })
    const ext = path.split('.').pop()
    const headers = new Headers({
      'Content-Type': mime[ext] || 'application/octet-stream',
      'Cache-Control': ext === 'html' ? 'no-cache' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    })
    if (ext === 'html')
      headers.set(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      )
    if (request.method === 'HEAD') return new Response(null, { headers })
    const contents = atob(files[path])
    const bytes = new Uint8Array(contents.length)
    for (let i = 0; i < contents.length; i++) bytes[i] = contents.charCodeAt(i)
    const stream = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream, { headers })
  },
}
