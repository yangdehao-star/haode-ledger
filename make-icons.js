/* 纯 Node 生成 PNG 图标（无第三方依赖） */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function makeIcon(size, maskable) {
  const px = Buffer.alloc(size * size * 4);
  const inset = Math.round(size * (maskable ? 0.22 : 0.17));
  const box = size - inset * 2;
  const rad = box * 0.24;

  const set = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    const na = a / 255, ia = 1 - na;
    px[i] = Math.round(r * na + px[i] * ia);
    px[i + 1] = Math.round(g * na + px[i + 1] * ia);
    px[i + 2] = Math.round(b * na + px[i + 2] * ia);
    px[i + 3] = 255;
  };

  // 圆角矩形覆盖率（用于抗锯齿）
  const cover = (x, y) => {
    const cx = Math.min(Math.max(x, inset + rad), inset + box - rad);
    const cy = Math.min(Math.max(y, inset + rad), inset + box - rad);
    const dx = x - cx, dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    return Math.max(0, Math.min(1, rad - dist + 0.5));
  };

  // 人民币符号的几何定义（单位：底板内的 0~1 坐标）
  const ink = { r: 10, g: 132, b: 255 };
  const inInk = (u, v) => {
    const t = 0.075;            // 笔画粗细
    // 上半部分的 Y 形两条斜线
    if (v >= 0.16 && v <= 0.5) {
      const p = (v - 0.16) / 0.34;         // 0 顶 -> 1 交汇点
      const left = 0.26 + p * 0.24;
      const right = 0.74 - p * 0.24;
      if (Math.abs(u - left) < t * 0.62) return true;
      if (Math.abs(u - right) < t * 0.62) return true;
    }
    // 竖线
    if (v >= 0.46 && v <= 0.84 && Math.abs(u - 0.5) < t * 0.6) return true;
    // 两道横线
    if (Math.abs(v - 0.56) < t * 0.5 && u >= 0.26 && u <= 0.74) return true;
    if (Math.abs(v - 0.68) < t * 0.5 && u >= 0.26 && u <= 0.74) return true;
    return false;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 对角渐变背景
      const t = (x + y) / (2 * size);
      set(x, y,
        Math.round(10 + (48 - 10) * t),
        Math.round(132 + (199 - 132) * t),
        Math.round(255 + (143 - 255) * t), 255);

      const c = cover(x + 0.5, y + 0.5);
      if (c > 0) {
        const u = (x + 0.5 - inset) / box;
        const v = (y + 0.5 - inset) / box;
        if (inInk(u, v)) set(x, y, ink.r, ink.g, ink.b, Math.round(255 * c));
        else set(x, y, 255, 255, 255, Math.round(255 * c));
      }
    }
  }
  return encodePNG(size, size, px);
}

const dir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(dir, { recursive: true });
const jobs = [
  ['apple-touch-icon.png', 180, false],
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true]
];
for (const [name, size, mask] of jobs) {
  fs.writeFileSync(path.join(dir, name), makeIcon(size, mask));
  console.log(name, size + 'px', fs.statSync(path.join(dir, name)).size + ' bytes');
}
