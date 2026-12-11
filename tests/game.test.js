import test from 'node:test'
import assert from 'node:assert/strict'
import { Hunt, findBird, flight } from '../src/game.js'

function playing() {
  const h = new Hunt(() => 0.42)
  h.advance(1.2)
  return h
}
function hit(h) {
  h.spawn()
  return h.shoot(h.birds.at(-1))
}

test('round intro blocks shots, a hit consumes exactly one bird', () => {
  const h = new Hunt()
  h.shoot()
  assert.equal(h.shots, 0)
  h.advance(1.2)
  const b = h.birds[0]
  assert.equal(h.shoot(b).points, 100)
  assert.equal(h.shoot(b).points, 0)
  assert.equal(h.hits, 1)
  assert.equal(h.shots, 2)
  assert.equal(h.streak, 0)
  assert.equal(hit(h).points, 100)
})

test('five straight hits start six seconds of double points', () => {
  const h = playing()
  assert.deepEqual(
    Array.from({ length: 5 }, () => hit(h).points),
    [100, 125, 150, 175, 200],
  )
  assert.equal(h.rush, 6)
  assert.equal(hit(h).points, 400)
  h.shoot()
  assert.equal(hit(h).points, 200)
  assert.equal(h.longest, 6)
  for (let i = 0; i < 61; i++) h.advance(0.1)
  assert.equal(h.rush, 0)
  assert.equal(hit(h).points, 125)
})

test('matches nearest hawk on resize and grants a touch margin', () => {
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

test('three faster rounds, no stale birds, score freezes on completion', () => {
  const h = playing()
  hit(h)
  const durations = []
  for (let i = 1; i <= 3; i++) {
    assert.equal(h.round, i)
    while (h.intro > 0) h.advance(0.05)
    durations.push(h.birds[0].duration)
    while (!h.ended && h.round === i) h.advance(0.05)
    if (i < 3) assert.equal(h.birds.length, 0)
  }
  assert.ok(durations[0] > durations[1] && durations[1] > durations[2])
  assert.ok(Math.round(h.played * 1000) >= 60000 && h.played < 60.16)
  assert.equal(h.ended, true)
  h.shoot(h.birds[0])
  assert.equal(h.score, 100)
  assert.equal(h.shots, 1)
})
