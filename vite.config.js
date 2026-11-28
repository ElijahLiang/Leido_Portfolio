import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const require = createRequire(import.meta.url)

// Serves Ink Studio's sculpting toolkit as the ES module `virtual:ink-toolkit`.
// The package only ships it as a classic script, so it is generated here from the
// compact `bake` profile (sculpt + bake + rigs + stage) — the full authoring profile
// is five times larger and is only needed for dioramas, graphs and audio.
function inkToolkit({ profile = 'bake' } = {}) {
  const id = 'virtual:ink-toolkit'
  const resolved = `\0${id}`
  let source
  return {
    name: 'ink-toolkit',
    resolveId: request => (request === id ? resolved : null),
    load(target) {
      if (target !== resolved) return null
      source ??= require('@shapeshift-labs/ink-studio').bundle({ profile, format: 'module' })
      return source
    },
  }
}

// ink-lab.html is the scene preview for development; it is served by `vite` but left out of the build.
export default defineConfig({
  plugins: [react(), inkToolkit()],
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
