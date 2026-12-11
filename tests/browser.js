import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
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
  const screen = (name) => page.screenshot({ path: 'test-results/' + name + '.png' })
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
  await tap('start')
  await step(13)
  for (let i = 1; i <= 5; i++) {
    let target
    await step(6)
    for (let attempt = 0; attempt < 25 && !target; attempt++) target = await step(1, true)
    assert.ok(target, 'bird visible')
    await page.touchscreen.tap(...target)
    assert.equal(Number(await page.textContent('#points')), i * 100 + i * (i - 1) * 12.5)
  }
  await step(3)
  await screen('rush')
  assert.match(await page.textContent('#combo'), /RUSH/)
  assert.ok(await page.isVisible('#bark'))
  await tap('pause')
  const timer = await page.textContent('#time')
  await step(20)
  assert.equal(await page.textContent('#time'), timer)
  await tap('confirm')
  await page.setViewportSize({ width: 844, height: 390 })
  await step(30)
  await screen('landscape')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await page.textContent('#heading'), 'PAUSED')
  await tap('confirm')
  await page.setViewportSize({ width: 390, height: 844 })
  for (let i = 0; i < 12; i++) await step(50)
  assert.equal(await page.textContent('#heading'), 'TIME’S UP!')
  assert.equal(await page.textContent('#accuracy'), '100%')
  assert.equal(await page.textContent('#total'), '000750')
  await screen('results')
  await tap('confirm')
  assert.equal(await page.textContent('#points'), '000000')
  await tap('pause')
  await tap('back')
  await page.reload()
  await page.waitForSelector('.ready', { state: 'attached', timeout: 8000 })
  assert.equal(await page.textContent('#best'), '000750')
  await page.setViewportSize({ width: 1366, height: 768 })
  await step(2)
  await screen('desktop')
  await page.mouse.click(680, 470)
  const target = await step(21, true)
  await page.mouse.click(...target)
  assert.equal(await page.textContent('#points'), '000100')
  await step(6)
  await screen('mouse')
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    browser.version(),
    'offline WebGL, touch, rush, pause, rotate, finish, replay, persistence, mouse',
  )
} finally {
  await browser.close()
}
