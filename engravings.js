/*
 * Рисованные элементы Люмрида: продолжение логотипа (карточка-рамка, кольцо, песочные часы, штриховка).
 * Всё нарисовано линиями в SVG. Неровность пера даёт фильтр #ink-*, «дыхание» линии — смена трёх его кадров.
 */
;(() => {
  'use strict'

  const NS = 'http://www.w3.org/2000/svg'

  // ===== Перо: три кадра одной и той же дрожащей линии =====
  const inkFilter = (id, seed, wobble = 5, tooth = 2.2) => `
    <filter id="${id}" x="-6%" y="-6%" width="112%" height="112%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="${seed}" result="slow" />
      <feDisplacementMap in="SourceGraphic" in2="slow" scale="${wobble}" xChannelSelector="R" yChannelSelector="G" result="bent" />
      <feTurbulence type="fractalNoise" baseFrequency="0.42" numOctaves="2" seed="${seed + 7}" result="fine" />
      <feDisplacementMap in="bent" in2="fine" scale="${tooth}" xChannelSelector="G" yChannelSelector="R" />
    </filter>`

  const defs = document.createElementNS(NS, 'svg')
  defs.setAttribute('aria-hidden', 'true')
  defs.setAttribute('width', '0')
  defs.setAttribute('height', '0')
  defs.style.position = 'absolute'
  defs.innerHTML = `<defs>
    ${inkFilter('ink-1', 3)}${inkFilter('ink-2', 11)}${inkFilter('ink-3', 23)}
    ${inkFilter('ink-paper', 5, 7, 3)}
  </defs>`
  document.body.prepend(defs)

  // ===== Помощники: контур, штрих, заливка. Порядок в списке = порядок рисования =====
  const plate = (parts) => {
    let i = 0
    return parts
      .map(([kind, d]) => `<path class="${kind}" pathLength="1" style="--i:${i++}" d="${d}" />`)
      .join('')
  }
  const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${r * 2} 0a${r} ${r} 0 1 1 ${-r * 2} 0`
  const FRAME = [
    ['ln fr', 'M12 14L298 11L299 616L11 618Z'],
    ['ln', circle(155, 54, 14)]
  ]
  const card = (body) =>
    `<svg class="eng eng-card" viewBox="0 0 310 630" aria-hidden="true"><g class="ink" filter="url(#ink-1)">${plate(FRAME)}${body}</g></svg>`

  // Строка «текста»: мелкая неровная волна
  const textLine = (x0, x1, y, amp = 3, step = 11) => {
    let d = `M${x0} ${y}`
    for (let x = x0, k = 0; x + step <= x1; x += step, k++) {
      d += `q${step / 2} ${(k % 2 ? 1 : -1) * amp * (1 + (k % 3) * 0.35)} ${step} 0`
    }
    return d
  }

  // ===== Отпечаток: овальный завиток с разрывами, каждый раз немного другой =====
  function fingerprintRidges(cx, cy, seed) {
    let s = (seed % 2147483646) + 1
    const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    const phase = rnd() * 6.28
    const lean = (rnd() - 0.5) * 0.5
    const pt = (a, k) => {
      // Гребни вторят друг другу: общая волна нарастает к краю, центр завитка чуть смещён
      const wave = 1 + 0.035 * Math.sin(a * 2 + phase + k * 0.2) + 0.016 * Math.sin(a * 3 - phase)
      const rx = (3 + k * 7.4) * wave
      const ry = (5 + k * 9.4) * wave
      const x = Math.cos(a) * rx + Math.sin(a) * ry * lean * (1 - k / 9)
      const y = Math.sin(a) * ry - (9 - k) * 1.6 + 7
      return `${(cx + x).toFixed(1)} ${(cy + y).toFixed(1)}`
    }
    const ridge = (k, from, to) => {
      const n = Math.max(3, Math.ceil((to - from) / 0.16))
      return 'M' + Array.from({ length: n + 1 }, (_, i) => pt(from + ((to - from) * i) / n, k)).join('L')
    }
    let d = ridge(0.4, 0.6, 5.2)
    for (let k = 1; k <= 8; k++) {
      let a = rnd() * 6.28
      const end = a + 6.28
      while (a < end - 0.2) {
        const len = (0.5 + rnd() * 2.6) * (k < 4 ? 1.5 : 1)
        d += ridge(k, a, Math.min(end - 0.12, a + len))
        a += len + 1.1 / (k + 2)
      }
    }
    return `<path d="${d}" />`
  }

  // ===== Пять карточек оглавления =====
  const CARDS = [
    // 0 · Вступление — сами часы с логотипа, песок сыплется
    card(
      plate([
        ['ln', 'M46 112L264 109L161 352L262 584L48 586L149 352Z'],
        ['fill', 'M92 214Q155 205 220 212L162 346L149 346Z'],
        ['nick', 'M118 238l9 3M146 230l5 8M182 240l-7 5M133 262l8 2M165 268l5 -6M150 292l7 3'],
        ['hatch', 'M62 578L92 520M84 578L112 506M108 578L128 516M134 578L143 500M160 578L158 494M186 578L172 508M208 578L190 512M230 578L206 528M248 577L222 542'],
        ['ln thin', 'M84 518Q120 486 154 484Q192 486 228 522']
      ]) + '<path class="sand" d="M155 356L155 484" />'
    ),
    // 1 · Закладка — стекло ползёт по строкам, под ним отпечаток
    card(
      plate([
        ['ln hair', [110, 136, 162, 188, 214, 240, 266, 292].map((y, k) => textLine(48, k % 3 === 2 ? 214 : 262, y)).join('')]
      ]) +
        `<g class="slide-lens"><g transform="rotate(-5 155 200)">
          <path class="mask" d="M40 146H270V254H40Z" />
          ${plate([
            ['ln', 'M46 146Q38 146 39 155L41 246Q41 254 50 254L262 252Q271 252 270 243L269 154Q269 145 260 145Z'],
            ['ln thin', 'M50 172L258 169'],
            ['ln thin', textLine(60, 246, 198, 7, 19) + textLine(60, 208, 230, 7, 19)],
            ['hatch', 'M70 152l-10 14M84 151l-10 15M98 151l-10 15M226 149l-10 15M240 149l-10 15']
          ])}</g></g>
        <g class="print" transform="translate(0 0)">${fingerprintRidges(155, 470, 41)}</g>`
    ),
    // 2 · История — книга под луной, страница перелистывается
    card(
      plate([
        ['ln', 'M178 120A62 62 0 1 0 208 218A50 50 0 0 1 178 120Z'],
        ['hatch', 'M108 156l22 8M100 176l26 6M100 196l30 2M108 216l30 -4M122 232l26 -8'],
        ['ln thin', 'M226 132v20M216 142h20M252 196v14M245 203h14M66 118v14M59 125h14'],
        ['ln', 'M155 420Q104 378 36 398L36 536Q104 518 155 556Q206 518 274 536L274 398Q206 378 155 420Z'],
        ['ln', 'M155 420L155 556'],
        ['ln hair', [430, 450, 470, 490].map((y) => textLine(52, 136, y, 3, 12)).join('')],
        ['ln hair', [430, 450, 470, 490].map((y) => textLine(174, 258, y, 3, 12)).join('')],
        ['hatch', 'M40 552l-6 16M58 548l-7 20M76 546l-8 22M94 547l-8 22M112 552l-8 20M130 560l-6 16M180 560l6 16M198 552l8 20M216 547l8 22M234 546l8 22M252 548l7 20M270 552l6 16']
      ]) +
        '<g class="leaf"><path class="mask" d="M155 420Q176 330 236 306L238 436Q186 462 155 552Z" /><path class="ln" pathLength="1" style="--i:6" d="M155 420Q176 330 236 306L238 436Q186 462 155 552" /><path class="hatch" pathLength="1" style="--i:7" d="M176 392l46 -40M176 414l48 -40M176 436l48 -38" /></g>'
    ),
    // 3 · След — раскрытая ладонь и мотылёк
    card(
      plate([
        ['ln', 'M112 596C114 556 104 530 88 502C72 474 50 452 42 424C38 408 56 400 67 413L98 452L92 296C91 274 118 272 120 294L126 384L127 250C128 228 156 228 156 250L157 382L166 262C168 240 195 242 194 264L190 390L206 312C211 292 236 297 232 318L218 440C214 492 204 530 206 596'],
        ['ln thin', 'M106 470Q132 442 210 452M112 502Q150 484 198 494M124 556Q118 516 100 486'],
        ['hatch', 'M196 520l8 -18M192 540l12 -24M190 560l14 -26M192 580l12 -22'],
        ['ln thin', 'M155 84v-0M60 210l20 14M46 262l24 6M250 210l-20 14M268 262l-24 6M92 160l14 20M218 160l-14 20']
      ]) +
        `<g class="moth"><g class="wing wl">${plate([
          ['ln', 'M153 168C134 130 96 118 90 142C86 166 116 180 153 178C126 184 112 202 126 212C140 218 150 200 154 184'],
          ['hatch', 'M104 142l22 18M112 136l22 22M130 196l12 -8']
        ])}</g><g class="wing wr">${plate([
          ['ln', 'M157 168C176 130 214 118 220 142C224 166 194 180 157 178C184 184 198 202 184 212C170 218 160 200 156 184'],
          ['hatch', 'M206 142l-22 18M198 136l-22 22M180 196l-12 -8']
        ])}</g>${plate([['ln', 'M155 160L155 200M155 160Q148 144 138 138M155 160Q162 144 172 138']])}</g>`
    ),
    // 4 · Лавка — закладка выглядывает из конверта
    card(
      `<g class="rise">${plate([
        ['ln', 'M78 208Q78 196 90 196L222 194Q233 194 233 205L234 440L79 440Z'],
        ['ln thin', 'M80 244L232 241'],
        ['ln hair', textLine(96, 146, 222, 4, 10) + textLine(166, 216, 220, 4, 10)],
        ['hatch', 'M96 262l34 -14M96 280l70 -30M96 298l98 -42M96 316l122 -52']
      ])}</g>` +
        `<path class="mask" d="M44 352L118 352A37 37 0 0 0 192 352L266 350L264 576L46 578Z" />` +
        plate([
          ['ln', 'M44 352L118 352A37 37 0 0 0 192 352L266 350L264 576L46 578Z'],
          ['ln stitch', 'M60 370L60 562L250 560L251 368'],
          ['ln thin', 'M136 436L174 435L157 472L174 510L136 511L153 472Z'],
          ['fill', 'M144 449L167 448L156 469Z'],
          ['ln thin', 'M155 118v34M128 128l10 28M182 128l-10 28M104 146l16 22M206 146l-16 22']
        ]) +
        `<g class="tassel">${plate([
          ['ln thin', 'M250 366Q262 392 256 420'],
          ['ln', circle(256, 428, 7)],
          ['ln thin', 'M250 436Q242 480 246 524M255 437Q254 486 256 532M261 436Q270 482 266 524']
        ])}</g>`
    )
  ]

  // ===== Восемь источников света: по одному на каждую эмоцию =====
  const light = (body, rays) =>
    `<svg class="eng eng-light" viewBox="0 0 140 150" aria-hidden="true"><g class="ink" filter="url(#ink-1)">
      <g class="rays"><path d="${rays}" /></g>${body
        .map(([k, d]) => `<path class="${k}" d="${d}" />`)
        .join('')}</g></svg>`

  const LIGHTS = {
    // Светлая грусть — оплывающая свеча
    'soft-sadness': light(
      [
        ['ln', 'M54 74Q53 66 62 67Q70 72 78 67Q88 66 86 75L87 132L53 133Z'],
        ['ln', 'M54 78Q50 92 56 96Q61 92 60 82M86 80Q92 100 85 108Q79 104 80 88'],
        ['ln', 'M34 133L106 132Q104 143 94 143L46 144Q36 143 34 133Z'],
        ['hatch', 'M76 112l9 -9M74 122l11 -11M75 131l11 -11'],
        ['ln', 'M70 68L70 56'],
        ['flame', 'M70 58C58 50 60 38 70 22C80 38 83 50 70 58Z']
      ],
      'M70 10V2M48 20L42 13M92 20L98 13M38 40L28 38M102 40L112 38'
    ),
    // Тёплая ностальгия — настольная лампа
    nostalgia: light(
      [
        ['flame', 'M44 68L98 67L90 72Q70 79 50 73Z'],
        ['ln', 'M50 24L90 23L108 66L32 68Z'],
        ['hatch', 'M58 28l-14 36M68 28l-7 37M78 27l2 38M86 28l10 36'],
        ['ln', 'M70 72C70 84 60 88 60 104C60 118 80 118 80 104C80 88 71 84 70 72'],
        ['ln', 'M62 116L56 134M78 116L84 134M44 142Q46 134 56 134L84 133Q95 134 96 142Z'],
        ['ln thin', 'M92 70L93 92M93 98a3 3 0 1 0 .1 0']
      ],
      'M28 80L18 92M112 80L122 92M40 88L34 102M100 88L106 102M22 66L10 68M118 66L130 68'
    ),
    // Тихая нежность — светлячки в банке
    tenderness: light(
      [
        ['ln', 'M46 36L94 35L95 47L45 48Z'],
        ['ln', 'M50 48C50 58 36 60 36 74L38 130Q39 141 50 141L91 140Q102 140 102 129L104 73C103 60 90 58 90 48'],
        ['hatch', 'M54 36v11M62 36v11M70 36v11M78 36v11M86 36v11M44 80v26M44 113v8'],
        ['flame', 'M72 78q7 6 1 13q-9 0 -7 -9ZM57 110q7 5 2 12q-9 1 -8 -8ZM87 108q6 6 0 12q-8 0 -6 -9Z'],
        ['ln hair', 'M69 78Q54 78 54 70Q62 66 70 77Q68 64 76 62Q82 68 72 78M54 111Q43 110 44 104Q50 101 55 110Q55 100 61 100Q65 105 57 111M84 109Q72 106 75 100Q81 99 85 108Q86 98 92 97Q95 103 87 109']
      ],
      'M70 22V10M46 24L38 14M94 24L102 14M24 62L12 56M116 62L128 56M22 94H8M118 94H132'
    ),
    // Умиротворение — луна садится в воду
    calm: light(
      [
        ['flame', 'M34 84A36 36 0 0 1 106 83Z'],
        ['nick', 'M48 74q4 -14 14 -19M58 78q3 -9 9 -13'],
        ['ln', 'M12 85Q30 79 46 85T78 85T110 85T130 84'],
        ['ln thin', 'M30 99Q42 94 54 99T78 99T104 98M44 113Q54 108 64 113T86 113T98 112M56 127Q64 122 72 127T86 126']
      ],
      'M70 38V26M44 46L37 36M96 46L103 36M28 64L17 58M112 64L123 58'
    ),
    // Трепет тайны — фонарь на ветке
    mystery: light(
      [
        ['ln', 'M10 16Q44 6 78 14T132 8M44 11L36 2M98 12L108 22'],
        ['ln', 'M70 14Q58 26 58 36M70 14Q82 26 82 36'],
        ['ln', 'M48 50L58 36L82 35L92 50Z'],
        ['ln', 'M50 50L46 116L94 115L90 50M46 116L42 128L98 127L94 115'],
        ['ln thin', 'M70 50V66M46 92H94'],
        ['flame', 'M70 104C58 97 61 86 70 70C79 86 82 97 70 104Z'],
        ['hatch', 'M52 126l5 -9M62 126l5 -9M72 126l5 -9M82 126l5 -9']
      ],
      'M34 60L22 54M106 60L118 54M30 84H16M110 84H124M34 106L22 114M106 106L118 114'
    ),
    // Дикая свобода — костёр
    'wild-freedom': light(
      [
        ['flame', 'M70 116C36 114 36 84 50 66C52 78 58 80 60 74C56 52 66 36 80 20C78 42 98 52 98 74C102 70 102 64 101 58C114 82 106 114 70 116Z'],
        ['nick', 'M70 110C58 102 62 90 71 78C78 90 84 100 70 110'],
        ['ln', 'M26 126L108 108Q116 108 114 116L34 138Q24 138 26 126ZM114 128L34 108Q24 107 26 116L108 139Q117 139 114 128Z'],
        ['hatch', 'M42 128l4 6M56 125l4 6M88 131l-4 5M100 130l-4 6']
      ],
      'M56 30l-3 -9M106 40l6 -8M34 52l-7 -6M92 14l3 -9M118 70l9 -4M26 80l-10 -2'
    ),
    // Лунное очарование — месяц и звезда
    'dark-charm': light(
      [
        ['flame', 'M84 22A50 50 0 1 0 116 104A42 42 0 0 1 84 22Z'],
        ['nick', 'M38 62l14 4M34 78l16 1M38 94l16 -2M48 108l14 -6M62 118l10 -8'],
        ['ln', 'M104 40L107 53L120 56L107 60L104 74L100 60L88 57L100 53Z']
      ],
      'M20 40l-10 -7M14 76H2M22 112l-9 7M50 134l-4 11M54 14l-5 -10'
    ),
    // Щемящая преданность — маяк
    devotion: light(
      [
        ['ln', 'M56 54L48 132L92 131L84 54'],
        ['fill', 'M54 74L86 73L88 90L52 92Z'],
        ['fill', 'M50 110L90 109L92 125L49 127Z'],
        ['ln', 'M48 54L92 53M54 53V34L86 33V53M50 34L70 16L90 33Z'],
        ['flame', 'M60 50V38H80V50Z'],
        ['ln thin', 'M14 134Q28 128 42 134T70 134T98 133T128 133M26 145Q38 140 50 145T76 144T106 144']
      ],
      'M46 38L6 24M46 44H4M46 50L10 64M94 38L134 24M94 44H136M94 50L130 64'
    )
  }

  // ===== Экслибрис: бумажный ярлык с отпечатком, который отдаёт сенсор =====
  function bookplate(seed) {
    return `<svg class="eng eng-plate" viewBox="0 0 340 440" aria-hidden="true">
      <rect class="paper" x="8" y="8" width="324" height="424" filter="url(#ink-paper)" />
      <g class="ink" filter="url(#ink-1)">
        <path class="ln fr" d="M24 25L316 23L317 416L23 417Z" />
        <path class="ln hair" d="M32 33L308 31L309 408L31 409Z" />
        <path class="ln" d="${circle(170, 54, 9)}" />
        <path class="hatch" d="M40 62L62 40M40 74L74 40M40 86L86 40M300 62L278 40M300 74L266 40M300 86L254 40" />
      </g>
      <g class="print" filter="url(#ink-1)">${fingerprintRidges(170, 176, seed)}</g>
    </svg>`
  }

  // ===== Подпись в углу: часы с логотипа, песок в них показывает, сколько прочитано =====
  const SIGNATURE = `<svg class="eng eng-sign" viewBox="0 0 310 630" aria-hidden="true">
    <clipPath id="sand-top"><rect id="sand-top-r" x="60" y="190" width="200" height="170" /></clipPath>
    <clipPath id="sand-low"><rect id="sand-low-r" x="40" y="584" width="230" height="200" /></clipPath>
    <g filter="url(#ink-1)">
      <path d="M12 14L298 11L299 616L11 618Z" /><path d="${circle(155, 54, 14)}" />
      <path d="M46 112L264 109L161 352L262 584L48 586L149 352Z" />
      <g clip-path="url(#sand-top)"><path class="sand-fill" d="M76 178L236 176L161 350L150 350Z" /></g>
      <g clip-path="url(#sand-low)"><path class="sand-fill" d="M58 580Q108 470 155 462Q204 470 254 580Z" /></g>
    </g></svg>`

  let sandAt = -1
  function pourSand(part) {
    const s = Math.round(part * 100) / 100
    if (s === sandAt) return
    sandAt = s
    const top = document.getElementById('sand-top-r'), low = document.getElementById('sand-low-r')
    if (!top || !low) return
    top.setAttribute('y', (190 + 156 * s).toFixed(0))
    low.setAttribute('y', (584 - 126 * s).toFixed(0))
  }

  window.ENG = { pourSand, cards: CARDS, lights: LIGHTS, bookplate }

  document.querySelectorAll('[data-eng-card]').forEach((el) => {
    el.innerHTML = CARDS[Number(el.dataset.engCard)] || ''
  })
  document.querySelectorAll('[data-eng-signature]').forEach((el) => {
    el.innerHTML = SIGNATURE
  })
})()
