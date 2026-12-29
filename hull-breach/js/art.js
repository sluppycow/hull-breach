import { TILE, T, tileAt, isStairTile } from "./maps.js";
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
      const baseKey = [map.id, tile, n, tx % 8, ty % 5, aboveWall ? 1 : 0, belowFloor ? 1 : 0, tx % 4, tx % 6, tx % 3, tx % 7].join(":");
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
  const baseKey = [map.id, tile, n, tx % 8, ty % 5, aboveWall ? 1 : 0, belowFloor ? 1 : 0, tx % 4, tx % 6, tx % 3, tx % 7].join(":");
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

function drawPlanetBackdrop(ctx, map, camX, camY, viewW, viewH, time) {
  ctx.fillStyle = "#07060c";
  ctx.fillRect(Math.round(-camX) - 8, Math.round(-camY) - 8, Math.round(viewW + map.pxW), Math.round(viewH + map.pxH));
  ctx.fillStyle = "#12101a";
  ctx.fillRect(Math.round(-camX) - 8, Math.round(viewH * 0.42 - camY * 0.2), Math.round(viewW + 40), Math.round(viewH));
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 89 + 17) % Math.max(40, map.pxW)) - camX * 0.15;
    const sy = ((i * 47 + 9) % Math.max(24, map.pxH * 0.45)) - camY * 0.08;
    const tw = (Math.sin(time * 1.4 + i) + 1) * 0.5;
    ctx.fillStyle = tw > 0.7 ? "#d8d0c0" : "#6a6870";
    ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
  }
  const ridge = -camX * 0.35;
  for (let i = -2; i < 24; i++) {
    const rx = Math.round(i * 38 + ridge);
    const rh = 28 + ((i * 13) % 22);
    const ry = Math.round(viewH * 0.58 - camY * 0.25);
    ctx.fillStyle = "#161218";
    ctx.fillRect(rx, ry - rh, 26, rh + 40);
    ctx.fillStyle = "#221c22";
    ctx.fillRect(rx + 4, ry - rh + 4, 8, 6);
    ctx.fillStyle = "#0c0a10";
    ctx.fillRect(rx + 16, ry - 8, 10, 18);
  }
  ctx.fillStyle = "rgba(48, 40, 36, 0.28)";
  const fog = Math.round(viewH * 0.62 - camY * 0.1 + Math.sin(time * 0.4) * 3);
  ctx.fillRect(Math.round(-camX), fog, Math.round(viewW + 20), 16);
}

function pxHash(tx, ty, px, py) {
  return (tx * 73 + ty * 149 + px * 17 + py * 31) & 255;
}

function rivet(ctx, x, y, lit) {
  rect(ctx, x, y, 2, 2, lit ? "#3a444e" : "#1a2228");
  rect(ctx, x, y, 1, 1, lit ? "#6a7680" : "#2a333c");
}

function paintWallPlate(ctx, tx, ty, x, y, n, deep) {
  const base = deep ? "#0c1014" : "#12181e";
  const mid = deep ? "#141a20" : "#1a2228";
  const seam = "#07090c";
  rect(ctx, x, y, TILE, TILE, base);
  rect(ctx, x + 1, y + 1, TILE - 2, TILE - 2, mid);
  if ((n & 3) !== 1) rect(ctx, x, y, TILE, 1, seam);
  if ((n & 5) !== 2) rect(ctx, x, y, 1, TILE, seam);
  if (n % 4 === 0) rect(ctx, x + 2, y + 14, TILE - 4, 1, "#0c1014");
  rect(ctx, x + 1, y + 1, TILE - 2, 1, deep ? "#1c242c" : "#2c3640");
  rect(ctx, x + 1, y + 1, 1, TILE - 2, "#243038");
  rect(ctx, x + 1, y + TILE - 2, TILE - 2, 1, "#080b0e");
  rect(ctx, x + TILE - 2, y + 2, 1, TILE - 3, "#0a0d11");
  for (let py = 3; py < TILE - 3; py++) {
    for (let px = 3; px < TILE - 3; px++) {
      const g = pxHash(tx, ty, px, py);
      if ((g & 15) === 0) rect(ctx, x + px, y + py, 1, 1, "#0a0e12");
      else if ((g & 15) === 7) rect(ctx, x + px, y + py, 1, 1, deep ? "#182028" : "#222a32");
      else if (g > 248) rect(ctx, x + px, y + py, 1, 1, "#2a333c");
    }
  }
  rivet(ctx, x + 3, y + 3, (n & 1) === 0);
  rivet(ctx, x + TILE - 5, y + 3, false);
  rivet(ctx, x + 3, y + TILE - 5, false);
  rivet(ctx, x + TILE - 5, y + TILE - 5, (n & 2) === 0);
  if ((n & 3) === 0) {
    rect(ctx, x + 8, y + 6, 1, 10, "#2a333c");
    rect(ctx, x + 9, y + 7, 6, 1, "#1c242c");
  }
  if (n % 5 === 0) {
    rect(ctx, x + 10, y + 8, 1, 14, "#3a241c");
    rect(ctx, x + 11, y + 12, 1, 9, "#5a3428");
    rect(ctx, x + 12, y + 18, 1, 6, "#2a1814");
  }
  if (n % 6 === 1) {
    rect(ctx, x + 14, y + 16, 8, 3, "#1a100c");
    rect(ctx, x + 15, y + 17, 5, 1, "#4a3024");
  }
  if (n % 7 === 2) {
    rect(ctx, x + 6, y + 18, 7, 4, "#0a0807");
    rect(ctx, x + 7, y + 19, 4, 1, "#241814");
    rect(ctx, x + 8, y + 20, 2, 1, "#3a241c");
  }
  if (n % 8 === 3) {
    rect(ctx, x + 16, y + 7, 10, 8, "#080b0e");
    rect(ctx, x + 17, y + 8, 8, 1, "#2a333c");
    for (let i = 0; i < 3; i++) rect(ctx, x + 18, y + 10 + i * 2, 6, 1, "#050608");
  }
  if (n % 9 === 4) {
    rect(ctx, x + 5, y + 10, 2, 12, "#1c242c");
    rect(ctx, x + 6, y + 10, 1, 12, "#3a444e");
    rect(ctx, x + 5, y + 15, 4, 2, "#4a3024");
    rect(ctx, x + 8, y + 12, 8, 1, "#2a1c16");
    rect(ctx, x + 14, y + 11, 1, 4, "#3a241c");
  }
  if (n % 11 === 5) {
    rect(ctx, x + 7, y + 20, 12, 2, "#3a2a14");
    rect(ctx, x + 8, y + 20, 2, 2, "#1a140c");
    rect(ctx, x + 12, y + 20, 2, 2, "#1a140c");
    rect(ctx, x + 16, y + 20, 2, 2, "#1a140c");
  }
  if (n % 13 === 6) {
    rect(ctx, x + 18, y + 12, 1, 8, "#4a1014");
    rect(ctx, x + 19, y + 16, 1, 6, "#2a0c10");
    rect(ctx, x + 17, y + 20, 3, 1, "#1a080a");
  }
  if (n % 5 === 3) {
    rect(ctx, x + 4, y + 4, TILE - 8, 1, "#2a333c");
    rect(ctx, x + 6, y + 5, 1, 8, "#1c242c");
    rect(ctx, x + 7, y + 12, 10, 1, "#3a241c");
  }
  if (n % 7 === 4) {
    rect(ctx, x + 3, y + 8, 6, 10, "#0a0c0e");
    rect(ctx, x + 4, y + 9, 4, 1, "#3a444e");
    rect(ctx, x + 4, y + 12, 4, 1, "#243038");
  }
  if (n % 4 === 2) {
    rect(ctx, x + 20, y + 22, 1, 1, "#3a444e");
    rect(ctx, x + 22, y + 8, 3, 1, "#2a333c");
  }
  if (tx % 6 === 0) {
    rect(ctx, x, y + 2, 3, TILE - 4, "#1c242c");
    rect(ctx, x + 1, y + 2, 1, TILE - 4, "#3a444e");
  }
}

function paintPlanetTile(ctx, map, tx, ty, x, y, tile, n) {
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
    if (tile === T.EXIT) {
      rect(ctx, x + 6, y + 10, 20, 16, "#243038");
      rect(ctx, x + 8, y + 12, 16, 4, "#3a6a58");
    }
    return;
  }
  if (tile === T.WALL) {
    const deep = ty > 0 && tileAt(map, tx, ty - 1) === T.WALL;
    rect(ctx, x, y, TILE, TILE, deep ? "#14100e" : "#1c1612");
    for (let py = 0; py < TILE; py++) {
      for (let px = 0; px < TILE; px++) {
        const g = pxHash(tx, ty, px, py);
        if ((g & 15) === 0) rect(ctx, x + px, y + py, 1, 1, "#0c0a08");
        else if ((g & 15) === 5) rect(ctx, x + px, y + py, 1, 1, "#221c18");
        else if ((g & 31) === 9) rect(ctx, x + px, y + py, 2, 1, "#2a221c");
      }
    }
    if ((ty + n) % 3 === 0) rect(ctx, x, y + 10 + (n % 6), TILE, 1, "#1a1410");
    if (!deep) {
      rect(ctx, x, y, TILE, 2, "#3a3028");
      rect(ctx, x + (n % 12), y + 3, 8, 2, "#2a221c");
    }
    if (n % 5 === 0) {
      rect(ctx, x + 6, y + 14, 3, 8, "#0e0c0a");
      rect(ctx, x + 18, y + 8, 2, 10, "#2c241e");
    }
    return;
  }
  if (tile === T.FLOOR) {
    rect(ctx, x, y, TILE, TILE, "#1c1612");
    rect(ctx, x, y, TILE, 2, "#6a5a48");
    rect(ctx, x, y + 2, TILE, 2, "#3a3028");
    const lip = (n % 5) - 2;
    rect(ctx, x, y + 4, TILE, 1, "#2a221c");
    if (lip > 0) rect(ctx, x + 4, y + 1, 10, 1, "#8a7460");
    for (let px = 0; px < TILE; px++) {
      const g = pxHash(tx, ty, px, 6);
      if ((g & 7) === 0) rect(ctx, x + px, y + 6 + (g % 3), 1, 1, "#2a221c");
      if ((g & 11) === 3) rect(ctx, x + px, y + 12, 2, 1, "#3a2a22");
    }
    if (n % 4 === 0) {
      rect(ctx, x + 6, y + 8, 12, 2, "#2a1418");
      rect(ctx, x + 8, y + 9, 6, 1, "#4a2024");
    }
    if (n % 6 === 1) rect(ctx, x + 18, y + 5, 6, 3, "#14100e");
    rect(ctx, x, y + TILE - 3, TILE, 3, "#0c0a08");
    return;
  }
  if (tile === T.STAIR_R || tile === T.STAIR_L) {
    rect(ctx, x, y, TILE, TILE, "#14100e");
    for (let i = 0; i < 4; i++) {
      const step = tile === T.STAIR_R ? i : 3 - i;
      const sx = x + i * 8;
      const sy = y + 24 - step * 8;
      rect(ctx, sx, sy, 8, 8, "#2a221c");
      rect(ctx, sx, sy, 8, 2, "#6a5844");
      rect(ctx, sx + 1, sy + 3, 4, 1, "#3a3028");
      rect(ctx, sx + 2, sy + 5, 3, 1, "#1a1410");
      if ((i + n) % 2 === 0) rect(ctx, sx + 5, sy + 2, 2, 1, "#4a3c30");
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
    paintWallPlate(ctx, tx, ty, x, y, n, false);
    if (ty === 0) {
      rect(ctx, x, y + 8, TILE, 5, "#10161c");
      rect(ctx, x, y + 9, TILE, 1, "#2c3640");
      rect(ctx, x, y + 12, TILE, 2, "#3a241c");
      if (tx % 3 === 0) {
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
    if (tx % 4 === 0) {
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
    paintWallPlate(ctx, tx, ty, x, y, n, true);
    rect(ctx, x + 3, y + 4, TILE - 6, TILE - 8, "#080b0e");
    rect(ctx, x + 4, y + 5, TILE - 8, 1, "#2a333c");
    for (let i = 8; i < TILE - 6; i += 3) {
      rect(ctx, x + 5, y + i, TILE - 10, 1, "#141a20");
      rect(ctx, x + 5, y + i + 1, TILE - 10, 1, "#050608");
    }
    rivet(ctx, x + 4, y + 4, true);
    rivet(ctx, x + TILE - 6, y + 4, false);
    return;
  }
  if (tile === T.LADDER) {
    paintWallPlate(ctx, tx, ty, x, y, n, true);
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
      paintWallPlate(ctx, tx, ty, x, y, n, true);
      if (n % 8 === 0) {
        rect(ctx, x + 6, y + 8, 18, 12, "#07090c");
        rect(ctx, x + 7, y + 9, 16, 1, "#243038");
        rect(ctx, x + 8, y + 12, 6, 5, "#10161c");
        rect(ctx, x + 16, y + 13, 5, 1, "#1c242c");
      }
      if (tx % 5 === 1) {
        rect(ctx, x + 2, y + 3, 3, TILE - 6, "#10161c");
        rect(ctx, x + 3, y + 3, 1, TILE - 6, "#2c3640");
        if (n % 2 === 0) rect(ctx, x + 2, y + 16, 3, 2, "#3a241c");
      }
      if (n % 9 === 2) {
        rect(ctx, x + 8, y + 6, 14, 3, "#1a100c");
        rect(ctx, x + 9, y + 7, 12, 1, "#3a241c");
      }
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
        rect(ctx, x, y, TILE, 8, "#0a0c0e");
        rect(ctx, x, y + 2, TILE, 3, "#1c1410");
        rect(ctx, x, y + 3, TILE, 1, "#3a241c");
        rect(ctx, x + ((tx * 3) % 20), y + 2, 4, 4, "#2a333c");
        if (tx % 3 === 0) {
          rect(ctx, x + 10, y + 6, 12, 4, "#10161c");
          rect(ctx, x + 11, y + 7, 10, 1, "#050608");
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
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && tx % 4 === 0) {
        const sway = Math.round(Math.sin(time * 1.3 + tx) * 1);
        rect(ctx, x + 14 + sway, y + 8, 2, 16, "#2a221c");
        rect(ctx, x + 15 + sway, y + 8, 1, 16, "#1a1410");
        rect(ctx, x + 14 + sway, y + 22, 2, 3, PAL.rustMid);
      }
      if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && tx % 7 === 2) {
        const drip = 6 + ((Math.floor(time * 8) + tx) % 10);
        rect(ctx, x + 20, y + 8, 1, drip, "#3a4a52");
        rect(ctx, x + 20, y + 8 + drip, 1, 1, "#5a6a72");
      }
      if (ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR && tx % 6 === 0) {
        const pulse = Math.sin(time * Math.PI * 2 * 0.35 + tx * 0.2) > 0.2;
        rect(ctx, x + 4, y + TILE - 3, 8, 2, pulse ? PAL.amberGlow : PAL.amber);
      }
      if (n % 9 === 1) {
        const led = Math.sin(time * 5 + tx) > 0.2;
        rect(ctx, x + 24, y + 10, 2, 2, led ? "#3a8a92" : "#163038");
      }
      if (tx % 5 === 2 && ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
        const puff = 3 + ((Math.floor(time * 9) + tx) % 7);
        rect(ctx, x + 10, y + 6 - puff, 1, puff, "#6a7078");
        rect(ctx, x + 11, y + 5 - puff, 1, 2, "#4a5058");
      }
    }
  }
}

export function drawBlood(ctx, d, camX, camY) {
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
    return;
  }
  if (kind === "hand") {
    rect(ctx, x, y, 5, 6, "#4a1014");
    rect(ctx, x + 1, y + 1, 3, 4, "#6a1c20");
    rect(ctx, x, y - 2, 1, 3, "#3a0c10");
    rect(ctx, x + 2, y - 3, 1, 3, "#3a0c10");
    rect(ctx, x + 4, y - 2, 1, 3, "#3a0c10");
    rect(ctx, x + 5, y + 2, 2, 1, "#2a080c");
    return;
  }
  if (kind === "smear" || kind === "drag") {
    const w = Math.max(10, Math.round(d.w || 22));
    for (let i = 0; i < w; i++) {
      const yy = y + ((i + seed) % 3) - 1;
      rect(ctx, x + i, yy, 1, 2, i % 4 === 0 ? "#2a080c" : "#4a1014");
      if (i % 5 === 0) rect(ctx, x + i, yy - 1, 1, 1, "#5a1418");
    }
    return;
  }
  if (kind === "splatter") {
    const bits = [[0, 0], [2, -1], [4, 1], [-2, 1], [1, 2], [5, -2], [-3, -1], [3, 3], [6, 0], [-1, 3]];
    for (let i = 0; i < bits.length; i++) {
      const bx = x + bits[i][0] + ((seed + i) & 1);
      const by = y + bits[i][1];
      rect(ctx, bx, by, i % 3 === 0 ? 2 : 1, 1, i % 2 ? "#5a1418" : "#3a0c10");
    }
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
