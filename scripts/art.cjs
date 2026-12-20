/* Render the original reusable cover designs and toolbar icon at build time. */
const sharp = require('sharp');
const fs = require('node:fs');
const out = 'extensions/chrome/assets/';
let seed = 7241;
const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const svg = (str, w = 800, h = 360) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${str}</svg>`,
  );
const paper = (col) => `<rect width="100%" height="100%" fill="${col}"/>`;
const grad = (id, colors, coords = 'x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${coords}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
async function save(key, art, grain = 0) {
  let pic = sharp(svg(art)).removeAlpha();
  if (grain) {
    const buf = await pic.raw().toBuffer();
    for (let i = 0; i < buf.length; i += 3) {
      const offset = (random() + random() - 1) * grain;
      for (let j = 0; j < 3; j++) buf[i + j] = Math.min(255, Math.max(0, buf[i + j] + offset));
    }
    pic = sharp(buf, { raw: { width: 800, height: 360, channels: 3 } });
  }
  await pic.webp({ quality: 89 }).toFile(out + key + '.webp');
}
function ridge(h, fill, trees = 0) {
  const pts = [];
  let noise = 0;
  let forest = '';
  for (let x = 0; x <= 800; x++) {
    let i = (x / 800) * (h.length - 1),
      idx = Math.floor(i),
      y = h[idx] + ((h[idx + 1] ?? h[idx]) - h[idx]) * (i - idx);
    noise = noise * 0.91 + (random() - 0.5) * 4;
    y += noise + Math.cos(x / 27) * 5 + Math.sin(x / 11) * 2;
    pts.push(x + ',' + y.toFixed(1));
    if (trees && random() < 0.22) {
      const a = trees * (0.12 + random() ** 3) * (0.32 + Math.abs(x - 400) / 420);
      forest += `<path transform="translate(${x} ${y + 8}) scale(${a / 100})" d="M-3 12V-18H-20L-9-40H-16L-7-56H-12L-5-72H-8L0-100L8-72H5L12-56H7L16-40H9L20-18H3V12Z"/>`;
    }
  }
  return `<g fill="${fill}"><polygon points="0,400 ${pts.join(' ')} 800,400"/>${forest}</g>`;
}
async function render() {
  const logo = svg(
    `<defs>${grad('a', ['#ff8245', '#fa4e14'], 'x2=".6" y2="1"')}</defs><rect width="128" height="128" rx="33" fill="url(#a)"/><g transform="rotate(39 64 64)" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"><path d="M91 46v34a27 27 0 0 1-54 0V40a18 18 0 0 1 36 0v41a9 9 0 0 1-18 0V47"/></g>`,
    128,
    128,
  );
  for (const s of [16, 32, 48, 128])
    await sharp(logo)
      .resize(s)
      .png()
      .toFile(out + 'icon' + s + '.png');
  await save(
    'ridge',
    `<defs>${grad('sky', ['#e8c6a9', '#ffdeac', '#fcab72'])}</defs>${paper('url(#sky)')}
   <circle cx="522" cy="134" r="95" fill="#ff632d"/>
   ${ridge([104, 138, 113, 151, 108, 149, 130, 148, 174, 157, 120, 125, 94], '#ec9969')}
   ${ridge([120, 135, 150, 185, 158, 179, 164, 188, 198, 168, 164, 137, 123], '#d87851')}
   ${ridge([131, 161, 182, 162, 200, 211, 217, 208, 182, 181, 164, 150], '#ad5951')}
   ${ridge([149, 180, 201, 196, 216, 239, 250, 231, 228, 206, 171, 153], '#604453', 9)}
   ${ridge([184, 198, 241, 247, 263, 266, 280, 269, 234, 216, 201], '#343648', 20)}
   ${ridge([221, 249, 277, 286, 297, 321, 312, 300, 285, 240, 217], '#172939', 47)}
   ${ridge([263, 303, 333, 340, 355, 377, 360, 330, 301, 287], '#0c1e2a', 102)}
   <g stroke="#272639" fill="none" stroke-width="2">${[
     [197, 86, 1.3],
     [245, 64, 0.77],
     [263, 91, 0.56],
     [152, 105, 0.72],
     [320, 53, 0.54],
   ]
     .map(([x, y, r]) => `<path transform="translate(${x},${y}) scale(${r})" d="M-11-3Q-6-4 0 2Q4-4 13-6"/>`)
     .join('')}</g>`,
    27,
  );
  await save(
    'orbit',
    `<defs>${grad('sky', ['#416cff', '#1e45e9', '#082bb7'], 'x2=".8" y2="1"')}</defs>${paper('url(#sky)')}
  <g fill="none" stroke-linecap="round">${repeat(82, (i) => {
    const t = i / 81,
      a = t * 4.85;
    return `<ellipse cx="${104 + 590 * t}" cy="${202 + 72 * Math.cos(a + 0.3)}" rx="${148 + 46 * Math.cos(a)}" ry="${75 + 59 * Math.sin(a + 0.3)}" transform="rotate(${-66 + 136 * t} ${104 + 590 * t} ${202 + 72 * Math.cos(a + 0.3)})" stroke="white" opacity="${0.52 + 0.44 * Math.sin(t * 3)}" stroke-width="1.85"/>`;
  })}</g>`,
    6,
  );
  await save(
    'arch',
    `<defs>${grad('sky', ['#71abbb', '#c6d9cd'])}${grad('wall', ['#ffc58a', '#f38646'], 'x2="1" y2=".1"')}${grad('dark', ['#66332d', '#ad4020'], 'x2="1" y2=".15"')}</defs>${paper('url(#sky)')}
  <path fill="#f3cf98" d="M0 193L500 153V360H0Z"/><path fill="#f9a568" d="M0 250L211 181V360H0Z"/>
  <path d="M216 360V80L582 -42V360Z" fill="url(#wall)"/>
  <path d="M582-42L800 36V360H582Z" fill="#b74325"/>
  <path d="M294 360V221C294 67 503 37 503 189V360Z" fill="url(#dark)"/>
  <path d="M357 360V213C357 84 503 77 503 189V360Z" fill="url(#sky)"/>
  <path d="M357 360V278L503 236V360Z" fill="#e47640"/>
  <path d="M357 253L503 219V360H357Z" fill="#ffe1ad"/>
  <path d="M582 113L800 192V360H582Z" fill="#822b21"/>
  <path d="M633 360V288C633 166 755 202 755 321V360Z" fill="#462023"/>
  <path d="M0 318L135 293L246 360H0Z" fill="#b34b27"/>
  ${repeat(9, (i) => `<path fill="#f9ab6a" d="M${312 - i * 41} ${251 + i * 15}l163 0 19 14h-198Z"/><path fill="#b44825" d="M${312 - i * 41} ${251 + i * 15}l163 0v15H${312 - i * 41}Z"/>`)}
  <path fill="#ee7b3b" d="M800 305L646 276L295 360H800Z"/><path fill="#ffd299" d="M646 276L800 305V312L646 283L314 360H276Z"/>`,
    23,
  );
  await save(
    'waves',
    `<defs>${grad('g', ['#0a403b', '#082833'])}${grad('m', ['#94df9c', '#57cfa8', '#bdf6ce'], 'x2=".5" y2=".4"')}</defs>${paper('url(#g)')}
  ${repeat(103, (i) => `<path d="M-20 ${i * 3.1 + 23}C${155 + i} ${i * 0.6 - 54} ${173 + i * 1.5} ${520 - i * 3.7} 435 ${180 + i * 1.7}S${651 + i * 2} ${20 + i * 4.6} 830 ${63 + i * 2.7}" stroke="url(#m)" opacity="${0.4 + i * 0.005}" fill="none" stroke-width="1.7"/>`)}`,
    10,
  );
}
render().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
