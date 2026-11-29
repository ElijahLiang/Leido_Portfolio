import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const require = createRequire(import.meta.url)

// The baked world keeps its file name when it changes, so its URL carries a hash of what is in it
// (`?v=…`, read by index.html and boot.js as VITE_WORLD_LITE / VITE_WORLD_FULL): a new world is a new
// URL, and an old page never takes a new file for its own. The hash is of the sections unzipped (and
// the header without their zipped sizes), so the same world keeps its URL whichever zlib a build
// machine has.
function worldHash(file) {
  const bytes = readFileSync(file), length = bytes.readUInt32LE(0)
  const header = JSON.parse(bytes.subarray(4, 4 + length).toString())
  const hash = createHash('sha256')
  let at = 4 + length
  for (const [, , size] of header.sections) hash.update(gunzipSync(bytes.subarray(at, at += size)))
  header.sections = header.sections.map(([name, type]) => [name, type])
  return hash.update(JSON.stringify(header)).digest('hex').slice(0, 12)
}
for (const quality of ['lite', 'full']) {
  const file = resolve(process.cwd(), `public/world/islands-${quality}.bin`)
  process.env[`VITE_WORLD_${quality.toUpperCase()}`] = existsSync(file) ? `?v=${worldHash(file)}` : ''
}

// Serves Ink Studio's toolkit as ES modules. The package only ships it as a classic script, so it is
// generated here:
// - `virtual:ink-toolkit` is the compact `bake` profile (sculpt + bake + rigs + stage; the full
//   authoring profile is five times larger and only needed for dioramas, graphs and audio). The
//   homepage loads it only to sculpt the world in the browser, the rare fallback; ink-lab uses it.
// - `virtual:ink-toolkit/play` is the part of it that shows a world baked at build time, about a third
//   of the bytes (scripts/play-toolkit.cjs picks it). A build proves it drives the baked world exactly
//   as the whole toolkit does (scripts/verify-play-toolkit.mjs) and stops if it does not.
function inkToolkit({ profile = 'bake' } = {}) {
  const kinds = { 'virtual:ink-toolkit': 'bake', 'virtual:ink-toolkit/play': 'play' }
  const sources = {}
  let building = false
  return {
    name: 'ink-toolkit',
    configResolved(config) { building = config.command === 'build' },
    resolveId: request => (request in kinds ? `\0${request}` : null),
    load(target) {
      const kind = target.startsWith('\0') && kinds[target.slice(1)]
      if (!kind) return null
      if (kind === 'bake') return (sources.bake ??= require('@shapeshift-labs/ink-studio').bundle({ profile, format: 'module' }))
      if (!sources.play) {
        const out = join(mkdtempSync(join(tmpdir(), 'ink-play-')), 'play.mjs')
        execFileSync(process.execPath, ['scripts/play-toolkit.cjs', out, '--trim'], { stdio: 'inherit' })
        if (building) execFileSync(process.execPath, ['scripts/verify-play-toolkit.mjs', out], { stdio: 'inherit' })
        sources.play = readFileSync(out, 'utf8')
      }
      return sources.play
    },
  }
}

// The homepage's first script is small and imports the rest dynamically (the play toolkit and the
// world's own code), so on its own the browser would only ask for those once that script had arrived
// and run. This lists them in index.html as modulepreloads, so they download alongside it instead.
// (Only the first script's own dynamic imports: the whole toolkit and the JavaScript gunzip, which
// the world's code imports only when it needs them, are not preloaded.)
function preloadDynamicImports() {
  let base = '/'
  return {
    name: 'preload-dynamic-imports',
    apply: 'build',
    configResolved(config) { base = config.base },
    transformIndexHtml: {
      order: 'post',
      handler(html, { chunk, path }) {
        if (!chunk || path !== '/index.html') return
        return chunk.dynamicImports.map(file => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: base + file }, injectTo: 'head' }))
      },
    },
  }
}

// ink-lab.html is the scene preview for development; it is served by `vite` but left out of the build.
export default defineConfig({
  plugins: [react(), inkToolkit(), preloadDynamicImports()],
  // '/' for Cloudflare; the GitHub Pages workflow sets BASE_PATH=/Leido_Portfolio/ because Pages serves the site from that folder.
  base: process.env.BASE_PATH || '/',
  build: {
    outDir: 'dist',
    target: 'es2020',
    rollupOptions: {
      input: Object.fromEntries(['index', 'ai-agent-game', 'sky-studio', 'lost-light', 'tide-echo', 'rhythm-game-demo', 'embodied-intelligence'].map(name => [name, resolve(process.cwd(), `${name}.html`)])),
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
        },
      },
    },
  },
})
