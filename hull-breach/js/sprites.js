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

const gunCache = new Map();
function gunBuffer(id) {
  if (gunCache.has(id)) return gunCache.get(id);
  const len = GUN_LEN[id] || 20;
  const w = len + 12;
  const h = 20;
  const buf = makeBuf(w, h);
  const steel = ["#1c242c", "#3c4854", "#62707c", "#93a0ab"];
  const dark = ["#12161a", "#222a32", "#343e48", "#52606c"];
  const rust = ["#2c1e18", "#4a3428", "#6a4c3a", "#866450"];
  const y = 8;
  if (id === "pistol") {
    poly(buf, [[3, y - 3], [16, y - 3], [18, y], [16, y + 3], [4, y + 3]], steel);
    poly(buf, [[6, y - 5], [14, y - 5], [14, y - 3], [6, y - 3]], steel);
    poly(buf, [[6, y + 3], [11, y + 3], [10, y + 9], [5, y + 9]], dark);
    capsule(buf, 17, y, 22, y, 1.3, steel);
    put(buf, 12, y + 1, "#c9a05a");
    put(buf, 8, y - 1, "#93a0ab");
  } else if (id === "shotgun") {
    poly(buf, [[1, y - 3], [10, y - 4], [11, y + 5], [2, y + 5]], rust);
    poly(buf, [[9, y - 3], [28, y - 3], [30, y + 2], [9, y + 3]], steel);
    poly(buf, [[12, y + 3], [26, y + 3], [25, y + 6], [13, y + 6]], rust);
    poly(buf, [[14, y + 6], [20, y + 6], [19, y + 10], [13, y + 10]], dark);
    capsule(buf, 29, y - 1, 36, y - 1, 1.5, steel);
    put(buf, 18, y + 1, "#c9a05a");
    put(buf, 22, y - 1, "#93a0ab");
  } else if (id === "smg") {
    poly(buf, [[2, y - 2], [9, y - 4], [10, y + 4], [2, y + 4]], dark);
    poly(buf, [[9, y - 3], [22, y - 3], [23, y + 2], [9, y + 3]], steel);
    poly(buf, [[11, y - 6], [20, y - 6], [20, y - 3], [11, y - 3]], ["#3a3020", "#6a5430", "#8a7040", "#c9a05a"]);
    capsule(buf, 22, y - 1, 28, y - 1, 1.4, steel);
    put(buf, 25, y - 1, "#e0c890");
    put(buf, 16, y, "#93a0ab");
  } else if (id === "rail") {
    poly(buf, [[1, y - 3], [10, y - 5], [11, y + 5], [2, y + 4]], dark);
    poly(buf, [[9, y - 3], [36, y - 3], [38, y + 2], [9, y + 3]], steel);
    poly(buf, [[14, y - 6], [32, y - 6], [32, y - 3], [14, y - 3]], ["#24343c", "#3a5864", "#547480", "#7a98a4"]);
    for (let i = 15; i < 32; i += 3) put(buf, i, y - 5, "#9ab0ba");
    capsule(buf, 37, y - 1, 44, y - 1, 1.6, steel);
    put(buf, 22, y + 1, "#c9a05a");
  } else {
    poly(buf, [[1, y - 3], [10, y - 4], [11, y + 5], [2, y + 4]], dark);
    poly(buf, [[9, y - 3], [32, y - 3], [34, y + 2], [9, y + 3]], steel);
    poly(buf, [[13, y - 6], [28, y - 6], [28, y - 3], [13, y - 3]], dark);
    for (let i = 14; i < 28; i += 2) put(buf, i, y - 5, "#93a0ab");
    poly(buf, [[15, y + 3], [20, y + 3], [19, y + 9], [14, y + 9]], dark);
    capsule(buf, 33, y - 1, 40, y - 1, 1.4, steel);
    put(buf, 22, y + 1, "#c9a05a");
    put(buf, 26, y, "#7c8894");
  }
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

function helmetPoints(nx, ny, pitch) {
  const raw = [
    [-7, 0], [-6, -6], [-2, -10], [4, -10], [8, -7], [11, -3], [11, 1], [7, 4], [1, 4], [-5, 3],
  ];
  return raw.map(([x, y]) => {
    const [rx, ry] = rot(x, y, pitch);
    return [nx + rx, ny + ry];
  });
}

function drawSpecialist(p, cosmetics, time) {
  const pal = suitOf(cosmetics.suit);
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const ramp = [pal.k, pal.d, pal.m, pal.l];
  const plate = [pal.s, pal.m, pal.l, pal.h];
  const boot = [pal.k, pal.b, pal.d, pal.m];
  const packR = [pal.k, pal.p, pal.s, pal.l];
  const crouch = !!p.crouch;
  const limp = p.hp < p.maxHp * 0.38;
  const dead = (p.crumple || 0) > 0;
  const crumple = Math.min(1, p.crumple || 0);
  const moving = !!p.moving && !dead;
  const phase = p.walk || 0;
  const face = p.face || 1;
  let pitch = localPitch(p.aim || 0, face);
  pitch = Math.max(-0.46, Math.min(0.52, pitch));
  if (dead) pitch = 0.85 * crumple;

  const buf = makeBuf(96, 84);
  const ox = 36;
  const feet = 80;
  const bob = moving ? Math.abs(Math.sin(phase)) * 1.3 : Math.sin(time * 2.2) * 0.4;
  const lean = pitch * 2.6 + (moving ? Math.sin(phase) * 0.7 : 0) + (p.recoil || 0) * 0.45;
  const hipY = feet - (crouch ? 18 : 26) + bob + crumple * 12;
  const chestY = hipY - (crouch ? 12 : 18) + crumple * 8;
  const hipX = ox + lean * 0.25;
  const chestX = ox + 2 + lean;

  const stride = moving ? (limp ? 5 : 8) : 2;
  function foot(ph, side) {
    const swing = Math.sin(ph);
    const lift = moving ? Math.max(0, Math.sin(ph)) * (limp && side < 0 ? 1.4 : 3) : 0;
    return { x: hipX + side * 1.5 + swing * stride, y: feet - lift };
  }
  const farFoot = foot(phase + Math.PI, -1);
  const nearFoot = foot(phase, 1);
  if (dead) {
    farFoot.x = ox - 12; farFoot.y = feet;
    nearFoot.x = ox + 14; nearFoot.y = feet;
  }
  const farKnee = solveIK(hipX - 1, hipY, farFoot.x, farFoot.y - 3, crouch ? 9 : 12, crouch ? 9 : 12, -1);
  const nearKnee = solveIK(hipX + 2, hipY, nearFoot.x, nearFoot.y - 3, crouch ? 9 : 12, crouch ? 9 : 12, 1);

  capsule(buf, hipX - 1, hipY, farKnee.x, farKnee.y, 3.1, ramp);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 3, 2.6, ramp);
  poly(buf, [
    [farFoot.x - 4, farFoot.y - 4], [farFoot.x + 5, farFoot.y - 4], [farFoot.x + 6, farFoot.y], [farFoot.x - 5, farFoot.y],
  ], boot);

  // backpack sits behind the chest, readable in profile
  poly(buf, [
    [chestX - 14, chestY + 1], [chestX - 5, chestY - 1], [chestX - 4, hipY + 2], [chestX - 15, hipY + 3],
  ], packR);
  poly(buf, [[chestX - 13, chestY + 3], [chestX - 7, chestY + 2], [chestX - 7, chestY + 7], [chestX - 13, chestY + 8]], [pal.k, pal.s, pal.p, pal.m]);
  put(buf, Math.round(chestX - 11), Math.round(chestY + 4), (time % 2.4) < 0.16 ? "#efe2b8" : pal.led);
  capsule(buf, chestX - 12, chestY + 10, chestX - 6, chestY + 11, 0.8, packR);

  capsule(buf, hipX + 2, hipY, nearKnee.x, nearKnee.y, 3.3, plate);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 3, 2.8, plate);
  ellipse(buf, nearKnee.x, nearKnee.y, 3.1, 2.6, plate);
  put(buf, Math.round(nearKnee.x + 1), Math.round(nearKnee.y - 1), pal.h);
  poly(buf, [
    [nearFoot.x - 4, nearFoot.y - 5], [nearFoot.x + 6, nearFoot.y - 5], [nearFoot.x + 8, nearFoot.y - 1], [nearFoot.x + 7, nearFoot.y], [nearFoot.x - 5, nearFoot.y],
  ], boot);
  put(buf, Math.round(nearFoot.x + 4), Math.round(nearFoot.y - 3), pal.h);
  poly(buf, [[hipX + 3, hipY + 2], [hipX + 8, hipY + 2], [hipX + 8, hipY + 7], [hipX + 3, hipY + 7]], [pal.k, pal.s, pal.d, pal.m]);

  poly(buf, [[hipX - 6, hipY - 3], [hipX + 8, hipY - 3], [hipX + 8, hipY + 3], [hipX - 6, hipY + 3]], ramp);
  poly(buf, [
    [chestX - 7, chestY + 1], [chestX + 8, chestY], [chestX + 9, hipY - 1], [chestX - 6, hipY],
  ], plate);
  // chest rig pouches
  poly(buf, [[chestX - 3, chestY + 5], [chestX + 2, chestY + 5], [chestX + 2, chestY + 10], [chestX - 3, chestY + 10]], [pal.k, pal.s, pal.d, pal.m]);
  poly(buf, [[chestX + 3, chestY + 5], [chestX + 8, chestY + 5], [chestX + 8, chestY + 10], [chestX + 3, chestY + 10]], [pal.k, pal.s, pal.d, pal.m]);
  put(buf, Math.round(chestX), Math.round(chestY + 7), pal.h);
  put(buf, Math.round(chestX + 6), Math.round(chestY + 7), pal.h);
  if (pal.stripe) capsule(buf, chestX - 5, chestY + 3, chestX + 7, chestY + 3, 0.8, [pal.stripe, pal.stripe, pal.t, pal.h]);
  if (p.hp < p.maxHp * 0.5) {
    put(buf, Math.round(chestX + 6), Math.round(chestY + 12), PAL.blood);
    put(buf, Math.round(chestX + 7), Math.round(chestY + 14), PAL.bloodDeep);
  }

  const neckX = chestX + 2;
  const neckY = chestY - 1;
  capsule(buf, neckX, neckY + 3, neckX + 1, chestY + 2, 2.0, ramp);

  const helmX = neckX + 1;
  const helmY = neckY - 3;
  poly(buf, helmetPoints(helmX, helmY, pitch), plate);
  // brow ridge and rear helmet lip
  const [bx, by] = rot(2, -8, pitch);
  put(buf, Math.round(helmX + bx), Math.round(helmY + by), pal.h);
  const [rx, ry] = rot(-5, -2, pitch);
  put(buf, Math.round(helmX + rx), Math.round(helmY + ry), pal.s);
  // narrow visor slit, rotated with the helmet
  const [v0x, v0y] = rot(3, -3, pitch);
  const [v1x, v1y] = rot(10, -2, pitch);
  capsule(buf, helmX + v0x, helmY + v0y, helmX + v1x, helmY + v1y, 1.05, ["#1a140e", "#3a2a16", visor, "#f0e0b0"]);
  put(buf, Math.round(helmX + v1x), Math.round(helmY + v1y), "#f4e6bc");

  const shoulderX = chestX + 4;
  const shoulderY = chestY + 6;
  const reach = (p.gun === "rail" || p.gun === "carbine" || p.gun === "shotgun") ? 16 : 13;
  const kick = (p.recoil || 0) * 0.9;
  const handX = shoulderX + Math.cos(pitch) * (reach - kick);
  const handY = shoulderY + Math.sin(pitch) * (reach - kick) + (dead ? crumple * 10 : 0);
  const supportX = handX - Math.cos(pitch) * 8;
  const supportY = handY - Math.sin(pitch) * 8 + 1;
  const rearElbow = solveIK(shoulderX - 4, shoulderY + 2, supportX, supportY, 8, 8, -1);
  const frontElbow = solveIK(shoulderX + 1, shoulderY, handX, handY, 8, 8, 1);
  capsule(buf, shoulderX - 4, shoulderY + 2, rearElbow.x, rearElbow.y, 2.3, ramp);
  capsule(buf, rearElbow.x, rearElbow.y, supportX, supportY, 2.0, ramp);
  capsule(buf, shoulderX + 1, shoulderY, frontElbow.x, frontElbow.y, 2.4, plate);
  capsule(buf, frontElbow.x, frontElbow.y, handX, handY, 2.1, plate);
  ellipse(buf, shoulderX + 1, shoulderY, 3.0, 2.6, plate);
  ellipse(buf, handX, handY, 2.0, 1.8, plate);
  ellipse(buf, supportX, supportY, 1.9, 1.7, plate);

  outline(buf);
  return { canvas: bufCanvas(buf), ox, oy: feet, pitch, handX, handY };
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
  const key = ["p", cosmetics.suit, cosmetics.visor, p.gun || "pistol", pitchKey, walkKey, p.crouch ? 1 : 0, p.moving ? 1 : 0, p.hp < p.maxHp * 0.38 ? 1 : 0, p.hp < p.maxHp * 0.5 ? 1 : 0, Math.round((p.recoil || 0) * 2), Math.round((p.crumple || 0) * 6), led].join(":");
  const built = cachedPose(key, () => drawSpecialist(p, cosmetics, time));
  const dx = Math.round(p.x) - (face > 0 ? built.ox : built.canvas.width - built.ox);
  const dy = Math.round(p.y) - built.oy;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(Math.round(p.x) - 10, Math.round(p.y) - 1, 22, 2);
  blit(ctx, built.canvas, dx, dy, face < 0);

  const pitch = built.pitch;
  const aim = face > 0 ? pitch : Math.PI - pitch;
  const handX = face > 0 ? dx + built.handX : dx + built.canvas.width - built.handX;
  const handY = dy + built.handY;
  if ((p.crumple || 0) < 0.7) {
    drawGunRotated(ctx, p.gun || "pistol", handX, handY, aim, p.recoil || 0);
    if (p.lamp) {
      const len = gunLength(p.gun) * 0.78;
      const lx = handX + Math.cos(aim) * len;
      const ly = handY + Math.sin(aim) * len + 2;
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
  const cacheKey = ["h3", walkKey, jawKey, twitchKey, Math.round((m.crumple || 0) * 5)].join(":");
  const cached = poseCache.get(cacheKey);
  if (cached) {
    const dx = Math.round(m.x) - (face > 0 ? cached.ox : cached.canvas.width - cached.ox);
    blit(ctx, cached.canvas, dx, Math.round(m.y) - cached.oy, face < 0);
    return;
  }
  const dead = (m.crumple || 0) > 0;
  const crumple = Math.min(1, m.crumple || 0);
  const phase = m.walk || 0;
  const twitch = Math.sin(time * 9 + (m.id || 0)) > 0.72 ? 1 : 0;
  const jaw = 2 + (Math.sin(time * 4.2 + (m.id || 0)) > 0 ? 2 : 0);
  const buf = makeBuf(84, 78);
  const flesh = ["#14100e", "#241c18", "#342820", "#46382e"];
  const rag = ["#0e0c0a", "#1a1614", "#2a2622", "#3a342e"];
  const bone = ["#3a342c", "#524a40", "#6a6054", "#827868"];
  const gore = ["#2e0c10", "#4c1014", "#6a181c", "#7a2428"];
  const ox = 34;
  const feet = 74;
  const hipY = feet - 20 + crumple * 12;
  const chestY = hipY - 14 + crumple * 6;
  const headX = ox + 16 + twitch;
  const headY = chestY - 6 + crumple * 8;

  const step = Math.sin(phase);
  const farFoot = { x: ox - 6 - step * 5, y: feet - Math.max(0, -step) * 2 };
  const nearFoot = { x: ox + 8 + step * 4, y: feet - Math.max(0, step) * 2.6 };
  if (dead) { farFoot.x = ox - 14; nearFoot.x = ox + 16; farFoot.y = feet; nearFoot.y = feet; }
  const farKnee = solveIK(ox - 1, hipY, farFoot.x, farFoot.y - 2, 10, 11, -1);
  const nearKnee = solveIK(ox + 3, hipY, nearFoot.x, nearFoot.y - 2, 10, 10, 1);
  capsule(buf, ox - 1, hipY, farKnee.x, farKnee.y, 2.4, flesh);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 1, 2.0, flesh);
  ellipse(buf, farFoot.x, farFoot.y - 1, 4, 1.8, flesh);
  capsule(buf, ox + 3, hipY, nearKnee.x, nearKnee.y, 2.5, rag);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 1, 2.0, flesh);
  ellipse(buf, nearFoot.x + 1, nearFoot.y - 1, 4.2, 1.8, flesh);

  // torn EVA suit covers the gaunt body
  poly(buf, [
    [ox - 12, chestY + 3], [ox - 3, chestY - 7], [ox + 9, chestY - 6], [ox + 14, chestY + 3],
    [ox + 10, hipY + 5], [ox - 10, hipY + 6], [ox - 14, chestY + 8],
  ], rag);
  capsule(buf, ox - 9, hipY + 4, ox - 13, feet - 9, 1.5, rag);
  capsule(buf, ox + 2, hipY + 3, ox - 2, feet - 7, 1.4, rag);
  capsule(buf, ox + 9, hipY + 2, ox + 12, feet - 11, 1.2, rag);
  // wet rib slit, mostly shadow
  for (let i = 0; i < 4; i++) {
    const y = chestY + 1 + i * 2.8;
    capsule(buf, ox + 2, y, ox + 9, y + 0.4, 0.55, gore);
  }
  put(buf, Math.round(ox + 8), Math.round(chestY + 7), gore[2]);

  const armSwing = Math.sin(phase) * 2.4;
  capsule(buf, ox - 7, chestY + 2, ox - 15, chestY + 18 + armSwing, 1.8, rag);
  capsule(buf, ox - 15, chestY + 18 + armSwing, ox - 17, feet - 5, 1.35, flesh);
  put(buf, Math.round(ox - 19), feet - 4, bone[1]);
  put(buf, Math.round(ox - 16), feet - 2, bone[1]);
  capsule(buf, ox + 10, chestY + 3, ox + 19, chestY + 16 - armSwing, 1.7, rag);
  capsule(buf, ox + 19, chestY + 16 - armSwing, ox + 22, feet - 7, 1.25, flesh);
  put(buf, Math.round(ox + 24), feet - 6, bone[1]);
  put(buf, Math.round(ox + 22), feet - 4, bone[1]);

  // hanging hollow face with a split jaw, kept dark
  capsule(buf, ox + 6, chestY - 1, headX - 1, headY + 5, 1.8, rag);
  poly(buf, [
    [headX - 4, headY + 2], [headX - 1, headY - 4], [headX + 4, headY - 6], [headX + 8, headY - 2],
    [headX + 6, headY + 3], [headX + 1, headY + 5], [headX - 3, headY + 4],
  ], flesh);
  poly(buf, [
    [headX, headY - 1], [headX + 4, headY - 3], [headX + 6, headY], [headX + 3, headY + 2], [headX + 1, headY + 1],
  ], ["#080706", "#100e0c", "#1a1612", "#241e18"]);
  capsule(buf, headX + 1, headY + 4, headX + 7, headY + jaw + 2, 1.15, flesh);
  capsule(buf, headX + 2, headY + 5, headX + 6, headY + jaw + 3, 0.7, gore);
  put(buf, Math.round(headX + 4), Math.round(headY + jaw + 1), gore[2]);
  put(buf, Math.round(headX - 1), Math.round(headY - 3), gore[1]);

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
  const skKey = ["s2", walkKey, mandKey, m.ceil ? 1 : 0, frozen ? 1 : 0, Math.round((m.crumple || 0) * 4)].join(":");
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
  const buf = makeBuf(92, 48);
  const bone = ["#3a342c", "#564e44", "#746858", "#8e8270"];
  const flesh = ["#1a1614", "#2c2622", "#403830", "#564c42"];
  const bruise = ["#1c1618", "#2e2428", "#443438", "#5a484c"];
  const ox = 40;
  const feet = 44;
  const bodyY = (m.ceil ? 18 : 20) + crumple * 8;

  capsule(buf, ox - 20, bodyY + 2, ox + 14, bodyY - 2, 6.2, flesh);
  capsule(buf, ox - 16, bodyY + 5, ox + 12, bodyY + 2, 3.0, bruise);
  for (let i = 0; i < 8; i++) {
    const x = ox - 16 + i * 4;
    const y = bodyY - 6 + Math.sin(i * 0.7) * 0.8;
    capsule(buf, x, y, x + 0.6, y + 7, 0.85, bone);
    put(buf, Math.round(x), Math.round(y - 1), bone[2]);
  }

  const legs = [
    [-16, -1, 0.0], [-9, 1, 0.8], [-2, -1, 1.6], [5, 1, 2.4], [11, -1, 3.2], [16, 1, 4.0],
  ];
  legs.forEach((leg) => {
    const swing = frozen || dead ? 0 : Math.sin(phase * 2.2 + leg[2]);
    const lift = frozen || dead ? 0 : Math.max(0, Math.sin(phase * 2.2 + leg[2])) * 4;
    const hipX = ox + leg[0];
    const hipY = bodyY + 4;
    const footX = hipX + leg[1] * (6 + swing * 3.4);
    const footY = feet - lift;
    const knee = solveIK(hipX, hipY, footX, footY, 7.5, 7.5, leg[1]);
    capsule(buf, hipX, hipY, knee.x, knee.y, 1.45, flesh);
    ellipse(buf, knee.x, knee.y, 1.8, 1.6, bruise);
    capsule(buf, knee.x, knee.y, footX, footY, 1.1, flesh);
    put(buf, Math.round(footX), Math.round(footY), bone[1]);
  });

  const hx = ox + 20;
  const hy = bodyY - 2;
  poly(buf, [
    [hx - 5, hy], [hx - 2, hy - 5], [hx + 5, hy - 6], [hx + 9, hy - 1], [hx + 6, hy + 4], [hx, hy + 3], [hx - 4, hy + 2],
  ], flesh);
  const mand = Math.sin(time * 8) * 1.5;
  capsule(buf, hx + 4, hy + 1, hx + 12, hy + 4 + mand, 0.85, bone);
  capsule(buf, hx + 4, hy, hx + 12, hy - 3 - mand, 0.85, bone);
  put(buf, hx + 3, hy - 2, "#1a1410");
  put(buf, hx + 5, hy - 2, "#0c0a08");
  put(buf, hx + 2, hy - 1, bruise[2]);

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
  const brKey = ["b5", walkKey, cableKey, Math.round((m.crumple || 0) * 4), (m.hp || 1) < (m.maxHp || 1) * 0.5 ? 1 : 0].join(":");
  const brHit = poseCache.get(brKey);
  if (brHit) {
    const dx = Math.round(m.x) - (face > 0 ? brHit.ox : brHit.canvas.width - brHit.ox);
    blit(ctx, brHit.canvas, dx, Math.round(m.y) - brHit.oy, face < 0);
    return;
  }
  const dead = (m.crumple || 0) > 0;
  const crumple = Math.min(1, m.crumple || 0);
  const phase = m.walk || 0;
  const buf = makeBuf(112, 124);
  const flesh = ["#1c1410", "#342820", "#4c3a30", "#665044"];
  const rust = ["#241810", "#3c281c", "#5a3c2c", "#745040"];
  const plate = ["#12161a", "#2a323a", "#46525c", "#64707a"];
  const bone = ["#4e483e", "#72685a", "#968a78", "#b8ae9a"];
  const gore = ["#1a080a", "#2a0c10", "#3c1014", "#4c1418"];
  const ox = 46;
  const feet = 118;
  const step = Math.sin(phase);
  const hipY = feet - 38 + crumple * 18;
  const chestY = hipY - 28 + crumple * 10;

  const farFoot = { x: ox - 10 - step * 6, y: feet - Math.max(0, -step) * 2.4 };
  const nearFoot = { x: ox + 12 + step * 5, y: feet - Math.max(0, step) * 3.4 };
  if (dead) { farFoot.x = ox - 20; nearFoot.x = ox + 22; farFoot.y = feet; nearFoot.y = feet; }
  const farKnee = solveIK(ox - 2, hipY, farFoot.x, farFoot.y - 3, 17, 18, -1);
  const nearKnee = solveIK(ox + 5, hipY, nearFoot.x, nearFoot.y - 3, 18, 18, 1);
  capsule(buf, ox - 2, hipY, farKnee.x, farKnee.y, 5.0, flesh);
  capsule(buf, farKnee.x, farKnee.y, farFoot.x, farFoot.y - 2, 4.2, flesh);
  ellipse(buf, farFoot.x, farFoot.y - 1, 7.5, 3, flesh);
  capsule(buf, ox + 5, hipY, nearKnee.x, nearKnee.y, 5.4, flesh);
  capsule(buf, nearKnee.x, nearKnee.y, nearFoot.x, nearFoot.y - 2, 4.4, rust);
  ellipse(buf, nearFoot.x + 1, nearFoot.y - 1, 8.5, 3.2, rust);

  poly(buf, [
    [ox - 24, chestY + 10], [ox - 14, chestY - 4], [ox + 14, chestY - 2], [ox + 30, chestY + 12],
    [ox + 16, hipY + 6], [ox - 20, hipY + 4],
  ], flesh);
  // massive uneven shoulders rise above the buried head
  poly(buf, [
    [ox - 22, chestY + 4], [ox - 16, chestY - 18], [ox - 2, chestY - 20], [ox + 4, chestY - 6], [ox - 8, chestY + 6],
  ], flesh);
  poly(buf, [
    [ox + 2, chestY - 16], [ox + 18, chestY - 14], [ox + 28, chestY + 2], [ox + 14, chestY + 6], [ox + 4, chestY - 2],
  ], rust);
  poly(buf, [[ox + 16, chestY + 6], [ox + 30, chestY + 10], [ox + 26, chestY + 22], [ox + 14, chestY + 16]], plate);
  put(buf, ox + 22, chestY + 12, plate[2]);
  put(buf, ox + 24, chestY + 16, rust[2]);
  capsule(buf, ox - 10, chestY - 10, ox + 8, chestY - 8, 1.4, flesh);

  for (let i = 0; i < 5; i++) {
    const y = chestY + 6 + i * 3.2;
    capsule(buf, ox + 1, y, ox + 10 - Math.abs(i - 2), y + 0.5, 0.7, gore);
  }
  ellipse(buf, ox + 6, chestY + 16, 3.6, 4.6, ["#1a080a", "#2e0c10", "#4c1014", "#5a1418"]);
  put(buf, ox + 6, chestY + 16, "#1a080a");
  put(buf, ox + 8, chestY + 18, "#4c1014");

  for (let i = 0; i < 5; i++) {
    const sway = Math.sin(time * 1.5 + i) * 2.4;
    capsule(buf, ox - 14 + i * 3.4, chestY + 4, ox - 16 + i * 3.4 + sway, chestY + 22, 0.8, ["#14100e", "#241c18", "#3a271f", "#5a3d2e"]);
  }

  const smash = Math.max(0, Math.sin(phase));
  const smashX = ox + 30 + smash * 5;
  const smashY = hipY + 14 - smash * 10 + crumple * 12;
  capsule(buf, ox + 16, chestY + 8, smashX, smashY - 12, 6.0, flesh);
  capsule(buf, smashX, smashY - 12, smashX + 10, smashY, 5.0, rust);
  ellipse(buf, smashX + 12, smashY + 2, 8.5, 4.6, rust);
  put(buf, Math.round(smashX + 15), Math.round(smashY + 1), bone[2]);
  put(buf, Math.round(smashX + 8), Math.round(smashY - 3), plate[2]);

  capsule(buf, ox - 18, chestY + 6, ox - 28, chestY + 22 + step * 2, 3.4, flesh);
  capsule(buf, ox - 28, chestY + 22 + step * 2, ox - 30, hipY + 12, 2.8, rust);

  // misshapen head hunched deep between the shoulders
  const hx = ox + 1;
  const hy = chestY + 2 + crumple * 5;
  poly(buf, [
    [hx - 4, hy + 2], [hx - 2, hy - 3], [hx + 3, hy - 4], [hx + 6, hy], [hx + 4, hy + 4], [hx - 1, hy + 4], [hx - 4, hy + 3],
  ], ["#161210", "#241c18", "#322820", "#403228"]);
  poly(buf, [
    [hx, hy], [hx + 3, hy - 1], [hx + 4, hy + 1], [hx + 2, hy + 2],
  ], ["#080706", "#100e0c", "#181410", "#221c18"]);
  capsule(buf, hx, hy + 3, hx + 4, hy + 4, 0.8, gore);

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
    const bodyY = m.ceil ? m.y + 12 : m.y - 22;
    return [
      { x: m.x + face * 20, y: bodyY - 3 },
      { x: m.x + face * 22, y: bodyY - 3 },
    ];
  }
  if (m.type === "brute") {
    return [
      { x: m.x + face * 6, y: m.y - 78 },
      { x: m.x + face * 10, y: m.y - 77 },
    ];
  }
  return [
    { x: m.x + face * 18, y: m.y - 46 },
    { x: m.x + face * 21, y: m.y - 45 },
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
