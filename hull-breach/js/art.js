import { TILE, T, tileAt } from "./maps.js";
import {
  PAL, SUIT_PAL, VISOR_PAL, LAMP_PAL, PLAYER_H,
  drawGun, drawGunIcon, drawPlayer, drawMonster, drawCorpse, drawProp,
  drawPickup, drawCasing, drawDoor as drawDoorSprite, drawLadder, drawSuitIcon,
  drawEyeGlints, gunLength, rect,
} from "./sprites.js";

export { SUIT_PAL, VISOR_PAL, LAMP_PAL, PLAYER_H, drawGun, drawGunIcon, drawPlayer, drawMonster, drawCorpse, drawProp, drawPickup, drawCasing, drawSuitIcon, drawEyeGlints, gunLength };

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

export function bakeMapLayer(map) {
  const canvas = document.createElement("canvas");
  canvas.width = map.pxW;
  canvas.height = map.pxH;
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const tile = tileAt(map, tx, ty);
      const n = hash(tx, ty);
      const aboveWall = ty > 0 && tileAt(map, tx, ty - 1) === T.WALL;
      const belowFloor = ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR;
      const baseKey = [tile, n, tx % 8, ty % 5, aboveWall ? 1 : 0, belowFloor ? 1 : 0, tx % 4, tx % 6, tx % 3].join(":");
      const tileCanvas = cachedTile(baseKey, (gg) => paintTile(gg, map, tx, ty, 0, 0, 0, true));
      g.drawImage(tileCanvas, tx * TILE, ty * TILE);
    }
  }
  return canvas;
}

export function drawLiveTiles(ctx, map, camX, camY, viewW, viewH, time) {
  const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
  const y0 = Math.max(0, Math.floor(camY / TILE) - 1);
  const x1 = Math.min(map.w - 1, Math.ceil((camX + viewW) / TILE) + 1);
  const y1 = Math.min(map.h - 1, Math.ceil((camY + viewH) / TILE) + 1);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const tile = tileAt(map, tx, ty);
      if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
        paintTile(ctx, map, tx, ty, Math.round(tx * TILE - camX), Math.round(ty * TILE - camY), time, false);
      }
    }
  }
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
    rect(ctx, x, y, TILE, TILE, "#0a0d11");
    rect(ctx, x + 1, y + 1, TILE - 2, TILE - 2, "#161c22");
    rect(ctx, x + 2, y + 2, TILE - 4, 1, "#3a444e");
    rect(ctx, x + 2, y + TILE - 3, TILE - 4, 1, "#050608");
    for (let py = 3; py < TILE - 2; py++) {
      for (let px = 2; px < TILE - 2; px++) {
        const g = (px * 13 + py * 29 + n) & 7;
        if (g === 0) rect(ctx, x + px, y + py, 1, 1, "#0c1014");
        else if (g === 3) rect(ctx, x + px, y + py, 1, 1, "#1c242c");
        else if (g === 6 && ((px + py + n) & 3) === 0) rect(ctx, x + px, y + py, 1, 1, "#2a333c");
      }
    }
    rect(ctx, x + 4, y + 6, 2, 2, "#3a444e");
    rect(ctx, x + TILE - 7, y + TILE - 8, 2, 2, "#1a2228");
    if (tx % 2 === 0) rect(ctx, x + 6, y + 14, TILE - 12, 1, "#0c1014");
    if (n % 3 === 0) {
      rect(ctx, x + 7, y + 8, 1, 14, "#3a241c");
      rect(ctx, x + 8, y + 10, 1, 10, "#5a3428");
    }
    if (n % 5 === 0) rect(ctx, x + 10, y + 16, 9, 2, PAL.rustDark);
    if (n % 7 === 0) rect(ctx, x + 16, y + 11, 4, 3, "#4a3024");
    if (n % 4 === 1) rect(ctx, x + 12, y + 20, 6, 3, "#140e0c");
    if (n % 9 === 0) {
      rect(ctx, x + 18, y + 18, 2, 9, PAL.bloodDeep);
      rect(ctx, x + 19, y + 24, 1, 5, "#2a0c10");
    }
    if (tx % 4 === 0) rect(ctx, x, y, 1, TILE, "#040507");
    if ((n & 3) === 0) rect(ctx, x + 11, y + 22, 1, 1, "#050608");
    if (n % 11 === 2) {
      rect(ctx, x + 5, y + 18, 8, 6, "#0a0c0f");
      rect(ctx, x + 6, y + 19, 6, 1, "#2a333c");
    }
    if (ty === 0) {
      rect(ctx, x, y + 8, TILE, 4, "#12181e");
      rect(ctx, x, y + 9, TILE, 1, "#2c3640");
      rect(ctx, x, y + 12, TILE, 2, "#3a241c");
      if (tx % 3 === 0) rect(ctx, x + 5, y + 16, 3, 12, "#1c242c");
      if (tx % 2 === 1) rect(ctx, x + 20, y + 18, 2, 10, "#2a1c16");
    }
    return;
  }
  if (tile === T.PIPE) {
    rect(ctx, x, y, TILE, TILE, "#050608");
    rect(ctx, x, y + 3, TILE, 11, "#2a1c16");
    rect(ctx, x, y + 5, TILE, 5, "#4a3024");
    rect(ctx, x, y + 6, TILE, 1, "#6a4434");
    for (let i = 0; i < TILE; i += 2) {
      if (((i + n) & 3) === 0) rect(ctx, x + i, y + 8, 1, 2, "#1a100c");
    }
    rect(ctx, x, y + 17, TILE, 9, "#0c1216");
    rect(ctx, x, y + 19, TILE, 2, "#243038");
    rect(ctx, x + ((tx * 5) % 24), y + 17, 3, 9, "#3a4650");
    if (tx % 5 === 0) rect(ctx, x + 10, y + 26, 2, 5, "#2a1c16");
    if (n % 4 === 0) rect(ctx, x + 4, y + 22, 7, 2, "#3a241c");
    return;
  }
  if (tile === T.FLOOR) {
    rect(ctx, x, y, TILE, TILE, "#10151a");
    rect(ctx, x, y, TILE, 1, "#5a6670");
    rect(ctx, x, y + 1, TILE, 1, "#2a333c");
    rect(ctx, x, y + 3, TILE, 1, "#5a4424");
    for (let i = 1; i < TILE - 1; i += 3) {
      const broken = ((i + n) % 11) === 0;
      rect(ctx, x + i, y + 7, 1, broken ? 6 : 13, "#040507");
      if (!broken) rect(ctx, x + i + 1, y + 7, 1, 13, "#1a2228");
    }
    for (let py = 6; py < 22; py++) {
      for (let px = 0; px < TILE; px++) {
        if (((px * 7 + py * 3 + n) & 7) === 0) rect(ctx, x + px, y + py, 1, 1, "#0c1014");
      }
    }
    rect(ctx, x, y + 22, TILE, 3, "#0a0d10");
    rect(ctx, x, y + 25, TILE, 3, "#1c1410");
    rect(ctx, x + ((tx * 5) % 20), y + 26, 8, 2, "#3a241c");
    rect(ctx, x, y + TILE - 2, TILE, 2, "#040507");
    if (n % 4 === 0) rect(ctx, x + 6, y + 14, 4, 2, PAL.rustDark);
    if (n % 6 === 0) rect(ctx, x + 14, y + 18, 6, 2, "#1a0c0e");
    if (n % 5 === 2) rect(ctx, x + 3, y + 24, 10, 2, "#120e0c");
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
      const shade = 12 + (n % 5);
      rect(ctx, x, y, TILE, TILE, `rgb(${shade},${shade + 2},${shade + 4})`);
      for (let py = 0; py < TILE; py++) {
        for (let px = 0; px < TILE; px++) {
          const g = (px * 11 + py * 17 + n * 3) & 15;
          if (g === 0) rect(ctx, x + px, y + py, 1, 1, "#0c1014");
          else if (g === 5) rect(ctx, x + px, y + py, 1, 1, "#080b0e");
          else if (g === 9 && ((px + n) & 3) === 0) rect(ctx, x + px, y + py, 1, 1, "#14181c");
        }
      }
      rect(ctx, x + 1, y + 10, TILE - 2, 1, "#12181e");
      rect(ctx, x + 1, y + 22, TILE - 2, 1, "#0c1014");
      if (tx % 2 === 0) rect(ctx, x, y, 1, TILE, "#050608");
      rect(ctx, x + 6, y + 6, 1, 1, "#2a333c");
      rect(ctx, x + 22, y + 18, 1, 1, "#1a2228");
      if ((n & 1) === 0) rect(ctx, x + 14, y + 16, 1, 1, "#161c22");
      if (n % 3 === 0) {
        rect(ctx, x + 9, y + 4, 1, 16, "#3a241c");
        rect(ctx, x + 10, y + 8, 1, 10, "#2a1814");
      }
      if (n % 6 === 0) rect(ctx, x + 10, y + 20, 8, 2, PAL.rustDark);
      if (n % 11 === 0) {
        rect(ctx, x + 12, y + 8, 2, 10, PAL.blood);
        rect(ctx, x + 14, y + 16, 1, 6, PAL.bloodDeep);
        rect(ctx, x + 11, y + 18, 4, 2, "#1a0c0e");
      }
      if (n % 8 === 0) {
        rect(ctx, x + 4, y + 12, 10, 14, "#0c1014");
        rect(ctx, x + 6, y + 14, 6, 2, "#2a333c");
        rect(ctx, x + 7, y + 18, 2, 6, "#161c22");
        rect(ctx, x + 5, y + 22, 3, 2, "#3a241c");
      }
      if (tx % 5 === 1) {
        rect(ctx, x + 2, y + 4, 3, TILE - 8, "#10161c");
        rect(ctx, x + 3, y + 4, 1, TILE - 8, "#243038");
        if (n % 2 === 0) rect(ctx, x + 2, y + 16, 3, 2, "#3a241c");
      }
      if (n % 9 === 2) {
        rect(ctx, x + 6, y + 8, 14, 10, "#080b0e");
        rect(ctx, x + 7, y + 9, 12, 1, "#243038");
        rect(ctx, x + 16, y + 12, 3, 5, "#040507");
        rect(ctx, x + 8, y + 16, 6, 1, "#4a3024");
      }
      if (n % 13 === 4) {
        rect(ctx, x + 4, y + 18, 16, 8, "#140e0c");
        rect(ctx, x + 5, y + 19, 14, 2, "#3a241c");
        rect(ctx, x + 6, y + 22, 12, 1, "#241814");
      }
      if (n % 15 === 6 && ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR) {
        rect(ctx, x + 3, y + 20, 18, 7, "#120e0c");
        rect(ctx, x + 4, y + 21, 16, 2, "#2a1c16");
        rect(ctx, x + 14, y + 18, 6, 4, "#1c1410");
      }
      if (ty > 0 && tileAt(map, tx, ty - 1) !== T.WALL && n % 10 === 1) {
        rect(ctx, x + 8, y + 6, 12, 8, "#100c0a");
        rect(ctx, x + 9, y + 7, 10, 2, "#6a5028");
        rect(ctx, x + 9, y + 10, 10, 2, "#100c0a");
        rect(ctx, x + 11, y + 8, 2, 2, "#8a7040");
      }
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
        rect(ctx, x, y, TILE, 12, "#0c0a09");
        rect(ctx, x, y + 1, TILE, 2, "#1c242c");
        rect(ctx, x, y + 4, TILE, 3, "#2a1c16");
        rect(ctx, x, y + 4, TILE, 1, "#4a3024");
        rect(ctx, x + ((tx * 3) % 20), y + 3, 4, 4, "#3a444e");
        if (tx % 3 === 0) {
          rect(ctx, x + 8, y + 8, 16, 6, "#10161c");
          rect(ctx, x + 10, y + 10, 12, 2, "#050608");
        }
        if (tx % 4 === 1) {
          rect(ctx, x + 18, y + 8, 2, 14, "#2a1c16");
          rect(ctx, x + 17, y + 20, 4, 2, "#4a3024");
        }
        if (tx % 2 === 0) rect(ctx, x + 4, y + 7, 1, 8, "#3a241c");
      }
      if (ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR) {
        rect(ctx, x, y + TILE - 8, TILE, 8, "#080b0e");
        rect(ctx, x + 2, y + TILE - 6, TILE - 4, 2, "#1c1410");
        rect(ctx, x + ((tx * 7) % 18), y + TILE - 4, 10, 2, "#243038");
        if (n % 4 === 0) rect(ctx, x + 6, y + TILE - 5, 8, 2, "#2a0c10");
      }
      if (tile === T.EXIT) {
        rect(ctx, x + 4, y + 8, TILE - 8, 20, "#1a1410");
        rect(ctx, x + 6, y + 10, TILE - 12, 16, "#3a2820");
        rect(ctx, x + 8, y + 12, TILE - 16, 3, PAL.amber);
      }
    }
    if (!baseOnly) {
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && tx % 4 === 0) {
        const sway = Math.round(Math.sin(time * 1.3 + tx) * 2);
        rect(ctx, x + 14 + sway, y + 8, 2, 16, "#2a221c");
        rect(ctx, x + 15 + sway, y + 8, 1, 16, "#1a1410");
        rect(ctx, x + 14 + sway, y + 22, 2, 3, PAL.rustMid);
      }
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && tx % 7 === 2) {
        const drip = 6 + ((Math.floor(time * 8) + tx) % 10);
        rect(ctx, x + 20, y + 8, 1, drip, "rgba(90, 110, 120, 0.35)");
      }
      if (ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR && tx % 3 !== 1) {
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * Math.PI * 2 * 0.35 + tx * 0.2));
        rect(ctx, x + 4, y + TILE - 3, TILE - 8, 2, pulse > 0.7 ? PAL.amberGlow : PAL.amber);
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
  const shade = (base, x, y, lift) => {
    const g = hash2(x, y);
    return [
      Math.max(0, Math.min(255, base[0] + lift + (g - 0.5) * 10)),
      Math.max(0, Math.min(255, base[1] + lift + (g - 0.5) * 10)),
      Math.max(0, Math.min(255, base[2] + lift + (g - 0.5) * 8)),
    ];
  };
  const floorY = h - Math.max(28, Math.round(h * 0.16));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const panel = 18;
      const panelX = x % panel;
      const panelY = y % panel;
      let col = shade(y < h * 0.22 ? [10, 12, 16] : [7, 9, 12], x, y, y < 24 ? -2 : 0);
      if (panelX === 0 || panelY === 0) col = [4, 5, 7];
      if (panelX === 1 || panelY === 1) col = [22, 26, 32];
      if (panelX === 3 && panelY === 3) col = [34, 40, 48];
      if (((x * 3 + y * 5) & 7) === 0) col = [col[0] + 3, col[1] + 3, col[2] + 4];
      if (hash2(x, y) > 0.97) col = [42, 28, 22];
      if (hash2(x + 3, y) > 0.988) col = [28, 16, 14];
      if (hash2(x, y + 7) > 0.993) col = [48, 18, 20];
      if (y > floorY) col = shade([8, 10, 13], x, y, 0);
      put(data, w, h, x, y, col);
    }
  }
  // left conduit bank
  const bankX = Math.round(w * 0.46);
  for (let i = 0; i < 4; i++) {
    const px = bankX + i * 7;
    for (let y = 18; y < floorY; y++) {
      put(data, w, h, px, y, [18, 22, 28]);
      put(data, w, h, px + 1, y, [36, 42, 50]);
      put(data, w, h, px + 2, y, [12, 16, 20]);
      if (y % 28 === 6) {
        for (let k = -1; k < 5; k++) put(data, w, h, px + k, y, [48, 54, 62]);
      }
      if (hash2(px, y) > 0.94) put(data, w, h, px + 1, y, [74, 46, 34]);
      if (hash2(px + 2, y) > 0.985) put(data, w, h, px, y, [42, 16, 18]);
    }
  }
  // floor grating
  for (let y = floorY; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let col = [10, 12, 16];
      if (y === floorY) col = [42, 48, 56];
      if (y === floorY + 1) col = [24, 28, 34];
      if (y === floorY + 3) col = [72, 54, 28];
      const slot = x % 6;
      if (y > floorY + 6 && slot < 2) col = [4, 5, 7];
      if (y > floorY + 6 && slot === 2) col = [22, 26, 32];
      if (((x + y) & 3) === 0) col = [col[0] + 2, col[1] + 2, col[2] + 3];
      if (hash2(x, y) > 0.97) col = [58, 36, 26];
      if (x > w * 0.58 && y > floorY + 8 && hash2(x, y + 3) > 0.972) col = [76, 16, 20];
      put(data, w, h, x, y, col);
    }
  }
  // overhead pipes
  for (let x = 0; x < w; x++) {
    for (let t = 0; t < 10; t++) {
      let col = t < 2 ? [58, 36, 26] : t < 5 ? [28, 32, 38] : [14, 18, 22];
      if (t === 1 || t === 3) col = [78, 50, 36];
      if (hash2(x, t) > 0.92) col = [42, 24, 18];
      put(data, w, h, x, 8 + t, col);
    }
    put(data, w, h, x, 18, [36, 42, 50]);
    if (x % 28 === 0) {
      for (let t = 0; t < 10; t++) put(data, w, h, x, 8 + t, [52, 58, 66]);
    }
  }

  const left = Math.round(w * 0.58);
  const right = w - Math.max(10, Math.round(w * 0.03));
  const top = Math.round(h * 0.16);
  const bot = floorY - 2;
  for (let y = top - 12; y < bot + 8; y++) {
    for (let x = left - 14; x < right + 8; x++) {
      const inDoor = x >= left && x < right && y >= top && y < bot;
      if (inDoor) continue;
      const rim = Math.min(x - (left - 14), y - (top - 12), (right + 7) - x, (bot + 7) - y);
      let col = shade([22, 26, 32], x, y, rim < 2 ? 10 : rim < 6 ? 2 : -4);
      if (rim === 0) col = [62, 68, 76];
      if (rim === 1) col = [36, 42, 50];
      if (x === left - 1 || x === right || y === top - 1 || y === bot) col = [4, 5, 7];
      if (hash2(x + 4, y) > 0.95) col = [64, 40, 30];
      if (((x + y * 3) & 7) === 0) col = [col[0] + 2, col[1] + 2, col[2] + 2];
      put(data, w, h, x, y, col);
    }
  }
  for (let y = top; y < bot; y++) {
    for (let x = left; x < right; x++) {
      const inset = Math.min(x - left, right - 1 - x, y - top, bot - 1 - y);
      let col = shade(inset < 5 ? [18, 20, 24] : [16, 13, 12], x, y, inset < 5 ? 4 : 1);
      if (inset === 0) col = [6, 7, 9];
      if (inset === 4) col = [42, 36, 32];
      const seamY = (y - top - 6) % 16;
      const seamX = (x - left - 8) % 22;
      if (inset >= 5 && seamY === 0) col = [8, 7, 7];
      if (inset >= 5 && seamY === 1) col = [48, 38, 32];
      if (inset >= 5 && seamX === 0) col = [12, 10, 10];
      if (inset >= 5 && ((x * 5 + y) & 7) === 0) col = [col[0] + 3, col[1] + 2, col[2] + 2];
      if (inset >= 5 && hash2(x + 9, y) > 0.97) col = [58, 36, 28];
      if (inset >= 5 && hash2(x, y + 4) > 0.992) col = [42, 14, 16];
      put(data, w, h, x, y, col);
    }
  }
  const wx0 = left + Math.round((right - left) * 0.28);
  const wy0 = top + Math.round((bot - top) * 0.16);
  const ww = Math.max(28, Math.round((right - left) * 0.34));
  const wh = Math.max(12, Math.round((bot - top) * 0.16));
  for (let y = wy0; y < wy0 + wh; y++) {
    for (let x = wx0; x < wx0 + ww; x++) {
      const edge = x === wx0 || y === wy0 || x === wx0 + ww - 1 || y === wy0 + wh - 1;
      put(data, w, h, x, y, edge ? [86, 94, 104] : [8, 10, 14]);
    }
  }
  const ribCount = 5;
  for (let i = 0; i < ribCount; i++) {
    const rx = left + 10 + Math.round(i * ((right - left - 24) / (ribCount - 1)));
    for (let y = top + 8; y < bot - 16; y++) {
      put(data, w, h, rx, y, [84, 92, 102]);
      put(data, w, h, rx + 1, y, [36, 40, 46]);
      if (y % 14 === 0) put(data, w, h, rx + 1, y, [120, 128, 136]);
    }
  }
  const stripeTop = bot - Math.max(10, Math.round((bot - top) * 0.12));
  for (let y = stripeTop; y < bot - 4; y++) {
    for (let x = left + 6; x < right - 6; x++) {
      const stripe = Math.floor((x * 0.7 + y) / 5) & 1;
      let col = stripe ? [148, 106, 42] : [26, 20, 14];
      if (hash2(x, y) > 0.9) col = stripe ? [104, 74, 34] : [20, 16, 12];
      put(data, w, h, x, y, col);
    }
  }
  for (let i = 0; i < 16; i++) {
    const sx = left + 6 + (i * 13) % Math.max(8, right - left - 16);
    const sy = top + 4 + (i * 7) % 18;
    for (let k = 0; k < 14 + (i % 8); k++) {
      const wobble = Math.round(Math.sin(k * 0.4 + i) * 1.2);
      put(data, w, h, sx + wobble, sy + k, i % 3 ? [74, 46, 34] : [76, 16, 20], 230);
    }
  }
  for (let k = 0; k < Math.round((bot - top) * 0.7); k++) {
    const drip = Math.round(Math.sin(k * 0.2) * 1.4);
    put(data, w, h, left + 12 + drip, top + 4 + k, [110, 28, 32]);
    put(data, w, h, left + 13 + drip, top + 4 + k, [76, 16, 20]);
    put(data, w, h, right - 16, top + 8 + k, [92, 22, 26]);
  }
  for (let x = left + 16; x < left + Math.round((right - left) * 0.45); x++) {
    put(data, w, h, x, bot - 3, [76, 16, 20]);
    if (x % 3 === 0) put(data, w, h, x, floorY + 4, [58, 16, 18]);
  }
  const strobeX = left + Math.round((right - left) * 0.38);
  for (let y = top - 16; y < top - 6; y++) {
    for (let x = strobeX; x < strobeX + 28; x++) {
      const edge = y === top - 16 || y === top - 7 || x === strobeX || x === strobeX + 27;
      put(data, w, h, x, y, edge ? [70, 62, 58] : [24, 16, 16]);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  const img = g.createImageData(w, h);
  img.data.set(data);
  g.putImageData(img, 0, 0);
  canvas._meta = { left, right, top, bot, floorY, wx0, wy0, ww, wh, strobeX };
  return canvas;
}

export function drawTitleScene(ctx, time, w, h) {
  if (!titleCache || titleCache.width !== w || titleCache.height !== h) titleCache = buildTitle(w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(titleCache, 0, 0);
  const meta = titleCache._meta;
  const strobe = Math.sin(time * Math.PI * 2 * 0.35) > 0;

  // swaying cables
  for (let i = 0; i < 9; i++) {
    const cx = 16 + i * Math.round(w / 12);
    const len = 18 + (i % 5) * 8;
    for (let y = 18; y < 18 + len; y++) {
      const sway = Math.round(Math.sin(time * 1.1 + y * 0.08 + i) * 3);
      ctx.fillStyle = "#6a4a38";
      ctx.fillRect(cx + sway, y, 2, 1);
      ctx.fillStyle = "#2a1c16";
      ctx.fillRect(cx + sway + 2, y, 1, 1);
    }
  }

  ctx.fillStyle = strobe ? "#7a181e" : "#3a1818";
  ctx.fillRect(meta.strobeX + 4, meta.top - 14, 20, 6);
  ctx.fillStyle = strobe ? "#c45a52" : "#4a2020";
  ctx.fillRect(meta.strobeX + 10, meta.top - 13, 8, 4);
  if (strobe) {
    ctx.fillStyle = "rgba(122, 24, 30, 0.22)";
    ctx.fillRect(meta.left - 16, meta.top - 18, w - meta.left + 8, meta.bot - meta.top + 28);
    ctx.fillStyle = "rgba(122, 24, 30, 0.14)";
    ctx.fillRect(0, meta.floorY, w, h - meta.floorY);
  }

  // silhouette flicker behind the viewport glass
  const flicker = Math.sin(time * 2.4) > 0.55 || Math.sin(time * 7.1) > 0.92;
  if (flicker) {
    const sx = meta.wx0 + Math.round(meta.ww * 0.42);
    const sy = meta.wy0 + 3;
    ctx.fillStyle = "rgba(18, 12, 12, 0.85)";
    ctx.fillRect(sx, sy + 4, 4, 7);
    ctx.fillRect(sx + 1, sy, 3, 4);
    ctx.fillRect(sx - 1, sy + 6, 2, 4);
    ctx.fillRect(sx + 4, sy + 5, 2, 5);
  }

  for (let i = 0; i < 36; i++) {
    const px = (i * 47 + Math.floor(time * 12) + (i % 5) * 7) % w;
    const py = 24 + ((i * 23 + Math.floor(time * (7 + (i % 3)))) % Math.max(8, meta.floorY - 40));
    ctx.fillStyle = i % 4 === 0 ? "rgba(180, 170, 150, 0.28)" : "rgba(120, 116, 108, 0.16)";
    ctx.fillRect(px, py, 1, i % 5 === 0 ? 2 : 1);
  }
  for (let i = 0; i < 8; i++) {
    const px = meta.left + 8 + ((i * 17 + Math.floor(time * 9)) % Math.max(20, meta.right - meta.left - 16));
    const py = meta.floorY - 8 - ((Math.floor(time * 11) + i * 5) % 16);
    ctx.fillStyle = "rgba(160, 156, 148, 0.16)";
    ctx.fillRect(px, py, 2, 2);
  }

  ctx.fillStyle = "rgba(4, 5, 7, 0.42)";
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillRect(0, 0, 18, h);
  for (let i = 0; i < 80; i++) {
    const gx = (i * 53 + Math.floor(time * 3)) % w;
    const gy = (i * 29 + 11) % h;
    ctx.fillStyle = i % 3 === 0 ? "rgba(4, 5, 7, 0.55)" : "rgba(18, 16, 14, 0.28)";
    ctx.fillRect(gx, gy, 1, 1);
  }
}
