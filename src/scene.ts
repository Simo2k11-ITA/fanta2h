// Sfondi a tema: scene illustrate (SVG disegnati qui), usate come sfondo dell'app e come anteprima nel profilo.
// Tessera verticale 400×860, come uno schermo di telefono; si adatta con "cover".

const W = 400
const H = 860

// numeri casuali ma sempre uguali (stelle, pubblico): la scena non cambia a ogni apertura
function casuale(seme: number) {
  return () => {
    seme |= 0
    seme = (seme + 0x6d2b79f5) | 0
    let t = Math.imul(seme ^ (seme >>> 15), 1 | seme)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const svg = (defs: string, corpo: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${corpo}</svg>`

const nota = (x: number, y: number, k: number, o: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="#ffd79a" stroke-width="1.6" stroke-linecap="round" opacity="${o}"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="#ffd79a"/><circle cx="18" cy="16" r="3" fill="#ffd79a"/></g>`

// ───────── Spazio: una Starship in volo, la Terra sotto, la Luna in alto ─────────
function spazio() {
  const r = casuale(7)
  let stelle = ''
  for (let i = 0; i < 170; i++) {
    const x = (r() * W).toFixed(1)
    const y = (r() * 760).toFixed(1)
    const g = r()
    const raggio = g > 0.96 ? 1.8 : g > 0.8 ? 1.1 : 0.6
    stelle += `<circle cx="${x}" cy="${y}" r="${raggio}" fill="#fff" opacity="${(0.35 + r() * 0.65).toFixed(2)}"/>`
  }
  // poche stelle più grandi, con un alone a croce
  for (const [x, y] of [
    [62, 120],
    [210, 70],
    [355, 300],
    [40, 470],
  ]) {
    stelle += `<g opacity=".9"><circle cx="${x}" cy="${y}" r="5" fill="#bcd7ff" opacity=".25"/><path d="M${x - 7} ${y}h14M${x} ${y - 7}v14" stroke="#fff" stroke-width=".7"/><circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/></g>`
  }

  let anelli = ''
  for (let y = -8; y < 110; y += 13) anelli += `<path d="M-14 ${y}h28" stroke="#000" stroke-opacity=".16" stroke-width=".6"/>`

  const nave = `
  <g transform="translate(262 440) rotate(27) scale(1.3)">
    <ellipse cx="0" cy="190" rx="30" ry="100" fill="#ff7a2e" opacity=".28" filter="url(#sfoca)"/>
    <ellipse cx="0" cy="170" rx="12" ry="62" fill="url(#fiamma)"/>
    <ellipse cx="0" cy="138" rx="5" ry="22" fill="#fffbe9" opacity=".9"/>
    <path d="M-13 70 L-28 88 L-28 111 L-13 111Z" fill="#23272e" stroke="#4a515b" stroke-width=".6"/>
    <path d="M13 70 L28 88 L28 111 L13 111Z" fill="#2c3139" stroke="#4a515b" stroke-width=".6"/>
    <path d="M-11 -24 L-22 -13 L-22 8 L-12 8Z" fill="#23272e" stroke="#4a515b" stroke-width=".6"/>
    <path d="M11 -24 L22 -13 L22 8 L12 8Z" fill="#2c3139" stroke="#4a515b" stroke-width=".6"/>
    <g clip-path="url(#sagoma)">
      <rect x="-14" y="-70" width="28" height="185" fill="url(#acciaio)"/>
      <rect x="-14" y="-70" width="10" height="185" fill="#14171c" opacity=".93"/>
      ${anelli}
      <rect x="3" y="-70" width="2.2" height="185" fill="#fff" opacity=".35"/>
    </g>
    <path d="M-12 111 L-9 111 L-7 121 L-14 121Z M-2.5 111 L2.5 111 L4.5 122 L-4.5 122Z M9 111 L12 111 L14 121 L7 121Z" fill="#3a4049"/>
  </g>`

  const defs = `
  <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02030a"/><stop offset=".6" stop-color="#090c24"/><stop offset="1" stop-color="#130b30"/></linearGradient>
  <radialGradient id="neb1"><stop offset="0" stop-color="#7b4dff" stop-opacity=".38"/><stop offset="1" stop-color="#7b4dff" stop-opacity="0"/></radialGradient>
  <radialGradient id="neb2"><stop offset="0" stop-color="#1e7bff" stop-opacity=".3"/><stop offset="1" stop-color="#1e7bff" stop-opacity="0"/></radialGradient>
  <radialGradient id="terra" cx=".62" cy=".08" r=".9"><stop offset="0" stop-color="#5cb4ff"/><stop offset=".35" stop-color="#1f66c4"/><stop offset="1" stop-color="#06173d"/></radialGradient>
  <radialGradient id="luna" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#f1eee6"/><stop offset="1" stop-color="#8d8a84"/></radialGradient>
  <linearGradient id="acciaio" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3c424b"/><stop offset=".4" stop-color="#c9ced6"/><stop offset=".6" stop-color="#eef1f4"/><stop offset="1" stop-color="#5b626c"/></linearGradient>
  <linearGradient id="fiamma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7e0"/><stop offset=".2" stop-color="#ffc46b"/><stop offset=".55" stop-color="#ff6a2a" stop-opacity=".6"/><stop offset="1" stop-color="#ff3d00" stop-opacity="0"/></linearGradient>
  <filter id="sfoca" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="8"/></filter>
  <clipPath id="sagoma"><path d="M-13 111 L-13 -15 C-13 -40 -6 -58 0 -62 C6 -58 13 -40 13 -15 L13 111Z"/></clipPath>
  <clipPath id="globo"><circle cx="150" cy="1040" r="370"/></clipPath>`

  const corpo = `
  <rect width="${W}" height="${H}" fill="url(#cielo)"/>
  <ellipse cx="300" cy="230" rx="240" ry="160" fill="url(#neb1)"/>
  <ellipse cx="70" cy="560" rx="200" ry="150" fill="url(#neb2)"/>
  ${stelle}
  <circle cx="330" cy="120" r="28" fill="url(#luna)"/>
  <circle cx="322" cy="112" r="5" fill="#000" opacity=".12"/><circle cx="339" cy="128" r="7" fill="#000" opacity=".1"/><circle cx="326" cy="133" r="3" fill="#000" opacity=".12"/>
  <circle cx="150" cy="1040" r="378" fill="none" stroke="#6fc3ff" stroke-width="14" opacity=".55" filter="url(#sfoca)"/>
  <circle cx="150" cy="1040" r="370" fill="url(#terra)"/>
  <g clip-path="url(#globo)">
    <path d="M60 700 C110 680 160 700 190 730 C210 760 170 790 120 780 C80 770 40 740 60 700Z" fill="#3f8f5a" opacity=".75"/>
    <path d="M250 690 C290 690 330 710 340 740 C320 760 280 750 255 730Z" fill="#8a7a4f" opacity=".6"/>
    <path d="M-20 720 C40 700 90 720 140 712 M180 690 C230 680 280 700 330 694 M20 790 C90 770 170 800 260 780" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".45"/>
  </g>
  ${nave}`
  return svg(defs, corpo)
}

// ───────── Musica: un pianoforte a coda in una stanza, di sera, con una lampada accesa ─────────
function musica() {
  const defs = `
  <linearGradient id="muro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1018"/><stop offset="1" stop-color="#2c1c24"/></linearGradient>
  <linearGradient id="pavimento" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3522"/><stop offset="1" stop-color="#231209"/></linearGradient>
  <radialGradient id="luce"><stop offset="0" stop-color="#ffcf86" stop-opacity=".55"/><stop offset=".5" stop-color="#ff9f4a" stop-opacity=".16"/><stop offset="1" stop-color="#ff9f4a" stop-opacity="0"/></radialGradient>
  <linearGradient id="lacca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a42"/><stop offset=".25" stop-color="#0c0c0f"/><stop offset="1" stop-color="#1c1c22"/></linearGradient>
  <linearGradient id="notte" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1638"/><stop offset="1" stop-color="#24407a"/></linearGradient>
  <linearGradient id="tenda" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a0f1c"/><stop offset=".5" stop-color="#7f2134"/><stop offset="1" stop-color="#4a0f1c"/></linearGradient>
  <pattern id="righe" width="26" height="10" patternUnits="userSpaceOnUse"><rect width="13" height="10" fill="#fff" opacity=".025"/></pattern>`

  const piano = `
  <g transform="translate(132 642) scale(.78)">
    <path d="M10 46 L24 46 L20 146 L13 146Z M250 46 L264 46 L260 146 L253 146Z" fill="url(#lacca)"/>
    <circle cx="16.5" cy="149" r="4" fill="#b08a4a"/><circle cx="256.5" cy="149" r="4" fill="#b08a4a"/>
    <path d="M92 46 L112 46 L108 128 L96 128Z" fill="#141418"/>
    <rect x="88" y="128" width="28" height="7" rx="2" fill="#141418"/><rect x="93" y="134" width="7" height="3" fill="#d8b46a"/><rect x="104" y="134" width="7" height="3" fill="#d8b46a"/>
    <path d="M72 -2 L292 -2 L206 -142 Q130 -84 72 -2Z" fill="#121216" stroke="#3a3a44" stroke-width="1.2"/>
    <path d="M90 -6 L272 -6 L207 -122" fill="none" stroke="#c8a25a" stroke-width="1" opacity=".5"/>
    <path d="M292 -2 L206 -142" stroke="#ffcf86" stroke-width="2" opacity=".55"/>
    <path d="M218 -2 L226 -100" stroke="#2a2a30" stroke-width="3"/>
    <path d="M0 0 L272 0 Q292 0 292 20 L292 48 L0 48Z" fill="url(#lacca)"/>
    <rect x="4" y="5" width="280" height="2.5" fill="#fff" opacity=".18"/>
    <rect x="-26" y="6" width="30" height="24" rx="2" fill="#0d0d10"/>
    <rect x="-24" y="11" width="26" height="6" fill="#f4efe6"/><rect x="-24" y="11" width="15" height="3" fill="#111"/>
    <path d="M20 0 L12 -44 L54 -50 L60 0Z" fill="#0e0e11"/>
    <path d="M19 -7 L14 -40 L50 -45 L54 -9Z" fill="#efe6d2"/>
    <path d="M20 -16 L52 -20 M18 -24 L51 -28 M17 -32 L50 -36" stroke="#8a7f6a" stroke-width=".7"/>
    <rect x="-128" y="36" width="76" height="9" rx="3" fill="#6b1d30"/>
    <rect x="-130" y="44" width="80" height="10" rx="2" fill="url(#lacca)"/>
    <path d="M-126 54 L-118 54 L-120 146 L-125 146Z M-62 54 L-54 54 L-55 146 L-60 146Z" fill="#141418"/>
  </g>`

  const corpo = `
  <rect width="${W}" height="${H}" fill="url(#muro)"/>
  <rect width="${W}" height="640" fill="url(#righe)"/>
  <rect y="520" width="${W}" height="116" fill="#000" opacity=".2"/><rect y="516" width="${W}" height="5" fill="#000" opacity=".3"/>
  <rect x="44" y="140" width="130" height="220" rx="4" fill="#3b2a2a"/>
  <rect x="52" y="148" width="114" height="204" fill="url(#notte)"/>
  <circle cx="132" cy="190" r="14" fill="#f4ecd2"/><circle cx="138" cy="186" r="12" fill="url(#notte)"/>
  <circle cx="72" cy="175" r="1" fill="#fff"/><circle cx="96" cy="208" r="1.2" fill="#fff"/><circle cx="150" cy="250" r="1" fill="#fff"/><circle cx="80" cy="290" r="1" fill="#fff"/>
  <path d="M109 148V352M52 250H166" stroke="#3b2a2a" stroke-width="5"/>
  <path d="M28 124 H190" stroke="#8a6a3a" stroke-width="5" stroke-linecap="round"/>
  <path d="M30 126 C46 200 34 300 52 380 L22 380 C26 300 18 200 30 126Z" fill="url(#tenda)"/>
  <path d="M188 126 C172 200 184 300 166 380 L196 380 C192 300 200 200 188 126Z" fill="url(#tenda)"/>
  <rect x="246" y="186" width="104" height="96" rx="2" fill="#b08a4a"/><rect x="254" y="194" width="88" height="80" fill="#26324a"/>
  <path d="M254 252 C280 236 300 250 342 230 L342 274 L254 274Z" fill="#c76b4a" opacity=".8"/><circle cx="314" cy="218" r="10" fill="#f0c36a" opacity=".85"/>
  <circle cx="376" cy="420" r="260" fill="url(#luce)"/>
  <rect y="640" width="${W}" height="${H - 640}" fill="url(#pavimento)"/>
  <rect y="632" width="${W}" height="12" fill="#140c10"/>
  <path d="M0 668H400M0 700H400M0 740H400M0 788H400M0 846H400M70 644V668M230 644V668M150 668V700M330 668V700M40 700V740M260 700V740M180 740V788M360 740V788M90 788V846M300 788V846" stroke="#000" stroke-opacity=".28" stroke-width="1.2"/>
  <ellipse cx="225" cy="788" rx="190" ry="44" fill="#6b1f2e" opacity=".55"/><ellipse cx="225" cy="788" rx="168" ry="34" fill="none" stroke="#c8a25a" stroke-opacity=".35" stroke-width="2"/>
  <path d="M378 412 V770" stroke="#b08a4a" stroke-width="3"/><ellipse cx="378" cy="772" rx="18" ry="5" fill="#2a1a12"/>
  <path d="M354 410 L402 410 L392 366 L364 366Z" fill="#f2cf92"/><path d="M354 410 L402 410" stroke="#fff3d6" stroke-width="2"/>
  ${piano}
  ${nota(236, 470, 1.1, 0.55)}${nota(282, 420, 0.8, 0.4)}${nota(212, 392, 0.7, 0.3)}`
  return svg(defs, corpo)
}

// ───────── Cucina: piastrelle, finestra con piante, pentola sul fuoco, tagliere con pomodori ─────────
function cucina() {
  const defs = `
  <pattern id="piastrelle" width="44" height="44" patternUnits="userSpaceOnUse">
    <rect width="44" height="44" fill="#f6efe3"/>
    <path d="M0 .5H44M0 22.5H44M22 0V22M.5 22V44M43.5 22V44" stroke="#e0d3bd" stroke-width="1.2"/>
  </pattern>
  <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0ff"/><stop offset="1" stop-color="#dff2ff"/></linearGradient>
  <linearGradient id="anta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d9c86"/><stop offset="1" stop-color="#5f7f69"/></linearGradient>
  <linearGradient id="legno" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a668"/><stop offset="1" stop-color="#b9824a"/></linearGradient>
  <linearGradient id="rame" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a4f2a"/><stop offset=".45" stop-color="#e59a62"/><stop offset="1" stop-color="#8a4424"/></linearGradient>`

  const pianta = (x: number) =>
    `<path d="M${x - 12} 252 L${x + 12} 252 L${x + 9} 274 L${x - 9} 274Z" fill="#c8673e"/><path d="M${x} 252 C${x - 4} 236 ${x - 16} 230 ${x - 20} 222 M${x} 252 C${x + 2} 234 ${x + 12} 226 ${x + 18} 218 M${x} 252 C${x} 238 ${x - 2} 226 ${x + 2} 212" stroke="#3f8f4f" stroke-width="3.5" stroke-linecap="round" fill="none"/><circle cx="${x - 20}" cy="222" r="5" fill="#4ca85c"/><circle cx="${x + 18}" cy="218" r="5" fill="#4ca85c"/><circle cx="${x + 2}" cy="212" r="5" fill="#4ca85c"/>`
  const pomodoro = (x: number, y: number, k: number) =>
    `<g transform="translate(${x} ${y}) scale(${k})"><circle r="12" fill="#e63b2e"/><circle cx="-4" cy="-4" r="3.5" fill="#fff" opacity=".35"/><path d="M0 -12 l3 -4 M-6 -11 l6 2 6 -2" stroke="#2f8a3c" stroke-width="2.5" stroke-linecap="round"/></g>`

  const corpo = `
  <rect width="${W}" height="${H}" fill="#efe2cc"/>
  <rect y="300" width="${W}" height="322" fill="url(#piastrelle)"/>
  <rect x="110" y="70" width="180" height="200" rx="6" fill="#fff"/>
  <rect x="120" y="80" width="160" height="180" fill="url(#cielo)"/>
  <circle cx="240" cy="120" r="16" fill="#ffe28a"/>
  <path d="M120 230 C160 214 200 226 280 210 L280 260 L120 260Z" fill="#9fd17a"/>
  <path d="M200 80V260M120 170H280" stroke="#fff" stroke-width="6"/>
  <rect x="96" y="270" width="208" height="10" rx="3" fill="#fff"/>
  ${pianta(150)}${pianta(250)}
  <rect x="20" y="356" width="120" height="8" rx="2" fill="url(#legno)"/>
  <rect x="30" y="322" width="24" height="34" rx="5" fill="#fff" opacity=".85" stroke="#d8cbb4"/><rect x="30" y="336" width="24" height="20" rx="3" fill="#f2c14e" opacity=".8"/>
  <rect x="62" y="314" width="28" height="42" rx="5" fill="#fff" opacity=".85" stroke="#d8cbb4"/><rect x="62" y="330" width="28" height="26" rx="3" fill="#e9dcc0"/>
  <rect x="98" y="326" width="22" height="30" rx="5" fill="#fff" opacity=".85" stroke="#d8cbb4"/><rect x="98" y="338" width="22" height="18" rx="3" fill="#c0392b" opacity=".75"/>
  <path d="M250 340H380" stroke="#7a7f88" stroke-width="4" stroke-linecap="round"/>
  <path d="M270 340V372" stroke="#7a7f88" stroke-width="2"/><circle cx="270" cy="396" r="24" fill="url(#rame)"/><circle cx="270" cy="396" r="17" fill="#6e3419" opacity=".5"/>
  <path d="M316 340V420" stroke="#9aa0a8" stroke-width="3"/><ellipse cx="316" cy="428" rx="10" ry="8" fill="#9aa0a8"/>
  <path d="M352 340V410" stroke="#3b3b3b" stroke-width="3"/><rect x="343" y="408" width="18" height="26" rx="4" fill="#3b3b3b"/>
  <rect y="612" width="${W}" height="22" fill="#e9e3d8"/><rect y="630" width="${W}" height="6" fill="#000" opacity=".1"/>
  <rect y="636" width="${W}" height="${H - 636}" fill="url(#anta)"/>
  <path d="M10 650H190V846H10Z M210 650H390V846H210Z" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3"/>
  <rect x="170" y="700" width="6" height="40" rx="3" fill="#d9c49a"/><rect x="224" y="700" width="6" height="40" rx="3" fill="#d9c49a"/>
  <path d="M40 560 C30 530 50 520 40 490 M62 556 C52 526 72 516 62 486 M84 560 C74 530 94 520 84 490" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>
  <path d="M18 570 H110 L104 612 H24Z" fill="url(#rame)"/><rect x="12" y="562" width="104" height="10" rx="4" fill="#7a3a1c"/>
  <path d="M8 584 H18 M110 584 H122" stroke="#7a3a1c" stroke-width="5" stroke-linecap="round"/>
  <rect x="300" y="520" width="22" height="92" rx="6" fill="#5c7a2a" opacity=".85"/><rect x="305" y="500" width="12" height="24" rx="3" fill="#3e4f1f"/><rect x="300" y="556" width="22" height="26" fill="#f4e7c3"/>
  <rect x="150" y="594" width="140" height="18" rx="9" fill="url(#legno)"/>
  ${pomodoro(178, 582, 1)}${pomodoro(206, 586, 0.8)}${pomodoro(234, 580, 1.05)}
  <path d="M258 590 c6 -10 18 -12 24 -6 c-6 8 -16 10 -24 6Z M262 598 c8 -6 18 -4 22 2 c-8 4 -16 4 -22 -2Z" fill="#3f9a4c"/>`
  return svg(defs, corpo)
}

// ───────── Calcio: stadio pieno, porta in fondo, pallone in primo piano ─────────
function calcio() {
  const r = casuale(11)
  const colori = ['#ff3b30', '#ffffff', '#0a84ff', '#ffcc00', '#1c1c1e', '#34c759', '#ff9500']
  let pubblico = ''
  for (let y = 326; y < 462; y += 7) {
    for (let x = 2; x < W; x += 7) {
      if (r() < 0.12) continue
      const c = colori[Math.floor(r() * colori.length)]
      pubblico += `<circle cx="${(x + r() * 3).toFixed(1)}" cy="${(y + r() * 2).toFixed(1)}" r="2.3" fill="${c}" opacity=".8"/>`
    }
  }
  const bande = [470, 492, 518, 550, 590, 640, 704, 784, 860]
  let prato = ''
  for (let i = 0; i < bande.length - 1; i++)
    prato += `<rect y="${bande[i]}" width="${W}" height="${bande[i + 1] - bande[i]}" fill="${i % 2 ? '#3f9e4b' : '#4cb258'}"/>`
  let rete = ''
  for (let x = 166; x < 236; x += 7) rete += `<path d="M${x} 438 V476" />`
  for (let y = 444; y < 476; y += 7) rete += `<path d="M162 ${y} H238" />`
  const faro = (x: number) =>
    `<path d="M${x} 330 L${x + 4} 140" stroke="#5a6470" stroke-width="5"/><rect x="${x - 22}" y="112" width="52" height="30" rx="3" fill="#3a434e"/>
     <g fill="#fffbe6">${[0, 1, 2, 3].map((i) => `<circle cx="${x - 14 + i * 12}" cy="121" r="4"/><circle cx="${x - 14 + i * 12}" cy="133" r="4"/>`).join('')}</g>
     <circle cx="${x + 4}" cy="127" r="46" fill="#fffbe6" opacity=".25" filter="url(#sfoca)"/>`

  const defs = `
  <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d8ef0"/><stop offset="1" stop-color="#b9e0ff"/></linearGradient>
  <radialGradient id="pallone" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c9ccd2"/></radialGradient>
  <filter id="sfoca" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="10"/></filter>`

  const corpo = `
  <rect width="${W}" height="${H}" fill="url(#cielo)"/>
  <g fill="#fff" opacity=".85"><ellipse cx="90" cy="110" rx="46" ry="14"/><ellipse cx="120" cy="100" rx="30" ry="16"/><ellipse cx="300" cy="190" rx="50" ry="13"/><ellipse cx="270" cy="182" rx="26" ry="13"/></g>
  <path d="M0 300 L400 300 L400 318 L0 318Z" fill="#2c3440"/>
  <rect y="318" width="${W}" height="152" fill="#6b7480"/>
  ${pubblico}
  <rect y="462" width="${W}" height="10" fill="#1f5fbf"/>
  <rect x="120" y="463" width="60" height="7" fill="#fff" opacity=".8"/><rect x="230" y="463" width="60" height="7" fill="#ffcc00" opacity=".85"/>
  ${faro(26)}${faro(344)}
  ${prato}
  <g stroke="#fff" stroke-width="2.5" fill="none" opacity=".9">
    <path d="M0 476 H400"/>
    <path d="M96 476 L64 548 H336 L304 476"/>
    <path d="M150 476 L140 500 H260 L250 476"/>
    <path d="M160 548 C170 576 230 576 240 548"/>
  </g>
  <circle cx="200" cy="530" r="2.5" fill="#fff"/>
  <g stroke="#fff" stroke-width=".8" opacity=".55">${rete}</g>
  <path d="M162 476 V436 H238 V476" stroke="#fff" stroke-width="4" fill="none" stroke-linejoin="round"/>
  <ellipse cx="292" cy="812" rx="46" ry="10" fill="#000" opacity=".22"/>
  <g transform="translate(286 768)">
    <circle r="40" fill="url(#pallone)"/>
    <path d="M0 -13 L12.4 -4 L7.6 10.5 H-7.6 L-12.4 -4Z" fill="#1c1c1e"/>
    <path d="M0 -13 V-38 M12.4 -4 L36 -12 M7.6 10.5 L22 31 M-7.6 10.5 L-22 31 M-12.4 -4 L-36 -12" stroke="#1c1c1e" stroke-width="2"/>
    <path d="M-10 -40 L10 -40 L4 -32 H-4Z M36 -12 L40 4 L32 0Z M-36 -12 L-40 4 L-32 0Z M22 31 L10 39 L14 30Z M-22 31 L-10 39 L-14 30Z" fill="#1c1c1e"/>
  </g>`
  return svg(defs, corpo)
}

// ───────── Mare: sole, barca a vela, onde, spiaggia con ombrellone e palma ─────────
function mare() {
  let onde = ''
  for (let y = 450; y < 620; y += 22) {
    const s = (y / 22) % 2 ? 0 : 30
    let d = ''
    for (let x = -40 + s; x < W; x += 60) d += `M${x} ${y} q10 -6 20 0 `
    onde += `<path d="${d}" stroke="#fff" stroke-width="2" fill="none" opacity="${(0.25 + (y - 450) / 700).toFixed(2)}"/>`
  }
  const defs = `
  <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fb4ff"/><stop offset="1" stop-color="#d9f2ff"/></linearGradient>
  <linearGradient id="acqua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1673b8"/><stop offset=".6" stop-color="#1ea3cf"/><stop offset="1" stop-color="#5fd6e0"/></linearGradient>
  <linearGradient id="sabbia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e0b0"/><stop offset="1" stop-color="#e4c287"/></linearGradient>
  <radialGradient id="sole"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffe680" stop-opacity=".7"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
  <clipPath id="ombrello"><path d="M232 640 A70 46 0 0 1 372 640Z"/></clipPath>`

  const corpo = `
  <rect width="${W}" height="${H}" fill="url(#cielo)"/>
  <circle cx="300" cy="150" r="110" fill="url(#sole)"/><circle cx="300" cy="150" r="34" fill="#fff4b8"/>
  <g fill="#fff" opacity=".9"><ellipse cx="80" cy="180" rx="50" ry="14"/><ellipse cx="110" cy="168" rx="30" ry="16"/><ellipse cx="200" cy="290" rx="40" ry="10"/></g>
  <path d="M120 110 q6 -6 12 0 q6 -6 12 0 M160 140 q5 -5 10 0 q5 -5 10 0 M60 250 q5 -5 10 0 q5 -5 10 0" stroke="#2b3a4a" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M250 428 C290 396 340 392 400 410 L400 430 L250 430Z" fill="#4c8f6a"/>
  <rect y="428" width="${W}" height="230" fill="url(#acqua)"/>
  ${onde}
  <g transform="translate(96 430)">
    <path d="M-28 -6 H30 L22 6 H-20Z" fill="#7a3f22"/>
    <path d="M0 -8 V-96" stroke="#5a3a2a" stroke-width="2.5"/>
    <path d="M3 -92 L40 -12 L3 -12Z" fill="#fff"/><path d="M-3 -82 L-30 -12 L-3 -12Z" fill="#ffd9a8"/>
    <path d="M0 -96 l12 4 -12 4" fill="#ff3b30"/>
  </g>
  <path d="M0 650 C120 618 260 632 400 660 L400 860 L0 860Z" fill="url(#sabbia)"/>
  <path d="M0 650 C120 618 260 632 400 660" stroke="#fff" stroke-width="6" fill="none" opacity=".75"/>
  <path d="M302 640 L318 800" stroke="#8a6a4a" stroke-width="4"/>
  <g clip-path="url(#ombrello)">
    <rect x="232" y="590" width="140" height="60" fill="#ff3b30"/>
    <path d="M302 594 L270 640 H252Z M302 594 L320 640 H340Z" fill="#fff"/>
  </g>
  <path d="M232 640 A70 46 0 0 1 372 640" fill="none" stroke="#c62a21" stroke-width="2"/>
  <path d="M200 790 L300 770 L330 820 L226 842Z" fill="#30a6d9"/><path d="M212 801 L306 782 M220 816 L314 797 M226 831 L322 811" stroke="#fff" stroke-width="5" opacity=".8"/>
  <path d="M56 820 C50 740 60 660 92 590" stroke="#8a5a32" stroke-width="12" fill="none" stroke-linecap="round"/>
  <path d="M56 820 C50 740 60 660 92 590" stroke="#6b4426" stroke-width="12" stroke-dasharray="3 9" fill="none"/>
  <g fill="#2f9a4a">
    <path d="M92 590 C60 570 30 580 6 610 C40 592 66 592 92 596Z"/>
    <path d="M92 590 C110 556 150 552 182 572 C150 566 120 572 94 596Z"/>
    <path d="M92 590 C80 556 50 540 22 546 C52 556 72 570 90 596Z"/>
    <path d="M92 590 C120 584 150 600 164 630 C140 612 116 604 94 598Z"/>
    <path d="M92 590 C96 560 116 540 140 532 C120 552 106 572 96 596Z"/>
  </g>
  <circle cx="88" cy="598" r="7" fill="#6b4426"/><circle cx="100" cy="600" r="6" fill="#6b4426"/>
  <path d="M150 760 l4 10 11 1 -8 7 3 11 -10 -6 -10 6 3 -11 -8 -7 11 -1Z" fill="#ff8a4a"/>
  <path d="M360 720 a10 10 0 0 1 -18 0 Z" fill="#ffd1dc"/>`
  return svg(defs, corpo)
}

export const SCENE: Record<string, () => string> = { spazio, musica, cucina, calcio, mare }

let pronte = false
export function preparaScene() {
  if (pronte) return
  pronte = true
  for (const [nome, f] of Object.entries(SCENE)) {
    document.documentElement.style.setProperty('--scena-' + nome, `url("data:image/svg+xml,${encodeURIComponent(f())}")`)
  }
}
