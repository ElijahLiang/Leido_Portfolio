// The homepage's first script: the loader, and the downloads the world waits on. The world itself
// (main.js, with the renderer) is a chunk of its own fetched alongside them, so this part is small
// enough to arrive at once and get the climb moving while the large files are still on their way.
import 'lxgw-wenkai-screen-webfont/lxgwwenkaigbscreen.css'
import '@fontsource/instrument-serif/latin-400.css'
import './world.css'
import { projectOf } from './content.js'
import { sprite } from './icons.js'
import { BASE } from '../../base.js'

const $ = id => document.getElementById(id)
const h = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children.flat(Infinity).filter(child => child != null && child !== false))
  return node
}
const canvas = $('view')
// a finger is the main pointer, and the screen is phone-sized
const COARSE = matchMedia('(pointer: coarse)').matches
const PHONE = COARSE && Math.min(screen.width, screen.height) < 820

// Safari zooms the page on a pinch or a double tap whatever the viewport tag says, and a zoomed
// page leaves the controls off screen. Stop it here, from the first moment (the wait is when idle
// fingers do it), everywhere but inside a sheet, whose text may scroll.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, event => event.preventDefault(), { passive: false })
document.addEventListener('touchmove', event => {
  if (event.touches.length > 1 || !event.target.closest?.('#sheet, #fallback')) event.preventDefault()
}, { passive: false })
document.addEventListener('dblclick', event => event.preventDefault())

// ---- waiting: the astronaut climbs toward an island, and how high it is says how much has loaded
$('loader-isle').append(sprite('island', 4))
$('loader-pilot').firstElementChild.append(sprite('astronaut', 4))
$('loader-pilot').lastElementChild.append(sprite('flame', 4))
const STAGES = ['正在出发', '穿过星河', '给星星通电', '把瀑布拧开', '叫醒水母', '擦亮龙的眼睛', '就要到了']
let climbed = 0
function climb(share, label) {
  climbed = Math.max(climbed, Math.min(1, share)) // never slips back
  $('loader').style.setProperty('--p', climbed.toFixed(3))
  $('loader-label').textContent = label ?? STAGES[Math.min(STAGES.length - 1, Math.floor(climbed * STAGES.length))]
  $('loader-count').textContent = `${Math.round(climbed * 100)}%`
}
// how much of the world has arrived, in megabytes: on a slow line this is what shows it is moving
const MB = bytes => (bytes / 1048576).toFixed(bytes < 1048576 ? 2 : 1)
function arrived(got, total) {
  $('loader-bytes').textContent = total ? `${MB(got)} / ${MB(total)} MB` : `${MB(got)} MB`
}

// A visitor who would rather not wait can go straight to the list (the button and its timer are in
// index.html, so they work before this code arrives); the download stops.
// Once the world runs there is nothing to give up on (the faded loader's button must not hide it).
const giveUpWaiting = new AbortController()
window.inkGiveUp = () => {
  if (!document.body.classList.contains('loading')) return
  giveUpWaiting.abort()
  fallback('岛群还在路上。下面是全部项目；想看岛群时刷新这一页就好：', { retry: '回到岛群' })
}

// A file, with word of how much of it has arrived: `onBytes(got, total)`, total 0 when the server
// does not say. A connection that goes quiet for `quiet` ms is dropped and tried again, `tries` times
// in all, from where it stopped when the server can send the rest (a strong ETag, no compression on
// the way). A page sent in place of the file is not tried again: the hosts answer a missing path with
// index.html and a 200, which is not a world.
async function download(url, onBytes, { tries = 3, quiet = 15000, signal } = {}) {
  let chunks = [], got = 0, total = 0, resume
  for (let attempt = 1; ; attempt++) {
    // the visitor may have given up during the pause before this try
    if (signal?.aborted) throw new DOMException('given up', 'AbortError')
    // a silent connection is dropped with a reason a visitor can read, should it end up on screen
    const abort = new AbortController(), stop = () => abort.abort(new Error(`网络 ${quiet / 1000} 秒没有动静`))
    signal?.addEventListener('abort', stop)
    let timer
    const watch = () => { clearTimeout(timer); timer = setTimeout(stop, quiet) }
    try {
      watch()
      // the first try is the plain request index.html already started, so it is handed that download
      const response = await fetch(url, resume && got ? { signal: abort.signal, headers: { Range: `bytes=${got}-`, 'If-Range': resume } } : { signal: abort.signal })
      if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { final: response.status === 404 })
      if (/html/.test(response.headers.get('content-type') ?? '')) throw Object.assign(new Error('文件不在服务器上'), { final: true })
      if (response.status === 206) {
        // the rest of the same file, or start again from nothing
        const range = response.headers.get('content-range') ?? ''
        if (!range.startsWith(`bytes ${got}-`) || !range.endsWith(`/${total}`)) { resume = undefined; throw new Error('续传的范围不对') }
      } else {
        chunks = []; got = 0; total = +response.headers.get('content-length') || 0
        const tag = response.headers.get('etag')
        resume = response.headers.get('accept-ranges') === 'bytes' && !response.headers.get('content-encoding') && total && tag && !tag.startsWith('W/') ? tag : undefined
      }
      if (response.body) {
        for (const reader = response.body.getReader(); ;) {
          const { done, value } = await reader.read()
          if (done) break
          watch()
          chunks.push(value)
          got += value.length
          onBytes(got, total)
        }
      } else {
        chunks = [new Uint8Array(await response.arrayBuffer())]
        got = chunks[0].length
      }
      const file = new Uint8Array(got)
      let at = 0
      for (const chunk of chunks) { file.set(chunk, at); at += chunk.length }
      return file
    } catch (caught) {
      // browsers that ignore an abort's reason say it in English; this is what happened
      const error = caught?.name === 'AbortError' && !signal?.aborted ? new Error(`网络 ${quiet / 1000} 秒没有动静`) : caught
      if (signal?.aborted || error.final || attempt >= tries) throw error
      console.warn(`${url}: ${error.message}; trying again (${attempt}/${tries - 1})`)
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt))
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
      abort.abort() // let go of any of the body left unread (an error page, a wrong range)
    }
  }
}

// What the device's graphics chip calls itself, printed small under a failure so a visitor's
// screenshot says which phone could not draw the world.
function gpuName() {
  try {
    const gl = canvas.getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info')
    return (info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)) || 'unknown GPU'
  } catch { return 'unknown GPU' }
}

// The projects as plain links, with why the world is not showing (and, when trying again may help,
// a button that does).
function fallback(reason, { retry } = {}) {
  if (!$('fallback').hidden) return
  $('fallback-reason').replaceChildren(...[reason, retry && h('button', { type: 'button', className: 'retry', textContent: retry, onclick: () => location.reload() }),
    h('small', { textContent: `${gpuName()} · ${navigator.userAgent}` })].filter(Boolean))
  $('fallback-list').replaceChildren(...Object.values(projectOf).map(project =>
    h('li', {}, h('a', { href: project.link }, project.title, h('small', { textContent: project.subtitle })))))
  $('fallback').hidden = false
  for (const id of ['view', 'brand', 'map', 'sound', 'labels', 'pad', 'coach', 'help', 'loader']) $(id).hidden = true
  document.body.classList.remove('loading')
}

async function start() {
  if (window.inkGaveUp) return window.inkGiveUp() // the list was asked for before this code arrived
  if (!document.createElement('canvas').getContext('webgl2')) {
    fallback('这个浏览器不支持 WebGL 2，岛群无法运行。下面是全部项目：')
    return
  }
  // a phone gets the same world from fewer splats (?quality=full or ?quality=lite overrides the guess)
  const asked = new URLSearchParams(location.search).get('quality')
  const quality = asked === 'lite' || asked === 'full' ? asked : PHONE ? 'lite' : 'full'
  // The world was baked when the site was built (scripts/bake-world.mjs); it, the toolkit that
  // draws it and the code that runs it are fetched together (index.html has already asked for all
  // three). The download is most of the wait, so it drives the climb. The URL must match the one
  // index.html preloads, or the file comes twice.
  const version = quality === 'lite' ? import.meta.env.VITE_WORLD_LITE : import.meta.env.VITE_WORLD_FULL
  const toolkit = import('virtual:ink-toolkit/play'), code = import('./main.js')
  toolkit.catch(() => {}), code.catch(() => {}) // looked at below; a phone may stop before then
  let saved, missed
  try {
    saved = await download(`${BASE}world/islands-${quality}.bin${version ?? ''}`, (got, total) => {
      arrived(got, total)
      if (total) climb(0.05 + 0.8 * Math.min(1, got / total))
    }, { signal: giveUpWaiting.signal })
  } catch (error) {
    if (giveUpWaiting.signal.aborted) return
    missed = error
  }
  // A phone never sculpts the world itself: that is half a minute or more of a frozen page, if the
  // phone does not run out of memory first. It shows the projects instead and offers to try again.
  if (missed && COARSE) {
    fallback(`岛群没能下载完（${missed.message}）。网络好一些时可以再试一次；下面是全部项目：`, { retry: '再试一次' })
    return
  }
  const [kit, { run }] = await Promise.all([toolkit, code])
  if (giveUpWaiting.signal.aborted) return
  await run({ kit, saved, missed, quality, coarse: COARSE, climb, fallback, signal: giveUpWaiting.signal })
}

start().catch(error => {
  console.error(error)
  fallback(`岛群没能启动（${error.message}）。下面是全部项目：`)
})
