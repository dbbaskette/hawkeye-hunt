export const HAWKS = 10
export const FETCH_TIME = 3
export const PICKUP_TIME = 1.55
export const BIG_BONUS = 250
export const PERFECT = 1000

export class Hunt {
  constructor(random = Math.random, flockSize = 2) {
    this.random = random
    this.flockSize = flockSize
    this.round = 1
    this.score = this.shots = this.hits = this.streak = this.longest = 0
    this.catches = this.fetches = 0
    this.played = 0
    this.startRound()
  }

  startRound() {
    this.phase = 'intro'
    this.wait = 1.45
    this.birds = []
    this.marks = Array(HAWKS).fill('waiting')
    this.presented = this.tally = 0
    this.goal = Math.min(10, 6 + Math.floor((this.round - 1) / 2))
    this.bigIndex = this.flockSize + Math.floor(this.random() * (HAWKS - this.flockSize))
    this.ammo = 3
    this.retrieval = null
  }

  launch() {
    this.phase = 'flying'
    this.birds = []
    this.ammo = 3
    this.time = Math.max(3.6, 6.3 - 0.23 * (this.round - 1))
    const firstSide = this.random() < 0.5 ? 1 : -1
    const firstHigh = this.random() < 0.5
    for (let i = 0; i < this.flockSize; i++) {
      const index = this.presented++
      const big = index === this.bigIndex
      this.marks[index] = 'flying'
      this.birds.push({
        index,
        big,
        remaining: big ? 2 : 1,
        age: 0,
        escape: 0,
        side: i ? -firstSide : firstSide,
        high: i ? !firstHigh : firstHigh,
        speed: (0.9 + this.random() * 0.25) * Math.min(2.1, 1 + (this.round - 1) * 0.115),
        phase: this.random() * Math.PI * 2,
        scale: big ? 1.65 : 0.94 + this.random() * 0.15,
      })
    }
  }

  finishFlight() {
    this.phase = 'settle'
    this.wait = this.birds.length ? 1.25 : 0.85
    for (const b of this.birds) this.marks[b.index] = 'missed'
    if (this.birds.length) this.streak = 0
  }

  advance(dt) {
    if (this.ended) return
    this.played += dt
    if (this.retrieval) {
      this.retrieval.elapsed += dt
      if (this.retrieval.elapsed >= FETCH_TIME) {
        this.fetches++
        this.retrieval = null
      }
    }
    if (this.phase === 'flying') {
      for (const bird of this.birds) bird.age += dt
      this.time -= dt
      if (this.time <= 0) this.finishFlight()
      return
    }
    for (const bird of this.birds) bird.escape += dt
    this.wait -= dt
    if (this.wait > 0 || this.retrieval) return
    if (this.phase === 'clear') {
      this.round++
      this.startRound()
    } else if (this.presented < HAWKS) {
      this.launch()
    } else if (this.tally < this.goal) {
      this.ended = true
    } else {
      this.phase = 'clear'
      this.birds = []
      this.wait = 1.8
      if (this.tally === HAWKS) this.score += PERFECT
    }
  }

  shoot(target) {
    if (this.phase !== 'flying') return
    this.shots++
    this.ammo--
    const index = this.birds.indexOf(target)
    let points = 0,
      caught = false,
      fetch = false
    if (index < 0) {
      this.streak = 0
    } else {
      this.hits++
      this.longest = Math.max(this.longest, ++this.streak)
      caught = --target.remaining === 0
      fetch = caught && target.big
      if (caught) {
        this.birds.splice(index, 1)
        this.marks[target.index] = 'caught'
        this.tally++
        this.catches++
        points = 100 + (this.round - 1) * 25
        if (fetch) {
          points += BIG_BONUS
          this.retrieval = { bird: target, elapsed: 0 }
        }
        this.score += points
      }
    }
    if (!this.ammo || !this.birds.length) this.finishFlight()
    return { hit: index >= 0, points, caught, fetch }
  }
}

// Normalized swoops keep the same bird under the pointer after a resize.
export function flight(bird, w, h) {
  const { age, phase, side, scale, speed, escape } = bird
  const size = Math.min(Math.max(60, Math.min(w * 0.165, h * 0.144)) * scale, h * 0.26)
  const sweep = age * speed * 1.44 + 0.42 + 0.23 * Math.sin(phase)
  const direction = Math.sin(sweep) >= 0 ? side : -side
  const x = w / 2 - side * (w * 0.48 - size * 0.5) * Math.cos(sweep)
  const top = Math.max(60, h * 0.12) + size * 0.52
  const bottom = h * 0.69 - size * 0.5
  const wave = Math.sin(age * speed * 2.44 + phase) * 0.19 + Math.sin(sweep * 3) * 0.068
  const y = top + (bottom - top) * ((bird.high ? 0.26 : 0.74) + wave) - escape * h
  return { x, y, size, direction, flap: age * 11 + phase + escape * 16 }
}

export function findBird(birds, x, y, w, h, touch) {
  let best = Infinity
  let target
  for (const bird of birds) {
    const pos = flight(bird, w, h)
    const radius = pos.size * 0.47 + (touch ? 12 : 3)
    const d = Math.hypot(pos.x - x, (pos.y - y) * 1.08) / radius
    if (d < 1 && d < best) {
      target = bird
      best = d
    }
  }
  return target
}
