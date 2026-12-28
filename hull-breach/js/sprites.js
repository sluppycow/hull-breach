// Crisp side-view pixel sprites. Limbs, helmets, and guns are rasterized from
// posed joints every frame so aim rotation never resamples a noisy bitmap.

export const PAL = {
  voidBlack: "#0b0d10",
  hullShadow: "#181c22",
  hullBase: "#2a3038",
  steelMid: "#464f5a",
  steelEdge: "#5a6570",
  rustDark: "#3a271f",
  rustMid: "#5a3d2e",
  amber: "#b8843a",
  amberGlow: "#c9a05a",
  crimson: "#7a181e",
  flesh: "#a9a396",
  bone: "#cfc8b8",
  tendon: "#6a6258",
  blood: "#7a181e",
  bloodDeep: "#4c1014",
  eye: "#d5e4ee",
};

export const SUIT_PAL = {
  grey: { d: "#5a574d", m: "#7d7869", l: "#9c9684", h: "#b7b09c", s: "#3f3c36", p: "#6e695c", t: "#b57a3a", b: "#2b2f36", k: "#2b2f36", led: "#c4923e", stripe: "#b57a3a" },
  orange: { d: "#8a4e32", m: "#a86842", l: "#c48458", h: "#d8a070", s: "#5a3424", p: "#7a4630", t: "#d8a050", b: "#2b2f36", k: "#2b2f36", led: "#c4923e", stripe: "#d8a050" },
  hazmat: { d: "#7a7438", m: "#948c48", l: "#b0a85c", h: "#c8c078", s: "#4a4628", p: "#6a6434", t: "#c4b45a", b: "#2b2f36", k: "#2b2f36", led: "#c4923e", stripe: "#c4b45a" },
  black: { d: "#243044", m: "#314058", l: "#45566e", h: "#5c6e86", s: "#1a2434", p: "#2a384c", t: "#4aa8b4", b: "#1c2430", k: "#1c2430", led: "#7ec8c4", stripe: "#4aa8b4" },
  bio: { d: "#6a7468", m: "#84907e", l: "#a0ac96", h: "#bcc6b0", s: "#454c44", p: "#5c6658", t: "#7aa090", b: "#2b2f36", k: "#2b2f36", led: "#c4923e", stripe: "#7aa090" },
};

export const VISOR_PAL = {
  amber: "#b57a3a",
  red: "#8a2428",
  nvg: "#4a8a52",
  gold: "#b8a050",
};

export const LAMP_PAL = {
  white: [236, 220, 186],
  amber: [214, 164, 78],
  red: [176, 72, 60],
  green: [110, 168, 104],
};

export const PLAYER_H = 64;

const rgbCache = new Map();
function rgb(c) {
  if (!c) return null;
  if (Array.isArray(c)) return c;
  let v = rgbCache.get(c);
  if (v) return v;
  const h = c[0] === "#" ? c.slice(1) : c;
  v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  rgbCache.set(c, v);
  return v;
}

function makeBuf(w, h) {
  return { w, h, data: new Uint8ClampedArray(w * h * 4) };
}

function put(buf, x, y, col) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h || !col) return;
  const c = rgb(col);
  const i = (y * buf.w + x) * 4;
  buf.data[i] = c[0]; buf.data[i + 1] = c[1]; buf.data[i + 2] = c[2]; buf.data[i + 3] = 255;
}

function alphaAt(buf, x, y) {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return 0;
  return buf.data[(y * buf.w + x) * 4 + 3];
}

function tone(ramp, lit) {
  if (lit < -0.35) return ramp[0];
  if (lit < 0.08) return ramp[1];
  if (lit < 0.48) return ramp[2];
  return ramp[3] || ramp[2];
}

function capsule(buf, x0, y0, x1, y1, r, ramp) {
  const minX = Math.floor(Math.min(x0, x1) - r - 1);
  const maxX = Math.ceil(Math.max(x0, x1) + r + 1);
  const minY = Math.floor(Math.min(y0, y1) - r - 1);
  const maxY = Math.ceil(Math.max(y0, y1) + r + 1);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let t = ((px - x0) * dx + (py - y0) * dy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ox = px - (x0 + dx * t);
      const oy = py - (y0 + dy * t);
      const d = Math.hypot(ox, oy);
      if (d > r) continue;
      const lit = (ox / Math.max(0.001, r)) * 0.55 - (oy / Math.max(0.001, r)) * 0.45;
      let col = tone(ramp, lit);
      if (d > r - 0.85) col = ramp[0];
      put(buf, x, y, col);
    }
  }
}

function ellipse(buf, cx, cy, rx, ry, ramp) {
  const minX = Math.floor(cx - rx - 1);
  const maxX = Math.ceil(cx + rx + 1);
  const minY = Math.floor(cy - ry - 1);
  const maxY = Math.ceil(cy + ry + 1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const nx = (x + 0.5 - cx) / Math.max(0.4, rx);
      const ny = (y + 0.5 - cy) / Math.max(0.4, ry);
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      let col = tone(ramp, nx * 0.5 - ny * 0.55);
      if (d > 0.72) col = ramp[0];
      put(buf, x, y, col);
    }
  }
}

function inside(pts, x, y) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1];
    const xj = pts[j][0], yj = pts[j][1];
    if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi)) hit = !hit;
  }
  return hit;
}

function box(buf, x, y, w, h, col) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) put(buf, x0 + xx, y0 + yy, col);
  }
}

function poly(buf, pts, ramp) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]);
  }
  minX = Math.floor(minX); minY = Math.floor(minY);
  maxX = Math.ceil(maxX); maxY = Math.ceil(maxY);
  const h = Math.max(1, maxY - minY);
  const w = Math.max(1, maxX - minX);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!inside(pts, x + 0.5, y + 0.5)) continue;
      const lit = ((x - minX) / w - 0.4) * 0.4 - ((y - minY) / h - 0.35) * 0.7;
      put(buf, x, y, tone(ramp, lit));
    }
  }
}

function outline(buf, col = "#0b0d10") {
  const mark = [];
  for (let y = 0; y < buf.h; y++) {
    for (let x = 0; x < buf.w; x++) {
      if (alphaAt(buf, x, y) < 20) continue;
      if (alphaAt(buf, x - 1, y) < 20 || alphaAt(buf, x + 1, y) < 20 || alphaAt(buf, x, y - 1) < 20 || alphaAt(buf, x, y + 1) < 20) {
        mark.push(x, y);
      }
    }
  }
  for (let i = 0; i < mark.length; i += 2) put(buf, mark[i], mark[i + 1], col);
}

function outlineThick(buf, col = "#050608") {
  outline(buf, col);
  const mark = [];
  for (let y = 0; y < buf.h; y++) {
    for (let x = 0; x < buf.w; x++) {
      if (alphaAt(buf, x, y) >= 20) continue;
      if (alphaAt(buf, x - 1, y) >= 20 || alphaAt(buf, x + 1, y) >= 20 || alphaAt(buf, x, y - 1) >= 20 || alphaAt(buf, x, y + 1) >= 20) {
        mark.push(x, y);
      }
    }
  }
  for (let i = 0; i < mark.length; i += 2) put(buf, mark[i], mark[i + 1], col);
}

function stamp(buf, x, y, rows, pal) {
  const ox = Math.round(x);
  const oy = Math.round(y);
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === "." || ch === " ") continue;
      const col = pal[ch];
      if (col) put(buf, ox + c, oy + r, col);
    }
  }
}

function walkFrame(walk, frames = 4) {
  const span = Math.PI * 2;
  const phase = (((walk || 0) % span) + span) % span;
  return Math.floor(phase / (span / frames)) % frames;
}

function dripAt(buf, x, y, frame, col, deep) {
  const yy = Math.round(y) + frame;
  put(buf, Math.round(x), yy, col);
  if (frame > 0) put(buf, Math.round(x), yy - 1, deep);
  if (frame > 1) put(buf, Math.round(x), yy + 1, deep);
}

function bufCanvas(buf) {
  const c = document.createElement("canvas");
  c.width = buf.w;
  c.height = buf.h;
  const g = c.getContext("2d");
  const img = g.createImageData(buf.w, buf.h);
  img.data.set(buf.data);
  g.putImageData(img, 0, 0);
  return c;
}

function blit(ctx, canvas, dx, dy, flip) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.translate(Math.round(dx) + canvas.width, Math.round(dy));
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0);
  } else ctx.drawImage(canvas, Math.round(dx), Math.round(dy));
  ctx.restore();
}

function rect(ctx, x, y, w, h, c) {
  if (!c || w <= 0 || h <= 0) return;
  ctx.fillStyle = c;
  ctx.fillRect(x | 0, y | 0, w, h);
}
function px(ctx, x, y, c) { rect(ctx, x, y, 1, 1, c); }

function suitOf(id) { return SUIT_PAL[id] || SUIT_PAL.grey; }

const GUN_LEN = { pistol: 20, shotgun: 34, smg: 26, carbine: 38, rail: 42 };
export function gunLength(id) { return GUN_LEN[id] || 16; }

function localPitch(aim, face) {
  return Math.atan2(Math.sin(aim), Math.cos(aim) * (face || 1));
}

function solveIK(ax, ay, tx, ty, l1, l2, bend) {
  let dx = tx - ax;
  let dy = ty - ay;
  let d = Math.hypot(dx, dy) || 0.001;
  const maxD = l1 + l2 - 0.2;
  if (d > maxD) {
    dx *= maxD / d;
    dy *= maxD / d;
    tx = ax + dx;
    ty = ay + dy;
    d = maxD;
  }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mx = ax + dx * (a / d);
  const my = ay + dy * (a / d);
  return {
    x: mx + bend * h * (-dy / d),
    y: my + bend * h * (dx / d),
    tx,
    ty,
  };
}

const gunCache = new Map();
function gunBuffer(id) {
  if (gunCache.has(id)) return gunCache.get(id);
  const len = GUN_LEN[id] || 20;
  const w = len + 16;
  const h = 24;
  const buf = makeBuf(w, h);
  const steel = ["#1c2026", "#383f4a", "#6c7684", "#8b95a2"];
  const dark = ["#12151a", "#1c2026", "#2a3038", "#383f4a"];
  const rust = ["#241c18", "#3a2c24", "#524038", "#6a5244"];
  const y = 10;
  const lightX = id === "pistol" ? 16 : Math.max(18, len - 6);
  if (id === "pistol") {
    poly(buf, [[2, y - 2], [15, y - 3], [18, y - 1], [17, y + 2], [3, y + 2]], steel);
    poly(buf, [[6, y - 5], [13, y - 5], [13, y - 3], [6, y - 3]], dark);
    poly(buf, [[5, y + 2], [10, y + 2], [9, y + 9], [4, y + 9]], dark);
    poly(buf, [[17, y - 2], [22, y - 2], [23, y], [22, y + 2], [17, y + 2]], steel);
    put(buf, 21, y - 1, "#6c7684");
    put(buf, 12, y - 4, "#6c7684");
    put(buf, 8, y, "#c9a05a");
  } else if (id === "shotgun") {
    poly(buf, [[1, y - 2], [9, y - 4], [11, y + 4], [1, y + 5]], rust);
    poly(buf, [[9, y - 3], [28, y - 3], [30, y + 1], [9, y + 2]], steel);
    poly(buf, [[12, y + 2], [26, y + 2], [25, y + 5], [13, y + 5]], rust);
    poly(buf, [[14, y + 5], [19, y + 5], [18, y + 10], [13, y + 10]], dark);
    for (let i = 12; i < 26; i += 3) put(buf, i, y - 4, "#6c7684");
    poly(buf, [[29, y - 2], [36, y - 2], [37, y], [36, y + 2], [29, y + 2]], steel);
    put(buf, 35, y - 1, "#6c7684");
    put(buf, 20, y - 1, "#c9a05a");
  } else if (id === "smg") {
    poly(buf, [[1, y - 2], [8, y - 4], [10, y + 3], [2, y + 4]], dark);
    poly(buf, [[8, y - 3], [22, y - 3], [24, y + 1], [8, y + 2]], steel);
    poly(buf, [[11, y - 6], [20, y - 6], [20, y - 3], [11, y - 3]], dark);
    put(buf, 18, y - 5, "#7ec8c4");
    poly(buf, [[12, y + 2], [16, y + 2], [15, y + 9], [11, y + 9]], dark);
    poly(buf, [[23, y - 2], [28, y - 2], [29, y], [28, y + 2], [23, y + 2]], steel);
    put(buf, 27, y - 1, "#6c7684");
    put(buf, 16, y, "#6c7684");
  } else if (id === "rail") {
    poly(buf, [[1, y - 2], [9, y - 5], [11, y + 4], [2, y + 4]], dark);
    poly(buf, [[9, y - 3], [36, y - 3], [38, y + 1], [9, y + 2]], steel);
    poly(buf, [[14, y - 7], [32, y - 7], [32, y - 3], [14, y - 3]], ["#1c3038", "#345864", "#4e7884", "#86a8b2"]);
    for (let i = 15; i < 32; i += 3) put(buf, i, y - 6, "#6c7684");
    poly(buf, [[16, y + 2], [21, y + 2], [20, y + 9], [15, y + 9]], dark);
    poly(buf, [[37, y - 2], [44, y - 2], [45, y], [44, y + 2], [37, y + 2]], steel);
    put(buf, 43, y - 1, "#6c7684");
    put(buf, 22, y, "#c9a05a");
  } else {
    poly(buf, [[1, y - 2], [8, y - 4], [10, y + 4], [1, y + 5]], dark);
    poly(buf, [[8, y - 3], [32, y - 3], [34, y + 1], [8, y + 2]], steel);
    poly(buf, [[12, y - 6], [28, y - 6], [28, y - 3], [12, y - 3]], dark);
    for (let i = 13; i < 28; i += 2) put(buf, i, y - 5, "#6c7684");
    poly(buf, [[18, y - 8], [24, y - 8], [24, y - 6], [18, y - 6]], dark);
    put(buf, 22, y - 7, "#6c7684");
    poly(buf, [[14, y + 2], [19, y + 2], [18, y + 10], [13, y + 10]], dark);
    poly(buf, [[33, y - 2], [40, y - 2], [41, y], [40, y + 2], [33, y + 2]], steel);
    put(buf, 39, y - 1, "#8b95a2");
    put(buf, 24, y, "#6c7684");
    put(buf, 28, y - 1, "#6c7684");
  }
  // under-barrel tactical light
  poly(buf, [[lightX, y + 2], [lightX + 5, y + 2], [lightX + 5, y + 5], [lightX, y + 5]], dark);
  put(buf, lightX + 4, y + 3, "#efe2b8");
  put(buf, lightX + 3, y + 3, "#c9a05a");
  outline(buf);
  for (let yy = 1; yy < h - 1; yy++) {
    for (let xx = 1; xx < w - 1; xx++) {
      if (alphaAt(buf, xx, yy) < 20) continue;
      if (alphaAt(buf, xx, yy - 1) < 20) put(buf, xx, yy, "#9aa3ae");
      else if (alphaAt(buf, xx, yy + 1) < 20) put(buf, xx, yy, "#10141a");
    }
  }
  const canvas = bufCanvas(buf);
  const img = canvas.getContext("2d").getImageData(0, 0, w, h);
  const pivot = { buf, canvas, img, px: 8, py: y };
  gunCache.set(id, pivot);
  return pivot;
}

const rotGunCache = new Map();
function rotatedGun(gunId, angle) {
  const step = Math.round(angle * 48);
  const key = (gunId || "carbine") + ":" + step;
  const hit = rotGunCache.get(key);
  if (hit) return hit;
  const g = gunBuffer(gunId || "carbine");
  const ang = step / 48;
  const w = g.buf.w;
  const h = g.buf.h;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const corners = [[-g.px, -g.py], [w - g.px, -g.py], [-g.px, h - g.py], [w - g.px, h - g.py]];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [lx, ly] of corners) {
    const rx = lx * cos - ly * sin;
    const ry = lx * sin + ly * cos;
    minX = Math.min(minX, rx); minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx); maxY = Math.max(maxY, ry);
  }
  minX = Math.floor(minX) - 1;
  minY = Math.floor(minY) - 1;
  maxX = Math.ceil(maxX) + 1;
  maxY = Math.ceil(maxY) + 1;
  const dw = Math.max(1, maxX - minX);
  const dh = Math.max(1, maxY - minY);
  const out = document.createElement("canvas");
  out.width = dw;
  out.height = dh;
  const og = out.getContext("2d");
  const img = og.createImageData(dw, dh);
  const src = g.img.data;
  for (let yy = 0; yy < dh; yy++) {
    for (let xx = 0; xx < dw; xx++) {
      const wx = minX + xx + 0.5;
      const wy = minY + yy + 0.5;
      const sx = wx * cos + wy * sin + g.px;
      const sy = -wx * sin + wy * cos + g.py;
      const ix = Math.round(sx);
      const iy = Math.round(sy);
      if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
      const si = (iy * w + ix) * 4;
      if (src[si + 3] < 20) continue;
      const di = (yy * dw + xx) * 4;
      img.data[di] = src[si];
      img.data[di + 1] = src[si + 1];
      img.data[di + 2] = src[si + 2];
      img.data[di + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  const packed = { canvas: out, minX, minY };
  rotGunCache.set(key, packed);
  if (rotGunCache.size > 220) rotGunCache.delete(rotGunCache.keys().next().value);
  return packed;
}

function drawGunRotated(ctx, gunId, x, y, angle, recoil) {
  const ox = x - Math.cos(angle) * recoil * 1.4;
  const oy = y - Math.sin(angle) * recoil * 1.4;
  const packed = rotatedGun(gunId, angle);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(packed.canvas, Math.round(ox + packed.minX), Math.round(oy + packed.minY));
  return { x: ox, y: oy };
}

function drawGunRotatedUncached(ctx, gunId, x, y, angle, recoil) {
  const g = gunBuffer(gunId || "carbine");
  const ox = x - Math.cos(angle) * recoil * 1.4;
  const oy = y - Math.sin(angle) * recoil * 1.4;
  const w = g.buf.w;
  const h = g.buf.h;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [[-g.px, -g.py], [w - g.px, -g.py], [-g.px, h - g.py], [w - g.px, h - g.py]];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [lx, ly] of corners) {
    const rx = ox + lx * cos - ly * sin;
    const ry = oy + lx * sin + ly * cos;
    minX = Math.min(minX, rx); minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx); maxY = Math.max(maxY, ry);
  }
  minX = Math.floor(minX) - 1;
  minY = Math.floor(minY) - 1;
  maxX = Math.ceil(maxX) + 1;
  maxY = Math.ceil(maxY) + 1;
  const dw = Math.max(1, maxX - minX);
  const dh = Math.max(1, maxY - minY);
  const out = document.createElement("canvas");
  out.width = dw;
  out.height = dh;
  const og = out.getContext("2d");
  const img = og.createImageData(dw, dh);
  const src = g.img.data;
  for (let yy = 0; yy < dh; yy++) {
    for (let xx = 0; xx < dw; xx++) {
      const wx = minX + xx + 0.5 - ox;
      const wy = minY + yy + 0.5 - oy;
      const sx = wx * cos + wy * sin + g.px;
      const sy = -wx * sin + wy * cos + g.py;
      const ix = Math.round(sx);
      const iy = Math.round(sy);
      if (ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
      const si = (iy * w + ix) * 4;
      if (src[si + 3] < 20) continue;
      const di = (yy * dw + xx) * 4;
      img.data[di] = src[si];
      img.data[di + 1] = src[si + 1];
      img.data[di + 2] = src[si + 2];
      img.data[di + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(out, minX, minY);
  return { x: ox, y: oy };
}

export function drawGun(ctx, gunId, x, y, angle, recoil = 0) {
  drawGunRotated(ctx, gunId, x, y, angle, recoil);
}

export function drawGunIcon(canvas, gunId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const gun = gunBuffer(gunId || "pistol");
  const scale = Math.max(1, Math.min(3, Math.floor((canvas.width - 6) / gun.buf.w)));
  const ox = Math.floor((canvas.width - gun.buf.w * scale) / 2);
  const oy = Math.floor((canvas.height - gun.buf.h * scale) / 2);
  g.drawImage(gun.canvas, ox, oy, gun.buf.w * scale, gun.buf.h * scale);
}

function drawHumanHelmet(buf, pal, visor, neckX, neckY, pitch) {
  const hx = Math.round(neckX + 1 + pitch * 0.45);
  const hy = Math.round(neckY - 5 + pitch * 1.15);
  const shell = [pal.k, pal.s, pal.d, pal.m];

  // short collar seal the helmet sits into
  box(buf, neckX - 6, neckY - 1, 12, 5, pal.k);
  box(buf, neckX - 5, neckY, 10, 3, pal.d);
  box(buf, neckX - 4, neckY + 1, 8, 2, pal.m);
  put(buf, neckX + 2, neckY + 1, pal.l);

  // pixel-circle helmet dome, seated on the collar
  ellipse(buf, hx, hy - 1, 8.1, 7.3, shell);
  box(buf, hx - 4, hy - 7, 8, 2, pal.m);
  box(buf, hx - 3, hy - 7, 5, 1, pal.l);
  put(buf, hx - 5, hy - 5, pal.h);
  put(buf, hx - 2, hy - 6, pal.h);
  box(buf, hx - 7, hy - 1, 3, 5, pal.d);
  put(buf, hx - 6, hy + 1, pal.m);
  put(buf, hx + 6, hy + 2, pal.k);
  put(buf, hx - 1, hy + 5, pal.s);

  // dark recessed visor with a tinted slit
  box(buf, hx + 1, hy - 4, 7, 1, "#12151a");
  box(buf, hx, hy - 3, 8, 4, "#07090c");
  box(buf, hx + 1, hy - 2, 6, 2, visor);
  put(buf, hx + 5, hy - 2, "#efe2b8");
  put(buf, hx + 2, hy - 1, "#1c2026");
  box(buf, hx + 1, hy + 1, 7, 1, "#12151a");

  // respirator chin guard planted on the collar
  box(buf, hx - 3, hy + 3, 9, 3, "#1c2026");
  box(buf, hx - 2, hy + 4, 7, 2, "#2b2f36");
  put(buf, hx, hy + 4, "#4a5360");
  put(buf, hx + 2, hy + 4, "#4a5360");
  put(buf, hx + 4, hy + 4, "#383f4a");
  box(buf, hx - 4, hy + 6, 10, 2, pal.k);
  box(buf, hx - 3, hy + 7, 8, 1, pal.d);

  // side comms module
  box(buf, hx - 9, hy - 2, 3, 6, pal.k);
  box(buf, hx - 8, hy - 1, 2, 4, pal.d);
  put(buf, hx - 8, hy, pal.l);
  put(buf, hx - 8, hy + 2, visor);
  put(buf, hx - 7, hy - 2, pal.m);
}

function drawTacticalBoot(buf, foot, near) {
  const x = Math.round(foot.x);
  const y = Math.round(foot.y);
  const leather = ["#14181e", "#242a32", "#3a4450", "#5a6674"];
  // Compact combat boot: short ankle, narrow heel, short toe.
  poly(buf, [
    [x - 3, y - 6],
    [x + 2, y - 6],
    [x + 3, y - 4],
    [x + (near ? 5 : 4), y - 3],
    [x + (near ? 6 : 5), y - 1],
    [x + (near ? 4 : 3), y],
    [x - 4, y],
    [x - 4, y - 2],
    [x - 3, y - 4],
  ], leather);
  box(buf, x - 3, y - 7, near ? 5 : 4, 2, "#2b323c");
  box(buf, x - 2, y - 7, near ? 3 : 2, 1, "#6a7684");
  box(buf, x - 3, y - 1, near ? 8 : 7, 1, "#07090c");
  put(buf, x + (near ? 4 : 3), y - 2, "#8a96a4");
  put(buf, x - 2, y - 4, "#4a5562");
  put(buf, x + 1, y - 4, "#c9a05a");
}

function drawGlove(buf, x, y, pal, front) {
  const gx = Math.round(x);
  const gy = Math.round(y);
  const tone = front ? pal.l : pal.m;
  box(buf, gx - 3, gy - 2, 7, 5, pal.k);
  box(buf, gx - 2, gy - 2, 5, 4, tone);
  box(buf, gx - 1, gy - 1, 3, 2, front ? pal.h : pal.l);
  put(buf, gx + 2, gy, pal.h);
  put(buf, gx + 3, gy + 1, tone);
  put(buf, gx - 2, gy + 2, pal.d);
  put(buf, gx, gy + 2, pal.s);
  // fingers curling over the weapon
  put(buf, gx + 1, gy - 3, tone);
  put(buf, gx + 2, gy - 3, pal.h);
  put(buf, gx + 3, gy - 2, tone);
}

function drawSpecialist(p, cosmetics, time) {
  const pal = suitOf(cosmetics.suit);
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const crouch = !!p.crouch;
  const limp = !!p.limp || p.hp < p.maxHp * 0.38;
  const dead = (p.crumple || 0) > 0;
  const crumple = Math.min(1, p.crumple || 0);
  const moving = !!p.moving && !dead;
  const phase = p.walk || 0;
  const face = p.face || 1;
  let pitch = localPitch(p.aim || 0, face);
  pitch = Math.max(-0.95, Math.min(1.02, pitch));
  if (dead) pitch = 0.85 * crumple;
  const tuck = Math.max(0, Math.min(0.78, p.gunTuck || 0));

  const buf = makeBuf(188, 128);
  const ox = 72;
  const feet = 118;
  const suit = [pal.s, pal.d, pal.m, pal.l];
  const rearSuit = [pal.k, pal.s, pal.d, pal.m];
  const bob = moving ? Math.abs(Math.sin(phase)) * 1.0 : Math.sin(time * 2.2) * 0.25;
  const land = Math.max(0, Math.min(1, p.land || 0));
  const stumble = Math.max(0, Math.min(1, p.stumble || 0));
  const lean = 2.2 + pitch * 3.2 + (moving ? Math.sin(phase) * 0.4 : 0) + (p.recoil || 0) * 0.55 + (p.lean || 0) * 1.6 + stumble * 2.2 - tuck * 1.2;
  const hipY = feet - (crouch ? 22 : 34) + bob + crumple * 12 + land * 3.2;
  const chestY = hipY - (crouch ? 12 : 17) + crumple * 8 + pitch * 1.6 + land * 1.4;
  const hipX = ox + lean * 0.16;
  const chestX = ox + lean;

  const stride = moving ? (limp ? 3.2 : 6.2) : 0;
  const backpedal = !!p.backpedal;
  function foot(ph, planted, drag) {
    const swing = moving ? Math.sin(ph) * stride * (backpedal ? -1 : 1) * (drag ? 0.55 : 1) : 0;
    const lift = moving ? Math.max(0, Math.sin(ph)) * (drag ? 1.4 : 4.2) : 0;
    return { x: hipX + planted + swing, y: feet - lift };
  }
  // Athletic stance: rear heel back, front foot forward, knees free to bend.
  const farFoot = foot(phase + Math.PI, crouch ? -5 : -7, limp);
  const nearFoot = foot(phase, crouch ? 6 : 8, false);
  if (crouch && !dead) {
    farFoot.y = feet;
    nearFoot.y = feet;
  }
  if (dead) {
    farFoot.x = ox - 12; farFoot.y = feet;
    nearFoot.x = ox + 14; nearFoot.y = feet;
  }
  const thigh = crouch ? 12 : 15.5;
  const shin = crouch ? 11 : 14.5;
  const farHip = { x: hipX - 1.2, y: hipY + 1 };
  const nearHip = { x: hipX + 1.4, y: hipY + 1 };
  const farKnee = solveIK(farHip.x, farHip.y, farFoot.x + 1, farFoot.y - 6, thigh, shin, -1);
  const nearKnee = solveIK(nearHip.x, nearHip.y, nearFoot.x + 1, nearFoot.y - 6, thigh, shin, -1);

  function bootAt(foot, near) {
    drawTacticalBoot(buf, foot, near);
  }
  function kneePad(knee, near) {
    const x = Math.round(knee.x);
    const y = Math.round(knee.y);
    box(buf, x - 3, y - 2, near ? 7 : 6, 5, pal.k);
    box(buf, x - 2, y - 1, near ? 5 : 4, 3, pal.d);
    put(buf, x + 1, y, pal.l);
    put(buf, x, y + 1, pal.m);
  }
  function trouser(hip, knee, foot, near) {
    const ramp = near ? suit : rearSuit;
    capsule(buf, hip.x, hip.y, knee.x, knee.y, near ? 5.0 : 4.4, ramp);
    const calfX = knee.x + (foot.x - knee.x) * 0.38;
    const calfY = knee.y + (foot.y - 6 - knee.y) * 0.55;
    capsule(buf, knee.x, knee.y, calfX, calfY, near ? 4.5 : 4.0, ramp);
    capsule(buf, calfX, calfY, foot.x, foot.y - 6, near ? 4.1 : 3.6, ramp);
    ellipse(buf, knee.x, knee.y, near ? 3.7 : 3.3, near ? 3.3 : 2.9, ramp);
    const tx = Math.round((hip.x + knee.x) * 0.5);
    const ty = Math.round((hip.y + knee.y) * 0.5);
    put(buf, tx + 2, ty - 1, near ? pal.l : pal.m);
    put(buf, tx - 2, ty + 1, pal.s);
    put(buf, tx + 1, ty, near ? pal.h : pal.l);
    const cx = Math.round(calfX);
    const cy = Math.round(calfY);
    put(buf, cx + 1, cy, near ? pal.m : pal.d);
    put(buf, cx - 2, cy + 1, pal.s);
    box(buf, Math.round(foot.x) - 2, Math.round(foot.y) - 8, near ? 5 : 4, 3, pal.k);
    put(buf, Math.round(foot.x), Math.round(foot.y) - 7, near ? pal.m : pal.d);
  }

  trouser(farHip, farKnee, farFoot, false);
  bootAt(farFoot, false);

  // tactical backpack: top highlight, side/bottom shadow, seams, contact shade
  box(buf, chestX - 12, chestY + 4, 3, 16, pal.k);
  ellipse(buf, chestX - 16, chestY + 10, 7.4, 9.6, [pal.k, pal.s, pal.p, pal.m]);
  box(buf, chestX - 21, chestY + 2, 10, 2, pal.l);
  box(buf, chestX - 20, chestY + 2, 8, 1, pal.h);
  box(buf, chestX - 22, chestY + 16, 11, 3, pal.k);
  box(buf, chestX - 22, chestY + 5, 2, 11, pal.s);
  box(buf, chestX - 12, chestY + 6, 2, 12, "#0b0d10");
  box(buf, chestX - 19, chestY + 7, 7, 1, pal.k);
  box(buf, chestX - 19, chestY + 12, 7, 1, pal.s);
  box(buf, chestX - 18, chestY + 9, 5, 4, pal.d);
  box(buf, chestX - 17, chestY + 9, 3, 1, pal.l);
  put(buf, Math.round(chestX - 16), Math.round(chestY + 11), pal.m);
  put(buf, Math.round(chestX - 15), Math.round(chestY + 14), (time % 2.4) < 0.16 ? "#efe2b8" : pal.led);
  capsule(buf, chestX - 14, chestY + 3, chestX - 2, chestY + 5, 0.9, [pal.k, pal.s, pal.d, pal.l]);
  capsule(buf, chestX - 15, chestY + 16, chestX - 1, hipY - 1, 0.9, [pal.k, pal.s, pal.d, pal.m]);
  put(buf, Math.round(chestX - 7), Math.round(chestY + 4), pal.h);

  trouser(nearHip, nearKnee, nearFoot, true);
  bootAt(nearFoot, true);

  // filled pelvis so the planted legs stay joined to the hips
  box(buf, hipX - 3, hipY - 1, 8, 7, pal.d);
  box(buf, hipX - 2, hipY, 6, 4, pal.m);
  put(buf, Math.round(hipX + 2), Math.round(hipY + 2), pal.s);

  // slimmer EVA jacket and plate carrier
  box(buf, chestX - 4, chestY + 2, 10, Math.max(10, Math.round(hipY - chestY + 1)), pal.d);
  box(buf, chestX - 3, chestY + 3, 8, Math.max(8, Math.round(hipY - chestY - 1)), pal.m);
  box(buf, hipX - 5, hipY - 3, 11, 8, pal.d);
  box(buf, hipX - 4, hipY - 2, 9, 5, pal.m);
  put(buf, Math.round(chestX + 4), Math.round(chestY + 6), pal.l);
  put(buf, Math.round(chestX - 4), Math.round(hipY - 2), pal.s);
  put(buf, Math.round(hipX - 5), Math.round(hipY + 2), pal.s);
  put(buf, Math.round(hipX + 5), Math.round(hipY + 3), pal.k);

  const neckX = chestX + 1;
  const neckY = chestY - 1 + pitch * 0.35;
  // short padded collar the helmet seats into
  box(buf, neckX - 6, neckY - 1, 12, 5, pal.k);
  box(buf, neckX - 5, neckY, 10, 3, pal.d);
  box(buf, neckX - 4, neckY + 1, 8, 2, pal.m);
  put(buf, Math.round(neckX + 2), Math.round(neckY + 1), pal.l);

  const shoulderX = chestX + 5;
  const shoulderY = chestY + 6 + pitch * 2.2;
  const kick = (p.recoil || 0) * 0.9;
  const gripDist = (9.2 - kick) * (1 - tuck * 0.58);
  const handX = shoulderX + Math.cos(pitch) * gripDist;
  const handY = shoulderY + Math.sin(pitch) * gripDist + 2.6 + (dead ? crumple * 10 : 0);
  const guardReach = ((p.gun === "pistol" ? 11 : 17) - kick) * (1 - tuck * 0.55);
  const supportX = handX + Math.cos(pitch) * guardReach;
  const supportY = handY + Math.sin(pitch) * guardReach + 1.2;
  const rearShoulder = { x: shoulderX - 5, y: shoulderY + 3 };
  const frontShoulder = { x: shoulderX + 1, y: shoulderY + 2 };
  const rearElbow = solveIK(rearShoulder.x, rearShoulder.y, handX, handY, 8, 8, 1);
  const frontElbow = solveIK(frontShoulder.x, frontShoulder.y, supportX, supportY, 9, 9, -1);

  outline(buf);
  bootAt(farFoot, false);
  bootAt(nearFoot, true);
  kneePad(farKnee, false);
  kneePad(nearKnee, true);

  const plateTop = Math.round(chestY + 1);
  const plateBot = Math.round(hipY - 3);
  box(buf, chestX - 4, plateTop, 9, 1, pal.k);
  box(buf, chestX - 5, plateTop + 1, 1, Math.max(5, plateBot - plateTop - 1), pal.k);
  box(buf, chestX + 4, plateTop + 1, 1, Math.max(5, plateBot - plateTop - 1), pal.k);
  box(buf, chestX - 4, plateTop + 1, 9, Math.max(7, plateBot - plateTop - 1), pal.m);
  box(buf, chestX - 3, plateTop + 1, 5, 2, pal.l);
  box(buf, chestX + 2, plateTop + 3, 2, Math.max(4, plateBot - plateTop - 4), pal.s);
  put(buf, Math.round(chestX + 3), plateTop + 2, pal.h);
  put(buf, Math.round(chestX - 3), plateTop + 2, pal.h);
  box(buf, chestX - 4, plateTop + 4, 9, 1, pal.k);
  box(buf, chestX - 3, plateTop + 6, 3, 4, pal.d);
  box(buf, chestX + 1, plateTop + 6, 3, 4, pal.d);
  put(buf, Math.round(chestX - 2), plateTop + 7, pal.s);
  put(buf, Math.round(chestX + 2), plateTop + 7, pal.s);
  box(buf, chestX - 2, plateTop + 5, 4, 1, pal.k);
  box(buf, chestX - 3, plateBot, 7, 1, pal.k);
  if (pal.stripe) box(buf, chestX - 2, plateTop + 4, 5, 1, pal.stripe);
  put(buf, Math.round(chestX + 4), plateTop + 9, (time % 2.4) < 0.18 ? "#efe2b8" : pal.led);
  if (p.hp < p.maxHp * 0.5) {
    put(buf, Math.round(chestX + 5), plateTop + 8, PAL.blood);
    put(buf, Math.round(chestX + 5), plateTop + 10, PAL.bloodDeep);
  }

  box(buf, hipX - 4, hipY - 1, 10, 3, pal.k);
  box(buf, hipX - 3, hipY - 1, 8, 1, pal.d);
  put(buf, Math.round(hipX), Math.round(hipY), pal.h);
  box(buf, hipX + 4, hipY + 1, 3, 5, pal.d);
  box(buf, hipX - 8, hipY + 1, 3, 5, pal.s);
  put(buf, Math.round(hipX + 5), Math.round(hipY + 3), pal.l);
  put(buf, Math.round(hipX - 6), Math.round(hipY + 3), pal.m);

  ellipse(buf, chestX - 7, chestY + 3, 3.4, 2.8, [pal.k, pal.d, pal.m, pal.l]);
  put(buf, Math.round(chestX - 7), Math.round(chestY + 2), pal.h);
  if (pal.stripe) box(buf, chestX - 8, chestY + 4, 4, 1, pal.stripe);
  ellipse(buf, chestX + 6, chestY + 3, 3.6, 2.9, [pal.k, pal.d, pal.l, pal.h]);
  put(buf, Math.round(chestX + 7), Math.round(chestY + 2), pal.h);
  put(buf, Math.round(chestX + 8), Math.round(chestY + 4), pal.s);
  if (pal.stripe) box(buf, chestX + 5, chestY + 4, 4, 1, pal.stripe);

  // continuous arms drawn over the carrier so both grips stay readable
  capsule(buf, rearShoulder.x, rearShoulder.y, rearElbow.x, rearElbow.y, 3.3, rearSuit);
  capsule(buf, rearElbow.x, rearElbow.y, handX - Math.cos(pitch) * 2, handY - Math.sin(pitch) * 2, 2.9, rearSuit);
  box(buf, rearElbow.x - 2, rearElbow.y - 2, 5, 4, pal.d);
  put(buf, Math.round(rearElbow.x), Math.round(rearElbow.y), pal.l);
  capsule(buf, frontShoulder.x, frontShoulder.y, frontElbow.x, frontElbow.y, 3.5, suit);
  capsule(buf, frontElbow.x, frontElbow.y, supportX - Math.cos(pitch) * 2, supportY - Math.sin(pitch) * 2, 3.1, suit);
  box(buf, frontElbow.x - 2, frontElbow.y - 2, 5, 4, pal.m);
  put(buf, Math.round(frontElbow.x + 1), Math.round(frontElbow.y), pal.h);
  // sleeve cuffs into the gloves
  capsule(buf, handX - Math.cos(pitch) * 5, handY - Math.sin(pitch) * 5, handX, handY, 2.4, [pal.s, pal.d, pal.m, pal.l]);
  capsule(buf, supportX - Math.cos(pitch) * 5, supportY - Math.sin(pitch) * 5, supportX, supportY, 2.5, suit);
  drawGlove(buf, handX, handY + 1, pal, false);
  drawGlove(buf, supportX, supportY, pal, true);

  drawHumanHelmet(buf, pal, visor, neckX, neckY, pitch);
  outline(buf);
  drawGlove(buf, handX, handY + 1, pal, false);
  drawGlove(buf, supportX, supportY, pal, true);
  bootAt(farFoot, false);
  bootAt(nearFoot, true);
  return {
    canvas: bufCanvas(buf), ox, oy: feet, pitch, handX, handY, supportX, supportY,
  };
}

const poseCache = new Map();
function cachedPose(key, build) {
  let hit = poseCache.get(key);
  if (hit) return hit;
  hit = build();
  poseCache.set(key, hit);
  if (poseCache.size > 160) poseCache.delete(poseCache.keys().next().value);
  return hit;
}

export function drawPlayer(ctx, p, cosmetics, time) {
  const face = p.face || 1;
  const pitchKey = Math.round(localPitch(p.aim || 0, face) * 28);
  const walkKey = p.moving ? Math.round((((p.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 10) : 0;
  const led = (time % 2.4) < 0.16 ? 1 : 0;
  const key = ["p25", cosmetics.suit, cosmetics.visor, p.gun || "pistol", pitchKey, walkKey, p.crouch ? 1 : 0, p.moving ? 1 : 0, p.backpedal ? 1 : 0, p.limp || p.hp < p.maxHp * 0.38 ? 1 : 0, p.hp < p.maxHp * 0.5 ? 1 : 0, Math.round((p.recoil || 0) * 2), Math.round((p.crumple || 0) * 6), Math.round((p.gunTuck || 0) * 8), Math.round((p.lean || 0) * 4), Math.round((p.land || 0) * 4), Math.round((p.stumble || 0) * 3), led].join(":");
  const built = cachedPose(key, () => drawSpecialist(p, cosmetics, time));
  const dx = Math.round(p.x) - (face > 0 ? built.ox : built.canvas.width - built.ox);
  const dy = Math.round(p.y) - built.oy;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(Math.round(p.x) - 10, Math.round(p.y) - 1, 22, 2);
  blit(ctx, built.canvas, dx, dy, face < 0);

  const pitch = built.pitch;
  const aim = face > 0 ? pitch : Math.PI - pitch;
  let handX = face > 0 ? dx + built.handX : dx + built.canvas.width - built.handX;
  let handY = dy + built.handY;
  let supportX = face > 0 ? dx + built.supportX : dx + built.canvas.width - built.supportX;
  let supportY = dy + built.supportY;
  if ((p.crumple || 0) < 0.7) {
    drawGunRotated(ctx, p.gun || "pistol", handX, handY, aim, p.recoil || 0);
    const pal = suitOf(cosmetics.suit);
    const glove = (x, y, lit) => {
      const gx = Math.round(x);
      const gy = Math.round(y);
      ctx.fillStyle = "#0b0d10";
      ctx.fillRect(gx - 3, gy - 3, 7, 6);
      ctx.fillStyle = lit ? pal.l : pal.m;
      ctx.fillRect(gx - 2, gy - 2, 5, 4);
      ctx.fillStyle = pal.h;
      ctx.fillRect(gx - 1, gy - 1, 2, 1);
      ctx.fillStyle = "#efe2b8";
      ctx.fillRect(gx, gy, 1, 1);
    };
    const wrap = (x, y, front) => {
      const gx = Math.round(x);
      const gy = Math.round(y);
      const sleeve = front ? pal.l : pal.m;
      ctx.fillStyle = "#0b0d10";
      ctx.fillRect(gx - 4, gy - 3, 8, 7);
      ctx.fillStyle = sleeve;
      ctx.fillRect(gx - 3, gy - 2, 6, 5);
      ctx.fillStyle = front ? pal.h : pal.l;
      ctx.fillRect(gx - 2, gy - 1, 3, 2);
      ctx.fillStyle = pal.h;
      ctx.fillRect(gx + 1, gy - 2, 2, 1);
      ctx.fillRect(gx + 2, gy, 2, 2);
      ctx.fillStyle = pal.d;
      ctx.fillRect(gx - 3, gy + 2, 5, 1);
      // cuff tying the sleeve onto the glove
      ctx.fillStyle = pal.k;
      ctx.fillRect(Math.round(gx - Math.cos(aim) * 5) - 2, Math.round(gy - Math.sin(aim) * 5) - 2, 5, 4);
      ctx.fillStyle = sleeve;
      ctx.fillRect(Math.round(gx - Math.cos(aim) * 5) - 1, Math.round(gy - Math.sin(aim) * 5) - 1, 3, 2);
    };
    wrap(handX - Math.sin(aim) * 1, handY + Math.cos(aim) * 1, false);
    wrap(supportX, supportY, true);
    if (p.lamp) {
      const len = gunLength(p.gun) * 0.62 * (1 - (p.gunTuck || 0) * 0.45);
      const lx = handX + Math.cos(aim) * len - Math.sin(aim) * 3;
      const ly = handY + Math.sin(aim) * len + Math.cos(aim) * 3;
      ctx.fillStyle = "#efe2b8";
      ctx.fillRect(Math.round(lx), Math.round(ly), 2, 2);
    }
  }
}

function drawHusk(ctx, m, time) {
  const face = m.face || 1;
  const frame = walkFrame(m.walk, 4);
  const breath = Math.floor(time * 2.4 + (m.id || 0)) & 1;
  const drip = Math.floor(time * 6 + (m.id || 0)) % 3;
  const twitch = (Math.floor(time * 8 + (m.id || 0) * 3) % 6) === 0 ? 1 : 0;
  const jawDrop = (Math.floor(time * 3.2 + (m.id || 0)) & 1);
  const cacheKey = ["h11", frame, breath, drip, twitch, jawDrop, Math.round((m.crumple || 0) * 5)].join(":");
  const cached = poseCache.get(cacheKey);
  if (cached) {
    const dx = Math.round(m.x) - (face > 0 ? cached.ox : cached.canvas.width - cached.ox);
    blit(ctx, cached.canvas, dx, Math.round(m.y) - cached.oy, face < 0);
    return;
  }
  const dead = (m.crumple || 0) > 0;
  const crumple = Math.min(1, m.crumple || 0);
  const buf = makeBuf(128, 104);
  const flesh = ["#0c0807", "#1c1410", "#32241c", "#4a3428"];
  const raw = ["#140608", "#2c0c10", "#4a1418", "#6a2224"];
  const rag = ["#080706", "#141210", "#242018", "#3a342c"];
  const bone = ["#2a241c", "#4e4438", "#7a6c58", "#b4a88c"];
  const frost = ["#1a2228", "#2c3840", "#4a5c66", "#6e828c"];
  const scorch = ["#080604", "#16100c", "#2a1c14", "#3e2a1c"];
  const ox = 50;
  const feet = 98;
  const hipY = feet - 28 + crumple * 14;
  const chestY = hipY - 18 - breath + crumple * 6;
  const headX = ox + 14 + twitch;
  const headY = chestY - 16 + crumple * 8;

  const step = [0, 1, 0, -1][frame];
  const drag = frame === 2 || frame === 3;
  const farFoot = { x: ox - 12 - step * 3, y: feet - (frame === 1 ? 2 : 0) };
  const nearFoot = { x: ox + 12 + step * 4, y: feet - (frame === 3 ? 3 : 0) };
  if (dead) { farFoot.x = ox - 16; nearFoot.x = ox + 18; farFoot.y = feet; nearFoot.y = feet; }
  const farKnee = solveIK(ox - 3, hipY, farFoot.x, farFoot.y - 3, 12, 13, 1);
  const nearKnee = solveIK(ox + 3, hipY, nearFoot.x, nearFoot.y - 3, 12, 12, -1);
  if (drag && !dead) { farKnee.x -= 3; farKnee.y += 2; }

  capsule(buf, ox - 3, hipY, farKnee.x, farKnee.y, 4.6, flesh);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 2, 3.8, drag ? raw : flesh);
  box(buf, Math.round(farFoot.x) - 5, Math.round(farFoot.y) - 3, 9, 3, scorch[1]);
  box(buf, Math.round(farFoot.x) - 4, Math.round(farFoot.y) - 2, 6, 2, flesh[2]);
  capsule(buf, ox + 3, hipY, nearKnee.x, nearKnee.y, 5.0, flesh);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 2, 4.1, flesh);
  box(buf, Math.round(nearFoot.x) - 4, Math.round(nearFoot.y) - 3, 10, 3, rag[1]);
  box(buf, Math.round(nearFoot.x) - 2, Math.round(nearFoot.y) - 2, 6, 2, rag[3]);
  box(buf, Math.round(nearKnee.x) - 2, Math.round(nearKnee.y) - 1, 4, 3, bone[2]);
  put(buf, Math.round(nearKnee.x), Math.round(nearKnee.y), raw[3]);
  box(buf, Math.round(farKnee.x) - 1, Math.round(farKnee.y), 3, 2, frost[2]);
  box(buf, ox - 8, Math.round(hipY) - 2, 7, 8, rag[1]);
  box(buf, ox - 7, Math.round(hipY) - 1, 5, 3, rag[3]);
  put(buf, ox - 6, Math.round(hipY) + 4, raw[2]);

  poly(buf, [
    [ox - 10, chestY + 2], [ox - 4, chestY - 2], [ox + 8, chestY - 1], [ox + 12, chestY + 6],
    [ox + 10, hipY + 2], [ox - 2, hipY + 4], [ox - 12, hipY], [ox - 13, chestY + 8],
  ], flesh);
  box(buf, ox - 8, Math.round(chestY) + 1, 8, 5, rag[2]);
  box(buf, ox - 7, Math.round(chestY) + 2, 5, 2, rag[3]);
  put(buf, ox - 2, Math.round(chestY) + 1, scorch[3]);
  box(buf, ox + 6, Math.round(chestY) + 4, 5, 7, raw[1]);
  box(buf, ox + 7, Math.round(chestY) + 6, 3, 4, raw[3]);
  for (let i = 0; i < 5; i++) {
    const y = Math.round(chestY) + 4 + i * 3;
    box(buf, ox - 2, y, 9, 1, bone[2]);
    put(buf, ox + 7, y, bone[3]);
    put(buf, ox - 3, y, bone[1]);
  }
  box(buf, ox + 2, Math.round(chestY) + 4, 2, 14, raw[2]);
  put(buf, ox + 3, Math.round(chestY) + 8, raw[3]);
  box(buf, ox - 11, Math.round(chestY) + 8, 3, 6, scorch[2]);
  put(buf, ox + 9, Math.round(hipY) - 2, frost[3]);
  put(buf, ox + 10, Math.round(hipY) - 1, frost[2]);

  const armSwing = [2, 0, -2, 1][frame];
  capsule(buf, ox - 8, chestY + 4, ox - 16, chestY + 12 + armSwing, 3.6, flesh);
  capsule(buf, ox - 16, chestY + 12 + armSwing, ox - 12, hipY + 16, 3.2, raw);
  box(buf, ox - 16, Math.round(hipY) + 14, 5, 3, bone[2]);
  box(buf, ox - 18, Math.round(hipY) + 16, 3, 2, bone[3]);
  put(buf, ox - 14, Math.round(chestY) + 14, raw[3]);
  capsule(buf, ox + 8, chestY + 3, ox + 18, chestY + 14 - armSwing, 3.5, flesh);
  capsule(buf, ox + 18, chestY + 14 - armSwing, ox + 24, feet - 16, 3.0, flesh);
  box(buf, ox + 23, feet - 17, 4, 3, bone[2]);
  box(buf, ox + 26, feet - 15, 3, 2, bone[3]);
  box(buf, ox + 16, Math.round(chestY) + 10, 4, 3, rag[2]);

  capsule(buf, ox + 3, chestY, headX, headY + 7, 3.2, flesh);
  const facePal = { k: "#070605", b: bone[2], B: bone[3], f: flesh[2], r: raw[2], R: raw[3], s: scorch[2], t: bone[3] };
  stamp(buf, headX - 6, headY - 7, jawDrop ? [
    "..bbbbbb....",
    ".bBBBBBBbb..",
    "bBkkBBkkBBb.",
    "bBk.BB.kBBb.",
    "bBBBBBBBBBb.",
    ".bBBffffBb..",
    "..bBrrrrb...",
    "...brRRrb...",
    "....bttb....",
    ".....rr.....",
  ] : [
    "..bbbbbb....",
    ".bBBBBBBbb..",
    "bBkkBBkkBBb.",
    "bBk.BB.kBBb.",
    "bBBBBBBBBBb.",
    ".bBBffffBb..",
    "..bBrrb.....",
    "...bttb.....",
    "....rr......",
  ], facePal);
  put(buf, headX - 4, headY - 6, raw[1]);
  put(buf, headX + 5, headY - 2, scorch[3]);
  dripAt(buf, headX + 2, headY + (jawDrop ? 8 : 6), drip, raw[3], raw[1]);
  dripAt(buf, ox + 3, chestY + 16, (drip + 1) % 3, raw[2], raw[0]);

  outlineThick(buf, "#040303");
  const canvas = bufCanvas(buf);
  poseCache.set(cacheKey, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

function drawSkitterer(ctx, m, time) {
  const face = m.face || 1;
  const frozen = !!m.frozen;
  const frame = frozen ? 0 : walkFrame(m.walk, 4);
  const mand = Math.floor(time * 7 + (m.id || 0)) & 1;
  const drip = Math.floor(time * 5 + (m.id || 0)) % 3;
  const skKey = ["s11", frame, mand, m.ceil ? 1 : 0, frozen ? 1 : 0, drip, Math.round((m.crumple || 0) * 4)].join(":");
  const skHit = poseCache.get(skKey);
  if (skHit) {
    const dx = Math.round(m.x) - (face > 0 ? skHit.ox : skHit.canvas.width - skHit.ox);
    if (m.ceil) {
      ctx.save();
      ctx.translate(0, Math.round(m.y) + 10);
      ctx.scale(1, -1);
      blit(ctx, skHit.canvas, dx, 0, face < 0);
      ctx.restore();
    } else blit(ctx, skHit.canvas, dx, Math.round(m.y) - skHit.oy, face < 0);
    return;
  }
  const dead = (m.crumple || 0) > 0;
  const crumple = Math.min(1, m.crumple || 0);
  const buf = makeBuf(156, 84);
  const shell = ["#050404", "#100e0c", "#1c1814", "#2c2620"];
  const hide = ["#0c0808", "#1c1210", "#322018", "#4a3024"];
  const bone = ["#241e18", "#463c32", "#6e6252", "#a09078"];
  const rust = ["#140e0a", "#2c1c14", "#4a3020", "#6a4430"];
  const raw = ["#120608", "#2a0c10", "#4a1418", "#6a2022"];
  const ox = 68;
  const feet = 78;
  const bodyY = (m.ceil ? 22 : 26) + crumple * 8;

  poly(buf, [
    [ox - 34, bodyY + 2], [ox - 26, bodyY - 8], [ox - 8, bodyY - 11], [ox + 10, bodyY - 8],
    [ox + 18, bodyY - 2], [ox + 16, bodyY + 8], [ox - 4, bodyY + 11], [ox - 28, bodyY + 8],
  ], shell);
  poly(buf, [
    [ox - 22, bodyY + 1], [ox - 8, bodyY - 4], [ox + 8, bodyY - 2], [ox + 6, bodyY + 6], [ox - 16, bodyY + 7],
  ], hide);
  box(buf, ox - 18, bodyY + 2, 16, 5, raw[1]);
  box(buf, ox - 14, bodyY + 3, 8, 3, raw[3]);
  for (let i = 0; i < 7; i++) {
    const x = ox - 28 + i * 6;
    box(buf, x, bodyY - 10, 4, 3, rust[2]);
    box(buf, x + 1, bodyY - 12, 2, 2, rust[3]);
    put(buf, x + 1, bodyY - 8, bone[2]);
  }
  for (let i = 0; i < 6; i++) {
    const x = ox - 24 + i * 6;
    box(buf, x, bodyY - 6, 3, 12, shell[0]);
    put(buf, x + 1, bodyY - 7, bone[3]);
    put(buf, x, bodyY + 5, bone[1]);
  }
  box(buf, ox - 30, bodyY - 2, 6, 4, rust[1]);
  put(buf, ox - 28, bodyY - 1, rust[3]);
  box(buf, ox + 4, bodyY - 6, 5, 3, hide[3]);

  const legs = [
    [-26, -1, 0], [-18, 1, 1], [-10, -1, 2], [-2, 1, 3],
    [6, -1, 0], [14, 1, 1],
  ];
  legs.forEach((leg, i) => {
    const broken = i === 1;
    const swing = frozen || dead ? 0 : [0, 1, 0, -1][(frame + leg[2]) & 3];
    const lift = frozen || dead ? 0 : ((frame + leg[2]) & 3) === 1 ? 4 : 0;
    const hipX = ox + leg[0];
    const hipY = bodyY + 5;
    const footX = hipX + leg[1] * (broken ? 6 : 12 + swing * 3) + (broken ? -4 : 0);
    const footY = broken ? feet - 6 : feet - lift;
    const knee = solveIK(hipX, hipY, footX, footY, broken ? 8 : 11, broken ? 7 : 12, leg[1]);
    capsule(buf, hipX, hipY, knee.x, knee.y, broken ? 2.6 : 3.8, shell);
    box(buf, Math.round(knee.x) - 3, Math.round(knee.y) - 2, 6, 5, bone[1]);
    box(buf, Math.round(knee.x) - 2, Math.round(knee.y) - 1, 3, 2, bone[3]);
    capsule(buf, knee.x, knee.y, footX, footY, broken ? 2.2 : 3.0, bone);
    if (broken) {
      box(buf, Math.round(footX) - 2, Math.round(footY) - 1, 5, 2, raw[2]);
      put(buf, Math.round(footX) + 2, Math.round(footY), bone[3]);
    } else {
      box(buf, Math.round(footX) - 2, Math.round(footY) - 1, 6, 2, bone[2]);
      put(buf, Math.round(footX) + 3, Math.round(footY), bone[3]);
    }
  });

  const hx = ox + 22;
  const hy = bodyY - 1;
  poly(buf, [
    [hx - 6, hy - 6], [hx + 4, hy - 8], [hx + 10, hy - 3], [hx + 8, hy + 5], [hx - 4, hy + 6], [hx - 8, hy],
  ], shell);
  box(buf, hx - 2, hy - 4, 4, 3, "#050404");
  box(buf, hx + 3, hy - 3, 3, 3, "#050404");
  put(buf, hx - 1, hy - 3, raw[2]);
  const jaw = mand ? 3 : 1;
  stamp(buf, hx + 6, hy - 2 - jaw, [
    "bb......",
    "bBtt....",
    ".bBBtt..",
    "..kkkk..",
    ".bBBtt..",
    "bBtt....",
    "bb......",
  ], { b: bone[1], B: bone[2], t: bone[3], k: raw[2] });
  stamp(buf, hx + 6, hy + 3 + jaw, [
    "bb......",
    "bBtt....",
    ".bBB....",
    "..kk....",
  ], { b: bone[1], B: bone[2], t: bone[3], k: raw[1] });
  dripAt(buf, hx + 8, hy + 8, drip, raw[3], raw[1]);

  outlineThick(buf, "#030202");
  const canvas = bufCanvas(buf);
  poseCache.set(skKey, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  if (m.ceil) {
    ctx.save();
    ctx.translate(0, Math.round(m.y) + 10);
    ctx.scale(1, -1);
    blit(ctx, canvas, dx, 0, face < 0);
    ctx.restore();
  } else blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

function drawBrute(ctx, m, time) {
  const face = m.face || 1;
  const frame = walkFrame(m.walk, 4);
  const breath = Math.floor(time * 1.6 + (m.id || 0)) & 1;
  const drip = Math.floor(time * 4.5 + (m.id || 0)) % 3;
  const twitch = Math.floor(time * 6 + (m.id || 0)) & 1;
  const brKey = ["b11", frame, breath, drip, twitch, Math.round((m.crumple || 0) * 4), (m.hp || 1) < (m.maxHp || 1) * 0.5 ? 1 : 0].join(":");
  const brHit = poseCache.get(brKey);
  if (brHit) {
    const dx = Math.round(m.x) - (face > 0 ? brHit.ox : brHit.canvas.width - brHit.ox);
    blit(ctx, brHit.canvas, dx, Math.round(m.y) - brHit.oy, face < 0);
    return;
  }
  const dead = (m.crumple || 0) > 0;
  const crumple = Math.min(1, m.crumple || 0);
  const buf = makeBuf(168, 150);
  const flesh = ["#120c0a", "#241814", "#3a2820", "#52382c"];
  const raw = ["#16080a", "#321014", "#52181c", "#742428"];
  const bruise = ["#140e10", "#26181c", "#3c282c", "#54383c"];
  const rust = ["#1a100c", "#342018", "#543424", "#74503a"];
  const plate = ["#101214", "#242a30", "#3c464e", "#5a6870"];
  const bone = ["#3a342c", "#5c5348", "#8a7c6a", "#c0b49c"];
  const ox = 62;
  const feet = 142;
  const step = [0, 1, 0, -1][frame];
  const hipY = feet - 42 + crumple * 18;
  const chestY = hipY - 32 - breath * 2 + crumple * 10;

  const farFoot = { x: ox - 16 - step * 4, y: feet - (frame === 1 ? 2 : 0) };
  const nearFoot = { x: ox + 20 + step * 6, y: feet - (frame === 3 ? 3 : 0) };
  if (dead) { farFoot.x = ox - 24; nearFoot.x = ox + 26; farFoot.y = feet; nearFoot.y = feet; }
  const farKnee = solveIK(ox - 4, hipY, farFoot.x, farFoot.y - 4, 17, 18, -1);
  const nearKnee = solveIK(ox + 8, hipY, nearFoot.x, nearFoot.y - 4, 18, 18, 1);
  capsule(buf, ox - 4, hipY, farKnee.x, farKnee.y, 7.0, flesh);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 3, 5.8, bruise);
  box(buf, Math.round(farFoot.x) - 8, Math.round(farFoot.y) - 4, 14, 4, flesh[1]);
  box(buf, Math.round(farFoot.x) - 6, Math.round(farFoot.y) - 3, 8, 2, flesh[3]);
  capsule(buf, ox + 8, hipY, nearKnee.x, nearKnee.y, 7.4, flesh);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 3, 6.0, rust);
  box(buf, Math.round(nearFoot.x) - 7, Math.round(nearFoot.y) - 4, 16, 4, rust[1]);
  box(buf, Math.round(nearFoot.x) - 4, Math.round(nearFoot.y) - 3, 8, 2, rust[3]);
  box(buf, Math.round(nearKnee.x) - 3, Math.round(nearKnee.y) - 2, 6, 4, bone[1]);
  put(buf, Math.round(nearKnee.x), Math.round(nearKnee.y), raw[3]);

  poly(buf, [
    [ox - 28, chestY + 8], [ox - 22, chestY - 10], [ox - 8, chestY - 18], [ox + 10, chestY - 16],
    [ox + 24, chestY - 6], [ox + 28, chestY + 10], [ox + 18, hipY + 6], [ox - 8, hipY + 8], [ox - 26, hipY],
  ], flesh);
  poly(buf, [
    [ox - 18, chestY - 2], [ox - 6, chestY - 12], [ox + 8, chestY - 8], [ox + 4, chestY + 8], [ox - 14, chestY + 10],
  ], bruise);
  box(buf, ox - 20, Math.round(chestY) - 8, 16, 10, plate[1]);
  box(buf, ox - 18, Math.round(chestY) - 6, 10, 3, plate[3]);
  box(buf, ox - 16, Math.round(chestY) - 2, 3, 6, plate[0]);
  put(buf, ox - 8, Math.round(chestY) - 7, rust[3]);
  box(buf, ox + 12, Math.round(chestY) - 4, 10, 8, rust[2]);
  box(buf, ox + 14, Math.round(chestY) - 2, 6, 3, rust[3]);
  box(buf, ox - 6, Math.round(chestY) + 2, 16, 18, raw[1]);
  for (let i = 0; i < 6; i++) {
    const y = Math.round(chestY) + 4 + i * 3;
    box(buf, ox - 4, y, 12, 1, bone[2]);
    put(buf, ox + 8, y, bone[3]);
    put(buf, ox - 5, y, bone[1]);
  }
  box(buf, ox + 1, Math.round(chestY) + 4, 2, 16, raw[3]);
  box(buf, ox + 16, Math.round(chestY) + 8, 4, 10, raw[2]);
  put(buf, ox - 22, Math.round(chestY) + 4, bone[3]);
  put(buf, ox + 22, Math.round(chestY) + 2, bone[2]);
  box(buf, ox - 10, Math.round(hipY) - 2, 8, 5, raw[2]);

  for (let i = 0; i < 4; i++) {
    const sway = twitch && i === 2 ? 2 : 0;
    box(buf, ox - 14 + i * 3, Math.round(chestY) + 8, 2, 12 + sway, rust[1]);
    put(buf, ox - 14 + i * 3, Math.round(chestY) + 20 + sway, rust[3]);
  }

  const smash = frame === 1 || frame === 2 ? 3 : 0;
  const smashX = ox + 32 + smash;
  const smashY = hipY + 20 - smash + crumple * 8;
  capsule(buf, ox + 14, chestY + 8, smashX, smashY - 12, 7.6, flesh);
  capsule(buf, smashX, smashY - 12, smashX + 8, smashY, 6.4, bruise);
  box(buf, smashX + 4, smashY - 2, 12, 6, rust[2]);
  box(buf, smashX + 8, smashY, 8, 3, rust[3]);
  box(buf, smashX + 14, smashY + 1, 4, 2, bone[3]);
  box(buf, smashX + 12, smashY + 4, 5, 2, bone[2]);
  box(buf, smashX + 8, smashY + 5, 4, 2, bone[2]);
  put(buf, smashX + 6, smashY - 4, plate[3]);

  const armTw = twitch ? 2 : 0;
  capsule(buf, ox - 18, chestY + 6, ox - 30, chestY + 18 + armTw, 3.8, flesh);
  capsule(buf, ox - 30, chestY + 18 + armTw, ox - 34, hipY + 6, 3.2, bruise);
  box(buf, ox - 38, Math.round(hipY) + 4, 5, 3, bone[2]);
  put(buf, ox - 36, Math.round(hipY) + 8, raw[3]);

  const hx = ox + 1;
  const hy = Math.round(chestY) + 2 + crumple * 4;
  stamp(buf, hx - 8, hy - 8, breath ? [
    "..bbbbbb....",
    ".bBBBBBBb...",
    "bBkkBBkkBb..",
    "bBkkBB.kBb..",
    "bBBBBBBBBb..",
    ".bBrrrrBb...",
    "..brRRRrb...",
    "...btttb....",
    "....rrr.....",
  ] : [
    "..bbbbbb....",
    ".bBBBBBBb...",
    "bBkkBBkkBb..",
    "bBkkBB.kBb..",
    "bBBBBBBBBb..",
    ".bBrrrrBb...",
    "..brRRrb....",
    "...bbbb.....",
  ], { k: "#080605", b: bruise[2], B: bruise[3], r: raw[2], R: raw[3], t: bone[3] });
  dripAt(buf, ox + 2, chestY + 22, drip, raw[3], raw[1]);
  dripAt(buf, smashX + 6, smashY + 6, (drip + 1) % 3, raw[2], raw[0]);

  outlineThick(buf, "#050403");
  const canvas = bufCanvas(buf);
  poseCache.set(brKey, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

function drawFused(ctx, m, time) {
  const face = m.face || 1;
  const awake = !!m.awake || m.state === "chase" || (m.crumple || 0) > 0;
  const frame = walkFrame(m.walk, 4);
  const breath = Math.floor(time * 2.1 + (m.id || 0)) & 1;
  const drip = Math.floor(time * 5 + (m.id || 0)) % 3;
  const cable = Math.floor(time * 3 + (m.id || 0)) & 1;
  const key = ["f6", awake ? 1 : 0, frame, breath, drip, cable, Math.round((m.crumple || 0) * 4)].join(":");
  const hit = poseCache.get(key);
  if (hit) {
    const dx = Math.round(m.x) - (face > 0 ? hit.ox : hit.canvas.width - hit.ox);
    blit(ctx, hit.canvas, dx, Math.round(m.y) - hit.oy, face < 0);
    return;
  }
  const buf = makeBuf(140, 108);
  const suit = ["#0a0908", "#181612", "#2a2620", "#403830"];
  const metal = ["#080a0c", "#161c22", "#2a343c", "#46545e"];
  const flesh = ["#120a08", "#261410", "#42241c", "#5c3428"];
  const pipe = ["#120c08", "#2a1c12", "#463020", "#644830"];
  const bone = ["#2a241c", "#4a4034", "#746858", "#a89880"];
  const raw = ["#140608", "#2e0c10", "#4c1418", "#6c2024"];
  const ox = 58;
  const feet = 100;
  const crumple = Math.min(1, m.crumple || 0);

  box(buf, ox - 30, feet - 58, 8, 52, metal[0]);
  box(buf, ox - 28, feet - 56, 3, 48, metal[2]);
  box(buf, ox - 29, feet - 40, 6, 2, metal[3]);
  box(buf, ox - 24, feet - 48, 28, 5, pipe[1]);
  box(buf, ox - 22, feet - 47, 24, 2, pipe[3]);
  box(buf, ox - 8, feet - 44, 5, 22, pipe[2]);
  box(buf, ox + 4, feet - 38, 14, 4, pipe[2]);
  box(buf, ox + 14, feet - 50, 4, 18, metal[1]);
  put(buf, ox - 26, feet - 30, metal[3]);

  if (!awake) {
    poly(buf, [
      [ox - 18, feet - 28], [ox - 8, feet - 36], [ox + 10, feet - 34], [ox + 16, feet - 22],
      [ox + 12, feet - 8], [ox - 10, feet - 6], [ox - 20, feet - 16],
    ], suit);
    box(buf, ox - 12, feet - 26, 16, 10, suit[2]);
    box(buf, ox - 6, feet - 22, 8, 6, flesh[2]);
    box(buf, ox - 4, feet - 20, 4, 3, raw[2]);
    box(buf, ox + 6, feet - 32, 12, 10, suit[1]);
    box(buf, ox + 8, feet - 34, 10, 4, "#060708");
    box(buf, ox + 10, feet - 33, 6, 2, "#6a5430");
    put(buf, ox + 14, feet - 32, raw[3]);
    box(buf, ox - 16, feet - 12, 8, 6, suit[1]);
    box(buf, ox + 8, feet - 10, 10, 6, flesh[1]);
    box(buf, ox - 2, feet - 18, 3, 8, raw[2]);
    const sag = cable ? 1 : 0;
    box(buf, ox - 6, feet - 44, 2, 16 + sag, "#1a1410");
    box(buf, ox + 2, feet - 42, 2, 14, "#241810");
    put(buf, ox - 5, feet - 28 + sag, raw[3]);
    dripAt(buf, ox + 2, feet - 16, drip, raw[3], raw[1]);
  } else {
    const hipY = feet - 30 + crumple * 12;
    const chestY = hipY - 18 - breath;
    const step = [0, 1, 0, -1][frame];
    const far = { x: ox - 12 - step * 3, y: feet - (frame === 1 ? 2 : 0) };
    const near = { x: ox + 12 + step * 4, y: feet - (frame === 3 ? 2 : 0) };
    const fk = solveIK(ox - 2, hipY, far.x, far.y - 4, 13, 12, -1);
    const nk = solveIK(ox + 4, hipY, near.x, near.y - 4, 13, 12, -1);
    capsule(buf, ox - 2, hipY, fk.x, fk.y, 4.8, suit);
    capsule(buf, fk.x, fk.y, far.x, far.y - 2, 4.0, flesh);
    capsule(buf, ox + 4, hipY, nk.x, nk.y, 5.0, suit);
    capsule(buf, nk.x, nk.y, near.x, near.y - 2, 4.2, flesh);
    box(buf, Math.round(far.x) - 5, feet - 4, 10, 4, metal[1]);
    box(buf, Math.round(near.x) - 4, feet - 4, 11, 4, metal[2]);
    box(buf, Math.round(near.x) + 2, feet - 3, 4, 2, metal[3]);
    put(buf, Math.round(fk.x), Math.round(fk.y), bone[2]);

    poly(buf, [
      [ox - 14, chestY + 2], [ox - 6, chestY - 2], [ox + 10, chestY], [ox + 14, chestY + 8],
      [ox + 10, hipY + 4], [ox - 8, hipY + 6], [ox - 16, hipY],
    ], suit);
    box(buf, ox - 10, Math.round(chestY) + 2, 14, 10, metal[1]);
    box(buf, ox - 8, Math.round(chestY) + 3, 8, 3, metal[3]);
    box(buf, ox + 2, Math.round(chestY) + 6, 6, 8, flesh[2]);
    box(buf, ox + 3, Math.round(chestY) + 8, 4, 4, raw[2]);
    box(buf, ox - 4, Math.round(hipY) - 2, 10, 6, flesh[1]);
    box(buf, ox - 2, Math.round(hipY), 5, 3, raw[3]);
    box(buf, ox - 18, Math.round(chestY) + 4, 5, 14, pipe[2]);
    box(buf, ox - 17, Math.round(chestY) + 6, 2, 10, pipe[3]);
    const sag = cable ? 2 : 0;
    box(buf, ox - 4, Math.round(chestY) - 2, 2, 16 + sag, "#1c1410");
    box(buf, ox + 6, Math.round(chestY), 2, 12, "#2a1c14");
    put(buf, ox - 3, Math.round(chestY) + 12 + sag, raw[3]);

    capsule(buf, ox - 10, chestY + 8, ox - 22, chestY + 20, 3.8, flesh);
    box(buf, ox - 28, Math.round(chestY) + 18, 8, 5, bone[1]);
    box(buf, ox - 30, Math.round(chestY) + 20, 4, 3, bone[3]);
    box(buf, ox - 24, Math.round(chestY) + 16, 4, 3, pipe[2]);
    capsule(buf, ox + 8, chestY + 6, ox + 22, chestY + 14 + step, 4.0, flesh);
    box(buf, ox + 20, Math.round(chestY) + 10, 8, 5, metal[2]);
    box(buf, ox + 26, Math.round(chestY) + 8, 4, 4, bone[2]);

    const hx = ox + 8;
    const hy = Math.round(chestY) - 16;
    box(buf, hx - 2, hy, 16, 14, suit[2]);
    box(buf, hx, hy - 2, 14, 5, "#07080a");
    box(buf, hx + 2, hy - 1, 8, 2, "#5a4828");
    box(buf, hx + 8, hy, 3, 3, "#0a0808");
    put(buf, hx + 9, hy + 1, raw[3]);
    put(buf, hx + 4, hy + 1, "#c4b48a");
    box(buf, hx + 1, hy + 6, 12, 6, flesh[2]);
    box(buf, hx + 8, hy + 8, 5, 3, raw[2]);
    put(buf, hx + 10, hy + 9, bone[3]);
    dripAt(buf, hx + 6, hy + 12, drip, raw[3], raw[1]);
    dripAt(buf, ox + 4, chestY + 14, (drip + 2) % 3, raw[2], raw[0]);
    box(buf, ox - 22, Math.round(chestY) - 6, 6, 28, pipe[1]);
    box(buf, ox - 21, Math.round(chestY) - 4, 2, 24, pipe[3]);
    box(buf, ox - 24, Math.round(chestY) + 4, 10, 4, metal[2]);
    box(buf, ox - 8, Math.round(chestY) + 2, 18, 3, pipe[2]);
    box(buf, ox - 6, Math.round(chestY) + 3, 14, 1, pipe[3]);
    box(buf, ox + 8, Math.round(chestY) + 2, 3, 16, metal[1]);
    const sag2 = cable ? 2 : 0;
    box(buf, ox - 2, Math.round(chestY) - 8, 2, 22 + sag2, "#1a120e");
    box(buf, ox + 4, Math.round(chestY) - 4, 2, 18, "#2a1c14");
    box(buf, ox - 12, Math.round(chestY) + 10, 8, 2, "#241810");
    put(buf, ox - 1, Math.round(chestY) + 12 + sag2, raw[3]);
    box(buf, ox + 2, Math.round(chestY) + 8, 5, 4, raw[2]);
    put(buf, hx + 3, hy, "#cfc8b8");
    put(buf, hx + 10, hy + 1, raw[3]);
  }
  outlineThick(buf, "#040303");
  const canvas = bufCanvas(buf);
  poseCache.set(key, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

function drawHound(ctx, m, time) {
  const face = m.face || 1;
  const frame = walkFrame(m.walk, 4);
  const jaw = Math.floor(time * 5 + (m.id || 0)) & 1;
  const drip = Math.floor(time * 6 + (m.id || 0)) % 3;
  const hitch = (Math.floor(time * 7 + (m.id || 0)) % 5) === 0 ? 1 : 0;
  const key = ["d6", frame, jaw, drip, hitch, Math.round((m.crumple || 0) * 4)].join(":");
  const hit = poseCache.get(key);
  if (hit) {
    const dx = Math.round(m.x) - (face > 0 ? hit.ox : hit.canvas.width - hit.ox);
    blit(ctx, hit.canvas, dx, Math.round(m.y) - hit.oy, face < 0);
    return;
  }
  const buf = makeBuf(164, 88);
  const meat = ["#0c0404", "#220808", "#3c1210", "#582018"];
  const sinew = ["#080303", "#180606", "#2c0e0c", "#441614"];
  const bone = ["#2a241c", "#4e4438", "#7a6c58", "#b8aa90"];
  const raw = ["#140406", "#32080c", "#541018", "#741c22"];
  const ox = 64;
  const feet = 82;
  const crumple = Math.min(1, m.crumple || 0);
  const bodyY = 34 + crumple * 8;
  const step = [0, 1, 0, -1][frame];

  poly(buf, [
    [ox - 28, bodyY + 2], [ox - 20, bodyY - 8], [ox - 4, bodyY - 10], [ox + 14, bodyY - 6],
    [ox + 20, bodyY + 2], [ox + 12, bodyY + 10], [ox - 16, bodyY + 11], [ox - 30, bodyY + 6],
  ], meat);
  poly(buf, [
    [ox - 16, bodyY], [ox - 4, bodyY - 4], [ox + 10, bodyY - 2], [ox + 6, bodyY + 6], [ox - 12, bodyY + 7],
  ], sinew);
  box(buf, ox - 10, bodyY + 1, 12, 5, raw[1]);
  box(buf, ox - 6, bodyY + 2, 6, 3, raw[3]);
  for (let i = 0; i < 8; i++) {
    const x = ox - 24 + i * 5;
    const y = bodyY - 12 - (i === 3 ? 1 : 0);
    box(buf, x, y, 4, 5, bone[1]);
    box(buf, x + 1, y - 2, 2, 2, bone[3]);
    put(buf, x + 1, y + 4, bone[2]);
  }
  box(buf, ox - 26, bodyY - 2, 4, 6, meat[3]);
  put(buf, ox + 8, bodyY - 4, bone[2]);

  const legs = [[-18, 0], [-7, 1], [7, 2], [17, 3]];
  for (const [lx, ph] of legs) {
    const limp = hitch && lx === 17;
    const swing = [0, 1, 0, -1][(frame + ph) & 3];
    const lift = limp ? 0 : ((frame + ph) & 3) === 1 ? 3 : 0;
    const fx = ox + lx + swing * 5;
    const fy = feet - lift;
    const knee = solveIK(ox + lx, bodyY + 7, fx, fy - 2, 11, 13, lx < 0 ? 1 : -1);
    capsule(buf, ox + lx, bodyY + 6, knee.x, knee.y, 5.6, meat);
    capsule(buf, knee.x, knee.y, fx, fy - 2, 3.6, sinew);
    box(buf, Math.round(knee.x) - 3, Math.round(knee.y) - 2, 7, 5, meat[3]);
    put(buf, Math.round(knee.x), Math.round(knee.y), bone[2]);
    box(buf, Math.round(fx) - 5, Math.round(fy) - 3, 10, 3, bone[1]);
    box(buf, Math.round(fx) + 2, Math.round(fy) - 2, 4, 2, bone[3]);
    put(buf, Math.round(fx) - 4, Math.round(fy) - 1, raw[2]);
    if (limp) put(buf, Math.round(knee.x), Math.round(knee.y), raw[3]);
  }

  const hx = ox + 26;
  const hy = bodyY - 4;
  capsule(buf, ox + 14, bodyY - 2, hx - 2, hy + 2, 4.2, meat);
  stamp(buf, hx - 8, hy - 8, jaw ? [
    "....bbbbbbbbbbbb......",
    "..bbBBBBBBBBBBBBbb....",
    ".bBBkkBBBBBBBBBBBb....",
    "bBBk..BBBBBBBBBBbb....",
    "bBBBBBBBBBBBBBBBBtt...",
    ".bBBrrrrrrrrBBBBtt....",
    "..bb..........bbbb....",
    "....bBBBBBBBBBBtt.....",
    ".....bBttttttBBb......",
    "......brrrrrrb........",
  ] : [
    "....bbbbbbbbbbbb......",
    "..bbBBBBBBBBBBBBbb....",
    ".bBBkkBBBBBBBBBBBb....",
    "bBBk..BBBBBBBBBBbb....",
    "bBBBBBBBBBBBBBBBBtt...",
    ".bBBBBBBBBBBBBBBtt....",
    "..bBrrrrrrrrBBBb......",
    "...bBttttttBBb........",
    "....brrrrrrb..........",
  ], { b: bone[1], B: bone[2], k: "#070504", t: bone[3], r: raw[2] });
  box(buf, hx - 4, hy - 4, 4, 3, "#050303");
  put(buf, hx - 3, hy - 3, raw[1]);
  dripAt(buf, hx + 10, hy + (jaw ? 8 : 5), drip, raw[3], raw[1]);
  dripAt(buf, ox - 2, bodyY + 8, (drip + 1) % 3, raw[2], raw[0]);

  outlineThick(buf, "#040202");
  const canvas = bufCanvas(buf);
  poseCache.set(key, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

function drawLeech(ctx, m, time) {
  const face = m.face || 1;
  const pulse = Math.floor(time * 4 + (m.id || 0)) % 3;
  const drip = Math.floor(time * 5 + (m.id || 0)) % 3;
  const writhe = Math.floor(time * 6 + (m.id || 0)) & 1;
  const key = ["l8", m.latched ? 1 : 0, m.ceil ? 1 : 0, pulse, drip, writhe, Math.round((m.crumple || 0) * 3)].join(":");
  const hit = poseCache.get(key);
  if (hit) {
    const dx = Math.round(m.x) - (face > 0 ? hit.ox : hit.canvas.width - hit.ox);
    blit(ctx, hit.canvas, dx, Math.round(m.y) - hit.oy, face < 0);
    return;
  }
  const buf = makeBuf(112, 88);
  const wet = ["#0a0806", "#1a1612", "#2e2820", "#4a4236"];
  const gut = ["#100806", "#241410", "#3c2418", "#5a3424"];
  const raw = ["#140608", "#301014", "#52181c", "#742428"];
  const bone = ["#2c261e", "#52483c", "#7a6c5a", "#b0a48c"];
  const ox = 54;
  const feet = 80;
  const swell = pulse === 1 ? 1 : 0;
  const cy = 40;

  ellipse(buf, ox - 2, cy + 2, 16 + swell, 13 + swell, wet);
  ellipse(buf, ox + 8, cy - 2, 12, 10 + swell, gut);
  ellipse(buf, ox - 12, cy + 4, 11, 9, wet);
  ellipse(buf, ox + 2, cy + 8, 13, 8, gut);
  ellipse(buf, ox - 4, cy - 6, 9, 7, wet);
  ellipse(buf, ox + 12, cy + 6, 8, 7, gut);
  box(buf, ox - 6, cy - 2, 10, 7, raw[1]);
  box(buf, ox - 3, cy, 5, 4, raw[3]);
  box(buf, ox + 4, cy + 4, 6, 3, wet[3]);
  put(buf, ox - 8, cy + 6, wet[3]);
  put(buf, ox + 10, cy - 4, gut[3]);

  stamp(buf, ox - 8, cy - 10, [
    "..bbbb..",
    ".bBBBBb.",
    "bBkkBBkb",
    "bBBBBBBb",
    ".bBrrBb.",
    "..bbbb..",
  ], { b: bone[1], B: bone[2], k: "#080605", r: raw[2] });
  stamp(buf, ox + 6, cy + 6, [
    ".bb...",
    "bBBb..",
    "bBBBb.",
    ".bBbb.",
    "..b.b.",
  ], { b: bone[1], B: bone[2] });

  const worms = [
    [-18, -6, -1, 0], [-12, -12, -1, -1], [4, -14, 1, -1], [14, -8, 1, 0],
    [-16, 8, -1, 1], [-6, 12, 0, 1], [8, 12, 1, 1], [16, 6, 1, 0],
  ];
  worms.forEach((w, i) => {
    const wob = writhe && (i & 1) ? 1 : 0;
    let x = ox + w[0];
    let y = cy + w[1] + wob;
    for (let s = 0; s < 4; s++) {
      x += w[2] * 2 + ((s + i) & 1 ? 1 : -1);
      y += w[3] + wob;
      box(buf, x, y, 5, 4, s % 2 ? wet[2] : gut[2]);
      box(buf, x + 1, y, 3, 1, wet[3]);
      box(buf, x, y + 3, 5, 1, gut[0]);
    }
    box(buf, x, y + 1, 3, 2, raw[2]);
  });
  ellipse(buf, ox - 10, cy + 10, 8, 6, wet);
  ellipse(buf, ox + 12, cy + 8, 7, 5, gut);
  ellipse(buf, ox + 2, cy - 8, 8, 5, wet);
  dripAt(buf, ox - 2, cy + 16, drip, raw[3], raw[1]);
  dripAt(buf, ox + 8, cy + 14, (drip + 1) % 3, wet[3], wet[0]);

  outlineThick(buf, "#040302");
  const canvas = bufCanvas(buf);
  const oy = m.ceil ? feet : feet - 8;
  poseCache.set(key, { canvas, ox, oy });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - oy, face < 0);
}

function drawSplitjaw(ctx, m, time) {
  const face = m.face || 1;
  const shriek = (m.shriek || 0) > 0 || (Math.floor(time * 3.4 + (m.id || 0)) % 4) === 0;
  const frame = walkFrame(m.walk, 4);
  const breath = Math.floor(time * 2.6 + (m.id || 0)) & 1;
  const drip = Math.floor(time * 5.5 + (m.id || 0)) % 3;
  const key = ["j7", shriek ? 1 : 0, frame, breath, drip, Math.round((m.crumple || 0) * 4)].join(":");
  const hit = poseCache.get(key);
  if (hit) {
    const dx = Math.round(m.x) - (face > 0 ? hit.ox : hit.canvas.width - hit.ox);
    blit(ctx, hit.canvas, dx, Math.round(m.y) - hit.oy, face < 0);
    return;
  }
  const buf = makeBuf(128, 116);
  const hide = ["#080706", "#161310", "#28221c", "#3c342c"];
  const flesh = ["#120c0a", "#241814", "#3a2820", "#52382c"];
  const raw = ["#140608", "#2e0c10", "#4c1418", "#6c2024"];
  const bone = ["#2c261e", "#52483c", "#7e705c", "#b8aa90"];
  const rag = ["#0a0908", "#181612", "#2a2620", "#3e3830"];
  const ox = 54;
  const feet = 108;
  const crumple = Math.min(1, m.crumple || 0);
  const hipY = feet - 28 + crumple * 12;
  const chestY = hipY - 22 - breath;
  const step = [0, 1, 0, -1][frame];

  const farFoot = { x: ox - 10 - step * 3, y: feet - (frame === 1 ? 2 : 0) };
  const nearFoot = { x: ox + 12 + step * 3, y: feet - (frame === 3 ? 2 : 0) };
  const fk = solveIK(ox - 3, hipY, farFoot.x, farFoot.y - 3, 12, 12, 1);
  const nk = solveIK(ox + 4, hipY, nearFoot.x, nearFoot.y - 3, 12, 12, -1);
  capsule(buf, ox - 3, hipY, fk.x, fk.y, 4.6, hide);
  capsule(buf, fk.x, fk.y, farFoot.x, farFoot.y - 2, 3.8, hide);
  capsule(buf, ox + 4, hipY, nk.x, nk.y, 4.8, hide);
  capsule(buf, nk.x, nk.y, nearFoot.x, nearFoot.y - 2, 4.0, hide);
  box(buf, Math.round(farFoot.x) - 5, feet - 4, 10, 4, hide[1]);
  box(buf, Math.round(nearFoot.x) - 4, feet - 4, 11, 4, hide[2]);
  box(buf, Math.round(nk.x) - 2, Math.round(nk.y), 4, 3, bone[1]);

  poly(buf, [
    [ox - 12, chestY + 2], [ox - 4, chestY - 2], [ox + 10, chestY], [ox + 14, chestY + 8],
    [ox + 10, hipY + 4], [ox - 6, hipY + 6], [ox - 14, hipY],
  ], hide);
  box(buf, ox - 8, Math.round(chestY) + 2, 10, 6, rag[2]);
  box(buf, ox - 6, Math.round(chestY) + 3, 6, 2, rag[3]);
  box(buf, ox + 2, Math.round(chestY) + 6, 8, 12, raw[1]);
  for (let i = 0; i < 4; i++) {
    const y = Math.round(chestY) + 8 + i * 3;
    box(buf, ox + 1, y, 8, 1, bone[2]);
    put(buf, ox + 9, y, bone[3]);
  }
  box(buf, ox + 4, Math.round(chestY) + 8, 2, 12, raw[3]);
  box(buf, ox - 10, Math.round(hipY) - 1, 6, 5, flesh[2]);

  const arm = step;
  capsule(buf, ox - 10, chestY + 6, ox - 20, chestY + 16 + arm, 3.6, flesh);
  capsule(buf, ox - 20, chestY + 16 + arm, ox - 24, hipY + 10, 3.1, hide);
  box(buf, ox - 28, Math.round(hipY) + 8, 5, 3, bone[2]);
  capsule(buf, ox + 10, chestY + 6, ox + 20, chestY + 14 - arm, 3.7, flesh);
  capsule(buf, ox + 20, chestY + 14 - arm, ox + 24, hipY + 6, 3.2, hide);
  box(buf, ox + 23, Math.round(hipY) + 4, 5, 3, bone[2]);
  put(buf, ox + 16, Math.round(chestY) + 12, raw[3]);

  const hx = ox + 4;
  const hy = Math.round(chestY) - 12;
  const gap = shriek ? 7 : 5;
  capsule(buf, ox + 2, chestY + 2, hx + 2, hy + 10, 3.4, flesh);
  stamp(buf, hx - 14, hy, [
    "..bbbbbb......",
    ".bBBBBBBb.....",
    "bBBkkBBBb.....",
    "bBBk.BBBb.....",
    "bBBBBBBBb.....",
    "bBBffffBb.....",
    ".bBrrrrBb.....",
    ".bBBBBBBb.....",
    "..bBBBBb......",
    "...bbbb.......",
  ], { b: flesh[1], B: flesh[2], k: "#070605", f: flesh[3], r: raw[2] });
  stamp(buf, hx - 4 + gap, hy - 1, [
    "......bbbbbb..",
    ".....bBBBBBBb.",
    ".....bBBkkBBb.",
    ".....bBB.kBBb.",
    ".....bBBBBBBb.",
    ".....bBffffBb.",
    ".....bBrrrrBb.",
    ".....bBBBBBBb.",
    "......bBBBBb..",
    ".......bbbb...",
  ], { b: flesh[1], B: flesh[3], k: "#050404", f: flesh[2], r: raw[3] });
  const mouthX = hx - 3;
  box(buf, mouthX, hy + 1, gap, 16, "#040202");
  for (let i = 0; i < 6; i++) {
    box(buf, mouthX, hy + 2 + i * 2, 2, 1, bone[3]);
    box(buf, mouthX + gap - 2, hy + 3 + i * 2, 2, 1, bone[2]);
  }
  box(buf, mouthX + 2, hy + 6, Math.max(1, gap - 4), 6, raw[2]);
  put(buf, mouthX + 2, hy + 8, raw[3]);
  dripAt(buf, mouthX + 2, hy + 17, drip, raw[3], raw[1]);
  dripAt(buf, ox + 5, chestY + 18, (drip + 1) % 3, raw[2], raw[0]);

  outlineThick(buf, "#040303");
  const canvas = bufCanvas(buf);
  poseCache.set(key, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

export function drawMonster(ctx, m, time) {
  if (m.type === "stalker") drawSkitterer(ctx, m, time);
  else if (m.type === "brute") drawBrute(ctx, m, time);
  else if (m.type === "fused") drawFused(ctx, m, time);
  else if (m.type === "hound") drawHound(ctx, m, time);
  else if (m.type === "leech") drawLeech(ctx, m, time);
  else if (m.type === "splitjaw") drawSplitjaw(ctx, m, time);
  else drawHusk(ctx, m, time);
}

export function eyePoints(m) {
  const face = m.face || 1;
  if (m.type === "stalker") {
    const bodyY = m.ceil ? m.y + 12 : m.y - 40;
    return [
      { x: m.x + face * 24, y: bodyY - 2 },
      { x: m.x + face * 27, y: bodyY - 2 },
    ];
  }
  if (m.type === "brute") {
    return [
      { x: m.x + face * 3, y: m.y - 78 },
      { x: m.x + face * 7, y: m.y - 77 },
    ];
  }
  if (m.type === "hound") {
    return [];
  }
  if (m.type === "leech") {
    return [{ x: m.x, y: m.ceil ? m.y + 8 : m.y - 30 }];
  }
  if (m.type === "splitjaw") {
    return [
      { x: m.x + face * 6, y: m.y - 60 },
      { x: m.x + face * 16, y: m.y - 59 },
    ];
  }
  if (m.type === "fused") {
    return [
      { x: m.x + face * 12, y: m.y - (m.awake ? 52 : 24) },
      { x: m.x + face * 16, y: m.y - (m.awake ? 51 : 23) },
    ];
  }
  return [
    { x: m.x + face * 18, y: m.y - 54 },
    { x: m.x + face * 22, y: m.y - 53 },
  ];
}

export function drawEyeGlints(ctx, monsters, camX, camY, player, litFn, zoom = 1) {
  for (const m of monsters) {
    if (m.dead && (m.crumple || 0) > 0.4) continue;
    const dist = Math.hypot(m.x - player.x, m.y - player.y);
    if (dist < 36 || dist > 280) continue;
    const lit = litFn(m);
    if (lit && dist < 90) continue;
    const pulse = 0.45 + 0.4 * Math.abs(Math.sin(performance.now() / 400 + m.x));
    const fade = dist > 200 ? 0.45 : 0.85;
    const a = pulse * fade * (lit ? 0.55 : 1);
    for (const e of eyePoints(m)) {
      const x = Math.round((e.x - camX) * zoom);
      const y = Math.round((e.y - camY) * zoom);
      ctx.fillStyle = a > 0.55 ? "#d5e4ee" : "#6a8494";
      ctx.fillRect(x, y, 1, 1);
      if (a > 0.7) {
        ctx.fillStyle = "#8aa4b4";
        ctx.fillRect(x + 1, y, 1, 1);
      }
    }
  }
}

export function drawCorpse(ctx, c) {
  const buf = makeBuf(36, 12);
  const flesh = ["#241c18", "#3a2c26", "#524038", "#6a564c"];
  const bone = ["#5c564c", "#7a7268", "#a9a396", "#cfc8b8"];
  capsule(buf, 4, 6, 22, 7, 2.4, flesh);
  poly(buf, [[22, 3], [28, 2], [32, 5], [28, 8], [22, 7]], bone);
  put(buf, 27, 4, "#120e0c");
  capsule(buf, 3, 9, 30, 10, 0.8, [PAL.bloodDeep, PAL.blood, PAL.bloodDeep, PAL.blood]);
  outline(buf);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bufCanvas(buf), Math.round(c.x) - 16, Math.round(c.y) - 11);
}

function propCanvas(build) {
  return bufCanvas(build());
}

export function drawProp(ctx, prop, time) {
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);
  ctx.imageSmoothingEnabled = false;
  if (prop.kind === "crate") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(26, 18);
      box(buf, 2, 3, 22, 13, "#2a1c16");
      box(buf, 3, 4, 20, 11, "#5a3d2e");
      box(buf, 3, 4, 20, 2, "#8a6248");
      box(buf, 3, 4, 2, 11, "#6e4a38");
      box(buf, 21, 6, 2, 9, "#3a271f");
      box(buf, 4, 13, 18, 2, "#1c120e");
      box(buf, 5, 7, 16, 1, "#3a271f");
      box(buf, 11, 8, 4, 4, "#3a271f");
      box(buf, 12, 9, 2, 2, "#8a7040");
      put(buf, 5, 5, "#8a96a2");
      put(buf, 20, 5, "#6a7680");
      put(buf, 5, 14, "#8a96a2");
      put(buf, 20, 14, "#6a7680");
      box(buf, 6, 6, 3, 1, "#6e4a38");
      put(buf, 16, 11, "#3a241c");
      put(buf, 8, 12, "#4a1014");
      put(buf, 9, 13, "#2a0c10");
      box(buf, 7, 2, 8, 2, "#3a271f");
      outline(buf);
      return buf;
    });
    ctx.fillStyle = "#050608";
    ctx.fillRect(x - 10, y - 1, 20, 1);
    ctx.drawImage(canvas, x - 13, y - 17);
    return;
  }
  if (prop.kind === "locker") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(18, 30);
      poly(buf, [[1, 1], [16, 1], [17, 28], [2, 29]], ["#12161a", "#2a3038", "#464f5a", "#6a7580"]);
      capsule(buf, 4, 8, 14, 8, 0.5, ["#0b0d10", "#181c22", "#2a3038", "#3a434c"]);
      capsule(buf, 4, 18, 14, 18, 0.5, ["#0b0d10", "#181c22", "#2a3038", "#3a434c"]);
      put(buf, 13, 10, PAL.amber);
      put(buf, 13, 20, PAL.amber);
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 9, y - 29);
    return;
  }
  if (prop.kind === "console") {
    const on = Math.sin(time * 6 + prop.x) > 0.1;
    const canvas = propCanvas(() => {
      const buf = makeBuf(20, 18);
      poly(buf, [[1, 1], [18, 1], [19, 16], [2, 17]], ["#12161a", "#181c22", "#2a3038", "#464f5a"]);
      poly(buf, [[3, 3], [16, 3], [16, 12], [3, 12]], ["#101820", "#1c2830", "#24343c", "#2a4048"]);
      put(buf, 6, 6, on ? "#4a6a52" : "#1a3020");
      put(buf, 12, 6, "#6a181c");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 10, y - 17);
    return;
  }
  if (prop.kind === "gurney") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(34, 16);
      capsule(buf, 3, 7, 30, 7, 1.1, ["#2a3038", "#464f5a", "#5a6570", "#6a7580"]);
      poly(buf, [[3, 3], [30, 3], [30, 7], [3, 7]], ["#6a6258", "#8a8074", "#a9a396", "#cfc8b8"]);
      put(buf, 8, 5, PAL.blood);
      capsule(buf, 6, 8, 6, 14, 0.7, ["#181c22", "#2a3038", "#3a434c", "#464f5a"]);
      capsule(buf, 27, 8, 27, 14, 0.7, ["#181c22", "#2a3038", "#3a434c", "#464f5a"]);
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 17, y - 15);
    return;
  }
  if (prop.kind === "cryo") {
    const flicker = Math.sin(time * 2.2 + prop.x) > -0.15;
    const canvas = propCanvas(() => {
      const buf = makeBuf(20, 32);
      poly(buf, [[1, 1], [18, 1], [19, 30], [2, 31]], ["#0c1218", "#142028", "#1c3038", "#2a4048"]);
      poly(buf, [[4, 4], [16, 4], [16, 24], [4, 24]], flicker ? ["#142028", "#1c3038", "#2a4048", "#3a5860"] : ["#101820", "#142028", "#1c2830", "#24343c"]);
      ellipse(buf, 10, 14, 3.2, 6, ["#3a342e", "#524840", "#6a6258", "#8a8074"]);
      put(buf, 9, 10, "#a9a396");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 10, y - 31);
    return;
  }
  if (prop.kind === "crane") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(36, 46);
      capsule(buf, 6, 42, 6, 8, 1.4, ["#1c2026", "#2a3038", "#3a434c", "#545e6c"]);
      capsule(buf, 6, 8, 30, 10, 1.2, ["#2a3038", "#3a434c", "#545e6c", "#6a7580"]);
      capsule(buf, 28, 10, 28, 28, 0.6, ["#3a3020", "#5a4a28", "#8a7040", "#b8a050"]);
      box(buf, 24, 28, 8, 6, "#3a3020");
      box(buf, 25, 29, 6, 4, "#6a5430");
      put(buf, 28, 31, "#c9a05a");
      box(buf, 3, 40, 8, 4, "#1c2026");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 8, y - 45);
    return;
  }
  if (prop.kind === "medcrate") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(30, 22);
      box(buf, 2, 4, 26, 16, "#243028");
      box(buf, 3, 5, 24, 14, "#3e5248");
      box(buf, 3, 5, 24, 2, "#7a9084");
      box(buf, 3, 5, 2, 14, "#5a7064");
      box(buf, 25, 7, 2, 12, "#1c2820");
      box(buf, 4, 17, 22, 2, "#1a2420");
      box(buf, 5, 8, 8, 1, "#2a3830");
      box(buf, 18, 14, 6, 1, "#2a3830");
      box(buf, 6, 9, 18, 7, "#1a2420");
      box(buf, 12, 9, 6, 7, "#d8d0c0");
      box(buf, 14, 10, 2, 5, "#8a2428");
      box(buf, 12, 11, 6, 2, "#8a2428");
      box(buf, 4, 9, 3, 3, "#8a7040");
      box(buf, 23, 9, 3, 3, "#6a5430");
      put(buf, 5, 10, "#c4a060");
      put(buf, 24, 10, "#c4a060");
      box(buf, 4, 15, 2, 2, "#6a7680");
      box(buf, 24, 15, 2, 2, "#3a444e");
      box(buf, 13, 3, 4, 2, "#8a8478");
      put(buf, 14, 3, "#cfc8b8");
      box(buf, 8, 6, 5, 1, "#efe6d6");
      put(buf, 9, 6, "#8a8478");
      put(buf, 20, 16, "#4a1014");
      put(buf, 21, 17, "#2a0c10");
      put(buf, 7, 16, "#3a241c");
      outline(buf);
      return buf;
    });
    ctx.fillStyle = "#050608";
    ctx.fillRect(x - 11, y - 1, 22, 1);
    ctx.drawImage(canvas, x - 15, y - 21);
    return;
  }
  if (prop.kind === "ammocase") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(28, 18);
      box(buf, 2, 3, 24, 13, "#2e2410");
      box(buf, 3, 4, 22, 11, "#5a4828");
      box(buf, 3, 4, 22, 2, "#a88848");
      box(buf, 3, 4, 2, 11, "#7a6434");
      box(buf, 23, 6, 2, 9, "#2a2010");
      box(buf, 4, 13, 20, 2, "#1a140c");
      box(buf, 5, 7, 18, 5, "#14100a");
      for (let i = 0; i < 4; i++) {
        box(buf, 6 + i * 4, 8, 2, 3, "#a88848");
        put(buf, 6 + i * 4, 8, "#efe2b8");
        put(buf, 7 + i * 4, 10, "#6a5430");
      }
      box(buf, 11, 2, 6, 2, "#6a5430");
      put(buf, 13, 2, "#efe2b8");
      put(buf, 5, 5, "#8a96a2");
      put(buf, 22, 5, "#6a7680");
      box(buf, 8, 6, 4, 1, "#3a2c14");
      put(buf, 19, 12, "#4a1014");
      put(buf, 20, 13, "#2a0c10");
      put(buf, 6, 12, "#3a241c");
      outline(buf);
      return buf;
    });
    ctx.fillStyle = "#050608";
    ctx.fillRect(x - 10, y - 1, 20, 1);
    ctx.drawImage(canvas, x - 14, y - 17);
    return;
  }
  if (prop.kind === "supply") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(24, 32);
      box(buf, 2, 2, 20, 28, "#162420");
      box(buf, 3, 3, 18, 26, "#2a3c36");
      box(buf, 3, 3, 18, 2, "#6e8a7c");
      box(buf, 3, 3, 2, 26, "#466058");
      box(buf, 19, 5, 2, 24, "#14201c");
      box(buf, 4, 27, 16, 2, "#101816");
      box(buf, 5, 6, 14, 9, "#0c1210");
      box(buf, 5, 17, 14, 9, "#0c1210");
      box(buf, 6, 7, 12, 1, "#1c2824");
      box(buf, 8, 8, 6, 6, "#d8d0c0");
      box(buf, 10, 9, 2, 4, "#8a2428");
      box(buf, 8, 10, 6, 2, "#8a2428");
      box(buf, 7, 19, 10, 4, "#5a4828");
      box(buf, 8, 20, 2, 2, "#c4a060");
      box(buf, 12, 20, 2, 2, "#efe2b8");
      box(buf, 16, 9, 2, 3, "#8a7040");
      box(buf, 16, 19, 2, 3, "#8a7040");
      put(buf, 4, 5, "#8a96a2");
      put(buf, 19, 26, "#6a7680");
      put(buf, 7, 25, "#4a1014");
      put(buf, 8, 26, "#2a0c10");
      box(buf, 10, 15, 6, 1, "#3a241c");
      outline(buf);
      return buf;
    });
    ctx.fillStyle = "#050608";
    ctx.fillRect(x - 9, y - 1, 18, 1);
    ctx.drawImage(canvas, x - 12, y - 31);
    return;
  }
  if (prop.kind === "debris") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(20, 10);
      poly(buf, [[1, 6], [6, 2], [12, 3], [18, 7], [14, 9], [3, 9]], ["#1c1410", "#3a2c24", "#5a4638", "#6e5a48"]);
      put(buf, 8, 5, "#7a181e");
      put(buf, 11, 6, "#4c1014");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 10, y - 9);
  }
}

export function drawPickup(ctx, p, time) {
  const x = Math.round(p.x);
  const y = Math.round(p.y + Math.sin(time * 3 + p.x) * 1.0);
  ctx.imageSmoothingEnabled = false;
  if (p.kind === "ammo") {
    rect(ctx, x - 6, y - 4, 12, 8, "#1a140c");
    rect(ctx, x - 5, y - 3, 10, 6, "#6a5430");
    rect(ctx, x - 5, y - 3, 10, 1, "#c4a060");
    rect(ctx, x - 3, y - 2, 2, 4, "#efe2b8");
    rect(ctx, x + 1, y - 2, 2, 4, "#c4a060");
    rect(ctx, x - 5, y + 2, 10, 1, "#2a2010");
  } else if (p.kind === "scrap") {
    rect(ctx, x - 6, y - 4, 12, 8, "#0c1014");
    rect(ctx, x - 5, y - 3, 10, 6, "#3a434c");
    rect(ctx, x - 5, y - 3, 10, 1, "#8a96a2");
    rect(ctx, x - 3, y - 1, 3, 3, "#c5ced6");
    rect(ctx, x + 1, y, 3, 2, "#6a7580");
    rect(ctx, x - 5, y + 2, 10, 1, "#161c22");
  } else if (p.kind === "key") {
    rect(ctx, x - 6, y - 2, 8, 4, "#6a5430");
    rect(ctx, x - 5, y - 1, 6, 2, "#c4a060");
    rect(ctx, x + 1, y - 3, 3, 6, "#a88840");
    rect(ctx, x + 3, y, 3, 2, "#efe2b8");
  } else if (p.kind === "cell") {
    rect(ctx, x - 4, y - 6, 8, 12, "#0c1814");
    rect(ctx, x - 3, y - 5, 6, 10, "#2a4a3c");
    rect(ctx, x - 3, y - 5, 6, 1, "#6a8a78");
    rect(ctx, x - 1, y - 3, 2, 6, "#8fd0a8");
  } else if (p.kind === "med") {
    rect(ctx, x - 6, y - 5, 12, 10, "#6a6258");
    rect(ctx, x - 5, y - 4, 10, 8, "#d8d2c4");
    rect(ctx, x - 5, y - 4, 10, 1, "#efe6d6");
    rect(ctx, x - 1, y - 3, 2, 6, "#a32828");
    rect(ctx, x - 3, y - 1, 6, 2, "#a32828");
  }
}

export function drawCasing(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.kind === "shell") {
    rect(ctx, x, y, 4, 2, "#6a2420");
    rect(ctx, x + 3, y, 1, 2, "#a88840");
  } else {
    rect(ctx, x, y, 3, 2, "#8a7040");
  }
}

export function drawDoor(ctx, seal, map, time, tile) {
  const x = seal.tx * tile;
  let top = Infinity;
  let bot = -Infinity;
  for (const t of seal.tiles) {
    top = Math.min(top, t.ty * tile);
    bot = Math.max(bot, t.ty * tile + tile);
  }
  if (!Number.isFinite(top)) return;
  const h = bot - top;
  if (seal.open) {
    rect(ctx, x + 2, top, 4, h, "#2a3038");
    rect(ctx, x + tile - 6, top, 4, h, "#2a3038");
    rect(ctx, x + 3, top, 1, h, "#5a6570");
    return;
  }
  rect(ctx, x, top, tile, h, "#101419");
  rect(ctx, x + 2, top + 2, tile - 4, h - 4, seal.locked ? "#3a2420" : "#2a333c");
  rect(ctx, x + 3, top + 3, tile - 6, h - 6, seal.locked ? "#4a3028" : "#3a444e");
  rect(ctx, x + 3, top + 3, tile - 6, 1, seal.locked ? "#6a4840" : "#5a6570");
  rect(ctx, x + 3, bot - 5, tile - 6, 1, "#12161a");
  rect(ctx, x + tile - 4, top + 3, 1, h - 6, "#1a2026");
  for (let y = top + 6; y < bot - 8; y += 8) {
    rect(ctx, x + 5, y, tile - 10, 3, "#1a1408");
    rect(ctx, x + 5, y, 5, 3, "#8a6a30");
    rect(ctx, x + 14, y, 5, 3, "#8a6a30");
  }
  const led = seal.locked ? PAL.crimson : "#4a7a52";
  const blink = Math.sin(time * 2.2 + seal.tx) > 0 ? led : "#243028";
  rect(ctx, x + 13, top + Math.floor(h / 2), 3, 3, blink);
  rect(ctx, x + 2, bot - 4, tile - 4, 3, "#8a6a30");
}

export function drawLadder(ctx, x, y, tile) {
  rect(ctx, x + 6, y, 3, tile, "#464f5a");
  rect(ctx, x + tile - 9, y, 3, tile, "#464f5a");
  rect(ctx, x + 6, y + 8, tile - 12, 2, "#5a6570");
  rect(ctx, x + 6, y + 20, tile - 12, 2, "#3a444e");
}

export function drawSuitIcon(canvas, suitId, visorId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#12161A";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(Math.floor(canvas.width / 2) - 2, canvas.height - 3);
  g.scale(0.86, 0.86);
  drawPlayer(g, {
    x: 0, y: 0, face: 1, aim: -0.06, walk: 0.4, moving: false,
    hp: 100, maxHp: 100, recoil: 0, gun: "carbine", lamp: true, crouch: false,
  }, { suit: suitId, visor: visorId }, 0.2);
  g.restore();
}

export { rect, px };
