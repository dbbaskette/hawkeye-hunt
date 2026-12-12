// Small synthesized arcade cues. No network or audio files required.
let audio, output, noise
export let muted = false
export function unlock() {
  if (!window.AudioContext) return
  if (!audio) {
    audio = new AudioContext()
    output = audio.createGain()
    output.connect(audio.destination)
    noise = audio.createBuffer(1, audio.sampleRate * 0.3, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (audio.state === 'suspended') audio.resume()
}
export function toggle() {
  unlock()
  muted = !muted
  if (output) output.gain.value = muted ? 0 : 1
  if (!muted) melody([660, 880])
}
function note(hz, to, delay, length, volume, type) {
  if (!audio || muted) return
  const start = audio.currentTime + delay
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(volume, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  gain.connect(output)
  let source
  if (type === 'noise') {
    source = audio.createBufferSource()
    source.buffer = noise
    const filter = audio.createBiquadFilter()
    filter.frequency.value = hz
    source.connect(filter).connect(gain)
  } else {
    source = audio.createOscillator()
    source.type = type
    source.frequency.setValueAtTime(hz, start)
    source.frequency.exponentialRampToValueAtTime(to, start + length * 0.75)
    source.connect(gain)
  }
  source.start(start)
  source.stop(start + length)
}
export function melody(notes, step = 0.105) {
  notes.forEach((hz, i) => note(hz, hz, i * step, 0.29, 0.07, 'square'))
}
export function fire(hit, bonus, streak) {
  note(1900, 300, 0, 0.25, 0.48, 'noise')
  note(150, 37, 0, 0.24, 0.38, 'triangle')
  if (!hit) return
  const pitch = [660, 784, 880, 988, 1175][(streak - 1) % 5]
  note(pitch, pitch, 0.05, 0.18, 0.08, 'square')
  note(pitch * 1.5, pitch * 1.5, 0.12, 0.19, 0.06, 'square')
  if (bonus) melody([523, 659, 784, 1047, 1319, 1568])
  // A quick two-part yip from the sidelines.
  if (streak === 1 || bonus) doubleBark(0.2)
}

export function doubleBark(delay = 0) {
  for (const t of [delay, delay + 0.15]) {
    note(195, 475, t, 0.07, 0.075, 'sawtooth')
    note(475, 120, t + 0.04, 0.13, 0.07, 'sawtooth')
    note(700, 1, t, 0.125, 0.15, 'noise')
  }
}
