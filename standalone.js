// Package the built game as one offline, double-clickable HTML file.
import { readFile, writeFile } from 'node:fs/promises'
const read = (path) => readFile('dist/' + path, 'utf8')
let html = await read('index.html')
const jsTag = html.match(/<script [^>]*src="\.\/([^"]+)"><\/script>/)
const cssTag = html.match(/<link rel="stylesheet" [^>]*href="\.\/([^"]+)">/)
const js = await read(jsTag[1])
const css = await read(cssTag[1])
const art = {
  './RockyTop.mp3': 'data:audio/mpeg;base64,' + (await readFile('dist/RockyTop.mp3')).toString('base64'),
}
for (const name of ['lake', 'hawks', 'vols', 'fetch']) {
  const url = './art/' + name + '.png'
  art[url] = 'data:image/png;base64,' + (await readFile('dist/' + url)).toString('base64')
}
html = html
  .replace(
    jsTag[0],
    () =>
      '<script type="module">window.gameArt=' +
      JSON.stringify(art) +
      ';\n' +
      js.replaceAll('</script', '<\\/script') +
      '</script>',
  )
  .replace(cssTag[0], () => '<style>' + css + '</style>')
  .replace('./icon.svg', 'data:image/svg+xml,' + encodeURIComponent(await read('icon.svg')))
await writeFile('dist/Hawkeye-Hunt.html', html)
