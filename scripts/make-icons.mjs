// Uygulama simgelerini (PNG) üretir. Ek paket gerektirmez: node scripts/make-icons.mjs
// Çizim src/app/icon.svg ile aynıdır: yeşil zemin üzerinde beyaz cüzdan.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const TEAL = [0x0f, 0x76, 0x6e];
const WHITE = [0xff, 0xff, 0xff];
const MINT = [0x99, 0xf6, 0xe4];

function roundRect(px, py, x, y, w, h, r) {
  const qx = Math.abs(px - (x + w / 2)) - (w / 2 - r);
  const qy = Math.abs(py - (y + h / 2)) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// 512 birimlik tuvalde bir noktanın rengi (iOS köşeleri kendisi yuvarlar; zemin tam karedir)
function colorAt(x, y) {
  let color = TEAL;
  if (roundRect(x, y, 104, 152, 304, 224, 44) <= 0) color = WHITE;
  if (roundRect(x, y, 296, 228, 132, 72, 36) <= 0) color = MINT;
  if (Math.hypot(x - 346, y - 264) <= 15) color = TEAL;
  return color;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function renderPng(size) {
  const samples = 4;
  const scale = 512 / size;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  let offset = 0;
  for (let py = 0; py < size; py++) {
    raw[offset++] = 0; // satır filtresi: yok
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const [cr, cg, cb] = colorAt((px + (sx + 0.5) / samples) * scale, (py + (sy + 0.5) / samples) * scale);
          r += cr;
          g += cg;
          b += cb;
        }
      }
      const n = samples * samples;
      raw[offset++] = Math.round(r / n);
      raw[offset++] = Math.round(g / n);
      raw[offset++] = Math.round(b / n);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit derinliği
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outputs = [
  ['src/app/apple-icon.png', 180],
  ['public/icon-192.png', 192],
  ['public/icon-512.png', 512],
];

for (const [file, size] of outputs) {
  const target = join(root, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, renderPng(size));
  console.log(`${file} (${size}x${size}) yazıldı`);
}
