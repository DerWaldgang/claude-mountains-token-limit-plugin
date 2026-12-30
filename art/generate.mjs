// Рисует панораму: небо, облака, снежные хребты, вайнахские башни, луга и лес.
// Запуск: node generate.mjs day|night <файл.svg> — одна картинка; node generate.mjs ts <файл.ts> — обе для hooks/panorama.ts.
// В VS Code картинку растеризует вебвью, поэтому SVG держим лёгким: без фильтров, без clip-path и групповой прозрачности, пути сжаты.
import { writeFileSync } from 'node:fs'
const W = 1600, H = 150, R = 14

const draw = NIGHT => {
const P = NIGHT
  ? { sky: ['#131c2b', '#33455a'], farL: ['#4d6076', '#3c4e62'], farD: ['#35475b', '#33455a'], midL: ['#3d4f62', '#32434f'], midD: ['#2c3c4d', '#2b3b48'], snow: '#b9c8d6', snowD: '#7389a0', snow2: '#93a6b7', snow2D: '#5f7489', mist: '#3b4d60', stone: '#1d2833', dark: '#161f29', win: '#e3b667', spur: ['#283a3b', '#25363a'], meadow: ['#22332f', '#1e2e2b'], front: ['#1a2826', '#152120'], fir1: '#203032', fir2: '#182725', fir3: '#111c1b', cloud: '#5a6f86', cloudO: .35 }
  : { sky: ['#cfdde5', '#eef2f0'], farL: ['#bccbd5', '#dbe4e7'], farD: ['#a3b7c4', '#cfdbe0'], midL: ['#a9bbc3', '#cdd8d9'], midD: ['#92a8b3', '#c2cfd1'], snow: '#fbfcfc', snowD: '#c9d8e1', snow2: '#f1f5f6', snow2D: '#c3d2d9', mist: '#f3f6f5', stone: '#8d9a97', dark: '#74837f', win: '#5d6b69', spur: ['#a3b3a0', '#b9c6b0'], meadow: ['#b3c09c', '#a7b691'], front: ['#93a680', '#869a76'], fir1: '#8fa48c', fir2: '#7d9378', fir3: '#6f866b', cloud: '#fff', cloudO: 1 }
let seed = 11
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const r = n => Math.round(n * 10) / 10
const pts = a => a.map(([x, y]) => `${r(x)} ${r(y)}`).join('L')

// Гребень: опорные точки, между ними дробление с затухающим шумом.
const ridge = (keys, rough, depth = 5) => {
  let line = keys
  for (let d = 0; d < depth; d++) {
    const next = []
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = [line[i], line[i + 1]]
      next.push(a, [(a[0] + b[0]) / 2 + (rnd() - .5) * (b[0] - a[0]) * .2, (a[1] + b[1]) / 2 + (rnd() - .5) * rough * (b[0] - a[0])])
    }
    line = [...next, line.at(-1)]
  }
  return line
}
// Нижние углы скруглены самой фигурой: так не нужен clip-path на всю сцену.
const body = line => `${compact(`M${pts(line)}`)}V${H - R}Q${W} ${H} ${W - R} ${H}H${R}Q0 ${H} 0 ${H - R}Z`
const yAt = (line, x) => {
  for (let i = 0; i < line.length - 1; i++) { const [a, b] = [line[i], line[i + 1]]; if (x >= a[0] && x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1) }
  return H
}
// Гора: рваные склоны, извилистое ребро от вершины делит её на свет и тень, снег лежит языками.
const jag = (a, b, n, amp) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, e = i === 0 || i === n ? 0 : 1
  return [a[0] + (b[0] - a[0]) * t + e * (rnd() - .5) * amp, a[1] + (b[1] - a[1]) * Math.pow(t, .86) + e * (rnd() - .5) * amp]
})
const mountain = (x, top, w, base, snowAt, c) => {
  const p = [x, top], L = jag(p, [x - w, base], 12, 5), R = jag(p, [x + w * 1.08, base], 12, 5)
  const spine = jag(p, [x + w * .16, base], 9, 9)
  const face = (side) => `M${pts(side)}L${pts([...spine].reverse())}Z`
  // Нижняя граница снега на склоне: крупные языки разной длины.
  const cap = (side) => {
    const edge = side.filter(q => q[1] <= snowAt), rib = spine.filter(q => q[1] <= snowAt + 5)
    if (edge.length < 2 || rib.length < 2) return ''
    const a = edge.at(-1), b = rib.at(-1), n = 5, low = []
    for (let i = 1; i < n; i++) { const t = i / n; low.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (i % 2 ? 1 : -1) * (snowAt - top) * (.1 + rnd() * .2)]) }
    return `M${pts(edge)}L${pts(low)}L${pts([...rib].reverse())}Z`
  }
  const snow = (fill, d) => d && `<path fill="${fill}" d="${d}"/>`
  return `<path fill="${c.lit}" d="${face(L)}"/><path fill="${c.dark}" d="${face(R)}"/>${snow(c.snow, cap(L))}${snow(c.snowDark, cap(R))}`
}
const range = (list, base, snowAt, c) => list.map(([x, top, w]) => mountain(x, top, w, base, snowAt, c)).join('')

const FAR = { lit: 'url(#farL)', dark: 'url(#farD)', snow: P.snow, snowDark: P.snowD }
const MID = { lit: 'url(#midL)', dark: 'url(#midD)', snow: P.snow2, snowDark: P.snow2D }
// Дальний Главный хребет: сначала второстепенные вершины, потом крупные.
const far = range([[60, 50, 110], [185, 46, 90], [395, 48, 95], [470, 42, 90], [560, 46, 80], [735, 42, 100], [815, 34, 90], [1010, 34, 95], [1170, 50, 90], [1250, 44, 90], [1395, 48, 80], [1580, 42, 110], [300, 32, 125], [640, 24, 120], [905, 9, 150], [1085, 36, 85], [1330, 30, 115], [1490, 36, 105]], 112, 62, FAR)
const mid = range([[20, 74, 120], [140, 80, 100], [260, 72, 120], [390, 84, 90], [560, 78, 120], [690, 84, 100], [800, 76, 120], [960, 82, 110], [1250, 78, 110], [1360, 70, 120], [1480, 80, 100], [1590, 72, 110]], 126, 86, MID)
const spur = ridge([[0, 112], [160, 104], [300, 114], [420, 100], [520, 106], [640, 118], [860, 114], [1010, 104], [1120, 97], [1200, 101], [1330, 114], [1470, 106], [1600, 112]], .07)
const meadow = ridge([[0, 124], [220, 118], [480, 128], [760, 121], [1040, 129], [1320, 120], [1600, 127]], .03, 4)
const front = ridge([[0, 138], [260, 133], [560, 141], [900, 135], [1240, 141], [1600, 134]], .02, 4)

// Боевая башня: сужается кверху, машикули под ступенчатой пирамидальной крышей.
const battle = (x, h, line = spur) => {
  const y = yAt(line, x) + 2, b = h * .115, t = h * .07, top = y - h, rf = h * .17
  const steps = [0, 1, 2, 3].map(i => { const w = t * 1.12 * (1 - i / 4), yy = top - rf * i / 4; return `M${r(x - w)} ${r(yy)}h${r(w * 2)}v${r(-rf / 4 - .1)}h${r(-w * 2)}z` }).join('')
  const m = t * .5
  return { stone: `M${r(x - b)} ${r(y)}L${r(x - t)} ${r(top)}h${r(t * 2)}L${r(x + b)} ${r(y)}z${steps}M${r(x - t - .7)} ${r(top + h * .07)}h${r(t * 2 + 1.4)}v${r(h * .06)}h${r(-t * 2 - 1.4)}z`,
    dark: `M${r(x + t * .25)} ${r(top)}H${r(x + t)}L${r(x + b)} ${r(y)}H${r(x + b * .25)}z`,
    win: `M${r(x - m / 2)} ${r(top + h * .24)}h${r(m)}v${r(h * .05)}h${r(-m)}zM${r(x - m / 2)} ${r(top + h * .46)}h${r(m)}v${r(h * .05)}h${r(-m)}z` }
}
// Жилая башня: ниже, шире, плоская кровля.
const home = (x, h, w, line = spur) => {
  const y = yAt(line, x) + 2, top = y - h
  return { stone: `M${r(x - w)} ${r(y)}L${r(x - w * .84)} ${r(top)}h${r(w * 1.68)}L${r(x + w)} ${r(y)}z`, dark: `M${r(x + w * .3)} ${r(top)}H${r(x + w * .84)}L${r(x + w)} ${r(y)}H${r(x + w * .34)}z`,
    win: `M${r(x - w * .35)} ${r(top + h * .35)}h${r(w * .3)}v${r(h * .2)}h${r(-w * .3)}z` }
}
const village = [home(1096, 12, 6.5), battle(1112, 35), home(1127, 14, 7), battle(1146, 28), home(1161, 10, 6), battle(436, 25), home(449, 10, 5.5)]
const all = k => village.map(v => v[k]).join('')

// Ели: мелкие, группами, с просветами.
const firs = (line, groups, size) => groups.flatMap(([from, to, n]) => Array.from({ length: n }, () => {
  const x = from + rnd() * (to - from), h = size * (.65 + rnd() * .6), w = h * .24, y = yAt(line, x) + 2
  return `M${r(x)} ${r(y - h)}L${r(x + w * .6)} ${r(y - h * .55)}h${r(-w * .2)}L${r(x + w)} ${r(y)}H${r(x - w)}L${r(x - w * .4)} ${r(y - h * .55)}h${r(-w * .2)}z`
})).join('')
// Облако: эллипсы с радиальным градиентом вместо размытия. Каждый шире на радиус бывшего блюра, чтобы край был там же.
const BLUR = 5
const cloud = (x, y, s, o) => [[0, 0, 64, 7], [-20, -6, 26, 9], [12, -9, 30, 12], [38, -4, 22, 7]]
  .map(([cx, cy, rx, ry]) => `<ellipse cx="${r(x + cx * s)}" cy="${r(y + cy * s)}" rx="${r(rx * s + BLUR)}" ry="${r(ry * s + BLUR)}" fill-opacity="${r(o * P.cloudO * .9)}"/>`).join('')
const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
const fade = (id, color, stops) => `<radialGradient id="${id}">${stops.map(([at, o]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${o}"/>`).join('')}</radialGradient>`
const mist = (y, h, o) => `<rect y="${y}" width="${W}" height="${h}" fill="url(#mist)" fill-opacity="${o}"/>`

// Ночь: Млечный Путь, звёзды разной яркости и молодой месяц. Генератор свой, чтобы горы совпадали с дневными.
let starSeed = 77
const sr = () => { starSeed = (starSeed * 16807) % 2147483647; return starSeed / 2147483647 }
const stars = Array.from({ length: 210 }, (_, i) => {
  const band = i % 3 === 0, x = band ? 420 + sr() * 620 : sr() * W, y = band ? 4 + (x - 420) * .045 + (sr() - .5) * 26 : Math.pow(sr(), 1.35) * 74
  const big = i % 23 === 0
  return { x: r(x), y: r(Math.max(2, y)), size: big ? 1.25 : r(.45 + sr() * .45), o: r(big ? .95 : .35 + sr() * .5) }
})
// Звёзды точками нулевой длины с круглым концом, по пути на корзину размера и яркости вместо 210 <circle>.
const starPaths = () => {
  const bins = new Map()
  for (const s of stars) {
    if ((s.x < R || s.x > W - R) && s.y < R) continue
    const size = s.size >= 1 ? 2.5 : s.size >= .7 ? 1.7 : 1.2, o = s.size >= 1 ? .95 : s.o >= .7 ? .8 : s.o >= .5 ? .6 : .42
    const key = `${size}|${o}`
    bins.set(key, [...(bins.get(key) ?? []), `M${s.x} ${s.y}h0`])
  }
  return [...bins].map(([key, d]) => { const [size, o] = key.split('|'); return `<path stroke-width="${size}" stroke-opacity="${o}" d="${d.join('')}"/>` }).join('')
}
const heaven = !NIGHT ? '' : `<ellipse cx="730" cy="20" rx="380" ry="33" transform="rotate(2.6 730 20)" fill="url(#haze)"/><g fill="none" stroke="#eaf1f8" stroke-linecap="round">${starPaths()}</g><circle cx="1352" cy="26" r="44" fill="url(#halo)"/><path d="M1356 15a12 12 0 1 0 9 17a10 10 0 0 1 -9 -17z" fill="#eef1e6"/>`
const glows = !NIGHT ? '' : fade('haze', '#8fa5c0', [[0, .18], [.45, .1], [1, 0]]) + fade('halo', '#cfdcec', [[0, .13], [.4, .11], [.6, .065], [1, 0]])

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${['sky', 'farL', 'farD', 'midL', 'midD', 'spur', 'meadow', 'front'].map(k => grad(k, ...P[k])).join('')}<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.mist}" stop-opacity="0"/><stop offset=".6" stop-color="${P.mist}" stop-opacity="1"/><stop offset="1" stop-color="${P.mist}" stop-opacity="0"/></linearGradient>${fade('puff', P.cloud, [[0, 1], [.35, .9], [1, 0]])}${glows}</defs><rect width="${W}" height="${H}" rx="${R}" fill="url(#sky)"/>${heaven}<g fill="url(#puff)">${cloud(190, 24, 1.1, .75)}${cloud(500, 16, .8, .6)}${cloud(1130, 20, 1, .7)}${cloud(1440, 22, 1.2, .75)}</g>${far}${mist(58, 46, .6)}${mid}${mist(84, 38, .75)}<path fill="${P.stone}" d="${all('stone')}"/><path fill="${P.dark}" fill-opacity=".55" d="${all('dark')}"/><path fill="${P.win}" d="${all('win')}"/><path fill="url(#spur)" d="${body(spur)}"/><path fill="${P.fir1}" d="${firs(spur, [[20, 130, 16], [250, 380, 18], [600, 830, 26], [1230, 1380, 20], [1500, 1590, 12]], 9)}"/>${mist(104, 26, .55)}<path fill="url(#meadow)" d="${body(meadow)}"/><path fill="${P.fir2}" d="${firs(meadow, [[0, 150, 18], [330, 520, 20], [700, 860, 18], [1180, 1290, 12], [1420, 1600, 22]], 14)}"/><path fill="url(#front)" d="${body(front)}"/><path fill="${P.fir3}" d="${firs(front, [[0, 70, 9], [560, 690, 12], [930, 990, 5], [1520, 1600, 10]], 20)}"/></svg>`
return svg.replace(/ d="([^"]*)"/g, (_, d) => ` d="${compact(d)}"`)
}

// Сжатие пути из M/L/H/V/Z: лишние точки убирает Рамер — Дуглас — Пейкер, координаты относительные и короткие.
// Контур от 5 единиц (хребет, склон, ель) округляется до 0.5, мельче (окно, ступень крыши) до 0.1. Пути с дугами и кривыми не трогаем.
const compact = d => {
  if (/[^MLHVZmlhvz\d.\s,-]/.test(d)) return d
  const subpaths = []
  let at = [0, 0], start = at, line
  const tokens = d.match(/[MLHVZmlhvz]|-?(?:\d+\.?\d*|\.\d+)/g)
  for (let i = 0, cmd; i < tokens.length;) {
    if (/[a-z]/i.test(tokens[i])) cmd = tokens[i++]
    const num = () => Number(tokens[i++])
    const rel = cmd === cmd.toLowerCase()
    switch (cmd.toUpperCase()) {
      case 'M': at = rel ? [at[0] + num(), at[1] + num()] : [num(), num()]; start = at; line = [at]; subpaths.push(line); cmd = rel ? 'l' : 'L'; break
      case 'Z': at = start; line.isClosed = true; break
      case 'L': at = rel ? [at[0] + num(), at[1] + num()] : [num(), num()]; line.push(at); break
      case 'H': at = [rel ? at[0] + num() : num(), at[1]]; line.push(at); break
      case 'V': at = [at[0], rel ? at[1] + num() : num()]; line.push(at); break
    }
  }
  const out = []
  let pen = [0, 0]
  const num = n => String(n).replace(/^(-?)0\./, '$1.')
  for (const line of subpaths) {
    const xs = line.map(p => p[0]), ys = line.map(p => p[1])
    const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), isBig = size >= 30
    const step = size >= 5 ? .5 : .1
    const snap = v => Math.round(v / step) * step
    const kept = simplify(line, isBig ? .3 : .02).map(([x, y]) => [snap(x), snap(y)])
    const parts = []
    kept.forEach(([x, y], i) => {
      const dx = +(x - pen[0]).toFixed(1), dy = +(y - pen[1]).toFixed(1)
      pen = [x, y]
      if (i === 0) parts.push(['m', `${num(dx)} ${num(dy)}`])
      else if (dy === 0) { if (dx !== 0) parts.push(['h', num(dx)]) }
      else if (dx === 0) parts.push(['v', num(dy)])
      else parts.push(['l', `${num(dx)} ${num(dy)}`])
    })
    // Точка (звезда) — отрезок нулевой длины: без него круглый конец не рисуется.
    if (parts.length === 1 && line.length > 1) parts.push(['h', '0'])
    if (line.isClosed) pen = kept[0]
    let last = ''
    for (const [c, v] of parts) { out.push(c === last ? ` ${v}` : `${c}${v}`); last = c === 'm' ? 'l' : c }
    if (line.isClosed) out.push('z')
  }
  // Разделитель-пробел не нужен перед минусом.
  return out.join('').replace(/ -/g, '-')
}
const simplify = (line, eps) => {
  if (line.length < 3) return line
  const [a, b] = [line[0], line.at(-1)]
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  let far = 0, at = 0
  for (let i = 1; i < line.length - 1; i++) {
    const [x, y] = line[i]
    const dist = len === 0 ? Math.hypot(x - a[0], y - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / len
    if (dist > far) { far = dist; at = i }
  }
  return far <= eps ? [a, b] : [...simplify(line.slice(0, at + 1), eps).slice(0, -1), ...simplify(line.slice(at), eps)]
}

const [mode, file] = process.argv.slice(2)
if (mode === 'ts') {
  writeFileSync(file, `// Сгенерировано art/generate.mjs, руками не править.\nexport const DAY = ${JSON.stringify(draw(false))}\nexport const NIGHT = ${JSON.stringify(draw(true))}\n`)
  console.log(draw(false).length, draw(true).length)
} else {
  const svg = draw(mode === 'night')
  writeFileSync(file, svg); console.log(svg.length)
}
