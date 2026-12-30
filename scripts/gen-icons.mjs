import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function generateMonokaiIcon(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const bg = [0x27, 0x28, 0x22, 0xff];
  const green = [0xa6, 0xe2, 0x2e, 0xff];
  const pink = [0xf9, 0x26, 0x72, 0xff];
  const cyan = [0x66, 0xd9, 0xef, 0xff];
  const fg = [0xf8, 0xf8, 0xf2, 0xff];

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    const ny = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const nx = x / (size - 1);
      const idx = rowStart + 1 + x * 4;

      // Rounded card mask
      const dx = Math.max(0, Math.abs(nx - 0.5) - 0.34);
      const dy = Math.max(0, Math.abs(ny - 0.5) - 0.34);
      const dist = Math.hypot(dx, dy);
      if (dist > 0.14) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      let color = bg;
      // Border ring in Monokai Green
      if (dist > 0.095) {
        color = green;
      } else {
        // Sine / loss curve wave in Monokai Cyan & tangent in Pink
        const curveY = 0.62 - 0.34 * Math.exp(-Math.pow((nx - 0.52) * 3.4, 2));
        const tangentY = 0.58 - (nx - 0.35) * 0.55;
        const dotDist = Math.hypot(nx - 0.52, ny - 0.28);
        if (dotDist < 0.075) {
          color = pink;
        } else if (Math.abs(ny - curveY) < Math.max(0.045, 1.3 / size) && nx > 0.18 && nx < 0.84) {
          color = cyan;
        } else if (Math.abs(ny - tangentY) < Math.max(0.032, 1.0 / size) && nx > 0.22 && nx < 0.76) {
          color = pink;
        } else if ((Math.abs(nx - 0.2) < 1.1 / size && ny > 0.2 && ny < 0.8) || (Math.abs(ny - 0.76) < 1.1 / size && nx > 0.18 && nx < 0.82)) {
          color = fg;
        }
      }

      raw[idx] = color[0];
      raw[idx + 1] = color[1];
      raw[idx + 2] = color[2];
      raw[idx + 3] = color[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const outDir = path.resolve('public/icon');
fs.mkdirSync(outDir, { recursive: true });
for (const s of [16, 48, 128]) {
  fs.writeFileSync(path.join(outDir, `${s}.png`), generateMonokaiIcon(s));
}
console.log('Generated Monokai icons: 16.png, 48.png, 128.png');
