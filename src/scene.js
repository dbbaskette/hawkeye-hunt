import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Texture,
  SRGBColorSpace,
  LinearFilter,
  DoubleSide,
} from 'three'
import { flight, PICKUP_TIME, FETCH_TIME } from './game.js'

function load(name) {
  const image = new Image()
  const url = './art/' + name + '.png'
  image.src = window.gameArt?.[url] ?? (name === 'vols' ? url + '?v=4e435711' : url)
  return image.decode().then(() => image)
}

// Sprites share the source sheets. Each frame has its own origin so the
// bird's head stays in the same place during the wing stroke.
function frame(sheet, x = 0, y = 0, w = sheet.width, h = sheet.height) {
  const texture = new Texture(sheet)
  texture.colorSpace = SRGBColorSpace
  texture.offset.set(x / sheet.width, 1 - (y + h) / sheet.height)
  texture.repeat.set(w / sheet.width, h / sheet.height)
  texture.needsUpdate = true
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  const material = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.48,
    side: DoubleSide,
    depthWrite: false,
    depthTest: false,
  })
  return { sheet, x, y, w, h, material }
}

function grass() {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 36
  const ctx = canvas.getContext('2d')
  let seed = 27
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const [layer, color] of ['#173c3e', '#3c7b25', '#92bf18', '#235a2b', '#11332b'].entries()) {
    ctx.fillStyle = color
    for (let x = -8; x < 488; x++) {
      const high = 4 + Math.pow(Math.abs(x - 240) / 240, 2) * 23
      const n = Math.round(high * (0.62 + rand() * 0.6) - layer * 1.8)
      const lean = rand() - 0.5
      for (let i = 0; i < n; i++) ctx.fillRect(x + Math.round(lean * i), 35 - i, i > n - 3 ? 1 : 3, 1)
    }
  }
  return frame(canvas)
}

function makePainter(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false })
  if (!gl) {
    // Keep the game playable on devices without WebGL 2.
    const ctx = canvas.getContext('2d')
    return {
      resize(w, h, dpr) {
        canvas.width = w * dpr
        canvas.height = h * dpr
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      },
      draw(f, x, y, w, h, angle = 0) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(angle)
        ctx.scale(Math.sign(w), 1)
        ctx.drawImage(f.sheet, f.x, f.y, f.w, f.h, -Math.abs(w) / 2, -h / 2, Math.abs(w), h)
        ctx.restore()
      },
      finish() {},
    }
  }
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: false })
  const scene = new Scene()
  const camera = new OrthographicCamera(0, 1, 1, 0, 1, 200)
  camera.position.z = 100
  const geometry = new PlaneGeometry(1, 1)
  const pool = []
  let count = 0
  return {
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      camera.right = w
      camera.top = h
      camera.updateProjectionMatrix()
    },
    draw(f, x, y, w, h, angle = 0) {
      if (!pool[count]) {
        const mesh = new Mesh(geometry, f.material)
        mesh.renderOrder = count
        scene.add(mesh)
        pool.push(mesh)
      }
      const mesh = pool[count++]
      mesh.visible = true
      mesh.material = f.material
      mesh.position.set(x, camera.top - y, 0)
      mesh.scale.set(w, h, 1)
      mesh.rotation.z = -angle
    },
    finish() {
      for (let i = count; i < pool.length; i++) pool[i].visible = false
      renderer.render(scene, camera)
      count = 0
    },
  }
}

function fleck(color) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 2, 2)
  return frame(canvas)
}

export async function makeScene(canvas) {
  const [lake, vols, hawks, fetchSheet] = await Promise.all(['lake', 'vols', 'hawks', 'fetch'].map(load))
  const background = frame(lake)
  const farmer = frame(vols, 18, 44, 840, 942)
  const dog = frame(vols, 904, 148, 620, 816)
  const run = [0, 333, 666].map((y) => frame(fetchSheet, 50, y, 660, 332))
  const carry = [0, 333, 666].map((y) => frame(fetchSheet, 810, y, 660, 332))
  const wings = [
    frame(hawks, 0, 0, 577, 540),
    frame(hawks, 627, 0, 627, 540),
    frame(hawks, 9, 693, 577, 540),
    frame(hawks, 627, 593, 627, 560),
  ]
  const stroke = [0, 3, 1, 2, 1, 3]
  const bank = grass()
  const confetti = ['#fffbbc', '#ff7317', '#ffce12', '#15112a', '#ffffff'].map(fleck)
  const { draw, finish, resize } = makePainter(canvas)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let band
  let w = 0,
    h = 0,
    falling = [],
    particles = [],
    recoil = 0,
    cheer = 0,
    activity = 0
  function bird({ x, y, size, direction, flap }, angle = 0) {
    const i = stroke[Math.floor(flap) % 6]
    const f = wings[i]
    const s = size / 574
    const dx = [-26, 4, -26, 4][i]
    const dy = [-30, -30, 71, -14][i]
    draw(f, x + direction * dx * s, y + dy * s, direction * f.w * s, f.h * s, angle)
  }
  function retrieve({ bird: hawk, elapsed }, home) {
    const start = flight(hawk, w, h)
    const width = Math.min(w * 0.39, h * 0.4)
    const shore = h - Math.min(h * 0.052, w * 0.028)
    const landing = Math.max(w * 0.28, Math.min(w * 0.45, start.x))
    const returning = elapsed >= PICKUP_TIME
    const leg = returning ? (elapsed - PICKUP_TIME) / (FETCH_TIME - PICKUP_TIME) : elapsed / PICKUP_TIME
    const progress = 0.5 - Math.cos(leg * Math.PI) * 0.5
    const pickup = landing + width * 0.35
    const x =
      pickup + (Math.min(home, w - width * 0.47) - pickup) * (returning ? progress : 1 - progress)
    const stride = reduced ? 0 : leg * 4
    const lift = Math.max(0, Math.cos(stride * 2 * Math.PI)) * width * 0.044
    const y = shore - width * 0.225 - lift
    if (!returning) {
      const fall = Math.min(1, elapsed / 0.84)
      const size = start.size * (1 - fall) + width * 0.32 * fall
      const bounce = Math.max(0, 1 - Math.abs(elapsed - 0.97) / 0.13)
      bird(
        {
          x: start.x + (landing - start.x) * fall,
          y: start.y + (shore - size * 0.48 - start.y) * fall * fall - width * 0.06 * bounce,
          direction: start.direction,
          size,
          flap: 2,
        },
        (reduced ? 0 : Math.PI * 2.12 * fall) * start.direction,
      )
    }
    // The two columns have opposite headings. Turn over the catch before
    // accelerating home so the change of silhouette reads as a pickup.
    const pose = leg < 0.07 || leg > 0.93 ? 1 : Math.floor((stride % 1) * 3)
    const frame = (returning ? carry : run)[pose]
    draw(frame, x, y, width, (width * frame.h) / frame.w)
    const sparkle = Math.abs(elapsed - PICKUP_TIME)
    if (sparkle < 0.24) {
      for (let i = 0; i < 7; i++) {
        const angle = (i * Math.PI) / 6
        const radius = width * (0.18 + sparkle)
        draw(
          confetti[i % 3],
          x + radius * Math.cos(angle),
          y - radius * Math.sin(angle),
          width * 0.055,
          width * 0.027,
          -angle,
        )
      }
    }
  }
  function tumble(dt) {
    for (const fall of falling) {
      fall.elapsed += dt
      const u = Math.min(1, fall.elapsed / 0.62)
      const start = flight(fall.bird, w, h)
      const size = start.size * (1 - 0.7 * u)
      const y = start.y + (h - start.y) * u * u - size * Math.sin(Math.PI * u) * 0.42
      const x = start.x + start.direction * start.size * 0.65 * u
      bird({ ...start, x, y, size, flap: 2 }, start.direction * u * 7)
    }
    falling = falling.filter(f => f.elapsed < 0.62)
  }
  function burst(x, y, hit, caught, downed) {
    if (downed && !reduced) falling.push({ bird: downed, elapsed: 0 })
    recoil = 0.17
    if (caught) cheer = 0.87
    if (reduced) return
    for (let i = 0; i < (hit ? 20 : 7); i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = (70 + Math.random() * 170) * (hit ? 1 : 0.55)
      particles.push({
        x,
        y,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed - 60,
        size: 3 + Math.random() * 6,
        angle,
        life: hit ? 0.56 : 0.27,
        frame: hit ? confetti[i % 2 ? 2 : 3] : confetti[4],
      })
    }
  }
  function render(dt, game) {
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth
      h = canvas.clientHeight
      resize(w, h, Math.min(devicePixelRatio, 2))
      band = null
    }
    activity += dt
    const t = reduced ? 0 : activity
    const portrait = w <= h

    const menu = !game
    draw(background, w / 2, h / 2, Math.max(w, h * 1.06), h)
    // Little glints on the lake.
    for (let i = 1; i <= 16; i++) {
      const k = Math.sin(t * 3.5 + i * 17)
      if (k > 0.5) {
        const x = w * (0.15 + ((i * 0.173) % 0.7)),
          y = h * (0.81 + ((i * 0.119) % 0.092))
        draw(confetti[0], x, y, 8 * k, 2)
        if (k > 0.9) draw(confetti[4], x, y, 2, k * 9)
      }
    }
    if (menu) {
      if (portrait && !band) {
        const top = document.querySelector('header').getBoundingClientRect().bottom + 4
        const bottom = document.querySelector('h1').getBoundingClientRect().top
        band = { mid: (top + bottom) / 2, height: bottom - top }
      }
      for (let i = 0; i < 2; i++) {
        const size = portrait
          ? Math.max(32, Math.min(0.21 * w, 0.115 * h, band.height * 0.76))
          : Math.min(0.14 * w, 0.225 * h) * (i ? 1 : 0.87)
        const x = w * (portrait ? (i ? 0.8 : 0.2) : i ? 0.88 : 0.12)
        const y = portrait ? band.mid : h * (i ? 0.345 : 0.285)
        bird(
          {
            x: x + Math.sin(t * 1.14 + i * 3) * size * 0.135,
            y: y + Math.sin(t * 2.25 + i * 2) * size * 0.104,
            size,
            direction: i ? -1 : 1,
            flap: reduced ? i : t * 6 + i * 2,
          },
          i ? -0.105 : 0.09,
        )
      }
    } else {
      band = null
      tumble(dt)
      for (const b of game.birds) if (!b.big) bird(flight(b, w, h))
      const big = game.birds.find((b) => b.big)
      if (big) {
        const pos = flight(big, w, h)
        const stunned = !reduced && big.stun > 0 && !big.escape
        bird(pos, stunned ? -0.28 * pos.direction : 0)
        if (stunned) {
          for (let i = 0; i < 3; i++) {
            const a = big.stun * 10 + i * 2.094
            const x = pos.x + Math.cos(a) * pos.size * 0.32
            const y = pos.y - (0.45 + Math.sin(a) * 0.09) * pos.size
            draw(confetti[2], x, y, 12, 4)
            draw(confetti[0], x, y, 4, 12)
          }
        }
      }
    }
    recoil = Math.max(0, recoil - dt)
    cheer = Math.max(0, cheer - dt)
    const kick = reduced ? 0 : Math.sin((recoil / 0.17) * Math.PI)
    const ready = game?.bigNext && game.wait <= 0.45
    const laughing = game?.phase === 'settle' && game.birds.length === game.flockSize
    const perfect = game?.phase === 'clear' && game.tally === game.marks.length
    const hop = cheer > 0 ? Math.min(1, Math.sin((cheer / 0.87) * Math.PI) * 1.65) : 0
    const jump = reduced ? 0 : perfect ? Math.abs(Math.sin(t * 8)) * 1.35
      : ready ? 0.85 : laughing ? 0.55 + Math.sin(t * 24) * 0.12 : hop
    const fh = menu
      ? Math.min(w * (portrait ? 0.54 : 0.34), h * (portrait ? 0.292 : 0.5))
      : Math.min(w * 0.35, h * 0.285)
    const dh = menu ? Math.min(w * 0.4, h * (portrait ? 0.265 : 0.412)) : Math.min(w * 0.26, h * 0.227)
    const fw = fh * (farmer.w / farmer.h)
    const fx = fw * 0.5 + w * (portrait ? 0.013 : 0.038)
    const fy = h - fh * 0.448
    const dx = w - dh * 0.375 - w * (portrait ? 0.015 : 0.052)
    const dy = h - dh * 0.427
    draw(farmer, fx, fy + Math.sin(t * 2.1) * fh * 0.005, fw, fh, -kick * 0.056)
    if (game?.retrieval) retrieve(game.retrieval, dx)
    else
      draw(
        dog,
        dx,
        menu ? dy : h - dh * 0.18 - dh * jump * 0.52,
        dh * 0.753,
        dh,
        Math.sin(t * 3) * 0.012 - jump * 0.09 + (laughing ? Math.sin(t * 20) * 0.12 : 0),
      )
    if (kick > 0.3) {
      const x = fx + fw * 0.48,
        y = fy - fh * 0.478
      for (let i = 0; i < 4; i++) draw(confetti[i % 2], x, y, fh * 0.27 * kick, fh * 0.054, i * 0.785)
    }
    draw(bank, w / 2, h - Math.min(h * 0.06, w * 0.038), w, Math.min(h * 0.12, w * 0.076))
    for (const p of particles) {
      p.x += p.dx * dt
      p.y += p.dy * dt
      p.dy += 530 * dt
      p.life -= dt
      const size = p.size * Math.min(1, p.life * 5)
      if (size > 0) draw(p.frame, p.x, p.y, size, size * 0.7, p.angle + p.life * 10)
    }
    particles = particles.filter((p) => p.life > 0)
    finish()
  }
  return {
    render,
    burst,
    clear() {
      falling = []
      particles = []
      recoil = cheer = 0
    },
  }
}
