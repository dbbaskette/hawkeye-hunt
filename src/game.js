export const ROUND_TIME = 20
export const ROUNDS = 3
export const RUSH_TIME = 6

// Flight paths are normalized so a rotation or resize preserves the flock.
export class Hunt {
  constructor(random = Math.random) {
    this.random = random
    this.round = 1
    this.score = this.shots = this.hits = this.streak = this.longest = 0
    this.played = this.rush = 0
    this.startRound()
  }

  startRound() {
    this.birds = []
    this.intro = 1.15
    this.time = ROUND_TIME
    this.spawnIn = 0
    this.lane = Math.floor(this.random() * 4)
  }

  spawn() {
    this.lane = (this.lane + 1 + Math.floor(this.random() * 3)) % 4
    this.birds.push({
      age: 0,
      direction: this.random() < 0.5 ? 1 : -1,
      duration: (5.1 - this.round * 0.68) * (0.9 + this.random() * 0.24),
      lane: this.lane,
      phase: this.random() * Math.PI * 2,
      scale: 0.9 + this.random() * 0.22,
    })
  }

  advance(dt) {
    if (this.ended) return
    if (this.intro > 0) {
      this.intro -= dt
      if (this.intro > 0) return
      dt = -this.intro
      this.intro = 0
    }
    this.played += dt
    this.time = Math.max(0, this.time - dt)
    this.rush = Math.max(0, this.rush - dt)
    if (!this.time) {
      if (this.round === ROUNDS) this.ended = true
      else {
        this.round++
        this.startRound()
      }
      return
    }
    this.spawnIn -= dt
    if (this.spawnIn <= 0) {
      this.spawn()
      this.spawnIn = (1.24 - this.round * 0.19) * (this.rush ? 0.58 : 1)
    }
    for (const bird of this.birds) bird.age += dt
    this.birds = this.birds.filter((b) => b.age < b.duration)
  }

  shoot(target) {
    if (this.intro || this.ended) return
    this.shots++
    const index = this.birds.indexOf(target)
    if (index < 0) {
      this.streak = 0
      return { points: 0 }
    }
    this.birds.splice(index, 1)
    this.hits++
    this.longest = Math.max(this.longest, ++this.streak)
    const points = Math.min(200, 75 + 25 * this.streak) * (this.rush ? 2 : 1)
    this.score += points
    const bonus = !this.rush && this.streak % 5 === 0
    if (bonus) {
      this.rush = RUSH_TIME
      this.spawnIn = 0
    }
    return { points, bonus }
  }
}

export function flight(bird, w, h) {
  const { age, duration, phase, direction, lane, scale } = bird
  const t = age / duration
  const size = Math.max(64, Math.min(w * 0.165, h * 0.144)) * scale
  const u = t + 0.022 * Math.sin(t * Math.PI * 4) * Math.sin(phase)
  const x = (direction === 1 ? u : 1 - u) * (w + size) - size * 0.5
  const high = Math.max(75, h * 0.18)
  const low = h * 0.645
  const wave = Math.sin(t * 7 + phase) * 0.102 + Math.cos(t * 13 + phase) * 0.046
  const y = high + (low - high) * (0.1 + lane * 0.26 + wave)
  return { x, y, size, direction, flap: age * 11 + phase }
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
