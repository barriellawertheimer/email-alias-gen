// Generate placeholder PNG icons (16/32/48/128) using only built-in modules.
// The icon is a rounded blue square with a white "@" approximation in the
// middle. Replace assets/icons/icon-*.png with proper artwork before any
// store submission — this is a placeholder so the manifest validates.

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { Buffer } from "node:buffer";

const SIZES = [16, 32, 48, 128];
const OUT_DIR = "assets/icons";

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)) >>> 0;
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crc]);
}

function makePng(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const r = size / 6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;

      // Rounded-corner mask
      const cx = x < r ? r - x : x >= size - r ? x - (size - r - 1) : 0;
      const cy = y < r ? r - y : y >= size - r ? y - (size - r - 1) : 0;
      if (cx > 0 && cy > 0 && cx * cx + cy * cy > r * r) {
        pixels[i + 3] = 0;
        continue;
      }

      // Vertical gradient — Google blue → darker
      const t = y / Math.max(1, size - 1);
      pixels[i] = Math.round(26 + (10 - 26) * t);
      pixels[i + 1] = Math.round(115 + (90 - 115) * t);
      pixels[i + 2] = Math.round(232 + (200 - 232) * t);
      pixels[i + 3] = 255;
    }
  }

  // White "@"-ish glyph: outer ring + inner dot
  const mx = (size - 1) / 2;
  const my = (size - 1) / 2;
  const outer = size * 0.36;
  const inner = size * 0.18;
  const thick = Math.max(1, size * 0.09);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (pixels[i + 3] === 0) continue;
      const d = Math.hypot(x - mx, y - my);
      const isRing = d <= outer && d >= outer - thick;
      const isDot = d <= inner;
      if (isRing || isDot) {
        pixels[i] = 255;
        pixels[i + 1] = 255;
        pixels[i + 2] = 255;
      }
    }
  }

  const stride = size * 4;
  const raw = Buffer.alloc(size * (stride + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT_DIR, { recursive: true });
for (const s of SIZES) {
  writeFileSync(`${OUT_DIR}/icon-${s}.png`, makePng(s));
  console.log(`Wrote ${OUT_DIR}/icon-${s}.png (${s}x${s})`);
}
