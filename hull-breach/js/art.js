import { TILE, T, tileAt } from "./maps.js";
import {
  PAL, SUIT_PAL, VISOR_PAL, LAMP_PAL,
  drawGun, drawGunIcon, drawPlayer, drawMonster, drawCorpse, drawProp,
  drawPickup, drawCasing, drawDoor as drawDoorSprite, drawLadder, drawSuitIcon,
  drawEyeGlints, gunLength, rect,
} from "./sprites.js";

export { SUIT_PAL, VISOR_PAL, LAMP_PAL, drawGun, drawGunIcon, drawPlayer, drawMonster, drawCorpse, drawProp, drawPickup, drawCasing, drawSuitIcon, drawEyeGlints, gunLength };

export function drawDoor(ctx, seal, map, time) {
  drawDoorSprite(ctx, seal, map, time, TILE);
}

function hash(tx, ty) {
  return (tx * 17 + ty * 31) & 255;
}

function dither(ctx, x, y, n, col) {
  if ((n & 3) === 0) rect(ctx, x, y, 1, 1, col);
}

const tileCache = new Map();
function cachedTile(key, paint) {
  let canvas = tileCache.get(key);
  if (canvas) return canvas;
  canvas = document.createElement("canvas");
  canvas.width = TILE;
  canvas.height = TILE;
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  paint(g);
  tileCache.set(key, canvas);
  return canvas;
}

export function drawColumn(ctx, map, tx, ty, camX, camY, time) {
  const tile = tileAt(map, tx, ty);
  const x = Math.round(tx * TILE - camX);
  const y = Math.round(ty * TILE - camY);
  const n = hash(tx, ty);
  const aboveWall = ty > 0 && tileAt(map, tx, ty - 1) === T.WALL;
  const belowFloor = ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR;
  const baseKey = [tile, n, tx % 8, ty % 5, aboveWall ? 1 : 0, belowFloor ? 1 : 0, tx % 4, tx % 6, tx % 3].join(":");
  const canvas = cachedTile(baseKey, (g) => paintTile(g, map, tx, ty, 0, 0, 0, true));
  ctx.drawImage(canvas, x, y);
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
    paintTile(ctx, map, tx, ty, x, y, time, false);
  }
}

function paintTile(ctx, map, tx, ty, x, y, time, baseOnly = false) {
  const tile = tileAt(map, tx, ty);
  const n = hash(tx, ty);

  if (tile === T.WALL) {
    rect(ctx, x, y, TILE, TILE, "#12161b");
    rect(ctx, x + 1, y + 1, TILE - 2, TILE - 2, "#222830");
    rect(ctx, x + 2, y + 2, TILE - 4, 2, "#464f5a");
    rect(ctx, x + 2, y + 4, TILE - 4, 1, "#2a3038");
    rect(ctx, x + 2, y + TILE - 4, TILE - 4, 2, "#0b0d10");
    rect(ctx, x + 4, y + 6, 2, 2, "#5a6570");
    rect(ctx, x + TILE - 7, y + TILE - 8, 2, 2, "#2a3038");
    if (n % 5 === 0) rect(ctx, x + 8, y + 16, 10, 2, PAL.rustDark);
    if (n % 7 === 0) rect(ctx, x + 14, y + 10, 5, 3, PAL.rustMid);
    if (tx % 4 === 0) rect(ctx, x, y, 2, TILE, "#0b0d10");
    dither(ctx, x + 10, y + 20, n, "#1a2026");
    return;
  }
  if (tile === T.PIPE) {
    rect(ctx, x, y, TILE, TILE, "#0c1014");
    rect(ctx, x, y + 4, TILE, 10, PAL.rustDark);
    rect(ctx, x, y + 6, TILE, 4, PAL.rustMid);
    rect(ctx, x, y + 6, TILE, 1, "#6a4a38");
    rect(ctx, x, y + 18, TILE, 8, "#1c2830");
    rect(ctx, x, y + 20, TILE, 2, "#464f5a");
    rect(ctx, x + ((tx * 5) % 24), y + 18, 3, 8, "#5a6570");
    if (tx % 6 === 0) rect(ctx, x + 12, y + 26, 2, 5, "#2a221c");
    return;
  }
  if (tile === T.FLOOR) {
    rect(ctx, x, y, TILE, TILE, "#1a2026");
    rect(ctx, x, y, TILE, 3, "#5a6570");
    rect(ctx, x, y + 3, TILE, 2, "#464f5a");
    rect(ctx, x, y + 5, TILE, 2, "#8a6a30");
    for (let i = 2; i < TILE - 2; i += 4) {
      rect(ctx, x + i, y + 10, 2, 16, "#0c1014");
      rect(ctx, x + i + 2, y + 10, 1, 16, "#2a333c");
    }
    rect(ctx, x, y + TILE - 4, TILE, 4, "#0b0d10");
    if (n % 4 === 0) rect(ctx, x + 6, y + 16, 3, 2, PAL.rustDark);
    return;
  }
  if (tile === T.WINDOW) {
    rect(ctx, x, y, TILE, TILE, "#070b12");
    rect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, "#05080e");
    const star = (tx * 17 + ty * 9) % 11;
    rect(ctx, x + 6 + (star % 16), y + 6 + (star % 12), 1, 1, "#cfc8b8");
    rect(ctx, x + 18, y + 16, 1, 1, "#8a9098");
    rect(ctx, x, y, TILE, 2, "#5a6570");
    rect(ctx, x, y + TILE - 2, TILE, 2, "#2a3038");
    rect(ctx, x, y, 2, TILE, "#464f5a");
    return;
  }
  if (tile === T.VENT) {
    rect(ctx, x, y, TILE, TILE, PAL.hullBase);
    rect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, "#141a20");
    for (let i = 6; i < TILE - 4; i += 4) rect(ctx, x + 4, y + i, TILE - 8, 2, "#0b0d10");
    rect(ctx, x + 2, y + 2, TILE - 4, 2, PAL.steelMid);
    return;
  }
  if (tile === T.LADDER) {
    rect(ctx, x, y, TILE, TILE, "#141a20");
    rect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, "#1c2228");
    drawLadder(ctx, x, y, TILE);
    return;
  }
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
    if (baseOnly) {
      const shade = 18 + (n % 6);
      rect(ctx, x, y, TILE, TILE, `rgb(${shade + 6},${shade + 10},${shade + 14})`);
      rect(ctx, x + 2, y + 2, TILE - 4, 1, "#2a333c");
      if (tx % 2 === 0) rect(ctx, x, y, 1, TILE, "#101419");
      rect(ctx, x + 4, y + 16, TILE - 8, 1, "#1a2228");
      rect(ctx, x + 6, y + 6, 1, 1, "#464f5a");
      rect(ctx, x + 24, y + 24, 1, 1, "#2a333c");
      if (n % 6 === 0) rect(ctx, x + 10, y + 20, 8, 2, PAL.rustDark);
      if (n % 11 === 0) {
        rect(ctx, x + 12, y + 8, 2, 10, PAL.blood);
        rect(ctx, x + 14, y + 16, 1, 6, PAL.bloodDeep);
      }
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
        rect(ctx, x, y, TILE, 8, "#1a1410");
        rect(ctx, x, y + 2, TILE, 4, PAL.rustDark);
        rect(ctx, x, y + 2, TILE, 1, PAL.rustMid);
        rect(ctx, x + ((tx * 3) % 20), y + 2, 3, 3, "#5a6570");
      }
      if (tile === T.EXIT) {
        rect(ctx, x + 4, y + 8, TILE - 8, 20, "#1a1410");
        rect(ctx, x + 6, y + 10, TILE - 12, 16, "#3a2820");
        rect(ctx, x + 8, y + 12, TILE - 16, 3, PAL.amber);
      }
    }
    if (!baseOnly) {
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && tx % 5 === 0) {
        const sway = Math.round(Math.sin(time * 1.3 + tx) * 2);
        rect(ctx, x + 14 + sway, y + 6, 2, 18, "#2a221c");
        rect(ctx, x + 14 + sway, y + 22, 2, 4, PAL.rustMid);
      }
      if (ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR && tx % 3 !== 1) {
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * Math.PI * 2 * 0.35 + tx * 0.2));
        rect(ctx, x + 4, y + TILE - 4, TILE - 8, 2, pulse > 0.7 ? PAL.amberGlow : PAL.amber);
      }
    }
  }
}

function rgb(c) {
  const h = c[0] === "#" ? c.slice(1) : c;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function put(data, w, h, x, y, col, a = 255) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const c = typeof col === "string" ? rgb(col) : col;
  const i = (y * w + x) * 4;
  data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = a;
}

function hash2(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

let titleCache = null;
function buildTitle(w, h) {
  const data = new Uint8ClampedArray(w * h * 4);
  const plot = (x, y, col, a = 255) => put(data, w, h, x, y, col, a);
  const shade = (base, x, y, lift) => {
    const g = hash2(x, y);
    return [
      Math.max(0, Math.min(255, base[0] + lift + (g - 0.5) * 8)),
      Math.max(0, Math.min(255, base[1] + lift + (g - 0.5) * 8)),
      Math.max(0, Math.min(255, base[2] + lift + (g - 0.5) * 6)),
    ];
  };
  // recessed corridor wall with panel seams, rivets, and grime
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const panelX = x & 31;
      const panelY = y & 31;
      let col = shade(panelY < 16 ? [34, 40, 48] : [26, 31, 38], x, y, y < 40 ? -6 : 0);
      if (panelX === 0 || panelY === 0) col = [14, 16, 20];
      if (panelX === 1 || panelY === 1) col = [58, 66, 76];
      if (panelX === 3 && panelY === 3) col = [92, 100, 110];
      if (hash2(x, y) > 0.978) col = [58, 39, 31];
      if (y > h - 54) col = shade([22, 26, 32], x, y, 0);
      put(data, w, h, x, y, col);
    }
  }
  // vertical conduit bank on the left of the airlock
  for (let i = 0; i < 4; i++) {
    const px = 430 + i * 16;
    for (let y = 28; y < h - 50; y++) {
      put(data, w, h, px, y, [42, 48, 56]);
      put(data, w, h, px + 1, y, [78, 86, 96]);
      put(data, w, h, px + 2, y, [36, 42, 50]);
      put(data, w, h, px + 3, y, [22, 26, 32]);
      if (y % 46 === 8) {
        for (let k = -1; k < 6; k++) put(data, w, h, px + k, y, [90, 98, 108]);
      }
      if (hash2(px, y) > 0.96) put(data, w, h, px + 1, y, [90, 61, 46]);
    }
  }
  // floor grating with a lit lip and recessed slots
  for (let y = h - 52; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let col = [28, 32, 38];
      if (y === h - 52) col = [96, 104, 114];
      if (y === h - 51) col = [58, 64, 72];
      if (y === h - 49) col = [122, 92, 42];
      const slot = x % 8;
      if (y > h - 46 && slot < 3) col = [12, 14, 18];
      if (y > h - 46 && slot === 3) col = [48, 54, 62];
      if (hash2(x, y) > 0.982) col = [74, 46, 34];
      if (x > w * 0.55 && y > h - 40 && hash2(x, y + 3) > 0.97) col = [76, 16, 20];
      put(data, w, h, x, y, col);
    }
  }
  // overhead pipes, thick enough to read against the wall
  for (let x = 0; x < w; x++) {
    for (let t = 0; t < 16; t++) {
      let col = t < 3 ? [96, 62, 44] : t < 6 ? [58, 64, 72] : [36, 42, 50];
      if (t === 1 || t === 4) col = [138, 92, 62];
      if (t === 8) col = [78, 86, 96];
      put(data, w, h, x, 14 + t, col);
    }
    put(data, w, h, x, 31, [22, 26, 32]);
    put(data, w, h, x, 32, [86, 94, 104]);
    if (x % 42 === 0) {
      for (let t = 0; t < 16; t++) put(data, w, h, x, 14 + t, [108, 116, 126]);
      put(data, w, h, x + 1, 20, [70, 78, 88]);
    }
  }
  // hanging cables, two pixels wide so they survive the dark
  for (let i = 0; i < 11; i++) {
    const cx = 36 + i * 38;
    const len = 42 + (i % 5) * 16;
    for (let y = 32; y < 32 + len; y++) {
      const sway = Math.round(Math.sin(y * 0.07 + i) * 4);
      put(data, w, h, cx + sway, y, [78, 56, 42]);
      put(data, w, h, cx + sway + 1, y, [42, 30, 24]);
      put(data, w, h, cx + sway + 2, y, [28, 20, 16]);
      if (y === 32 + len - 1) {
        put(data, w, h, cx + sway, y, [122, 78, 52]);
        put(data, w, h, cx + sway + 1, y + 1, [90, 61, 46]);
      }
    }
  }

  // derelict airlock on the right
  const dx = Math.floor(w * 0.58);
  const top = 62;
  const bot = h - 54;
  const left = dx;
  const right = w - 28;
  // heavy recessed bulkhead frame with bevel lighting
  for (let y = top - 22; y < bot + 16; y++) {
    for (let x = left - 26; x < right + 18; x++) {
      const inDoor = x >= left && x < right && y >= top && y < bot;
      if (inDoor) continue;
      const edgeL = x - (left - 26);
      const edgeT = y - (top - 22);
      const edgeR = (right + 17) - x;
      const edgeB = (bot + 15) - y;
      const rim = Math.min(edgeL, edgeT, edgeR, edgeB);
      let col = shade([48, 54, 62], x, y, rim < 3 ? 16 : rim < 8 ? 4 : -8);
      if (rim === 0) col = [108, 116, 126];
      if (rim === 1) col = [72, 80, 90];
      if (x === left - 1 || x === right || y === top - 1 || y === bot) col = [12, 14, 18];
      if (hash2(x + 4, y) > 0.97) col = [90, 61, 46];
      if ((x + y) % 17 === 0 && rim > 4 && rim < 10) col = [70, 78, 88];
      put(data, w, h, x, y, col);
    }
  }
  // recessed door slabs
  for (let y = top; y < bot; y++) {
    for (let x = left; x < right; x++) {
      const inset = Math.min(x - left, right - 1 - x, y - top, bot - 1 - y);
      let col = shade(inset < 8 ? [42, 46, 52] : [38, 32, 30], x, y, inset < 8 ? 8 : 2);
      if (inset === 0) col = [14, 16, 20];
      if (inset === 7) col = [78, 70, 64];
      const seamY = (y - top - 10) % 26;
      const seamX = (x - left - 12) % 34;
      if (inset >= 8 && seamY === 0) col = [18, 16, 16];
      if (inset >= 8 && seamY === 1) col = [86, 74, 66];
      if (inset >= 8 && seamY === 2) col = [52, 44, 40];
      if (inset >= 8 && seamX === 0) col = [24, 20, 20];
      if (inset >= 8 && seamX === 1) col = [64, 56, 50];
      if (inset >= 8 && hash2(x + 9, y) > 0.985) col = [90, 61, 46];
      put(data, w, h, x, y, col);
    }
  }
  // inspection window with a dark interior and a faint reflection
  const wx0 = left + 86;
  const wy0 = top + 28;
  for (let y = wy0; y < wy0 + 28; y++) {
    for (let x = wx0; x < wx0 + 62; x++) {
      const edge = x === wx0 || y === wy0 || x === wx0 + 61 || y === wy0 + 27;
      let col = edge ? [86, 94, 104] : [10, 12, 16];
      if (!edge && x > wx0 + 8 && x < wx0 + 18 && y > wy0 + 4 && y < wy0 + 10) col = [42, 36, 32];
      if (!edge && hash2(x, y) > 0.985) col = [70, 62, 54];
      put(data, w, h, x, y, col);
    }
  }
  // door ribs and rivets
  for (let i = 0; i < 5; i++) {
    const rx = left + 18 + i * 36;
    for (let y = top + 14; y < bot - 32; y++) {
      put(data, w, h, rx, y, [84, 92, 102]);
      put(data, w, h, rx + 1, y, [40, 44, 50]);
      put(data, w, h, rx + 2, y, [22, 24, 28]);
      if (y % 22 === 0) put(data, w, h, rx + 1, y, [120, 128, 136]);
    }
  }
  // weathered caution stripes
  for (let y = bot - 28; y < bot - 12; y++) {
    for (let x = left + 10; x < right - 10; x++) {
      const stripe = Math.floor((x * 0.7 + y) / 7) & 1;
      let col = stripe ? [156, 112, 46] : [28, 22, 14];
      if (hash2(x, y) > 0.9) col = stripe ? [110, 78, 36] : [22, 18, 12];
      if (y === bot - 28 || y === bot - 13) col = [18, 16, 12];
      put(data, w, h, x, y, col);
    }
  }
  // rust streaks and dried blood
  for (let i = 0; i < 22; i++) {
    const sx = left + 8 + (i * 19) % (right - left - 20);
    const sy = top + 6 + (i * 11) % 36;
    for (let k = 0; k < 22 + (i % 11); k++) {
      const wobble = Math.round(Math.sin(k * 0.4 + i) * 1.4);
      put(data, w, h, sx + wobble, sy + k, i % 3 ? [74, 46, 34] : [76, 16, 20], 230);
      if (k % 3 === 0) put(data, w, h, sx + wobble + 1, sy + k, [48, 28, 22], 180);
    }
  }
  for (let k = 0; k < 86; k++) {
    const drip = Math.round(Math.sin(k * 0.2) * 1.5);
      put(data, w, h, left + 24 + drip, top + 8 + k, [110, 28, 32]);
    put(data, w, h, left + 25 + drip, top + 8 + k, [76, 16, 20]);
    put(data, w, h, left + 26 + drip, top + 10 + k, [58, 14, 18]);
    put(data, w, h, right - 36, top + 12 + k, [92, 22, 26]);
    put(data, w, h, right - 35, top + 12 + k, [76, 16, 20]);
    if (k % 2 === 0) put(data, w, h, right - 35, top + 16 + k, [48, 12, 16]);
  }
  for (let k = 0; k < 64; k++) {
    put(data, w, h, left - 8, top + 4 + k, [90, 61, 46]);
    put(data, w, h, left - 7, top + 10 + k, [58, 39, 31]);
    put(data, w, h, right + 6, top + 16 + k, [74, 46, 34]);
  }
  for (let x = left + 30; x < left + 120; x++) {
    put(data, w, h, x, bot - 6, [76, 16, 20]);
    if (x % 3 === 0) put(data, w, h, x, bot - 5, [48, 12, 16]);
    if (x % 5 === 0) put(data, w, h, x + 1, bot + 8, [58, 16, 18]);
  }
  // overhead strobe housing
  for (let y = top - 28; y < top - 10; y++) {
    for (let x = left + 78; x < left + 132; x++) {
      const edge = y === top - 28 || y === top - 11 || x === left + 78 || x === left + 131;
      put(data, w, h, x, y, edge ? [70, 62, 58] : [24, 16, 16]);
    }
  }
  void plot;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  const img = g.createImageData(w, h);
  img.data.set(data);
  g.putImageData(img, 0, 0);
  return canvas;
}

export function drawTitleScene(ctx, time, w, h) {
  if (!titleCache || titleCache.width !== w || titleCache.height !== h) titleCache = buildTitle(w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(titleCache, 0, 0);

  const strobe = Math.sin(time * Math.PI * 2 * 0.35) > 0;
  const dx = Math.floor(w * 0.58);
  // animated crimson emergency strobe
  ctx.fillStyle = strobe ? "#7a181e" : "#3a1818";
  ctx.fillRect(dx + 86, 36, 36, 10);
  ctx.fillStyle = strobe ? "#c45a52" : "#4a2020";
  ctx.fillRect(dx + 96, 38, 16, 6);
  if (strobe) {
    ctx.fillStyle = "rgba(122, 24, 30, 0.20)";
    ctx.fillRect(dx - 30, 28, w - dx + 10, h - 64);
    ctx.fillStyle = "rgba(122, 24, 30, 0.16)";
    ctx.fillRect(0, h - 58, w, 58);
    ctx.fillStyle = "rgba(168, 48, 42, 0.10)";
    ctx.fillRect(dx + 70, 48, 90, 70);
  }

  // drifting dust and steam
  for (let i = 0; i < 42; i++) {
    const px = (i * 67 + Math.floor(time * 14) + (i % 5) * 9) % w;
    const py = 50 + ((i * 29 + Math.floor(time * (8 + (i % 3)))) % (h - 110));
    ctx.fillStyle = i % 4 === 0 ? "rgba(180, 170, 150, 0.28)" : "rgba(120, 116, 108, 0.18)";
    ctx.fillRect(px, py, 1, i % 5 === 0 ? 2 : 1);
  }
  // steam near the floor seam
  for (let i = 0; i < 10; i++) {
    const px = dx + 20 + ((i * 23 + Math.floor(time * 10)) % 180);
    const py = h - 70 - ((Math.floor(time * 12) + i * 7) % 28);
    ctx.fillStyle = "rgba(160, 156, 148, 0.16)";
    ctx.fillRect(px, py, 2, 3);
  }

  ctx.fillStyle = "rgba(8, 10, 13, 0.28)";
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 12, w, 12);
}
