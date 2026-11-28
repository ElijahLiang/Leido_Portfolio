// The homepage world: bakes the islands, runs the astronaut, follows it with the camera, and opens
// the book or the screen behind whichever prop it walks up to.
import 'lxgw-wenkai-screen-webfont/lxgwwenkaigbscreen.css'
import '@fontsource/instrument-serif/latin-400.css'
import './world.css'
import { createRenderer } from '@shapeshift-labs/ink-studio/src/webgl/renderer.mjs'
import { makeCamera } from '@shapeshift-labs/ink-studio/src/webgl/view.mjs'
import { splatScreenRays } from '@shapeshift-labs/ink-studio/src/webgl/splat-screen-ray.mjs'
import islands, { centre, groupOf, isles, majors, pickups, terrain } from '../scenes/islands.mjs'
import { createPlayer } from './player.mjs'
import { about, contact, projectOf, propNames } from './content.js'
import { icon, sprite } from './icons.js'
import { inflate, unpack } from './pack.mjs'
import { createAudio } from './audio.js'
import { BASE } from '../../base.js'

const $ = id => document.getElementById(id)
const h = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children.flat(Infinity).filter(child => child != null && child !== false))
  return node
}
const canvas = $('view')
const REMEMBER = 'ink-isle' // the island last left for a detail page, so coming back lands there
const STARS = 'ink-stars' // the stars collected so far this visit
const SEEN = 'ink-seen' // the props opened so far this visit
const EGGS = 'ink-eggs' // the secrets found so far this visit
// what is hidden out there, and what finding each one says
const SECRETS = {
  dragon: null, // these two are islets and announce themselves on landing
  alien: null,
  ufo: '被你发现了 —— 飞碟慌忙逃走',
  jelly: '水母轻轻碰了你一下 —— 燃料加满了',
  meteor: '蹭到了一块陨石，它还是温的',
}
const REACH = 0.85 // how close the astronaut has to pass to a star to collect it
const NEAR = 1.35 // how close it has to stand to a prop to use it
const recall = key => { try { return JSON.parse(sessionStorage.getItem(key) ?? '[]') } catch { return [] } }
// a finger is the main pointer, and the screen is phone-sized
const COARSE = matchMedia('(pointer: coarse)').matches
const PHONE = COARSE && Math.min(screen.width, screen.height) < 820

// Screen pixels per art pixel is always a whole number, so the picture stays crisp.
const ART_WIDTH = 400
const art = { width: ART_WIDTH, height: 240, scale: 1 }
function fit() {
  const { innerWidth: w, innerHeight: height } = window
  art.scale = Math.max(2, Math.round(w / ART_WIDTH))
  art.width = Math.ceil(w / art.scale)
  art.height = Math.ceil(height / art.scale)
  canvas.style.width = `${art.width * art.scale}px`
  canvas.style.height = `${art.height * art.scale}px`
}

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
function climb(share) {
  climbed = Math.max(climbed, Math.min(1, share)) // never slips back
  $('loader').style.setProperty('--p', climbed.toFixed(3))
  $('loader-label').textContent = STAGES[Math.min(STAGES.length - 1, Math.floor(climbed * STAGES.length))]
  $('loader-count').textContent = `${Math.round(climbed * 100)}%`
}
// a file, with word of how much of it has arrived
async function download(url, onShare) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  const total = +response.headers.get('content-length') || 0
  if (!response.body || !total) return new Uint8Array(await response.arrayBuffer())
  const chunks = []
  let got = 0
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.length
    onShare(Math.min(1, got / total))
  }
  const file = new Uint8Array(got)
  let at = 0
  for (const chunk of chunks) { file.set(chunk, at); at += chunk.length }
  return file
}

// What the device's graphics chip calls itself, printed small under a failure so a visitor's
// screenshot says which phone could not draw the world.
function gpuName() {
  try {
    const gl = canvas.getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info')
    return (info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)) || 'unknown GPU'
  } catch { return 'unknown GPU' }
}

function fallback(reason) {
  $('fallback-reason').replaceChildren(reason, h('small', { textContent: `${gpuName()} · ${navigator.userAgent}` }))
  $('fallback-list').replaceChildren(...Object.values(projectOf).map(project =>
    h('li', {}, h('a', { href: project.link }, project.title, h('small', { textContent: project.subtitle })))))
  $('fallback').hidden = false
  for (const id of ['view', 'brand', 'map', 'sound', 'labels', 'pad', 'coach', 'help', 'loader']) $(id).hidden = true
  document.body.classList.remove('loading')
}

async function start() {
  if (!document.createElement('canvas').getContext('webgl2')) {
    fallback('这个浏览器不支持 WebGL 2，岛群无法运行。下面是全部项目：')
    return
  }
  // a phone gets the same world from fewer splats (?quality=full or ?quality=lite overrides the guess)
  const asked = new URLSearchParams(location.search).get('quality')
  const quality = asked === 'lite' || asked === 'full' ? asked : PHONE ? 'lite' : 'full'
  // The world was baked when the site was built (scripts/bake-world.mjs); it and the toolkit that
  // draws it are fetched together. The download is most of the wait, so it drives the climb.
  const [kit, saved] = await Promise.all([
    import('virtual:ink-toolkit'),
    download(`${BASE}world/islands-${quality}.bin`, share => climb(0.05 + 0.8 * share)).catch(error => { console.warn('No baked world to download; it will be built here instead.', error) })
  ])
  climb(0.9)
  const scene = islands(kit)
  let world
  if (saved && 'DecompressionStream' in window)
    try {
      world = scene.revive(await unpack(saved, kit.KIT, inflate))
    } catch (error) {
      console.warn('The baked world could not be read; it will be built here instead.', error)
    }
  if (!world) {
    // the slow way, kept for when the baked file is missing or the browser cannot unzip it: sculpt
    // the islands here, a piece at a time so the climb can move between pieces
    const steps = scene.assemble(scene.seed, { coarse: quality === 'lite' ? 1.3 : 1, solid: true }), pieces = isles.filter(isle => !isle.parent).length + 2
    for (let done = 0; ; done++) {
      const step = steps.next()
      if (step.done) { world = step.value; break }
      climb(0.1 + 0.9 * done / pieces)
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)))
    }
  }
  climb(1)
  const stage = world.anim
  const renderer = createRenderer(canvas, { toolkit: { KIT: kit.KIT, PixelLook: kit.PixelLook } })

  // sound can only begin from a gesture: the first click, tap or key press starts it, later ones wake it
  const audio = createAudio(), sfx = audio.sfx
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => audio.unlock(), { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => audio.sleep(document.hidden))

  const remembered = sessionStorage.getItem(REMEMBER)
  const player = createPlayer(world, isles.some(isle => isle.id === remembered) ? remembered : 'home')
  stage.update(0, 0)
  const byId = Object.fromEntries(isles.map(isle => [isle.id, isle]))
  const placeOf = (isle, prop) => [isle.at[0] + prop.at[0], isle.at[1] + terrain.top, isle.at[2] + prop.at[1]]

  // ---- camera: it eases toward the astronaut, the whole group (the star map), or an open prop
  const FOLLOW = { near: 8, far: 40, start: 16 }, OVERVIEW = 82
  // an upright screen sees a narrow slice of the world: stand further back, more so for the map
  const upright = () => Math.max(1, 1.15 / (innerWidth / innerHeight))
  const camera = { ...world.cam, target: [...world.cam.target] }
  let zoom = FOLLOW.start * Math.min(1.5, upright() ** 0.7), overview = false
  const look = { yaw: camera.yaw, pitch: camera.pitch } // where the visitor has turned the view
  if (remembered) Object.assign(camera, { target: [world.actor.p[0], world.actor.p[1] + 0.9, world.actor.p[2]], dist: zoom })

  // ---- the heads-up display
  const fuel = $('fuel'), toast = $('toast'), banner = $('banner'), prompt = $('prompt'), sheet = $('sheet'), mapKey = $('map'), labels = $('labels')
  const seen = new Set(recall(SEEN))
  mapKey.append(icon('map', 3))
  // sound on or off, remembered between visits
  const soundKey = $('sound')
  function showSound() {
    soundKey.replaceChildren(icon(audio.muted ? 'mute' : 'sound', 2))
    soundKey.setAttribute('aria-pressed', String(!audio.muted))
    soundKey.ariaLabel = audio.muted ? '声音已关，点一下打开' : '声音已开，点一下关闭'
  }
  showSound()
  soundKey.onclick = () => {
    audio.setMuted(!audio.muted)
    showSound()
    sfx.select()
    canvas.focus({ preventScroll: true })
  }
  let toastTimer, bannerTimer, announced
  function say(text, ms = 2600) {
    toast.textContent = text
    toast.hidden = true
    void toast.offsetWidth
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { toast.hidden = true }, ms)
  }
  // a tally: its icon, then how many of how many
  function tally(node, name, have, of) {
    node.replaceChildren(icon(name, 2), `${have}/${of}`)
  }
  function flash(node) {
    node.classList.remove('got')
    void node.offsetWidth
    node.classList.add('got')
  }

  // ---- the star map: the camera stands back and every island wears its name; pick one to fly there.
  // An island's scene can spread over several islets; its props are all of theirs.
  const propsOf = major => isles.filter(isle => groupOf(isle) === major.id).flatMap(isle => isle.props)
  const tags = majors.map((isle, index) => {
    const tag = h('button', { type: 'button', className: 'px' },
      index ? h('small', { textContent: `0${index}` }) : icon('home', 1.4), isle.title,
      h('span', { className: 'pips' }, propsOf(isle).map(prop => icon(prop.kind, 1.2))))
    tag.style.animationDelay = `${index * 45}ms`
    tag.onclick = () => { sfx.select(); travel(isle) }
    labels.append(tag)
    return { isle, tag }
  })
  function mark() {
    for (const { isle, tag } of tags) propsOf(isle).forEach((prop, i) =>
      tag.querySelectorAll('.pips svg')[i].classList.toggle('found', seen.has(`${isle.id}:${prop.kind}`)))
  }
  mark()
  function setOverview(on) {
    if (on !== overview) (on ? sfx.mapOpen : sfx.mapClose)()
    overview = on
    document.body.classList.toggle('mapping', on)
    mapKey.setAttribute('aria-pressed', String(on))
    labels.hidden = !on
    if (on) { letGo(); banner.hidden = true }
  }
  mapKey.onclick = () => { setOverview(!overview); played(); canvas.focus({ preventScroll: true }) }
  // where a point in the world falls on the page, or null if it is behind the camera
  function toPage(view, box, p) {
    const V = view.view, P = view.projection
    const x = V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12], y = V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13]
    const z = V[2] * p[0] + V[6] * p[1] + V[10] * p[2] + V[14], w = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15]
    const cw = P[3] * x + P[7] * y + P[11] * z + P[15] * w
    if (cw <= 0) return null
    return [box.left + ((P[0] * x + P[4] * y + P[8] * z + P[12] * w) / cw * 0.5 + 0.5) * box.width,
      box.top + (0.5 - (P[1] * x + P[5] * y + P[9] * z + P[13] * w) / cw * 0.5) * box.height]
  }
  function pinLabels() {
    const view = makeCamera(world, { camera }, art.width, art.height), box = canvas.getBoundingClientRect()
    const placed = []
    for (const { isle, tag } of tags) {
      const at = toPage(view, box, [isle.at[0], isle.at[1] + 5.4, isle.at[2]])
      tag.style.visibility = at ? '' : 'hidden'
      if (!at) continue
      // a name stays whole: it slides along the screen's edge rather than off it
      const half = tag.offsetWidth / 2 + 6, tall = tag.offsetHeight
      placed.push({ tag, half, tall, x: Math.max(half, Math.min(innerWidth - half, at[0])), y: Math.max(tall + 64, Math.min(innerHeight - 8, at[1])) })
    }
    // and no name sits on another: from the top down, each one steps below any it would cover
    placed.sort((p, q) => p.y - q.y)
    placed.forEach((label, i) => {
      for (const above of placed.slice(0, i))
        if (Math.abs(label.x - above.x) < label.half + above.half - 8 && label.y - above.y < label.tall + 3) label.y = above.y + label.tall + 3
      label.tag.style.translate = `calc(${label.x.toFixed(1)}px - 50%) calc(${label.y.toFixed(1)}px - 100%)`
    })
  }

  // ---- secrets: found by landing on them, brushing past them or tapping them
  const eggs = new Set(recall(EGGS)), eggTally = $('eggs')
  const countEggs = () => { eggTally.hidden = !eggs.size; tally(eggTally, 'egg', eggs.size, Object.keys(SECRETS).length) }
  countEggs()
  function discover(egg) {
    if (eggs.has(egg)) return false
    eggs.add(egg)
    sessionStorage.setItem(EGGS, JSON.stringify([...eggs]))
    countEggs()
    flash(eggTally)
    sfx.egg(egg === 'jelly' ? 0.55 : 0)
    if (SECRETS[egg]) say(SECRETS[egg], 3600)
    if (eggs.size === Object.keys(SECRETS).length) setTimeout(() => say('五个彩蛋全找到了 —— 这片星空对你没有秘密了', 5000), 3800)
    return true
  }

  // the name of where the astronaut has just landed, shown once and gone
  function announce(id) {
    const isle = byId[id], group = groupOf(isle)
    for (const { isle: major, tag } of tags) tag.classList.toggle('here', major.id === group)
    if (group === announced) return
    announced = group
    sfx.arrive(isles.filter(candidate => !candidate.parent).indexOf(byId[group]))
    const project = projectOf[group], secret = isle.secret
    if (secret) discover(secret.egg)
    // what to look for is said until the visitor has found something for themselves
    const line = secret ? secret.line : !seen.size ? (project ? '找找岛上的设计案和 demo' : '公告牌上写着怎么玩') : null
    banner.replaceChildren(
      h('small', { textContent: secret ? secret.kicker : project ? `No.${project.number}` : 'HOME' }),
      h('b', { textContent: secret ? secret.title : project ? project.title : 'Leido 的营地' }),
      line && h('span', { textContent: line }))
    banner.hidden = true
    void banner.offsetWidth
    banner.hidden = overview
    clearTimeout(bannerTimer)
    bannerTimer = setTimeout(() => { banner.hidden = true }, 3600)
  }

  // ---- travel: the star map and taps both end here
  let pending // a prop to open on arriving beside it
  function travel(isle, rel, prop, height) {
    pending = prop && { isle, prop }
    // a prop is walked up to from in front; anywhere else is gone to as it is, at the height that was pointed at (a roof, say)
    if (prop) player.flyTo(isle.id, [prop.at[0], prop.at[1] + 1.05])
    else player.flyTo(isle.id, rel, height)
    if (player.state.flight) sfx.fly()
    setOverview(false)
    played()
  }

  // ---- the sheet a prop opens
  let open // { isle, prop, turn(step) } while a sheet is up
  function leave(id, href) {
    sessionStorage.setItem(REMEMBER, id)
    document.body.classList.add('leaving')
    setTimeout(() => { location.href = href }, 260)
  }
  const detail = (isle, project, label) => h('a', { className: 'enter', href: project.link, onclick: event => { event.preventDefault(); leave(isle.id, project.link) } }, label, icon('right', 2))
  const extras = project => (project.links ?? []).map(link => h('a', { href: link.href, target: '_blank', rel: 'noopener', textContent: `${link.label} ↗` }))
  const closer = () => h('button', { className: 'close', type: 'button', ariaLabel: '合上', onclick: shut }, icon('close', 2))

  function book(isle) {
    const project = projectOf[groupOf(isle)]
    const cases = project.cases?.map(item => h('li', {}, h('b', { textContent: `${item.roman} · ${item.title}` }), h('small', { textContent: [item.stage, item.date, item.status].filter(Boolean).join(' · ') })))
    const moves = project.moves?.map(([title, text]) => h('li', {}, h('b', { textContent: title }), h('span', { textContent: text })))
    return h('article', { className: 'book' }, closer(),
      h('section', { className: 'page' },
        h('p', { className: 'kicker', textContent: `设计案 · No.${project.number} · ${project.english}` }),
        h('h2', { textContent: project.title }),
        h('p', { textContent: project.hook }),
        h('dl', {}, project.info.map(([key, value]) => [h('dt', { textContent: key }), h('dd', { textContent: value })]))),
      h('section', { className: 'page' },
        h('h3', { textContent: cases ? '四个案例' : '玩法' }),
        h('ol', {}, cases ?? moves),
        h('div', { className: 'actions' }, detail(isle, project, '查看完整设计案'), extras(project))))
  }

  function noticeBoard() {
    const touch = touching()
    return h('article', { className: 'book' }, closer(),
      h('section', { className: 'page' },
        h('p', { className: 'kicker', textContent: 'HOME · 关于我' }),
        h('h2', { textContent: '你好，我是 Leido' }),
        about.lines.map(line => h('p', { textContent: line })),
        h('dl', {}, about.rows.map(([key, value]) => [h('dt', { textContent: key }), h('dd', { textContent: value })]))),
      h('section', { className: 'page' },
        h('h3', { textContent: '怎么玩' }),
        h('ol', {},
          h('li', {}, h('b', { textContent: '走和飞' }), h('span', { textContent: touch ? '左半边屏幕是摇杆，按住右下的喷气键飞起来。掉下去会被接回来。' : 'WASD 或方向键移动，按住空格用喷气背包。掉下去会被接回来。' })),
          h('li', {}, h('b', { textContent: '找到两样东西' }), h('span', { textContent: touch ? '每座岛上有一本设计案和一台 demo 机，走近后点右下出现的按钮。' : '每座岛上有一本设计案和一台 demo 机，走近按 E。' })),
          h('li', {}, h('b', { textContent: '也可以只用点的' }), h('span', { textContent: touch ? '点岛屿、道具或星星，宇航员会自己过去。右上角是星图；单指拖动转视角，双指缩放。' : '点岛屿、道具或星星，宇航员会自己过去。按 M 打开星图。' }))),
        h('h3', { textContent: '联系', style: 'margin-top:18px' }),
        h('div', { className: 'actions', style: 'margin-top:0' },
          h('a', { href: `mailto:${contact.email}`, textContent: `✉ ${contact.email}` }),
          h('a', { href: contact.github, target: '_blank', rel: 'noopener', textContent: 'GitHub ↗' }),
          h('span', { textContent: `微信 ${contact.wechat}`, style: 'font-size:13.5px' }))))
  }

  function screen(isle) {
    const project = projectOf[groupOf(isle)]
    // a linked YouTube video plays in the screen too
    const tube = (project.links ?? []).map(link => link.href.match(/youtu\.be\/([\w-]+)/)).filter(Boolean)
      .map(match => ({ type: 'embed', src: `https://www.youtube.com/embed/${match[1]}`, thumb: project.image, caption: '演示视频 · 托管于 YouTube' }))
    const reel = [...tube, ...project.media]
    const glass = h('div', { className: 'tube' }), caption = h('p', { className: 'caption' }), count = h('span')
    const thumbs = reel.map((item, i) => h('button', { type: 'button', ariaLabel: item.caption, onclick: () => show(i) },
      h('img', { src: item.thumb, alt: '', loading: 'lazy' }), item.type !== 'image' && h('i', {}, icon('play', 3))))
    let at = 0
    function show(i, quiet) {
      if (!quiet) sfx.tick()
      at = (i + reel.length) % reel.length
      const item = reel[at]
      glass.classList.toggle('still', item.type === 'image')
      glass.replaceChildren(
        item.type === 'video' ? h('video', { src: item.src, poster: item.poster, controls: true, playsInline: true, preload: 'metadata' })
        : item.type === 'embed' ? h('iframe', { src: item.src, allow: 'fullscreen; encrypted-media; picture-in-picture', allowFullscreen: true, title: item.caption })
        : h('img', { src: item.src, alt: item.caption }))
      caption.textContent = item.caption
      count.textContent = `${at + 1} / ${reel.length}`
      thumbs.forEach((thumb, k) => thumb.classList.toggle('on', k === at))
      thumbs[at].scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    const node = h('article', { className: 'screen' }, closer(),
      h('div', { className: 'head' }, h('b', { textContent: project.title }), h('p', { className: 'kicker', textContent: `DEMO · No.${project.number} · ${project.english}` })),
      glass, caption,
      reel.length > 1 && h('div', { className: 'reel' }, thumbs),
      h('div', { className: 'actions' },
        h('span', { className: 'pager' }, reel.length > 1 && [h('button', { type: 'button', ariaLabel: '上一个', onclick: () => show(at - 1) }, icon('left', 2)), count, h('button', { type: 'button', ariaLabel: '下一个', onclick: () => show(at + 1) }, icon('right', 2))]),
        h('span', { style: 'display:inline-flex;gap:14px;align-items:center' }, extras(project), detail(isle, project, '查看详情'))))
    show(0, true)
    return Object.assign(node, { turn: step => show(at + step) })
  }

  function use(isle, prop) {
    const node = prop.kind === 'doc' ? book(isle) : prop.kind === 'demo' ? screen(isle) : noticeBoard()
    sheet.replaceChildren(node)
    sheet.hidden = false
    ;(prop.kind === 'demo' ? sfx.screen : sfx.book)()
    audio.duck(true)
    banner.hidden = true
    open = { isle, prop, turn: node.turn }
    keys.clear()
    letGo()
    pending = undefined
    seen.add(`${groupOf(isle)}:${prop.kind}`)
    sessionStorage.setItem(SEEN, JSON.stringify([...seen]))
    mark()
    node.querySelector('.close').focus({ preventScroll: true })
  }
  function shut() {
    if (!open) return
    open = undefined
    sfx.close()
    audio.duck(false)
    sheet.hidden = true
    sheet.replaceChildren() // stops any video
    canvas.focus({ preventScroll: true })
  }
  sheet.addEventListener('pointerdown', event => { if (event.target === sheet) shut() })

  // the prop within reach, if any
  function reach() {
    const isle = byId[player.state.on]
    if (!isle || player.state.flight) return undefined
    const prop = isle.props.find(candidate => {
      const at = placeOf(isle, candidate)
      return Math.hypot(at[0] - world.actor.p[0], at[2] - world.actor.p[2]) < NEAR
    })
    return prop && { isle, prop }
  }
  // what it does is offered as its icon: with its name and the key on a desktop, alone under the thumb on a phone
  let offered
  function offer(target) {
    const key = target && `${target.isle.id}:${target.prop.kind}`
    if (key === offered) return
    offered = key
    prompt.hidden = !target
    if (!target) return
    sfx.hint()
    const { verb, label } = propNames[target.prop.kind]
    prompt.replaceChildren(icon(target.prop.kind, 3), h('b', { textContent: `${verb}${label}` }), h('kbd', { textContent: 'E' }))
    prompt.ariaLabel = `${verb}${label}`
  }
  prompt.onclick = () => { const target = reach(); if (target) use(target.isle, target.prop) }

  // ---- stars: collected by flying through them, remembered for the visit
  const starTally = $('stars')
  for (const id of recall(STARS)) if (pickups.some(star => star.id === id)) world.taken.add(id)
  const countStars = () => tally(starTally, 'star', world.taken.size, pickups.length)
  countStars()
  function collect() {
    const p = world.actor.p
    for (const star of pickups) {
      if (world.taken.has(star.id) || Math.hypot(star.at[0] - p[0], star.at[1] - p[1] - 0.45, star.at[2] - p[2]) > REACH) continue
      world.taken.add(star.id)
      sessionStorage.setItem(STARS, JSON.stringify([...world.taken]))
      countStars()
      flash(starTally)
      sfx.star(world.taken.size)
      if (world.taken.size === pickups.length) sfx.allStars()
      if (world.taken.size === pickups.length) say('集齐了全部星星 —— 流星雨为你下起来了', 5000)
    }
    world.shower = world.taken.size === pickups.length
  }

  // brushing past what drifts out there
  let stung = -Infinity
  function brush(now) {
    const p = world.actor.p, within = (q, d) => Math.hypot(q[0] - p[0], q[1] - p[1] - 0.45, q[2] - p[2]) < d
    if (now - stung > 2500 && world.adrift.jelly.some(q => within(q, 1.2))) {
      stung = now
      player.state.fuel = 1
      sfx.jelly()
      if (!discover('jelly')) say('燃料加满了')
    }
    if (within(world.adrift.ufo, 3)) startle()
    if (world.adrift.rock.some(q => within(q, 1.7)) && discover('meteor')) sfx.meteor()
  }
  function startle() {
    if (world.spook <= 0) sfx.ufo()
    world.spook = 3.5
    discover('ufo')
  }

  // ---- input
  // once the visitor is playing, the how-to steps out of the way
  let played = () => {
    document.body.classList.add('played')
    $('coach').hidden = true
    played = () => {}
  }
  setTimeout(() => played(), 14000)
  // taking the controls: any scripted trip is the visitor's again
  function takeOver() {
    setOverview(false)
    pending = undefined
    played()
  }
  const keys = new Set()
  const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space'])
  window.addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const control = event.target instanceof HTMLElement && event.target.closest('a, button, input, textarea, video')
    if (open) {
      // a sheet is up: the keys belong to it
      if (event.code === 'Escape' || (event.code === 'KeyE' && !event.repeat)) shut()
      else if (open.turn && (event.code === 'ArrowLeft' || event.code === 'ArrowRight') && !event.target.closest?.('video')) open.turn(event.code === 'ArrowLeft' ? -1 : 1)
      return
    }
    if (GAME_KEYS.has(event.code)) {
      // Space on a focused link or button belongs to that control
      if (event.code === 'Space' && control) return
      keys.add(event.code)
      event.preventDefault()
      if (!event.repeat) takeOver()
    } else if ((event.code === 'KeyE' || (event.code === 'Enter' && !control)) && !event.repeat) {
      const target = reach()
      if (target) use(target.isle, target.prop)
    } else if (event.code === 'KeyM' && !event.repeat) { setOverview(!overview); played() }
    else if (event.code === 'Escape') setOverview(false)
  })
  window.addEventListener('keyup', event => keys.delete(event.code))
  window.addEventListener('blur', () => { keys.clear(); letGo() })
  // when the last finger lifts, nothing is held, whatever events went missing on the way
  for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, event => { if (!event.touches.length) letGo() }, { passive: true })
  const held = (...codes) => codes.some(code => keys.has(code))

  // ---- touch. The left of the screen is a stick: it rests, faint, in the corner and jumps to wherever
  // the thumb lands. The jet is under the other thumb, and its face is the fuel tank. Both arrive with
  // the first finger.
  const pad = $('pad'), zone = $('zone'), stickBase = $('stick'), knob = stickBase.querySelector('i'), jetKey = $('jet'), coach = $('coach')
  const thumb = { x: 0, y: 0, jet: false } // the stick's lean (right, down; -1..1) and whether the jet is held
  jetKey.append(icon('jet', 4))
  function touching() { return document.body.classList.contains('touch') }
  function touchMode() {
    if (touching()) return
    document.body.classList.add('touch')
    pad.hidden = false
    // the three things a thumb can do, each said where it is done
    coach.replaceChildren(
      h('p', { className: 'move' }, icon('move', 3), h('b', { textContent: '拖动 · 走' })),
      h('p', { className: 'fly' }, h('b', { textContent: '按住 · 飞' })),
      h('p', { className: 'go' }, icon('tap', 3), h('b', { textContent: '点哪 · 去哪' })))
    coach.hidden = document.body.classList.contains('played')
  }
  let stick // { id, x, y, reach, moved, at } while a thumb is on the stick
  zone.onpointerdown = event => {
    if (stick) return
    event.preventDefault()
    zone.setPointerCapture(event.pointerId)
    const box = zone.getBoundingClientRect(), half = stickBase.offsetWidth / 2
    // the base centres under the thumb, as far as the screen's edge allows
    const x = Math.max(box.left + half + 6, Math.min(box.right - half, event.clientX)), y = Math.max(box.top + half, Math.min(box.bottom - half - 6, event.clientY))
    Object.assign(stickBase.style, { left: `${x - box.left - half}px`, top: `${y - box.top - half}px`, bottom: 'auto' })
    stickBase.classList.add('held')
    stick = { id: event.pointerId, x, y, reach: half - 12, moved: 0, at: performance.now() }
  }
  zone.onpointermove = event => {
    if (!stick || event.pointerId !== stick.id) return
    let x = (event.clientX - stick.x) / stick.reach, y = (event.clientY - stick.y) / stick.reach
    const size = Math.hypot(x, y)
    stick.moved = Math.max(stick.moved, size * stick.reach)
    if (stick.moved > 12) takeOver()
    if (size > 1) { x /= size; y /= size }
    knob.style.translate = `${x * stick.reach}px ${y * stick.reach}px`
    // a small dead zone in the middle, so a resting thumb does not creep
    const far = Math.min(1, size), pull = Math.min(1, Math.max(0, (far - 0.2) / 0.7))
    thumb.x = far ? (x / far) * pull : 0
    thumb.y = far ? (y / far) * pull : 0
  }
  zone.onpointerup = zone.onpointercancel = event => {
    if (!stick || event.pointerId !== stick.id) return
    const was = stick
    restStick()
    // a touch here that neither moved nor lingered was not for the stick: it is a tap on the world
    if (event.type === 'pointerup' && was.moved < 14 && performance.now() - was.at < 400) tapAt(event.clientX, event.clientY)
  }
  function restStick() {
    stick = undefined
    thumb.x = thumb.y = 0
    knob.style.translate = ''
    Object.assign(stickBase.style, { left: '', top: '', bottom: '' })
    stickBase.classList.remove('held')
  }
  function letGo() {
    restStick()
    thumb.jet = false
    jetKey.classList.remove('held')
  }
  jetKey.onpointerdown = event => {
    event.preventDefault()
    jetKey.setPointerCapture(event.pointerId)
    jetKey.classList.add('held')
    takeOver()
    thumb.jet = true
  }
  jetKey.onpointerup = jetKey.onpointercancel = jetKey.onlostpointercapture = () => {
    thumb.jet = false
    jetKey.classList.remove('held')
  }
  jetKey.oncontextmenu = zone.oncontextmenu = canvas.oncontextmenu = event => event.preventDefault()
  if (COARSE) touchMode()
  window.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') touchMode() }, { capture: true, passive: true })

  // ---- the picture itself: one finger (or the mouse) drags to orbit, two pinch to zoom, the wheel
  // zooms, and a tap that did not travel sends the astronaut there. A fingertip wobbles and lingers
  // more than a mouse does, so it is allowed more of both before a tap stops being a tap.
  const fingers = new Map() // pointers down on the picture: id -> [x, y]
  const span = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
  let drag, pinch
  canvas.onpointerdown = event => {
    fingers.set(event.pointerId, [event.clientX, event.clientY])
    canvas.setPointerCapture(event.pointerId)
    if (fingers.size === 1) {
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: look.yaw, pitch: look.pitch, moved: 0, at: performance.now(), slop: event.pointerType === 'mouse' ? 5 : 16 }
      canvas.classList.add('dragging')
    } else if (fingers.size === 2) {
      // a second finger turns the gesture into a pinch; neither finger is a tap or an orbit any more
      drag = undefined
      pinch = { span: Math.max(24, span()), zoom }
    }
  }
  canvas.onpointermove = event => {
    const finger = fingers.get(event.pointerId)
    if (!finger) return
    finger[0] = event.clientX
    finger[1] = event.clientY
    if (pinch && fingers.size >= 2) {
      if (!overview) zoom = Math.max(FOLLOW.near, Math.min(FOLLOW.far, pinch.zoom * pinch.span / Math.max(24, span())))
      return
    }
    if (!drag || event.pointerId !== drag.id) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy))
    if (drag.moved < drag.slop) return
    look.yaw = drag.yaw - dx * 0.006
    // the map keeps its own tilt; only the turn is the visitor's while it is open
    if (!overview) look.pitch = Math.max(0.08, Math.min(1.2, drag.pitch + dy * 0.006))
  }
  canvas.onpointerup = canvas.onpointercancel = event => {
    fingers.delete(event.pointerId)
    if (fingers.size < 2) pinch = undefined
    if (!drag || event.pointerId !== drag.id) return
    const tapped = event.type === 'pointerup' && drag.moved < drag.slop && performance.now() - drag.at < 700
    drag = undefined
    canvas.classList.remove('dragging')
    if (tapped) tapAt(event.clientX, event.clientY)
  }
  // a tap on the world: whatever is under it is where the astronaut goes
  function tapAt(clientX, clientY) {
    const box = canvas.getBoundingClientRect()
    const view = makeCamera(world, { camera }, art.width, art.height)
    const ray = splatScreenRays(view, art.width, art.height)((clientX - box.left) / art.scale, (clientY - box.top) / art.scale)
    const hit = stage.poke(ray.origin, ray.direction)
    if (!hit) return
    const part = stage.rig.names[hit.part]
    const star = pickups.find(candidate => candidate.id === part)
    if (star) {
      // a tapped star: fly through it, then back to the island just left
      pending = undefined
      sfx.fly()
      player.flyThrough(star.at)
      setOverview(false)
    } else if (part === 'avatar') player.state.squash.v = 6
    else if (part === 'ufo') startle()
    else if (/^(jelly|rock)-/.test(part)) {
      // something adrift: go and touch it
      const [kind, index] = part.split('-')
      pending = undefined
      sfx.fly()
      player.flyThrough(world.adrift[kind][index])
      setOverview(false)
    } else if (/^comet-/.test(part)) return
    else {
      // the islands stand still and are not rig parts: which one was tapped is a matter of where
      const isle = isles.filter(candidate => Math.hypot(hit.p[0] - candidate.at[0], hit.p[2] - candidate.at[2]) < candidate.r + 0.8 && Math.abs(hit.p[1] - candidate.at[1]) < 9)
        .sort((a, b) => Math.abs(hit.p[1] - a.at[1]) - Math.abs(hit.p[1] - b.at[1]))[0]
      if (!isle) return
      const rel = [hit.p[0] - isle.at[0], hit.p[2] - isle.at[2]]
      travel(isle, rel, isle.props.find(prop => Math.hypot(rel[0] - prop.at[0], rel[1] - prop.at[1]) < 0.95), hit.p[1])
    }
    played()
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    zoom = Math.max(FOLLOW.near, Math.min(FOLLOW.far, zoom * Math.exp(event.deltaY * 0.001)))
  }, { passive: false })

  // ---- when this device cannot draw the world: rather than leave a black screen behind the buttons,
  // stop and show the list of projects, with the reason. Three ways it shows: drawing throws, the
  // phone takes the graphics context back (out of memory) and never returns it, or frames come out
  // blank — a single flat colour, which a sky full of stars and islands never is.
  let broken = false, failures = 0, drawn = 0, blanks = 0
  const gl = canvas.getContext('webgl2')
  function giveUp(reason) {
    if (broken) return
    broken = true
    audio.sleep(true)
    fallback(`${reason}换一台电脑或别的浏览器可以看到岛群；下面是全部项目：`)
  }
  canvas.addEventListener('webglcontextlost', () => setTimeout(() => {
    if (gl.isContextLost()) giveUp('这台设备的显卡把画面收回了（多半是显存不够）。')
  }, 3000))
  function blank() {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight, pixels = new Uint8Array(width * height * 4)
    const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), pack = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack)
    const colours = new Set()
    for (let i = 0; i < pixels.length && colours.size < 4; i += 4 * 97) colours.add(pixels[i] << 16 | pixels[i + 1] << 8 | pixels[i + 2])
    return colours.size < 4
  }
  function draw(options) {
    try {
      renderer.render(world, options)
      failures = 0
    } catch (error) {
      console.error(error)
      if (++failures >= 3) giveUp(`这台设备没能画出岛群（${error.message}）。`)
      return
    }
    // look at three early frames; all three blank means nothing is being drawn
    if (++drawn === 20 || drawn === 50 || drawn === 90) {
      if (blank()) blanks++
      if (drawn === 90 && blanks === 3) giveUp('这台设备画出来的岛群是一片空白（显卡不支持其中的某项功能）。')
    }
  }

  // ---- the frame
  let last, elapsed = 0, frames = 0, stamp, fps = 0, shownTank, strides = 0
  function frame(now) {
    if (broken) return
    requestAnimationFrame(frame)
    const dt = last === undefined ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now

    // steering is relative to the camera: up the screen is away from it
    const pose = renderer.cameraPose(world, { camera, width: art.width, height: art.height })
    const along = Math.hypot(pose.back[0], pose.back[2]) || 1, across = Math.hypot(pose.right[0], pose.right[2]) || 1
    // keys and the touch stick add up; a sheet or the map in front takes them both away
    const idle = open || overview
    const forward = idle ? 0 : held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - thumb.y
    const sideways = idle ? 0 : held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + thumb.x
    const events = player.step(dt, {
      x: (-pose.back[0] / along) * forward + (pose.right[0] / across) * sideways,
      z: (-pose.back[2] / along) * forward + (pose.right[2] / across) * sideways,
      jet: !idle && (keys.has('Space') || thumb.jet)
    })
    for (const event of events) {
      if (event.type === 'takeoff') sfx.takeoff()
      if (event.type === 'respawn') { sfx.respawn(); say('掉进星海了 —— 已经把你接回上一座岛') }
      if (event.type === 'land') { sfx.land(); announce(event.id) }
    }
    // a footfall for each stride on the ground
    const stride = player.state.on ? Math.floor(player.state.stride / Math.PI) : 0
    if (stride > strides) sfx.step()
    strides = stride
    collect()
    brush(now)

    elapsed += dt
    const changedRows = []
    if (dt > 0) {
      stage.update(dt, elapsed)
      for (let i = 0; i < stage.rows.length; i++) if (stage.rows[i]) { changedRows.push(i); stage.rows[i] = 0 }
    }

    // arriving beside a prop that was tapped opens it
    const target = open ? undefined : reach()
    if (pending && player.state.on === pending.isle.id && !player.state.goal && !player.state.flight) {
      if (target?.prop === pending.prop) use(pending.isle, pending.prop)
      pending = undefined
    }
    offer(open || overview ? undefined : target)

    const p = world.actor.p
    const aim = open ? { target: placeOf(open.isle, open.prop).map((value, i) => value + (i === 1 ? 0.9 : 0)), dist: 9 }
      : overview ? { target: centre, dist: OVERVIEW * Math.min(2.3, upright()) }
      : { target: [p[0], p[1] + 0.9, p[2]], dist: zoom }
    const glide = 1 - Math.exp(-dt * (overview ? 3 : 4.5)), pull = 1 - Math.exp(-dt * 2.4)
    camera.target = camera.target.map((value, i) => value + (aim.target[i] - value) * glide)
    camera.dist += (aim.dist - camera.dist) * pull
    camera.yaw = look.yaw
    // on an upright screen the map looks almost straight down, so the islands spread up the screen instead of across it
    camera.pitch += ((overview ? (upright() > 1.3 ? 1.02 : 0.6) : look.pitch) - camera.pitch) * pull
    draw({ width: art.width, height: art.height, time: elapsed, camera, changedRows })
    if (overview) pinLabels()
    audio.follow({ thrust: world.actor.thrust, air: player.state.on ? 0 : Math.hypot(...player.state.v) })

    // the fuel left: a bar on a desktop, the face of the jet key on a phone
    const tank = Math.round(player.state.fuel * 50) / 50
    fuel.hidden = tank > 0.995 && !!player.state.on
    if (tank !== shownTank) {
      shownTank = tank
      fuel.firstElementChild.style.transform = `scaleX(${tank})`
      fuel.classList.toggle('low', tank < 0.25)
      jetKey.style.setProperty('--fuel', tank)
      jetKey.classList.toggle('low', tank < 0.25)
    }

    frames++
    stamp ??= now
    if (now - stamp > 500) { fps = Math.round(frames * 1000 / (now - stamp)); frames = 0; stamp = now }
  }

  fit()
  window.addEventListener('resize', fit)
  // coming back from a detail page the browser may restore this page as it was left: put the sheet away
  window.addEventListener('pageshow', () => { document.body.classList.remove('leaving'); shut() })
  document.body.classList.remove('loading')
  canvas.focus({ preventScroll: true })
  announce(player.state.on)
  requestAnimationFrame(frame)

  // Handles for looking at the world from the console.
  window.inkWorld = {
    world, player, renderer, camera, art, keys, seen, eggs, thumb, audio,
    get fps() { return fps }, get overview() { return overview }, get open() { return open && `${groupOf(open.isle)}:${open.prop.kind}` },
  }
}

start().catch(error => {
  console.error(error)
  fallback(`岛群没能启动（${error.message}）。下面是全部项目：`)
})
