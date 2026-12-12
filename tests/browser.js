import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { Hunt, flight } from '../src/game.js'
import { chromium } from 'playwright'

await mkdir('test-results', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  const requests = []
  page.on('pageerror', (error) => errors.push(error))
  page.on('request', (req) => {
    if (req.url().startsWith('http')) requests.push(req.url())
  })
  // Step the frame clock in tenths of a second. Sample the game's pixels
  // immediately after a frame to locate a gold beak on the blue sky.
  await page.addInitScript(() => {
    let pending = [],
      now = 0
    window.requestAnimationFrame = (cb) => pending.push(cb)
    window.step = (count, locate) => {
      const canvas = document.querySelector('#world')
      now = Math.max(performance.now(), now)
      for (let i = 0; i < count; i++) {
        const frame = pending
        pending = []
        now += 100
        frame.forEach((cb) => cb(now))
      }
      if (!locate) return
      const ctx = document.createElement('canvas').getContext('2d')
      const w = (ctx.canvas.width = canvas.clientWidth)
      const h = (ctx.canvas.height = canvas.clientHeight)
      ctx.drawImage(canvas, 0, 0, w, h)
      const pixels = ctx.getImageData(0, 0, w, h).data
      let sx = 0,
        sy = 0,
        n = 0
      for (let y = 78; y < h * 0.67; y++)
        for (let x = 15; x < w - 15; x++) {
          const offset = (y * w + x) * 4
          const [r, g, b] = pixels.subarray(offset, offset + 3)
          if (r > 235 && g > 160 && g < 220 && b < 45) {
            sx += x
            sy += y
            n++
          }
        }
      if (n > 30) return [Math.round(sx / n), Math.round(sy / n)]
    }
  })
  const step = (n, locate = false) => page.evaluate(([n, locate]) => window.step(n, locate), [n, locate])
  const tap = (id) => page.locator('#' + id).tap({ force: true })
  const screen = (name) => page.screenshot({
    path: 'test-results/' + name + '.png',
    animations: 'disabled',
  })
  const url = pathToFileURL('dist/Hawkeye-Hunt.html').href
  await page.goto(url)
  await page.waitForSelector('.ready', { state: 'attached', timeout: 8000 })
  assert.equal(await page.evaluate(() => !!document.querySelector('#world').getContext('webgl2')), true)
  await step(2)
  await screen('mobile')
  await tap('help')
  assert.ok(await page.isVisible('#instructions'))
  await screen('help')
  await tap('confirm')
  await tap('sound')
  assert.ok(await page.isVisible('#mute'))
  await tap('sound')
  await tap('flock')
  assert.match(await page.textContent('#flock'), /1 HAWK/)
  await tap('start')
  const waitForTrack = () =>
    page.waitForFunction(
      () => {
        const audio = document.getElementById('track')
        return (
          audio.loop &&
          !audio.paused &&
          audio.currentTime > 0 &&
          audio.duration > 69 &&
          audio.duration < 70
        )
      },
      null,
      { polling: 100, timeout: 5000 },
    )
  await waitForTrack()
  await tap('pause')
  await tap('music')
  assert.ok(await page.locator('#track').evaluate((audio) => audio.paused))
  await tap('music')
  await tap('confirm')
  await waitForTrack()
  await step(16)
  await screen('first')
  let sawBig = false
  for (let i = 0; i < 10; i++) {
    const target = await step(4, true)
    assert.ok(target, 'hawk visible')
    const big = await page.isVisible('#big')
    if (big) {
      sawBig = true
      await screen('big')
      assert.equal(await page.textContent('#big'), '2 HITS')
      await page.touchscreen.tap(...target)
      assert.equal(await page.textContent('#big'), '1 HIT')
      await screen('tagged')
    }
    await page.touchscreen.tap(...target)
    assert.equal(await page.locator('#marks .caught').count(), i + 1)
    if (big) {
      await step(10)
      await screen('running')
      await tap('pause')
      assert.ok(await page.locator('#track').evaluate((audio) => audio.paused))
      await step(35)
      await tap('confirm')
      await waitForTrack()
      assert.ok(await page.isVisible('#game.fetching'))
      await step(11)
      assert.ok(await page.isVisible('#reward'))
      assert.equal(await page.textContent('#catchScore'), '+350')
      await screen('carrying')
      await page.setViewportSize({ width: 844, height: 390 })
      await step(1)
      await screen('landscape')
      await page.setViewportSize({ width: 390, height: 844 })
      await step(9)
      assert.equal(await page.isVisible('#game.fetching'), false)
    } else await step(10)
  }
  assert.ok(sawBig)
  assert.match(await page.textContent('#callout'), /PERFECT/)
  assert.equal(await page.textContent('#points'), '002925')
  await step(36)
  assert.equal(await page.textContent('#round'), 'R2')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await page.textContent('#heading'), 'PAUSED')
  await tap('confirm')
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 3; j++) await page.touchscreen.tap(24, 675)
    await step(14)
  }
  assert.equal(await page.textContent('#heading'), 'GAME OVER')
  assert.ok(await page.locator('#track').evaluate((audio) => audio.paused))
  assert.equal(await page.textContent('#hits'), '10')
  assert.equal(await page.textContent('#fetches'), '1')
  assert.equal(await page.textContent('#accuracy'), '27%')
  await screen('results')
  await tap('confirm')
  assert.equal(await page.textContent('#points'), '000000')
  await tap('pause')
  await tap('back')
  await page.reload()
  await page.waitForSelector('.ready', { state: 'attached', timeout: 8000 })
  assert.equal(await page.textContent('#best'), '000000')
  await tap('flock')
  assert.equal(await page.textContent('#best'), '002925')
  await tap('flock')
  await page.setViewportSize({ width: 1366, height: 768 })
  await step(2)
  await screen('desktop')
  await page.click('#start', { force: true })
  await step(18)
  assert.equal(await page.locator('#marks .flying').count(), 2)
  await screen('pair')
  await page.mouse.click(300, 670)
  assert.equal(await page.locator('#ammo i.spent').count(), 1)
  await step(64)
  await screen('escape')
  assert.equal(await page.locator('#marks .missed').count(), 2)
  // Reproduce a mixed outcome in pairs. Only the missed bird should get an X.
  await tap('pause')
  await tap('back')
  await page.evaluate(() => { Math.random = () => 0.15 })
  await page.click('#start', { force: true })
  const hunt = new Hunt(() => 0.15)
  async function progress(n) {
    for (let i = 0; i < n; i++) hunt.advance(0.1, 1366, 768)
    await step(n)
  }
  async function catchAt(i) {
    const bird = hunt.birds[i]
    const pos = flight(bird, 1366, 768)
    await page.mouse.click(pos.x, pos.y)
    hunt.shoot(bird)
  }
  await progress(17)
  await catchAt(0)
  await catchAt(0)
  await progress(11)
  await page.mouse.click(12, 680)
  await catchAt(1)
  await catchAt(1)
  await progress(21)
  assert.ok(await page.isVisible('#reward'))
  assert.ok(await page.isHidden('#callout'))
  assert.equal(await page.locator('#marks .missed').count(), 1)
  assert.equal(await page.textContent('#goal'), '3 TO PASS')
  assert.equal(await page.locator('#effects div').count(), 0)
  await screen('mixed')
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    browser.version(),
    'offline WebGL, music, touch, two hits, fetch, pause, rotate, finish, replay, persistence, mouse',
  )
} finally {
  await browser.close()
}
