// High-density shaded pixel sprites for the 844×390 side-view canvas.
// Characters, monsters, and guns are rasterized pixel-by-pixel into offscreen
// buffers: organic silhouettes, clustered shading, grime, rim light, and dark
// outlines. Nothing here is a stack of flat rectangles.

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
  grey: { d: "#343c46", m: "#4a5560", l: "#667280", h: "#8b97a3", s: "#1c2228", p: "#2a323a", t: "#b8843a", b: "#242a32", k: "#101418", led: "#c4923e", stripe: null },
  orange: { d: "#6a4a38", m: "#84604a", l: "#9c7458", h: "#b89070", s: "#3a271f", p: "#4a4638", t: "#8a4a28", b: "#2e2018", k: "#140e0c", led: "#c4923e", stripe: "#8a4a28" },
  hazmat: { d: "#64603a", m: "#7c784c", l: "#969066", h: "#b0aa80", s: "#3a3620", p: "#3e3c28", t: "#3a3a28", b: "#2a2818", k: "#12110c", led: "#c4923e", stripe: "#3a3a28" },
  black: { d: "#242a32", m: "#343c46", l: "#4a5560", h: "#6a7580", s: "#14181c", p: "#1c2228", t: "#4aa8b4", b: "#181c22", k: "#0b0d10", led: "#7a181e", stripe: null },
  bio: { d: "#646c62", m: "#7c8478", l: "#969e90", h: "#b0b8aa", s: "#3a4038", p: "#4a5248", t: "#3a5a54", b: "#2e342c", k: "#141814", led: "#c4923e", stripe: "#3a5a54" },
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

function put(buf, x, y, col, a = 255) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h || !col) return;
  const c = rgb(col);
  const i = (y * buf.w + x) * 4;
  if (a >= 250) {
    buf.data[i] = c[0]; buf.data[i + 1] = c[1]; buf.data[i + 2] = c[2]; buf.data[i + 3] = 255;
    return;
  }
  const ia = a / 255;
  const oa = buf.data[i + 3] / 255;
  const outA = ia + oa * (1 - ia);
  if (outA <= 0) return;
  buf.data[i] = (c[0] * ia + buf.data[i] * oa * (1 - ia)) / outA;
  buf.data[i + 1] = (c[1] * ia + buf.data[i + 1] * oa * (1 - ia)) / outA;
  buf.data[i + 2] = (c[2] * ia + buf.data[i + 2] * oa * (1 - ia)) / outA;
  buf.data[i + 3] = outA * 255;
}

function alphaAt(buf, x, y) {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return 0;
  return buf.data[(y * buf.w + x) * 4 + 3];
}

function hash2(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function tone(ramp, lit) {
  if (lit < -0.42) return ramp[0];
  if (lit < -0.02) return ramp[1];
  if (lit < 0.42) return ramp[2];
  return ramp[3] || ramp[2];
}

const canvasCache = new Map();
function remember(key, canvas) {
  canvasCache.set(key, canvas);
  if (canvasCache.size > 280) canvasCache.delete(canvasCache.keys().next().value);
  return canvas;
}

function capsule(buf, x0, y0, x1, y1, r, ramp, grit = 0.28) {
  const minX = Math.floor(Math.min(x0, x1) - r - 1);
  const maxX = Math.ceil(Math.max(x0, x1) + r + 1);
  const minY = Math.floor(Math.min(y0, y1) - r - 1);
  const maxY = Math.ceil(Math.max(y0, y1) + r + 1);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  const inv = 1 / Math.sqrt(len2);
  const nx = -dy * inv;
  const ny = dx * inv;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let t = ((px - x0) * dx + (py - y0) * dy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;
      const ox = px - cx;
      const oy = py - cy;
      const d = Math.hypot(ox, oy);
      if (d > r) continue;
      const across = (ox * nx + oy * ny) / Math.max(0.001, r);
      const lit = across * 0.35 + (ox / Math.max(0.001, r)) * 0.42 - (oy / Math.max(0.001, r)) * 0.38;
      const g = hash2(x, y);
      let col = tone(ramp, lit);
      if (d > r - 1.05) col = ramp[0];
      else if (g > 1 - grit * 0.12 && lit > 0.15) col = ramp[3] || ramp[2];
      else if (g < grit * 0.08) col = ramp[0];
      put(buf, x, y, col);
    }
  }
}

function ellipse(buf, cx, cy, rx, ry, ramp, grit = 0.22) {
  const minX = Math.floor(cx - rx - 1);
  const maxX = Math.ceil(cx + rx + 1);
  const minY = Math.floor(cy - ry - 1);
  const maxY = Math.ceil(cy + ry + 1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const lit = nx * 0.48 - ny * 0.55;
      const g = hash2(x + 3, y + 7);
      let col = tone(ramp, lit);
      if (d > 0.78) col = ramp[0];
      else if (g < grit * 0.1) col = ramp[1];
      put(buf, x, y, col);
    }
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
      const ny = (y - minY) / h;
      const nx = (x - minX) / w;
      const lit = (nx - 0.35) * 0.45 - (ny - 0.4) * 0.7;
      let col = tone(ramp, lit);
      if (hash2(x, y) > 0.93) col = ramp[0];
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

function blit(ctx, buf, dx, dy, flip = false) {
  const c = bufCanvas(buf);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.translate(Math.round(dx) + buf.w, Math.round(dy));
    ctx.scale(-1, 1);
    ctx.drawImage(c, 0, 0);
  } else {
    ctx.drawImage(c, Math.round(dx), Math.round(dy));
  }
  ctx.restore();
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

function blitRot(ctx, canvas, x, y, angle, px, py) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  ctx.drawImage(canvas, -px, -py);
  ctx.restore();
}

function rect(ctx, x, y, w, h, c) {
  if (!c || w <= 0 || h <= 0) return;
  ctx.fillStyle = c;
  ctx.fillRect(x | 0, y | 0, w, h);
}
function px(ctx, x, y, c) { rect(ctx, x, y, 1, 1, c); }

function suitOf(id) { return SUIT_PAL[id] || SUIT_PAL.grey; }

const GUN_LEN = { pistol: 36, shotgun: 64, smg: 48, carbine: 72, rail: 86 };
export function gunLength(id) { return GUN_LEN[id] || 36; }

function stampRot(dst, src, hx, hy, pivotX, pivotY, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      if (src.data[i + 3] < 20) continue;
      const lx = x - pivotX;
      const ly = y - pivotY;
      put(dst, Math.round(hx + lx * cos - ly * sin), Math.round(hy + lx * sin + ly * cos), [src.data[i], src.data[i + 1], src.data[i + 2]]);
    }
  }
}

const gunCache = new Map();
function gunBuffer(id) {
  if (gunCache.has(id)) return gunCache.get(id);
  const w = (GUN_LEN[id] || 36) + 22;
  const h = 40;
  const buf = makeBuf(w, h);
  const steel = ["#1c2228", "#3a434c", "#5c6874", "#8a96a2"];
  const dark = ["#12161a", "#242a32", "#3a434c", "#565f6a"];
  const rust = ["#2a1c16", "#4a3228", "#6a4a38", "#8a6248"];
  const y = 16;
  const plate = (pts, ramp) => poly(buf, pts, ramp);
  const rivet = (x, yy) => { put(buf, x, yy, "#6a7580"); put(buf, x + 1, yy, "#2a3038"); };

  if (id === "pistol") {
    plate([[9, y - 6], [34, y - 7], [37, y - 2], [35, y + 4], [11, y + 4], [8, y]], steel);
    plate([[13, y - 9], [31, y - 9], [31, y - 6], [13, y - 6]], ["#3a434c", "#5c6874", "#8a96a2", "#a8b2bc"]);
    plate([[10, y + 3], [21, y + 3], [19, y + 18], [9, y + 17]], dark);
    plate([[20, y + 4], [30, y + 4], [29, y + 10], [19, y + 10]], dark);
    capsule(buf, 34, y - 1, 42, y - 1, 2.2, steel, 0.08);
    put(buf, 26, y + 6, "#c9a05a");
    put(buf, 27, y + 7, "#8a7040");
    rivet(16, y - 2);
    rivet(28, y - 1);
  } else if (id === "shotgun") {
    plate([[1, y - 5], [18, y - 8], [21, y + 8], [3, y + 9], [0, y + 2]], rust);
    plate([[16, y - 7], [58, y - 6], [61, y + 2], [18, y + 3]], steel);
    plate([[18, y + 3], [54, y + 3], [52, y + 10], [20, y + 10]], rust);
    plate([[22, y + 10], [38, y + 10], [36, y + 18], [20, y + 17]], dark);
    capsule(buf, 56, y - 2, 68, y - 2, 2.8, steel, 0.08);
    put(buf, 42, y + 6, "#c9a05a");
    rivet(24, y - 3);
    rivet(46, y - 3);
    for (let i = 22; i < 52; i += 4) put(buf, i, y + 6, "#5a3d2e");
  } else if (id === "smg") {
    plate([[2, y - 4], [16, y - 7], [19, y + 7], [3, y + 8]], dark);
    plate([[14, y - 7], [46, y - 7], [48, y + 3], [16, y + 4]], steel);
    plate([[18, y - 11], [40, y - 11], [40, y - 7], [18, y - 7]], dark);
    plate([[17, y + 4], [29, y + 4], [27, y + 19], [15, y + 18]], dark);
    plate([[32, y + 4], [44, y + 4], [43, y + 9], [31, y + 9]], dark);
    capsule(buf, 44, y - 2, 54, y - 2, 2.4, steel, 0.08);
    put(buf, 36, y + 6, "#c9a05a");
    for (let i = 20; i < 38; i += 3) put(buf, i, y - 10, "#8a96a2");
    rivet(22, y - 2);
  } else if (id === "rail") {
    plate([[1, y - 6], [20, y - 9], [23, y + 9], [2, y + 8]], dark);
    plate([[18, y - 7], [80, y - 6], [82, y + 4], [20, y + 5]], steel);
    plate([[24, y - 12], [74, y - 12], [74, y - 7], [24, y - 7]], ["#24343c", "#3a5864", "#5a7884", "#7a98a4"]);
    for (let i = 28; i < 72; i += 5) {
      put(buf, i, y - 13, "#8aa4b0");
      put(buf, i + 1, y - 10, "#4a6874");
    }
    plate([[24, y + 5], [38, y + 5], [36, y + 18], [22, y + 17]], dark);
    plate([[42, y + 5], [58, y + 5], [57, y + 10], [41, y + 10]], dark);
    capsule(buf, 78, y - 1, 92, y - 1, 3.0, steel, 0.08);
    put(buf, 52, y + 7, "#c9a05a");
    rivet(30, y - 2);
    rivet(62, y - 2);
  } else {
    plate([[1, y - 5], [18, y - 8], [21, y + 8], [2, y + 7]], dark);
    plate([[4, y - 3], [16, y - 4], [16, y + 2], [4, y + 3]], rust);
    plate([[16, y - 7], [64, y - 6], [66, y + 3], [18, y + 4]], steel);
    plate([[22, y - 12], [56, y - 12], [56, y - 7], [22, y - 7]], dark);
    for (let i = 24; i < 54; i += 3) put(buf, i, y - 11, "#8a96a2");
    plate([[25, y + 4], [37, y + 4], [35, y + 19], [23, y + 18]], dark);
    plate([[40, y + 4], [56, y + 4], [55, y + 9], [39, y + 9]], dark);
    capsule(buf, 62, y - 2, 78, y - 2, 2.6, steel, 0.08);
    put(buf, 50, y + 6, "#c9a05a");
    put(buf, 51, y + 7, "#6a5430");
    rivet(28, y - 2);
    rivet(48, y - 2);
    for (let i = 42; i < 60; i += 3) put(buf, i, y, "#2a3038");
  }
  outline(buf);
  const pivot = { buf, canvas: bufCanvas(buf), px: 16, py: y };
  gunCache.set(id, pivot);
  return pivot;
}

export function drawGun(ctx, gunId, x, y, angle, recoil = 0) {
  const g = gunBuffer(gunId || "carbine");
  const ox = x - Math.cos(angle) * recoil * 2;
  const oy = y - Math.sin(angle) * recoil * 2;
  blitRot(ctx, g.canvas, ox, oy, angle, g.px, g.py);
}

export function drawGunIcon(canvas, gunId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const gun = gunBuffer(gunId || "pistol");
  const scale = Math.max(1, Math.min(2, Math.floor((canvas.width - 4) / gun.buf.w)));
  const ox = Math.floor((canvas.width - gun.buf.w * scale) / 2);
  const oy = Math.floor((canvas.height - gun.buf.h * scale) / 2);
  g.drawImage(gun.canvas, ox, oy, gun.buf.w * scale, gun.buf.h * scale);
}

function localPitch(aim, face) {
  return Math.atan2(Math.sin(aim), Math.cos(aim) * (face || 1));
}

function drawBoot(buf, x, y, ramp, toe) {
  poly(buf, [
    [x - 7, y - 8], [x + 4, y - 9], [x + toe, y - 6], [x + toe + 1, y - 1], [x - 8, y], [x - 8, y - 4],
  ], ramp);
  put(buf, x + toe - 2, y - 5, ramp[3]);
  put(buf, x - 2, y - 1, ramp[0]);
}

function drawHelmet(pal, visor) {
  const helmet = makeBuf(64, 50);
  const helm = [pal.d, pal.m, pal.l, pal.h];
  const dark = [pal.k, pal.s, pal.d, pal.m];
  // angular side-profile ballistic shell, visor pointing right
  poly(helmet, [
    [7, 20], [12, 10], [22, 6], [40, 6], [50, 10], [58, 16], [60, 24], [56, 32], [46, 40], [24, 41], [12, 34], [6, 26],
  ], helm);
  poly(helmet, [[14, 7], [48, 7], [46, 13], [16, 13]], [pal.l, pal.h, pal.h, "#c5ced6"]);
  poly(helmet, [[46, 13], [59, 17], [58, 23], [46, 21]], helm);
  poly(helmet, [[18, 34], [48, 34], [44, 42], [20, 41]], dark);
  poly(helmet, [[6, 18], [16, 16], [16, 32], [7, 30]], dark);
  poly(helmet, [[8, 20], [14, 20], [14, 28], [8, 28]], [pal.k, pal.s, pal.d, pal.m]);
  for (let x = 32; x <= 58; x++) {
    put(helmet, x, 22, "#1a1612");
    put(helmet, x, 23, visor);
    put(helmet, x, 24, visor);
    put(helmet, x, 25, visor);
    put(helmet, x, 26, "#2a2218");
  }
  put(helmet, 55, 23, "#f0e0b0");
  put(helmet, 56, 24, visor);
  put(helmet, 16, 12, pal.h);
  put(helmet, 30, 8, "#c5ced6");
  outline(helmet);
  return helmet;
}

function drawSpecialistBuf(p, cosmetics, time) {
  const pal = suitOf(cosmetics.suit);
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const ramp = [pal.k, pal.d, pal.m, pal.l];
  const plate = [pal.s, pal.d, pal.m, pal.h];
  const boot = [pal.k, pal.b, pal.d, pal.m];
  const pack = [pal.k, pal.p, pal.s, pal.m];
  const crouch = !!p.crouch;
  const limp = p.hp < p.maxHp * 0.38;
  const moving = !!p.moving;
  const phase = p.walk || 0;
  const bob = moving ? Math.round(Math.abs(Math.sin(phase)) * 2) : 0;
  const face = p.face || 1;
  let pitch = localPitch(p.aim || 0, face);
  pitch = Math.max(-0.35, Math.min(0.44, pitch));
  const buf = makeBuf(168, 156);
  const feet = 148 - bob;
  const hip = feet - (crouch ? 34 : 52);
  const lean = Math.round(pitch * 8);
  const chest = hip - (crouch ? 24 : 38) + Math.round(pitch * 2);
  const stride = moving ? Math.sin(phase) * (limp ? 5 : 10) : (crouch ? 4 : 2);
  const nearLift = moving ? Math.max(0, Math.sin(phase)) * (limp ? 2 : 4) : 0;
  const farLift = moving ? Math.max(0, -Math.sin(phase)) * (limp ? 4 : 3) : 0;

  // far leg, behind the near stride
  const farHipX = 62 - stride * 0.3;
  const farKneeX = 56 - stride * 0.9;
  const farKneeY = hip + (crouch ? 14 : 22) - farLift;
  const farFootX = 52 - stride * 1.05;
  const farFootY = feet - farLift;
  capsule(buf, farHipX, hip + 2, farKneeX, farKneeY, 5.4, ramp, 0.3);
  capsule(buf, farKneeX, farKneeY, farFootX + 2, farFootY - 7, 4.6, ramp, 0.3);
  ellipse(buf, farKneeX, farKneeY, 5.4, 4.6, plate, 0.2);
  drawBoot(buf, farFootX, farFootY, boot, 12);

  // backpack on the back, behind the carrier
  const packX = 40 + lean * 0.2;
  poly(buf, [
    [packX, chest + 4], [packX + 18, chest + 1], [packX + 20, chest + 36], [packX + 2, chest + 40], [packX - 4, chest + 18],
  ], pack);
  poly(buf, [[packX + 3, chest + 8], [packX + 14, chest + 7], [packX + 14, chest + 16], [packX + 3, chest + 17]], [pal.k, pal.s, pal.p, pal.m]);
  capsule(buf, packX + 8, chest + 18, packX + 10, chest + 32, 2.2, pack, 0.15);
  put(buf, packX + 8, chest + 6, (time % 2.4) < 0.18 ? "#d8c8a0" : pal.led);
  put(buf, packX + 9, chest + 6, pal.led);
  capsule(buf, packX + 4, chest + 34, packX + 16, chest + 36, 1.3, pack, 0.1);

  // near leg, forward tactical stride
  const nearHipX = 72 + stride * 0.2;
  const nearKneeX = 78 + stride * 0.85;
  const nearKneeY = hip + (crouch ? 14 : 22) - nearLift;
  const nearFootX = 80 + stride * 1.15;
  const nearFootY = feet - nearLift;
  capsule(buf, nearHipX, hip + 2, nearKneeX, nearKneeY, 5.8, plate, 0.28);
  capsule(buf, nearKneeX, nearKneeY, nearFootX + 1, nearFootY - 7, 4.8, plate, 0.28);
  ellipse(buf, nearKneeX + 1, nearKneeY, 5.8, 5, plate, 0.18);
  put(buf, nearKneeX + 2, nearKneeY - 1, pal.h);
  drawBoot(buf, nearFootX, nearFootY, boot, 14);
  // thigh pouch
  poly(buf, [[nearHipX + 2, hip + 8], [nearHipX + 10, hip + 8], [nearHipX + 10, hip + 16], [nearHipX + 2, hip + 16]], [pal.k, pal.s, pal.d, pal.m]);

  // pelvis and plate carrier, chest facing the corridor
  poly(buf, [[56, hip - 6], [82, hip - 7], [84, hip + 5], [54, hip + 5]], ramp);
  poly(buf, [
    [54, chest + 4], [78 + lean * 0.15, chest], [86, chest + 8], [84, hip - 2], [70, hip + 1], [56, hip - 2], [50, chest + 16],
  ], plate);
  // mag pouches
  poly(buf, [[62, chest + 12], [72, chest + 12], [72, chest + 22], [62, chest + 22]], [pal.k, pal.s, pal.d, pal.m]);
  poly(buf, [[73, chest + 12], [83, chest + 12], [83, chest + 22], [73, chest + 22]], [pal.k, pal.s, pal.d, pal.m]);
  poly(buf, [[64, chest + 24], [82, chest + 23], [82, chest + 29], [64, chest + 30]], [pal.k, pal.s, pal.d, pal.l]);
  put(buf, 66, chest + 14, pal.l);
  put(buf, 77, chest + 14, pal.l);
  if (pal.stripe) capsule(buf, 58, chest + 10, 82, chest + 11, 1.1, [pal.stripe, pal.stripe, pal.t, pal.h], 0.05);
  if (p.hp < p.maxHp * 0.5) {
    put(buf, 80, chest + 16, PAL.blood);
    put(buf, 81, chest + 18, PAL.bloodDeep);
    put(buf, 79, chest + 20, PAL.bloodDeep);
  }

  // neck into the helmet
  const neckX = 74 + lean * 0.25;
  const neckY = chest - 2;
  capsule(buf, neckX - 1, neckY + 8, neckX + 2, chest + 6, 3.6, ramp, 0.15);

  const hx = neckX + 2;
  const hy = chest + 4;
  stampRot(buf, drawHelmet(pal, visor), hx, hy, 20, 36, pitch);

  // arms follow the same pitch as the helmet and gun
  const shoulderX = 78;
  const shoulderY = chest + 12;
  const reach = p.gun === "rail" ? 36 : p.gun === "carbine" || p.gun === "shotgun" ? 32 : 24;
  const handX = shoulderX + Math.cos(pitch) * reach;
  const handY = shoulderY + Math.sin(pitch) * reach;
  const supportX = handX - Math.cos(pitch) * 13;
  const supportY = handY - Math.sin(pitch) * 13 + 1;
  capsule(buf, shoulderX - 8, shoulderY + 4, supportX, supportY, 4.4, ramp, 0.22);
  capsule(buf, shoulderX + 1, shoulderY, handX, handY, 4.6, plate, 0.22);
  ellipse(buf, shoulderX + 2, shoulderY + 1, 5.2, 4.4, plate, 0.12);
  ellipse(buf, supportX, supportY, 3.4, 2.8, plate, 0.1);
  ellipse(buf, handX, handY, 3.6, 3, plate, 0.1);
  put(buf, Math.round(handX + 2), Math.round(handY), pal.h);

  outline(buf);
  return {
    buf,
    ox: 68,
    oy: 148,
    pitch,
    handX,
    handY,
  };
}

export function drawPlayer(ctx, p, cosmetics, time) {
  const face = p.face || 1;
  const pitchKey = Math.round(localPitch(p.aim || 0, face) * 14);
  const walkKey = p.moving ? Math.round((((p.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 2.2) : 0;
  const led = (time % 2.4) < 0.18 ? 1 : 0;
  const key = ["sp5", cosmetics.suit, cosmetics.visor, p.gun || "pistol", pitchKey, walkKey, p.crouch ? 1 : 0, p.moving ? 1 : 0, p.hp < p.maxHp * 0.38 ? 1 : 0, p.hp < p.maxHp * 0.5 ? 1 : 0, led].join(":");
  let built = canvasCache.get(key);
  if (!built) {
    const made = drawSpecialistBuf(p, cosmetics, time);
    made.canvas = bufCanvas(made.buf);
    built = remember(key, made);
  }
  const dx = Math.round(p.x) - (face > 0 ? built.ox : built.buf.w - built.ox);
  const dy = Math.round(p.y) - built.oy;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(Math.round(p.x) - 20, Math.round(p.y) - 2, 44, 3);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (face < 0) {
    ctx.translate(dx + built.buf.w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(built.canvas, 0, 0);
  } else ctx.drawImage(built.canvas, dx, dy);
  ctx.restore();

  const pitch = built.pitch;
  const aim = face > 0 ? pitch : Math.PI - pitch;
  const handX = face > 0 ? dx + built.handX : dx + built.buf.w - built.handX;
  const handY = dy + built.handY;
  drawGun(ctx, p.gun || "pistol", handX, handY, aim, p.recoil || 0);
  if (p.lamp) {
    const len = gunLength(p.gun) * 0.62;
    const lx = handX + Math.cos(aim) * len;
    const ly = handY + Math.sin(aim) * len + 3;
    ctx.fillStyle = "#d8c8a0";
    ctx.fillRect(Math.round(lx), Math.round(ly), 2, 2);
    ctx.fillStyle = "#f2e6c4";
    ctx.fillRect(Math.round(lx + Math.cos(aim) * 2), Math.round(ly + Math.sin(aim) * 2), 1, 1);
  }
}

function drawSkull(buf, cx, cy, rx, ry, bone, socket, jawDrop) {
  ellipse(buf, cx, cy, rx, ry, bone, 0.16);
  // brow, sockets, nasal cavity, cheek hollow
  capsule(buf, cx - rx * 0.45, cy - ry * 0.15, cx + rx * 0.55, cy - ry * 0.22, 1.3, bone, 0.05);
  ellipse(buf, cx + rx * 0.18, cy - ry * 0.05, rx * 0.22, ry * 0.2, socket, 0.05);
  ellipse(buf, cx + rx * 0.52, cy - ry * 0.02, rx * 0.16, ry * 0.16, socket, 0.05);
  put(buf, Math.round(cx + rx * 0.42), Math.round(cy + ry * 0.18), socket[0]);
  put(buf, Math.round(cx + rx * 0.5), Math.round(cy + ry * 0.28), socket[1]);
  // slack jaw
  const jy = cy + ry * 0.55 + jawDrop;
  capsule(buf, cx - rx * 0.15, jy, cx + rx * 0.72, jy + jawDrop * 0.3, 2.1, bone, 0.08);
  put(buf, Math.round(cx + rx * 0.35), Math.round(jy - 1), "#cfc8b8");
  put(buf, Math.round(cx + rx * 0.5), Math.round(jy - 1), "#a9a396");
  put(buf, Math.round(cx + rx * 0.62), Math.round(jy), "#8a8074");
  put(buf, Math.round(cx + rx * 0.28), Math.round(jy + 1), PAL.bloodDeep);
}

function drawHusk(ctx, m, time) {
  const face = m.face || 1;
  const walkKey = Math.round((((m.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 2);
  const jawKey = Math.sin(time * 5.5 + (m.id || 0)) > 0.15 ? 1 : 0;
  const twitchKey = Math.sin(time * 11 + (m.x || 0) * 0.02) > 0.7 ? 1 : 0;
  const woundKey = m.maxHp ? Math.round((1 - Math.max(0, m.hp) / m.maxHp) * 3) : 0;
  const cacheKey = ["husk4", walkKey, jawKey, twitchKey, woundKey].join(":");
  const cached = canvasCache.get(cacheKey);
  const feet = 142;
  if (cached) {
    const dx = Math.round(m.x) - (face > 0 ? 52 : 68);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (face < 0) { ctx.translate(dx + cached.width, Math.round(m.y) - feet); ctx.scale(-1, 1); ctx.drawImage(cached, 0, 0); }
    else ctx.drawImage(cached, dx, Math.round(m.y) - feet);
    ctx.restore();
    return;
  }
  const step = Math.sin(m.walk || 0);
  const twitch = twitchKey ? 2 : 0;
  const jaw = jawKey ? 3 : 1;
  const wound = woundKey / 3;
  const buf = makeBuf(120, 150);
  const flesh = ["#2a2622", "#403830", "#5a5248", "#746c60"];
  const rag = ["#1a1816", "#2a2824", "#3e3a34", "#565048"];
  const bone = ["#6a6258", "#8e8678", "#b7b0a2", "#d8d0c0"];
  const socket = ["#120e0c", "#1c1612", "#2a221c", "#3a322c"];
  const gore = ["#3a0e12", "#4c1014", "#6a181c", "#7a181e"];
  const drag = 8 + step * 5;

  // rear dragging leg
  capsule(buf, 48, feet - 64, 42 - step * 3, feet - 32, 4.6, flesh, 0.35);
  capsule(buf, 42 - step * 3, feet - 32, 38 - step, feet - 5, 3.6, flesh, 0.35);
  ellipse(buf, 36 - step, feet - 2, 7, 2.8, flesh, 0.2);
  put(buf, 34 - step, feet - 3, bone[2]);
  // forward uneven leg
  capsule(buf, 60, feet - 62, 70 + step * 3, feet - 30, 4.8, flesh, 0.35);
  capsule(buf, 70 + step * 3, feet - 30, 78 + drag * 0.2, feet - 4, 3.5, flesh, 0.4);
  ellipse(buf, 80 + drag * 0.2, feet - 2, 8, 2.8, flesh, 0.2);

  // shredded station rags, hanging in strips
  poly(buf, [[40, feet - 72], [68, feet - 76], [70, feet - 52], [46, feet - 48], [36, feet - 58]], rag);
  capsule(buf, 42, feet - 50, 38, feet - 20, 1.6, rag, 0.1);
  capsule(buf, 50, feet - 48, 48, feet - 16, 1.4, rag, 0.1);
  capsule(buf, 62, feet - 50, 66, feet - 18, 1.5, rag, 0.1);
  capsule(buf, 68, feet - 54, 74, feet - 24, 1.3, rag, 0.1);

  // hunched torso, side profile
  poly(buf, [
    [40, feet - 78], [50, feet - 100], [72, feet - 98], [86, feet - 82],
    [82, feet - 58], [62, feet - 50], [42, feet - 58],
  ], flesh);
  poly(buf, [[44, feet - 86], [56, feet - 98], [68, feet - 94], [60, feet - 74]], rag);

  // exposed ribs and dried cavity
  for (let i = 0; i < 7; i++) {
    const y = feet - 90 + i * 4.4;
    const reach = 18 - Math.abs(i - 3) * 1.2;
    capsule(buf, 56, y, 56 + reach, y + 1.6, 1.35, bone, 0.06);
    put(buf, Math.round(56 + reach), Math.round(y), bone[3]);
    put(buf, Math.round(58 + reach * 0.5), Math.round(y - 1), bone[2]);
  }
  capsule(buf, 70, feet - 86, 74, feet - 60, 1.5, gore, 0.1);
  if (wound > 0.2) capsule(buf, 64, feet - 74, 78, feet - 62, 2.2, gore, 0.15);

  // long hanging arms with joints
  capsule(buf, 48, feet - 84, 36, feet - 52 + twitch, 3.3, flesh, 0.3);
  ellipse(buf, 36, feet - 50 + twitch, 3.2, 3, bone, 0.1);
  capsule(buf, 36, feet - 48 + twitch, 32, feet - 16, 2.4, bone, 0.2);
  put(buf, 31, feet - 14, bone[3]);
  put(buf, 33, feet - 12, bone[2]);
  capsule(buf, 78, feet - 80, 94, feet - 50 - twitch, 3.1, flesh, 0.3);
  ellipse(buf, 94, feet - 48 - twitch, 3, 2.8, bone, 0.1);
  capsule(buf, 94, feet - 46 - twitch, 98, feet - 14, 2.3, bone, 0.2);
  put(buf, 99, feet - 12, bone[3]);
  put(buf, 97, feet - 10, bone[2]);

  // snapped neck and gaunt skull facing forward
  capsule(buf, 74, feet - 96, 86, feet - 108, 3.2, flesh, 0.2);
  drawSkull(buf, 96, feet - 118, 15, 13, bone, socket, jaw);
  // torn scalp
  put(buf, 88, feet - 124, flesh[2]);
  put(buf, 90, feet - 126, gore[2]);

  outline(buf);
  const canvas = bufCanvas(buf);
  remember(cacheKey, canvas);
  const dx = Math.round(m.x) - (face > 0 ? 52 : 68);
  blit(ctx, buf, dx, Math.round(m.y) - feet, face < 0);
}

function drawSkitterer(ctx, m, time) {
  const face = m.face || 1;
  const frozen = !!m.frozen;
  const phase = frozen ? 0.2 : (m.walk || 0);
  const walkKey = frozen ? 0 : Math.round((((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * 2);
  const cacheKey = ["skit4", walkKey, m.ceil ? 1 : 0, frozen ? 1 : 0].join(":");
  const cached = canvasCache.get(cacheKey);
  if (cached) {
    const dx = Math.round(m.x) - (face > 0 ? 70 : 86);
    const dy = m.ceil ? Math.round(m.y) - 6 : Math.round(m.y) - 78;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (face < 0) { ctx.translate(dx + cached.width, dy); ctx.scale(-1, 1); ctx.drawImage(cached, 0, 0); }
    else ctx.drawImage(cached, dx, dy);
    ctx.restore();
    return;
  }
  const buf = makeBuf(156, 84);
  const bone = ["#6a6258", "#8e8678", "#b7b0a2", "#d8d0c0"];
  const shade = ["#2c2824", "#464038", "#62584e", "#7c7266"];
  const socket = ["#120e0c", "#1c1612", "#2a221c", "#3a322c"];
  const bodyY = m.ceil ? 28 : 36;

  // low curved spine and darker belly
  capsule(buf, 38, bodyY + 8, 106, bodyY, 12, shade, 0.28);
  capsule(buf, 44, bodyY + 14, 100, bodyY + 9, 5.2, ["#1e1a16", "#2c2824", "#3c3630", "#4e463e"], 0.18);
  for (let i = 0; i < 9; i++) {
    const x = 48 + i * 6;
    const y = bodyY + Math.sin(i * 0.7) * 2.4;
    capsule(buf, x, y - 11, x + 2, y + 9, 1.45, bone, 0.05);
    put(buf, x, Math.round(y - 10), bone[3]);
  }
  capsule(buf, 46, bodyY - 4, 100, bodyY - 8, 1.8, bone, 0.08);
  for (let i = 0; i < 7; i++) put(buf, 52 + i * 7, Math.round(bodyY - 7 + Math.sin(i) ), bone[2]);

  const legs = [
    [52, bodyY + 8, -1],
    [68, bodyY + 10, 1],
    [86, bodyY + 8, -1],
    [100, bodyY + 6, 1],
  ];
  legs.forEach((leg, i) => {
    const swing = frozen ? 0 : Math.sin(phase * 1.7 + i * 1.5);
    const lift = frozen ? 0 : Math.max(0, Math.sin(phase * 1.7 + i * 1.5)) * 6;
    const kneeX = leg[0] + leg[2] * (11 + swing * 4);
    const kneeY = bodyY + 16 - lift * 0.15;
    const footX = leg[0] + leg[2] * (20 + swing * 7);
    const footY = 78 - lift;
    capsule(buf, leg[0], leg[1], kneeX, kneeY, 2.8, shade, 0.18);
    ellipse(buf, kneeX, kneeY, 3.4, 3.1, bone, 0.08);
    capsule(buf, kneeX, kneeY, footX, footY - 1, 2.1, bone, 0.12);
    put(buf, Math.round(footX), Math.round(footY), bone[3]);
    put(buf, Math.round(footX) + leg[2], Math.round(footY - 1), bone[2]);
  });

  drawSkull(buf, 118, bodyY - 3, 16, 13, bone, socket, 2);
  put(buf, 114, bodyY - 6, "#9aafbc");
  put(buf, 122, bodyY - 6, "#9aafbc");

  outline(buf);
  remember(cacheKey, bufCanvas(buf));
  const dx = Math.round(m.x) - (face > 0 ? 70 : 86);
  const dy = m.ceil ? Math.round(m.y) - 6 : Math.round(m.y) - 78;
  blit(ctx, buf, dx, dy, face < 0);
  void time;
}

function drawBrute(ctx, m, time) {
  const face = m.face || 1;
  const walkKey = Math.round((((m.walk || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) * 1.6);
  const cableKey = Math.round((Math.sin(time * 1.4) + 1) * 2);
  const woundKey = m.maxHp ? Math.round((1 - Math.max(0, m.hp) / m.maxHp) * 3) : 0;
  const cacheKey = ["brute5", walkKey, cableKey, woundKey].join(":");
  const cached = canvasCache.get(cacheKey);
  const feet = 222;
  if (cached) {
    const dx = Math.round(m.x) - (face > 0 ? 78 : 102);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (face < 0) { ctx.translate(dx + cached.width, Math.round(m.y) - feet); ctx.scale(-1, 1); ctx.drawImage(cached, 0, 0); }
    else ctx.drawImage(cached, dx, Math.round(m.y) - feet);
    ctx.restore();
    return;
  }
  const step = Math.sin(m.walk || 0);
  const smash = Math.max(0, Math.sin(m.walk || 0));
  const wound = woundKey / 3;
  const buf = makeBuf(180, 230);
  const flesh = ["#241c18", "#3a2c26", "#524038", "#6a564c"];
  const rust = ["#2a1c16", "#3a271f", "#5a3d2e", "#6e4a38"];
  const plate = ["#12161a", "#2a3038", "#464f5a", "#6a7580"];
  const bone = ["#6a6258", "#8e8678", "#b7b0a2", "#d8d0c0"];
  const socket = ["#120e0c", "#1c1612", "#2a221c", "#3a322c"];
  const gore = ["#2a0c10", "#4c1014", "#5e1418", "#6e1a1e"];

  // rear dragging limb
  capsule(buf, 58, feet - 96, 44 - step * 3, feet - 48, 11, flesh, 0.35);
  capsule(buf, 44 - step * 3, feet - 48, 38, feet - 8, 9, flesh, 0.35);
  ellipse(buf, 36, feet - 4, 15, 5.5, flesh, 0.2);
  put(buf, 30, feet - 5, rust[2]);

  // massive forward smashing limb
  const smashX = 112 + smash * 8;
  const smashY = feet - 16 - smash * 14;
  capsule(buf, 92, feet - 104, smashX, smashY - 22, 13, flesh, 0.32);
  capsule(buf, smashX, smashY - 22, smashX + 14, smashY, 11, rust, 0.28);
  ellipse(buf, smashX + 16, smashY + 2, 16, 9, rust, 0.22);
  put(buf, Math.round(smashX + 22), Math.round(smashY), bone[3]);
  put(buf, Math.round(smashX + 10), Math.round(smashY - 4), plate[2]);

  // torso fused with hull plating
  poly(buf, [
    [46, feet - 148], [70, feet - 186], [112, feet - 178], [132, feet - 142],
    [124, feet - 98], [84, feet - 86], [48, feet - 108],
  ], flesh);
  poly(buf, [
    [48, feet - 164], [72, feet - 198], [108, feet - 188], [118, feet - 168], [100, feet - 148], [64, feet - 144],
  ], plate);
  poly(buf, [
    [108, feet - 176], [132, feet - 158], [124, feet - 132], [104, feet - 140],
  ], rust);
  capsule(buf, 58, feet - 176, 104, feet - 168, 2.4, plate, 0.12);
  put(buf, 68, feet - 178, plate[3]);
  put(buf, 88, feet - 182, plate[3]);
  put(buf, 104, feet - 170, plate[2]);
  // rust streaks on the plate
  put(buf, 74, feet - 170, rust[2]);
  put(buf, 75, feet - 164, rust[1]);
  put(buf, 96, feet - 160, rust[2]);

  // exposed rib cavity
  for (let i = 0; i < 8; i++) {
    const y = feet - 152 + i * 6.2;
    capsule(buf, 74, y, 108 - Math.abs(i - 3), y + 2, 1.35, bone, 0.08);
  }
  ellipse(buf, 94, feet - 128, 10, 14, gore, 0.16);
  put(buf, 94, feet - 128, gore[0]);
  for (let i = 0; i < 5; i++) capsule(buf, 80, feet - 142 + i * 7, 106, feet - 140 + i * 7, 1.1, bone, 0.05);
  if (wound > 0.25) capsule(buf, 86, feet - 120, 106, feet - 108, 2.6, gore, 0.15);

  // dangling cables
  for (let i = 0; i < 5; i++) {
    const x = 54 + i * 7;
    const sway = Math.sin(cableKey + i) * 3;
    capsule(buf, x, feet - 148, x + sway, feet - 112 - i * 2, 1.05, ["#14100e", "#241c18", "#3a271f", "#5a3d2e"], 0.1);
  }

  // cracked skull facing forward
  drawSkull(buf, 110, feet - 200, 19, 17, bone, socket, 3);
  capsule(buf, 98, feet - 208, 116, feet - 190, 1.1, ["#2a2420", "#3a322c", "#4a4038", "#5a5048"], 0.1);
  put(buf, 102, feet - 206, bone[1]);

  // smaller rear arm
  capsule(buf, 54, feet - 140, 34, feet - 102 + step * 5, 6.2, flesh, 0.3);
  capsule(buf, 34, feet - 102 + step * 5, 28, feet - 72, 5.2, rust, 0.25);
  put(buf, 26, feet - 70, bone[2]);

  outline(buf);
  remember(cacheKey, bufCanvas(buf));
  const dx = Math.round(m.x) - (face > 0 ? 78 : 102);
  blit(ctx, buf, dx, Math.round(m.y) - feet, face < 0);
}

export function drawMonster(ctx, m, time) {
  if (m.type === "stalker") drawSkitterer(ctx, m, time);
  else if (m.type === "brute") drawBrute(ctx, m, time);
  else drawHusk(ctx, m, time);
}

export function eyePoints(m) {
  const face = m.face || 1;
  if (m.type === "stalker") {
    const bodyY = m.ceil ? m.y + 18 : m.y - 40;
    return [
      { x: m.x + face * 40, y: bodyY - 6 },
      { x: m.x + face * 48, y: bodyY - 6 },
    ];
  }
  if (m.type === "brute") {
    return [
      { x: m.x + face * 28, y: m.y - 200 },
      { x: m.x + face * 36, y: m.y - 199 },
    ];
  }
  return [
    { x: m.x + face * 40, y: m.y - 118 },
    { x: m.x + face * 48, y: m.y - 117 },
  ];
}

export function drawEyeGlints(ctx, monsters, camX, camY, player, litFn) {
  for (const m of monsters) {
    if (m.dead) continue;
    const dist = Math.hypot(m.x - player.x, m.y - player.y);
    if (dist < 72 || dist > 460) continue;
    const lit = litFn(m);
    if (lit && dist < 180) continue;
    const pulse = 0.45 + 0.4 * Math.abs(Math.sin(performance.now() / 400 + m.x));
    const fade = dist > 360 ? 0.45 : 0.85;
    const a = pulse * fade * (lit ? 0.55 : 1);
    for (const e of eyePoints(m)) {
      const x = Math.round(e.x - camX);
      const y = Math.round(e.y - camY);
      ctx.fillStyle = `rgba(165, 205, 230, ${0.22 * a})`;
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = `rgba(224, 240, 252, ${a})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

export function drawCorpse(ctx, c) {
  const key = "corpse3";
  let canvas = canvasCache.get(key);
  if (!canvas) {
    const buf = makeBuf(84, 30);
    const flesh = ["#241c18", "#3a2c26", "#524038", "#6a564c"];
    const bone = ["#5c564c", "#7a7268", "#a9a396", "#cfc8b8"];
    capsule(buf, 14, 16, 54, 18, 5.5, flesh, 0.3);
    ellipse(buf, 62, 14, 8, 6, bone, 0.15);
    put(buf, 64, 13, "#120e0c");
    put(buf, 67, 13, "#120e0c");
    capsule(buf, 10, 23, 66, 24, 1.6, [PAL.bloodDeep, PAL.blood, PAL.bloodDeep, PAL.blood], 0.1);
    outline(buf);
    canvas = remember(key, bufCanvas(buf));
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, Math.round(c.x) - 38, Math.round(c.y) - 28);
}

function propCanvas(key, build) {
  let canvas = canvasCache.get(key);
  if (canvas) return canvas;
  return remember(key, bufCanvas(build()));
}

export function drawProp(ctx, prop, time) {
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);
  ctx.imageSmoothingEnabled = false;
  if (prop.kind === "crate") {
    const canvas = propCanvas("crate3", () => {
      const buf = makeBuf(40, 32);
      poly(buf, [[3, 7], [36, 6], [37, 28], [4, 29]], ["#2a1c16", "#3a271f", "#5a3d2e", "#6e4a38"]);
      capsule(buf, 6, 16, 34, 16, 1.1, ["#2a1c16", "#3a271f", "#5a3d2e", "#6e4a38"], 0.05);
      put(buf, 8, 10, "#6a7580");
      put(buf, 30, 10, "#6a7580");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 20, y - 30);
    return;
  }
  if (prop.kind === "locker") {
    const canvas = propCanvas("locker3", () => {
      const buf = makeBuf(36, 60);
      poly(buf, [[3, 3], [32, 3], [33, 56], [4, 57]], ["#12161a", "#2a3038", "#464f5a", "#6a7580"]);
      capsule(buf, 8, 16, 28, 16, 0.8, ["#0b0d10", "#181c22", "#2a3038", "#3a434c"], 0.05);
      capsule(buf, 8, 36, 28, 36, 0.8, ["#0b0d10", "#181c22", "#2a3038", "#3a434c"], 0.05);
      put(buf, 26, 20, PAL.amber);
      put(buf, 26, 40, PAL.amber);
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 18, y - 58);
    return;
  }
  if (prop.kind === "console") {
    const on = Math.sin(time * 6 + prop.x) > 0.1;
    const canvas = propCanvas(on ? "console3a" : "console3b", () => {
      const buf = makeBuf(38, 38);
      poly(buf, [[2, 2], [35, 2], [36, 35], [3, 36]], ["#12161a", "#181c22", "#2a3038", "#464f5a"]);
      poly(buf, [[5, 5], [32, 5], [32, 26], [5, 26]], ["#101820", "#1c2830", "#24343c", "#2a4048"]);
      put(buf, 10, 12, on ? "#4a6a52" : "#1a3020");
      put(buf, 11, 12, on ? "#6a8a62" : "#1a3020");
      put(buf, 22, 12, "#6a181c");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 19, y - 37);
    return;
  }
  if (prop.kind === "gurney") {
    const canvas = propCanvas("gurney3", () => {
      const buf = makeBuf(68, 36);
      capsule(buf, 6, 16, 60, 16, 2.2, ["#2a3038", "#464f5a", "#5a6570", "#6a7580"], 0.1);
      poly(buf, [[6, 8], [60, 8], [60, 16], [6, 16]], ["#6a6258", "#8a8074", "#a9a396", "#cfc8b8"]);
      put(buf, 14, 11, PAL.blood);
      put(buf, 16, 12, PAL.bloodDeep);
      capsule(buf, 12, 18, 12, 32, 1.4, ["#181c22", "#2a3038", "#3a434c", "#464f5a"], 0.05);
      capsule(buf, 54, 18, 54, 32, 1.4, ["#181c22", "#2a3038", "#3a434c", "#464f5a"], 0.05);
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 34, y - 34);
    return;
  }
  if (prop.kind === "cryo") {
    const flicker = Math.sin(time * 2.2 + prop.x) > -0.15;
    const canvas = propCanvas(flicker ? "cryo3a" : "cryo3b", () => {
      const buf = makeBuf(40, 66);
      poly(buf, [[3, 2], [36, 2], [37, 63], [4, 64]], ["#0c1218", "#142028", "#1c3038", "#2a4048"]);
      poly(buf, [[7, 8], [32, 8], [32, 50], [7, 50]], flicker ? ["#142028", "#1c3038", "#2a4048", "#3a5860"] : ["#101820", "#142028", "#1c2830", "#24343c"]);
      ellipse(buf, 20, 28, 7, 12, ["#3a342e", "#524840", "#6a6258", "#8a8074"], 0.1);
      put(buf, 18, 20, "#a9a396");
      put(buf, 22, 20, "#120e0c");
      outline(buf);
      return buf;
    });
    ctx.drawImage(canvas, x - 20, y - 65);
  }
}

export function drawPickup(ctx, p, time) {
  const x = Math.round(p.x);
  const y = Math.round(p.y + Math.sin(time * 3 + p.x) * 1.2);
  if (p.kind === "ammo") {
    rect(ctx, x - 8, y - 6, 16, 10, "#3a3020");
    rect(ctx, x - 6, y - 4, 12, 6, "#8a7040");
  } else if (p.kind === "scrap") {
    rect(ctx, x - 8, y - 6, 16, 10, "#2a3038");
    rect(ctx, x - 4, y - 4, 6, 6, "#8a96a2");
  } else if (p.kind === "key") {
    rect(ctx, x - 8, y - 4, 14, 6, "#a88840");
    rect(ctx, x + 4, y - 2, 6, 8, "#a88840");
  } else if (p.kind === "cell") {
    rect(ctx, x - 6, y - 10, 12, 18, "#1a3028");
    rect(ctx, x - 4, y - 8, 8, 14, "#3a5a48");
  } else if (p.kind === "med") {
    rect(ctx, x - 8, y - 8, 16, 16, "#c8c2b4");
    rect(ctx, x - 2, y - 6, 4, 12, "#7a181e");
    rect(ctx, x - 6, y - 2, 12, 4, "#7a181e");
  }
}

export function drawCasing(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.kind === "shell") {
    rect(ctx, x, y, 7, 3, "#6a2420");
    rect(ctx, x + 5, y, 2, 3, "#a88840");
  } else {
    rect(ctx, x, y, 5, 3, "#8a7040");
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
    rect(ctx, x + 2, top, 6, h, "#2a3038");
    rect(ctx, x + tile - 8, top, 6, h, "#2a3038");
    rect(ctx, x + 4, top, 2, h, "#5a6570");
    return;
  }
  rect(ctx, x, top, tile, h, "#101419");
  rect(ctx, x + 2, top + 2, tile - 4, h - 4, seal.locked ? "#3a2420" : "#2a333c");
  rect(ctx, x + 4, top + 4, tile - 8, h - 8, seal.locked ? "#4a3028" : "#3a444e");
  for (let y = top + 8; y < bot - 12; y += 12) {
    rect(ctx, x + 6, y, tile - 12, 4, "#1a1408");
    rect(ctx, x + 6, y, 8, 4, "#8a6a30");
    rect(ctx, x + 18, y, 8, 4, "#8a6a30");
  }
  const led = seal.locked ? PAL.crimson : "#4a7a52";
  const blink = Math.sin(time * 2.2 + seal.tx) > 0 ? led : "#243028";
  rect(ctx, x + 14, top + Math.floor(h / 2), 4, 4, blink);
  rect(ctx, x + 2, bot - 6, tile - 4, 4, "#8a6a30");
}

export function drawLadder(ctx, x, y, tile) {
  rect(ctx, x + 6, y, 4, tile, "#464f5a");
  rect(ctx, x + tile - 10, y, 4, tile, "#464f5a");
  rect(ctx, x + 6, y + 8, tile - 12, 3, "#5a6570");
  rect(ctx, x + 6, y + 22, tile - 12, 3, "#3a444e");
}

export function drawSuitIcon(canvas, suitId, visorId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#12161A";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(Math.floor(canvas.width / 2), canvas.height - 2);
  g.scale(0.52, 0.52);
  drawPlayer(g, {
    x: 0, y: 0, face: 1, aim: -0.06, walk: 0.4, moving: false,
    hp: 100, maxHp: 100, recoil: 0, gun: "carbine", lamp: true, crouch: false,
  }, { suit: suitId, visor: visorId }, 0.2);
  g.restore();
}

export { rect, px };
