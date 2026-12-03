// The GrappleScout belt icon as PNG and ICO files, drawn without any dependency (same shapes as the SVG logo:
// a navy belt with a red bar, on a 32×32 grid). Used for the Organization logo (Google wants a crawlable bitmap of
// at least 112×112) and for /favicon.ico, which browsers and some bots request even when an SVG icon is declared.
import zlib from 'node:zlib';

const NAVY = [0x0f, 0x1b, 0x33];
const RED = [0xee, 0x33, 0x33];

// Colour of one point of the 32×32 design, or null outside the icon.
function shade(x, y) {
  if (y < 12 || y > 20 || x < 2 || x > 30) return null;
  // rounded corners (radius 2) of the belt
  const cx = x < 4 ? 4 : x > 28 ? 28 : x;
  const cy = y < 14 ? 14 : y > 18 ? 18 : y;
  if ((x - cx) ** 2 + (y - cy) ** 2 > 4) return null;
  return x >= 20 && x <= 26 ? RED : NAVY;
}

/** RGBA pixels of the icon at `size`×`size`, 4×4 supersampled; `bg` is an [r,g,b] background or null (transparent). */
function pixels(size, bg) {
  const out = Buffer.alloc(size * size * 4);
  const S = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = shade(((px + (sx + 0.5) / S) * 32) / size, ((py + (sy + 0.5) / S) * 32) / size);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
        }
      }
      const n = S * S;
      const i = (py * size + px) * 4;
      if (bg) {
        out[i] = Math.round((r + bg[0] * (n - a)) / n); out[i + 1] = Math.round((g + bg[1] * (n - a)) / n); out[i + 2] = Math.round((b + bg[2] * (n - a)) / n); out[i + 3] = 255;
      } else if (a) {
        out[i] = Math.round(r / a); out[i + 1] = Math.round(g / a); out[i + 2] = Math.round(b / a); out[i + 3] = Math.round((255 * a) / n);
      }
    }
  }
  return out;
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function crc32(buf) { let c = -1; for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** PNG file of the icon. */
export function iconPng(size, bg = null) {
  const px = pixels(size, bg);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); // filter byte 0 per row
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** ICO file holding one PNG image (supported by every current browser). */
export function iconIco(size) {
  const png = iconPng(size);
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); // reserved, type icon, 1 image
  head[6] = size >= 256 ? 0 : size; head[7] = size >= 256 ? 0 : size; head[8] = 0; head[9] = 0;
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}
