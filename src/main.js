import { Hunt, findBird } from './game.js'
import { makeScene } from './scene.js'
import { paintLogo } from './logo.js'
import * as sound from './sound.js'

const $ = (id) => document.getElementById(id)
const root = $('game')
const world = $('world')
const modal = $('modal')
const digits = (value) => String(value).padStart(6, '0')
let mode = 'menu',
  game,
  best = 0,
  scene
let barkUntil = 0
let last = performance.now(),
  round = 0,
  lastMenuPaint = 0
try {
  best = Number(localStorage.getItem('hawkeye-best')) || 0
} catch {}
$('best').textContent = digits(best)
paintLogo($('logo'))
if (!document.fullscreenEnabled) $('full').hidden = true
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await root.requestFullscreen()
  } catch {
    $('full').hidden = true
  }
}
document.onfullscreenchange = () => {
  const label = document.fullscreenElement ? 'Exit full screen' : 'Full screen'
  $('full').setAttribute('aria-label', label)
  $('full').title = label
}
$('sound').onclick = () => {
  sound.toggle()
  $('sound').classList.toggle('muted', sound.muted)
  const label = sound.muted ? 'Enable sound' : 'Mute sound'
  $('sound').setAttribute('aria-label', label)
  $('sound').title = label
}

function show(next) {
  mode = next
  root.dataset.mode = mode
  const playing = mode === 'playing'
  $('best').parentElement.hidden = !!game
  $('points').parentElement.hidden = !game
  $('time').parentElement.hidden = !game
  $('pause').hidden = !playing
  $('full').hidden = !!game || !document.fullscreenEnabled
  $('reticle').hidden = $('combo').hidden = $('callout').hidden = true
  $('bark').hidden = true
  root.classList.remove('rush')
  if (modal.open) modal.close()
  if (mode === 'menu' || playing) return
  const [heading, button] = {
    help: ['HOW TO PLAY', 'GOT IT'],
    paused: ['PAUSED', 'RESUME'],
    over: ['TIME’S UP!', 'PLAY AGAIN'],
  }[mode]
  $('heading').textContent = heading
  $('instructions').hidden = mode !== 'help'
  $('results').hidden = mode !== 'over'
  $('back').hidden = mode === 'help'
  $('confirm').textContent = button
  modal.showModal()
  modal.scrollTop = 0
}

function start() {
  sound.unlock()
  scene.clear()
  game = new Hunt()
  barkUntil = 0
  round = 0
  last = performance.now()
  show('playing')
  updateHud()
}

function end() {
  const record = game.score > best
  best = Math.max(best, game.score)
  try {
    localStorage.setItem('hawkeye-best', String(best))
  } catch {}
  $('best').textContent = digits(best)
  $('total').textContent = digits(game.score)
  $('record').textContent = record ? 'NEW HIGH SCORE!' : 'BEST ' + digits(best)
  $('hits').textContent = game.hits
  $('accuracy').textContent = Math.round((game.hits / Math.max(game.shots, 1)) * 100) + '%'
  $('streak').textContent = game.longest
  sound.melody(record ? [523, 659, 784, 1047, 784, 1047, 1319] : [784, 659, 523, 392, 523], 0.13)
  show('over')
}

function menu() {
  game = null
  scene.clear()
  $('effects').replaceChildren()
  show('menu')
}
function pause() {
  if (mode === 'playing') show('paused')
}
function resume() {
  last = performance.now()
  show('playing')
  updateHud()
}
$('confirm').onclick = () => {
  if (mode === 'paused') resume()
  else if (mode === 'over') start()
  else menu()
}
$('back').onclick = menu
$('start').onclick = start
$('help').onclick = () => show('help')
$('pause').onclick = pause
modal.oncancel = (e) => {
  e.preventDefault()
  if (mode === 'paused') resume()
  else menu()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', pause)
window.addEventListener('keydown', (e) => {
  if (e.repeat || !scene) return
  if (mode === 'playing' && ['Escape', 'p', 'P'].includes(e.key)) {
    e.preventDefault()
    pause()
  } else if (mode === 'paused' && e.key.toLowerCase() === 'p') resume()
  else if (mode === 'menu' && (e.key === 'Enter' || e.key === ' ') && e.target === document.body) {
    e.preventDefault()
    start()
  }
})

function updateHud() {
  const { streak, rush, score, time, intro } = game
  if (round !== game.round) {
    round = game.round
    $('round').textContent = 'R' + round
    $('callout').textContent = 'ROUND ' + round
    sound.melody([392, 523, 659, 784, 1047], 0.12)
  }
  $('callout').hidden = !intro
  const shown = Math.ceil(time).toString().padStart(2, '0')
  if ($('time').textContent !== shown) {
    $('time').textContent = shown
    if (time < 5 && shown !== '00') sound.melody([440])
  }
  if ($('points').textContent !== digits(score)) $('points').textContent = digits(score)
  $('combo').hidden = !!intro || (!rush && streak < 2)
  const line = rush ? '2X RUSH ' + Math.ceil(rush) + 's' : streak + ' HIT STREAK'
  if ($('combo').textContent !== line) $('combo').textContent = line
  $('bark').hidden = game.played > barkUntil || !barkUntil || !!intro
  root.classList.toggle('rush', rush > 0 && !intro)
  $('combo').classList.toggle('rush', rush > 0)
}
function pop(x, y, text) {
  const el = document.createElement('div')
  el.textContent = text
  el.style.left = Math.max(64, Math.min(world.clientWidth - 64, x)) + 'px'
  el.style.top = Math.max(94, y - 24) + 'px'
  $('effects').append(el)
  el.animate(
    [{ translate: '0 0' }, { translate: '0 -32px', offset: 0.72 }, { translate: '0 -40px', opacity: 0 }],
    { duration: 680, easing: 'ease-out' },
  ).onfinish = () => el.remove()
}
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'playing' || e.button !== 0 || game.intro) return
  const { clientX: x, clientY: y } = e
  const bird = findBird(
    game.birds,
    x,
    y,
    world.clientWidth,
    world.clientHeight,
    e.pointerType !== 'mouse',
  )
  const { points, bonus } = game.shoot(bird)
  scene.burst(x, y, !!points)
  if (points) {
    pop(x, y, '+' + points)
    barkUntil = game.played + 0.66
    $('bark').textContent = bonus ? 'GO VOLS!' : ['AWOO!', 'WOOF!', 'YIP!'][game.hits % 3]
  }
  sound.fire(points, bonus, game.streak)
  updateHud()
})
world.addEventListener('pointermove', (e) => {
  if (mode !== 'playing' || e.pointerType !== 'mouse') return
  $('reticle').hidden = false
  $('reticle').style.left = e.clientX + 'px'
  $('reticle').style.top = e.clientY + 'px'
})
world.onpointerleave = () => {
  $('reticle').hidden = true
}

function tick(now) {
  requestAnimationFrame(tick)
  if (mode !== 'playing' && now - lastMenuPaint < 1000 / 30) return
  if (mode === 'help') return
  lastMenuPaint = now
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
  last = now
  if (mode === 'playing') {
    game.advance(dt)
    updateHud()
    if (game.ended) end()
  }
  scene.render(game && mode !== 'playing' ? 0 : dt, game)
}
makeScene(world)
  .then((ready) => {
    scene = ready
    root.classList.add('ready')
    scene.render(0, null)
    requestAnimationFrame(tick)
  })
  .catch((error) => {
    $('loader').textContent = 'Could not load game. Refresh to retry.'
    console.error(error)
  })
