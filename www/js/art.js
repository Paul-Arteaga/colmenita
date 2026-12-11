/* Arte original del juego, dibujado en SVG (no usa imágenes externas). */
(function (root) {
  'use strict';
  const S = (vb, body) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  const beeBody = (x, y, k, wing) => `
    <g transform="translate(${x} ${y}) scale(${k})">
      <ellipse cx="-4" cy="-14" rx="11" ry="9" fill="${wing || '#e8f6ff'}" opacity=".9" stroke="#7fb3d5" stroke-width="1.5"/>
      <ellipse cx="8" cy="-15" rx="10" ry="8" fill="${wing || '#e8f6ff'}" opacity=".9" stroke="#7fb3d5" stroke-width="1.5"/>
      <ellipse cx="0" cy="0" rx="18" ry="13" fill="#ffc531" stroke="#3b2a14" stroke-width="2.5"/>
      <path d="M-6 -12 Q-9 0 -6 12" stroke="#3b2a14" stroke-width="5" fill="none"/>
      <path d="M4 -13 Q1 0 4 13" stroke="#3b2a14" stroke-width="5" fill="none"/>
      <circle cx="16" cy="-2" r="9" fill="#ffd95a" stroke="#3b2a14" stroke-width="2.5"/>
      <circle cx="19" cy="-4" r="2.2" fill="#3b2a14"/>
      <path d="M15 3 Q18 6 21 3" stroke="#3b2a14" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path d="M18 -10 Q20 -18 25 -19" stroke="#3b2a14" stroke-width="1.8" fill="none"/>
      <circle cx="25.5" cy="-19.5" r="2" fill="#3b2a14"/>
      <path d="M-18 0 L-24 1 L-18 3 Z" fill="#3b2a14"/>
    </g>`;

  const ART = {
    hive: S('0 0 200 220', `
      <path d="M100 8 L100 30" stroke="#7a5230" stroke-width="8" stroke-linecap="round"/>
      <rect x="20" y="4" width="160" height="14" rx="7" fill="#8b5e34"/>
      <ellipse cx="100" cy="52" rx="56" ry="24" fill="#f7b733" stroke="#a5651b" stroke-width="5"/>
      <ellipse cx="100" cy="88" rx="74" ry="28" fill="#f9c74f" stroke="#a5651b" stroke-width="5"/>
      <ellipse cx="100" cy="128" rx="84" ry="30" fill="#f7b733" stroke="#a5651b" stroke-width="5"/>
      <ellipse cx="100" cy="168" rx="74" ry="28" fill="#f9c74f" stroke="#a5651b" stroke-width="5"/>
      <ellipse cx="100" cy="200" rx="52" ry="18" fill="#f7b733" stroke="#a5651b" stroke-width="5"/>
      <ellipse cx="100" cy="150" rx="22" ry="18" fill="#5a3a1a"/>
      <ellipse cx="100" cy="146" rx="14" ry="10" fill="#3a2410"/>
      <ellipse cx="70" cy="78" rx="12" ry="5" fill="#fff6c9" opacity=".7"/>
      <path d="M128 196 q4 14 0 20 q-4 -6 0 -20z" fill="#ff9f1c" stroke="#a5651b" stroke-width="2"/>`),
    bee: S('-30 -30 60 50', beeBody(0, 0, 1)),
    flower: S('0 0 64 64', `
      <path d="M32 40 L32 62" stroke="#3f9b47" stroke-width="5"/>
      <path d="M32 54 q-12 -2 -16 -10 q10 0 16 8z" fill="#5cb85c"/>
      ${[0, 72, 144, 216, 288].map(a => `<ellipse cx="32" cy="14" rx="9" ry="13" fill="#ff7eb6" stroke="#c2477d" stroke-width="2" transform="rotate(${a} 32 28)"/>`).join('')}
      <circle cx="32" cy="28" r="9" fill="#ffd23f" stroke="#b7851b" stroke-width="2"/>`),
    comb: S('0 0 64 64', [[20, 18], [44, 18], [8, 38], [32, 38], [56, 38], [20, 58], [44, 58]].map(([x, y], i) =>
      `<polygon points="${[0, 60, 120, 180, 240, 300].map(a => (x + 11 * Math.cos(a * Math.PI / 180)).toFixed(1) + ',' + (y + 11 * Math.sin(a * Math.PI / 180) - 4).toFixed(1)).join(' ')}" fill="${i % 3 ? '#ffb703' : '#ffd166'}" stroke="#9c6a12" stroke-width="2"/>`).join('')),
    sunflower: S('0 0 64 64', `
      <path d="M32 40 L32 63" stroke="#2f8a3b" stroke-width="5"/>
      <path d="M32 52 q14 -4 18 -12 q-12 0 -18 10z" fill="#4caf50"/>
      ${Array.from({ length: 12 }, (_, i) => `<ellipse cx="32" cy="8" rx="5" ry="11" fill="#ffcc00" stroke="#c98d00" stroke-width="1.5" transform="rotate(${i * 30} 32 26)"/>`).join('')}
      <circle cx="32" cy="26" r="11" fill="#6b3e1d" stroke="#3b220e" stroke-width="2"/>
      <circle cx="28" cy="23" r="1.6" fill="#3b220e"/><circle cx="35" cy="25" r="1.6" fill="#3b220e"/><circle cx="31" cy="30" r="1.6" fill="#3b220e"/>`),
    scout: S('-30 -34 60 56', beeBody(0, 0, 1, '#d6f5d6') + `<path d="M8 -26 l4 -6 l4 6 z" fill="#2e7d32"/><rect x="4" y="-27" width="16" height="4" rx="2" fill="#2e7d32"/>`),
    lavender: S('0 0 64 64', [14, 32, 50].map((x, j) => `
      <path d="M${x} 30 L${x} 63" stroke="#4a8b3f" stroke-width="3"/>
      ${Array.from({ length: 6 }, (_, i) => `<ellipse cx="${x + (i % 2 ? 3 : -3)}" cy="${6 + i * 5 + j * 2}" rx="4" ry="3.5" fill="${i % 2 ? '#9b72cf' : '#b892e6'}" stroke="#6a4a9c" stroke-width="1"/>`).join('')}`).join('')),
    hivebox: S('0 0 64 64', `
      <rect x="8" y="10" width="48" height="8" rx="2" fill="#a0522d" stroke="#5c2e12" stroke-width="2"/>
      <rect x="11" y="18" width="42" height="14" fill="#deb887" stroke="#8b5a2b" stroke-width="2"/>
      <rect x="11" y="32" width="42" height="14" fill="#d2a36c" stroke="#8b5a2b" stroke-width="2"/>
      <rect x="11" y="46" width="42" height="12" fill="#deb887" stroke="#8b5a2b" stroke-width="2"/>
      <rect x="26" y="53" width="12" height="4" rx="1" fill="#3a2410"/>
      <rect x="6" y="58" width="52" height="4" rx="1" fill="#6b3e1d"/>`),
    tree: S('0 0 64 64', `
      <rect x="28" y="38" width="8" height="24" fill="#7a4a24"/>
      <circle cx="32" cy="24" r="18" fill="#5fae4f" stroke="#2f6b26" stroke-width="2"/>
      <circle cx="18" cy="32" r="11" fill="#6cc05b" stroke="#2f6b26" stroke-width="2"/>
      <circle cx="46" cy="32" r="11" fill="#6cc05b" stroke="#2f6b26" stroke-width="2"/>
      ${[[22, 18], [40, 14], [32, 28], [16, 34], [48, 34], [28, 10]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff7b0"/>`).join('')}`),
    rainbow: S('0 0 64 64', ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'].map((c, i) =>
      `<path d="M${6 + i * 5} 50 A ${26 - i * 5} ${26 - i * 5} 0 0 1 ${58 - i * 5} 50" stroke="${c}" stroke-width="5" fill="none"/>`).join('') +
      `<circle cx="12" cy="54" r="7" fill="#fff"/><circle cx="20" cy="56" r="6" fill="#fff"/><circle cx="52" cy="54" r="7" fill="#fff"/><circle cx="44" cy="56" r="6" fill="#fff"/>`),
    castle: S('0 0 64 64', `
      <rect x="10" y="26" width="44" height="34" fill="#ffd166" stroke="#a5651b" stroke-width="2"/>
      <rect x="6" y="16" width="14" height="44" fill="#f7b733" stroke="#a5651b" stroke-width="2"/>
      <rect x="44" y="16" width="14" height="44" fill="#f7b733" stroke="#a5651b" stroke-width="2"/>
      <path d="M6 16 l7 -12 l7 12z M44 16 l7 -12 l7 12z" fill="#ff8c42" stroke="#a5651b" stroke-width="2"/>
      <path d="M26 60 v-14 a6 6 0 0 1 12 0 v14z" fill="#5a3a1a"/>
      <rect x="24" y="30" width="6" height="7" fill="#fff6c9"/><rect x="34" y="30" width="6" height="7" fill="#fff6c9"/>
      <path d="M32 26 L32 14 L42 17 L32 20" fill="#ff595e" stroke="#a5651b" stroke-width="1.5"/>`),
    jelly: S('0 0 32 32', `<path d="M16 3 C16 3 6 15 6 21 a10 10 0 0 0 20 0 C26 15 16 3 16 3z" fill="#fff3b0" stroke="#d4a017" stroke-width="2"/><ellipse cx="12" cy="19" rx="2.5" ry="4" fill="#fff" opacity=".8"/>`),
    drop: S('0 0 32 32', `<path d="M16 3 C16 3 6 15 6 21 a10 10 0 0 0 20 0 C26 15 16 3 16 3z" fill="#ffb703" stroke="#a5651b" stroke-width="2"/><ellipse cx="12" cy="19" rx="2.5" ry="4" fill="#fff6c9" opacity=".8"/>`),
    pollen: S('0 0 32 32', `${Array.from({ length: 8 }, (_, i) => `<circle cx="${16 + 10 * Math.cos(i * Math.PI / 4)}" cy="${16 + 10 * Math.sin(i * Math.PI / 4)}" r="4" fill="#ffd23f"/>`).join('')}<circle cx="16" cy="16" r="9" fill="#ffb000" stroke="#a5651b" stroke-width="2"/>`),
    crown: S('0 0 32 32', `<path d="M4 24 L6 10 L12 16 L16 6 L20 16 L26 10 L28 24 Z" fill="#ffd23f" stroke="#a5651b" stroke-width="2"/><rect x="4" y="24" width="24" height="4" fill="#f7b733" stroke="#a5651b" stroke-width="2"/>`),
    gift: S('0 0 32 32', `<rect x="5" y="13" width="22" height="16" fill="#ff7eb6" stroke="#a83a6b" stroke-width="2"/><rect x="3" y="9" width="26" height="6" fill="#ff9ec9" stroke="#a83a6b" stroke-width="2"/><rect x="14" y="9" width="4" height="20" fill="#ffd23f"/><path d="M16 9 q-8 -8 -8 -2 q0 3 8 2 q8 1 8 -2 q0 -6 -8 2" fill="none" stroke="#a83a6b" stroke-width="2"/>`),
    play: S('0 0 32 32', `<rect x="2" y="6" width="28" height="20" rx="5" fill="#3a86ff"/><path d="M13 11 L21 16 L13 21 Z" fill="#fff"/>`),
    gear: S('0 0 32 32', `<circle cx="16" cy="16" r="6" fill="none" stroke="#5a3a1a" stroke-width="3"/>${Array.from({ length: 8 }, (_, i) => `<rect x="14" y="2" width="4" height="7" rx="1" fill="#5a3a1a" transform="rotate(${i * 45} 16 16)"/>`).join('')}`),
  };

  const waspBody = (armored) => `
      <ellipse cx="-4" cy="-14" rx="10" ry="7" fill="#f2f8ff" opacity=".85" stroke="#8aa" stroke-width="1.5"/>
      <ellipse cx="7" cy="-15" rx="9" ry="6" fill="#f2f8ff" opacity=".85" stroke="#8aa" stroke-width="1.5"/>
      <path d="M-22 0 Q-14 -11 2 -9 Q12 -8 12 0 Q12 8 2 9 Q-14 11 -22 0Z" fill="${armored ? '#9aa4b1' : '#ffdd00'}" stroke="#1d1d1d" stroke-width="2.5"/>
      <path d="M-12 -9 L-14 9 M-4 -9 L-5 9" stroke="#1d1d1d" stroke-width="4"/>
      ${armored ? '<path d="M-20 -3 L-2 -10 L10 -6" stroke="#5c6672" stroke-width="3" fill="none"/>' : ''}
      <path d="M-22 0 L-30 1 L-22 3Z" fill="#1d1d1d"/>
      <ellipse cx="17" cy="-1" rx="8" ry="7" fill="${armored ? '#9aa4b1' : '#ffdd00'}" stroke="#1d1d1d" stroke-width="2.5"/>
      <path d="M14 -6 L22 -3" stroke="#c00" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="20" cy="-1" r="2.4" fill="#c00"/>
      <path d="M18 -7 Q22 -14 27 -14" stroke="#1d1d1d" stroke-width="1.6" fill="none"/>`;
  Object.assign(ART, {
    wasp: S('-32 -24 64 40', waspBody(false)),
    waspArmored: S('-32 -24 64 40', waspBody(true) + '<path d="M9 -9 L13 -15 L17 -9Z" fill="#5c6672"/>'),
    hornet: S('-64 -50 128 96', `<g transform="scale(2)">${waspBody(false).replace(/#ffdd00/g, '#ff8a00')}</g>
      <path d="M26 -20 L32 -32 L38 -22 L44 -34 L46 -18 Z" fill="#ffd23f" stroke="#7a4a00" stroke-width="2"/>`),
    queen: S('-30 -38 60 58', beeBody(0, 0, 1, '#fff6d6') + `<path d="M9 -16 L11 -27 L15 -20 L18 -29 L21 -20 L25 -27 L26 -16 Z" fill="#ffd23f" stroke="#a5651b" stroke-width="1.8"/>`),
    p_magnet: S('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="#ffffff" stroke="#3a86ff" stroke-width="3"/><path d="M11 12 v9 a9 9 0 0 0 18 0 v-9 h-6 v9 a3 3 0 0 1 -6 0 v-9z" fill="#ff595e"/><rect x="11" y="10" width="6" height="5" fill="#ddd"/><rect x="23" y="10" width="6" height="5" fill="#ddd"/>`),
    p_frenzy: S('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="#ffffff" stroke="#ff8c42" stroke-width="3"/><path d="M22 6 L11 22 H19 L16 34 L29 16 H21 Z" fill="#ffb703" stroke="#c26a00" stroke-width="1.5"/>`),
    p_shield: S('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="#ffffff" stroke="#43aa5b" stroke-width="3"/><path d="M20 7 L31 11 V20 C31 27 26 31 20 34 C14 31 9 27 9 20 V11 Z" fill="#7bd389" stroke="#2e7d3f" stroke-width="2"/>`),
    p_bomb: S('0 0 40 40', `<circle cx="20" cy="20" r="19" fill="#ffffff" stroke="#9b59b6" stroke-width="3"/><circle cx="19" cy="23" r="10" fill="#3b2a4a"/><path d="M24 13 q4 -6 8 -4" stroke="#7a4a12" stroke-width="2.5" fill="none"/><circle cx="32" cy="9" r="3" fill="#ffb703"/><circle cx="15" cy="19" r="3" fill="#fff" opacity=".5"/>`),
    stinger: S('0 0 16 16', `<path d="M8 1 L12 12 L8 15 L4 12 Z" fill="#5a1a1a" stroke="#ff8a00" stroke-width="1.5"/>`),
    star: S('0 0 32 32', `<path d="M16 2 L20 11.5 L30 12.3 L22.4 18.8 L24.8 28.6 L16 23.3 L7.2 28.6 L9.6 18.8 L2 12.3 L12 11.5 Z" fill="#ffd23f" stroke="#c98d00" stroke-width="2" stroke-linejoin="round"/>`),
    starEmpty: S('0 0 32 32', `<path d="M16 2 L20 11.5 L30 12.3 L22.4 18.8 L24.8 28.6 L16 23.3 L7.2 28.6 L9.6 18.8 L2 12.3 L12 11.5 Z" fill="#e8dcc0" stroke="#b9a77c" stroke-width="2" stroke-linejoin="round"/>`),
    heart: S('0 0 32 32', `<path d="M16 28 C4 19 2 13 5 8 C8 3 14 4 16 9 C18 4 24 3 27 8 C30 13 28 19 16 28Z" fill="#ff595e" stroke="#a8282c" stroke-width="2"/>`),
    lock: S('0 0 32 32', `<rect x="7" y="14" width="18" height="14" rx="3" fill="#b9a77c"/><path d="M11 14 v-4 a5 5 0 0 1 10 0 v4" stroke="#b9a77c" stroke-width="3" fill="none"/>`),
  });
  // icono por generador
  ART.icon = { bee: ART.bee, flower: ART.flower, comb: ART.comb, sunflower: ART.sunflower, scout: ART.scout,
    lavender: ART.lavender, hive: ART.hivebox, tree: ART.tree, rainbow: ART.rainbow, castle: ART.castle };
  root.ART = ART;
})(typeof globalThis !== 'undefined' ? globalThis : this);
