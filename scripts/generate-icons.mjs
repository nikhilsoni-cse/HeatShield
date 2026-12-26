import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function writePng(filePath, size, drawPixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = drawPixel(x, y, size);
      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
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

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a),
    255,
  ];
}

function insideRoundedRect(nx, ny, half, r) {
  const dx = Math.max(Math.abs(nx) - (half - r), 0);
  const dy = Math.max(Math.abs(ny) - (half - r), 0);
  return Math.hypot(dx, dy) <= r;
}

function shieldDist(x, y, scale = 1) {
  const px = x / scale;
  const py = y / scale;
  if (py < -0.68 || py > 0.72) return 1;
  // Width narrows smoothly toward the bottom point
  let maxHalf;
  if (py < -0.45) {
    // subtle top peak
    const t = (py + 0.68) / 0.23;
    maxHalf = 0.56 * (0.45 + 0.55 * t);
  } else if (py < 0.05) {
    maxHalf = 0.56;
  } else {
    const t = (py - 0.05) / 0.67;
    maxHalf = 0.56 * (1 - t * t * 0.96);
  }
  return Math.abs(px) - maxHalf;
}

function makeHeatShieldPixel(maskable) {
  const red = [185, 28, 28, 255]; // #b91c1c
  const cream = [255, 247, 237, 255]; // #fff7ed
  const orange = [234, 88, 12, 255]; // #ea580c
  const amber = [245, 158, 11, 255]; // #f59e0b
  const scale = maskable ? 0.76 : 0.96;

  return (x, y, size) => {
    const nx = ((x + 0.5) / size) * 2 - 1;
    const ny = ((y + 0.5) / size) * 2 - 1;

    if (!maskable && !insideRoundedRect(nx, ny, 1.0, 0.36)) {
      return [0, 0, 0, 0];
    }

    let color = red;

    // Subtle warm radial glow in background
    const bgDist = Math.hypot(nx, ny + 0.1);
    color = blend(red, [220, 38, 38], Math.max(0, 1 - bgDist) * 0.45);

    // Shield silhouette
    const sd = shieldDist(nx, ny, scale);
    if (sd < 0.015) {
      color = cream;
      // Inner subtle warm border inside shield
      const innerSd = shieldDist(nx, ny, scale * 0.84);
      if (innerSd > -0.01 && innerSd < 0.01) {
        color = blend(cream, orange, 0.22);
      }
    }

    // Sun core inside shield
    const sunX = nx / scale;
    const sunY = (ny + 0.03) / scale;
    const sunR = Math.hypot(sunX, sunY);
    if (sunR < 0.22) {
      color = blend(orange, amber, Math.max(0, 1 - sunR / 0.22) * 0.45);
    }

    // 8 crisp sun rays
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const along = sunX * ca + sunY * sa;
      const perp = Math.abs(-sunX * sa + sunY * ca);
      if (along >= 0.27 && along <= 0.38 && perp <= 0.035) {
        color = orange;
      }
    }

    // Cool/shade bar across sun center representing shelter/shielding
    if (Math.abs(sunX) <= 0.12 && Math.abs(sunY) <= 0.055) {
      color = cream;
    }

    return color;
  };
}

writePng(path.join(outDir, 'icon-192.png'), 192, makeHeatShieldPixel(false));
writePng(path.join(outDir, 'icon-512.png'), 512, makeHeatShieldPixel(false));
writePng(path.join(outDir, 'icon-maskable-512.png'), 512, makeHeatShieldPixel(true));
console.log('Generated PNG icons in public/icons/');
