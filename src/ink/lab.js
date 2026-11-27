// Ink Lab: the live WebGL 2 preview for the scenes in ./scenes.
// The host owns the clock, the camera and the input; the renderer only draws.
import * as kit from 'virtual:ink-toolkit'
import { createRenderer } from '@shapeshift-labs/ink-studio/src/webgl/renderer.mjs'
import { makeCamera } from '@shapeshift-labs/ink-studio/src/webgl/view.mjs'
import { splatScreenRays } from '@shapeshift-labs/ink-studio/src/webgl/splat-screen-ray.mjs'
import { createScenes } from './scenes/index.mjs'

const $ = id => document.getElementById(id)
const canvas = $('view')
const stats = $('stats')

// Screen pixels per art pixel is always a whole number, so the picture stays crisp.
const ART_WIDTH = 320
const art = { width: ART_WIDTH, height: 200, scale: 1 }
function fit() {
  const { innerWidth: w, innerHeight: h } = window
  art.scale = Math.max(2, Math.round(w / ART_WIDTH))
  art.width = Math.ceil(w / art.scale)
  art.height = Math.ceil(h / art.scale)
  canvas.style.width = `${art.width * art.scale}px`
  canvas.style.height = `${art.height * art.scale}px`
}

function start() {
  const scenes = createScenes(kit)
  const renderer = createRenderer(canvas, { toolkit: { KIT: kit.KIT, PixelLook: kit.PixelLook } })

  // `camera` is what gets drawn; it eases toward `goal`, which taps and the wheel move.
  let world, camera, goal, focused, elapsed, paused = false, last, bakeMs = 0
  const hint = $('hint')
  const overview = () => ({ target: [...world.cam.target], dist: world.cam.dist })
  function focus(isle) {
    focused = isle?.id
    goal = isle ? { target: [isle.at[0], isle.at[1] + isle.r * 0.4, isle.at[2]], dist: isle.r * 5.5 } : overview()
    hint.textContent = isle ? `▸ ${isle.title} · 点空白处返回` : '拖动旋转 · 滚轮缩放 · 点击互动'
  }
  function open(id) {
    const scene = scenes.find(s => s.id === id) ?? scenes[0]
    const began = performance.now()
    world = scene.build(scene.seed)
    bakeMs = performance.now() - began
    camera = { ...world.cam, target: [...world.cam.target] }
    focus()
    elapsed = 0
    last = undefined
    world.anim?.update(0, 0)
    world.anim?.rows.fill(0)
  }

  const select = $('scene')
  for (const scene of scenes) select.add(new Option(scene.name, scene.id))
  select.onchange = () => open(select.value)
  $('pause').onclick = event => {
    paused = !paused
    event.currentTarget.textContent = paused ? '继续' : '暂停'
  }
  $('reset').onclick = () => {
    camera.yaw = world.cam.yaw
    camera.pitch = world.cam.pitch
    focus()
  }

  // Drag orbits, wheel zooms, a tap that did not travel is passed to the scene as a poke.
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
    camera.yaw = drag.yaw - dx * 0.006
    camera.pitch = Math.max(0.05, Math.min(1.3, drag.pitch + dy * 0.006))
  }
  const release = event => {
    if (!drag) return
    const tapped = event.type === 'pointerup' && drag.moved < 5
    drag = undefined
    canvas.classList.remove('dragging')
    if (tapped && world.anim?.poke) {
      const box = canvas.getBoundingClientRect()
      const view = makeCamera(world, { camera }, art.width, art.height)
      const ray = splatScreenRays(view, art.width, art.height)(
        (event.clientX - box.left) / art.scale, (event.clientY - box.top) / art.scale)
      const hit = world.anim.poke(ray.origin, ray.direction)
      // a scene that lists its islands gets a fly-to: tap one to visit it, tap elsewhere to leave
      if (world.isles) {
        const id = hit && world.anim.rig?.names[hit.part]
        focus(id === focused ? undefined : world.isles.find(isle => isle.id === id))
      }
    }
  }
  canvas.onpointerup = canvas.onpointercancel = release
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    const home = world.cam.dist
    goal.dist = Math.max(home * 0.25, Math.min(home * 2, goal.dist * Math.exp(event.deltaY * 0.001)))
  }, { passive: false })

  let frames = 0, stamp, fps = 0, drawMs = 0
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = last === undefined ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now
    const ease = 1 - Math.exp(-dt * 4.5)
    camera.dist += (goal.dist - camera.dist) * ease
    camera.target = camera.target.map((value, i) => value + (goal.target[i] - value) * ease)
    const changedRows = []
    const stage = world.anim
    if (stage && !paused && dt > 0) {
      elapsed += dt
      stage.update(dt, elapsed)
      for (let i = 0; i < stage.rows.length; i++) if (stage.rows[i]) { changedRows.push(i); stage.rows[i] = 0 }
    }
    const began = performance.now()
    renderer.render(world, { width: art.width, height: art.height, time: elapsed, camera, changedRows })
    drawMs += performance.now() - began
    frames++
    stamp ??= now
    if (now - stamp > 500) {
      fps = Math.round(frames * 1000 / (now - stamp))
      stats.textContent = `${world.count.toLocaleString()} splats · ${art.width}×${art.height} @${art.scale}x · ` +
        `${fps} fps · draw ${(drawMs / frames).toFixed(1)} ms · bake ${Math.round(bakeMs)} ms`
      frames = 0
      drawMs = 0
      stamp = now
    }
  }

  fit()
  window.addEventListener('resize', fit)
  open(scenes[0].id)
  requestAnimationFrame(frame)

  // Handles for poking at the preview from the console.
  window.inkLab = {
    renderer, kit, art,
    get world() { return world },
    get camera() { return camera },
    get focused() { return focused },
    get fps() { return fps },
    open,
  }
}

try {
  start()
} catch (error) {
  $('error').textContent = `Ink Lab 启动失败：${error.message}`
  stats.textContent = ''
  throw error
}
