// A made-up top-down site photo for the demo's Site Plan Sheet: a dark-roofed
// building, a parking lot with lane lines and a few cars, lawns, trees and a
// road. Drawn pixel by pixel and written as a PNG with node:zlib, so the demo
// build needs no image library and no browser. Not a real place.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1200;
const H = 800;
const px = new Uint8Array(W * H * 3);

// Deterministic noise: a hash, then smooth value noise for lawn and asphalt.
const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const smooth = (x, y, s) => {
  const gx = Math.floor(x / s), gy = Math.floor(y / s);
  const fx = x / s - gx, fy = y / s - gy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(gx, gy), b = hash(gx + 1, gy), c = hash(gx, gy + 1), d = hash(gx + 1, gy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const clamp = (n) => (n < 0 ? 0 : n > 255 ? 255 : Math.round(n));
const set = (x, y, [r, g, b]) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = clamp(r); px[i + 1] = clamp(g); px[i + 2] = clamp(b);
};
const shade = (x, y, [r, g, b], k) => {
  const i = (y * W + x) * 3;
  return [px[i] * (1 - k) + r * k, px[i + 1] * (1 - k) + g * k, px[i + 2] * (1 - k) + b * k];
};
const fill = (x0, y0, w, h, colour, grain = 0) => {
  for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x += 1) {
      const n = grain ? (smooth(x, y, 6) - 0.5) * grain : 0;
      set(x, y, [colour[0] + n, colour[1] + n, colour[2] + n]);
    }
  }
};
const darken = (x0, y0, w, h, k) => {
  for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x += 1) set(x, y, shade(x, y, [0, 0, 0], k));
  }
};

// Lawn everywhere, with slow patches of lighter and darker grass.
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const n = smooth(x, y, 40) * 0.7 + smooth(x, y, 9) * 0.3 - 0.5;
    set(x, y, [86 + n * 34, 112 + n * 38, 60 + n * 22]);
  }
}

// The road along the bottom, its kerbs, the yellow centre line.
fill(0, 700, W, 70, [62, 64, 66], 10);
fill(0, 698, W, 3, [196, 192, 182]);
fill(0, 770, W, 3, [196, 192, 182]);
for (let x = 0; x < W; x += 44) fill(x, 733, 26, 3, [214, 176, 52]);

// Sidewalk and the driveway up into the lot.
fill(0, 676, W, 16, [178, 175, 166], 6);
fill(760, 470, 70, 230, [70, 72, 74], 10);

// The parking lot: asphalt, painted stalls, an island of grass.
fill(620, 250, 540, 230, [72, 74, 77], 12);
for (const top of [262, 398]) {
  for (let x = 632; x < 1150; x += 34) fill(x, top, 2, 70, [230, 230, 226]);
}
fill(632, 360, 518, 2, [230, 230, 226]);
fill(900, 352, 90, 18, [92, 124, 66], 16);

// A few cars parked in the stalls, each with a darker windscreen.
const cars = [[639, 272, [150, 24, 30]], [707, 272, [220, 220, 216]], [809, 272, [34, 52, 96]], [945, 408, [40, 40, 44]], [1013, 408, [196, 196, 190]], [673, 408, [120, 128, 136]], [1081, 272, [228, 226, 220]]];
for (const [x, y, colour] of cars) {
  darken(x + 3, y + 4, 22, 46, 0.35);
  fill(x, y, 22, 46, colour, 8);
  fill(x + 3, y + 10, 16, 9, [36, 44, 54]);
}

// The building: an L of dark roof, its shadow cast down and right, a lighter
// parapet, and rooftop units with their own shadows.
const roof = [[140, 140, 400, 300], [140, 440, 220, 160]];
for (const [x, y, w, h] of roof) darken(x + 14, y + 14, w, h, 0.45);
for (const [x, y, w, h] of roof) {
  fill(x, y, w, h, [48, 50, 56], 14);
  fill(x, y, w, 4, [96, 98, 104]); fill(x, y + h - 4, w, 4, [96, 98, 104]);
  fill(x, y, 4, h, [96, 98, 104]); fill(x + w - 4, y, 4, h, [96, 98, 104]);
}
for (const [x, y, s] of [[210, 190, 40], [300, 190, 40], [420, 230, 56], [200, 480, 36], [460, 360, 30]]) {
  darken(x + 6, y + 6, s, s, 0.4);
  fill(x, y, s, s, [168, 170, 172], 10);
  fill(x + 6, y + 6, s - 12, s - 12, [140, 142, 146]);
}
fill(560, 380, 60, 12, [178, 175, 166], 6); // walk from the door to the lot

// Trees: a shadow first, then a crown lit from the top left.
const trees = [[80, 90, 34], [590, 110, 40], [660, 150, 26], [1100, 140, 38], [960, 590, 44], [420, 640, 30], [60, 560, 36], [945, 361, 20], [1180, 560, 30]];
for (const [cx, cy, r] of trees) {
  for (let y = -r; y <= r; y += 1) for (let x = -r; x <= r; x += 1) {
    if (x * x + y * y <= r * r) set(cx + x + 10, cy + y + 10, shade(cx + x + 10, cy + y + 10, [0, 0, 0], 0.4));
  }
  for (let y = -r; y <= r; y += 1) for (let x = -r; x <= r; x += 1) {
    const d = Math.hypot(x, y) / r;
    if (d > 1 + (smooth(cx + x, cy + y, 5) - 0.5) * 0.25) continue;
    const lit = 1 - Math.hypot(x + r * 0.35, y + r * 0.35) / (r * 1.6);
    const n = (smooth(cx * 3 + x, cy * 3 + y, 3) - 0.5) * 30;
    set(cx + x, cy + y, [34 + lit * 40 + n, 64 + lit * 52 + n, 32 + lit * 26 + n * 0.6]);
  }
}

// PNG: signature, IHDR, one IDAT of Sub-filtered rows, IEND.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y += 1) {
  const row = y * (1 + W * 3);
  raw[row] = 1;
  for (let i = 0; i < W * 3; i += 1) {
    const cur = px[y * W * 3 + i];
    const left = i >= 3 ? px[y * W * 3 + i - 3] : 0;
    raw[row + 1 + i] = (cur - left) & 0xff;
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const out = process.argv[2] ?? "scripts/demo/demo-aerial.png";
writeFileSync(out, png);
console.log(out, `${W}x${H}`, `${Math.round(png.length / 1024)} KB`);
