import test from 'node:test'
import assert from 'node:assert/strict'
import { Hunt, HAWKS, PERFECT, BIG_BONUS, FETCH_TIME, findBird, flight } from '../src/game.js'

function until(h, condition) {
  for (let i = 0; i < 400 && !condition(); i++) h.advance(0.05)
  assert.ok(condition())
}

function playing(size = 2) {
  const h = new Hunt(() => 0, size)
  until(h, () => h.phase === 'flying')
  return h
}

test('intro and flight breaks block shots, pairs share three attempts', () => {
  const h = new Hunt(() => 0)
  assert.equal(h.shoot(), undefined)
  assert.equal(h.shots, 0)
  h.advance(1.5)
  assert.equal(h.birds.length, 2)
  h.shoot()
  h.shoot()
  h.shoot(h.birds[0])
  assert.equal(h.ammo, 0)
  assert.equal(h.tally, 1)
  assert.equal(h.shoot(h.birds[0]), undefined)
  assert.deepEqual(h.marks.slice(0, 2), ['caught', 'missed'])
  until(h, () => h.phase === 'flying')
  assert.equal(h.ammo, 3)
  assert.equal(h.birds.length, 2)
})

test('big hawk requires two hits and counts as one catch, next flight waits for fetch', () => {
  const h = playing()
  h.shoot(h.birds[0])
  h.shoot(h.birds[0])
  until(h, () => h.phase === 'flying')
  const big = h.birds[0]
  assert.ok(big.big)
  assert.equal(h.shoot(big).points, 0)
  assert.equal(big.remaining, 1)
  assert.equal(h.retrieval, null)
  assert.equal(h.tally, 2)
  assert.equal(h.shoot(big).points, 100 + BIG_BONUS)
  assert.equal(h.retrieval.bird, big)
  assert.equal(h.tally, 3)
  assert.equal(h.hits, 4)
  assert.equal(h.ammo, 1)
  h.shoot(h.birds[0])
  h.advance(FETCH_TIME - 0.1)
  assert.equal(h.phase, 'settle')
  assert.equal(h.fetches, 0)
  h.advance(0.2)
  assert.equal(h.phase, 'flying')
  assert.equal(h.fetches, 1)
  assert.equal(h.retrieval, null)
})

test('an unfinished big hawk escapes on timeout and cannot be fetched later', () => {
  const h = playing(1)
  h.shoot(h.birds[0])
  until(h, () => h.phase === 'flying')
  const big = h.birds[0]
  h.shoot(big)
  h.advance(7)
  assert.equal(h.marks[1], 'missed')
  assert.equal(h.shoot(big), undefined)
  assert.equal(h.catches, 1)
  assert.equal(h.retrieval, null)
})

test('singles and pairs end after ten hawks if below the goal', () => {
  for (const size of [1, 2]) {
    const h = playing(size)
    while (!h.ended) {
      if (h.phase === 'flying') {
        const bird = h.birds[0]
        h.shoot(h.catches < 5 ? bird : undefined)
      } else h.advance(0.1)
    }
    assert.equal(h.tally, 5)
    assert.equal(h.presented, HAWKS)
    assert.equal(h.round, 1)
    assert.equal(h.marks.filter((m) => m === 'missed').length, 5)
  }
})

test('perfect bonus, increasing speed and goals, one big hawk every round', () => {
  const h = playing()
  const speed = h.birds[0].speed
  for (let round = 1; round <= 11; round++) {
    assert.equal(h.goal, Math.min(10, 6 + Math.floor((round - 1) / 2)))
    const prior = h.score
    while (h.phase !== 'clear') {
      if (h.phase === 'flying') h.shoot(h.birds[0])
      else h.advance(0.1)
    }
    assert.equal(h.fetches, round + Math.floor(round / 2))
    const streaks = Math.floor(round * 11 / 5) - Math.floor((round - 1) * 11 / 5)
    const base = HAWKS * (100 + 25 * (round - 1)) + BIG_BONUS + PERFECT
    assert.equal(h.score - prior, base + 4 * 25 + streaks * 100)
    until(h, () => h.phase === 'flying')
    assert.ok(h.birds[0].speed > speed)
    assert.equal(h.tally, 0)
  }
})

test('tracks a bird through rotation with generous touch margin', () => {
  const h = playing()
  h.advance(1.8)
  const b = h.birds[0]
  for (const [w, height] of [
    [1440, 900],
    [375, 810],
    [780, 390],
  ]) {
    const { x, y, size } = flight(b, w, height)
    assert.equal(findBird(h.birds, x, y, w, height, false), b)
    assert.equal(findBird([b], x + size * 0.47 + 8, y, w, height, false), undefined)
    assert.equal(findBird([b], x + size * 0.47 + 8, y, w, height, true), b)
  }
})

test('exactly meeting the goal advances without the perfect bonus', () => {
  const h = playing()
  for (let flight = 0; flight < 5; flight++) {
    if (flight < 3) {
      while (h.phase === 'flying') h.shoot(h.birds[0])
    } else h.advance(7)
    until(h, () => h.phase !== 'settle')
  }
  assert.equal(h.phase, 'clear')
  assert.equal(h.tally, h.goal)
  assert.equal(h.score, 600 + BIG_BONUS + 2 * 25 + 100)
})

test('stun pauses only the big hawk and a mixed result keeps the fetch', () => {
  const h = playing()
  h.shoot(h.birds[0])
  h.shoot(h.birds[0])
  assert.ok(h.bigNext)
  until(h, () => h.phase === 'flying')
  const [big, other] = h.birds
  const start = flight(big, 390, 844)
  h.shoot(big)
  h.advance(0.15)
  assert.deepEqual(flight(big, 390, 844), start)
  assert.ok(other.travel > 0)
  h.advance(0.1)
  assert.ok(big.travel > 0)
  h.shoot()
  h.shoot(big)
  assert.deepEqual(h.lastFetch, { big: true, points: 350 })
  assert.deepEqual(h.marks.slice(2, 4), ['caught', 'missed'])
})

test('touch crossing times stay within 40 ms across phone orientations', () => {
  function crossing(w, height) {
    const h = playing(1)
    const bird = h.birds[0]
    bird.speed = bird.scale = 1
    let ms = 0
    for (let i = 0; i < 4000; i++) {
      h.advance(0.001, w, height)
      const pos = flight(bird, w, height)
      if (findBird([bird], w / 2, pos.y, w, height, true)) ms++
      else if (ms) return ms
    }
    assert.fail('never crossed center')
  }
  const portrait = crossing(390, 844)
  const landscape = crossing(844, 390)
  assert.ok(landscape >= 350 && Math.abs(portrait - landscape) <= 40)
})

test('clearing singles accurately beats spending every attempt', () => {
  for (const [waste, expected] of [[false, 2925], [true, 2250]]) {
    const h = playing(1)
    while (h.phase !== 'clear') {
      if (h.phase === 'flying') {
        const b = h.birds[0]
        h.shoot(waste && h.ammo > b.remaining ? undefined : b)
      } else h.advance(0.1)
    }
    assert.equal(h.score, expected)
  }
})
