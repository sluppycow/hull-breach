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

export function drawColumn(ctx, map, tx, ty, camX, camY, time) {
  const tile = tileAt(map, tx, ty);
  const x = Math.round(tx * TILE - camX);
  const y = Math.round(ty * TILE - camY);
  const n = hash(tx, ty);

  if (tile === T.WALL) {
    rect(ctx, x, y, TILE, TILE, PAL.hullShadow);
    rect(ctx, x + 1, y + 1, 14, 14, "#2A333C");
    rect(ctx, x + 1, y + 1, 14, 1, PAL.steelEdge);
    rect(ctx, x + 2, y + 2, 12, 1, PAL.steelMid);
    rect(ctx, x + 1, y + 14, 14, 1, "#0C1014");
    rect(ctx, x + 2, y + 3, 1, 1, PAL.steelEdge);
    rect(ctx, x + 13, y + 12, 1, 1, "#2A3036");
    if (n % 5 === 0) rect(ctx, x + 4, y + 8, 6, 1, PAL.rustDark);
    if (n % 7 === 0) rect(ctx, x + 8, y + 5, 3, 2, PAL.rustMid);
    if (tx % 4 === 0) rect(ctx, x, y, 1, TILE, "#0A0D10");
    return;
  }
  if (tile === T.PIPE) {
    rect(ctx, x, y, TILE, TILE, "#0C1014");
    rect(ctx, x, y + 2, TILE, 5, PAL.rustDark);
    rect(ctx, x, y + 3, TILE, 2, PAL.rustMid);
    rect(ctx, x, y + 3, TILE, 1, "#8A5A38");
    rect(ctx, x, y + 9, TILE, 4, "#1C2830");
    rect(ctx, x, y + 10, TILE, 1, "#3B444E");
    rect(ctx, x + ((tx * 5) % 12), y + 9, 2, 4, "#5A6673");
    if (tx % 6 === 0) rect(ctx, x + 6, y + 13, 1, 3, "#2A221C");
    return;
  }
  if (tile === T.FLOOR) {
    rect(ctx, x, y, TILE, TILE, "#1A2026");
    rect(ctx, x, y, TILE, 2, PAL.steelEdge);
    rect(ctx, x, y + 2, TILE, 1, PAL.steelMid);
    rect(ctx, x, y + 3, TILE, 1, PAL.amber);
    for (let i = 1; i < 15; i += 3) {
      rect(ctx, x + i, y + 6, 1, 7, "#0C1014");
      rect(ctx, x + i + 1, y + 6, 1, 7, "#2A333C");
    }
    rect(ctx, x, y + 14, TILE, 2, "#0A0C0E");
    if (n % 4 === 0) rect(ctx, x + 3, y + 8, 2, 1, PAL.rustDark);
    return;
  }
  if (tile === T.WINDOW) {
    rect(ctx, x, y, TILE, TILE, "#070B12");
    rect(ctx, x + 1, y + 1, 14, 14, "#05080E");
    const star = (tx * 17 + ty * 9) % 11;
    rect(ctx, x + 3 + (star % 8), y + 3 + (star % 6), 1, 1, "#D8D2C6");
    rect(ctx, x + 9, y + 8, 1, 1, "#8A9098");
    rect(ctx, x, y, TILE, 1, PAL.steelEdge);
    rect(ctx, x, y + 15, TILE, 1, "#2A3036");
    rect(ctx, x, y, 1, TILE, "#3B444E");
    return;
  }
  if (tile === T.VENT) {
    rect(ctx, x, y, TILE, TILE, PAL.hullBase);
    rect(ctx, x + 1, y + 1, 14, 14, "#141A20");
    for (let i = 3; i < 14; i += 3) rect(ctx, x + 2, y + i, 12, 1, "#080A0D");
    rect(ctx, x + 1, y + 1, 14, 1, PAL.steelMid);
    return;
  }
  if (tile === T.LADDER) {
    rect(ctx, x, y, TILE, TILE, "#141A20");
    rect(ctx, x + 1, y + 1, 14, 14, "#1C2228");
    drawLadder(ctx, x, y, TILE);
    return;
  }
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
    const shade = 22 + (n % 6);
    rect(ctx, x, y, TILE, TILE, `rgb(${shade + 8},${shade + 12},${shade + 16})`);
    rect(ctx, x + 1, y + 1, 14, 1, "#2A333C");
    // panel seams
    if (tx % 2 === 0) rect(ctx, x, y, 1, TILE, "#101419");
    rect(ctx, x + 2, y + 8, 12, 1, "#1A2228");
    rect(ctx, x + 3, y + 3, 1, 1, "#3B444E");
    rect(ctx, x + 12, y + 12, 1, 1, "#2A333C");
    if (n % 6 === 0) rect(ctx, x + 5, y + 10, 4, 1, PAL.rustDark);
    if (n % 11 === 0) {
      rect(ctx, x + 6, y + 4, 1, 5, PAL.blood);
      rect(ctx, x + 7, y + 8, 1, 3, PAL.bloodDeep);
    }
    // ceiling conduit when wall is above
    if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
      rect(ctx, x, y, TILE, 4, "#1A1410");
      rect(ctx, x, y + 1, TILE, 2, PAL.rustDark);
      rect(ctx, x, y + 1, TILE, 1, PAL.rustMid);
      rect(ctx, x + ((tx * 3) % 10), y + 1, 2, 2, "#5A6673");
    }
    // hanging cable
    if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && tx % 5 === 0) {
      const sway = Math.round(Math.sin(time * 1.3 + tx) * 1);
      rect(ctx, x + 7 + sway, y + 3, 1, 9, "#2A221C");
      rect(ctx, x + 7 + sway, y + 11, 1, 2, PAL.rustMid);
    }
    // amber floor strip just above a floor
    if (ty < map.h - 1 && tileAt(map, tx, ty + 1) === T.FLOOR && tx % 3 !== 1) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * Math.PI * 2 * 0.35 + tx * 0.2));
      rect(ctx, x + 2, y + 14, 12, 1, pulse > 0.7 ? PAL.amberGlow : PAL.amber);
    }
    if (tile === T.EXIT) {
      rect(ctx, x + 2, y + 4, 12, 10, "#1A1410");
      rect(ctx, x + 3, y + 5, 10, 8, "#3A2820");
      rect(ctx, x + 4, y + 6, 8, 2, PAL.amber);
    }
  }
}

export function drawTitleScene(ctx, time, w, h) {
  ctx.fillStyle = PAL.voidBlack;
  ctx.fillRect(0, 0, w, h);
  // corridor plates
  for (let y = 0; y < h; y += 16) {
    for (let x = 0; x < w; x += 16) {
      const n = hash(x / 16, y / 16);
      rect(ctx, x, y, 16, 16, n % 2 ? "#141A20" : "#101419");
      rect(ctx, x, y, 16, 1, "#1C242C");
      rect(ctx, x + 2, y + 3, 1, 1, "#2A333C");
    }
  }
  // floor
  rect(ctx, 0, h - 36, w, 36, "#12161A");
  rect(ctx, 0, h - 36, w, 2, PAL.steelMid);
  for (let x = 0; x < w; x += 8) rect(ctx, x, h - 30, 1, 18, "#0C1014");
  // ceiling pipes
  rect(ctx, 0, 18, w, 6, PAL.rustDark);
  rect(ctx, 0, 19, w, 2, PAL.rustMid);
  rect(ctx, 0, 28, w, 3, "#1C2830");

  // airlock bulkhead on the right
  const dx = Math.floor(w * 0.58);
  const strobe = Math.sin(time * Math.PI * 2 * 0.35) > 0;
  const red = strobe ? "#6A1814" : "#2A1010";
  rect(ctx, dx, 36, 118, h - 72, "#0C1014");
  rect(ctx, dx + 4, 40, 110, h - 80, "#1C2228");
  rect(ctx, dx + 8, 46, 102, h - 92, strobe ? "#3A1816" : "#241416");
  // door ribs
  for (let i = 0; i < 5; i++) {
    rect(ctx, dx + 16 + i * 18, 52, 3, h - 108, "#2A3036");
    rect(ctx, dx + 17 + i * 18, 52, 1, h - 108, strobe ? "#8A4038" : "#3B444E");
  }
  // caution band
  for (let x = dx + 10; x < dx + 108; x += 8) {
    rect(ctx, x, h - 78, 4, 8, "#1A1408");
    rect(ctx, x, h - 78, 4, 4, PAL.amber);
  }
  // strobe lamp
  rect(ctx, dx + 48, 28, 18, 8, "#1A1010");
  rect(ctx, dx + 52, 30, 10, 4, strobe ? PAL.crimson : "#4A1814");
  if (strobe) {
    ctx.fillStyle = "rgba(201, 50, 46, 0.16)";
    ctx.fillRect(dx - 20, 36, 160, h - 70);
  }
  // blood drips
  rect(ctx, dx + 20, 48, 1, 28, PAL.blood);
  rect(ctx, dx + 21, 70, 1, 16, PAL.bloodDeep);
  rect(ctx, dx + 86, 44, 1, 36, PAL.bloodDeep);
  rect(ctx, dx + 40, h - 40, 30, 2, PAL.blood);

  // hanging cables
  for (let i = 0; i < 4; i++) {
    const cx = 40 + i * 36;
    const sway = Math.round(Math.sin(time * 1.1 + i) * 2);
    rect(ctx, cx + sway, 24, 1, 22 + i * 3, "#2A221C");
  }

  // dust
  for (let i = 0; i < 18; i++) {
    const px = (i * 47 + Math.floor(time * 8)) % w;
    const py = 40 + ((i * 19 + Math.floor(time * 6)) % (h - 80));
    rect(ctx, px, py, 1, 1, "rgba(216, 206, 186, 0.35)");
  }

  // vignette
  ctx.fillStyle = "rgba(8, 10, 13, 0.35)";
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - 10, w, 10);
}
