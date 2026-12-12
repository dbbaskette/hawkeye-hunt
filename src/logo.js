// The sign is painted on an integer grid, including the bevels and extrusion.
const letters = {
  G: ['011110','111111','110011','110000','110111','110011','111111','011110'],
  O: ['011110','111111','110011','110011','110011','110011','111111','011110'],
  D: ['111110','111111','110011','110011','110011','110011','111111','111110'],
  B: ['111110','111111','110011','111110','111111','110011','111111','111110'],
  ' ': Array(8).fill('000'),
  '!': ['11','11','11','11','11','11','00','11'],
  H: ['110011', '110011', '110011', '111111', '111111', '110011', '110011', '110011'],
  A: ['011110', '111111', '110011', '110011', '111111', '111111', '110011', '110011'],
  W: [
    '110000011',
    '110000011',
    '110000011',
    '110010011',
    '110111011',
    '111111111',
    '111101111',
    '011000110',
  ],
  K: ['110011', '110011', '110110', '111100', '111100', '110110', '110011', '110011'],
  E: ['11111', '11111', '11000', '11110', '11110', '11000', '11111', '11111'],
  Y: ['110011', '110011', '110011', '011110', '001100', '001100', '001100', '001100'],
  U: ['110011', '110011', '110011', '110011', '110011', '110011', '111111', '011110'],
  N: ['1100011', '1110011', '1111011', '1111011', '1101111', '1101111', '1100111', '1100011'],
  T: ['111111', '111111', '001100', '001100', '001100', '001100', '001100', '001100'],
}
export function paintLogo(canvas, reward = false) {
  const w = (canvas.width = reward ? 178 : 162)
  canvas.height = reward ? 34 : 64
  const ctx = canvas.getContext('2d')
  const navy = '#101431'
  function box(x, y, width, height, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)
  }
  // Checkerboard pennants behind the second line.
  const flagX = reward ? 59 : 49
  const flagY = reward ? 7 : 38
  for (const side of [1, -1]) {
    ctx.save()
    ctx.translate(w / 2, 0)
    ctx.scale(side, 1)
    for (const [pad, dy, color] of [
      [2, 2, navy],
      [2, 0, navy],
      [0, 0, null],
    ]) {
      for (let x = flagX; x < flagX + 29; x++) {
        const offset = Math.round(Math.sin((x - flagX + 5) / 6) * 2)
        for (let j = 0; j < 15; j++) {
          if (x > flagX + 28 - Math.min(j, 14 - j)) continue
          const cream = (Math.floor(x / 5) + Math.floor(j / 5)) % 2
          const fill = cream ? (x < flagX + 8 ? '#e6b598' : '#fff8de') : x < flagX + 8 ? '#cc4517' : '#ff7512'
          box(x - pad, flagY + j + offset + dy - pad, 1 + 2 * pad, 1 + 2 * pad, color || fill)
        }
      }
    }
    ctx.restore()
  }
  function word(text, top, sx, sy, colors) {
    const forms = [...text].map((c) => letters[c])
    const width = forms.reduce((n, form) => n + form[0].length * sx + 3, -3)
    let left = Math.floor((w - width) / 2)
    const blocks = []
    for (const form of forms) {
      form.forEach((row, y) =>
        [...row].forEach((c, x) => {
          if (c === '1') blocks.push([left + x * sx, top + y * sy])
        }),
      )
      left += form[0].length * sx + 3
    }
    for (const [pad, dy, color] of [
      [2, 4, navy],
      [2, 2, navy],
      [2, 0, navy],
      [0, 3, colors[4]],
      [0, 1, colors[3]],
    ]) {
      for (const [x, y] of blocks) box(x - pad, y + dy - pad, sx + pad * 2, sy + pad * 2, color)
    }
    for (const [x, y] of blocks) {
      box(x, y, sx, sy, y - top >= 4 * sy ? colors[2] : colors[1])
      if (!blocks.some(([a, b]) => a === x && b === y - sy)) box(x, y, sx, 1, colors[0])
      if (!blocks.some(([a, b]) => a === x && b === y + sy)) box(x, y + sy - 1, sx, 1, colors[3])
    }
  }
  if (reward) {
    word('GOOD BOY!', 3, 2, 3, ['#fffacf', '#ffcf33', '#ff9011', '#ed570d', '#a23220'])
    return
  }
  box(20, 26, 122, 11, navy)
  word('HAWKEYE', 3, 3, 3, ['#ffffff', '#fffced', '#ffedbb', '#f7ba68', '#ae4632'])
  box(25, 30, 112, 7, navy)
  box(34, 34, 9, 10, navy)
  word('HUNT', 33, 4, 3, ['#fff6a3', '#ffac1b', '#ff7710', '#eb420b', '#942638'])
}
