import {impacts} from './journey.mjs'
// 《港湾散步》 · D major, 92 BPM. Each bar holds bass, upper chord
// tones and an eighth-note melody. A zero leaves room for the tail to ring.
const score = [
  [38, [54,57,61], [0,69,74,0,76,78,0,76]],
  [37, [52,57,59], [73,0,0,69,0,0,0,0]],
  [35, [50,54,57], [0,66,69,0,71,74,0,76]],
  [31, [50,54,59], [71,0,0,0,0,0,0,0]],
  [40, [55,59,62], [0,67,71,0,74,0,71,69]],
  [42, [54,57,62], [66,0,0,69,0,74,0,0]],
  [31, [55,59,62], [0,0,76,78,0,74,0,71]],
  [33, [52,57,61], [69,0,0,0,0,0,0,0]],
  [31, [50,54,59], [0,74,78,0,81,0,0,78]],
  [42, [52,57,61], [76,0,73,0,0,69,0,0]],
  [35, [54,57,62], [0,71,74,0,78,0,76,74]],
  [33, [52,57,61], [73,0,0,0,0,0,0,0]],
  [40, [55,59,62], [0,0,67,71,0,74,0,76]],
  [42, [54,57,62], [78,0,0,76,74,0,0,69]],
  [33, [52,55,61], [71,0,69,0,0,64,66,69]],
  [38, [54,57,62], [74,0,0,0,0,0,0,0]]
]

const tick = 30 / 92
let ctx, master, timer, suspendTimer
let enabled = false
let cursor = 0
let nextTime = 0

// Harmonics have independent decay. The slightly inharmonic upper partial
// on the bells fades well before the fundamental.
const pluck = [[1,1,1], [2,.31,.55], [3,.1,.24]]
const bell = [[1,1,1], [2.008,.24,.56], [4.13,.07,.19]]
const bass = [[1,1,1], [2,.18,.48]]
function note(midi, at, length, volume, shape = pluck) {
  const hz = 440 * 2 ** ((midi - 69) / 12)
  for (const [ratio, level, decay] of shape) {
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    const stop = at + length * decay
    osc.frequency.value = hz * ratio
    amp.gain.setValueAtTime(0, at)
    amp.gain.linearRampToValueAtTime(level * volume, at + Math.min(.009, length * .06))
    amp.gain.exponentialRampToValueAtTime(.00001, stop)
    osc.connect(amp).connect(master)
    osc.start(at)
    osc.stop(stop + .01)
  }
}

function playTick(index, at) {
  const bar = Math.floor(index / 8)
  const i = index % 8
  const [low, chord, tune] = score[bar]
  const tail = bar % 4 === 3
  if (tune[i]) note(tune[i], at, tune[i+1] ? .72 : 1.55, .071, bar < 8 ? pluck : bell)
  if (i === 0) note(low, at, 2.12, .104, bass)
  if (i === 4 && !tail) note(low + (bar % 2 ? 12 : 7), at, 1.12, .064, bass)
  if (i === 2 || (i === 5 && !tail)) {
    chord.forEach((pitch, j) => note(pitch, at + .022*j, .94, i === 2 ? .039 : .027))
  }
  if (tail && i === 4 && bar !== 15) {
    note(chord[1] + 12, at, 1.35, .039, bell)
    note(chord[2] + 12, at + tick, 1.2, .031, bell)
  }
}

function schedule() {
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + .03
  while (nextTime < ctx.currentTime + .15) {
    playTick(cursor, nextTime + (cursor % 2 ? .028 : 0))
    nextTime += tick
    cursor = (cursor + 1) % (8 * score.length)
  }
}

function sync() {
  clearInterval(timer)
  clearTimeout(suspendTimer)
  if (!ctx) return
  const playing = enabled && !document.hidden
  master.gain.setTargetAtTime(playing ? .39 : 0, ctx.currentTime, .026)
  if (playing) {
    ctx.resume().catch(() => {})
    schedule()
    timer = setInterval(schedule, 75)
  } else {
    suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 145)
  }
}

// Call from a user gesture. Loading the game never starts audio.
export function setSound(on) {
  enabled = Boolean(on)
  try {
    if (enabled && !ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      ctx = new Audio()
      master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)
      document.addEventListener('visibilitychange', sync)
    }
    sync()
  } catch {
    enabled = false
  }
}

const effects = {
  years: [[74,74,74], .65, 1.15, .16, bell],
  click: [[81], 0, .13, .115, pluck],
  step: [[74,81], .066, .22, .119, pluck],
  coin: [[88,93], .085, .49, .105, bell],
  dream: [[74,78,81,86,90,93], .098, .99, .122, bell],
  turn: [[69,74,78], .11, .5, .107, pluck],
  end: [[62,66,69,74,78,81,86], .143, 1.6, .128, bell]
}

export function sfx(name) {
  if (!enabled || !ctx || document.hidden) return
  const at = ctx.currentTime + .01
  if (name === 'roll') {
    // Uneven intervals slow down as the die settles.
    const hits = [0,.07,.15,...impacts.map(ms=>ms/1000)]
    hits.forEach((dt, i) => {
      note([72,67,75,65,71,69,64,62][i], at + dt, .09, .18 - i * .012)
    })
  } else if (Object.hasOwn(effects, name)) {
    const [tones, spacing, duration, volume, shape] = effects[name]
    tones.forEach((tone, i) => note(tone, at + i * spacing, duration, volume, shape))
  }
}

let lowered=false
export function duck(active){
  if(lowered===active)return
  lowered=active
  if(ctx&&enabled&&!document.hidden)master.gain.setTargetAtTime(active ? .09 : .39,ctx.currentTime,.07)
}
