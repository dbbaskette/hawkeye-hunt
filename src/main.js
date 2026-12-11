import { Hunt, findBird, flight, HAWKS, PERFECT, PICKUP_TIME } from './game.js'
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
let barkUntil = 0,
  flockSize = 2,
  phase
const markers = Array.from({ length: HAWKS }, () => $('marks').appendChild(document.createElement('i')))
$('flock').onclick = () => {
  flockSize = 3 - flockSize
  $('flock').lastChild.textContent = flockSize === 1 ? '1 HAWK' : '2 HAWKS'
}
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
  const label = sound.muted ? 'Enable effects' : 'Mute effects'
  $('sound').setAttribute('aria-label', label)
  $('sound').title = label
}

const track = $('track')
track.src = window.gameArt?.['./RockyTop.mp3'] ?? './RockyTop.mp3'
track.volume = 0.3
let musicEnabled = true
try {
  musicEnabled = localStorage.getItem('hawkeye-music') !== 'off'
} catch {}

function updateMusic() {
  const label = musicEnabled ? 'Mute Rocky Top' : 'Enable Rocky Top'
  $('music').setAttribute('aria-pressed', String(musicEnabled))
  $('music').title = label
  $('music').setAttribute('aria-label', label)
  if (!musicEnabled || mode !== 'playing') {
    track.pause()
    return
  }
  track.play().catch((error) => {
    if (error.name === 'AbortError') return
    musicEnabled = false
    updateMusic()
    console.warn('Soundtrack playback failed', error)
  })
}
$('music').onclick = () => {
  musicEnabled = !musicEnabled
  try {
    localStorage.setItem('hawkeye-music', musicEnabled ? 'on' : 'off')
  } catch {}
  updateMusic()
}
updateMusic()

function show(next) {
  mode = next
  updateMusic()
  root.dataset.mode = mode
  const playing = mode === 'playing'
  $('best').parentElement.hidden = !!game
  $('points').parentElement.hidden = !game
  $('ammo').hidden = !game
  $('pause').hidden = !playing
  $('full').hidden = !!game || !document.fullscreenEnabled
  $('reticle').hidden = $('tally').hidden = $('big').hidden = $('callout').hidden = true
  $('bark').hidden = true
  root.classList.remove('fetching')
  if (modal.open) modal.close()
  if (mode === 'menu' || playing) return
  const [heading, button] = {
    help: ['HOW TO PLAY', 'GOT IT'],
    paused: ['PAUSED', 'RESUME'],
    over: ['GAME OVER', 'PLAY AGAIN'],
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
  if (track.currentTime) track.currentTime = 0
  scene.clear()
  game = new Hunt(Math.random, flockSize)
  phase = null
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
  $('hits').textContent = game.catches
  $('fetches').textContent = game.fetches
  $('finalRound').textContent = game.round + ' (' + game.tally + ' of ' + game.goal + ')'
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

function bark(message) {
  barkUntil = game.played + 0.78
  $('bark').textContent = message
}

function updateHud() {
  if (round !== game.round) {
    round = game.round
    $('round').textContent = 'R' + round
    sound.melody([392, 523, 659, 784, 1047], 0.12)
  }
  if (phase !== game.phase) {
    phase = game.phase
    let banner = ''
    if (phase === 'intro') banner = 'ROUND ' + round + '\nCATCH ' + game.goal + ' OF 10'
    if (phase === 'settle' && game.birds.length) {
      banner = 'FLEW AWAY!'
      sound.melody([392, 330, 196], 0.13)
      bark('HA HA!')
    }
    if (phase === 'clear') {
      banner = game.tally === HAWKS ? 'PERFECT!\n+' + PERFECT : 'ROUND CLEAR!'
      sound.melody([523, 659, 784, 1047, 1319])
    }
    $('callout').textContent = banner
  }
  $('callout').hidden = !$('callout').textContent
  $('tally').hidden = false
  const goal = game.tally + ' / 10  ·  GOAL ' + game.goal
  if ($('goal').textContent !== goal) $('goal').textContent = goal
  markers.forEach((mark, i) => {
    const name = game.marks[i] + (i + 1 === game.goal ? ' pass' : '')
    if (mark.className !== name) mark.className = name
  })
  const shots = game.ammo + (game.ammo === 1 ? ' shot left' : ' shots left')
  if ($('ammo').ariaLabel !== shots) {
    $('ammo').ariaLabel = shots
    Array.from($('ammo').children).forEach((item, i) => item.classList.toggle('spent', i >= game.ammo))
  }
  const big = phase === 'flying' && game.birds.find((b) => b.big)
  $('big').hidden = !big
  if (big) {
    const { x, y, size } = flight(big, world.clientWidth, world.clientHeight)
    $('big').style.left = x + 'px'
    $('big').style.top = y + size * 0.46 + 'px'
    const text = big.remaining === 2 ? '2 HITS' : '1 HIT'
    if ($('big').textContent !== text) $('big').textContent = text
    $('big').classList.toggle('last', big.remaining === 1)
  }
  if ($('points').textContent !== digits(game.score)) $('points').textContent = digits(game.score)
  $('bark').hidden = game.played > barkUntil || !barkUntil || !!game.retrieval || phase === 'intro'
  root.classList.toggle('fetching', !!game.retrieval)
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
  if (mode !== 'playing' || e.button !== 0 || game.phase !== 'flying') return
  const { clientX: x, clientY: y } = e
  const bird = findBird(
    game.birds,
    x,
    y,
    world.clientWidth,
    world.clientHeight,
    e.pointerType !== 'mouse',
  )
  const { points, hit, fetch, caught } = game.shoot(bird)
  scene.burst(x, y, hit, caught)
  if (points) pop(x, y, '+' + points)
  if (caught && !game.retrieval) bark(['AWOO!', 'WOOF!', 'YIP!'][game.catches % 3])
  sound.fire(hit, fetch, Math.max(1, game.streak))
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
    const fetching = game.retrieval
    const before = fetching?.elapsed
    game.advance(dt)
    if (before < PICKUP_TIME && fetching.elapsed >= PICKUP_TIME) sound.melody([784, 1047, 1319], 0.07)
    if (fetching && !game.retrieval) bark('GO VOLS!')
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
