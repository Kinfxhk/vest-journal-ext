// Rounds a square master icon: applies a rounded-rect alpha mask so the corners
// outside the tile are fully transparent (no white halo when downscaled by Chrome).
// Usage: node tools/round-icon.mjs <in.png> <out.png> [radiusRatio]
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, deflateSync } from 'node:zlib';

const [, , inPath, outPath, radiusArg, bgArg] = process.argv;
if (!inPath || !outPath) {
  console.error('usage: node tools/round-icon.mjs <in.png> <out.png> [radiusRatio] [bgHex]');
  process.exit(1);
}
const radiusRatio = radiusArg ? Number(radiusArg) : 0.223;
// When a background colour is supplied the output stays opaque (store icon specs),
// with the corners painted in that colour instead of transparent.
const bg = bgArg
  ? (() => {
      const h = bgArg.replace('#', '');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    })()
  : null;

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

const buf = readFileSync(inPath);
if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');

let pos = 8;
let width = 0;
let height = 0;
let bitDepth = 0;
let colorType = 0;
const idat = [];
while (pos < buf.length) {
  const len = buf.readUInt32BE(pos);
  const type = buf.toString('ascii', pos + 4, pos + 8);
  const data = buf.subarray(pos + 8, pos + 8 + len);
  if (type === 'IHDR') {
    width = data.readUInt32BE(0);
    height = data.readUInt32BE(4);
    bitDepth = data[8];
    colorType = data[9];
  } else if (type === 'IDAT') {
    idat.push(data);
  } else if (type === 'IEND') {
    break;
  }
  pos += 12 + len;
}
if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
  throw new Error(`unsupported PNG (bitDepth=${bitDepth}, colorType=${colorType})`);
}
const channels = colorType === 6 ? 4 : 3;
const raw = inflateSync(Buffer.concat(idat));
const stride = width * channels;

// Un-filter scanlines
const px = Buffer.alloc(height * stride);
let rp = 0;
for (let y = 0; y < height; y += 1) {
  const filter = raw[rp];
  rp += 1;
  const rowStart = y * stride;
  for (let x = 0; x < stride; x += 1) {
    const v = raw[rp + x];
    const a = x >= channels ? px[rowStart + x - channels] : 0;
    const b = y > 0 ? px[rowStart - stride + x] : 0;
    const c = x >= channels && y > 0 ? px[rowStart - stride + x - channels] : 0;
    let out;
    switch (filter) {
      case 0: out = v; break;
      case 1: out = v + a; break;
      case 2: out = v + b; break;
      case 3: out = v + ((a + b) >> 1); break;
      case 4: {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        out = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
        break;
      }
      default: throw new Error(`bad filter ${filter}`);
    }
    px[rowStart + x] = out & 0xff;
  }
  rp += stride;
}

// Rounded-rect coverage mask with 2x2 supersampling for a clean edge
const rad = Math.round(width * radiusRatio);
const inside = (x, y) => {
  const cx = Math.min(Math.max(x, rad), width - rad);
  const cy = Math.min(Math.max(y, rad), height - rad);
  return (x - cx) ** 2 + (y - cy) ** 2 <= rad * rad;
};

const out = Buffer.alloc(height * (width * 4 + 1));
for (let y = 0; y < height; y += 1) {
  out[y * (width * 4 + 1)] = 0;
  for (let x = 0; x < width; x += 1) {
    let hits = 0;
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      if (inside(x + ox, y + oy)) hits += 1;
    }
    const cov = hits / 4;
    const si = y * stride + x * channels;
    const di = y * (width * 4 + 1) + 1 + x * 4;
    if (bg) {
      // Opaque composite: blend the tile pixel over the background colour.
      const a = (channels === 4 ? px[si + 3] : 255) / 255;
      out[di] = Math.round(px[si] * a + bg[0] * (1 - a));
      out[di + 1] = Math.round(px[si + 1] * a + bg[1] * (1 - a));
      out[di + 2] = Math.round(px[si + 2] * a + bg[2] * (1 - a));
      out[di + 3] = 255;
      continue;
    }
    out[di] = px[si];
    out[di + 1] = px[si + 1];
    out[di + 2] = px[si + 2];
    out[di + 3] = Math.round((channels === 4 ? px[si + 3] : 255) * cov);
  }
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr[8] = 8;
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(out, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(outPath, png);
console.log(`rounded ${width}x${height} r=${rad} -> ${outPath}`);
