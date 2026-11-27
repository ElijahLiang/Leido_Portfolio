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
  ufo: '👽 被你发现了 —— 飞碟慌忙逃走',
  jelly: '水母轻轻碰了你一下 —— 燃料加满了',
  meteor: '☄ 蹭到了一块陨石，它还是温的',
}
const REACH = 0.85 // how close the astronaut has to pass to a star to collect it
const NEAR = 1.35 // how close it has to stand to a prop to use it
const recall = key => { try { return JSON.parse(sessionStorage.getItem(key) ?? '[]') } catch { return [] } }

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

function fallback(reason) {
  $('fallback-reason').textContent = reason
  $('fallback-list').replaceChildren(...Object.values(projectOf).map(project =>
    h('li', {}, h('a', { href: project.link }, project.title, h('small', { textContent: project.subtitle })))))
  $('fallback').hidden = false
  for (const id of ['view', 'brand', 'isles', 'help', 'loader']) $(id).hidden = true
  document.body.classList.remove('loading')
}

async function start() {
  if (!document.createElement('canvas').getContext('webgl2')) {
    fallback('这个浏览器不支持 WebGL 2，岛群无法运行。下面是全部项目：')
    return
  }
  // the toolkit is large; the page shell is on screen before it arrives
  const kit = await import('virtual:ink-toolkit')
  // the world is built a piece at a time so the bar can move between pieces
  const scene = islands(kit), steps = scene.assemble(scene.seed), pieces = isles.length + 2
  let world
  for (let done = 0; ; done++) {
    const step = steps.next()
    if (step.done) { world = step.value; break }
    $('loader-label').textContent = `正在搭建 · ${step.value}`
    $('loader-bar').style.width = `${Math.round(100 * done / pieces)}%`
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)))
  }
  $('loader-bar').style.width = '100%'
  const stage = world.anim
  const renderer = createRenderer(canvas, { toolkit: { KIT: kit.KIT, PixelLook: kit.PixelLook } })

  const remembered = sessionStorage.getItem(REMEMBER)
  const player = createPlayer(world, isles.some(isle => isle.id === remembered) ? remembered : 'home')
  stage.update(0, 0)
  const byId = Object.fromEntries(isles.map(isle => [isle.id, isle]))
  const placeOf = (isle, prop) => [isle.at[0] + prop.at[0], isle.at[1] + terrain.top, isle.at[2] + prop.at[1]]

  // ---- camera: it eases toward the astronaut, the whole group (overview), or an open prop
  const FOLLOW = { near: 8, far: 34, start: 16 }, OVERVIEW = 82
  const camera = { ...world.cam, target: [...world.cam.target] }
  let zoom = FOLLOW.start, overview = false
  if (remembered) Object.assign(camera, { target: [world.actor.p[0], world.actor.p[1] + 0.9, world.actor.p[2]], dist: zoom })
  function setOverview(on) {
    overview = on
    $('overview').setAttribute('aria-pressed', String(on))
  }

  // ---- interface
  const nav = $('isles'), fuel = $('fuel'), toast = $('toast'), banner = $('banner'), prompt = $('prompt'), sheet = $('sheet')
  const seen = new Set(recall(SEEN))
  // an island's scene can spread over several islets; its props are all of theirs
  const propsOf = major => isles.filter(isle => groupOf(isle) === major.id).flatMap(isle => isle.props)
  const chips = Object.fromEntries(majors.map((isle, index) => {
    const pips = h('span', { className: 'pips' }, propsOf(isle).map(prop => h('i', { textContent: propNames[prop.kind].icon, title: propNames[prop.kind].label })))
    const chip = h('button', { type: 'button' }, h('small', { textContent: index ? `0${index}` : '⌂' }), isle.title, pips)
    chip.onclick = () => { travel(isle); canvas.focus() }
    return [isle.id, nav.appendChild(chip)]
  }))
  function mark() {
    for (const major of majors) propsOf(major).forEach((prop, i) =>
      chips[major.id].querySelectorAll('.pips i')[i].classList.toggle('found', seen.has(`${major.id}:${prop.kind}`)))
  }
  mark()

  let toastTimer, bannerTimer, announced
  function say(text, ms = 2600) {
    toast.textContent = text
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { toast.hidden = true }, ms)
  }
  // ---- secrets: found by landing on them, brushing past them or tapping them
  const eggs = new Set(recall(EGGS)), eggTally = $('eggs')
  const countEggs = () => { eggTally.hidden = !eggs.size; eggTally.textContent = `彩蛋 ${eggs.size} / ${Object.keys(SECRETS).length}` }
  countEggs()
  function discover(egg) {
    if (eggs.has(egg)) return false
    eggs.add(egg)
    sessionStorage.setItem(EGGS, JSON.stringify([...eggs]))
    countEggs()
    eggTally.classList.remove('got')
    void eggTally.offsetWidth
    eggTally.classList.add('got')
    if (SECRETS[egg]) say(SECRETS[egg], 3600)
    if (eggs.size === Object.keys(SECRETS).length) setTimeout(() => say('五个彩蛋全找到了 —— 这片星空对你没有秘密了', 5000), 3800)
    return true
  }

  function announce(id) {
    const isle = byId[id], group = groupOf(isle)
    for (const [key, chip] of Object.entries(chips)) chip.setAttribute('aria-current', String(key === group))
    if (group === announced) return
    announced = group
    const project = projectOf[group], secret = isle.secret
    if (secret) discover(secret.egg)
    banner.replaceChildren(
      h('small', { textContent: secret ? secret.kicker : project ? `No.${project.number} · ${project.category}` : 'HOME' }),
      h('b', { textContent: secret ? secret.title : project ? project.title : 'Leido 的营地' }),
      h('span', { textContent: secret ? secret.line : project ? '这片岛上藏着 ✎ 设计案 和 ▶ demo，找找看' : '公告牌上写着怎么玩 ✦' }))
    banner.hidden = true
    void banner.offsetWidth
    banner.hidden = false
    clearTimeout(bannerTimer)
    bannerTimer = setTimeout(() => { banner.hidden = true }, 3600)
  }

  // ---- travel: the island list and taps both end here
  let pending // a prop to open on arriving beside it
  function travel(isle, rel, prop) {
    pending = prop && { isle, prop }
    player.flyTo(isle.id, prop ? [prop.at[0], prop.at[1] + 1.05] : rel)
    setOverview(false)
  }

  // ---- the sheet a prop opens
  let open // { isle, prop, turn(step) } while a sheet is up
  function leave(id, href) {
    sessionStorage.setItem(REMEMBER, id)
    document.body.classList.add('leaving')
    setTimeout(() => { location.href = href }, 260)
  }
  const detail = (isle, project, label) => h('a', { className: 'enter', href: project.link, textContent: `${label} →`, onclick: event => { event.preventDefault(); leave(isle.id, project.link) } })
  const extras = project => (project.links ?? []).map(link => h('a', { href: link.href, target: '_blank', rel: 'noopener', textContent: `${link.label} ↗` }))
  const closer = () => h('button', { className: 'close', type: 'button', textContent: '✕', ariaLabel: '合上', onclick: shut })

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
    return h('article', { className: 'book' }, closer(),
      h('section', { className: 'page' },
        h('p', { className: 'kicker', textContent: 'HOME · 关于我' }),
        h('h2', { textContent: '你好，我是 Leido' }),
        about.lines.map(line => h('p', { textContent: line })),
        h('dl', {}, about.rows.map(([key, value]) => [h('dt', { textContent: key }), h('dd', { textContent: value })]))),
      h('section', { className: 'page' },
        h('h3', { textContent: '怎么玩' }),
        h('ol', {},
          h('li', {}, h('b', { textContent: '走和飞' }), h('span', { textContent: 'WASD 或方向键移动，按住空格用喷气背包。掉下去会被接回来。' })),
          h('li', {}, h('b', { textContent: '找到两样东西' }), h('span', { textContent: '每座岛上有一本设计案 ✎ 和一台 demo 机 ▶，走近按 E。' })),
          h('li', {}, h('b', { textContent: '也可以只用点的' }), h('span', { textContent: '点岛屿、道具或星星，宇航员会自己过去。' }))),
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
      h('img', { src: item.thumb, alt: '', loading: 'lazy' }), item.type !== 'image' && h('i', { textContent: '▶' })))
    let at = 0
    function show(i) {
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
        h('span', { className: 'pager' }, reel.length > 1 && [h('button', { type: 'button', textContent: '←', ariaLabel: '上一个', onclick: () => show(at - 1) }), count, h('button', { type: 'button', textContent: '→', ariaLabel: '下一个', onclick: () => show(at + 1) })]),
        h('span', { style: 'display:inline-flex;gap:14px;align-items:center' }, extras(project), detail(isle, project, '查看详情'))))
    show(0)
    return Object.assign(node, { turn: step => show(at + step) })
  }

  function use(isle, prop) {
    const node = prop.kind === 'doc' ? book(isle) : prop.kind === 'demo' ? screen(isle) : noticeBoard()
    sheet.replaceChildren(node)
    sheet.hidden = false
    banner.hidden = true
    open = { isle, prop, turn: node.turn }
    keys.clear()
    pending = undefined
    seen.add(`${groupOf(isle)}:${prop.kind}`)
    sessionStorage.setItem(SEEN, JSON.stringify([...seen]))
    mark()
    node.querySelector('.close').focus({ preventScroll: true })
  }
  function shut() {
    if (!open) return
    open = undefined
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
  let offered
  function offer(target) {
    const key = target && `${target.isle.id}:${target.prop.kind}`
    if (key === offered) return
    offered = key
    prompt.hidden = !target
    if (target) prompt.replaceChildren(h('kbd', { textContent: 'E' }), `${propNames[target.prop.kind].verb}${propNames[target.prop.kind].label}`)
  }
  prompt.onclick = () => { const target = reach(); if (target) use(target.isle, target.prop) }

  // ---- stars: collected by flying through them, remembered for the visit
  const tally = $('stars')
  for (const id of recall(STARS)) if (pickups.some(star => star.id === id)) world.taken.add(id)
  const count = () => { tally.textContent = `✦ ${world.taken.size} / ${pickups.length}` }
  count()
  function collect() {
    const p = world.actor.p
    for (const star of pickups) {
      if (world.taken.has(star.id) || Math.hypot(star.at[0] - p[0], star.at[1] - p[1] - 0.45, star.at[2] - p[2]) > REACH) continue
      world.taken.add(star.id)
      sessionStorage.setItem(STARS, JSON.stringify([...world.taken]))
      count()
      tally.classList.remove('got')
      void tally.offsetWidth
      tally.classList.add('got')
      if (world.taken.size === pickups.length) say('✦ 集齐了全部星星 —— 流星雨为你下起来了', 5000)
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
      if (!discover('jelly')) say('燃料加满了')
    }
    if (within(world.adrift.ufo, 3)) startle()
    if (world.adrift.rock.some(q => within(q, 1.7))) discover('meteor')
  }
  function startle() {
    world.spook = 3.5
    discover('ufo')
  }

  // ---- input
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
      setOverview(false)
      pending = undefined
    } else if ((event.code === 'KeyE' || (event.code === 'Enter' && !control)) && !event.repeat) {
      const target = reach()
      if (target) use(target.isle, target.prop)
    } else if (event.code === 'KeyM') setOverview(!overview)
    else if (event.code === 'Escape') setOverview(false)
  })
  window.addEventListener('keyup', event => keys.delete(event.code))
  window.addEventListener('blur', () => keys.clear())
  $('overview').onclick = () => { setOverview(!overview); canvas.focus() }
  const held = (...codes) => codes.some(code => keys.has(code))

  // drag orbits, wheel zooms, a tap that did not travel sends the astronaut there
  let drag
  canvas.onpointerdown = event => {
    drag = { x: event.clientX, y: event.clientY, yaw: camera.yaw, pitch: camera.pitch, moved: 0 }
    canvas.setPointerCapture(event.pointerId)
    canvas.classList.add('dragging')
  }
  canvas.onpointermove = event => {
    if (!drag) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy))
    if (drag.moved < 5) return
    camera.yaw = drag.yaw - dx * 0.006
    camera.pitch = Math.max(0.08, Math.min(1.2, drag.pitch + dy * 0.006))
  }
  canvas.onpointerup = canvas.onpointercancel = event => {
    if (!drag) return
    const tapped = event.type === 'pointerup' && drag.moved < 5
    drag = undefined
    canvas.classList.remove('dragging')
    if (!tapped) return
    const box = canvas.getBoundingClientRect()
    const view = makeCamera(world, { camera }, art.width, art.height)
    const ray = splatScreenRays(view, art.width, art.height)((event.clientX - box.left) / art.scale, (event.clientY - box.top) / art.scale)
    const hit = stage.poke(ray.origin, ray.direction)
    if (!hit) return
    const part = stage.rig.names[hit.part]
    const star = pickups.find(candidate => candidate.id === part)
    if (star) {
      // a tapped star: fly through it, then back to the island just left
      pending = undefined
      player.flyThrough(star.at)
      setOverview(false)
    } else if (part === 'avatar') player.state.squash.v = 6
    else if (part === 'ufo') startle()
    else if (/^(jelly|rock)-/.test(part)) {
      // something adrift: go and touch it
      const [kind, index] = part.split('-')
      pending = undefined
      player.flyThrough(world.adrift[kind][index])
      setOverview(false)
    } else if (/^comet-/.test(part)) return
    else {
      // the islands stand still and are not rig parts: which one was tapped is a matter of where
      const isle = isles.filter(candidate => Math.hypot(hit.p[0] - candidate.at[0], hit.p[2] - candidate.at[2]) < candidate.r + 0.8 && Math.abs(hit.p[1] - candidate.at[1]) < 9)
        .sort((a, b) => Math.abs(hit.p[1] - a.at[1]) - Math.abs(hit.p[1] - b.at[1]))[0]
      if (!isle) return
      const rel = [hit.p[0] - isle.at[0], hit.p[2] - isle.at[2]]
      travel(isle, rel, isle.props.find(prop => Math.hypot(rel[0] - prop.at[0], rel[1] - prop.at[1]) < 0.95))
    }
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    zoom = Math.max(FOLLOW.near, Math.min(FOLLOW.far, zoom * Math.exp(event.deltaY * 0.001)))
  }, { passive: false })

  // ---- the frame
  let last, elapsed = 0, frames = 0, stamp, fps = 0
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = last === undefined ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now

    // steering is relative to the camera: up the screen is away from it
    const pose = renderer.cameraPose(world, { camera, width: art.width, height: art.height })
    const along = Math.hypot(pose.back[0], pose.back[2]) || 1, across = Math.hypot(pose.right[0], pose.right[2]) || 1
    const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'), sideways = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
    const events = player.step(dt, {
      x: (-pose.back[0] / along) * forward + (pose.right[0] / across) * sideways,
      z: (-pose.back[2] / along) * forward + (pose.right[2] / across) * sideways,
      jet: keys.has('Space')
    })
    for (const event of events) {
      if (event.type === 'respawn') say('掉进星海了 —— 已经把你接回上一座岛')
      if (event.type === 'land') announce(event.id)
    }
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
      : overview ? { target: centre, dist: OVERVIEW }
      : { target: [p[0], p[1] + 0.9, p[2]], dist: zoom }
    const glide = 1 - Math.exp(-dt * (overview ? 3 : 4.5)), pull = 1 - Math.exp(-dt * 2.4)
    camera.target = camera.target.map((value, i) => value + (aim.target[i] - value) * glide)
    camera.dist += (aim.dist - camera.dist) * pull
    renderer.render(world, { width: art.width, height: art.height, time: elapsed, camera, changedRows })

    const tank = player.state.fuel
    fuel.hidden = tank > 0.995 && !!player.state.on
    fuel.firstElementChild.style.transform = `scaleX(${tank.toFixed(3)})`
    fuel.classList.toggle('low', tank < 0.25)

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
    world, player, renderer, camera, art, keys, seen, eggs,
    get fps() { return fps }, get overview() { return overview }, get open() { return open && `${groupOf(open.isle)}:${open.prop.kind}` },
  }
}

start().catch(error => {
  console.error(error)
  fallback(`岛群没能启动（${error.message}）。下面是全部项目：`)
})
