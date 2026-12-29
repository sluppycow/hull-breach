import { TILE, T, tileAt, isStairTile } from "./maps.js";
import {
  PAL, SUIT_PAL, VISOR_PAL, LAMP_PAL, PLAYER_H,
  drawGun, drawGunIcon, drawPlayer, drawClimbGrip, drawMonster, drawCorpse, drawProp,
  drawPickup, drawCasing, drawDoor as drawDoorSprite, drawLadder, drawSuitIcon,
  drawEyeGlints, gunLength, rect, drawKillScene,
} from "./sprites.js";
import { drawText } from "./font.js";

export { SUIT_PAL, VISOR_PAL, LAMP_PAL, PLAYER_H, drawGun, drawGunIcon, drawPlayer, drawClimbGrip, drawMonster, drawCorpse, drawProp, drawPickup, drawCasing, drawSuitIcon, drawEyeGlints, gunLength, drawKillScene };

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
      const varied = !map.outdoor && (tile === T.WALL || tile === T.AIR || tile === T.VENT || tile === T.LADDER || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED);
      if (varied) {
        paintTile(g, map, tx, ty, tx * TILE, ty * TILE, 0, true);
      } else {
        const baseKey = [map.id, tile, n, tx, ty, aboveWall ? 1 : 0, belowFloor ? 1 : 0].join(":");
        const tileCanvas = cachedTile(baseKey, (gg) => paintTile(gg, map, tx, ty, 0, 0, 0, true));
        g.drawImage(tileCanvas, tx * TILE, ty * TILE);
      }
    }
  }
  if (!map.outdoor) dressStationWalls(g, map);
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
      if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED || tile === T.PIPE || tile === T.WINDOW) {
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
  const baseKey = [map.id, tile, n, tx, ty, aboveWall ? 1 : 0, belowFloor ? 1 : 0].join(":");
  const canvas = cachedTile(baseKey, (g) => paintTile(g, map, tx, ty, 0, 0, 0, true));
  ctx.drawImage(canvas, x, y);
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
    paintTile(ctx, map, tx, ty, x, y, time, false);
  }
}

export function drawStationBackdrop(ctx, map, camX, camY, viewW, viewH, time) {
  if (map.outdoor) {
    drawPlanetBackdrop(ctx, map, camX, camY, viewW, viewH, time);
    return;
  }
  const left = Math.floor(camX) - 8;
  const top = Math.floor(camY) - 8;
  const right = Math.ceil(camX + viewW) + 8;
  const bot = Math.ceil(camY + viewH) + 8;
  ctx.fillStyle = "#05070a";
  ctx.fillRect(Math.round(-camX + left), Math.round(-camY + top), right - left, bot - top);

  // distant stars, slow parallax
  for (let i = 0; i < 46; i++) {
    const sx = ((i * 97 + map.id * 31) % Math.max(40, map.pxW)) - camX * 0.22;
    const sy = ((i * 53 + map.id * 17) % Math.max(30, map.pxH * 0.55)) - camY * 0.18;
    const tw = (Math.sin(time * 1.7 + i) + 1) * 0.5;
    ctx.fillStyle = tw > 0.72 ? "#cfc8b8" : "#6a7078";
    ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
  }

  // mid hull ribs and shadowed machinery
  const ribShift = -camX * 0.42;
  for (let i = -2; i < 18; i++) {
    const rx = Math.round(i * 46 + ribShift + (map.id * 11));
    ctx.fillStyle = "#10161c";
    ctx.fillRect(rx, Math.round(-camY * 0.55), 7, Math.round(viewH + 40));
    ctx.fillStyle = "#1c242c";
    ctx.fillRect(rx + 1, Math.round(-camY * 0.55), 2, Math.round(viewH + 40));
    ctx.fillStyle = "#0a0d11";
    ctx.fillRect(rx + 10, Math.round(28 - camY * 0.4), 22, 16);
    ctx.fillStyle = "#161c22";
    ctx.fillRect(rx + 12, Math.round(31 - camY * 0.4), 8, 3);
  }

  // overhead gantry silhouettes
  const gy = Math.round(18 - camY * 0.62);
  ctx.fillStyle = "#12181e";
  ctx.fillRect(Math.round(-camX * 0.5), gy, Math.round(viewW + 80), 3);
  ctx.fillStyle = "#2a333c";
  ctx.fillRect(Math.round(-camX * 0.5), gy, Math.round(viewW + 80), 1);
  for (let i = 0; i < 10; i++) {
    const gx = Math.round(i * 54 - camX * 0.5);
    ctx.fillStyle = "#1a2228";
    ctx.fillRect(gx, gy, 2, 14);
  }
}

function skyHash(x, y) {
  return (x * 73 + y * 149 + ((x * y) >> 3)) & 255;
}

function drawMoon(ctx, x, y, r, lit, mid, dark) {
  for (let py = -r; py <= r; py++) {
    const span = Math.round(Math.sqrt(Math.max(0, r * r - py * py)));
    rect(ctx, x - span, y + py, span * 2 + 1, 1, py < -r * 0.25 ? lit : py > r * 0.35 ? dark : mid);
  }
  rect(ctx, x - 2, y - 1, 3, 2, dark);
  rect(ctx, x + 3, y + 2, 2, 2, dark);
  rect(ctx, x - 4, y + 3, 2, 1, mid);
  rect(ctx, x + 1, y - 3, 2, 1, lit);
}

function drawPlanetBackdrop(ctx, map, camX, camY, viewW, viewH, time) {
  // dithered alien sky, no flat color bands
  rect(ctx, -16, -16, viewW + 32, viewH + 32, "#14101c");
  for (let y = 0; y < viewH; y += 4) {
    const t = y / Math.max(1, viewH);
    const col = t < 0.3 ? "#1a1424" : t < 0.52 ? "#261828" : "#342028";
    for (let x = (skyHash(Math.floor(camX * 0.04), y) & 7); x < viewW; x += 13) {
      rect(ctx, x, y, 3, 2, col);
    }
  }
  for (let i = 0; i < 110; i++) {
    const sx = Math.round(((i * 89 + 17) % Math.max(80, viewW + 40)) - (camX * 0.08) % 40);
    const sy = Math.round(((i * 47 + 9) % Math.max(40, viewH * 0.55)) - camY * 0.04);
    const tw = (Math.sin(time * 1.4 + i) + 1) * 0.5;
    rect(ctx, sx, sy, tw > 0.82 ? 2 : 1, 1, tw > 0.7 ? "#efe6d4" : "#8a8490");
  }
  // nebula as pixel dust, not slabs
  for (let i = 0; i < 70; i++) {
    const nx = Math.round(((i * 53 + Math.floor(camX * 0.12)) % (viewW + 30)) - 10);
    const ny = Math.round(12 + (i * 17) % Math.floor(viewH * 0.38));
    const col = i % 3 === 0 ? "#3a2048" : i % 3 === 1 ? "#243050" : "#4a2840";
    rect(ctx, nx, ny, 2 + (i % 3), 1, col);
    if ((i & 3) === 0) rect(ctx, nx + 2, ny + 1, 2, 1, "#6a3860");
  }
  drawMoon(ctx, Math.round(viewW * 0.72 - camX * 0.06), Math.round(34 - camY * 0.03), 14, "#f2e6cc", "#d0c0a4", "#8a7a68");
  drawMoon(ctx, Math.round(viewW * 0.86 - camX * 0.04), Math.round(58 - camY * 0.02), 6, "#e8c0b0", "#b09080", "#6a5048");

  const horizon = Math.round(viewH * 0.46);
  // distant jagged mountains
  const far = -camX * 0.18;
  for (let i = -3; i < 36; i++) {
    const rx = Math.round(i * 28 + far);
    const peak = 28 + ((i * 17) % 34);
    for (let s = 0; s < peak; s += 2) {
      const w = 6 + Math.round((s / peak) * 22);
      rect(ctx, rx + 14 - (w >> 1), horizon - peak + s, w, 2, s < 4 ? "#5a4a58" : "#2c2434");
    }
    rect(ctx, rx + 10, horizon - peak + 6, 4, 2, "#6a5a68");
  }
  // mid rock formations with strata
  const mid = -camX * 0.38;
  for (let i = -2; i < 26; i++) {
    const rx = Math.round(i * 40 + mid);
    const rh = 18 + ((i * 11) % 22);
    const base = horizon + 16;
    for (let s = 0; s < rh; s += 2) {
      const w = 8 + Math.round((s / Math.max(1, rh)) * 18);
      rect(ctx, rx + 13 - (w >> 1), base - rh + s, w, 2, s < 3 ? "#6a5448" : "#3a2c28");
    }
    rect(ctx, rx + 8, base - rh + 6, 6, 1, "#241c18");
    rect(ctx, rx + 16, base - 8, 5, 6, "#241c1a");
    if (i % 2 === 0) {
      rect(ctx, rx + 8, base - rh - 14, 3, 14, "#2c2620");
      rect(ctx, rx + 6, base - rh - 18, 7, 5, "#4a4034");
      rect(ctx, rx + 8, base - rh - 16, 2, 1, "#6a5a48");
    }
  }
  // alien plants, fungus, spires in the mid ground
  const flora = -camX * 0.58;
  for (let i = -1; i < 34; i++) {
    const fx = Math.round(i * 26 + flora);
    const fy = horizon + 34;
    const kind = i % 4;
    if (kind === 0) {
      rect(ctx, fx, fy - 18, 2, 18, "#2e3828");
      rect(ctx, fx - 5, fy - 20, 12, 3, "#5a6840");
      rect(ctx, fx - 2, fy - 23, 6, 3, "#8a9860");
      rect(ctx, fx + 3, fy - 14, 5, 2, "#3a4830");
    } else if (kind === 1) {
      rect(ctx, fx, fy - 12, 3, 12, "#3a2830");
      rect(ctx, fx - 4, fy - 16, 11, 5, "#7a3850");
      rect(ctx, fx - 1, fy - 18, 5, 3, "#c86878");
      rect(ctx, fx + 1, fy - 15, 2, 1, "#f0a0a8");
    } else if (kind === 2) {
      rect(ctx, fx, fy - 26, 3, 26, "#241e1a");
      rect(ctx, fx - 2, fy - 32, 7, 7, "#3a3228");
      rect(ctx, fx, fy - 36, 3, 5, "#5a5044");
      rect(ctx, fx + 3, fy - 16, 8, 2, "#2a2420");
    } else {
      rect(ctx, fx, fy - 10, 9, 10, "#1c2820");
      rect(ctx, fx + 2, fy - 16, 5, 7, "#345040");
      rect(ctx, fx + 3, fy - 18, 3, 3, "#6a8860");
      rect(ctx, fx + 1, fy - 6, 2, 2, "#8a6840");
    }
  }
  const fogY = horizon + 22 + Math.round(Math.sin(time * 0.45) * 2);
  for (let x = -8; x < viewW + 16; x += 6) {
    const drift = Math.round(-camX * 0.28) + x;
    rect(ctx, drift, fogY + ((x * 3) % 4), 4, 1, "#4a3c34");
    if ((x & 7) === 0) rect(ctx, drift + 1, fogY - 2, 3, 1, "#3a302c");
  }
}

function pxHash(tx, ty, px, py) {
  return (tx * 73 + ty * 149 + px * 17 + py * 31) & 255;
}

function rivet(ctx, x, y, lit) {
  rect(ctx, x, y, 2, 2, lit ? "#3a444e" : "#1a2228");
  rect(ctx, x, y, 1, 1, lit ? "#6a7680" : "#2a333c");
}

function sectHash(mapId, sx, sy) {
  let n = (sx * 374761393 + sy * 668265263 + mapId * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return (n ^ (n >>> 16)) >>> 0;
}

function wallSectionAt(mapId, tx, ty) {
  const band = Math.floor(ty / 3);
  let x = 0;
  let sx = 0;
  while (sx < 160) {
    const w = 4 + (sectHash(mapId, sx + band * 19, band + 5) % 6);
    if (tx < x + w) {
      return {
        sx,
        lx: tx - x,
        w,
        band,
        h: sectHash(mapId, sx, band * 7 + 11),
        h2: sectHash(mapId, sx + 5, band + 23),
      };
    }
    x += w;
    sx += 1;
  }
  return { sx: 0, lx: 0, w: 6, band, h: 1, h2: 2 };
}

function paintWallPlate(ctx, tx, ty, x, y, n, deep, mapId = 1) {
  // Quiet hull skin. Detail is dressed later in world space so tiles do not stamp a grid.
  const wash = sectHash(mapId, Math.floor(tx / 5), Math.floor(ty / 4));
  const bases = deep
    ? ["#090c10", "#0b0e12", "#080b0e", "#0c1014"]
    : ["#10151b", "#12171d", "#0e1318", "#14191f"];
  rect(ctx, x, y, TILE, TILE, bases[wash % bases.length]);
  for (let py = 1; py < TILE; py += 3) {
    for (let px = (py + (wash & 3)) % 4; px < TILE; px += 5) {
      const g = pxHash(tx, ty, px, py);
      if ((g & 15) === 0) rect(ctx, x + px, y + py, 1, 1, deep ? "#141a20" : "#1c242c");
      else if (g > 250) rect(ctx, x + px, y + py, 1, 1, "#241c16");
    }
  }
  if ((n & 31) === 4) rect(ctx, x + 6, y + 18, 10, 6, deep ? "#0c1014" : "#161c22");
}

function dressStationWalls(ctx, map) {
  ctx.save();
  ctx.beginPath();
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const tile = tileAt(map, tx, ty);
      if (tile === T.WALL || tile === T.AIR) ctx.rect(tx * TILE, ty * TILE, TILE, TILE);
    }
  }
  ctx.clip();

  const id = map.id || 1;
  // Bulkhead ribs at irregular spacing, never every tile.
  let rx = 10 + (sectHash(id, 1, 2) % 28);
  while (rx < map.pxW - 8) {
    const h = sectHash(id, rx, 9);
    if ((h & 3) !== 1) {
      const ribW = 3 + (h % 3);
      rect(ctx, rx, 0, ribW, map.pxH, "#151c22");
      rect(ctx, rx + 1, 0, 1, map.pxH, "#4a5c6a");
      rect(ctx, rx + ribW - 1, 0, 1, map.pxH, "#07090c");
      for (let y = 8 + (h % 11); y < map.pxH; y += 18 + (h % 9)) rivet(ctx, rx + 1, y, true);
    }
    rx += 46 + (h % 58);
  }

  // Long pipe and cable runs that start and stop on their own seeds.
  let px = -(sectHash(id, 4, 1) % 40);
  while (px < map.pxW) {
    const h = sectHash(id, px + 17, 21);
    const y = 10 + (h % Math.max(24, map.pxH - 36));
    const len = 70 + (h % 160);
    if ((h & 1) === 0) {
      const rust = (h & 2) === 0;
      rect(ctx, px, y, len, 5, rust ? "#2a1c14" : "#1a242c");
      rect(ctx, px, y + 1, len, 2, rust ? "#8a5438" : "#6a7c8a");
      rect(ctx, px, y + 3, len, 1, rust ? "#c48458" : "#9aadb8");
      rect(ctx, px, y + 4, len, 1, "#0a0c0e");
      for (let c = 8; c < len - 6; c += 22 + (h % 10)) {
        rect(ctx, px + c, y - 2, 6, 9, "#343e48");
        rect(ctx, px + c + 1, y - 1, 4, 2, "#8a96a2");
      }
    } else {
      rect(ctx, px, y, len, 2, "#3a2c1c");
      rect(ctx, px, y + 1, len, 1, "#8a6840");
      for (let c = 6; c < len; c += 14 + (h % 8)) {
        const drop = 8 + ((h + c) % 18);
        rect(ctx, px + c, y + 2, 1, drop, "#4a3a28");
        rect(ctx, px + c + 1, y + 2, 1, drop, "#241c14");
      }
    }
    px += len + 18 + (h % 36);
  }

  // Mixed plates, vents, signs, lights, damage, and stains.
  let y = 4 + (sectHash(id, 2, 8) % 10);
  while (y < map.pxH - 12) {
    let x = -(sectHash(id, y, 6) % 36);
    const band = 26 + (sectHash(id, y, 3) % 22);
    while (x < map.pxW) {
      const h = sectHash(id, x + 11, y + 19);
      const kind = h % 12;
      if (kind <= 3) {
        const w = 26 + (h % 54);
        const ph = 14 + ((h >> 3) % 28);
        const tone = (h & 4) ? "#24323c" : "#1c2832";
        const lit = (h & 4) ? "#5a7080" : "#3e5160";
        rect(ctx, x + 1, y + 1, w, ph, "#0a0e12");
        rect(ctx, x, y, w, ph, tone);
        rect(ctx, x, y, w, 1, lit);
        rect(ctx, x, y, 1, ph, lit);
        rect(ctx, x + w - 1, y, 1, ph, "#0a0d10");
        rect(ctx, x, y + ph - 1, w, 1, "#07090c");
        rivet(ctx, x + 2, y + 2, true);
        rivet(ctx, x + w - 4, y + ph - 4, false);
        if ((h & 8) && w > 34) {
          rect(ctx, x + 8, y + 6, Math.min(16, w - 14), 6, "#10161c");
          rect(ctx, x + 9, y + 7, Math.min(14, w - 16), 1, "#2a3844");
        }
        x += w + 7 + (h % 18);
      } else if (kind === 4) {
        const w = 22 + (h % 20);
        const ph = 16 + (h % 10);
        rect(ctx, x, y, w, ph, "#07090c");
        rect(ctx, x + 1, y + 1, w - 2, 1, "#4a5c6a");
        for (let i = 4; i < ph - 3; i += 2 + (h & 1)) rect(ctx, x + 3, y + i, w - 6, 1, i % 3 ? "#1a242c" : "#2c3a46");
        if ((h & 2) === 0) rect(ctx, x + 4, y + 6, 5, 4, "#3a241c");
        x += w + 10 + (h % 16);
      } else if (kind === 5) {
        const w = 28 + (h % 18);
        rect(ctx, x, y, w, 12, "#1a1610");
        rect(ctx, x + 1, y + 1, w - 2, 10, (h & 1) ? "#4a3820" : "#243838");
        rect(ctx, x + 3, y + 4, Math.min(16, w - 10), 1, "#e6d7a8");
        rect(ctx, x + 3, y + 7, Math.min(10, w - 12), 1, "#b8a878");
        rect(ctx, x + w - 6, y + 3, 3, 6, (h & 2) ? "#a04040" : "#d0b070");
        x += w + 14 + (h % 20);
      } else if (kind === 6) {
        rect(ctx, x, y, 16, 5, "#2a333c");
        rect(ctx, x + 2, y + 1, 12, 2, (h & 1) ? "#efe2b8" : "#d8c48a");
        rect(ctx, x + 3, y + 5, 2, 7, "#3a3028");
        rect(ctx, x + 11, y + 5, 2, 5, "#2a221c");
        x += 24 + (h % 28);
      } else if (kind === 7) {
        const w = 18 + (h % 22);
        rect(ctx, x, y, w, 16, "#080a0c");
        rect(ctx, x + 2, y + 2, 8 + (h % 6), 7, "#050608");
        rect(ctx, x + 1, y + 1, 7, 1, "#4a5c6a");
        rect(ctx, x + 3, y + 11, w - 6, 2, "#5a3428");
        rect(ctx, x + 10, y + 4, 1, 10, "#3a2018");
        x += w + 12 + (h % 14);
      } else if (kind === 8) {
        const vx = x + 4;
        const vh = 20 + (h % 36);
        rect(ctx, vx, y, 4, vh, "#24303a");
        rect(ctx, vx + 1, y, 1, vh, "#7a8c9a");
        rect(ctx, vx + 6, y, 2, vh, "#3a281c");
        rect(ctx, vx + 6, y + 8, 8, 3, "#3a4652");
        x += 22 + (h % 16);
      } else if (kind === 9) {
        rect(ctx, x, y + 4, 14 + (h % 10), 5, "#241810");
        rect(ctx, x + 2, y + 5, 8, 1, "#4a3424");
        rect(ctx, x + 4, y + 10, 10, 8, "#2a1418");
        rect(ctx, x + 6, y + 12, 4, 4, "#3a181c");
        x += 28 + (h % 18);
      } else {
        // empty stretch so the wall is not packed edge to edge
        x += 18 + (h % 30);
      }
    }
    y += band;
  }

  // A few vertical service drops, placed off the rib rhythm.
  let dx = 20 + (sectHash(id, 7, 7) % 40);
  while (dx < map.pxW) {
    const h = sectHash(id, dx, 33);
    const top = 6 + (h % 40);
    const len = 36 + (h % 70);
    if ((h & 3) === 0) {
      rect(ctx, dx, top, 3, len, "#2a343e");
      rect(ctx, dx + 1, top, 1, len, "#6a7c8a");
    }
    dx += 64 + (h % 50);
  }
  ctx.restore();
}

function paintPlanetTile(ctx, map, tx, ty, x, y, tile, n) {
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) return;
  const strata = ["#3a2c24", "#32261e", "#2a201a", "#403228", "#241c18", "#362820"];
  if (tile === T.WALL) {
    for (let py = 0; py < TILE; py++) {
      const wy = ty * TILE + py;
      const wx = tx * TILE;
      const wave = Math.round(Math.sin((wx + 8) * 0.035) * 2);
      const band = strata[Math.floor((wy + wave) / 5) % strata.length];
      rect(ctx, x, y + py, TILE, 1, band);
    }
    for (let i = 0; i < 7; i++) {
      const g = pxHash(tx, ty, i * 3, i * 5);
      const px = g % 28;
      const py = (g >> 3) % 28;
      if ((g & 3) === 0) rect(ctx, x + px, y + py, 2, 1, "#6a5440");
      else if ((g & 3) === 1) rect(ctx, x + px, y + py, 1, 1, "#1a1410");
      else rect(ctx, x + px, y + py, 1, 2, "#4a3a2c");
    }
    if ((tx + ty) % 4 === 0) {
      const cx = 6 + ((tx * 5 + ty * 3) % 16);
      rect(ctx, x + cx, y + 4, 1, 9, "#14100e");
      rect(ctx, x + cx + 1, y + 9, 3, 1, "#1c1612");
    }
    if ((tx * 3 + ty) % 5 === 0) {
      rect(ctx, x + 8, y + 16, 3, 2, "#7a6450");
      rect(ctx, x + 9, y + 16, 1, 1, "#a88868");
    }
    return;
  }
  if (tile === T.FLOOR) {
    rect(ctx, x, y, TILE, TILE, n % 2 ? "#3a2c24" : "#342820");
    rect(ctx, x, y, TILE, 1, "#c4a078");
    rect(ctx, x, y + 1, TILE, 1, "#8a7058");
    rect(ctx, x, y + 2, TILE, 1, "#5a4638");
    for (let px = 0; px < TILE; px++) {
      const g = pxHash(tx, ty, px, 4);
      if ((g & 3) === 0) rect(ctx, x + px, y + 3, 1, 1, "#6a5440");
      if ((g & 7) === 2) rect(ctx, x + px, y + 6 + (g % 5), 1, 1, "#241c16");
      if ((g & 11) === 3) rect(ctx, x + px, y + 12, 2, 1, "#7a6450");
      if ((g & 15) === 7) rect(ctx, x + px, y + 18, 1, 1, "#8a7860");
    }
    if (n % 4 === 0) {
      rect(ctx, x + 4, y + 8, 12, 1, "#1a100e");
      rect(ctx, x + 7, y + 9, 6, 1, "#3a2420");
    }
    if (n % 5 === 1) {
      rect(ctx, x + 12, y + 5, 3, 2, "#6a5844");
      rect(ctx, x + 13, y + 5, 1, 1, "#a88868");
      rect(ctx, x + 22, y + 14, 2, 2, "#2a221c");
    }
    if (n % 6 === 2) rect(ctx, x + 1, y + 11, 7, 1, "#201814");
    rect(ctx, x, y + 26, TILE, 6, "#32261e");
    return;
  }
  if (tile === T.STAIR_R || tile === T.STAIR_L) {
    rect(ctx, x, y, TILE, TILE, "#2a201a");
    for (let i = 0; i < 4; i++) {
      const step = tile === T.STAIR_R ? i : 3 - i;
      const sx = x + i * 8;
      const sy = y + 24 - step * 8;
      rect(ctx, sx, sy, 8, 8, "#3e3026");
      rect(ctx, sx, sy, 8, 2, "#c4a078");
      rect(ctx, sx + 1, sy + 3, 5, 1, "#6a5440");
      rect(ctx, sx + 2, sy + 5, 3, 1, "#2a2018");
      rect(ctx, sx + 4, sy + 2, 2, 1, "#8a7058");
      if ((i + n) % 2 === 0) rect(ctx, sx + 1, sy + 4, 1, 1, "#1a1410");
    }
    return;
  }
}

function paintTile(ctx, map, tx, ty, x, y, time, baseOnly = false) {
  const tile = tileAt(map, tx, ty);
  const n = hash(tx, ty);
  if (map.outdoor) {
    paintPlanetTile(ctx, map, tx, ty, x, y, tile, n);
    return;
  }

  if (!baseOnly && tile === T.PIPE) {
    if ((tx + Math.floor(time * 3)) % 5 === 0) {
      const puff = 4 + ((Math.floor(time * 10) + tx) % 8);
      rect(ctx, x + 12, y + 2 - puff, 2, puff, "#6a7078");
      rect(ctx, x + 14, y - puff, 1, 2, "#4a5058");
    }
    return;
  }
  if (!baseOnly && tile === T.WINDOW) {
    if (((Math.floor(time * 2) + tx) & 3) === 0) {
      rect(ctx, x + 8 + (tx % 7), y + 9, 1, 1, "#cfc8b8");
    }
    return;
  }

  if (tile === T.WALL) {
    paintWallPlate(ctx, tx, ty, x, y, n, false, map.id);
    if (ty === 0) {
      rect(ctx, x, y + 8, TILE, 5, "#10161c");
      rect(ctx, x, y + 9, TILE, 1, "#2c3640");
      rect(ctx, x, y + 12, TILE, 2, "#3a241c");
      if ((sectHash(map.id, tx, 2) % 4) === 0) {
        rect(ctx, x + 6, y + 14, 3, 12, "#1c242c");
        rect(ctx, x + 7, y + 14, 1, 12, "#3a444e");
      }
    }
    return;
  }
  if (tile === T.PIPE) {
    rect(ctx, x, y, TILE, TILE, "#080b0e");
    rect(ctx, x, y + 4, TILE, 10, "#2a1c16");
    rect(ctx, x, y + 5, TILE, 2, "#4a3024");
    rect(ctx, x, y + 7, TILE, 1, "#6a4434");
    rect(ctx, x, y + 11, TILE, 2, "#1a100c");
    for (let i = 0; i < TILE; i += 3) {
      if (((i + n) & 3) === 0) rect(ctx, x + i, y + 8, 1, 2, "#1a100c");
    }
    if ((sectHash(map.id, tx, ty + 6) % 5) === 0) {
      rect(ctx, x + 12, y + 3, 6, 12, "#3a444e");
      rect(ctx, x + 13, y + 4, 4, 2, "#6a7680");
      rect(ctx, x + 14, y + 8, 2, 4, "#1c242c");
    }
    rect(ctx, x, y + 18, TILE, 8, "#0c1216");
    rect(ctx, x, y + 19, TILE, 2, "#243038");
    rect(ctx, x + ((tx * 5) % 24), y + 18, 3, 8, "#3a4650");
    if (n % 3 === 0) rect(ctx, x + 4, y + 22, 8, 2, "#3a241c");
    if (n % 5 === 0) rect(ctx, x + 18, y + 20, 1, 5, "#4a1014");
    return;
  }
  if (tile === T.FLOOR) {
    const grate = map.id === 3 ? (tx % 3 !== 1) : (tx % 5 === 2 || tx % 5 === 3);
    rect(ctx, x, y, TILE, TILE, grate ? "#07090c" : "#10151a");
    rect(ctx, x, y, TILE, 1, "#8a96a2");
    rect(ctx, x, y + 1, TILE, 1, "#3a444e");
    rect(ctx, x, y + 2, TILE, 1, "#1c242c");
    if (grate) {
      rect(ctx, x, y + 4, TILE, 16, "#05070a");
      for (let i = 2; i < TILE - 1; i += 4) {
        const broken = ((i + n) % 13) === 0;
        rect(ctx, x + i, y + 5, 2, broken ? 7 : 14, "#1a2228");
        rect(ctx, x + i, y + 5, 1, broken ? 7 : 14, "#2c3640");
        if (!broken) rect(ctx, x + i + 1, y + 16, 1, 2, "#0c1014");
      }
      for (let py = 6; py < 18; py += 3) rect(ctx, x + 1, y + py, TILE - 2, 1, "#0c1014");
    } else {
      for (let py = 4; py < 20; py++) {
        for (let px = 0; px < TILE; px++) {
          const dx = (px + (ty & 1) * 2) & 3;
          const dy = py & 3;
          if (dx === 1 && dy === 1) rect(ctx, x + px, y + py, 1, 1, "#2a333c");
          else if (dx === 2 && dy === 2) rect(ctx, x + px, y + py, 1, 1, "#1c242c");
          else if (((px * 5 + py * 3 + n) & 15) === 0) rect(ctx, x + px, y + py, 1, 1, "#0c1014");
        }
      }
    }
    rect(ctx, x, y + 20, TILE, 4, "#0a0d10");
    rect(ctx, x, y + 21, TILE, 1, "#1c242c");
    rect(ctx, x, y + 24, TILE, 4, "#14100e");
    rect(ctx, x + ((tx * 5) % 18), y + 25, 7, 2, "#3a241c");
    rect(ctx, x, y + TILE - 2, TILE, 2, "#040507");
    if (n % 4 === 0) {
      rect(ctx, x + 6, y + 12, 5, 2, "#3a241c");
      rect(ctx, x + 7, y + 13, 2, 1, "#5a3428");
    }
    if (n % 6 === 0) {
      rect(ctx, x + 14, y + 16, 8, 3, "#0c1418");
      rect(ctx, x + 15, y + 17, 5, 1, "#1c2830");
      rect(ctx, x + 16, y + 16, 2, 1, "#2a3840");
    }
    if (n % 5 === 2) {
      rect(ctx, x + 3, y + 22, 9, 1, "#2a221c");
      rect(ctx, x + 8, y + 23, 6, 1, "#1a1410");
    }
    if (n % 7 === 1) {
      rect(ctx, x + 10, y + 18, 3, 1, "#4a4034");
      rect(ctx, x + 18, y + 14, 2, 1, "#3a3028");
    }
    if (n % 9 === 0) {
      rect(ctx, x + 4, y + 10, 2, 8, "#1a1410");
      rect(ctx, x + 5, y + 10, 1, 8, "#2a221c");
    }
    if (n % 8 === 4) {
      rect(ctx, x + 2, y - 1, 14, 2, "#2a333c");
      rect(ctx, x + 3, y, 8, 1, "#4a5560");
    }
    if (n % 10 === 6) {
      rect(ctx, x + 8, y + 3, 16, 2, "#1a1014");
      rect(ctx, x + 10, y + 3, 8, 1, "#3a1820");
    }
    const left = tileAt(map, tx - 1, ty);
    const right = tileAt(map, tx + 1, ty);
    const open = (t) => t !== T.FLOOR && t !== T.WALL && t !== T.LADDER && !isStairTile(t);
    if (open(left)) {
      rect(ctx, x, y, 5, 6, "#12181e");
      rect(ctx, x, y, 5, 2, "#c5ced6");
      rect(ctx, x + 1, y + 3, 2, 8, "#5a4638");
      rect(ctx, x, y + 10, 3, 2, "#3a241c");
    }
    if (open(right)) {
      rect(ctx, x + TILE - 5, y, 5, 6, "#12181e");
      rect(ctx, x + TILE - 5, y, 5, 2, "#c5ced6");
      rect(ctx, x + TILE - 3, y + 3, 2, 8, "#5a4638");
    }
    return;
  }
  if (tile === T.STAIR_R || tile === T.STAIR_L) {
    rect(ctx, x, y, TILE, TILE, "#080b0e");
    for (let py = 0; py < TILE; py++) {
      for (let px = 0; px < TILE; px++) {
        if (((px + py + n) & 7) === 0) rect(ctx, x + px, y + py, 1, 1, "#0c1014");
      }
    }
    for (let i = 0; i < 4; i++) {
      const step = tile === T.STAIR_R ? i : 3 - i;
      const sx = x + i * 8;
      const sy = y + 24 - step * 8;
      rect(ctx, sx, sy, 8, 8, "#243038");
      rect(ctx, sx, sy, 8, 2, "#d5dee6");
      rect(ctx, sx, sy + 2, 8, 1, "#8a96a2");
      rect(ctx, sx + 1, sy + 3, 2, 1, "#3a444e");
      rect(ctx, sx + 4, sy + 4, 3, 1, "#1a2228");
      rect(ctx, sx + 1, sy + 3, 6, 1, "#2a333c");
      rect(ctx, sx + 2, sy + 4, 1, 1, "#3a444e");
      rect(ctx, sx + 5, sy + 4, 1, 1, "#243038");
      rect(ctx, sx, sy + 5, 8, 2, "#141a20");
      rect(ctx, sx + 1, sy + 6, 6, 1, "#2a1c16");
      rect(ctx, sx, sy + 7, 8, 1, "#07090c");
      rect(ctx, sx + 7, sy + 2, 1, 5, "#0c1014");
      if ((i + n) % 2 === 0) rect(ctx, sx + 3, sy + 3, 2, 1, "#5a3428");
      if ((i + n) % 3 === 0) rect(ctx, sx + 4, sy + 1, 1, 1, "#8a96a2");
    }
    const railX = tile === T.STAIR_R ? x + 1 : x + TILE - 3;
    rect(ctx, railX, y + 2, 2, 20, "#3a444e");
    rect(ctx, railX, y + 2, 2, 1, "#8a96a2");
    rect(ctx, railX, y + 8, 2, 1, "#1c242c");
    rect(ctx, railX, y + 14, 2, 1, "#1c242c");
    return;
  }
  if (tile === T.WINDOW) {
    const leftOpen = tileAt(map, tx - 1, ty) === T.WINDOW;
    const rightOpen = tileAt(map, tx + 1, ty) === T.WINDOW;
    rect(ctx, x, y, TILE, TILE, "#05080e");
    rect(ctx, x + (leftOpen ? 0 : 2), y + 2, TILE - (leftOpen ? 0 : 2) - (rightOpen ? 0 : 2), TILE - 4, "#03060c");
    const star = (tx * 17 + ty * 9) % 11;
    rect(ctx, x + 6 + (star % 16), y + 6 + (star % 12), 1, 1, "#cfc8b8");
    rect(ctx, x + 18, y + 16, 1, 1, "#8a9098");
    rect(ctx, x + 11, y + 20, 1, 1, "#6a7078");
    if (n % 3 === 0) {
      rect(ctx, x + 14, y + 8, 1, 10, "#8a9098");
      rect(ctx, x + 15, y + 12, 6, 1, "#5a6570");
    }
    if (!leftOpen) rect(ctx, x, y, 2, TILE, "#464f5a");
    if (!rightOpen) rect(ctx, x + TILE - 2, y, 2, TILE, "#2a3038");
    rect(ctx, x, y, TILE, 2, "#5a6570");
    rect(ctx, x, y + TILE - 2, TILE, 2, "#2a3038");
    rivet(ctx, x + 3, y + 3, true);
    rivet(ctx, x + TILE - 5, y + TILE - 5, false);
    return;
  }
  if (tile === T.VENT) {
    paintWallPlate(ctx, tx, ty, x, y, n, true, map.id);
    const vent = sectHash(map.id, tx, ty + 9);
    const inset = 2 + (vent % 3);
    const top = 3 + (vent % 4);
    rect(ctx, x + inset, y + top, TILE - inset * 2, TILE - top - 4, "#080b0e");
    rect(ctx, x + inset + 1, y + top + 1, TILE - inset * 2 - 2, 1, "#3a4854");
    const step = 2 + (vent % 2);
    for (let i = top + 4; i < TILE - 6; i += step) {
      rect(ctx, x + inset + 2, y + i, TILE - inset * 2 - 4, 1, (i + vent) % 3 ? "#1a242c" : "#2a3844");
    }
    if ((vent & 3) === 0) {
      rect(ctx, x + inset + 3, y + top + 6, 6, 5, "#050608");
      rect(ctx, x + inset + 4, y + top + 7, 3, 1, "#4a3428");
    }
    rivet(ctx, x + inset + 1, y + top + 1, true);
    rivet(ctx, x + TILE - inset - 3, y + TILE - 7, false);
    return;
  }
  if (tile === T.LADDER) {
    paintWallPlate(ctx, tx, ty, x, y, n, true, map.id);
    drawLadder(ctx, x, y, TILE);
    return;
  }
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
    let nearFloor = false;
    for (let dx = -4; dx <= 4; dx++) if (tileAt(map, tx + dx, ty) === T.FLOOR) nearFloor = true;
    const leftFloor = tileAt(map, tx - 1, ty) === T.FLOOR;
    const rightFloor = tileAt(map, tx + 1, ty) === T.FLOOR;
    const drop = tileAt(map, tx, ty + 1) !== T.FLOOR && tileAt(map, tx, ty + 1) !== T.WALL;
    if (tile === T.AIR && nearFloor && drop) {
      rect(ctx, x, y, TILE, TILE, "#05070a");
      rect(ctx, x, y + 8, TILE, TILE - 8, "#030406");
      if (leftFloor) {
        rect(ctx, x, y, 7, 3, "#4a5560");
        rect(ctx, x + 2, y + 3, 2, 12, "#5a4638");
      }
      if (rightFloor) {
        rect(ctx, x + TILE - 7, y, 7, 3, "#4a5560");
        rect(ctx, x + TILE - 4, y + 3, 2, 12, "#5a4638");
      }
      return;
    }
    if (baseOnly) {
      paintWallPlate(ctx, tx, ty, x, y, n, true, map.id);
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
        rect(ctx, x, y, TILE, 8, "#0a0c0e");
        rect(ctx, x, y + 2, TILE, 3, "#1c1410");
        rect(ctx, x, y + 3, TILE, 1, "#3a241c");
        const ceilN = sectHash(map.id, tx, ty + 3);
        if ((ceilN & 3) === 0) rect(ctx, x + 4 + (ceilN % 16), y + 2, 4, 4, "#2a333c");
        if ((ceilN % 5) === 1) {
          rect(ctx, x + 8, y + 6, 14, 4, "#10161c");
          rect(ctx, x + 9, y + 7, 12, 1, "#050608");
        }
      }
      if (ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR) {
        rect(ctx, x, y + TILE - 7, TILE, 7, "#0a0c0e");
        rect(ctx, x, y + TILE - 7, TILE, 1, "#1c242c");
        rect(ctx, x + 2, y + TILE - 5, TILE - 4, 2, "#1c1410");
        if (n % 4 === 0) {
          rect(ctx, x + 6, y + TILE - 4, 8, 2, "#2a0c10");
          rect(ctx, x + 8, y + TILE - 3, 3, 1, "#4a1014");
        }
      }
      if (tile === T.EXIT) {
        rect(ctx, x + 4, y + 8, TILE - 8, 20, "#1a1410");
        rect(ctx, x + 6, y + 10, TILE - 12, 16, "#3a2820");
        rect(ctx, x + 8, y + 12, TILE - 16, 3, PAL.amber);
      }
    }
    if (!baseOnly) {
      const live = sectHash(map.id, tx, ty + 4);
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && (live % 9) === 2) {
        const sway = Math.round(Math.sin(time * 1.3 + tx) * 1);
        rect(ctx, x + 10 + (live % 8) + sway, y + 8, 2, 16, "#2a221c");
        rect(ctx, x + 11 + (live % 8) + sway, y + 8, 1, 16, "#1a1410");
        rect(ctx, x + 10 + (live % 8) + sway, y + 22, 2, 3, PAL.rustMid);
      }
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && (live % 11) === 5) {
        const drip = 6 + ((Math.floor(time * 8) + tx) % 10);
        rect(ctx, x + 8 + (live % 14), y + 8, 1, drip, "#3a4a52");
        rect(ctx, x + 8 + (live % 14), y + 8 + drip, 1, 1, "#5a6a72");
      }
      if (ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR && (live % 8) === 1) {
        const pulse = Math.sin(time * Math.PI * 2 * 0.35 + tx * 0.2) > 0.2;
        rect(ctx, x + 4 + (live % 10), y + TILE - 3, 8, 2, pulse ? PAL.amberGlow : PAL.amber);
      }
      if (n % 9 === 1) {
        const led = Math.sin(time * 5 + tx) > 0.2;
        rect(ctx, x + 24, y + 10, 2, 2, led ? "#3a8a92" : "#163038");
      }
      if ((live % 13) === 4 && ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
        const puff = 3 + ((Math.floor(time * 9) + tx) % 7);
        rect(ctx, x + 10, y + 6 - puff, 1, puff, "#6a7078");
        rect(ctx, x + 11, y + 5 - puff, 1, 2, "#4a5058");
      }
    }
  }
}

export function drawBlood(ctx, d, camX, camY) {
  const fade = d.a == null ? 1 : Math.max(0, Math.min(1, d.a));
  if (fade <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = fade;
  const x = Math.round(d.x - camX);
  const y = Math.round(d.y - camY);
  const kind = d.kind || "floor";
  const seed = ((d.x * 13 + d.y * 7) | 0) & 255;
  if (kind === "wall" || kind === "drip") {
    const h = Math.max(8, Math.round(d.h || 18));
    rect(ctx, x, y, 2, h, "#3a0c10");
    rect(ctx, x + 1, y + 2, 1, h - 3, "#5a1418");
    rect(ctx, x - 1, y + 4, 1, Math.max(3, h - 8), "#2a080c");
    rect(ctx, x + 2, y + 6, 1, 4, "#4a1014");
    rect(ctx, x, y + h, 2, 2, "#6a1c20");
    rect(ctx, x + 1, y + h + 2, 1, 1, "#7a2428");
    if (seed & 1) rect(ctx, x - 2, y + 3, 1, 2, "#3a0c10");
    ctx.restore();
    return;
  }
  if (kind === "hand") {
    rect(ctx, x, y, 5, 6, "#4a1014");
    rect(ctx, x + 1, y + 1, 3, 4, "#6a1c20");
    rect(ctx, x, y - 2, 1, 3, "#3a0c10");
    rect(ctx, x + 2, y - 3, 1, 3, "#3a0c10");
    rect(ctx, x + 4, y - 2, 1, 3, "#3a0c10");
    rect(ctx, x + 5, y + 2, 2, 1, "#2a080c");
    ctx.restore();
    return;
  }
  if (kind === "smear" || kind === "drag") {
    const w = Math.max(10, Math.round(d.w || 22));
    for (let i = 0; i < w; i++) {
      const yy = y + ((i + seed) % 3) - 1;
      rect(ctx, x + i, yy, 1, 2, i % 4 === 0 ? "#2a080c" : "#4a1014");
      if (i % 5 === 0) rect(ctx, x + i, yy - 1, 1, 1, "#5a1418");
    }
    ctx.restore();
    return;
  }
  if (kind === "splatter") {
    const bits = [[0, 0], [2, -1], [4, 1], [-2, 1], [1, 2], [5, -2], [-3, -1], [3, 3], [6, 0], [-1, 3]];
    for (let i = 0; i < bits.length; i++) {
      const bx = x + bits[i][0] + ((seed + i) & 1);
      const by = y + bits[i][1];
      rect(ctx, bx, by, i % 3 === 0 ? 2 : 1, 1, i % 2 ? "#5a1418" : "#3a0c10");
    }
    ctx.restore();
    return;
  }
  const w = Math.max(8, Math.round(d.w || 16));
  const h = Math.max(3, Math.round(d.h || 4));
  rect(ctx, x, y, w, h, "#2a080c");
  rect(ctx, x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), "#4a1014");
  rect(ctx, x + 2, y + 1, Math.max(1, w - 5), 1, "#6a1c20");
  rect(ctx, x, y, 1, h, "#1a0608");
  rect(ctx, x + w - 1, y + 1, 1, h - 1, "#1a0608");
  if (d.pool) {
    rect(ctx, x + 2, y, w - 4, 1, "#3a0c10");
    rect(ctx, x + 3, y + 1, Math.max(1, w - 7), 1, "#7a2428");
  }
  rect(ctx, x - 1, y + 1, 1, 1, "#3a0c10");
  rect(ctx, x + w, y + h - 1, 1, 1, "#2a080c");
  ctx.restore();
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
  const wx0 = left + Math.round((right - left) * 0.12);
  const wy0 = top + Math.round((bot - top) * 0.12);
  const ww = Math.max(48, Math.round((right - left) * 0.72));
  const wh = Math.max(36, Math.round((bot - top) * 0.52));
  const ribCount = 5;
  for (let i = 0; i < ribCount; i++) {
    const rx = left + 10 + Math.round(i * ((right - left - 24) / (ribCount - 1)));
    for (let y = top + 8; y < bot - 16; y++) {
      put(data, w, h, rx, y, [84, 92, 102]);
      put(data, w, h, rx + 1, y, [36, 40, 46]);
      if (y % 14 === 0) put(data, w, h, rx + 1, y, [120, 128, 136]);
    }
  }
  for (let y = wy0 - 3; y < wy0 + wh + 3; y++) {
    for (let x = wx0 - 3; x < wx0 + ww + 3; x++) {
      const rim = x < wx0 || y < wy0 || x >= wx0 + ww || y >= wy0 + wh;
      const edge = x === wx0 || y === wy0 || x === wx0 + ww - 1 || y === wy0 + wh - 1;
      put(data, w, h, x, y, rim ? [48, 54, 62] : edge ? [120, 128, 136] : [10, 12, 16]);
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

function drawLogoLine(ctx, text, x, y, scale, time, flesh) {
  const glitch = Math.sin(time * 17) > 0.92 || Math.sin(time * 5.3) > 0.97;
  const ox = glitch ? (Math.sin(time * 40) > 0 ? 2 : -2) : 0;
  drawText(ctx, text, x + 2, y + 2, "#1a0808", scale);
  drawText(ctx, text, x + ox, y, flesh ? "#e8d2c4" : "#f2f4f6", scale);
  if (glitch) drawText(ctx, text, x - ox, y, "rgba(201, 50, 46, 0.7)", scale);
  const width = text.length * 6 * scale;
  for (let i = 0; i < text.length; i++) {
    const dripX = x + i * 6 * scale + scale;
    const drip = 3 + ((i * 5 + Math.floor(time * 6)) % 9);
    ctx.fillStyle = i % 2 ? "#7a181e" : "#4a1014";
    ctx.fillRect(dripX, y + 7 * scale, Math.max(1, scale - 1), drip);
    ctx.fillStyle = "#c45a52";
    ctx.fillRect(dripX, y + 7 * scale + drip, Math.max(1, scale - 1), 2);
    if (flesh && i % 3 === 0) {
      ctx.fillStyle = "#6a3030";
      ctx.fillRect(dripX + scale, y + 2, scale, scale);
    }
  }
  return width;
}

export function drawTitleScene(ctx, time, w, h) {
  if (!titleCache || titleCache.width !== w || titleCache.height !== h) titleCache = buildTitle(w, h);
  ctx.imageSmoothingEnabled = false;
  const para = Math.round(Math.sin(time * 0.35) * 3);
  ctx.drawImage(titleCache, para, 0);
  const meta = titleCache._meta;
  const strobe = Math.sin(time * Math.PI * 2 * 0.35) > 0;
  const floorY = meta.floorY;

  // parallax pipes
  for (let i = 0; i < 6; i++) {
    const px = 20 + i * Math.round(w / 7) + Math.round(Math.sin(time * 0.2 + i) * 4);
    ctx.fillStyle = "#1a2228";
    ctx.fillRect(px, 16, 3, floorY - 20);
    ctx.fillStyle = "#3a4650";
    ctx.fillRect(px + 1, 16, 1, floorY - 20);
  }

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
    ctx.fillStyle = "rgba(122, 24, 30, 0.18)";
    ctx.fillRect(meta.left - 16, meta.top - 18, w - meta.left + 8, meta.bot - meta.top + 28);
  }

  // readable window into the infected station
  const wx = meta.wx0;
  const wy = meta.wy0;
  const ww = meta.ww;
  const wh = meta.wh;
  ctx.fillStyle = "#12181c";
  ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
  ctx.fillStyle = "#1c2428";
  ctx.fillRect(wx + 2, wy + wh - 12, ww - 4, 10);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#2a343c";
    ctx.fillRect(wx + 8 + i * Math.round(ww / 4), wy + 6, 2, wh - 18);
  }
  const pulse = 0.55 + 0.45 * Math.sin(time * 3.1);
  const bx = wx + Math.round(ww * 0.55);
  const by = wy + Math.round(wh * 0.55);
  const br = Math.round(Math.min(ww, wh) * 0.22 + pulse * 4);
  const lobes = [[0, 0, br], [-Math.round(br * 0.7), 5, Math.round(br * 0.55)], [Math.round(br * 0.75), -4, Math.round(br * 0.5)], [5, Math.round(br * 0.55), Math.round(br * 0.42)], [-Math.round(br * 0.4), -Math.round(br * 0.55), Math.round(br * 0.4)]];
  for (const [ox, oy, rr] of lobes) {
    const rad = Math.max(4, Math.round(rr + pulse * 1.5));
    for (let y = -rad; y <= rad; y++) {
      for (let x = -rad; x <= rad; x++) {
        if (x * x + y * y * 1.25 > rad * rad) continue;
        ctx.fillStyle = (x * 3 + y) % 5 === 0 ? "#8a3034" : (x + y) % 3 === 0 ? "#6a2024" : "#3a1014";
        ctx.fillRect(bx + ox + x, by + oy + y, 1, 1);
      }
    }
  }
  ctx.fillStyle = "#5a181c";
  for (let i = 0; i < 9; i++) {
    const tx = bx - Math.round(br * 0.9) + i * 5;
    const ty = by + Math.round(br * 0.45) + Math.round(Math.sin(time * 2.2 + i) * 3);
    const len = 10 + (i % 4) * 4 + Math.round(pulse * 3);
    ctx.fillRect(tx, ty, 2, len);
    ctx.fillStyle = i % 2 ? "#7a282c" : "#4a1418";
    ctx.fillRect(tx + (i % 2), ty + len, 2, 3);
    ctx.fillStyle = "#5a181c";
  }
  ctx.fillStyle = "#2a0c10";
  ctx.fillRect(bx - 6, by + 4, 13, 4);
  ctx.fillStyle = "#c45a52";
  ctx.fillRect(bx - 4, by + 5, 2, 2);
  ctx.fillRect(bx + 3, by + 5, 2, 2);
  ctx.fillStyle = pulse > 0.65 ? "#efe2b8" : "#c45a52";
  ctx.fillRect(bx - 6, by - 4, 4, 3);
  ctx.fillRect(bx + 4, by - 3, 4, 3);
  ctx.fillStyle = "#1a0808";
  ctx.fillRect(bx - 5, by - 3, 2, 2);
  ctx.fillRect(bx + 6, by - 2, 2, 2);
  // monster banging the glass
  const bang = Math.sin(time * 7) > 0.2;
  const mx = wx + Math.round(ww * 0.18) + (bang ? 3 : 0);
  const my = wy + Math.round(wh * 0.42);
  ctx.fillStyle = "#070606";
  ctx.fillRect(mx, my, 14, 18);
  ctx.fillRect(mx + 3, my - 8, 10, 9);
  ctx.fillRect(mx - 6, my + 6, 7, 4);
  ctx.fillRect(mx + 12, my + 4 + (bang ? -3 : 2), 8, 4);
  ctx.fillStyle = "#8a2020";
  ctx.fillRect(mx + 8, my - 4, 3, 2);
  ctx.fillStyle = "#3a1010";
  ctx.fillRect(mx + 2, my + 16, 4, 6);
  ctx.fillRect(mx + 9, my + 16, 4, 6);
  ctx.fillStyle = "rgba(180, 200, 210, 0.18)";
  ctx.fillRect(wx + 3, wy + 3, ww - 6, 2);
  if (bang) {
    ctx.fillStyle = "rgba(232, 220, 200, 0.35)";
    ctx.fillRect(mx + 12, my + 2, 2, 2);
    ctx.fillRect(mx + 15, my + 5, 1, 1);
  }

  // monster silhouette lurching across the bay
  const pass = (time * 22) % (w + 90) - 40;
  const bob = Math.round(Math.sin(time * 6) * 2);
  ctx.fillStyle = "rgba(8, 6, 8, 0.82)";
  ctx.fillRect(Math.round(pass), floorY - 26 + bob, 18, 12);
  ctx.fillRect(Math.round(pass) + 14, floorY - 34 + bob, 9, 9);
  ctx.fillRect(Math.round(pass) + 2, floorY - 14 + bob, 5, 10);
  ctx.fillRect(Math.round(pass) + 12, floorY - 14 + bob, 5, 10);
  ctx.fillStyle = Math.sin(time * 9) > 0 ? "#8a2020" : "#3a1010";
  ctx.fillRect(Math.round(pass) + 18, floorY - 31 + bob, 2, 2);

  // sparks, steam, blinking lights, blood drips
  for (let i = 0; i < 7; i++) {
    const on = Math.sin(time * (2.4 + i * 0.5) + i) > -0.1;
    const lx = 36 + i * Math.round(w / 8);
    ctx.fillStyle = on ? "#d8c48a" : "#3a3428";
    ctx.fillRect(lx, 20, 6, 2);
    if (on) {
      ctx.fillStyle = "rgba(216, 196, 138, 0.10)";
      ctx.fillRect(lx - 8, 22, 22, 18);
    }
  }
  const sparkOn = Math.sin(time * 11) > 0.2;
  if (sparkOn) {
    ctx.fillStyle = "#efe2b8";
    ctx.fillRect(Math.round(w * 0.38), 48 + Math.round(Math.sin(time * 20) * 3), 2, 2);
    ctx.fillStyle = "#d9822b";
    ctx.fillRect(Math.round(w * 0.38) + 3, 52, 1, 2);
  }
  for (let i = 0; i < 10; i++) {
    const steamX = Math.round(w * 0.34) + (i % 4) * 3;
    const steamY = floorY - 8 - ((Math.floor(time * 14) + i * 6) % 28);
    ctx.fillStyle = "rgba(170, 176, 180, 0.22)";
    ctx.fillRect(steamX, steamY, 2, 2);
  }
  for (let i = 0; i < 8; i++) {
    const dripX = meta.left + 10 + i * 9;
    const dripY = meta.top + ((Math.floor(time * 18) + i * 11) % Math.max(12, meta.bot - meta.top - 8));
    ctx.fillStyle = "#7a181e";
    ctx.fillRect(dripX, dripY, 2, 7);
    ctx.fillStyle = "#c45a52";
    ctx.fillRect(dripX, dripY + 7, 2, 2);
  }

  const logoScale = h < 420 ? 3 : 5;
  const logoX = 26;
  const logoY = Math.round(h * 0.10);
  drawLogoLine(ctx, "BUNGLE", logoX, logoY, logoScale, time, true);
  drawLogoLine(ctx, "CRUISE", logoX, logoY + 8 * logoScale + 6, logoScale, time + 0.4, true);

  for (let i = 0; i < 28; i++) {
    const px = (i * 47 + Math.floor(time * 12) + (i % 5) * 7) % w;
    const py = 24 + ((i * 23 + Math.floor(time * (7 + (i % 3)))) % Math.max(8, floorY - 40));
    ctx.fillStyle = i % 4 === 0 ? "rgba(180, 170, 150, 0.28)" : "rgba(120, 116, 108, 0.16)";
    ctx.fillRect(px, py, 1, i % 5 === 0 ? 2 : 1);
  }

  ctx.fillStyle = "rgba(4, 5, 7, 0.28)";
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 8, w, 8);

  // real in-game soldier, drawn last so the menu grain does not bury him
  const sx = Math.round(w < 760 ? Math.min(w * 0.56, meta.left - 36) : w * 0.44);
  const sy = floorY;
  const look = (time % 5.4) > 4.45;
  const sweep = Math.sin(time * 0.85);
  const aim = look ? -0.42 : sweep * 0.32;
  const lean = Math.sin(time * 1.35) * 0.7;
  ctx.fillStyle = "rgba(18, 16, 12, 0.55)";
  ctx.fillRect(sx - 22, sy - 2, 48, 3);
  ctx.fillStyle = "rgba(216, 190, 130, 0.22)";
  ctx.fillRect(sx - 20, sy - 4, 42, 4);
  for (let y = -52; y <= -8; y++) {
    for (let x = -18; x <= 16; x++) {
      const fall = 1 - Math.hypot(x / 18, (y + 30) / 24);
      if (fall <= 0.15) continue;
      ctx.fillStyle = `rgba(232, 210, 160, ${(fall * 0.16).toFixed(3)})`;
      ctx.fillRect(sx + x, sy + y, 1, 1);
    }
  }
  const lampX = sx + Math.cos(aim) * 22;
  const lampY = sy - 40 + Math.sin(aim) * 22;
  ctx.fillStyle = "rgba(232, 214, 160, 0.18)";
  for (let i = 0; i < 62; i++) {
    const spread = 1 + i * 0.22;
    const yy = lampY + Math.sin(aim) * i;
    const xx = lampX + Math.cos(aim) * i;
    ctx.fillRect(Math.round(xx), Math.round(yy - spread), 1, Math.max(1, Math.round(spread * 2)));
  }
  drawPlayer(ctx, {
    x: sx,
    y: sy,
    face: 1,
    aim,
    lean,
    walk: 0,
    moving: false,
    hp: 100,
    maxHp: 100,
    recoil: 0,
    gun: "carbine",
    lamp: true,
    crouch: false,
  }, { suit: "grey", visor: "amber" }, time);
}

function plate(ctx, x, y, w, h, base, hi, lo) {
  rect(ctx, x, y, w, h, base);
  rect(ctx, x, y, w, 1, hi);
  rect(ctx, x, y + h - 1, w, 1, lo);
  rect(ctx, x, y, 1, h, hi);
  rect(ctx, x + w - 1, y, 1, h, lo);
  for (let i = 3; i < w - 3; i += 5) {
    rect(ctx, x + i, y + 2, 1, 1, hi);
    if (h > 8) rect(ctx, x + i, y + h - 3, 1, 1, lo);
  }
  if (w > 10 && h > 10) {
    rect(ctx, x + 2, y + Math.floor(h / 2), w - 4, 1, lo);
  }
}

function rivets(ctx, x, y, n, step) {
  for (let i = 0; i < n; i++) {
    rect(ctx, x + i * step, y, 1, 1, "#d0d6dc");
    rect(ctx, x + i * step, y + 1, 1, 1, "#4a5560");
  }
}

export function drawCrashShip(ctx, x, y, time, breakAmt, burn) {
  const split = Math.round(breakAmt * 34);
  const noseX = x - split;
  const engX = x + 168 + split;
  const alarm = Math.floor(time * 6) % 2 === 0;

  // nose sensor module
  plate(ctx, noseX, y + 12, 22, 20, "#3a4650", "#9aa6b0", "#161c22");
  rect(ctx, noseX + 2, y + 16, 8, 7, "#102028");
  rect(ctx, noseX + 4, y + 18, 3, 2, "#8ad0dc");
  rect(ctx, noseX + 12, y + 8, 2, 8, "#6a7680");
  rect(ctx, noseX + 10, y + 6, 6, 2, "#c8d0d4");
  rect(ctx, noseX + 14, y + 4, 2, 3, alarm ? "#ff5a48" : "#6a3030");
  rivets(ctx, noseX + 3, y + 28, 4, 4);

  // command deck
  plate(ctx, x + 20, y + 6, 46, 32, "#46525c", "#b0bac2", "#1a2228");
  for (let i = 0; i < 4; i++) {
    rect(ctx, x + 24 + i * 10, y + 12, 7, 6, "#0c1820");
    rect(ctx, x + 25 + i * 10, y + 13, 4, 2, (Math.floor(time * 5) + i) % 3 ? "#e0d080" : "#6a5840");
    rect(ctx, x + 25 + i * 10, y + 16, 3, 1, "#3a5060");
  }
  rect(ctx, x + 22, y + 22, 42, 1, "#2a333c");
  rect(ctx, x + 24, y + 25, 10, 6, "#2c3640");
  rect(ctx, x + 26, y + 27, 6, 2, "#8a96a2");
  rivets(ctx, x + 24, y + 8, 8, 5);
  rect(ctx, x + 40, y + 1, 2, 8, "#8a96a2");
  rect(ctx, x + 36, y, 10, 2, "#c8d0d4");
  rect(ctx, x + 52, y + 2, 2, 6, "#6a7680");
  rect(ctx, x + 50, y + 1, 6, 1, alarm ? "#ff6a40" : "#8a4030");

  // cargo spine with panel seams
  plate(ctx, x + 64, y + 8, 52, 28, "#3a4650", "#8a96a2", "#141a20");
  for (let i = 0; i < 5; i++) {
    plate(ctx, x + 68 + i * 9, y + 12, 8, 16, i % 2 ? "#2c3640" : "#343e48", "#5a6874", "#1a2228");
  }
  rect(ctx, x + 70, y + 4, 3, 8, "#8a96a2");
  rect(ctx, x + 98, y + 2, 2, 10, "#6a7680");
  rect(ctx, x + 96, y, 6, 2, "#c45a4a");
  rivets(ctx, x + 68, y + 10, 9, 5);

  // fuel tanks
  plate(ctx, x + 114, y + 10, 22, 24, "#4a4034", "#8a7860", "#221c16");
  rect(ctx, x + 118, y + 14, 6, 14, "#2a241c");
  rect(ctx, x + 126, y + 14, 6, 14, "#2a241c");
  rect(ctx, x + 119, y + 16, 4, 2, "#c4a060");
  rect(ctx, x + 127, y + 16, 4, 2, "#c4a060");

  // reactor collar
  plate(ctx, x + 134, y + 4, 36, 34, "#4a4038", "#9a8870", "#1c1612");
  rect(ctx, x + 140, y + 10, 24, 20, "#120e0c");
  rect(ctx, x + 144, y + 14, 16, 12, burn ? "#d06028" : "#6a3020");
  rect(ctx, x + 148, y + 17, 8, 6, burn ? "#ffd090" : "#8a4030");
  rivets(ctx, x + 138, y + 6, 6, 5);
  if (burn && alarm) rect(ctx, x + 146, y + 12, 4, 2, "#fff0c0");

  // engine block and twin thrusters
  plate(ctx, engX, y + 8, 40, 28, "#343e48", "#8a96a2", "#10161c");
  rect(ctx, engX + 4, y + 12, 12, 16, "#1a2228");
  rect(ctx, engX + 20, y + 12, 12, 16, "#1a2228");
  rect(ctx, engX + 6, y + 14, 8, 4, "#0c1014");
  rect(ctx, engX + 22, y + 14, 8, 4, "#0c1014");
  const flame = 10 + (Math.floor(time * 18) % 6);
  rect(ctx, engX + 36, y + 14, flame, 5, "#ffb060");
  rect(ctx, engX + 36, y + 22, flame - 2, 5, "#ff6a30");
  rect(ctx, engX + 36, y + 15, 4, 2, "#fff4d0");
  rect(ctx, engX + 36, y + 23, 3, 2, "#ffe0a0");
  rivets(ctx, engX + 4, y + 10, 6, 5);

  // belly struts and scorch
  rect(ctx, x + 36, y + 36, 3, 8, "#5a4638");
  rect(ctx, x + 90, y + 34, 3, 10, "#4a3c30");
  rect(ctx, x + 150, y + 36, 3, 8, "#5a4638");
  rect(ctx, x + 72, y + 28, 18, 4, "#2a1814");
  rect(ctx, x + 76, y + 30, 10, 2, "#6a3020");
  rect(ctx, x + 28, y + 30, 8, 3, "#3a241c");

  if (breakAmt > 0.12) {
    rect(ctx, x + 18, y + 16, split + 6, 2, "#c5ced6");
    rect(ctx, x + 18, y + 22, split + 4, 1, "#6a7680");
    rect(ctx, x + 18, y + 26, split + 2, 1, "#3a444e");
    rect(ctx, x + 164, y + 18, split + 4, 2, "#8a96a2");
    rect(ctx, x + 42, y + 34, 2, 10, "#8a7058");
    if (alarm) {
      rect(ctx, x + 20, y + 18, 2, 2, "#ffe08a");
      rect(ctx, x + 166, y + 20, 2, 2, "#d8f0ff");
    }
  }
}

function drawPlanetDisk(ctx, x, y, r) {
  for (let py = -r; py <= r; py++) {
    const span = Math.round(Math.sqrt(Math.max(0, r * r - py * py)));
    const band = py < -r * 0.3 ? "#8a5844" : py < r * 0.15 ? "#6a4034" : "#3a2824";
    rect(ctx, x - span, y + py, span * 2 + 1, 1, band);
    if ((py & 3) === 0 && span > 4) rect(ctx, x - span + 3, y + py, Math.max(2, span - 6), 1, py < 0 ? "#a07058" : "#2a1c18");
  }
  rect(ctx, x - 6, y - 4, 8, 2, "#c8a080");
  rect(ctx, x + 4, y + 6, 6, 2, "#2a1c18");
}

function drawSpaceBackdrop(ctx, time, viewW, viewH, planetR) {
  rect(ctx, -10, -10, viewW + 20, viewH + 20, "#06050c");
  for (let y = 0; y < viewH; y += 4) {
    for (let x = (y & 7); x < viewW; x += 11) {
      if ((skyHash(x, y) & 7) === 0) rect(ctx, x, y, 2, 1, "#12101a");
    }
  }
  for (let i = 0; i < 80; i++) {
    const sx = (i * 97 + Math.floor(time * (3 + (i % 3)))) % viewW;
    const sy = (i * 53 + 11) % Math.floor(viewH * 0.82);
    rect(ctx, sx, sy, i % 6 === 0 ? 2 : 1, 1, i % 4 === 0 ? "#efe6d4" : "#7a7884");
  }
  for (let i = 0; i < 48; i++) {
    const nx = (i * 47 + Math.floor(time * 5)) % viewW;
    const ny = 16 + (i * 19) % 90;
    rect(ctx, nx, ny, 2 + (i % 3), 1, i % 2 ? "#3a2048" : "#243858");
    if ((i & 3) === 0) rect(ctx, nx + 2, ny + 1, 3, 1, "#5a3060");
  }
  for (let i = 0; i < 10; i++) {
    const nx = 40 + i * 70 + Math.floor(time * 3);
    const ny = 28 + (i * 13) % 50;
    rect(ctx, nx % viewW, ny, 18, 3, i % 2 ? "#2a1838" : "#1c2840");
    rect(ctx, (nx + 4) % viewW, ny + 2, 10, 2, i % 2 ? "#4a2860" : "#2a4060");
  }
  drawPlanetDisk(ctx, Math.round(viewW * 0.72), Math.round(viewH * 0.62), planetR);
}

function drawReentryBackdrop(ctx, time, viewW, viewH) {
  rect(ctx, -10, -10, viewW + 20, viewH + 20, "#2a1424");
  for (let i = 0; i < 90; i++) {
    const x = (i * 67 + Math.floor(time * 18) + (i * i) % 40) % viewW;
    const y = (i * 29 + Math.floor(time * 10)) % viewH;
    const col = y < viewH * 0.4 ? "#3a2038" : y < viewH * 0.7 ? "#5a3034" : "#7a4034";
    rect(ctx, x, y, 3 + (i % 4), 2, col);
  }
  for (let i = 0; i < 28; i++) {
    const sx = (i * 53 + Math.floor(time * 36)) % viewW;
    rect(ctx, sx, 8 + (i * 17) % 46, 1, 1, "#f0e0c8");
  }
  for (let i = 0; i < 18; i++) {
    const cx = (i * 73 + Math.floor(time * 28)) % (viewW + 24) - 12;
    const cy = 36 + (i * 19) % 90;
    rect(ctx, cx, cy, 16, 3, "#8a4838");
    rect(ctx, cx + 4, cy - 2, 10, 2, "#c87850");
    rect(ctx, cx + 6, cy + 3, 8, 2, "#6a3830");
  }
}

function drawImpactTerrain(ctx, viewW, viewH, time) {
  const ground = Math.round(viewH * 0.68);
  // distant ridge
  for (let i = -1; i < 20; i++) {
    const rx = i * 48;
    const rh = 16 + ((i * 9) % 18);
    rect(ctx, rx, ground - 28 - rh, 40, rh + 8, "#1c1618");
    rect(ctx, rx + 8, ground - 28 - rh + 3, 10, 2, "#2c2428");
  }
  for (let x = -8; x < viewW + 8; x += 4) {
    const h = 10 + ((x * 7) % 16);
    rect(ctx, x, ground - h, 4, h + 2, "#2e241c");
    rect(ctx, x, ground - h, 4, 2, "#6a5440");
    if ((x & 7) === 0) rect(ctx, x + 1, ground - h + 4, 2, 1, "#3a2c24");
  }
  rect(ctx, -8, ground, viewW + 16, viewH - ground + 10, "#2e241c");
  for (let y = ground + 3; y < viewH; y += 5) {
    const wave = Math.round(Math.sin(y * 0.2) * 2);
    rect(ctx, -8, y + wave, viewW + 16, 2, (y & 8) ? "#3a2c24" : "#241c16");
    for (let x = (y * 3) % 17; x < viewW; x += 19) {
      rect(ctx, x, y + 1, 2, 1, "#6a5440");
      if ((x + y) % 3 === 0) rect(ctx, x + 6, y + 2, 1, 1, "#1a1410");
    }
  }
  // alien scrub
  for (let i = 0; i < 8; i++) {
    const fx = 20 + i * 90;
    rect(ctx, fx, ground - 16, 2, 16, "#2a3024");
    rect(ctx, fx - 3, ground - 18, 8, 3, "#5a6840");
  }
  return ground;
}

export function drawCrashScene(ctx, t, time, viewW, viewH) {
  const impacting = t > 5.8 && t < 7.4;
  const shakeAmt = t > 2.0 && t < 7.3 ? (impacting ? 7 : t > 3.6 ? 4 : 2) : 0;
  const shakeX = shakeAmt ? Math.round(Math.sin(time * 46) * shakeAmt) : 0;
  const shakeY = shakeAmt ? Math.round(Math.cos(time * 39) * Math.max(1, shakeAmt - 2)) : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  ctx.imageSmoothingEnabled = false;

  const planetR = t < 3.6 ? 28 : t < 5.6 ? 28 + Math.round((t - 3.6) * 18) : 70;
  if (t < 3.6) drawSpaceBackdrop(ctx, time, viewW, viewH, planetR);
  else if (t < 5.7) {
    drawReentryBackdrop(ctx, time, viewW, viewH);
    drawPlanetDisk(ctx, Math.round(viewW * 0.7), Math.round(viewH * 0.78), planetR);
  } else {
    rect(ctx, -10, -10, viewW + 20, viewH + 20, "#241820");
    for (let i = 0; i < 40; i++) {
      const x = (i * 71 + 9) % viewW;
      const y = (i * 37) % Math.floor(viewH * 0.5);
      rect(ctx, x, y, 2, 1, i % 2 ? "#3a2830" : "#4a3030");
    }
    for (let i = 0; i < 24; i++) rect(ctx, (i * 89) % viewW, 10 + (i * 23) % 70, 1, 1, "#e8d8c0");
    drawImpactTerrain(ctx, viewW, viewH, time);
  }

  const breakAmt = t < 2.1 ? 0 : Math.min(1, (t - 2.1) / 1.5);
  const burn = t > 3.5;
  let shipX = Math.round(viewW * 0.14);
  let shipY = Math.round(viewH * 0.32);
  if (t > 3.5 && t < 5.7) {
    shipY += Math.round((t - 3.5) * 16);
    shipX += Math.round((t - 3.5) * 12);
  }
  const ground = Math.round(viewH * 0.68);
  if (t >= 5.7) {
    shipX = Math.round(viewW * 0.22);
    shipY = Math.min(ground - 44, Math.round(viewH * 0.28 + (t - 5.7) * 170));
  }

  if (t > 3.4) {
    for (let i = 0; i < 20; i++) {
      const tx = shipX - 10 - i * 8;
      const ty = shipY + 16 + ((i * 3 + Math.floor(time * 22)) % 8);
      rect(ctx, tx, ty, 6, 2, i % 2 ? "#6a6058" : "#3a3430");
      if (i % 3 === 0) rect(ctx, tx + 2, ty - 2, 2, 2, "#ffb060");
      if (i % 4 === 0) rect(ctx, tx + 1, ty + 2, 1, 1, "#ffe0a0");
    }
    rect(ctx, shipX - 8, shipY + 10, 12, 26, "#ff8a40");
    rect(ctx, shipX - 4, shipY + 14, 6, 16, "#ffe0a0");
    rect(ctx, shipX - 2, shipY + 18, 3, 8, "#fff6d8");
  }

  drawCrashShip(ctx, shipX, shipY, time, breakAmt, burn);

  if (t < 2.5 && Math.floor(time * 5) % 2 === 0) {
    rect(ctx, shipX + 36, shipY + 2, 6, 3, "#ff4a3a");
    rect(ctx, shipX + 140, shipY, 6, 3, "#ff4a3a");
  }
  if (t > 1.1 && t < 5.4) {
    rect(ctx, shipX + 78, shipY + 30, 4, 6 + (Math.floor(time * 12) % 4), "#ff6a30");
    rect(ctx, shipX + 80, shipY + 28, 2, 3, "#ffe0a0");
  }

  if (t > 6.15) {
    for (let i = 0; i < 26; i++) {
      const dx = shipX - 30 + i * 12;
      const dy = ground - 6 - ((i * 5 + Math.floor((t - 6.15) * 28)) % 22);
      rect(ctx, dx, dy, 3, 2, i % 2 ? "#6a5844" : "#3a3028");
      if (i % 3 === 0) rect(ctx, dx + 1, dy - 2, 2, 2, "#8a7860");
    }
    for (let i = 0; i < 12; i++) {
      rect(ctx, shipX + 10 + i * 16, ground - 14 - (i % 3) * 5, 10, 3, "#5a5048");
      rect(ctx, shipX + 12 + i * 16, ground - 16 - (i % 3) * 5, 4, 2, "#8a96a2");
    }
    const dust = Math.min(18, Math.round((t - 6.15) * 16));
    for (let i = 0; i < 14; i++) {
      rect(ctx, shipX - 10 + i * 14, ground - 8 - dust + (i % 3), 8, 3, "#6a6054");
    }
  }

  ctx.restore();

  if (t > 7.4) {
    const fade = Math.min(1, (t - 7.4) / 0.9);
    ctx.fillStyle = `rgba(2, 2, 4, ${fade})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

export function drawGrowths(ctx, map, camX, camY, viewW, viewH, time) {
  if (!map || map.outdoor || !map.growths) return;
  ctx.imageSmoothingEnabled = false;
  for (const g of map.growths) {
    const x = Math.round(g.x - camX);
    const y = Math.round(g.y - camY);
    if (x < -24 || y < -24 || x > viewW + 24 || y > viewH + 24) continue;
    const beat = (Math.floor(time * 2.4 + g.seed * 0.15) & 1) === 1;
    const flesh = beat ? "#8a4548" : "#6a3438";
    const mid = beat ? "#5a282c" : "#4a2226";
    const deep = "#241014";
    const wet = beat ? "#e0b0a0" : "#b07068";
    const dir = g.side === "left" ? 1 : -1;
    if (g.side === "ceil") {
      rect(ctx, x - 9, y - 3, 19, 11, deep);
      rect(ctx, x - 7, y - 2, 15, 8, flesh);
      rect(ctx, x - 4, y, 8, 4, mid);
      rect(ctx, x - 2, y - 1, 4, 1, wet);
      rect(ctx, x + 5, y + 2, 4, 4, mid);
      rect(ctx, x - 8, y + 3, 4, 4, deep);
      rect(ctx, x + 1, y + 7, 3, 6 + (g.seed % 3), mid);
      rect(ctx, x + 2, y + 12 + (g.seed % 3), 2, 1, wet);
      rect(ctx, x - 5, y + 6, 2, 5, deep);
      rect(ctx, x + 8, y + 1, 5, 2, mid);
      rect(ctx, x - 3, y + 2, 1, 1, "#14080a");
      rect(ctx, x + 3, y + 3, 1, 1, "#14080a");
    } else {
      const ox = dir > 0 ? 0 : -16;
      rect(ctx, x + ox, y - 7, 17, 15, deep);
      rect(ctx, x + ox + 2, y - 5, 13, 11, flesh);
      rect(ctx, x + ox + 4, y - 3, 7, 5, mid);
      rect(ctx, x + ox + 5, y - 4, 4, 1, wet);
      rect(ctx, x + ox + 11, y + 1, 4, 5, mid);
      rect(ctx, x + ox + 1, y + 4, 4, 4, deep);
      rect(ctx, x + ox + 6, y + 7, 3, 5 + (g.seed % 3), mid);
      rect(ctx, x + ox + 7, y + 11 + (g.seed % 3), 2, 1, wet);
      rect(ctx, x + ox + (dir > 0 ? 15 : -4), y - 2, 5, 2, mid);
      rect(ctx, x + ox + (dir > 0 ? 19 : -6), y - 1, 3, 1, flesh);
      rect(ctx, x + ox + 4, y + 1, 1, 1, "#14080a");
      rect(ctx, x + ox + 9, y + 2, 1, 1, "#14080a");
      if (g.corner) {
        rect(ctx, x + ox + 3, y - 11, 10, 5, deep);
        rect(ctx, x + ox + 4, y - 10, 7, 3, flesh);
        rect(ctx, x + ox + 6, y - 10, 3, 1, wet);
      }
    }
  }
}

export function drawGrowthGlows(ctx, map, camX, camY, zoom, time) {
  if (!map || map.outdoor || !map.growths) return;
  ctx.imageSmoothingEnabled = false;
  const z = Math.max(1, zoom || 1);
  for (const g of map.growths) {
    const pulse = 0.34 + 0.28 * (0.5 + 0.5 * Math.sin(time * 2.5 + g.seed * 0.2));
    const x = Math.round((g.x - camX) * z);
    const y = Math.round((g.y - camY) * z);
    const wet = `rgba(156, 112, 92, ${pulse.toFixed(3)})`;
    const vein = `rgba(86, 64, 52, ${(pulse * 0.65).toFixed(3)})`;
    const dot = (dx, dy, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx * z, y + dy * z, z, z);
    };
    // Unlit clumps stay nearly invisible: a few wet pixels and veins, never a filled square.
    if (g.side === "ceil") {
      dot(-1, -1, wet);
      dot(2, 2, vein);
      dot(1, 9 + (g.seed % 3), wet);
    } else {
      const dir = g.side === "left" ? 1 : -1;
      const ox = dir > 0 ? 5 : -6;
      dot(ox, -3, wet);
      dot(ox + dir * 3, 1, vein);
      dot(ox + dir, 9 + (g.seed % 3), wet);
    }
  }
}
