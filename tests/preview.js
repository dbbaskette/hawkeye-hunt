import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
page.on('pageerror', console.error)
page.on('console', (msg) => console.log(msg.text()))
await page.goto('http://127.0.0.1:5173')
await page.waitForSelector('.ready', { timeout: 5000 })
for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [844, 390],
  [768, 1024],
  [390, 680],
]) {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(350)
  await page.screenshot({ path: 'test-results/' + width + '-' + height + '.png' })
}
await page.click('#start')
await page.waitForTimeout(4800)
await page.screenshot({ path: 'test-results/play.png' })
await browser.close()
