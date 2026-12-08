// Generates crisp institutional dark-terminal icons (slate-navy rounded square with emerald/cyan journal chart line).
// Zero external dependencies. Usage: node tools/gen-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const denom = abx * abx + aby * aby || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / denom));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

function render(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const SS = 3;
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x += 1) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const u = (x + (sx + 0.5) / SS) / size;
          const v = (y + (sy + 0.5) / SS) / size;
          const rad = 0.22;
          const dx = Math.max(Math.abs(u - 0.5) - (0.5 - rad), 0);
          const dy = Math.max(Math.abs(v - 0.5) - (0.5 - rad), 0);
          if (Math.hypot(dx, dy) > rad) continue;

          // Deep terminal slate #0b0e14 -> #141a24
          const k = (u + v) / 2;
          let cr = 11 + 9 * k;
          let cg = 14 + 12 * k;
          let cb = 20 + 16 * k;

          // Subtle outer border ring
          const edge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5));
          if (edge > 0.45) {
            cr = 42; cg = 54; cb = 74;
          }

          // Connecting trade line from entry (0.24, 0.70) to exit (0.76, 0.28)
          const dLine = distToSegment(u, v, 0.24, 0.70, 0.76, 0.28);
          if (dLine < 0.045) {
            cr = 16; cg = 185; cb = 129; // #10b981 emerald
          }

          // Entry dot (cyan #38bdf8) & Exit dot (gold #f59e0b)
          if (Math.hypot(u - 0.24, v - 0.70) < 0.085) {
            cr = 56; cg = 189; cb = 248;
          }
          if (Math.hypot(u - 0.76, v - 0.28) < 0.085) {
            cr = 245; cg = 158; cb = 11;
          }

          r += cr; g += cg; b += cb; a += 255;
        }
      }
      const n = SS * SS;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const cover = a / (255 * n);
      raw[o] = cover ? Math.round(r / (cover * n)) : 0;
      raw[o + 1] = cover ? Math.round(g / (cover * n)) : 0;
      raw[o + 2] = cover ? Math.round(b / (cover * n)) : 0;
      raw[o + 3] = Math.round(a / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(join(root, 'icons'), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  writeFileSync(join(root, 'icons', `icon${size}.png`), render(size));
  console.log(`wrote icons/icon${size}.png`);
}
