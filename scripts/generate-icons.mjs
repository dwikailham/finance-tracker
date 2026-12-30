#!/usr/bin/env node
/**
 * Generates the PWA icons in public/icons/ at dev/build time.
 *
 * The PNGs are build artifacts (gitignored) so the repository stays
 * text-only. This script is pure Node — it encodes PNGs itself using
 * node:zlib, so no image dependencies are needed.
 *
 * Run manually with: npm run generate:icons
 * (also wired into predev / prebuild in package.json)
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// --- Minimal PNG encoder (8-bit RGBA) -------------------------------------

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  // compression, filter, interlace stay 0

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- Icon drawing ----------------------------------------------------------
// Teal background, white rounded panel, three ascending bars.
// Geometry is expressed as fractions of the icon size so every output
// size renders the same mark. The maskable variant keeps the panel
// inside the maskable safe zone.

const COLORS = {
  background: [15, 118, 110], // #0f766e
  panel: [255, 255, 255],
  bars: [
    [45, 212, 191], // #2dd4bf
    [20, 184, 166], // #14b8a6
    [15, 118, 110], // #0f766e
  ],
};

const LAYOUTS = {
  regular: {
    panelInset: 0.158,
    panelRadius: 0.11,
    barWidth: 0.107,
    barRadius: 0.035,
    barLefts: [0.238, 0.447, 0.656],
    barTops: [0.559, 0.459, 0.359],
    barBottom: 0.701,
  },
  maskable: {
    panelInset: 0.219,
    panelRadius: 0.09,
    barWidth: 0.082,
    barRadius: 0.027,
    barLefts: [0.299, 0.459, 0.619],
    barTops: [0.541, 0.471, 0.4],
    barBottom: 0.641,
  },
};

/** Signed distance to a rounded rectangle; negative means inside. */
function roundedRectDistance(x, y, left, top, right, bottom, radius) {
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const hx = (right - left) / 2 - radius;
  const hy = (bottom - top) / 2 - radius;
  const dx = Math.abs(x - cx) - hx;
  const dy = Math.abs(y - cy) - hy;
  const ax = Math.max(dx, 0);
  const ay = Math.max(dy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(dx, dy), 0) - radius;
}

function renderIcon(size, layout) {
  const rgba = Buffer.alloc(size * size * 4);
  const panel = {
    left: layout.panelInset * size,
    top: layout.panelInset * size,
    right: (1 - layout.panelInset) * size,
    bottom: (1 - layout.panelInset) * size,
    radius: layout.panelRadius * size,
  };
  const bars = layout.barLefts.map((left, i) => ({
    left: left * size,
    top: layout.barTops[i] * size,
    right: (left + layout.barWidth) * size,
    bottom: layout.barBottom * size,
    radius: layout.barRadius * size,
    color: COLORS.bars[i],
  }));

  // 4x4 supersampling for smooth rounded corners.
  const SS = 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;
          let color = COLORS.background;
          if (
            roundedRectDistance(px, py, panel.left, panel.top, panel.right, panel.bottom, panel.radius) <= 0
          ) {
            color = COLORS.panel;
            for (const bar of bars) {
              if (
                roundedRectDistance(px, py, bar.left, bar.top, bar.right, bar.bottom, bar.radius) <= 0
              ) {
                color = bar.color;
                break;
              }
            }
          }
          r += color[0];
          g += color[1];
          b += color[2];
        }
      }
      const samples = SS * SS;
      const offset = (y * size + x) * 4;
      rgba[offset] = Math.round(r / samples);
      rgba[offset + 1] = Math.round(g / samples);
      rgba[offset + 2] = Math.round(b / samples);
      rgba[offset + 3] = 255;
    }
  }
  return encodePng(size, size, rgba);
}

const ICONS = [
  { file: "icon-192.png", size: 192, layout: LAYOUTS.regular },
  { file: "icon-512.png", size: 512, layout: LAYOUTS.regular },
  { file: "maskable-512.png", size: 512, layout: LAYOUTS.maskable },
  { file: "apple-touch-icon.png", size: 180, layout: LAYOUTS.regular },
];

mkdirSync(outDir, { recursive: true });
for (const icon of ICONS) {
  writeFileSync(join(outDir, icon.file), renderIcon(icon.size, icon.layout));
  console.log(`generated public/icons/${icon.file} (${icon.size}x${icon.size})`);
}
