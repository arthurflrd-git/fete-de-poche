// Génère les icônes PNG (sans dépendance) : fond prune, poche rose cerclée d'encre, pastille jaune, étoile.
// Usage : node tools/icons.js site/icons
const zlib = require('zlib'), fs = require('fs'), path = require('path');
const out = process.argv[2];
function crc32(buf) { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xFFFFFFFF; for (const b of buf) c = t[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function png(size, px) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(size, 0); ih.writeUInt32BE(size, 4); ih[8] = 8; ih[9] = 6; ih[10] = 0; ih[11] = 0; ih[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PLUM = hex('#2A1B5C'), PINK = hex('#FF4F9A'), INK = hex('#1E1A3A'), SUN = hex('#FFD23F'), CREAM = hex('#FFF4E0');
// distance signée (unités 0..64) : poche = rectangle haut + demi-ellipse bas
function sdPocket(x, y) {
  const L = 12, R = 52, T = 14, M = 36, B = 56;
  if (y <= M) { const dx = Math.max(L - x, x - R), dy = T - y; return Math.max(dx, dy); }
  const cx = 32, rx = 20, ry = B - M; const nx = (x - cx) / rx, ny = (y - M) / ry; return (Math.sqrt(nx * nx + ny * ny) - 1) * Math.min(rx, ry);
}
function sample(x, y) { // couleur à un point (unités 0..64)
  let c = PLUM;
  const dp = sdPocket(x, y);
  if (dp < 2.2) c = INK;
  if (dp < -0.8) c = PINK;
  if (y > 14 && y < 22 && x > 12 && x < 52 && dp < -0.8) { /* rabat */ const f = 14 + 8 * Math.sin(Math.PI * (x - 12) / 40); if (y < f + 1.2 && y > f - 1.2) c = INK; else if (y < f) c = hex('#E23D86'); }
  const dc = Math.hypot(x - 32, y - 34);
  if (dc < 9.5) c = INK; if (dc < 7.5) c = SUN;
  // étoile
  const sx = x - 50, sy = y - 10, a = Math.atan2(sy, sx), r = Math.hypot(sx, sy), rr = 4.2 + 2.6 * Math.cos(5 * a);
  if (r < rr + 1.1) c = INK; if (r < rr) c = CREAM;
  return c;
}
for (const size of [180, 192, 512]) {
  const px = Buffer.alloc(size * size * 4), S = 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const c = sample((x + (i + .5) / S) / size * 64, (y + (j + .5) / S) / size * 64); r += c[0]; g += c[1]; b += c[2]; }
    const o = (y * size + x) * 4; px[o] = r / S / S; px[o + 1] = g / S / S; px[o + 2] = b / S / S; px[o + 3] = 255;
  }
  fs.writeFileSync(path.join(out, 'icon-' + size + '.png'), png(size, px));
}
console.log('ok');
