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
  const tilt = Math.max(-0.78, Math.min(0.82, pitch || 0));
  const hx = Math.round(neckX + 1 + tilt * 3.4);
  const hy = Math.round(neckY - 5 + tilt * 6.6);
  const look = Math.round(tilt * 7.2);
  const shell = [pal.k, pal.s, pal.d, pal.m];

  // short collar seal the helmet sits into
  box(buf, neckX - 6, neckY - 1, 12, 5, pal.k);
  box(buf, neckX - 5, neckY, 10, 3, pal.d);
  box(buf, neckX - 4, neckY + 1, 8, 2, pal.m);
  put(buf, neckX + 2, neckY + 1, pal.l);

  // pixel-circle helmet dome, seated on the collar and tipped with the look
  ellipse(buf, hx, hy - 1, 8.1, 7.3, shell);
  box(buf, hx - 4, hy - 7 + Math.round(tilt * 1.2), 8, 2, pal.m);
  box(buf, hx - 3, hy - 7 + Math.round(tilt * 1.2), 5, 1, pal.l);
  put(buf, hx - 5, hy - 5 + look, pal.h);
  put(buf, hx - 2, hy - 6 + Math.round(tilt), pal.h);
  box(buf, hx - 7, hy - 1 + Math.round(tilt), 3, 5, pal.d);
  put(buf, hx - 6, hy + 1 + look, pal.m);
  put(buf, hx + 6, hy + 2 + look, pal.k);
  put(buf, hx - 1, hy + 5 + look, pal.s);

  // dark recessed visor with a tinted slit that rides the look
  box(buf, hx + 1, hy - 4 + look, 7, 1, "#12151a");
  box(buf, hx, hy - 3 + look, 8, 4, "#07090c");
  box(buf, hx + 1, hy - 2 + look, 6, 2, visor);
  put(buf, hx + 5, hy - 2 + look, "#efe2b8");
  put(buf, hx + 2, hy - 1 + look, "#1c2026");
  box(buf, hx + 1, hy + 1 + look, 7, 1, "#12151a");

  // respirator chin guard follows the tilt so up and down read apart
  const chin = look;
  box(buf, hx - 3, hy + 3 + chin, 9, 3, "#1c2026");
  box(buf, hx - 2, hy + 4 + chin, 7, 2, "#2b2f36");
  put(buf, hx, hy + 4 + chin, "#4a5360");
  put(buf, hx + 2, hy + 4 + chin, "#4a5360");
  put(buf, hx + 4, hy + 4 + chin, "#383f4a");
  box(buf, hx - 4, hy + 6 + chin, 10, 2, pal.k);
  box(buf, hx - 3, hy + 7 + chin, 8, 1, pal.d);

  // side comms module
  box(buf, hx - 9, hy - 2 + Math.round(tilt), 3, 6, pal.k);
  box(buf, hx - 8, hy - 1 + Math.round(tilt), 2, 4, pal.d);
  put(buf, hx - 8, hy + Math.round(tilt), pal.l);
  put(buf, hx - 8, hy + 2 + look, visor);
  put(buf, hx - 7, hy - 2 + Math.round(tilt), pal.m);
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
  const search = Math.max(0, Math.min(1, p.search || 0));
  const searchCrouch = search <= 0 ? 0 : search < 0.28 ? search / 0.28 : search < 0.72 ? 1 : Math.max(0, 1 - (search - 0.72) / 0.28);
  const crouch = !!p.crouch || searchCrouch > 0.42;
  const legs = p.limbs && p.limbs.legs;
  const legBroken = !!(legs && legs.broken);
  const legSplinted = !!(legBroken && legs.splinted);
  const limp = !!p.limp || p.hp < p.maxHp * 0.38 || legBroken;
  const dead = (p.crumple || 0) > 0;
  const crumple = Math.min(1, p.crumple || 0);
  const moving = !!p.moving && !dead && search <= 0;
  const phase = p.walk || 0;
  const face = p.face || 1;
  let pitch = localPitch(p.aim || 0, face);
  // Arm aim stays inside the shoulder reach. Straight-up and straight-down used to pull the gun off the body.
  pitch = Math.max(-0.70, Math.min(0.66, pitch));
  if (dead) pitch = 0.85 * crumple;
  const tuck = Math.max(0, Math.min(0.78, p.gunTuck || 0));

  const buf = makeBuf(188, 156);
  const ox = 72;
  const feet = 118;
  const suit = [pal.s, pal.d, pal.m, pal.l];
  const rearSuit = [pal.k, pal.s, pal.d, pal.m];
  // Old walk/idle cycle from the pre-v14 pose: small body bob, no sprint stride warp.
  const bob = moving ? Math.abs(Math.sin(phase)) * 1.0 : Math.sin(time * 2.2) * 0.9;
  const land = Math.max(0, Math.min(1, p.land || 0));
  const stumble = Math.max(0, Math.min(1, p.stumble || 0));
  const reload = Math.max(0, Math.min(1, p.reload || 0));
  const mantle = Math.max(0, Math.min(1, p.mantle || 0));
  const step = Math.max(0, Math.min(1, p.step || 0));
  const reloadTilt = reload > 0 && reload < 1 ? Math.sin(reload * Math.PI) : 0;
  const climbU = mantle;
  const climbH = Math.max(14, p.climbH || 28);
  const climbLift = Math.max(0, p.climbLift || 0);
  const climbLip = feet - Math.max(10, climbH - climbLift);
  const climbReach = Math.max(8, Math.min(32, p.climbReach == null ? 16 : p.climbReach));
  const lean = 2.2 + pitch * 3.2 + (moving ? Math.sin(phase) * 0.4 : 0) + (p.recoil || 0) * 0.55 + (p.lean || 0) * 1.6 + stumble * 2.2 - tuck * 1.2 + reloadTilt * 1.4 + (climbU > 0 && climbU < 0.64 ? 3.4 : 0);
  // Armored soldier: shorter legs, taller torso. Chest stays near the old aim height.
  let hipY = feet - (crouch ? 17 : 27) + bob + crumple * 12 + land * 3.2 - step * 3 + searchCrouch * 7;
  let chestY = hipY - (crouch ? 17 : 24) + crumple * 8 + pitch * 1.6 + land * 1.4 + reloadTilt * 2.2 + searchCrouch * 3;
  if (climbU > 0 && !dead) {
    if (climbU < 0.32) {
      // Drop under the lip so both hands can reach straight up.
      hipY += 24;
      chestY += 22;
    } else if (climbU < 0.58) {
      const rise = (climbU - 0.32) / 0.26;
      hipY += 24 - rise * 10;
      chestY += 22 - rise * 12;
    } else if (climbU < 0.84) {
      hipY += 8;
      chestY += 2;
    }
  }
  const hipX = ox + lean * 0.16;
  const chestX = ox + lean;

  const stride = moving ? (legBroken ? (legSplinted ? 4.4 : 3.2) : limp ? 3.2 : 6.2) : 0;
  const backpedal = !!p.backpedal;
  function foot(ph, planted, drag) {
    const swing = moving ? Math.sin(ph) * stride * (backpedal ? -1 : 1) * (drag ? 0.55 : 1) : 0;
    const lift = moving ? Math.max(0, Math.sin(ph)) * (drag ? 1.4 : 4.2) : 0;
    return { x: hipX + planted + swing, y: feet - lift };
  }
  // Athletic stance: rear heel back, front foot forward, knees free to bend.
  const farFoot = foot(phase + Math.PI, crouch ? -5 : -7, limp);
  const nearFoot = foot(phase, crouch ? 6 : 8, legBroken && !legSplinted);
  if (crouch && !dead) {
    farFoot.y = feet;
    nearFoot.y = feet;
  }
  if (legBroken && mantle <= 0 && !dead) {
    // Broken shin kicks the near boot out and drops the hip on that side.
    nearFoot.x += legSplinted ? 2 : 4;
    const dip = moving && Math.sin(phase) > 0.15 ? (legSplinted ? 1 : 2) : 0;
    hipY += dip;
    chestY += dip;
  }
  if (climbU > 0 && !dead) {
    if (climbU < 0.32) {
      farFoot.x = hipX - 12;
      farFoot.y = feet;
      nearFoot.x = hipX + 8;
      nearFoot.y = feet;
    } else if (climbU < 0.58) {
      const kick = Math.sin((climbU - 0.32) * 26) * 9;
      farFoot.x = hipX - 16 + kick;
      farFoot.y = Math.min(buf.h - 2, feet + 10 + Math.abs(kick) * 0.35);
      nearFoot.x = hipX - 4 - kick;
      nearFoot.y = Math.min(buf.h - 2, feet + 14);
    } else if (climbU < 0.84) {
      const swing = (climbU - 0.58) / 0.26;
      nearFoot.x = hipX + 10 + swing * 8;
      nearFoot.y = climbLip - 1;
      farFoot.x = hipX - 10;
      farFoot.y = Math.min(buf.h - 2, climbLip + 18 - swing * 12);
    } else {
      farFoot.x = hipX - 7;
      farFoot.y = feet;
      nearFoot.x = hipX + 8;
      nearFoot.y = feet;
    }
  }
  if (dead) {
    farFoot.x = ox - 12; farFoot.y = feet;
    nearFoot.x = ox + 14; nearFoot.y = feet;
  }
  const thigh = climbU > 0.4 ? 15 : crouch ? 9.5 : 12;
  const shin = climbU > 0.4 ? 14 : crouch ? 8.5 : 11;
  const farHip = { x: hipX - 1.2, y: hipY + 1 };
  const nearHip = { x: hipX + 1.4, y: hipY + 1 };
  const farKnee = solveIK(farHip.x, farHip.y, farFoot.x + 1, farFoot.y - 6, thigh, shin, -1);
  const nearKnee = solveIK(nearHip.x, nearHip.y, nearFoot.x + 1, nearFoot.y - 6, thigh, shin, -1);
  // Fracture folds the shin the wrong way, just below the knee.
  const breakAt = legBroken && mantle <= 0 && !dead
    ? { x: nearKnee.x - (legSplinted ? 1 : 3), y: nearKnee.y + (legSplinted ? 5 : 6) }
    : null;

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
    const kink = near && breakAt ? breakAt : null;
    const calfX = kink ? kink.x : knee.x + (foot.x - knee.x) * 0.38;
    const calfY = kink ? kink.y : knee.y + (foot.y - 6 - knee.y) * 0.55;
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

  const headStep = moving ? Math.round(Math.abs(Math.sin(phase)) * (p.sprinting ? 2 : 1)) : 0;
  const headBreath = moving || search > 0 ? 0 : Math.round(Math.sin(time * 2.2));
  const headNod = Math.round(Math.min(1, p.recoil || 0) * 2);
  const neckX = chestX + 1;
  const neckY = chestY - 1 + pitch * 0.35 + headStep + headBreath + headNod;
  // short padded collar the helmet seats into
  box(buf, neckX - 6, neckY - 1, 12, 5, pal.k);
  box(buf, neckX - 5, neckY, 10, 3, pal.d);
  box(buf, neckX - 4, neckY + 1, 8, 2, pal.m);
  put(buf, Math.round(neckX + 2), Math.round(neckY + 1), pal.l);

  const shoulderX = chestX + 5;
  const shoulderY = chestY + 6 + pitch * 2.2;
  const kick = (p.recoil || 0) * 0.9;
  if (reload > 0 && reload < 1) pitch += 0.85 * reloadTilt;
  const look = p.headPitch == null ? pitch : p.headPitch;
  const headPitch = mantle > 0 && mantle < 0.9 ? -0.82 : Math.max(-0.46, Math.min(0.5, look));
  if (mantle > 0 && mantle < 0.9) pitch = -0.74;
  const gripDist = (9.2 - kick) * (1 - tuck * 0.58);
  let handX = shoulderX + Math.cos(pitch) * gripDist;
  let handY = shoulderY + Math.sin(pitch) * gripDist + 2.6 + (dead ? crumple * 10 : 0);
  const guardReach = ((p.gun === "pistol" ? 11 : 17) - kick) * (1 - tuck * 0.55);
  let supportX = handX + Math.cos(pitch) * guardReach;
  let supportY = handY + Math.sin(pitch) * guardReach + 1.2;
  if (mantle <= 0 && search <= 0 && reload <= 0 && !dead) {
    const reachX = handX - (shoulderX - 5);
    const reachY = handY - (shoulderY + 3);
    const reach = Math.hypot(reachX, reachY);
    const maxReach = 14.2;
    if (reach > maxReach) {
      handX = shoulderX - 5 + reachX * (maxReach / reach);
      handY = shoulderY + 3 + reachY * (maxReach / reach);
      supportX = handX + Math.cos(pitch) * guardReach;
      supportY = handY + Math.sin(pitch) * guardReach + 1.2;
    }
  }
  let magOut = false;
  let magIn = false;
  if (reload > 0 && reload < 1 && !dead) {
    handY += 8 * reloadTilt;
    handX -= 3 * reloadTilt;
    if (reload < 0.28) {
      supportX = handX + 2;
      supportY = handY + 8 + reload * 16;
    } else if (reload < 0.52) {
      magOut = true;
      supportX = hipX + 8;
      supportY = hipY + 6 + (reload - 0.28) * 28;
    } else if (reload < 0.78) {
      magIn = true;
      supportX = handX - 1;
      supportY = handY + 14 - (reload - 0.52) * 28;
    } else {
      supportX = handX + 6;
      supportY = handY - 6;
      handY -= 3;
    }
  }
  if (search > 0 && mantle <= 0 && reload <= 0 && !dead) {
    const reach = search < 0.28 ? 0 : search < 0.58 ? (search - 0.28) / 0.3 : Math.max(0, 1 - (search - 0.58) / 0.22);
    handX = chestX + 8 + reach * 10;
    handY = chestY + 14 + reach * 12;
    supportX = chestX + 2 + reach * 7;
    supportY = chestY + 16 + reach * 10;
  }
  if (mantle > 0 && !dead) {
    const u = mantle;
    const lip = climbLip;
    const gripX = ox + Math.max(12, climbReach);
    if (u < 0.34) {
      const t = u / 0.34;
      // Both hands leave the gun and reach straight up onto the lip.
      handX = chestX + 8 + t * (gripX + 4 - (chestX + 8));
      handY = chestY - 22 - t * ((chestY - 22) - (lip - 12));
      supportX = chestX + 1 + t * ((gripX - 6) - (chestX + 1));
      supportY = chestY - 16 - t * ((chestY - 16) - (lip - 8));
    } else if (u < 0.84) {
      handX = gripX + 3;
      handY = lip - 6;
      supportX = gripX - 7;
      supportY = lip - 2;
    } else {
      const t = Math.min(1, (u - 0.82) / 0.16);
      const gunHandX = chestX + 10;
      const gunHandY = chestY + 11;
      handX = gripX + (gunHandX - gripX) * t;
      handY = (lip - 2) + (gunHandY - (lip - 2)) * t;
      supportX = (gripX - 7) + (gunHandX + 8 - (gripX - 7)) * t;
      supportY = (lip + 1) + (gunHandY + 1 - (lip + 1)) * t;
    }
  }
  const rearShoulder = { x: shoulderX - 5, y: shoulderY + 3 };
  const frontShoulder = { x: shoulderX + 1, y: shoulderY + 2 };
  const armLen = mantle > 0 && mantle < 0.9 ? 18 : 8;
  const guardLen = mantle > 0 && mantle < 0.9 ? 18 : 9;
  const rearElbow = solveIK(rearShoulder.x, rearShoulder.y, handX, handY, armLen, armLen, mantle > 0 && mantle < 0.8 ? -1 : 1);
  const frontElbow = solveIK(frontShoulder.x, frontShoulder.y, supportX, supportY, guardLen, guardLen, -1);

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
  if (magOut || magIn) {
    const mx = Math.round(supportX);
    const my = Math.round(supportY + 3);
    const tall = p.gun === "pistol" ? 5 : 7;
    box(buf, mx - 2, my, 4, tall, "#1a140c");
    box(buf, mx - 1, my + 1, 2, tall - 2, p.gun === "rail" ? "#6a8aa0" : "#8a7040");
    put(buf, mx, my + 1, "#efe2b8");
  }

  drawHumanHelmet(buf, pal, visor, neckX, neckY + reloadTilt * 1.2, headPitch);
  if (breakAt) {
    const bx = Math.round(breakAt.x);
    const by = Math.round(breakAt.y);
    if (legSplinted) {
      box(buf, bx - 3, by - 4, 7, 9, "#cfc6b0");
      box(buf, bx - 2, by - 3, 5, 7, "#e4dcc8");
      box(buf, bx - 3, by - 1, 7, 2, "#8a3030");
      box(buf, bx - 3, by + 2, 7, 1, "#6a2428");
      put(buf, bx + 2, by - 2, "#f2ead8");
    } else {
      box(buf, bx - 2, by - 2, 5, 5, "#4c1014");
      box(buf, bx - 1, by - 1, 3, 3, "#7a181e");
      put(buf, bx, by, "#a82830");
      put(buf, bx + 1, by + 1, "#3a0c10");
      // small white bone jutting from the open shin
      box(buf, bx + 2, by - 1, 4, 2, "#cfc8b8");
      put(buf, bx + 5, by - 1, "#efe6d4");
      put(buf, bx + 3, by, "#8a8478");
      put(buf, bx - 1, by + 3, "#5a1418");
    }
  }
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
  if (poseCache.size > 520) poseCache.delete(poseCache.keys().next().value);
  return hit;
}

export function drawPlayer(ctx, p, cosmetics, time) {
  const face = p.face || 1;
  const pitchKey = Math.round(localPitch(p.aim || 0, face) * 28);
  const walkKey = p.moving ? Math.round((((p.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 24) : 0;
  const led = (time % 2.4) < 0.16 ? 1 : 0;
  const breath = p.moving ? 0 : Math.round(Math.sin(time * 2.2) * 4);
  const legs = p.limbs && p.limbs.legs;
  const key = ["p34", cosmetics.suit, cosmetics.visor, p.gun || "pistol", pitchKey, walkKey, p.crouch ? 1 : 0, p.moving ? 1 : 0, p.sprinting ? 1 : 0, p.backpedal ? 1 : 0, p.limp || p.hp < p.maxHp * 0.38 ? 1 : 0, p.hp < p.maxHp * 0.5 ? 1 : 0, Math.round((p.recoil || 0) * 2), Math.round((p.crumple || 0) * 6), Math.round((p.gunTuck || 0) * 8), Math.round((p.lean || 0) * 4), Math.round((p.land || 0) * 4), Math.round((p.stumble || 0) * 3), Math.round((p.reload || 0) * 16), Math.round((p.mantle || 0) * 20), Math.round(p.climbH || 0), Math.round(p.climbLift || 0), Math.round(p.climbReach || 0), Math.round((p.step || 0) * 6), Math.round((p.search || 0) * 16), Math.round((p.headPitch || 0) * 20), legs && legs.broken ? 1 : 0, legs && legs.splinted ? 1 : 0, led, breath].join(":");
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
  const climbing = (p.mantle || 0) > 0 && (p.mantle || 0) < 0.96 && (p.crumple || 0) < 0.7;
  if (climbing) {
    const pal = suitOf(cosmetics.suit);
    const hx = Math.round(p.x - face * 8);
    const hy = Math.round(p.y - 22);
    ctx.fillStyle = "#0b0d10";
    ctx.fillRect(hx - 1, hy, 4, 7);
    ctx.fillStyle = pal.d;
    ctx.fillRect(hx, hy + 1, 2, 5);
    if (p.lamp) {
      ctx.fillStyle = "#efe2b8";
      ctx.fillRect(Math.round(p.x + face * 3), Math.round(p.y - 40), 2, 2);
    }
    const glove = (x, y, lit) => {
      const gx = Math.round(x);
      const gy = Math.round(y);
      ctx.fillStyle = "#0b0d10";
      ctx.fillRect(gx - 3, gy - 3, 7, 6);
      ctx.fillStyle = lit ? pal.l : pal.m;
      ctx.fillRect(gx - 2, gy - 2, 5, 4);
      ctx.fillStyle = pal.h;
      ctx.fillRect(gx - 1, gy - 1, 2, 1);
    };
    glove(handX, handY, false);
    glove(supportX, supportY, true);
    // Bigger lip gloves so the reach reads against the crate.
    ctx.fillStyle = "#d8d2c4";
    ctx.fillRect(Math.round(handX) - 1, Math.round(handY) - 1, 2, 1);
    ctx.fillRect(Math.round(supportX) - 1, Math.round(supportY) - 1, 2, 1);
  } else if ((p.crumple || 0) < 0.7) {
    if ((p.search || 0) < 0.18 || (p.search || 0) > 0.86) drawGunRotated(ctx, p.gun || "pistol", handX, handY, aim, p.recoil || 0);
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
  return { handX, handY, supportX, supportY, climbing };
}

export function drawClimbGrip(ctx, grip, cosmetics) {
  if (!grip) return;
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
  glove(grip.handX, grip.handY, false);
  glove(grip.supportX, grip.supportY, true);
}

function meatHash(x, y, seed) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

function meatDisk(buf, cx, cy, r, ramp, seed) {
  const rr = Math.max(1.15, r);
  const minX = Math.floor(cx - rr - 1);
  const maxX = Math.ceil(cx + rr + 1);
  const minY = Math.floor(cy - rr - 1);
  const maxY = Math.ceil(cy + rr + 1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const wobble = ((meatHash(x, y, seed) & 7) - 3) * 0.14;
      if (d > rr + wobble) continue;
      const lit = (dx / rr) * 0.28 - (dy / rr) * 0.42;
      let col = tone(ramp, lit);
      const h = meatHash(x, y, seed + 11);
      if ((h & 15) === 0) col = ramp[0];
      else if ((h & 15) === 1) col = ramp[Math.min(3, ramp.length - 1)];
      else if ((h & 31) === 3) col = ramp[1];
      put(buf, x, y, col);
    }
  }
}

function meatLimb(buf, x0, y0, x1, y1, r0, r1, ramp, seed) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(4, Math.ceil(dist * 1.15));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const swell = 1 + Math.sin(t * Math.PI) * 0.12;
    meatDisk(buf, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (r0 + (r1 - r0) * t) * swell, ramp, seed + i * 5);
  }
}

function meatMass(buf, cx, cy, rx, ry, ramp, seed) {
  const minX = Math.floor(cx - rx - 1);
  const maxX = Math.ceil(cx + rx + 1);
  const minY = Math.floor(cy - ry - 1);
  const maxY = Math.ceil(cy + ry + 1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const nx = (x + 0.5 - cx) / Math.max(0.6, rx);
      const ny = (y + 0.5 - cy) / Math.max(0.6, ry);
      const d = nx * nx + ny * ny;
      const wobble = ((meatHash(x, y, seed) & 7) - 3) * 0.03;
      if (d > 1 + wobble) continue;
      let col = tone(ramp, nx * 0.25 - ny * 0.45);
      const h = meatHash(x, y, seed + 4);
      if ((h & 15) === 0) col = ramp[0];
      else if ((h & 15) === 2) col = ramp[Math.min(3, ramp.length - 1)];
      put(buf, x, y, col);
    }
  }
}

function ragPatch(buf, x, y, w, h, pal, seed) {
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const hsh = meatHash(x + xx, y + yy, seed);
      if ((hsh & 7) === 0) continue;
      if (yy === 0 && (hsh & 3) === 0) continue;
      if (xx === 0 || xx === w - 1) {
        if ((hsh & 3) !== 0) put(buf, x + xx, y + yy, pal[1]);
        continue;
      }
      put(buf, x + xx, y + yy, (hsh & 5) === 0 ? pal[0] : pal[2] || pal[1]);
    }
  }
}

function pulpBurst(buf, x, y, ramp, seed, n) {
  for (let i = 0; i < n; i++) {
    const h = meatHash(i, seed, 19);
    const ang = ((h & 255) / 255) * Math.PI * 2;
    const len = 3 + (h % 7);
    const rr = 1.4 + (h % 3) * 0.4;
    meatLimb(buf, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, rr + 1.2, rr * 0.5, ramp, seed + i);
  }
}

function monsterBlit(ctx, m, key, buf, ox, feet) {
  outlineThick(buf, "#070504");
  const canvas = bufCanvas(buf);
  poseCache.set(key, { canvas, ox, oy: feet });
  if (poseCache.size > 180) poseCache.delete(poseCache.keys().next().value);
  const face = m.face || 1;
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

function cachedMonster(ctx, m, key) {
  const cached = poseCache.get(key);
  if (!cached) return false;
  const face = m.face || 1;
  const dx = Math.round(m.x) - (face > 0 ? cached.ox : cached.canvas.width - cached.ox);
  blit(ctx, cached.canvas, dx, Math.round(m.y) - cached.oy, face < 0);
  return true;
}

function drawMeatPerson(ctx, m, time, spec) {
  const frame = walkFrame(m.walk, 4);
  const breath = Math.floor(time * 2.2 + (m.id || 0)) & 1;
  const drip = Math.floor(time * 5 + (m.id || 0)) % 3;
  const twitch = (Math.floor(time * 7 + (m.id || 0) * 2) % 5) === 0 ? 1 : 0;
  const jaw = m.jawOpen != null ? m.jawOpen : (Math.floor(time * 3 + (m.id || 0)) & 1);
  const key = [spec.key, frame, breath, drip, twitch, jaw, m.ceil ? 1 : 0, m.awake ? 1 : 0, m.latched ? 1 : 0, Math.round((m.crumple || 0) * 4)].join(":");
  if (cachedMonster(ctx, m, key)) return;

  const crumple = Math.min(1, m.crumple || 0);
  const buf = makeBuf(spec.bw, spec.bh);
  const ox = spec.ox;
  const feet = spec.feet;
  const flesh = spec.flesh;
  const raw = spec.raw;
  const suit = spec.suit;
  const bone = ["#2a241c", "#4e4438", "#7a6c58", "#b4a88c"];
  const swing = [0, 1, 0, -1][frame];
  const bob = breath;
  const squash = crumple * (spec.crouch ? 8 : 14);

  let hipY = feet - spec.hip + bob + squash;
  let chestY = hipY - spec.chest;
  let headY = chestY - spec.neck;
  const hipX = ox;
  const chestX = ox + (spec.lean || 2);
  const headX = chestX + 3 + twitch;

  if (spec.quad) {
    hipY = feet - 22 + bob + squash;
    chestY = hipY - 8;
    headY = chestY - 2;
  }
  if (m.ceil) {
    // clinging human, head toward the deck
    hipY = 28 + squash;
    chestY = hipY + 16;
    headY = chestY + 14;
  }
  if (spec.asleep && !m.awake) {
    hipY = feet - 16 + squash;
    chestY = hipY - 8;
    headY = chestY - 6;
  }

  const seed = (m.id || 1) * 17 + spec.key.length * 9;

  // legs: one continuous meat column from hip to foot, torn suit only as scraps
  const legSwing = spec.quad ? swing * 3 : swing * 2;
  if (spec.manyLegs && !m.ceil) {
    meatLimb(buf, hipX - 12, hipY + 1, hipX - 22 - legSwing, feet - 2, spec.legR - 0.3, spec.legR - 0.8, flesh, seed + 40);
    meatLimb(buf, hipX + 14, hipY + 2, hipX + 24 + legSwing, feet - 1, spec.legR - 0.2, spec.legR - 0.7, raw, seed + 41);
    meatDisk(buf, hipX - 22 - legSwing, feet - 1, spec.legR, flesh, seed + 42);
    meatDisk(buf, hipX + 24 + legSwing, feet - 1, spec.legR + 0.3, raw, seed + 43);
  }
  if (!m.ceil) {
    meatLimb(buf, hipX - 4, hipY, hipX - 6 - legSwing, feet - 2, spec.legR, spec.legR - 0.6, flesh, seed + 1);
    meatLimb(buf, hipX + 5, hipY, hipX + 7 + legSwing, feet - 1, spec.legR, spec.legR - 0.4, flesh, seed + 2);
    ragPatch(buf, Math.round(hipX - 8), Math.round(hipY + 4), 7, 10, suit, seed + 3);
    ragPatch(buf, Math.round(hipX + 3), Math.round(hipY + 6), 6, 9, suit, seed + 4);
    meatDisk(buf, hipX - 6 - legSwing, feet - 1, spec.legR + 0.4, flesh, seed + 5);
    meatDisk(buf, hipX + 8 + legSwing, feet - 1, spec.legR + 0.6, raw, seed + 6);
  } else {
    meatLimb(buf, hipX - 3, hipY, hipX - 8, 8, spec.legR, spec.legR - 0.4, flesh, seed + 1);
    meatLimb(buf, hipX + 4, hipY, hipX + 10, 10, spec.legR, spec.legR - 0.4, flesh, seed + 2);
  }

  // torso is one mass, suit torn open so meat shows through
  meatMass(buf, chestX, (hipY + chestY) * 0.5, spec.torsoR, spec.torsoR + 4, flesh, seed + 7);
  meatMass(buf, hipX, hipY, spec.torsoR - 1, 7, flesh, seed + 8);
  ragPatch(buf, Math.round(chestX - spec.torsoR + 1), Math.round(chestY + 1), Math.round(spec.torsoR * 1.5), Math.round(spec.chest + 4), suit, seed + 9);
  pulpBurst(buf, chestX + 2, chestY + 6, raw, seed + 10, spec.burst);
  meatDisk(buf, chestX - 2, chestY + 8, 3.2, raw, seed + 11);

  // arms seamless with the shoulder
  const armSwing = swing * 2;
  if (spec.giantArm) {
    meatLimb(buf, chestX - 6, chestY + 2, chestX - 14, chestY + 22 + armSwing, 4.2, 3.4, flesh, seed + 12);
    meatLimb(buf, chestX + 8, chestY + 1, chestX + 28, hipY + 8, 8, 15, raw, seed + 13);
    meatMass(buf, chestX + 30, hipY + 10, 16, 14, raw, seed + 14);
    pulpBurst(buf, chestX + 26, hipY + 4, raw, seed + 15, 7);
    meatDisk(buf, chestX + 34, hipY + 16, 6, raw, seed + 16);
    put(buf, Math.round(chestX + 36), Math.round(hipY + 14), bone[3]);
    put(buf, Math.round(chestX + 38), Math.round(hipY + 18), bone[2]);
  } else if (spec.quad) {
    meatLimb(buf, chestX + 2, chestY + 2, chestX + 16 + armSwing, feet - 3, 3.6, 3.1, flesh, seed + 12);
    meatLimb(buf, chestX - 4, chestY + 3, chestX - 12 - armSwing, feet - 2, 3.4, 3, flesh, seed + 13);
  } else {
    meatLimb(buf, chestX - 5, chestY + 2, chestX - 12, chestY + 20 - armSwing, spec.armR, spec.armR - 0.5, flesh, seed + 12);
    meatLimb(buf, chestX + 6, chestY + 1, chestX + 14 + armSwing, chestY + 18, spec.armR + 0.4, spec.armR - 0.3, flesh, seed + 13);
    if (spec.longArm) meatLimb(buf, chestX + 6, chestY + 1, chestX + 22, chestY + 26, spec.armR + 1, spec.armR, raw, seed + 14);
  }

  // head stays a human skull under the growth
  meatMass(buf, headX, headY, spec.headR, spec.headR + 1, flesh, seed + 20);
  ragPatch(buf, Math.round(headX - 4), Math.round(headY - spec.headR + 1), 8, 4, suit, seed + 21);
  const eyeY = Math.round(headY - 1);
  put(buf, Math.round(headX + 2), eyeY, spec.eye);
  put(buf, Math.round(headX + 5), eyeY, "#d7c4a4");
  put(buf, Math.round(headX + 3), eyeY, "#1a100c");
  const mouthY = Math.round(headY + 4 + jaw);
  box(buf, Math.round(headX + 1), mouthY, spec.jawW || 5, 2 + jaw, "#1a0808");
  put(buf, Math.round(headX + 2), mouthY, bone[3]);
  put(buf, Math.round(headX + 4), mouthY + 1, raw[3]);
  if (spec.splitJaw) {
    const wide = m.jawOpen != null;
    const split = wide ? 14 + jaw * 2 : 8 + jaw * 2;
    const gape = wide ? 6 + jaw : 0;
    box(buf, Math.round(headX - 3), mouthY - gape, 5, split, "#120606");
    box(buf, Math.round(headX + 4), mouthY + 1, 5, split - 1, "#120606");
    box(buf, Math.round(headX - 2), mouthY + 2, 10, 3, raw[2]);
    put(buf, Math.round(headX), mouthY + 3, bone[3]);
    put(buf, Math.round(headX + 7), mouthY + 4, bone[2]);
    if (wide) {
      box(buf, Math.round(headX - 6), mouthY - gape - 5, 8, 5, flesh[2]);
      box(buf, Math.round(headX - 5), mouthY - gape - 4, 6, 2, flesh[3]);
      box(buf, Math.round(headX + 5), mouthY + split - 1, 8, 5, flesh[2]);
      box(buf, Math.round(headX + 6), mouthY + split, 6, 2, raw[3]);
      put(buf, Math.round(headX - 4), mouthY - gape - 1, bone[3]);
      put(buf, Math.round(headX + 10), mouthY + split + 1, bone[2]);
      box(buf, Math.round(headX - 1), mouthY - gape + 2, 8, Math.max(4, split - 4), "#1a0608");
    }
  }
  pulpBurst(buf, headX - 3, headY + 2, raw, seed + 22, spec.headBurst || 3);
  dripAt(buf, headX + 1, mouthY + 3, drip, raw[3], raw[1]);
  dripAt(buf, chestX + 4, chestY + 14, (drip + 1) % 3, raw[2], raw[0]);

  if (spec.extraHead) {
    meatMass(buf, headX - 12, headY + 6, 5, 6, flesh, seed + 30);
    put(buf, Math.round(headX - 11), Math.round(headY + 5), spec.eye);
  }
  if (spec.crown) {
    meatLimb(buf, headX, headY - spec.headR + 1, headX + 1, headY - spec.headR - 18, 2.6, 1.5, flesh, seed + 50);
    meatMass(buf, headX + 1, headY - spec.headR - 20, 5.5, 6.5, raw, seed + 51);
    put(buf, Math.round(headX), Math.round(headY - spec.headR - 21), spec.eye);
    put(buf, Math.round(headX + 3), Math.round(headY - spec.headR - 20), "#1a100c");
    dripAt(buf, headX + 2, headY - spec.headR - 14, drip, raw[3], raw[1]);
  }

  monsterBlit(ctx, m, key, buf, ox, m.ceil ? 6 : feet);
}

const FLESH = ["#1a100c", "#3a241c", "#6a4030", "#8a5840"];
const RAW = ["#2a0c10", "#5a181c", "#8a2428", "#b43a38"];
const SUIT_RAG = ["#2a2824", "#4a463c", "#6a6458"];
const SUIT_DARK = ["#161410", "#2c2822", "#3e3830"];

function drawHusk(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "husk11", bw: 132, bh: 112, ox: 58, feet: 104,
    hip: 34, chest: 17, neck: 16, torsoR: 9, legR: 4.1, armR: 3.5, headR: 7,
    lean: 2, burst: 5, headBurst: 3, jawW: 5, eye: "#c8b898",
    flesh: FLESH, raw: RAW, suit: SUIT_RAG,
  });
}

function drawSkitterer(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "stalk11", bw: 140, bh: 108, ox: 62, feet: 100,
    hip: 28, chest: 14, neck: 13, torsoR: 8, legR: 3.6, armR: 3.2, headR: 6.4,
    lean: 4, burst: 4, headBurst: 4, jawW: 6, eye: "#d0e0c8", longArm: true, crouch: true,
    flesh: ["#141810", "#2a3224", "#4a5640", "#6a7860"], raw: RAW, suit: SUIT_DARK,
  });
}

function drawBrute(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "brute11", bw: 188, bh: 148, ox: 78, feet: 138,
    hip: 46, chest: 24, neck: 20, torsoR: 14, legR: 6.2, armR: 5, headR: 9,
    lean: 3, burst: 6, headBurst: 4, jawW: 7, eye: "#e0c8a0", giantArm: true,
    flesh: ["#1c100e", "#3e241c", "#6e3c2c", "#8e5038"], raw: ["#32080c", "#641418", "#962028", "#c43430"], suit: SUIT_DARK,
  });
}

function drawFused(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "fused11", bw: 140, bh: 116, ox: 60, feet: 108,
    hip: 32, chest: 16, neck: 15, torsoR: 10, legR: 4, armR: 3.6, headR: 7,
    lean: 1, burst: 6, headBurst: 3, jawW: 5, eye: "#d8c090", extraHead: true, asleep: true, crouch: true,
    flesh: FLESH, raw: RAW, suit: ["#243028", "#3a4a40", "#54685a"],
  });
}

function drawHound(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "hound11", bw: 148, bh: 100, ox: 64, feet: 92,
    hip: 22, chest: 10, neck: 10, torsoR: 9, legR: 3.8, armR: 3.3, headR: 6.6,
    lean: 8, burst: 4, headBurst: 3, jawW: 7, eye: "#e8d0a8", quad: true, crouch: true,
    flesh: ["#18120e", "#34241c", "#5a3c2c", "#7a5440"], raw: RAW, suit: SUIT_RAG,
  });
}

function drawLeech(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "leech11", bw: 120, bh: 100, ox: 56, feet: 92,
    hip: 26, chest: 14, neck: 12, torsoR: 8, legR: 3.4, armR: 3.2, headR: 6.2,
    lean: 0, burst: 5, headBurst: 4, jawW: 5, eye: "#f0d0c0", crouch: true,
    flesh: ["#1c1014", "#3c2028", "#643440", "#845060"], raw: RAW, suit: SUIT_DARK,
  });
}

function drawCrawler(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "crawler12b", bw: 176, bh: 96, ox: 82, feet: 88,
    hip: 16, chest: 8, neck: 8, torsoR: 11, legR: 3.1, armR: 2.7, headR: 6.4,
    lean: 12, burst: 6, headBurst: 5, jawW: 9, eye: "#f0d0a0", quad: true, crouch: true, manyLegs: true,
    flesh: ["#1c1610", "#3e3424", "#6e5c40", "#9a8060"], raw: ["#2a1014", "#5a2028", "#8a3040", "#c45058"], suit: ["#2a2820", "#4a4638", "#6a6450"],
  });
}

function drawSpire(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "spire12b", bw: 140, bh: 156, ox: 62, feet: 148,
    hip: 52, chest: 24, neck: 18, torsoR: 6.5, legR: 3.2, armR: 3, headR: 7.5,
    lean: 0, burst: 4, headBurst: 5, jawW: 6, eye: "#e8f0c8", longArm: true, splitJaw: true, crown: true,
    flesh: ["#121610", "#2a3424", "#4a5c3c", "#6e8054"], raw: ["#241018", "#4a2030", "#7a3048", "#b45068"], suit: SUIT_DARK,
  });
}

function drawSplitjaw(ctx, m, time) {
  drawMeatPerson(ctx, m, time, {
    key: "jaw11", bw: 140, bh: 120, ox: 60, feet: 112,
    hip: 36, chest: 18, neck: 16, torsoR: 9, legR: 4.2, armR: 3.6, headR: 7.4,
    lean: 2, burst: 4, headBurst: 2, jawW: 4, eye: "#e8d8b0", splitJaw: true,
    flesh: FLESH, raw: RAW, suit: SUIT_RAG,
  });
}

export function drawMonster(ctx, m, time) {
  if (m.type === "stalker") drawSkitterer(ctx, m, time);
  else if (m.type === "brute") drawBrute(ctx, m, time);
  else if (m.type === "fused") drawFused(ctx, m, time);
  else if (m.type === "hound") drawHound(ctx, m, time);
  else if (m.type === "leech") drawLeech(ctx, m, time);
  else if (m.type === "splitjaw") drawSplitjaw(ctx, m, time);
  else if (m.type === "crawler") drawCrawler(ctx, m, time);
  else if (m.type === "spire") drawSpire(ctx, m, time);
  else drawHusk(ctx, m, time);
}

export function eyePoints(m) {
  const face = m.face || 1;
  if (m.type === "brute") {
    return [
      { x: m.x + face * 6, y: m.y - 86 },
      { x: m.x + face * 10, y: m.y - 85 },
    ];
  }
  if (m.type === "stalker") {
    const y = m.ceil ? m.y + 42 : m.y - 52;
    return [
      { x: m.x + face * 8, y },
      { x: m.x + face * 11, y },
    ];
  }
  if (m.type === "hound") {
    return [
      { x: m.x + face * 16, y: m.y - 40 },
      { x: m.x + face * 19, y: m.y - 40 },
    ];
  }
  if (m.type === "leech") {
    const y = m.ceil ? m.y + 40 : m.y - 48;
    return [{ x: m.x + face * 6, y }];
  }
  if (m.type === "splitjaw") {
    return [
      { x: m.x + face * 6, y: m.y - 66 },
      { x: m.x + face * 9, y: m.y - 65 },
    ];
  }
  if (m.type === "crawler") {
    return [
      { x: m.x + face * 18, y: m.y - 38 },
      { x: m.x + face * 21, y: m.y - 38 },
    ];
  }
  if (m.type === "spire") {
    return [
      { x: m.x + face * 5, y: m.y - 108 },
      { x: m.x + face * 8, y: m.y - 107 },
      { x: m.x + face * 4, y: m.y - 132 },
    ];
  }
  if (m.type === "fused") {
    const y = m.awake ? m.y - 60 : m.y - 28;
    return [
      { x: m.x + face * 6, y },
      { x: m.x + face * 9, y },
    ];
  }
  return [
    { x: m.x + face * 6, y: m.y - 64 },
    { x: m.x + face * 9, y: m.y - 63 },
  ];
}

export function drawEyeGlints(ctx, monsters, camX, camY, player, litFn, zoom = 1, seenFn) {
  const now = performance.now();
  for (const m of monsters) {
    if (m.dead && (m.crumple || 0) > 0.4) continue;
    const dist = Math.hypot(m.x - player.x, m.y - player.y);
    if (dist < 28 || dist > 260) continue;
    const lit = litFn(m);
    const scare = !lit && dist < 190 && ((Math.floor(now / 900) + (m.id || 0) * 3) % 17) === 0;
    if (!lit && !scare) continue;
    if (!lit && seenFn && !seenFn(m)) continue;
    if (lit && dist < 70) continue;
    for (const e of eyePoints(m)) {
      const x = Math.round((e.x - camX) * zoom);
      const y = Math.round((e.y - camY) * zoom);
      ctx.fillStyle = lit ? "#d5e4ee" : "#3a4c58";
      ctx.fillRect(x, y, 1, 1);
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
  if (prop.kind === "climbbox") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(24, 30);
      box(buf, 2, 2, 20, 26, "#1a1612");
      box(buf, 3, 3, 18, 24, "#6a4a32");
      box(buf, 3, 3, 18, 3, "#c4a060");
      box(buf, 3, 3, 3, 24, "#8a6240");
      box(buf, 18, 6, 3, 21, "#3a271c");
      box(buf, 5, 12, 14, 2, "#3a271c");
      box(buf, 5, 20, 14, 2, "#3a271c");
      box(buf, 10, 8, 4, 4, "#2a1c14");
      put(buf, 11, 9, "#efe2b8");
      put(buf, 5, 5, "#d8c48a");
      put(buf, 18, 5, "#8a7040");
      put(buf, 6, 24, "#2a1810");
      put(buf, 16, 16, "#4a1014");
      outline(buf);
      return buf;
    });
    ctx.fillStyle = "#050608";
    ctx.fillRect(x - 11, y - 1, 22, 2);
    ctx.drawImage(canvas, x - 12, y - 29);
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
  if (prop.kind === "scrapmetal" || prop.kind === "pipebit" || prop.kind === "hullbit" || prop.kind === "cratebit" || prop.kind === "wirecoil" || prop.kind === "wallscrap") {
    drawScrapProp(ctx, prop, x, y);
    return;
  }
  if (prop.kind === "debris") {
    const canvas = propCanvas(() => {
      const buf = makeBuf(24, 15);
      poly(buf, [[1, 10], [5, 4], [11, 2], [17, 5], [22, 11], [18, 14], [4, 14]], ["#1c1410", "#3a2c24", "#5a4638", "#6e5a48"]);
      poly(buf, [[6, 8], [10, 5], [15, 7], [13, 11], [7, 11]], ["#2a2018", "#4a382c", "#6a5444", "#8a7058"]);
      put(buf, 9, 7, "#7a181e");
      put(buf, 13, 9, "#4c1014");
      put(buf, 16, 6, "#8a7860");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 12, y - 14);
    return;
  }
  if (prop.kind === "cable") {
    rect(ctx, x - 1, y - 28, 2, 28, "#1a1410");
    rect(ctx, x, y - 28, 1, 28, "#3a3028");
    rect(ctx, x - 4, y - 18, 8, 1, "#2a221c");
    rect(ctx, x + 2, y - 10, 1, 8, "#4a3024");
    return;
  }
  if (prop.kind === "puddle") {
    rect(ctx, x - 12, y - 3, 24, 3, "#1a1014");
    rect(ctx, x - 10, y - 2, 18, 1, "#3a1820");
    rect(ctx, x - 6, y - 3, 6, 1, "#5a2428");
    rect(ctx, x + 4, y - 2, 4, 1, "#2a3840");
    return;
  }
  if (prop.kind === "panel") {
    rect(ctx, x - 8, y - 16, 16, 14, "#12181e");
    rect(ctx, x - 7, y - 15, 14, 2, "#3a444e");
    rect(ctx, x - 6, y - 11, 8, 1, "#1c242c");
    rect(ctx, x + 2, y - 8, 4, 4, "#0a0d10");
    rect(ctx, x - 5, y - 6, 3, 1, "#5a3428");
    return;
  }
  if (prop.kind === "rock") {
    rect(ctx, x - 12, y - 10, 22, 10, "#2a221c");
    rect(ctx, x - 8, y - 16, 14, 8, "#3a2e26");
    rect(ctx, x - 4, y - 20, 8, 5, "#4a3c30");
    rect(ctx, x - 6, y - 18, 4, 2, "#6a5844");
    rect(ctx, x + 4, y - 12, 8, 6, "#241c18");
    rect(ctx, x - 10, y - 6, 3, 2, "#1a1410");
    rect(ctx, x + 2, y - 8, 2, 1, "#8a7058");
    return;
  }
  if (prop.kind === "wreck") {
    const flicker = Math.floor(time * 10) % 2;
    // buried nose
    rect(ctx, x - 168, y - 24, 36, 20, "#3a4650");
    rect(ctx, x - 164, y - 20, 28, 4, "#8a96a2");
    rect(ctx, x - 160, y - 16, 10, 7, "#102028");
    rect(ctx, x - 158, y - 14, 4, 2, "#7ec8d8");
    rect(ctx, x - 148, y - 28, 2, 8, "#6a7680");
    // command hull, cracked open
    rect(ctx, x - 128, y - 52, 78, 46, "#3a4650");
    rect(ctx, x - 124, y - 48, 70, 6, "#9aa6b0");
    rect(ctx, x - 124, y - 40, 70, 1, "#1c242c");
    for (let i = 0; i < 4; i++) {
      rect(ctx, x - 120 + i * 14, y - 36, 9, 7, "#102028");
      rect(ctx, x - 118 + i * 14, y - 34, 4, 2, i === 2 ? "#1a100c" : "#d8c878");
    }
    for (let i = 0; i < 10; i++) rect(ctx, x - 122 + i * 7, y - 46, 1, 1, "#d0d6dc");
    rect(ctx, x - 70, y - 44, 8, 28, "#1a1410");
    rect(ctx, x - 66, y - 40, 2, 20, "#8a96a2");
    // cargo spine torn open, girders showing
    rect(ctx, x - 46, y - 46, 64, 40, "#343e48");
    rect(ctx, x - 42, y - 42, 24, 5, "#7a8894");
    for (let i = 0; i < 4; i++) {
      rect(ctx, x - 40 + i * 12, y - 34, 9, 18, i % 2 ? "#2c3640" : "#3a4650");
      rect(ctx, x - 38 + i * 12, y - 32, 5, 1, "#5a6874");
    }
    rect(ctx, x - 8, y - 38, 22, 24, "#120e0c");
    rect(ctx, x - 4, y - 34, 2, 22, "#c5ced6");
    rect(ctx, x + 4, y - 28, 16, 2, "#8a96a2");
    rect(ctx, x + 10, y - 40, 2, 30, "#6a7680");
    // fuel tank and reactor
    rect(ctx, x + 22, y - 50, 28, 42, "#4a4034");
    rect(ctx, x + 26, y - 46, 8, 28, "#2a241c");
    rect(ctx, x + 38, y - 46, 8, 28, "#2a241c");
    rect(ctx, x + 27, y - 42, 6, 2, "#c4a060");
    rect(ctx, x + 54, y - 56, 46, 48, "#4a4038");
    rect(ctx, x + 58, y - 52, 38, 4, "#9a8870");
    rect(ctx, x + 62, y - 44, 28, 24, "#120e0c");
    rect(ctx, x + 68, y - 38, 16, 12, flicker ? "#d06028" : "#6a3020");
    rect(ctx, x + 72, y - 34, 8, 5, flicker ? "#ffd090" : "#8a4030");
    // engine chunk thrown clear
    rect(ctx, x + 106, y - 32, 48, 28, "#2c3640");
    rect(ctx, x + 110, y - 28, 40, 4, "#7a8894");
    rect(ctx, x + 114, y - 22, 12, 14, "#141a20");
    rect(ctx, x + 132, y - 22, 12, 14, "#141a20");
    rect(ctx, x + 146, y - 18, 10, 8, "#3a241c");
    rect(ctx, x + 150, y - 16, 6, 3, flicker ? "#ff8a40" : "#6a3020");
    // dirt berm and scattered plates
    rect(ctx, x - 150, y - 8, 300, 8, "#1a1410");
    rect(ctx, x - 90, y - 10, 16, 5, "#3a3028");
    rect(ctx, x + 20, y - 8, 12, 4, "#4a4038");
    rect(ctx, x + 88, y - 12, 10, 6, "#2a333c");
    rect(ctx, x - 40, y - 6, 8, 3, "#5a4838");
    rect(ctx, x + 60, y - 7, 6, 3, "#6a7680");
    // fires, smoke, sparks
    rect(ctx, x - 96, y - 62, 4, 10 + flicker * 3, "#ff6a30");
    rect(ctx, x - 95, y - 66, 2, 4, "#ffe0a0");
    rect(ctx, x + 70, y - 66, 3, 8 + flicker * 2, "#ff8a40");
    rect(ctx, x + 118, y - 40, 3, 6 + flicker * 2, "#ff6a30");
    const smoke = 8 + (Math.floor(time * 7) % 10);
    rect(ctx, x - 94, y - 70 - smoke, 3, smoke, "#5a5854");
    rect(ctx, x - 92, y - 74 - smoke, 2, 4, "#3a3834");
    rect(ctx, x + 71, y - 70 - smoke, 2, smoke, "#4a4844");
    rect(ctx, x + 119, y - 44 - (smoke >> 1), 2, smoke >> 1, "#5a5854");
    if (flicker) {
      rect(ctx, x - 2, y - 30, 2, 2, "#d8f0ff");
      rect(ctx, x + 8, y - 24, 1, 3, "#ffe08a");
      rect(ctx, x + 16, y - 36, 2, 1, "#fff6d0");
    }
    return;
  }
  if (prop.kind === "pod") {
    rect(ctx, x - 24, y - 42, 48, 40, "#2c3840");
    rect(ctx, x - 20, y - 38, 40, 6, "#8a96a2");
    rect(ctx, x - 20, y - 30, 40, 1, "#1a2228");
    rect(ctx, x - 16, y - 28, 32, 14, "#102028");
    rect(ctx, x - 10, y - 24, 12, 7, "#2a6a52");
    rect(ctx, x - 7, y - 22, 5, 3, "#b8f0d0");
    rect(ctx, x + 8, y - 24, 6, 6, "#1a2830");
    rect(ctx, x + 9, y - 22, 3, 2, "#d8c878");
    for (let i = 0; i < 6; i++) rect(ctx, x - 18 + i * 6, y - 36, 1, 1, "#d0d6dc");
    rect(ctx, x - 22, y - 6, 44, 5, "#4a5560");
    rect(ctx, x - 8, y - 46, 16, 5, "#6a7680");
    rect(ctx, x - 4, y - 48, 8, 2, "#c8d0d4");
    rect(ctx, x + 16, y - 34, 3, 10, "#c45a4a");
    rect(ctx, x - 18, y - 16, 10, 2, "#c8b090");
    rect(ctx, x - 6, y - 12, 12, 2, "#3a8a68");
    return;
  }
  if (prop.kind === "fungus") {
    rect(ctx, x - 1, y - 14, 3, 14, "#3a2830");
    rect(ctx, x - 7, y - 18, 15, 5, "#7a3850");
    rect(ctx, x - 3, y - 21, 7, 3, "#d07080");
    rect(ctx, x - 1, y - 19, 2, 1, "#f0b0b4");
    rect(ctx, x + 7, y - 9, 2, 9, "#2e3828");
    rect(ctx, x + 4, y - 12, 9, 4, "#5a6840");
    rect(ctx, x + 6, y - 14, 4, 2, "#8a9860");
    return;
  }
  if (prop.kind === "spire") {
    rect(ctx, x - 3, y - 34, 5, 34, "#241e1a");
    rect(ctx, x - 2, y - 34, 1, 34, "#3a3228");
    rect(ctx, x - 5, y - 42, 9, 9, "#3a3228");
    rect(ctx, x - 2, y - 48, 4, 7, "#5a5044");
    rect(ctx, x - 1, y - 46, 2, 2, "#8a7860");
    rect(ctx, x + 2, y - 20, 9, 2, "#2a2420");
    rect(ctx, x - 8, y - 14, 6, 2, "#2a2420");
    return;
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
  } else if (p.kind === "fuel") {
    rect(ctx, x - 4, y - 8, 8, 16, "#1a140c");
    rect(ctx, x - 3, y - 7, 6, 14, "#6a5430");
    rect(ctx, x - 3, y - 7, 6, 2, "#c4a060");
    rect(ctx, x - 2, y - 4, 4, 8, "#3a6a48");
    rect(ctx, x - 1, y - 3, 2, 6, "#8fd0a8");
    rect(ctx, x - 3, y + 5, 6, 2, "#2a2010");
    rect(ctx, x - 1, y - 9, 2, 2, "#8a96a2");
  }
}

export function drawCasing(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.kind === "shell") {
    rect(ctx, x, y, 4, 2, "#6a2420");
    rect(ctx, x + 3, y, 1, 2, "#a88840");
  } else if (c.kind === "mag") {
    rect(ctx, x, y, 3, 6, "#1a140c");
    rect(ctx, x + 1, y + 1, 1, 4, "#8a7040");
  } else {
    rect(ctx, x, y, 3, 2, "#8a7040");
  }
}

function hatchWheel(ctx, cx, cy) {
  const ring = [
    [-3, -5], [-1, -5], [1, -5], [3, -5],
    [-5, -3], [5, -3],
    [-5, -1], [5, -1],
    [-5, 1], [5, 1],
    [-5, 3], [5, 3],
    [-3, 5], [-1, 5], [1, 5], [3, 5],
  ];
  for (const [dx, dy] of ring) rect(ctx, cx + dx, cy + dy, 2, 2, "#c5ced6");
  rect(ctx, cx - 1, cy - 4, 2, 8, "#8a96a2");
  rect(ctx, cx - 4, cy - 1, 8, 2, "#8a96a2");
  rect(ctx, cx - 2, cy - 2, 4, 4, "#2a333c");
  rect(ctx, cx - 1, cy - 1, 2, 2, "#efe2b8");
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
  const slide = seal.open ? Math.max(seal.slide || 0, 0.001) : (seal.slide || 0);
  const lift = Math.round(slide * (h - 10));

  // recessed shaft and thick hatch frame
  rect(ctx, x, top, tile, h, "#0a0d10");
  rect(ctx, x, top, 3, h, "#1c242c");
  rect(ctx, x + tile - 3, top, 3, h, "#12181e");
  rect(ctx, x, top, tile, 3, "#2a333c");
  rect(ctx, x, bot - 3, tile, 3, "#0c1014");
  rect(ctx, x + 1, top + 1, 1, h - 2, "#5a6570");
  rect(ctx, x + tile - 2, top + 2, 1, h - 3, "#080b0e");

  // hazard stripes on the jambs
  for (let y = top + 4; y < bot - 4; y += 6) {
    const on = ((y / 6) & 1) === 0;
    rect(ctx, x + 3, y, 3, 3, on ? "#c4a060" : "#1a1408");
    rect(ctx, x + tile - 6, y, 3, 3, on ? "#1a1408" : "#c4a060");
  }

  if (slide < 0.98) {
    const py = top + 4 - lift;
    const ph = h - 8;
    // sliding hatch panel
    rect(ctx, x + 6, py, tile - 12, ph, "#243038");
    rect(ctx, x + 7, py + 1, tile - 14, ph - 2, seal.locked ? "#3a2c28" : "#3a4650");
    rect(ctx, x + 7, py + 1, tile - 14, 1, "#8a96a2");
    rect(ctx, x + 7, py + 1, 1, ph - 2, "#6a7680");
    rect(ctx, x + tile - 8, py + 2, 1, ph - 3, "#1a2228");
    rect(ctx, x + 8, py + ph - 3, tile - 16, 1, "#161c22");
    // inset hatch plate
    const plateTop = py + 10;
    const plateH = Math.max(18, ph - 22);
    rect(ctx, x + 9, plateTop, tile - 18, plateH, "#1a2228");
    rect(ctx, x + 10, plateTop + 1, tile - 20, plateH - 2, "#2c3842");
    rect(ctx, x + 10, plateTop + 1, tile - 20, 1, "#6a7680");
    // bolts
    const bolts = [
      [x + 8, py + 6], [x + tile - 10, py + 6],
      [x + 8, py + ph - 8], [x + tile - 10, py + ph - 8],
    ];
    for (const [bx, by] of bolts) {
      rect(ctx, bx, by, 2, 2, "#8a96a2");
      rect(ctx, bx, by, 1, 1, "#d0d6dc");
    }
    hatchWheel(ctx, x + 16, py + Math.floor(ph / 2));
    // status lamp
    const lit = seal.locked ? "#ff4a3a" : "#5dffa0";
    const dim = seal.locked ? "#6a2020" : "#1e4a32";
    const blink = Math.sin(time * 3.1 + seal.tx) > -0.2;
    rect(ctx, x + 13, py + 5, 6, 3, "#0c1014");
    rect(ctx, x + 14, py + 6, 4, 1, blink ? lit : dim);
  } else {
    // open hatch: panel parked in the header, doorway clear
    rect(ctx, x + 6, top + 3, tile - 12, 6, "#2c3842");
    rect(ctx, x + 7, top + 4, tile - 14, 1, "#6a7680");
    rect(ctx, x + 14, top + 5, 4, 2, seal.locked ? "#6a2020" : "#3d8a58");
  }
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

const scrapSprites = new Map();

function drawScrapProp(ctx, prop, x, y) {
  const v = prop.variant || 0;
  const face = prop.face || 1;
  const key = prop.kind + ":" + v + ":" + face;
  let canvas = scrapSprites.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 52;
    const g = canvas.getContext("2d");
    g.imageSmoothingEnabled = false;
    paintScrapProp(g, { kind: prop.kind, variant: v, face }, 32, 44);
    scrapSprites.set(key, canvas);
  }
  ctx.drawImage(canvas, Math.round(x) - 32, Math.round(y) - 44);
}

function paintScrapProp(ctx, prop, x, y) {
  const v = prop.variant || 0;
  const face = prop.face || 1;
  if (prop.kind === "scrapmetal") {
    const w = 14 + (v % 3) * 3;
    rect(ctx, x - w, y - 6 - (v & 1), w * 2, 6 + (v & 1), "#1a242c");
    rect(ctx, x - w + 1, y - 5 - (v & 1), w * 2 - 2, 2, v % 2 ? "#b7c2cc" : "#84919c");
    rect(ctx, x - 4, y - 10, 9, 4, "#9aa6b0");
    rect(ctx, x + face * 6, y - 4, 5, 3, "#3a444e");
    rect(ctx, x - w + 2, y - 2, 4, 1, "#e0e6ea");
    rect(ctx, x + 2, y - 8, 2, 2, "#6a4030");
    if (v === 2) rect(ctx, x - 8, y - 14, 4, 9, "#5a6570");
    if (v === 3) rect(ctx, x + 1, y - 12, 10, 4, "#6a7680");
    return;
  }
  if (prop.kind === "pipebit") {
    const len = 22 + v * 3;
    rect(ctx, x - len / 2, y - 8, len, 7, "#1a242c");
    rect(ctx, x - len / 2 + 1, y - 7, len - 2, 3, "#a8b4be");
    rect(ctx, x - len / 2, y - 8, 4, 7, "#d5dde2");
    rect(ctx, x + len / 2 - 4, y - 8, 4, 7, "#3a444e");
    rect(ctx, x - len / 2 + 6, y - 6, 2, 2, "#5a4030");
    if (v & 1) rect(ctx, x - 3, y - 13, 5, 6, "#6a7680");
    if (v === 3) rect(ctx, x + face * 4, y - 12, 8, 3, "#4a5560");
    return;
  }
  if (prop.kind === "hullbit") {
    rect(ctx, x - 12, y - 16, 22, 15, "#1a242c");
    rect(ctx, x - 11, y - 15, 20, 3, "#9aa6b0");
    rect(ctx, x - 10, y - 11, 8, 1, "#2a343c");
    rect(ctx, x + 1, y - 10, 6, 5, "#0c1014");
    rect(ctx, x - 6, y - 6, 5, 3, "#6a4030");
    rect(ctx, x - 9, y - 14, 2, 2, "#e0e6ea");
    rect(ctx, x + 6, y - 18, 4, 10, "#4a5560");
    if (v & 1) rect(ctx, x - 14, y - 8, 4, 7, "#3a444e");
    if (v === 2) rect(ctx, x + 2, y - 4, 7, 2, "#6a4030");
    return;
  }
  if (prop.kind === "cratebit") {
    rect(ctx, x - 13, y - 12, 24, 11, "#241810");
    rect(ctx, x - 12, y - 11, 22, 9, "#7a543c");
    rect(ctx, x - 12, y - 11, 22, 2, "#c49262");
    rect(ctx, x - 5, y - 16, 12, 5, "#3a271f");
    rect(ctx, x + 4, y - 7, 6, 4, "#1c120e");
    rect(ctx, x - 9, y - 5, 4, 2, "#9aa6b0");
    rect(ctx, x - 2, y - 9, 8, 1, "#5a3d2e");
    if (v & 1) rect(ctx, x + 8, y - 10, 5, 8, "#5a3d2e");
    if (v === 2) rect(ctx, x - 14, y - 6, 4, 5, "#6a4a38");
    return;
  }
  if (prop.kind === "wirecoil") {
    rect(ctx, x - 12, y - 5, 24, 4, "#1a1410");
    rect(ctx, x - 10, y - 8, 18, 3, "#5a4030");
    rect(ctx, x - 6, y - 11, 11, 3, "#6a5040");
    rect(ctx, x + 2, y - 6, 10, 1, "#2a221c");
    rect(ctx, x - 11, y - 2, 5, 1, "#8a6848");
    rect(ctx, x + face * 8, y - 9, 2, 7, "#3a3028");
    if (v & 1) rect(ctx, x + 7, y - 14, 2, 10, "#4a382c");
    if (v === 3) rect(ctx, x - 8, y - 13, 7, 2, "#3a3028");
    return;
  }
  // Hanging cable, torn plate, or a snapped pipe under the ceiling.
  const wx = x;
  if (v === 0 || v === 3) {
    rect(ctx, wx - 3, y - 28, 5, 26, "#1c242c");
    rect(ctx, wx - 2, y - 28, 2, 26, "#7a8792");
    rect(ctx, wx - 4, y - 20, 8, 3, "#3a444e");
    rect(ctx, wx + face * 3, y - 14, 6, 2, "#2a343c");
    rect(ctx, wx - 1, y - 4, 3, 3, "#5a4030");
  } else if (v === 1) {
    rect(ctx, wx - 8, y - 24, 16, 18, "#161c22");
    rect(ctx, wx - 7, y - 23, 14, 3, "#6a7680");
    rect(ctx, wx - 4, y - 17, 6, 1, "#2a343c");
    rect(ctx, wx + 1, y - 13, 4, 5, "#0a0d10");
    rect(ctx, wx - 5, y - 9, 3, 2, "#6a4030");
    rect(ctx, wx + 4, y - 26, 2, 4, "#4a5560");
  } else if (v === 2) {
    rect(ctx, wx, y - 32, 2, 28, "#1a1410");
    rect(ctx, wx + 1, y - 32, 1, 28, "#5a4030");
    rect(ctx, wx - 4, y - 18, 9, 2, "#2a221c");
    rect(ctx, wx + face * 3, y - 12, 1, 10, "#6a5040");
    rect(ctx, wx - 2, y - 6, 5, 2, "#3a3028");
  } else {
    rect(ctx, wx - 6, y - 16, 12, 10, "#2a1c16");
    rect(ctx, wx - 5, y - 15, 10, 2, "#8a6248");
    rect(ctx, wx - 2, y - 11, 4, 4, "#1c120e");
    rect(ctx, wx + face * 4, y - 22, 2, 8, "#4a5560");
    rect(ctx, wx - 4, y - 20, 7, 2, "#3a444e");
  }
}

function killPx(ctx, x, y, w, h, c) {
  let px = Math.round(x);
  let py = Math.round(y);
  let pw = Math.round(w);
  let ph = Math.round(h);
  if (pw < 0) { px += pw; pw = -pw; }
  if (ph < 0) { py += ph; ph = -ph; }
  rect(ctx, px, py, pw, ph, c);
}

let killStamp = null;
function stampPlayer(p, cosmetics, time) {
  if (!killStamp) {
    killStamp = document.createElement("canvas");
    killStamp.width = 128;
    killStamp.height = 112;
  }
  const g = killStamp.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, killStamp.width, killStamp.height);
  g.imageSmoothingEnabled = false;
  const ox = 56;
  const oy = 96;
  drawPlayer(g, {
    ...p,
    x: ox,
    y: oy,
    moving: false,
    crouch: false,
    crumple: 0,
    lamp: true,
  }, cosmetics || { suit: "grey", visor: "amber" }, time || 0);
  return { canvas: killStamp, ox, oy };
}

function blitStamp(ctx, stamp, x, y) {
  const dx = Math.round(x) - stamp.ox;
  const dy = Math.round(y) - stamp.oy;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(stamp.canvas, dx, dy);
}

function blitRows(ctx, stamp, x, y, y0, y1) {
  const top = Math.max(0, y0 | 0);
  const bot = Math.min(stamp.canvas.height, y1 | 0);
  if (bot <= top) return;
  const dx = Math.round(x) - stamp.ox;
  const dy = Math.round(y) - stamp.oy;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(stamp.canvas, 0, top, stamp.canvas.width, bot - top, dx, dy + top, stamp.canvas.width, bot - top);
}

function goreBits(ctx, x, y, n, seed) {
  for (let i = 0; i < n; i++) {
    const h = (seed * 17 + i * 29) & 255;
    const gx = x + ((h % 21) - 10);
    const gy = y + (((h >> 3) % 13) - 6);
    killPx(ctx, gx, gy, 1 + (h & 1), 1 + ((h >> 2) & 1), i % 3 ? "#a0242c" : "#5a1014");
  }
}

function drawGutCord(ctx, x0, y0, x1, y1) {
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = Math.round(x0 + (x1 - x0) * u);
    const y = Math.round(y0 + (y1 - y0) * u + Math.sin(u * 7) * 3);
    killPx(ctx, x, y, 3, 2, i % 2 ? "#b02834" : "#6a1418");
    if (i === 2 || i === 5) killPx(ctx, x + 1, y - 2, 2, 5, "#e6dcc4");
  }
}

function drawSpine(ctx, x, y0, y1) {
  const top = Math.min(y0, y1);
  const bot = Math.max(y0, y1);
  for (let y = top; y <= bot; y += 3) {
    killPx(ctx, x, y, 3, 2, "#efe6d2");
    killPx(ctx, x + 1, y + 1, 1, 1, "#c8bba4");
  }
}

export function drawKillScene(ctx, scene) {
  const t = scene.t || 0;
  const px = Math.round(scene.px);
  const py = Math.round(scene.py);
  const mx = Math.round(scene.mx);
  const my = Math.round(scene.my);
  const face = scene.face || 1;
  ctx.imageSmoothingEnabled = false;
  const stamp = scene.player ? stampPlayer(scene.player, scene.cosmetics, scene.time) : null;
  if (scene.type === "brute") drawBruteKill(ctx, scene, t, px, py, mx, my, face, stamp);
  else if (scene.type === "splitjaw") drawJawKill(ctx, scene, t, px, py, mx, my, face, stamp);
  else if (scene.type === "leech") drawLeechKill(ctx, scene, t, px, py, mx, my, face, stamp);
}

function drawMeatArm(ctx, x0, y0, x1, y1, thick) {
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const ax = Math.round(x0 + (x1 - x0) * u);
    const ay = Math.round(y0 + (y1 - y0) * u);
    const r = Math.max(4, thick - (i > 8 ? 1 : 0));
    killPx(ctx, ax - r, ay - r + 1, r * 2, r * 2 - 1, i > 8 ? "#962028" : "#6e3c2c");
    killPx(ctx, ax - r + 1, ay - r + 2, Math.max(2, r - 1), 2, "#8e5038");
    if (i % 3 === 0) killPx(ctx, ax, ay, 2, 2, "#c43430");
  }
}

function drawBruteKill(ctx, scene, t, px, py, mx, my, face, stamp) {
  const grab = Math.min(1, t / 0.32);
  const tear = t < 0.38 ? 0 : Math.min(1, (t - 0.38) / 0.42);
  const drop = t < 1.02 ? 0 : Math.min(1, (t - 1.02) / 0.28);
  const twitch = t > 1.32 ? (Math.sin(t * 28) > 0 ? 1 : -1) : 0;
  if (scene.killer) drawMonster(ctx, scene.killer, scene.time || 0);
  if (!stamp) return;
  const waist = stamp.oy - 30;
  const shoulderX = mx + face * 16;
  const shoulderY = my - 70;
  if (tear < 0.04) {
    const lift = Math.round(grab * 6);
    const yank = Math.round(grab * 3);
    blitStamp(ctx, stamp, px - face * yank, py - lift);
    const handX = Math.round(px - face * yank);
    const handY = py - 30 - lift;
    drawMeatArm(ctx, shoulderX, shoulderY, handX, handY, 7);
    killPx(ctx, handX - 8, handY - 6, 16, 11, "#962028");
    killPx(ctx, handX - 5, handY - 3, 10, 6, "#c43430");
    killPx(ctx, handX - 9, handY + 3, 5, 6, "#6e3c2c");
    killPx(ctx, handX + 5, handY + 3, 5, 6, "#6e3c2c");
    killPx(ctx, handX - 2, handY + 1, 4, 2, "#4a1014");
    return;
  }
  const sep = Math.round(14 + tear * 42);
  const fallen = drop > 0.55;
  const pal = suitOf(scene.cosmetics && scene.cosmetics.suit);
  const legX = fallen ? px + face * 6 : px - face * Math.round(8 + tear * 12);
  const torsoX = fallen ? px + face * 58 : px + face * sep;
  const torsoY = py - Math.round((1 - drop) * (18 + tear * 10));
  if (fallen) {
    drawFallenLegs(ctx, legX, py, -face, pal, twitch);
    drawFallenTorso(ctx, torsoX, py, -face, pal, -twitch);
    drawGutCord(ctx, legX - face * 8, py - 8, torsoX - face * 22, py - 9);
    goreBits(ctx, Math.round((legX + torsoX) / 2), py - 10, 16, 5);
    killPx(ctx, Math.min(legX, torsoX) - 30, py - 4, Math.abs(torsoX - legX) + 62, 4, "#4a1014");
    killPx(ctx, px - 16, py - 6, 32, 2, "#8a1820");
  } else {
    blitRows(ctx, stamp, legX, py, waist - 1, stamp.oy + 2);
    blitRows(ctx, stamp, torsoX, torsoY, 2, waist + 2);
    killPx(ctx, legX - 9, py - 32, 18, 6, "#6a1010");
    killPx(ctx, legX - 4, py - 30, 7, 3, "#c43430");
    killPx(ctx, legX + 3, py - 31, 3, 5, "#efe6d2");
    killPx(ctx, torsoX - 9, torsoY - 31, 18, 6, "#6a1010");
    killPx(ctx, torsoX - 3, torsoY - 29, 8, 3, "#a03038");
    killPx(ctx, torsoX - 6, torsoY - 27, 4, 3, "#4a0c10");
    drawGutCord(ctx, legX + face * 3, py - 29, torsoX - face * 3, torsoY - 28);
    drawSpine(ctx, Math.round((legX + torsoX) / 2), Math.min(py - 32, torsoY - 31) - 4, Math.max(py - 32, torsoY - 31) + 10);
    goreBits(ctx, Math.round((legX + torsoX) / 2), Math.round((py - 32 + torsoY - 31) / 2), 18, 3);
  }
  const handX = fallen ? mx - face * 8 : torsoX - face * 2;
  const handY = fallen ? my - 42 : torsoY - 28;
  drawMeatArm(ctx, shoulderX, shoulderY, handX, handY, 7);
  if (!fallen) {
    killPx(ctx, handX - 8, handY - 6, 16, 10, "#c43430");
    killPx(ctx, handX - 4, handY - 2, 8, 4, "#962028");
  }
  if (tear > 0.15) {
    goreBits(ctx, px, py - 30, 16, 5);
    killPx(ctx, px - 3, py - 52, 3, 22, "#a0242c");
    killPx(ctx, px + 7, py - 40, 2, 16, "#6a1010");
    killPx(ctx, px - 12, py - 24, 4, 3, "#c43430");
    killPx(ctx, px + 10, py - 18, 3, 3, "#8a1820");
  }
}

function drawOpenJaw(ctx, hx, hy, face, open, wide) {
  const gape = Math.round((wide ? 6 : 3) + open * (wide ? 16 : 11));
  const jawW = wide ? 36 : 30;
  const left = face > 0 ? Math.round(hx) - 8 : Math.round(hx) - jawW + 8;
  const top = Math.round(hy);
  killPx(ctx, left, top - gape - 8, jawW, 8, "#6a4030");
  killPx(ctx, left + 1, top - gape - 7, jawW - 3, 2, "#c4b49a");
  killPx(ctx, left + 2, top - gape - 5, jawW - 6, 2, "#8a5840");
  killPx(ctx, left, top + gape, jawW, 8, "#5a3428");
  killPx(ctx, left + 2, top + gape + 4, jawW - 5, 2, "#8a2428");
  killPx(ctx, left + 3, top - gape, jawW - 6, gape * 2, "#140606");
  killPx(ctx, left + 5, top - gape, 3, 5, "#efe6d0");
  killPx(ctx, left + 13, top - gape + 1, 2, 5, "#d8cbb4");
  killPx(ctx, left + 21, top - gape, 3, 4, "#efe6d0");
  killPx(ctx, left + jawW - 8, top - gape + 1, 3, 5, "#d8cbb4");
  killPx(ctx, left + 6, top + gape - 4, 3, 5, "#efe6d0");
  killPx(ctx, left + 15, top + gape - 3, 2, 4, "#d8cbb4");
  killPx(ctx, left + 23, top + gape - 4, 3, 5, "#efe6d0");
  killPx(ctx, left + jawW - 9, top + gape - 3, 3, 4, "#d8cbb4");
  killPx(ctx, left + 12, top - 1, 10, 3, "#6a1010");
  killPx(ctx, left + 14, top + 1, 6, 2, "#c43430");
}

function drawJawKill(ctx, scene, t, px, py, mx, my, face, stamp) {
  const open = Math.min(1, t / 0.22);
  const shake = t > 0.62 && t < 1.78 ? (Math.sin(t * 36) > 0 ? 3 : -3) : 0;
  const lift = Math.round(scene.lift || 0);
  const engulf = t >= 0.52 && t < 1.78;
  const dropped = t >= 1.78;
  const jawX = engulf ? px + shake : dropped ? mx + face * 4 : mx + face * 10;
  const jawY = engulf ? py - 42 - lift : my - 60;
  if (stamp && !engulf && !dropped) blitStamp(ctx, stamp, px, py);
  if (scene.killer) drawMonster(ctx, { ...scene.killer, jawOpen: 4 }, scene.time || 0);
  drawOpenJaw(ctx, jawX, jawY, face, open, engulf || open > 0.7);
  if (stamp && engulf) {
    const legY = py - lift;
    blitRows(ctx, stamp, px + shake, legY, stamp.oy - 34, stamp.oy + 2);
    killPx(ctx, px + shake - 10, legY - 36, 20, 6, "#6a1010");
    killPx(ctx, px + shake - 3, legY - 34, 7, 3, "#c43430");
    killPx(ctx, px + shake + 4, legY - 33, 3, 5, "#efe6d2");
    killPx(ctx, px + shake - 8, jawY + 10, 16, 5, "#7d7869");
    killPx(ctx, px + shake - 6, legY - 18, 5, 10, "#5a574d");
    killPx(ctx, px + shake + 3, legY - 16, 5, 10, "#3f3c36");
  }
  const mouthX = jawX + face * 6;
  const mouthY = jawY + 8;
  if (t > 0.4) {
    const drip = 10 + Math.round((t * 16) % 16);
    killPx(ctx, mouthX, mouthY, 2, drip, "#a0242c");
    killPx(ctx, mouthX + face * 7, mouthY + 3, 2, Math.max(8, drip - 5), "#6a1010");
    killPx(ctx, mouthX - face * 5, mouthY + 2, 2, 8, "#c43430");
    killPx(ctx, mouthX + face * 2, mouthY + drip, 3, 2, "#4a1014");
    if (engulf) killPx(ctx, px + shake - 1, py - 8, 2, 8, "#8a1820");
  }
  if (dropped) {
    const pal = suitOf(scene.cosmetics && scene.cosmetics.suit);
    const fallX = px + face * 42;
    drawFallenLegs(ctx, fallX, py, -face, pal, 0);
    killPx(ctx, fallX - face * 24, py - 18, 10, 8, "#6a1010");
    killPx(ctx, fallX - face * 22, py - 15, 5, 4, "#efe6d2");
    killPx(ctx, fallX - 32, py - 4, 66, 4, "#4a1014");
    killPx(ctx, fallX - 14, py - 6, 30, 2, "#8a1820");
    goreBits(ctx, fallX, py - 12, 14, 9);
  }
}

function drawFallenLegs(ctx, x, y, face, pal, twitch) {
  const f = face >= 0 ? 1 : -1;
  const ox = Math.round(x) + (twitch || 0);
  const oy = Math.round(y);
  // Hip stump faces inward; boots point away so the half reads as legs on the deck.
  killPx(ctx, ox - f * 22, oy - 16, 12, 12, "#6a1010");
  killPx(ctx, ox - f * 20, oy - 14, 7, 7, "#c43430");
  killPx(ctx, ox - f * 18, oy - 12, 3, 5, "#efe6d2");
  killPx(ctx, ox - f * 16, oy - 8, 4, 3, "#4a0c10");
  killPx(ctx, ox - 10, oy - 15, 18, 8, pal.m);
  killPx(ctx, ox - 8, oy - 14, 14, 2, pal.l);
  killPx(ctx, ox - 6, oy - 9, 16, 6, pal.d);
  killPx(ctx, ox + f * 6, oy - 16, 10, 8, pal.m);
  killPx(ctx, ox + f * 8, oy - 10, 10, 6, pal.d);
  killPx(ctx, ox + f * 14, oy - 12, 12, 7, "#2a2420");
  killPx(ctx, ox + f * 16, oy - 11, 8, 2, "#4a4038");
  killPx(ctx, ox + f * 22, oy - 9, 8, 5, "#1a1614");
  killPx(ctx, ox + f * 12, oy - 6, 11, 5, "#241c18");
  killPx(ctx, ox + f * 20, oy - 5, 7, 4, "#1a1614");
  killPx(ctx, ox - f * 4, oy - 5, 14, 2, "#8a1820");
}

function drawFallenTorso(ctx, x, y, face, pal, twitch) {
  const f = face >= 0 ? 1 : -1;
  const ox = Math.round(x) + (twitch || 0);
  const oy = Math.round(y);
  // Helmet on the outer side, torn waist toward the legs.
  killPx(ctx, ox - f * 26, oy - 22, 16, 14, pal.l);
  killPx(ctx, ox - f * 24, oy - 20, 12, 8, "#16120e");
  killPx(ctx, ox - f * 22, oy - 18, 8, 3, "#e0a040");
  killPx(ctx, ox - f * 23, oy - 21, 3, 1, "#efe2b8");
  killPx(ctx, ox - f * 20, oy - 14, 6, 2, pal.d);
  killPx(ctx, ox - f * 12, oy - 20, 18, 14, pal.m);
  killPx(ctx, ox - f * 10, oy - 18, 14, 3, pal.h);
  killPx(ctx, ox - f * 8, oy - 13, 10, 2, pal.stripe || "#b57a3a");
  killPx(ctx, ox - f * 4, oy - 8, 16, 5, pal.d);
  killPx(ctx, ox - f * 2, oy - 22, 8, 6, pal.d);
  killPx(ctx, ox + f * 4, oy - 12, 8, 4, pal.m);
  killPx(ctx, ox + f * 10, oy - 18, 12, 12, "#6a1010");
  killPx(ctx, ox + f * 12, oy - 16, 7, 7, "#c43430");
  killPx(ctx, ox + f * 14, oy - 13, 3, 5, "#efe6d2");
  killPx(ctx, ox + f * 11, oy - 9, 5, 3, "#4a0c10");
  killPx(ctx, ox - 4, oy - 5, 16, 2, "#8a1820");
}

function blitSwollen(ctx, stamp, x, y, grow, rise) {
  blitStamp(ctx, stamp, x, y - rise);
  const g = Math.max(0, grow | 0);
  if (!g) return;
  const top = stamp.oy - 54;
  const bot = stamp.oy - 14;
  const dx = Math.round(x) - stamp.ox;
  const dy = Math.round(y) - stamp.oy - rise;
  ctx.imageSmoothingEnabled = false;
  for (let i = 1; i <= g; i++) {
    ctx.drawImage(stamp.canvas, stamp.ox - 14, top, 4, bot - top, dx + stamp.ox - 14 - i, dy + top, 4, bot - top);
    ctx.drawImage(stamp.canvas, stamp.ox + 8, top, 4, bot - top, dx + stamp.ox + 10 + i, dy + top, 4, bot - top);
  }
  blitRows(ctx, stamp, x, y - rise, 0, top + 1);
  blitRows(ctx, stamp, x, y - rise, bot, stamp.oy + 2);
}

function drawLeechKill(ctx, scene, t, px, py, mx, my, face, stamp) {
  const pulse = Math.sin(t * 16);
  const swellT = t < 0.2 ? 0 : Math.min(1, (t - 0.2) / 0.7);
  const grow = t < 1.02 ? Math.round(swellT * 22 + (pulse > 0 ? 5 : 0)) : 0;
  const rise = t >= 0.2 && t < 1.02 && pulse > 0 ? 3 : 0;
  const pal = suitOf(scene.cosmetics && scene.cosmetics.suit);
  if (t < 1.02) {
    if (stamp) {
      if (grow > 0) blitSwollen(ctx, stamp, px, py, grow, rise);
      else blitStamp(ctx, stamp, px, py);
    }
    if (scene.killer) {
      drawMonster(ctx, { ...scene.killer, x: mx, y: my - 2 }, scene.time || 0);
    }
    if (grow > 0) {
      // Side bulges sit outside the leech so the swell stays readable.
      killPx(ctx, px - 28 - grow, py - 52 - rise, 18, 26, pal.m);
      killPx(ctx, px - 26 - grow, py - 50 - rise, 10, 6, pal.h);
      killPx(ctx, px + 12 + grow, py - 52 - rise, 18, 26, pal.l);
      killPx(ctx, px + 16 + grow, py - 46 - rise, 10, 12, pal.m);
      killPx(ctx, px - 30 - grow, py - 38 - rise, 10, 14, pal.d);
      killPx(ctx, px + 22 + grow, py - 36 - rise, 10, 14, pal.d);
      killPx(ctx, px - 32 - grow, py - 44 - rise, 7, 10, "#8a2030");
      killPx(ctx, px + 26 + grow, py - 42 - rise, 7, 10, "#6a1010");
      killPx(ctx, px - 10, py - 30 - rise, 20, 3, "#c43430");
      killPx(ctx, px - 6, py - 54 - rise, 12, 3, "#a03038");
      killPx(ctx, px - 14, py - 26 - rise, 28, 2, "#6a1010");
      killPx(ctx, px - 22 - grow, py - 34 - rise, 4, 8, "#c43430");
      killPx(ctx, px + 20 + grow, py - 32 - rise, 4, 8, "#a03038");
    }
    killPx(ctx, px - 8, py - 44, 16, 10, "#643440");
    killPx(ctx, px - 4, py - 40, 8, 4, "#a03038");
    killPx(ctx, px - 10, py - 36, 5, 3, "#3c2028");
    killPx(ctx, px + 6, py - 36, 5, 3, "#3c2028");
    return;
  }
  if (scene.killer) drawMonster(ctx, scene.killer, scene.time || 0);
  const chunks = [
    [-30, -7, 13, 7], [-16, -17, 14, 8], [-2, -12, 12, 7], [14, -9, 12, 6],
    [-24, -24, 10, 6], [10, -22, 10, 6], [-10, -5, 12, 6], [24, -16, 9, 5],
    [-32, -15, 9, 5], [18, -22, 8, 5], [-12, -27, 8, 5], [2, -18, 9, 5],
    [-18, -9, 8, 4], [12, -4, 10, 4], [-4, -14, 7, 4], [22, -7, 8, 4],
    [-26, -20, 7, 4], [8, -9, 8, 4], [-8, -21, 6, 4], [16, -12, 7, 4],
  ];
  killPx(ctx, px - 38, py - 5, 78, 5, "#4a1014");
  killPx(ctx, px - 22, py - 7, 40, 3, "#8a1820");
  killPx(ctx, px - 42, py - 34, 4, 28, "#6a1010");
  killPx(ctx, px + 38, py - 30, 4, 24, "#5a1418");
  killPx(ctx, px - 40, py - 22, 8, 4, "#8a2030");
  killPx(ctx, px + 36, py - 18, 8, 4, "#a03038");
  killPx(ctx, px - 36, py - 48, 3, 16, "#6a1010");
  killPx(ctx, px + 34, py - 44, 3, 14, "#5a1418");
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    killPx(ctx, px + c[0], py + c[1], c[2], c[3], i % 3 === 0 ? "#8a2030" : i % 3 === 1 ? "#5a1418" : "#a03038");
    if (i % 2 === 0) killPx(ctx, px + c[0] + 1, py + c[1] + 1, 2, 1, "#c45048");
  }
  killPx(ctx, px - 28, py - 12, 14, 6, pal.m);
  killPx(ctx, px - 27, py - 11, 12, 2, pal.h);
  killPx(ctx, px + 16, py - 10, 13, 5, pal.l);
  killPx(ctx, px + 4, py - 4, 10, 3, pal.d);
  killPx(ctx, px - 8, py - 26, 14, 10, pal.l);
  killPx(ctx, px - 6, py - 23, 10, 3, "#e0a040");
  killPx(ctx, px - 5, py - 25, 3, 1, "#efe2b8");
  killPx(ctx, px + 14, py - 26, 7, 3, "#e0d2bc");
  killPx(ctx, px - 14, py - 9, 9, 4, "#2a2420");
  killPx(ctx, px + 8, py - 14, 8, 4, "#2b2f36");
  killPx(ctx, px - 2, py - 18, 6, 3, "#3a444e");
  goreBits(ctx, px, py - 14, 16, 11);
}

export { rect, px };
