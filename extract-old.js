const fs = require('fs')
const path = require('path')

const srcFile = process.argv[2] || 'Люмрид - закладка.html'
const html = fs.readFileSync(path.resolve(srcFile), 'utf8')
const outDir = path.resolve('assets/old')
fs.mkdirSync(outDir, { recursive: true })

// Индексы уникальных base64-блоков по карте исходника (1-based)
const TARGETS = {
  4: 'mask.png',
  10: 'note1.webp',
  11: 'note1-blur.webp',
  12: 'note2.webp',
  13: 'note2-blur.webp',
  14: 'note3.webp',
  15: 'note3-blur.webp',
  17: 'frame.png',
  18: 'sticker.webp',
  19: 'bm-emo.webp'
}

const RE = /data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)/g
const seen = new Set()
let idx = 0

for (const m of html.matchAll(RE)) {
  const key = m[1] + '|' + m[2]
  if (seen.has(key)) continue
  seen.add(key)
  idx++
  if (TARGETS[idx]) {
    fs.writeFileSync(
      path.join(outDir, TARGETS[idx]),
      Buffer.from(m[2], 'base64')
    )
    console.log('Сохранено:', TARGETS[idx])
  }
}
console.log('Готово! Все файлы в assets/old/')
