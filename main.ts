// The World Today — Saturday 28 November 2026.
// A deterministic program that draws one newspaper page summing up the day's
// world news and writes it to /output/entry.png as a 1024x1024 PNG.
// Node 22, standard library only. No network, no randomness, no time input:
// the same run always writes the same bytes.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---- palette: warm newsprint, black ink, restrained red and blue ----
const PAPER: number[] = [247, 242, 228];
const INK: number[] = [24, 24, 24];
const RED: number[] = [164, 30, 34];
const BLUE: number[] = [31, 78, 121];
const SKY: number[] = [196, 221, 235];
const SKY2: number[] = [168, 200, 220];
const HILL: number[] = [122, 150, 104];
const HILL2: number[] = [96, 126, 84];
const MOUNTAIN: number[] = [110, 128, 148];
const WALL: number[] = [240, 234, 214];
const ROOF: number[] = [150, 74, 52];
const SMOKE: number[] = [120, 120, 118];
const SMOKE2: number[] = [150, 150, 148];
const SMOKE3: number[] = [178, 178, 175];
const GREY: number[] = [110, 108, 100];
const LIGHT: number[] = [232, 226, 205];
const GOLD: number[] = [186, 138, 44];

// ---- pixel canvas (RGB, row-major) ----
const buf = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  buf[i * 3] = PAPER[0];
  buf[i * 3 + 1] = PAPER[1];
  buf[i * 3 + 2] = PAPER[2];
}

function px(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  buf[o] = c[0];
  buf[o + 1] = c[1];
  buf[o + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const o = (yy * W + xx) * 3;
      buf[o] = c[0];
      buf[o + 1] = c[1];
      buf[o + 2] = c[2];
    }
  }
}

function hline(x: number, y: number, w: number, c: number[]): void {
  rect(x, y, w, 1, c);
}

function vline(x: number, y: number, h: number, c: number[]): void {
  rect(x, y, 1, h, c);
}

// Bresenham line.
function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function disc(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) px(x, y, c);
    }
  }
}

function ring(cx: number, cy: number, r: number, c: number[]): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    px(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
  }
}

// Filled triangle.
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
  const minX = Math.max(0, Math.min(x0, x1, x2));
  const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const minY = Math.max(0, Math.min(y0, y1, y2));
  const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const cc = 1 - a - b;
      if (a >= 0 && b >= 0 && cc >= 0) px(x, y, c);
    }
  }
}

// ---- 5x7 bitmap font, drawn from scratch ----
// Each glyph is 7 rows of 5 bits, top to bottom.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "<": ["00001", "00010", "00100", "01000", "00100", "00010", "00001"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  "\u2022": ["00000", "00000", "01100", "01100", "00000", "00000", "00000"],
};

function drawChar(x: number, y: number, ch: string, s: number, c: number[], bold: boolean): void {
  const g = FONT[ch];
  if (!g) return;
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if (g[r][col] === "1") {
        rect(x + col * s, y + r * s, s, s, c);
        if (bold) rect(x + col * s + 1, y + r * s, s, s, c);
      }
    }
  }
}

function textWidth(s: string, scale: number, bold: boolean): number {
  let w = 0;
  for (const ch of s) {
    w += 6 * scale + (bold ? 1 : 0);
  }
  return w > 0 ? w - scale : 0;
}

function drawText(x: number, y: number, s: string, scale: number, c: number[], bold: boolean, align: string): void {
  let x0 = x;
  if (align === "center") x0 = x - Math.floor(textWidth(s, scale, bold) / 2);
  if (align === "right") x0 = x - textWidth(s, scale, bold);
  let cx = x0;
  for (const ch of s) {
    drawChar(cx, y, ch, scale, c, bold);
    cx += 6 * scale + (bold ? 1 : 0);
  }
}

// Wrap text to lines that fit maxWidth pixels at the given scale.
function wrap(text: string, maxWidth: number, scale: number, bold: boolean): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur === "" ? w : cur + " " + w;
    if (textWidth(trial, scale, bold) <= maxWidth || cur === "") {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function drawPara(x: number, y: number, text: string, scale: number, c: number[], bold: boolean, maxWidth: number, lineH: number): number {
  const lines = wrap(text, maxWidth, scale, bold);
  let yy = y;
  for (const ln of lines) {
    drawText(x, yy, ln, scale, c, bold, "left");
    yy += lineH;
  }
  return yy;
}

// ---- PNG encoder (stdlib zlib; deterministic: no ancillary chunks) ----
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const x of b) c = CRC_TABLE[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(buf.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- lead illustration: a village school in Magway Region, smoke rising ----
// Framed box at (x, y) of size w x h. Drawn, not photographed: sky, sun,
// distant mountains, green hills, a schoolhouse with a broken roof, smoke.
function drawLeadScene(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  rect(x, y + Math.floor(h * 0.55), w, h - Math.floor(h * 0.55), SKY2);
  // sun
  disc(x + w - 110, y + 46, 30, GOLD);
  ring(x + w - 110, y + 46, 38, GOLD);
  // distant mountains
  tri(x + 40, y + 150, x + 190, y + 62, x + 340, y + 150, MOUNTAIN);
  tri(x + 250, y + 150, x + 420, y + 78, x + 590, y + 150, MOUNTAIN);
  tri(x + 520, y + 150, x + 700, y + 58, x + 880, y + 150, MOUNTAIN);
  // snow caps
  tri(x + 168, y + 76, x + 190, y + 62, x + 212, y + 76, WALL);
  tri(x + 398, y + 92, x + 420, y + 78, x + 442, y + 92, WALL);
  // green hills
  tri(x - 20, y + h, x + 220, y + 128, x + 480, y + h, HILL);
  tri(x + 380, y + h, x + 640, y + 138, x + w + 20, y + h, HILL2);
  // ground
  rect(x, y + h - 42, w, 42, [104, 128, 88]);
  // schoolhouse: long white wall, red roof broken in the middle
  const bx = x + 300;
  const by = y + h - 118;
  rect(bx, by + 34, 340, 42, WALL);
  rect(bx, by + 34, 340, 3, INK);
  // roof, left slope intact, right slope jagged where it broke
  tri(bx - 14, by + 36, bx + 150, by - 2, bx + 170, by + 36, ROOF);
  tri(bx + 170, by + 36, bx + 196, by + 8, bx + 214, by + 36, ROOF);
  tri(bx + 214, by + 36, bx + 252, by + 22, bx + 268, by + 36, ROOF);
  tri(bx + 268, by + 36, bx + 330, by + 2, bx + 354, by + 36, ROOF);
  // broken gap in the roofline: dark jagged edge
  line(bx + 170, by + 36, bx + 186, by + 14, INK);
  line(bx + 186, by + 14, bx + 200, by + 30, INK);
  line(bx + 200, by + 30, bx + 214, by + 36, INK);
  // door and windows
  rect(bx + 150, by + 46, 26, 30, BLUE);
  rect(bx + 40, by + 44, 34, 22, BLUE);
  rect(bx + 90, by + 44, 34, 22, BLUE);
  rect(bx + 240, by + 44, 34, 22, BLUE);
  rect(bx + 292, by + 44, 34, 22, BLUE);
  // window crossbars
  vline(bx + 57, by + 44, 22, WALL);
  vline(bx + 107, by + 44, 22, WALL);
  vline(bx + 257, by + 44, 22, WALL);
  vline(bx + 309, by + 44, 22, WALL);
  // smoke plumes rising from the broken roof (kept inside the frame)
  disc(bx + 196, by - 14, 16, SMOKE3);
  disc(bx + 212, by - 30, 20, SMOKE2);
  disc(bx + 192, by - 48, 22, SMOKE3);
  disc(bx + 214, by - 62, 20, SMOKE2);
  disc(bx + 196, by - 76, 16, SMOKE);
  // a second, smaller plume from the far end
  disc(bx + 320, by - 6, 12, SMOKE2);
  disc(bx + 330, by - 22, 14, SMOKE3);
  // trees
  disc(x + 120, y + h - 78, 22, HILL2);
  rect(x + 116, y + h - 62, 8, 24, [90, 64, 40]);
  disc(x + 820, y + h - 72, 20, HILL);
  rect(x + 816, y + h - 56, 8, 22, [90, 64, 40]);
  disc(x + 880, y + h - 80, 16, HILL2);
  rect(x + 877, y + h - 66, 7, 22, [90, 64, 40]);
  // fence posts in front of the school
  for (let fx = x + 60; fx < x + w - 40; fx += 46) {
    rect(fx, y + h - 34, 4, 18, [90, 64, 40]);
  }
  hline(x + 60, y + h - 30, w - 100, [90, 64, 40]);
  // frame
  rect(x, y, w, 3, INK);
  rect(x, y + h - 3, w, 3, INK);
  rect(x, y, 3, h, INK);
  rect(x + w - 3, y, 3, h, INK);
}

// ---- small story icons, 64x64, drawn in the cell's accent colour ----
function iconProtest(x: number, y: number): void {
  // placard on a pole above a crowd line
  rect(x + 14, y + 8, 36, 22, RED);
  rect(x + 30, y + 30, 4, 26, INK);
  drawText(x + 20, y + 12, "!", 2, PAPER, true, "left");
  line(x + 6, y + 58, x + 20, y + 48, INK);
  line(x + 20, y + 48, x + 34, y + 58, INK);
  line(x + 34, y + 58, x + 48, y + 48, INK);
  line(x + 48, y + 48, x + 58, y + 58, INK);
}

function iconBank(x: number, y: number): void {
  // pediment, columns, base
  tri(x + 6, y + 20, x + 32, y + 6, x + 58, y + 20, BLUE);
  rect(x + 8, y + 22, 48, 3, BLUE);
  rect(x + 12, y + 28, 6, 22, BLUE);
  rect(x + 29, y + 28, 6, 22, BLUE);
  rect(x + 46, y + 28, 6, 22, BLUE);
  rect(x + 8, y + 52, 48, 4, BLUE);
  drawText(x + 27, y + 10, "$", 1, PAPER, true, "left");
}

function iconFlag(x: number, y: number): void {
  // flag on a pole, blue stripes
  rect(x + 10, y + 6, 3, 52, INK);
  rect(x + 13, y + 8, 42, 26, PAPER);
  rect(x + 13, y + 8, 42, 26, INK);
  rect(x + 15, y + 10, 38, 22, PAPER);
  hline(x + 15, y + 14, 38, BLUE);
  hline(x + 15, y + 20, 38, BLUE);
  hline(x + 15, y + 26, 38, BLUE);
  disc(x + 34, y + 21, 4, BLUE);
}

function iconQuake(x: number, y: number): void {
  // mountain with a crack, shaking ground
  tri(x + 6, y + 44, x + 32, y + 10, x + 58, y + 44, MOUNTAIN);
  line(x + 32, y + 10, x + 28, y + 22, RED);
  line(x + 28, y + 22, x + 36, y + 30, RED);
  line(x + 36, y + 30, x + 30, y + 40, RED);
  hline(x + 6, y + 50, 52, INK);
  hline(x + 10, y + 56, 44, GREY);
}

function iconBallot(x: number, y: number): void {
  // ballot box with a slip and a check mark
  rect(x + 12, y + 26, 40, 28, BLUE);
  rect(x + 8, y + 22, 48, 5, BLUE);
  rect(x + 24, y + 8, 16, 16, PAPER);
  rect(x + 24, y + 8, 16, 16, INK);
  line(x + 27, y + 18, x + 31, y + 22, RED);
  line(x + 31, y + 22, x + 38, y + 11, RED);
  drawText(x + 20, y + 40, "VOTE", 1, PAPER, true, "left");
}

function iconBoat(x: number, y: number): void {
  // small boat on waves
  tri(x + 14, y + 34, x + 50, y + 34, x + 44, y + 46, RED);
  rect(x + 30, y + 12, 3, 22, INK);
  tri(x + 33, y + 14, x + 50, y + 30, x + 33, y + 30, PAPER);
  line(x + 8, y + 52, x + 20, y + 52, BLUE);
  line(x + 24, y + 56, x + 38, y + 56, BLUE);
  line(x + 42, y + 52, x + 56, y + 52, BLUE);
}

// ---- the newspaper page ----
const MX = 36; // side margin
const CW = W - 2 * MX; // 952 content width

// Masthead
drawText(W / 2, 26, "THE WORLD TODAY", 7, INK, true, "center");
hline(MX, 92, CW, INK);
hline(MX, 96, CW, INK);
drawText(MX, 106, "SATURDAY, 28 NOVEMBER 2026", 2, INK, true, "left");
drawText(MX + CW, 106, "THE WORLD IN ONE PAGE", 2, RED, true, "right");
hline(MX, 128, CW, INK);

// Lead illustration
drawLeadScene(MX, 140, CW, 216);
drawText(MX, 362, "A SCHOOL IN MAGWAY REGION, MYANMAR, AFTER THE STRIKE. (ILLUSTRATION)", 2, GREY, false, "left");

// Lead headline and body — two centred lines, then the story in full
drawText(W / 2, 392, "MYANMAR JETS HIT A SCHOOL", 4, INK, true, "center");
drawText(W / 2, 428, "AT LEAST 30 PEOPLE KILLED", 4, INK, true, "center");
drawPara(
  MX,
  472,
  "AT LEAST 30 PEOPLE, INCLUDING SCHOOLCHILDREN AND AN INFANT, WERE KILLED WHEN A MILITARY AIRSTRIKE HIT A SCHOOL IN A REBEL-HELD VILLAGE IN MAGWAY REGION, WITNESSES AND THE OPPOSITION SAID ON SATURDAY.",
  2,
  INK,
  false,
  CW,
  17
);
hline(MX, 540, CW, INK);

// Supporting stories: 2 columns x 3 rows
type Story = { kicker: string; color: number[]; icon: (x: number, y: number) => void; head: string; body: string };
const stories: Story[] = [
  {
    kicker: "ALBANIA",
    color: RED,
    icon: iconProtest,
    head: "PROTESTS TURN VIOLENT IN TIRANA",
    body: "STUDENTS CLASHED WITH POLICE ON INDEPENDENCE DAY AS CROWDS DEMANDED THE PM RESIGN.",
  },
  {
    kicker: "UNITED STATES",
    color: BLUE,
    icon: iconBank,
    head: "BIGGEST US BANK FAILURE IN TWO YEARS",
    body: "REGULATORS SHUT UNITED FIDELITY BANK ($5.9BN); FIRST CITIZENS TAKES OVER DEPOSITS.",
  },
  {
    kicker: "ISRAEL",
    color: BLUE,
    icon: iconFlag,
    head: "NETANYAHU OFFERS RIVAL FIRST TURN AS PM",
    body: "HE WOULD SERVE SECOND IN A ROTATION DEAL LED FIRST BY GADI EISENKOT.",
  },
  {
    kicker: "RUSSIA",
    color: RED,
    icon: iconQuake,
    head: "6.7 QUAKE SHAKES KAMCHATKA",
    body: "A MAGNITUDE 6.7 TREMOR STRUCK NEAR YELIZOVO; NO IMMEDIATE DAMAGE WAS REPORTED.",
  },
  {
    kicker: "TAIWAN",
    color: BLUE,
    icon: iconBallot,
    head: "RULING PARTY GAINS IN LOCAL VOTES",
    body: "THE RULING PARTY WON 10 OF 22 MAYOR AND COUNTY RACES IN LOCAL ELECTIONS COUNTED ON SATURDAY.",
  },
  {
    kicker: "SPAIN",
    color: RED,
    icon: iconBoat,
    head: "14 DEAD ON MIGRANT BOAT OFF CANARIES",
    body: "FOURTEEN FOUND DEAD ON A BOAT OFF THE CANARIES AS SPAIN HEADS TO SUNDAY'S SNAP ELECTION.",
  },
];

const colW = Math.floor((CW - 24) / 2);
const rowH = 112;
const gridY = 556;
stories.forEach((st, i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const cx = MX + col * (colW + 24);
  const cy = gridY + row * rowH;
  st.icon(cx, cy + 6);
  const tx = cx + 76;
  const tw = colW - 76;
  drawText(tx, cy + 2, st.kicker, 2, st.color, true, "left");
  drawPara(tx, cy + 20, st.head, 2, INK, true, tw, 16);
  const headLines = wrap(st.head, tw, 2, true).length;
  drawPara(tx, cy + 20 + headLines * 16 + 4, st.body, 2, INK, false, tw, 15);
  if (col === 0) vline(cx + colW + 11, cy + 4, rowH - 12, GREY);
  if (row < 2) hline(MX, cy + rowH - 8, CW, GREY);
});

// Also today strip
const stripY = gridY + 3 * rowH + 8;
hline(MX, stripY, CW, INK);
drawText(MX, stripY + 10, "ALSO TODAY:", 2, RED, true, "left");
drawPara(
  MX,
  stripY + 30,
  "GREECE RESCUES ABOUT 1,000 MIGRANTS OFF CRETE \u2022 COURT REJECTS ARGENTINA'S FALKLANDS BID \u2022 SPAIN VOTES SUNDAY",
  2,
  INK,
  false,
  CW,
  17
);

// Footer
hline(MX, 968, CW, INK);
drawText(W / 2, 978, "SOURCES: REUTERS, AP, BBC, FDIC, CNN", 2, GREY, false, "center");
drawText(W / 2, 996, "THE WORLD TODAY \u2022 SATURDAY 28 NOVEMBER 2026", 2, GREY, false, "center");

// ---- write the file ----
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  fs.mkdirSync(outDir, { recursive: true });
  const png = encodePng();
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
}

main();
