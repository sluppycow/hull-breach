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
  grey: { d: "#2c343c", m: "#46525c", l: "#62707c", h: "#84919c", s: "#1a2026", p: "#262e36", t: "#b8843a", b: "#222830", k: "#101418", led: "#c4923e", stripe: null },
  orange: { d: "#5c4032", m: "#765444", l: "#90705a", h: "#a88870", s: "#34241c", p: "#443e32", t: "#8a4a28", b: "#2a1e18", k: "#140e0c", led: "#c4923e", stripe: "#8a4a28" },
  hazmat: { d: "#565432", m: "#6e6c46", l: "#86845c", h: "#9e9c74", s: "#343220", p: "#3a3826", t: "#3a3a28", b: "#282618", k: "#12110c", led: "#c4923e", stripe: "#3a3a28" },
  black: { d: "#1c2228", m: "#2c343c", l: "#404a54", h: "#5c6872", s: "#12161a", p: "#181e24", t: "#4aa8b4", b: "#161a1e", k: "#0b0d10", led: "#7a181e", stripe: null },
  bio: { d: "#545c54", m: "#6c746a", l: "#848c80", h: "#9ca498", s: "#343a34", p: "#444c44", t: "#3a5a54", b: "#2c322c", k: "#141814", led: "#c4923e", stripe: "#3a5a54" },
};

export const VISOR_PAL = {
  amber: "#c4923e",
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

function rot(px, py, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [px * c - py * s, px * s + py * c];
}

function stampRotated(dst, src, px, py, dx, dy, ang) {
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const corners = [[-px, -py], [src.w - px, -py], [-px, src.h - py], [src.w - px, src.h - py]];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [lx, ly] of corners) {
    const rx = dx + lx * cos - ly * sin;
    const ry = dy + lx * sin + ly * cos;
    minX = Math.min(minX, rx); minY = Math.min(minY, ry);
    maxX = Math.max(maxX, rx); maxY = Math.max(maxY, ry);
  }
  minX = Math.floor(minX) - 1;
  minY = Math.floor(minY) - 1;
  maxX = Math.ceil(maxX) + 1;
  maxY = Math.ceil(maxY) + 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const wx = x + 0.5 - dx;
      const wy = y + 0.5 - dy;
      const sx = Math.round(wx * cos + wy * sin + px);
      const sy = Math.round(-wx * sin + wy * cos + py);
      if (sx < 0 || sy < 0 || sx >= src.w || sy >= src.h) continue;
      const i = (sy * src.w + sx) * 4;
      if (src.data[i + 3] < 20) continue;
      put(dst, x, y, [src.data[i], src.data[i + 1], src.data[i + 2]]);
    }
  }
}

const gunCache = new Map();
function gunBuffer(id) {
  if (gunCache.has(id)) return gunCache.get(id);
  const len = GUN_LEN[id] || 20;
  const w = len + 16;
  const h = 24;
  const buf = makeBuf(w, h);
  const steel = ["#141a20", "#343e48", "#5c6a76", "#9aa6b0"];
  const dark = ["#0c1014", "#1c242c", "#2c3640", "#46525c"];
  const rust = ["#2c1e18", "#4a3428", "#6a4c3a", "#866450"];
  const y = 10;
  const lightX = id === "pistol" ? 16 : Math.max(18, len - 6);
  if (id === "pistol") {
    poly(buf, [[2, y - 2], [15, y - 3], [18, y - 1], [17, y + 2], [3, y + 2]], steel);
    poly(buf, [[6, y - 5], [13, y - 5], [13, y - 3], [6, y - 3]], dark);
    poly(buf, [[5, y + 2], [10, y + 2], [9, y + 9], [4, y + 9]], dark);
    poly(buf, [[17, y - 2], [22, y - 2], [23, y], [22, y + 2], [17, y + 2]], steel);
    put(buf, 21, y - 1, "#c5d0d8");
    put(buf, 12, y - 4, "#8a96a0");
    put(buf, 8, y, "#c9a05a");
  } else if (id === "shotgun") {
    poly(buf, [[1, y - 2], [9, y - 4], [11, y + 4], [1, y + 5]], rust);
    poly(buf, [[9, y - 3], [28, y - 3], [30, y + 1], [9, y + 2]], steel);
    poly(buf, [[12, y + 2], [26, y + 2], [25, y + 5], [13, y + 5]], rust);
    poly(buf, [[14, y + 5], [19, y + 5], [18, y + 10], [13, y + 10]], dark);
    for (let i = 12; i < 26; i += 3) put(buf, i, y - 4, "#8b98a2");
    poly(buf, [[29, y - 2], [36, y - 2], [37, y], [36, y + 2], [29, y + 2]], steel);
    put(buf, 35, y - 1, "#d5dee4");
    put(buf, 20, y - 1, "#c9a05a");
  } else if (id === "smg") {
    poly(buf, [[1, y - 2], [8, y - 4], [10, y + 3], [2, y + 4]], dark);
    poly(buf, [[8, y - 3], [22, y - 3], [24, y + 1], [8, y + 2]], steel);
    poly(buf, [[11, y - 6], [20, y - 6], [20, y - 3], [11, y - 3]], dark);
    put(buf, 18, y - 5, "#7ec8c4");
    poly(buf, [[12, y + 2], [16, y + 2], [15, y + 9], [11, y + 9]], dark);
    poly(buf, [[23, y - 2], [28, y - 2], [29, y], [28, y + 2], [23, y + 2]], steel);
    put(buf, 27, y - 1, "#e0c890");
    put(buf, 16, y, "#93a0ab");
  } else if (id === "rail") {
    poly(buf, [[1, y - 2], [9, y - 5], [11, y + 4], [2, y + 4]], dark);
    poly(buf, [[9, y - 3], [36, y - 3], [38, y + 1], [9, y + 2]], steel);
    poly(buf, [[14, y - 7], [32, y - 7], [32, y - 3], [14, y - 3]], ["#1c3038", "#345864", "#4e7884", "#86a8b2"]);
    for (let i = 15; i < 32; i += 3) put(buf, i, y - 6, "#b7c8d0");
    poly(buf, [[16, y + 2], [21, y + 2], [20, y + 9], [15, y + 9]], dark);
    poly(buf, [[37, y - 2], [44, y - 2], [45, y], [44, y + 2], [37, y + 2]], steel);
    put(buf, 43, y - 1, "#d5e4ea");
    put(buf, 22, y, "#c9a05a");
  } else {
    poly(buf, [[1, y - 2], [8, y - 4], [10, y + 4], [1, y + 5]], dark);
    poly(buf, [[8, y - 3], [32, y - 3], [34, y + 1], [8, y + 2]], steel);
    poly(buf, [[12, y - 6], [28, y - 6], [28, y - 3], [12, y - 3]], dark);
    for (let i = 13; i < 28; i += 2) put(buf, i, y - 5, "#a8b4be");
    poly(buf, [[18, y - 8], [24, y - 8], [24, y - 6], [18, y - 6]], dark);
    put(buf, 22, y - 7, "#d7b56a");
    poly(buf, [[14, y + 2], [19, y + 2], [18, y + 10], [13, y + 10]], dark);
    poly(buf, [[33, y - 2], [40, y - 2], [41, y], [40, y + 2], [33, y + 2]], steel);
    put(buf, 39, y - 1, "#e4edf2");
    put(buf, 24, y, "#c9a05a");
    put(buf, 28, y - 1, "#8b98a2");
  }
  // under-barrel tactical light
  poly(buf, [[lightX, y + 2], [lightX + 5, y + 2], [lightX + 5, y + 5], [lightX, y + 5]], dark);
  put(buf, lightX + 4, y + 3, "#efe2b8");
  put(buf, lightX + 3, y + 3, "#c9a05a");
  outline(buf);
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

const helmetCache = new Map();
function helmetBuffer(pal, visor) {
  const key = [pal.d, pal.m, pal.l, pal.h, pal.k, pal.s, visor].join(":");
  const hit = helmetCache.get(key);
  if (hit) return hit;
  const buf = makeBuf(17, 14);
  const ink = "#0b0d10";
  const shell = pal.d;
  const mid = pal.m;
  const lit = pal.l;
  const dark = pal.k;
  const ear = pal.s;
  // Angular EVA combat helmet: flat crown, hard rear, low brow, recessed visor, chin seal.
  const rows = [
    ".................",
    "......########...",
    ".....##########..",
    "....##LLLLLLLL#..",
    "....##EELLLBBBB#.",
    "....##EEHrrVVVV#.",
    "....##EEHrrVVVV#.",
    "....##HHHrrCCCC#.",
    ".....##HrrCCCC#..",
    "......#rnnnn##...",
    ".......######....",
    "........####.....",
  ];
  const paint = {
    "#": ink,
    H: shell,
    L: mid,
    B: lit,
    V: "#07090c",
    C: dark,
    E: ear,
    n: mid,
    r: "#0b0d10",
  };
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < 17; x++) {
      const ch = rows[y][x];
      if (ch === ".") continue;
      put(buf, x, y + 1, paint[ch] || shell);
    }
  }
  // brow shelf, visor glint, respirator vents, comms rivet
  put(buf, 12, 4, lit);
  put(buf, 14, 5, visor);
  put(buf, 13, 6, "#12161a");
  put(buf, 11, 8, pal.s);
  put(buf, 13, 8, pal.s);
  put(buf, 6, 5, pal.m);
  put(buf, 7, 6, pal.d);
  put(buf, 9, 3, lit);
  helmetCache.set(key, buf);
  return buf;
}

function drawSpecialist(p, cosmetics, time) {
  const pal = suitOf(cosmetics.suit);
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const crouch = !!p.crouch;
  const limp = p.hp < p.maxHp * 0.38;
  const dead = (p.crumple || 0) > 0;
  const crumple = Math.min(1, p.crumple || 0);
  const moving = !!p.moving && !dead;
  const phase = p.walk || 0;
  const face = p.face || 1;
  let pitch = localPitch(p.aim || 0, face);
  pitch = Math.max(-0.95, Math.min(1.02, pitch));
  if (dead) pitch = 0.85 * crumple;
  const tuck = Math.max(0, Math.min(0.78, p.gunTuck || 0));

  const buf = makeBuf(156, 108);
  const ox = 52;
  const feet = 100;
  const suit = [pal.k, pal.s, pal.d, pal.m];
  const rearSuit = [pal.k, pal.k, pal.s, pal.d];
  const bob = moving ? Math.abs(Math.sin(phase)) * 1.1 : Math.sin(time * 2.2) * 0.3;
  const lean = 2.4 + pitch * 3.6 + (moving ? Math.sin(phase) * 0.45 : 0) + (p.recoil || 0) * 0.35 - tuck * 1.4;
  const hipY = feet - (crouch ? 17 : 22) + bob + crumple * 12;
  const chestY = hipY - (crouch ? 12 : 16) + crumple * 8 + pitch * 1.8;
  const hipX = ox + lean * 0.18;
  const chestX = ox + lean;

  const stride = moving ? (limp ? 4 : 6) : 0;
  const backpedal = !!p.backpedal;
  function foot(ph, planted) {
    const swing = moving ? Math.sin(ph) * stride * (backpedal ? -1 : 1) : 0;
    const lift = moving ? Math.max(0, Math.sin(ph)) * (limp && planted < 0 ? 1.2 : 2.4) : 0;
    return { x: hipX + planted + swing, y: feet - lift };
  }
  const farFoot = foot(phase + Math.PI, crouch ? -6 : -8);
  const nearFoot = foot(phase, crouch ? 8 : 11);
  if (crouch && !dead) {
    farFoot.y = feet;
    nearFoot.y = feet;
  }
  if (dead) {
    farFoot.x = ox - 12; farFoot.y = feet;
    nearFoot.x = ox + 14; nearFoot.y = feet;
  }
  const thigh = crouch ? 12 : 13;
  const shin = crouch ? 12 : 13;
  const farKnee = solveIK(hipX - 2, hipY + 1, farFoot.x, farFoot.y - 4, thigh, shin, 1);
  const nearKnee = solveIK(hipX + 2, hipY + 1, nearFoot.x, nearFoot.y - 4, thigh, shin, -1);

  function bootAt(foot, near) {
    const x = Math.round(foot.x);
    const y = Math.round(foot.y);
    box(buf, x - 5, y - 6, near ? 12 : 11, 5, pal.b);
    box(buf, x - 4, y - 7, near ? 8 : 7, 2, pal.d);
    box(buf, x - 6, y - 1, near ? 14 : 13, 1, "#0b0d10");
    box(buf, x - 4, y - 3, near ? 9 : 8, 1, pal.k);
    put(buf, x + (near ? 6 : 5), y - 4, pal.l);
    put(buf, x + (near ? 5 : 4), y - 5, pal.m);
    put(buf, x - 3, y - 2, pal.s);
  }
  function kneePad(knee, near) {
    const x = Math.round(knee.x);
    const y = Math.round(knee.y);
    box(buf, x - 3, y - 2, near ? 7 : 6, 5, "#0b0d10");
    box(buf, x - 2, y - 1, near ? 5 : 4, 3, pal.l);
    put(buf, x, y - 1, pal.h);
    put(buf, x + 1, y, pal.m);
  }
  function thighPlate(hip, knee, near) {
    const x = Math.round((hip.x + knee.x) * 0.5);
    const y = Math.round((hip.y + knee.y) * 0.5);
    box(buf, x - 3, y - 2, near ? 7 : 6, 5, pal.d);
    box(buf, x - 2, y - 1, near ? 4 : 3, 2, pal.m);
    put(buf, x + 1, y, pal.l);
  }

  capsule(buf, hipX - 2, hipY + 1, farKnee.x, farKnee.y, 3.15, rearSuit);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 4, 2.7, rearSuit);
  thighPlate({ x: hipX - 2, y: hipY + 1 }, farKnee, false);
  bootAt(farFoot, false);

  box(buf, chestX - 13, chestY + 2, 6, 13, pal.k);
  box(buf, chestX - 12, chestY + 3, 4, 11, pal.p);
  put(buf, Math.round(chestX - 10), Math.round(chestY + 5), pal.l);
  put(buf, Math.round(chestX - 10), Math.round(chestY + 8), pal.s);
  put(buf, Math.round(chestX - 10), Math.round(chestY + 11), (time % 2.4) < 0.16 ? "#efe2b8" : pal.led);

  capsule(buf, hipX + 2, hipY + 1, nearKnee.x, nearKnee.y, 3.35, suit);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 4, 2.85, suit);
  thighPlate({ x: hipX + 2, y: hipY + 1 }, nearKnee, true);
  bootAt(nearFoot, true);

  // filled armored waist, belt line, and hips — no gap under the carrier
  box(buf, chestX - 6, chestY + 7, 13, Math.max(8, Math.round(hipY - chestY - 2)), pal.s);
  box(buf, chestX - 5, chestY + 8, 11, Math.max(6, Math.round(hipY - chestY - 4)), pal.d);
  box(buf, hipX - 7, hipY - 2, 15, 7, pal.m);
  box(buf, hipX - 6, hipY - 1, 13, 4, pal.d);
  put(buf, Math.round(hipX - 4), Math.round(hipY + 2), pal.s);
  put(buf, Math.round(hipX + 4), Math.round(hipY + 3), pal.k);

  const neckX = chestX + 1;
  const neckY = chestY - 2 + pitch * 0.6;
  box(buf, neckX - 2, neckY + 2, 5, 4, pal.s);
  box(buf, neckX - 1, neckY + 3, 3, 2, pal.d);

  const shoulderX = chestX + 5;
  const shoulderY = chestY + 5 + pitch * 2.4;
  const kick = (p.recoil || 0) * 0.9;
  const gripDist = (8.5 - kick) * (1 - tuck * 0.58);
  const guardDist = ((p.gun === "pistol" ? 13 : 17) - kick) * (1 - tuck * 0.64);
  const handX = shoulderX + Math.cos(pitch) * gripDist;
  const handY = shoulderY + Math.sin(pitch) * gripDist + 1.5 + (dead ? crumple * 10 : 0);
  const supportX = shoulderX + Math.cos(pitch) * guardDist;
  const supportY = shoulderY + Math.sin(pitch) * guardDist + 3.2 + (dead ? crumple * 10 : 0);
  const rearElbow = solveIK(shoulderX - 4, shoulderY + 3, handX, handY, 8, 8, 1);
  const frontElbow = solveIK(shoulderX + 2, shoulderY + 2, supportX, supportY + 1, 9, 9, -1);
  capsule(buf, shoulderX - 4, shoulderY + 3, rearElbow.x, rearElbow.y, 2.15, rearSuit);
  capsule(buf, rearElbow.x, rearElbow.y, handX, handY, 1.9, rearSuit);
  capsule(buf, shoulderX + 2, shoulderY + 2, frontElbow.x, frontElbow.y, 2.2, suit);
  capsule(buf, frontElbow.x, frontElbow.y, supportX, supportY, 1.95, suit);
  box(buf, handX - 2, handY - 1, 4, 3, pal.d);
  box(buf, supportX - 2, supportY - 1, 4, 3, pal.m);

  outline(buf);
  bootAt(farFoot, false);
  bootAt(nearFoot, true);
  kneePad(farKnee, false);
  kneePad(nearKnee, true);

  const plateTop = Math.round(chestY + 1);
  const plateBot = Math.round(hipY - 2);
  box(buf, chestX - 5, plateTop, 11, 1, "#0b0d10");
  box(buf, chestX - 6, plateTop + 1, 1, Math.max(4, plateBot - plateTop - 1), "#0b0d10");
  box(buf, chestX + 6, plateTop + 1, 1, Math.max(4, plateBot - plateTop - 1), "#0b0d10");
  box(buf, chestX - 5, plateTop + 1, 11, Math.max(6, plateBot - plateTop - 1), pal.m);
  box(buf, chestX - 4, plateTop + 1, 6, 2, pal.l);
  put(buf, Math.round(chestX + 3), plateTop + 2, pal.h);
  put(buf, Math.round(chestX - 3), plateTop + 2, pal.h);
  box(buf, chestX - 5, plateTop + 4, 11, 1, pal.d);
  box(buf, chestX - 4, plateTop + 6, 4, 4, pal.s);
  box(buf, chestX + 1, plateTop + 6, 4, 4, pal.s);
  put(buf, Math.round(chestX - 2), plateTop + 7, pal.d);
  put(buf, Math.round(chestX + 3), plateTop + 7, pal.d);
  box(buf, chestX - 4, plateBot, 9, 1, "#0b0d10");
  if (pal.stripe) box(buf, chestX - 3, plateTop + 4, 7, 1, pal.stripe);
  if (p.hp < p.maxHp * 0.5) {
    put(buf, Math.round(chestX + 4), plateTop + 8, PAL.blood);
    put(buf, Math.round(chestX + 4), plateTop + 10, PAL.bloodDeep);
  }

  box(buf, hipX - 6, hipY - 1, 13, 3, pal.k);
  box(buf, hipX - 5, hipY - 1, 11, 1, pal.d);
  put(buf, Math.round(hipX), Math.round(hipY), pal.h);
  box(buf, hipX + 4, hipY + 1, 4, 4, pal.m);
  box(buf, hipX - 8, hipY + 1, 4, 4, pal.d);
  put(buf, Math.round(hipX + 5), Math.round(hipY + 2), pal.l);
  put(buf, Math.round(hipX - 6), Math.round(hipY + 2), pal.m);

  box(buf, chestX - 9, chestY + 1, 5, 4, "#0b0d10");
  box(buf, chestX - 8, chestY + 1, 4, 3, pal.l);
  put(buf, Math.round(chestX - 7), Math.round(chestY + 1), pal.h);
  box(buf, chestX + 4, chestY, 6, 4, "#0b0d10");
  box(buf, chestX + 4, chestY + 1, 5, 3, pal.l);
  put(buf, Math.round(chestX + 6), Math.round(chestY + 1), pal.h);
  put(buf, Math.round(chestX + 8), Math.round(chestY + 2), pal.d);

  const helmX = neckX + 1 + pitch * 1.6;
  const helmY = neckY - 6 + pitch * 5.4;
  stampRotated(buf, helmetBuffer(pal, visor), 8, 7, helmX, helmY, 0);
  return { canvas: bufCanvas(buf), ox, oy: feet, pitch, handX, handY, supportX, supportY };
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
  const walkKey = p.moving ? Math.round((((p.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 3) : 0;
  const led = (time % 2.4) < 0.16 ? 1 : 0;
  const key = ["p10", cosmetics.suit, cosmetics.visor, p.gun || "pistol", pitchKey, walkKey, p.crouch ? 1 : 0, p.moving ? 1 : 0, p.backpedal ? 1 : 0, p.hp < p.maxHp * 0.38 ? 1 : 0, p.hp < p.maxHp * 0.5 ? 1 : 0, Math.round((p.recoil || 0) * 2), Math.round((p.crumple || 0) * 6), Math.round((p.gunTuck || 0) * 8), led].join(":");
  const built = cachedPose(key, () => drawSpecialist(p, cosmetics, time));
  const dx = Math.round(p.x) - (face > 0 ? built.ox : built.canvas.width - built.ox);
  const dy = Math.round(p.y) - built.oy;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(Math.round(p.x) - 12, Math.round(p.y) - 1, 26, 2);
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
    glove(handX - Math.sin(aim) * 1, handY + Math.cos(aim) * 2, false);
    glove(supportX, supportY + 1, true);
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
  const walkKey = Math.round((((m.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 2);
  const jawKey = Math.sin(time * 4.2 + (m.id || 0)) > 0 ? 1 : 0;
  const twitchKey = Math.sin(time * 9 + (m.id || 0)) > 0.72 ? 1 : 0;
  const cacheKey = ["h7", walkKey, jawKey, twitchKey, Math.round((m.crumple || 0) * 5)].join(":");
  const cached = poseCache.get(cacheKey);
  if (cached) {
    const dx = Math.round(m.x) - (face > 0 ? cached.ox : cached.canvas.width - cached.ox);
    blit(ctx, cached.canvas, dx, Math.round(m.y) - cached.oy, face < 0);
    return;
  }
  const dead = (m.crumple || 0) > 0;
  const crumple = Math.min(1, m.crumple || 0);
  const phase = m.walk || 0;
  const twitch = Math.sin(time * 9 + (m.id || 0)) > 0.72 ? 2 : 0;
  const jaw = 3 + (Math.sin(time * 4.2 + (m.id || 0)) > 0 ? 3 : 0);
  const buf = makeBuf(124, 92);
  const flesh = ["#241c18", "#3a2e26", "#524438", "#6a5848"];
  const rag = ["#0c0a09", "#1a1614", "#2c2824", "#403a34"];
  const bone = ["#4a443c", "#6a6256", "#8a8070", "#b0a690"];
  const gore = ["#2a0c10", "#4c1014", "#6a181c", "#7a2428"];
  const ox = 46;
  const feet = 88;
  const step = Math.sin(phase);
  const hipY = feet - 26 + crumple * 12;
  const chestY = hipY - 16 + crumple * 6;
  const headX = ox + 15 + twitch;
  const headY = chestY - 15 + crumple * 8;

  const farFoot = { x: ox - 14 - step * 4, y: feet - Math.max(0, -step) * 2 };
  const nearFoot = { x: ox + 16 + step * 4, y: feet - Math.max(0, step) * 3 };
  if (dead) { farFoot.x = ox - 18; nearFoot.x = ox + 20; farFoot.y = feet; nearFoot.y = feet; }
  const farKnee = solveIK(ox - 4, hipY, farFoot.x, farFoot.y - 2, 13, 14, 1);
  const nearKnee = solveIK(ox + 4, hipY, nearFoot.x, nearFoot.y - 2, 13, 13, -1);
  capsule(buf, ox - 4, hipY, farKnee.x, farKnee.y, 3.5, flesh);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 1, 2.8, flesh);
  ellipse(buf, farFoot.x, farFoot.y - 1, 5.2, 2.2, flesh);
  capsule(buf, ox + 4, hipY, nearKnee.x, nearKnee.y, 3.7, flesh);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 1, 2.9, flesh);
  ellipse(buf, nearFoot.x + 1, nearFoot.y - 1, 5.4, 2.3, flesh);
  put(buf, Math.round(farKnee.x), Math.round(farKnee.y), bone[2]);
  put(buf, Math.round(nearKnee.x), Math.round(nearKnee.y), bone[2]);
  put(buf, Math.round(farKnee.x + 1), Math.round(farKnee.y + 1), gore[1]);

  ellipse(buf, ox - 8, chestY + 2, 7, 6, flesh);
  ellipse(buf, ox + 8, chestY + 1, 7.5, 6.2, flesh);
  ellipse(buf, ox + 1, chestY + 8, 11, 12, flesh);
  ellipse(buf, ox + 2, hipY - 1, 9, 7, flesh);
  poly(buf, [
    [ox - 2, chestY + 3], [ox + 8, chestY + 2], [ox + 7, hipY + 1], [ox - 1, hipY + 2],
  ], gore);

  for (let i = 0; i < 5; i++) {
    const y = chestY + 2 + i * 2.6;
    capsule(buf, ox - 1, y, ox + 9, y + 0.5, 0.85, bone);
    put(buf, Math.round(ox + 8), Math.round(y), gore[2]);
  }
  capsule(buf, ox + 4, chestY + 2, ox + 5, hipY, 1.1, gore);

  capsule(buf, ox - 8, chestY + 4, ox - 13, hipY + 10, 2.1, rag);
  capsule(buf, ox + 8, chestY + 5, ox + 12, hipY + 8, 1.9, rag);
  capsule(buf, ox - 5, hipY + 3, ox - 10, feet - 12, 1.7, rag);
  capsule(buf, ox + 3, hipY + 3, ox + 2, feet - 14, 1.6, rag);
  put(buf, Math.round(ox - 11), Math.round(hipY + 8), rag[3]);

  const armSwing = Math.sin(phase) * 3;
  capsule(buf, ox - 8, chestY + 3, ox - 16, chestY + 16 + armSwing, 2.9, flesh);
  capsule(buf, ox - 16, chestY + 16 + armSwing, ox - 22, feet - 14, 2.4, flesh);
  put(buf, Math.round(ox - 25), feet - 13, bone[3]);
  put(buf, Math.round(ox - 23), feet - 10, bone[2]);
  put(buf, Math.round(ox - 26), feet - 9, bone[3]);
  capsule(buf, ox + 9, chestY + 2, ox + 20, chestY + 14 - armSwing, 2.8, flesh);
  capsule(buf, ox + 20, chestY + 14 - armSwing, ox + 27, feet - 18, 2.3, flesh);
  put(buf, Math.round(ox + 30), feet - 17, bone[3]);
  put(buf, Math.round(ox + 28), feet - 14, bone[2]);
  put(buf, Math.round(ox + 31), feet - 13, bone[3]);

  capsule(buf, ox + 4, chestY - 1, headX - 1, headY + 6, 3.3, flesh);
  ellipse(buf, headX + 1, headY, 7.2, 6.4, bone);
  put(buf, Math.round(headX + 1), Math.round(headY - 2), "#070605");
  put(buf, Math.round(headX + 2), Math.round(headY - 2), "#070605");
  put(buf, Math.round(headX + 1), Math.round(headY - 1), "#100e0c");
  put(buf, Math.round(headX + 2), Math.round(headY - 1), "#070605");
  put(buf, Math.round(headX + 5), Math.round(headY - 2), "#070605");
  put(buf, Math.round(headX + 6), Math.round(headY - 1), "#070605");
  put(buf, Math.round(headX + 5), Math.round(headY - 1), "#100e0c");
  capsule(buf, headX + 1, headY + 3, headX + 9, headY + jaw + 2, 1.8, flesh);
  capsule(buf, headX + 2, headY + 4, headX + 8, headY + jaw + 3, 1.1, gore);
  put(buf, Math.round(headX + 4), Math.round(headY + 4), "#070605");
  put(buf, Math.round(headX + 6), Math.round(headY + jaw + 2), gore[3]);
  put(buf, Math.round(headX - 2), Math.round(headY - 3), gore[1]);
  for (let y = Math.round(chestY); y < Math.round(hipY + 8); y++) {
    for (let x = ox - 12; x < ox + 14; x++) {
      if (alphaAt(buf, x, y) < 20) continue;
      if (((x * 5 + y * 3) & 7) === 0) put(buf, x, y, flesh[0]);
    }
  }

  outline(buf);
  const canvas = bufCanvas(buf);
  poseCache.set(cacheKey, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

function drawSkitterer(ctx, m, time) {
  const face = m.face || 1;
  const frozen = !!m.frozen;
  const walkKey = frozen ? 0 : Math.round((((m.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 2);
  const mandKey = Math.sin(time * 8) > 0 ? 1 : 0;
  const skKey = ["s6", walkKey, mandKey, m.ceil ? 1 : 0, frozen ? 1 : 0, Math.round((m.crumple || 0) * 4)].join(":");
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
  const phase = frozen ? 0.15 : (m.walk || 0);
  const buf = makeBuf(148, 78);
  const bone = ["#5a5348", "#7a7164", "#9a8e7c", "#c2b6a2"];
  const shell = ["#1c1916", "#342e28", "#4a433c", "#625a50"];
  const bruise = ["#241c20", "#3a2c32", "#524044", "#685458"];
  const ox = 64;
  const feet = 74;
  const bodyY = (m.ceil ? 20 : 24) + crumple * 8;

  ellipse(buf, ox - 16, bodyY + 2, 16, 9, shell);
  ellipse(buf, ox + 2, bodyY, 15, 10, shell);
  ellipse(buf, ox - 6, bodyY + 4, 12, 6, bruise);
  capsule(buf, ox - 26, bodyY + 2, ox + 16, bodyY - 1, 7.4, shell);
  capsule(buf, ox - 18, bodyY + 4, ox + 12, bodyY + 2, 3.6, bruise);
  for (let i = 0; i < 8; i++) {
    const x = ox - 22 + i * 4.6;
    const y = bodyY - 7 + Math.sin(i * 0.8) * 0.6;
    capsule(buf, x, y, x + 0.4, y + 7, 1.15, bone);
    put(buf, Math.round(x), Math.round(y - 4), bone[3]);
    put(buf, Math.round(x + 1), Math.round(y - 5), bone[2]);
  }
  for (let y = Math.round(bodyY - 10); y < Math.round(bodyY + 12); y++) {
    for (let x = ox - 30; x < ox + 20; x++) {
      if (alphaAt(buf, x, y) < 20) continue;
      if (((x * 7 + y * 5) & 7) === 0) put(buf, x, y, shell[0]);
    }
  }

  const legs = [
    [-22, -1, 0.0, 0], [-15, 1, 0.7, 0], [-8, -1, 1.4, 0], [-1, 1, 2.1, 0],
    [6, -1, 2.8, 1], [13, 1, 3.5, 1], [19, -1, 4.2, 1],
  ];
  legs.forEach((leg) => {
    const swing = frozen || dead ? 0 : Math.sin(phase * 2.4 + leg[2]);
    const raised = leg[3] && !dead;
    const lift = frozen || dead ? (raised ? 8 : 0) : Math.max(0, Math.sin(phase * 2.4 + leg[2])) * 5 + (raised ? 7 : 0);
    const hipX = ox + leg[0];
    const hipY = bodyY + 4;
    const footX = hipX + leg[1] * (11 + swing * 3.4) + (raised ? 4 : -2);
    const footY = feet - lift;
    const knee = solveIK(hipX, hipY, footX, footY, 12, 13, leg[1]);
    capsule(buf, hipX, hipY, knee.x, knee.y, 3.5, shell);
    ellipse(buf, knee.x, knee.y, 3.4, 3.1, bone);
    capsule(buf, knee.x, knee.y, footX, footY, 2.45, bone);
    capsule(buf, footX, footY, footX + leg[1] * 3, footY + 1, 0.9, bone);
    put(buf, Math.round(footX + leg[1] * 3), Math.round(footY + 1), bone[3]);
  });

  const hx = ox + 24;
  const hy = bodyY - 1;
  ellipse(buf, hx + 1, hy, 8, 6.2, shell);
  const mand = Math.sin(time * 8) * 1.8;
  capsule(buf, hx + 5, hy + 1, hx + 15, hy + 5 + mand, 1.5, bone);
  capsule(buf, hx + 5, hy, hx + 15, hy - 4 - mand, 1.5, bone);
  put(buf, hx + 3, hy - 2, "#120e0c");
  put(buf, hx + 7, hy - 2, "#0a0807");

  outline(buf);
  const canvas = bufCanvas(buf);
  poseCache.set(skKey, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  const dy = m.ceil ? Math.round(m.y) - 4 : Math.round(m.y) - feet;
  if (m.ceil) {
    ctx.save();
    ctx.translate(0, Math.round(m.y) + 10);
    ctx.scale(1, -1);
    blit(ctx, canvas, dx, 0, face < 0);
    ctx.restore();
  } else blit(ctx, canvas, dx, dy, face < 0);
}

function drawBrute(ctx, m, time) {
  const face = m.face || 1;
  const walkKey = Math.round((((m.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 2);
  const cableKey = Math.round((Math.sin(time * 1.5) + 1) * 2);
  const brKey = ["b10", walkKey, cableKey, Math.round((m.crumple || 0) * 4), (m.hp || 1) < (m.maxHp || 1) * 0.5 ? 1 : 0].join(":");
  const brHit = poseCache.get(brKey);
  if (brHit) {
    const dx = Math.round(m.x) - (face > 0 ? brHit.ox : brHit.canvas.width - brHit.ox);
    blit(ctx, brHit.canvas, dx, Math.round(m.y) - brHit.oy, face < 0);
    return;
  }
  const dead = (m.crumple || 0) > 0;
  const crumple = Math.min(1, m.crumple || 0);
  const phase = m.walk || 0;
  const buf = makeBuf(156, 142);
  const flesh = ["#1a1210", "#32241e", "#4a342c", "#62483c"];
  const bruise = ["#24181c", "#3a282c", "#52383c", "#68484c"];
  const rust = ["#2a1a12", "#463024", "#684434", "#825844"];
  const plate = ["#1a1614", "#3a322c", "#5a4a40", "#746458"];
  const bone = ["#5a5348", "#7c7264", "#a09484", "#c4b8a4"];
  const gore = ["#2a0c10", "#4c1014", "#64181c", "#7a2428"];
  const ox = 58;
  const feet = 136;
  const step = Math.sin(phase);
  const hipY = feet - 40 + crumple * 18;
  const chestY = hipY - 30 + crumple * 10;

  const farFoot = { x: ox - 16 - step * 5, y: feet - Math.max(0, -step) * 2 };
  const nearFoot = { x: ox + 22 + step * 7, y: feet - Math.max(0, step) * 4 };
  if (dead) { farFoot.x = ox - 24; nearFoot.x = ox + 26; farFoot.y = feet; nearFoot.y = feet; }
  const farKnee = solveIK(ox - 4, hipY, farFoot.x, farFoot.y - 3, 18, 19, -1);
  const nearKnee = solveIK(ox + 8, hipY, nearFoot.x, nearFoot.y - 3, 19, 19, 1);
  capsule(buf, ox - 4, hipY, farKnee.x, farKnee.y, 6.4, flesh);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 2, 5.4, bruise);
  ellipse(buf, farFoot.x, farFoot.y - 1, 9.2, 3.6, flesh);
  capsule(buf, ox + 8, hipY, nearKnee.x, nearKnee.y, 6.8, flesh);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 2, 5.6, rust);
  ellipse(buf, nearFoot.x + 2, nearFoot.y - 1, 10, 3.8, rust);

  ellipse(buf, ox - 2, chestY + 12, 18, 16, flesh);
  ellipse(buf, ox + 4, hipY - 2, 16, 12, bruise);
  ellipse(buf, ox - 8, chestY + 6, 12, 11, flesh);
  ellipse(buf, ox - 18, chestY - 4, 15, 13, flesh);
  ellipse(buf, ox - 8, chestY - 12, 13, 11, flesh);
  ellipse(buf, ox + 16, chestY - 8, 14, 12, bruise);
  ellipse(buf, ox + 24, chestY + 2, 11, 10, flesh);
  ellipse(buf, ox + 6, chestY - 14, 10, 8, bruise);
  ellipse(buf, ox - 24, chestY + 6, 8, 7, bruise);
  ellipse(buf, ox - 12, chestY - 8, 8, 5, plate);
  ellipse(buf, ox + 14, chestY - 2, 7, 5, rust);
  put(buf, ox - 10, chestY - 12, plate[3]);
  put(buf, ox + 18, chestY, rust[3]);
  put(buf, ox - 20, chestY - 8, bone[2]);
  put(buf, ox + 26, chestY - 6, bone[1]);
  put(buf, ox - 6, chestY - 16, bone[3]);
  for (let y = Math.round(chestY - 20); y < Math.round(hipY + 12); y++) {
    for (let x = ox - 32; x < ox + 34; x++) {
      if (alphaAt(buf, x, y) < 20) continue;
      const g = (x * 9 + y * 5) & 7;
      if (g === 0) put(buf, x, y, flesh[0]);
      else if (g === 3) put(buf, x, y, bruise[1]);
    }
  }

  // glistening exposed ribs and spine
  for (let i = 0; i < 6; i++) {
    const y = chestY + 4 + i * 3.3;
    capsule(buf, ox - 2, y, ox + 12 - Math.abs(i - 2), y + 0.6, 0.85, bone);
    put(buf, Math.round(ox + 11 - Math.abs(i - 2)), Math.round(y), gore[2]);
  }
  capsule(buf, ox + 4, chestY + 2, ox + 6, chestY + 22, 1.1, gore);
  put(buf, ox + 5, chestY + 10, gore[3]);
  put(buf, ox + 6, chestY + 14, gore[2]);
  put(buf, ox + 4, chestY + 18, gore[2]);

  for (let i = 0; i < 4; i++) {
    const sway = Math.sin(time * 1.5 + i) * 2.2;
    capsule(buf, ox - 12 + i * 3, chestY + 6, ox - 14 + i * 3 + sway, chestY + 22, 0.7, rust);
  }

  // huge dragging smash-arm with curved claws
  const smash = Math.max(0, Math.sin(phase));
  const smashX = ox + 34 + smash * 4;
  const smashY = hipY + 22 - smash * 6 + crumple * 10;
  capsule(buf, ox + 16, chestY + 8, smashX, smashY - 14, 7.4, flesh);
  capsule(buf, smashX, smashY - 14, smashX + 8, smashY - 2, 6.2, bruise);
  ellipse(buf, smashX + 10, smashY + 1, 8, 4.4, rust);
  capsule(buf, smashX + 12, smashY, smashX + 18, smashY + 4, 1.1, bone);
  capsule(buf, smashX + 10, smashY + 2, smashX + 16, smashY + 7, 1.0, bone);
  capsule(buf, smashX + 8, smashY + 3, smashX + 12, smashY + 8, 0.9, bone);

  // smaller twitching withered arm
  const twitch = Math.sin(time * 7) * 2;
  capsule(buf, ox - 16, chestY + 6, ox - 28, chestY + 18 + twitch, 3.6, flesh);
  capsule(buf, ox - 28, chestY + 18 + twitch, ox - 32, hipY + 8, 3.0, bruise);
  put(buf, Math.round(ox - 34), Math.round(hipY + 10), bone[2]);

  // sunken screaming jaw tucked between the shoulders
  const hx = ox + 2;
  const hy = chestY + 1 + crumple * 4;
  poly(buf, [
    [hx - 6, hy + 4], [hx - 4, hy - 5], [hx + 5, hy - 6], [hx + 9, hy - 1], [hx + 7, hy + 6], [hx, hy + 8], [hx - 6, hy + 5],
  ], bruise);
  poly(buf, [
    [hx - 2, hy], [hx + 6, hy - 2], [hx + 7, hy + 5], [hx + 1, hy + 6], [hx - 3, hy + 3],
  ], ["#080605", "#140e0c", "#201612", "#2c1c18"]);
  capsule(buf, hx - 1, hy + 5, hx + 8, hy + 11, 1.25, gore);
  put(buf, hx + 2, hy + 1, "#0a0807");
  put(buf, hx + 5, hy + 1, "#0a0807");
  put(buf, hx + 4, hy + 8, gore[3]);
  put(buf, hx + 6, hy + 6, bone[2]);
  put(buf, hx + 1, hy + 7, bone[1]);

  outline(buf);
  const canvas = bufCanvas(buf);
  poseCache.set(brKey, { canvas, ox, oy: feet });
  const dx = Math.round(m.x) - (face > 0 ? ox : canvas.width - ox);
  blit(ctx, canvas, dx, Math.round(m.y) - feet, face < 0);
}

export function drawMonster(ctx, m, time) {
  if (m.type === "stalker") drawSkitterer(ctx, m, time);
  else if (m.type === "brute") drawBrute(ctx, m, time);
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
      ctx.fillStyle = `rgba(165, 205, 230, ${0.22 * a})`;
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = `rgba(224, 240, 252, ${a})`;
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
      const buf = makeBuf(22, 16);
      poly(buf, [[1, 3], [20, 2], [21, 14], [2, 15]], ["#2a1c16", "#3a271f", "#5a3d2e", "#6e4a38"]);
      capsule(buf, 3, 8, 18, 8, 0.6, ["#2a1c16", "#3a271f", "#5a3d2e", "#6e4a38"]);
      put(buf, 4, 5, "#6a7580");
      put(buf, 16, 5, "#6a7580");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 11, y - 15);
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
  }
}

export function drawPickup(ctx, p, time) {
  const x = Math.round(p.x);
  const y = Math.round(p.y + Math.sin(time * 3 + p.x) * 1.0);
  if (p.kind === "ammo") {
    rect(ctx, x - 4, y - 3, 8, 5, "#3a3020");
    rect(ctx, x - 3, y - 2, 6, 3, "#8a7040");
  } else if (p.kind === "scrap") {
    rect(ctx, x - 4, y - 3, 8, 5, "#2a3038");
    rect(ctx, x - 2, y - 2, 3, 3, "#8a96a2");
  } else if (p.kind === "key") {
    rect(ctx, x - 4, y - 2, 7, 3, "#a88840");
    rect(ctx, x + 2, y - 1, 3, 4, "#a88840");
  } else if (p.kind === "cell") {
    rect(ctx, x - 3, y - 5, 6, 9, "#1a3028");
    rect(ctx, x - 2, y - 4, 4, 7, "#3a5a48");
  } else if (p.kind === "med") {
    rect(ctx, x - 4, y - 4, 8, 8, "#c8c2b4");
    rect(ctx, x - 1, y - 3, 2, 6, "#7a181e");
    rect(ctx, x - 3, y - 1, 6, 2, "#7a181e");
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
  g.translate(Math.floor(canvas.width / 2), canvas.height - 4);
  g.scale(1.15, 1.15);
  drawPlayer(g, {
    x: 0, y: 0, face: 1, aim: -0.06, walk: 0.4, moving: false,
    hp: 100, maxHp: 100, recoil: 0, gun: "carbine", lamp: true, crouch: false,
  }, { suit: suitId, visor: visorId }, 0.2);
  g.restore();
}

export { rect, px };
