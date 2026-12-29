export const TILE = 32;

export const T = {
  VOID: 0,
  AIR: 1,
  FLOOR: 2,
  WALL: 3,
  DOOR: 4,
  LOCKED: 5,
  EXIT: 6,
  LADDER: 7,
  PIPE: 8,
  WINDOW: 9,
  VENT: 10,
  STAIR_R: 11,
  STAIR_L: 12,
};

const SOLID = new Set([T.WALL, T.FLOOR, T.DOOR, T.LOCKED, T.PIPE]);

export function isStairTile(tile) {
  return tile === T.STAIR_R || tile === T.STAIR_L;
}

export function stairSurfaceY(tile, tx, ty, x) {
  const local = Math.max(0, Math.min(TILE, x - tx * TILE));
  if (tile === T.STAIR_R) return (ty + 1) * TILE - local;
  return ty * TILE + local;
}

export function tileAt(map, tx, ty) {
  if (ty < 0 || tx < 0 || ty >= map.h || tx >= map.w) return T.WALL;
  return map.tiles[ty][tx];
}

export function doorAt(map, tx, ty) {
  return map.doors.find((d) => d.tx === tx && d.ty === ty) || null;
}

export function tileSolid(map, tx, ty) {
  const tile = tileAt(map, tx, ty);
  if (tile === T.DOOR || tile === T.LOCKED) {
    const door = doorAt(map, tx, ty);
    return !door || !door.open;
  }
  if (tile === T.EXIT) return false;
  return SOLID.has(tile);
}

export function tileBlocksLight(map, tx, ty) {
  const tile = tileAt(map, tx, ty);
  if (tile === T.DOOR || tile === T.LOCKED) {
    const door = doorAt(map, tx, ty);
    return !door || !door.open;
  }
  return tile === T.WALL || tile === T.FLOOR || tile === T.PIPE || tile === T.VOID;
}

export function isLadder(map, tx, ty) {
  return tileAt(map, tx, ty) === T.LADDER;
}

function parseDeck(def) {
  const rows = def.rows;
  const h = rows.length;
  const w = rows[0].length;
  for (const row of rows) {
    if (row.length !== w) throw new Error(`${def.id} row width ${row.length} != ${w}: ${row}`);
  }
  const tiles = [];
  const doors = [];
  const props = [];
  const pickups = [];
  const monsters = [];
  const lights = [];
  const corpses = [];
  const notes = [];
  let spawn = { x: TILE * 3, y: TILE * 6 };

  const floorBelow = (x, y) => {
    for (let yy = y; yy < h; yy++) {
      const g = rows[yy][x];
      if (g === "=" || g === "#" || g === "/" || g === "\\") return yy * TILE;
    }
    return (y + 1) * TILE;
  };

  for (let y = 0; y < h; y++) {
    const line = [];
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      let tile = T.AIR;
      const cx = x * TILE + TILE / 2;
      const stand = floorBelow(x, y);
      switch (ch) {
        case "#": tile = T.WALL; break;
        case " ": tile = T.VOID; break;
        case ".": tile = T.AIR; break;
        case "=": tile = T.FLOOR; break;
        case "-": tile = T.PIPE; break;
        case "W": tile = T.WINDOW; break;
        case "V": tile = T.VENT; break;
        case "H": tile = T.LADDER; break;
        case "/": tile = T.STAIR_R; break;
        case "\\": tile = T.STAIR_L; break;
        case "D":
          tile = T.DOOR;
          doors.push({ tx: x, ty: y, open: false, locked: false, breach: 0, id: `${x}:${y}` });
          break;
        case "L":
          tile = T.LOCKED;
          doors.push({ tx: x, ty: y, open: false, locked: true, breach: 0, id: `${x}:${y}` });
          break;
        case "E": tile = T.EXIT; break;
        case "@":
          tile = T.AIR;
          spawn = { x: cx, y: stand };
          break;
        case "*":
          tile = T.AIR;
          lights.push({ x: cx, y: y * TILE + 12, phase: (x * 13 + y * 7) % 10 });
          break;
        case "J":
          tile = T.AIR;
          props.push({ kind: "climbbox", x: cx, y: stand });
          break;
        case "C":
          tile = T.AIR;
          notes.push({
            x: cx,
            y: stand - 20,
            text: (def.logs && def.logs[(x + y) % def.logs.length]) || def.note,
          });
          props.push({ kind: "console", x: cx, y: stand });
          break;
        case "Y":
          tile = T.AIR;
          props.push({ kind: "cryo", x: cx, y: stand });
          break;
        case "G":
          tile = T.AIR;
          props.push({ kind: "gurney", x: cx, y: stand });
          break;
        case "B":
          tile = T.AIR;
          props.push({ kind: "crate", x: cx, y: stand });
          pickups.push({ kind: "crate", x: cx, y: stand - 16, taken: false, loot: ((x + y) % 2) ? "ammo" : "scrap" });
          break;
        case "N":
          tile = T.AIR;
          props.push({ kind: "locker", x: cx, y: stand });
          pickups.push({ kind: "locker", x: cx, y: stand - 20, taken: false, loot: ((x * 3 + y) % 2) ? "med" : "scrap" });
          break;
        case "R":
          tile = T.AIR;
          props.push({ kind: "crane", x: cx, y: stand });
          break;
        case "Q":
          tile = T.AIR;
          props.push({ kind: "debris", x: cx, y: stand });
          break;
        case "U":
          tile = T.AIR;
          props.push({ kind: "medcrate", x: cx, y: stand });
          pickups.push({ kind: "medcrate", x: cx, y: stand - 16, taken: false, loot: ["bandage", "splint", "painkillers", "medkit"][(x + y) % 4] });
          break;
        case "O":
          tile = T.AIR;
          props.push({ kind: "ammocase", x: cx, y: stand });
          pickups.push({ kind: "ammocase", x: cx, y: stand - 14, taken: false, loot: "ammo" });
          break;
        case "I":
          tile = T.AIR;
          props.push({ kind: "supply", x: cx, y: stand });
          pickups.push({ kind: "supply", x: cx, y: stand - 18, taken: false, loot: ["bandage", "ammo", "splint", "scrap", "painkillers"][(x * 3 + y) % 5] });
          break;
        case "X":
          tile = T.AIR;
          corpses.push({ x: cx, y: stand, face: x % 2 ? 1 : -1 });
          break;
        case "K":
          tile = T.AIR;
          pickups.push({ kind: "key", x: cx, y: stand - 12, taken: false });
          break;
        case "P":
          tile = T.AIR;
          pickups.push({ kind: "cell", x: cx, y: stand - 12, taken: false });
          break;
        case "A":
          tile = T.AIR;
          pickups.push({ kind: "ammo", x: cx, y: stand - 12, taken: false });
          break;
        case "M":
          tile = T.AIR;
          pickups.push({ kind: "med", x: cx, y: stand - 12, taken: false });
          break;
        case "S":
          tile = T.AIR;
          pickups.push({ kind: "scrap", x: cx, y: stand - 12, taken: false, amount: 12 + ((x * 3 + y) % 9) });
          break;
        case "1":
          tile = T.AIR;
          monsters.push({ type: "crew", x: cx, y: stand });
          break;
        case "2":
          tile = T.AIR;
          monsters.push({ type: "stalker", x: cx, y: stand, ceil: false });
          break;
        case "3":
          tile = T.AIR;
          monsters.push({ type: "brute", x: cx, y: stand });
          break;
        case "4":
          tile = T.AIR;
          monsters.push({ type: "stalker", x: cx, y: y * TILE + TILE, ceil: true });
          break;
        case "5":
          tile = T.AIR;
          monsters.push({ type: "fused", x: cx, y: stand, awake: false });
          break;
        case "6":
          tile = T.AIR;
          monsters.push({ type: "hound", x: cx, y: stand });
          break;
        case "7":
          tile = T.AIR;
          monsters.push({ type: "leech", x: cx, y: y * TILE + 18, ceil: true });
          break;
        case "8":
          tile = T.AIR;
          monsters.push({ type: "splitjaw", x: cx, y: stand });
          break;
        case "F":
          tile = T.AIR;
          pickups.push({ kind: "fuel", x: cx, y: stand - 14, taken: false });
          break;
        case "9":
          tile = T.AIR;
          monsters.push({ type: "crawler", x: cx, y: stand });
          break;
        case "0":
          tile = T.AIR;
          monsters.push({ type: "spire", x: cx, y: stand });
          break;
        default:
          throw new Error(`${def.id} bad glyph ${ch} at ${x},${y}`);
      }
      line.push(tile);
    }
    tiles.push(line);
  }

  // Group door tiles in the same column into one seal.
  const seals = [];
  for (const d of doors) {
    let seal = seals.find((s) => s.tx === d.tx && s.locked === d.locked && d.ty === s.tiles[s.tiles.length - 1].ty + 1);
    if (!seal) {
      seal = { tx: d.tx, locked: d.locked, open: false, breach: 0, tiles: [] };
      seals.push(seal);
    }
    seal.tiles.push(d);
    d.seal = seal;
  }

  if (!def.outdoor) scatterDressing(def, tiles, props, w, h, doors, seals);
  else {
    props.push({ kind: "wreck", x: spawn.x + 340, y: spawn.y });
    props.push({ kind: "pod", x: 7 * TILE + 16, y: spawn.y });
    let floraI = 0;
    for (let x = 14; x < w - 4; x += 6) {
      let floor = -1;
      for (let y = 0; y < h; y++) if (tiles[y][x] === T.FLOOR) { floor = y; break; }
      if (floor < 1) continue;
      const kind = floraI % 3 === 0 ? "spire" : floraI % 3 === 1 ? "fungus" : "rock";
      floraI++;
      props.push({ kind, x: x * TILE + 16, y: floor * TILE });
    }
  }
  const built = {
    ...def,
    w,
    h,
    tiles,
    doors,
    seals,
    props,
    pickups,
    monsters,
    lights,
    corpses,
    notes,
    spawn,
    pxW: w * TILE,
    pxH: h * TILE,
    growths: [],
  };
  clearApproaches(built);
  dressWreckage(built);
  built.growths = scatterGrowths(built);
  return built;
}

function approachSpots(map) {
  const spots = [];
  const mark = (x, y, rx, ry) => spots.push({ x, y, rx, ry });
  for (const seal of map.seals || []) {
    const bot = Math.max(...seal.tiles.map((t) => t.ty));
    mark(seal.tx * TILE + 16, bot * TILE + TILE, 148, 52);
  }
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const tile = map.tiles[y][x];
      if (tile === T.EXIT) mark(x * TILE + 16, (y + 1) * TILE, 148, 52);
      if (tile === T.LADDER) {
        const top = y === 0 || map.tiles[y - 1][x] !== T.LADDER;
        const bot = y === map.h - 1 || map.tiles[y + 1][x] !== T.LADDER;
        if (top || bot) mark(x * TILE + 16, (y + 1) * TILE, 120, 56);
      }
      if (isStairTile(tile)) {
        const end = !isStairTile(tileAt(map, x - 1, y)) || !isStairTile(tileAt(map, x + 1, y))
          || !isStairTile(tileAt(map, x, y + 1)) || !isStairTile(tileAt(map, x, y - 1));
        if (end) {
          mark(x * TILE + 16, (y + 1) * TILE, 112, 56);
          mark(x * TILE + 16, y * TILE, 112, 40);
        }
      }
    }
  }
  return spots;
}

function inApproach(spots, x, y) {
  return spots.some((s) => Math.abs(x - s.x) <= s.rx && Math.abs(y - s.y) <= s.ry);
}

function clearApproaches(map) {
  const spots = approachSpots(map);
  map.props = map.props.filter((p) => p.kind === "pod" || !inApproach(spots, p.x, p.y));
  map.corpses = map.corpses.filter((c) => !inApproach(spots, c.x, c.y));
  map.monsters = map.monsters.filter((m) => !inApproach(spots, m.x, m.y));
  const objective = new Set(["key", "cell", "fuel"]);
  map.pickups = map.pickups.filter((p) => objective.has(p.kind) || !inApproach(spots, p.x, p.y));
  map.notes = (map.notes || []).filter((n) => !inApproach(spots, n.x, n.y) && map.props.some((prop) => prop.kind === "console" && Math.abs(prop.x - n.x) < 6));
}

function nearRouteTile(map, tx, ty, reach) {
  for (let y = Math.max(0, ty - reach); y <= Math.min(map.h - 1, ty + reach); y++) {
    for (let x = Math.max(0, tx - reach); x <= Math.min(map.w - 1, tx + reach); x++) {
      const tile = map.tiles[y][x];
      if (tile === T.DOOR || tile === T.LOCKED || tile === T.EXIT || tile === T.LADDER || isStairTile(tile)) return true;
    }
  }
  for (const door of map.doors || []) {
    if (Math.abs(door.tx - tx) <= reach && Math.abs(door.ty - ty) <= reach) return true;
  }
  return false;
}

function scatterGrowths(map) {
  const growths = [];
  if (map.outdoor) return growths;
  const spots = approachSpots(map);
  for (let y = 1; y < map.h - 1; y++) {
    for (let x = 1; x < map.w - 1; x++) {
      if (map.tiles[y][x] !== T.AIR && map.tiles[y][x] !== T.VENT) continue;
      if (nearRouteTile(map, x, y, 4)) continue;
      const n = (x * 41 + y * 67 + map.id * 23) & 255;
      const ceil = map.tiles[y - 1][x] === T.WALL;
      const left = map.tiles[y][x - 1] === T.WALL;
      const right = map.tiles[y][x + 1] === T.WALL;
      if (!ceil && !left && !right) continue;
      const corner = (left || right) && ceil;
      if (corner) {
        if (n % 3 !== 1) continue;
      } else if (ceil) {
        if (n % 4 !== 2) continue;
      } else if (n % 4 !== 1) continue;
      const floor = map.tiles[y + 1][x] === T.FLOOR || isStairTile(map.tiles[y + 1][x]);
      let gx;
      let gy;
      let side;
      if (ceil && !left && !right) {
        gx = x * TILE + 12 + (n % 8);
        gy = y * TILE + 4;
        side = "ceil";
      } else if (left) {
        gx = x * TILE + 3;
        gy = floor ? (y + 1) * TILE - 44 - (n % 6) : y * TILE + 14 + (n % 6);
        side = "left";
      } else {
        gx = (x + 1) * TILE - 3;
        gy = floor ? (y + 1) * TILE - 44 - (n % 6) : y * TILE + 14 + (n % 6);
        side = "right";
      }
      if (inApproach(spots, gx, gy + 18)) continue;
      if (growths.some((g) => Math.abs(g.x - gx) < 56 && Math.abs(g.y - gy) < 28)) continue;
      growths.push({
        x: gx,
        y: gy,
        seed: n,
        ceil: side === "ceil",
        side,
        corner,
        flip: side === "left",
      });
    }
  }
  return growths;
}

function scrapBlocked(map, x, y, spots) {
  if (Math.abs(x - map.spawn.x) < 56 && Math.abs(y - map.spawn.y) < 36) return true;
  if (map.outdoor && Math.abs(x - (7 * TILE + 16)) < 52 && Math.abs(y - map.spawn.y) < 40) return true;
  if (spots && !map.outdoor && inApproach(spots, x, y)) return true;
  for (const seal of map.seals || []) {
    const bot = Math.max(...seal.tiles.map((t) => t.ty));
    const sy = bot * TILE + TILE;
    if (Math.abs(x - (seal.tx * TILE + 16)) < 84 && Math.abs(y - sy) < 58) return true;
  }
  const pod = (map.props || []).find((p) => p.kind === "pod");
  if (pod && Math.abs(x - pod.x) < 78 && Math.abs(y - pod.y) < 48) return true;
  const tx = Math.max(0, Math.min(map.w - 1, Math.floor(x / TILE)));
  const ty = Math.max(0, Math.min(map.h - 1, Math.floor((y - 6) / TILE)));
  for (let yy = Math.max(0, ty - 3); yy <= Math.min(map.h - 1, ty + 3); yy++) {
    for (let xx = Math.max(0, tx - 3); xx <= Math.min(map.w - 1, tx + 3); xx++) {
      const tile = map.tiles[yy][xx];
      if (tile === T.DOOR || tile === T.LOCKED) {
        if (Math.abs(x - (xx * TILE + 16)) < 70) return true;
      }
      if (tile === T.EXIT && Math.abs(x - (xx * TILE + 16)) < 72 && Math.abs(y - (yy + 1) * TILE) < 50) return true;
      if (tile === T.LADDER && Math.abs(x - (xx * TILE + 16)) < 44 && Math.abs(y - (yy + 1) * TILE) < 56) return true;
      if (!map.outdoor && isStairTile(tile) && Math.abs(x - (xx * TILE + 16)) < 56 && Math.abs(y - (yy + 1) * TILE) < 84) return true;
      if (map.outdoor && isStairTile(tile)) {
        const end = !isStairTile(tileAt(map, xx - 1, yy)) || !isStairTile(tileAt(map, xx + 1, yy));
        if (end && Math.abs(x - (xx * TILE + 16)) < 22 && Math.abs(y - (yy + 1) * TILE) < 28) return true;
      }
    }
  }
  return false;
}

function ceilingBottom(map, tx, floorTy) {
  let ty = floorTy - 1;
  while (ty > 0 && (map.tiles[ty][tx] === T.AIR || map.tiles[ty][tx] === T.VENT || map.tiles[ty][tx] === T.LADDER)) ty--;
  return (ty + 1) * TILE;
}

function dressWreckage(map) {
  const kinds = ["scrapmetal", "pipebit", "hullbit", "cratebit", "wirecoil", "debris", "panel"];
  const spots = approachSpots(map);
  const blocked = (x, y) => scrapBlocked(map, x, y, spots);
  const occupied = (x, y, gap) => map.props.some((p) => Math.abs(p.x - x) < gap && Math.abs(p.y - y) < 10);
  for (let y = 1; y < map.h - 1; y++) {
    for (let x = 1; x < map.w - 1; x++) {
      if (map.tiles[y][x] !== T.AIR || map.tiles[y + 1][x] !== T.FLOOR) continue;
      const n = (x * 37 + y * 91 + map.id * 53) & 255;
      const stand = (y + 1) * TILE;
      const cx = x * TILE + 6 + (n % 18);
      if (blocked(cx, stand)) continue;
      const wallL = map.tiles[y][x - 1] === T.WALL || map.tiles[y][x - 1] === T.PIPE;
      const wallR = map.tiles[y][x + 1] === T.WALL || map.tiles[y][x + 1] === T.PIPE;
      const runEnd = map.tiles[y + 1][x - 1] !== T.FLOOR || map.tiles[y + 1][x + 1] !== T.FLOOR;
      // Most floor tiles get a piece. Gaps and offsets keep the piles from lining up.
      const sparse = map.outdoor ? n % 6 === 0 : n % 7 === 2;
      if (!sparse && !occupied(cx, stand, 14)) {
        map.props.push({
          kind: kinds[(n + x + y) % kinds.length],
          x: cx,
          y: stand,
          variant: (n >> 2) % 4,
          face: (n & 2) ? 1 : -1,
        });
      }
      if ((n % 3 === 0 || runEnd || wallL || wallR) && !occupied(cx + 11, stand, 12)) {
        const extraX = cx + ((n & 1) ? 12 : -11);
        if (!blocked(extraX, stand)) {
          map.props.push({
            kind: kinds[(n >> 3) % kinds.length],
            x: extraX,
            y: stand,
            variant: (n >> 4) % 4,
            face: (n & 4) ? 1 : -1,
          });
        }
      }
      if (wallL || wallR || runEnd) {
        const wx = wallL || map.tiles[y + 1][x - 1] !== T.FLOOR ? x * TILE + 8 : (x + 1) * TILE - 8;
        if (!blocked(wx, stand) && !occupied(wx, stand, 10)) {
          map.props.push({
            kind: n % 2 ? "hullbit" : "cratebit",
            x: wx,
            y: stand,
            variant: n % 4,
            face: wallL || map.tiles[y + 1][x - 1] !== T.FLOOR ? 1 : -1,
          });
        }
      }
      if (!map.outdoor && ((n * 3 + x) % 11 === 0 || (wallL || wallR) && n % 6 === 1)) {
        const hangX = x * TILE + 5 + (n % 20);
        const ceil = ceilingBottom(map, x, y + 1);
        const hangY = ceil + 18 + (n % 9);
        if (stand - ceil > 46 && !blocked(hangX, stand) && !blocked(hangX, hangY)) {
          map.props.push({
            kind: "wallscrap",
            x: hangX,
            y: hangY,
            face: (n & 1) ? 1 : -1,
            variant: (n >> 1) % 5,
          });
        }
      }
      if (n % (map.outdoor ? 2 : 4) === 1) {
        const px = x * TILE + 10 + (n % 12);
        const py = stand - 12;
        if (!blocked(px, stand) && !map.pickups.some((p) => Math.abs(p.x - px) < 16 && Math.abs(p.y - py) < 12)) {
          map.pickups.push({ kind: "scrap", x: px, y: py, taken: false, amount: 8 + (n % 12) });
        }
      }
    }
  }
  if (map.outdoor) {
    for (let y = 1; y < map.h - 1; y++) {
      for (let x = 2; x < map.w - 2; x++) {
        const tile = map.tiles[y][x];
        if (!isStairTile(tile)) continue;
        const n = (x * 53 + y * 17 + map.id * 29) & 255;
        if (n % 4 === 0) continue;
        const stand = stairSurfaceY(tile, x, y, x * TILE + 16);
        const cx = x * TILE + 8 + (n % 14);
        if (blocked(cx, stand) || occupied(cx, stand, 16)) continue;
        map.props.push({
          kind: kinds[(n + x) % kinds.length],
          x: cx,
          y: stand,
          variant: (n >> 2) % 4,
          face: (n & 2) ? 1 : -1,
        });
        if (n % 4 === 1) {
          const px = cx + ((n & 1) ? 10 : -9);
          if (!blocked(px, stand) && !map.pickups.some((p) => Math.abs(p.x - px) < 16 && Math.abs(p.y - (stand - 12)) < 12)) {
            map.pickups.push({ kind: "scrap", x: px, y: stand - 12, taken: false, amount: 9 + (n % 10) });
          }
        }
      }
    }
  }
  if (map.outdoor) {
    const wreck = map.props.find((p) => p.kind === "wreck");
    if (wreck) {
      const bits = [
        ["hullbit", -108, 1], ["pipebit", -73, 2], ["cratebit", -41, 0], ["scrapmetal", -11, 3],
        ["panel", 19, 1], ["wirecoil", 47, 2], ["hullbit", 86, 0], ["pipebit", 121, 3],
        ["cratebit", 149, 1], ["scrapmetal", 178, 2], ["debris", -136, 0], ["panel", 207, 3],
        ["wirecoil", -161, 2], ["hullbit", 6, 0], ["pipebit", 63, 1], ["cratebit", 101, 3],
        ["scrapmetal", 164, 0], ["panel", -58, 2], ["debris", 226, 1], ["hullbit", 248, 3],
        ["wirecoil", -27, 1], ["cratebit", 132, 2], ["pipebit", -89, 0], ["scrapmetal", 34, 3],
      ];
      for (const [kind, dx, variant] of bits) {
        const x = wreck.x + dx;
        const tx = Math.max(0, Math.min(map.w - 1, Math.floor(x / TILE)));
        let stand = wreck.y;
        for (let ty = 0; ty < map.h; ty++) {
          if (map.tiles[ty][tx] === T.FLOOR) { stand = ty * TILE; break; }
          if (isStairTile(map.tiles[ty][tx])) { stand = stairSurfaceY(map.tiles[ty][tx], tx, ty, x); break; }
        }
        if (blocked(x, stand)) continue;
        map.props.push({ kind, x, y: stand, variant, face: dx < 0 ? -1 : 1 });
      }
      for (const [dx, amount] of [[-58, 14], [46, 11], [124, 16], [188, 12], [-110, 10], [78, 13], [220, 15]]) {
        const x = wreck.x + dx;
        const tx = Math.max(0, Math.min(map.w - 1, Math.floor(x / TILE)));
        let stand = wreck.y;
        for (let ty = 0; ty < map.h; ty++) {
          if (map.tiles[ty][tx] === T.FLOOR) { stand = ty * TILE; break; }
          if (isStairTile(map.tiles[ty][tx])) { stand = stairSurfaceY(map.tiles[ty][tx], tx, ty, x); break; }
        }
        if (blocked(x, stand)) continue;
        map.pickups.push({ kind: "scrap", x, y: stand - 12, taken: false, amount });
      }
    }
  }
}

function scatterDressing(def, tiles, props, w, h, doors, seals) {
  const taken = (x, y) => props.some((p) => Math.abs(p.x - (x * TILE + 16)) < 18 && Math.abs(p.y - y * TILE) < 8);
  const blocked = (x, y) => {
    for (const d of doors) {
      if (Math.abs(d.tx - x) <= 4 && Math.abs(d.ty - y) <= 2) return true;
    }
    for (let yy = Math.max(0, y - 2); yy <= Math.min(h - 1, y + 2); yy++) {
      for (let xx = Math.max(0, x - 2); xx <= Math.min(w - 1, x + 2); xx++) {
        const tile = tiles[yy][xx];
        if (tile === T.EXIT || tile === T.LADDER || isStairTile(tile)) return true;
      }
    }
    return false;
  };
  for (let y = 1; y < h - 1; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (tiles[y][x] !== T.AIR || tiles[y + 1][x] !== T.FLOOR) continue;
      const n = (x * 19 + y * 47 + def.id * 13) & 255;
      const stand = (y + 1) * TILE;
      const cx = x * TILE + 16;
      if (taken(x, y + 1) || blocked(x, y)) continue;
      if (n % 11 === 0) props.push({ kind: "puddle", x: cx, y: stand });
      else if (n % 13 === 2) props.push({ kind: "debris", x: cx, y: stand });
      else if (n % 17 === 4) props.push({ kind: "panel", x: cx, y: stand });
      else if (n % 9 === 5) props.push({ kind: "cable", x: cx, y: stand });
    }
  }
}

const DECK1 = {
  id: 1,
  name: "DECK 01 · DOCKING BAY",
  blurb: "Cargo clamps, a dead security cage, and one keycard between you and the boat lock.",
  objective: "Recover the docking keycard",
  need: "key",
  exitHint: "Cycle the extraction airlock",
  note: "BAY LOG: BUNGLE CONTAINMENT FAILED. CREW NOT RESPONDING.",
  logs: [
    "BAY LOG: BUNGLE CONTAINMENT FAILED. CREW NOT RESPONDING.",
    "SECURITY: DO NOT OPEN THE EAST LOCK WITHOUT THE CARD.",
    "LAST SHIFT: THE BUNGLE MOVED IN THE VENTS.",
  ],
  rows: [
    "################################################################################",
    "#...WW...*....WW......*.........WWW.....*.......WW......*.....WW...............#",
    "#.............................................D................................#",
    "#.............................................D................................#",
    "#..C....U...O.................U.......I...Q...D.....N..R.......................#",
    "#...@...J...J..1...........5........7.........D................8...............#",
    "======================/==....=========/===================H====================#",
    "#...WW....*.......WW./.............../........D...........H.......WW...........#",
    "#.................../.............../.........D...........H....................#",
    "#................../.............../..........D...........H....................#",
    "#................./.............../...........D...........H....................#",
    "#.....U....B...../......6......O./............D...........H.........2..........#",
    "#.............../.............../...........A.D...........H....................#",
    "==========================================================H=====\\==============#",
    "#...WW....*...............................................H......\\..W..........#",
    "#.........................................................H.......\\............#",
    "#.........................................................H........\\......L....#",
    "#...............................M.........................H.........\\.....L....#",
    "#....S......Q.......K.............................X...O...H..........\\....L.C..#",
    "#.........................................................H...........\\...L..E.#",
    "==========================================================H====================#",
    "################################################################################",
  ],
};

const DECK2 = {
  id: 2,
  name: "DECK 02 · MEDBAY & QUARANTINE",
  blurb: "Gurneys in the ward, cryo glass fogged from the inside, the Bungle still sealed.",
  objective: "Recover the quarantine power cell",
  need: "cell",
  exitHint: "Reach the medbay extraction lock",
  note: "MED LOG: BUNGLE WARD C. DO NOT OPEN WITHOUT POWER.",
  logs: [
    "MED LOG: BUNGLE WARD C. DO NOT OPEN WITHOUT POWER.",
    "TRIAGE: THREE CREW NEVER REACHED THE GURNEYS.",
    "BUNGLE SEAL STILL DRAWING EMERGENCY POWER.",
  ],
  rows: [
    "##################################################################################",
    "#...WW...*....WW......*.........WW......*.......WW......*.......WW...............#",
    "#.............................................D..................................#",
    "#.............................................D..................................#",
    "#..C....G...U...........Y.....Y...........O...D.....N...Q........................#",
    "#...@...........1..............5..............D.................8................#",
    "======================/==....=========/====================H=====================#",
    "#...WW....*.......WW./..........7..../........D............H........WW...........#",
    "#.................../.............../.........D............H.....................#",
    "#................../.............../..........D............H.....................#",
    "#................./.............../...........D............H.....................#",
    "#.....G.....U..../......6......I./............D............H..........2..........#",
    "#.............../.............../...........M.D............H.....................#",
    "===========================================================H======\\==============#",
    "#...WW....*................................................H.......\\..W..........#",
    "#..........................................................H........\\............#",
    "#..........................................................H.........\\.....L.....#",
    "#.............................X............................H..........\\....L.....#",
    "#.....Q...........P.......................U.........O......H...........\\...L.C...#",
    "#..........................................................H............\\..L...E.#",
    "===========================================================H=====================#",
    "##################################################################################",
  ],
};

const DECK3 = {
  id: 3,
  name: "DECK 03 · REACTOR ENGINEERING",
  blurb: "Coolant grates, a walking bulkhead, and the override that still opens the last lock.",
  objective: "Recover the reactor override key",
  need: "key",
  exitHint: "Cycle the engineering airlock",
  note: "ENG LOG: BUNGLE MASS IN THE CORE RING. KEEP FIRING.",
  logs: [
    "ENG LOG: BUNGLE MASS IN THE CORE RING. KEEP FIRING.",
    "COOLANT: PRESSURE DROPPING. RING DOORS CYCLED OPEN.",
    "OVERRIDE KEY LAST SIGNED OUT TO THE CORE OFFICE.",
  ],
  rows: [
    "####################################################################################",
    "#...WW...*....WW......*.........WW......*.........WW......*.......WW...............#",
    "#...............................................D..................................#",
    "#...................4...........................D..................................#",
    "#..C....B...O.................I...........N.....D.....V..Q.........................#",
    "#...@...........1................5..............D...................8..............#",
    "======================/==....=========/=====================H======================#",
    "#...WW....*.......WW./..........7..../..........D...........H.........WW...........#",
    "#.................../.............../...........D...........H......................#",
    "#................../.............../............D...........H......................#",
    "#................./.............../.............D...........H......................#",
    "#.....U.....B..../......6......O./..............D...........H...........2..........#",
    "#.............../.............../...........A...D...........H......................#",
    "============================================================H======\\===============#",
    "#...WW....*.................................................H.......\\...W..........#",
    "#...........................................................H........\\.............#",
    "#...........................................................H.........\\.....L......#",
    "#...........................3...............................H..........\\....L......#",
    "#.....S.......Q.......K.............................X...O...H...........\\...L.C....#",
    "#...........................................................H............\\..L...E..#",
    "============================================================H======================#",
    "####################################################################################",
  ],
};

function planetRows() {
  const W = 96;
  const H = 20;
  const grid = Array.from({ length: H }, () => Array(W).fill("."));
  const ground = new Array(W).fill(15);
  for (let x = 0; x < W; x++) {
    let g = 15;
    if (x >= 16 && x <= 20) g = 15 - (x - 15);
    else if (x >= 21 && x <= 30) g = 10;
    else if (x >= 31 && x <= 35) g = 10 + (x - 30);
    else if (x >= 43 && x <= 46) g = 17;
    else if (x === 47) g = 16;
    else if (x >= 48 && x <= 58) g = 15;
    else if (x >= 59 && x <= 62) g = 15 - (x - 58);
    else if (x >= 63 && x <= 74) g = 11;
    else if (x >= 75 && x <= 78) g = 11 + (x - 74);
    ground[x] = g;
  }
  for (let y = 0; y < H; y++) {
    grid[y][0] = "#";
    grid[y][W - 1] = "#";
  }
  for (let x = 1; x < W - 1; x++) {
    const g = ground[x];
    const prev = ground[x - 1];
    if (x > 1 && g === prev - 1) grid[g][x] = "/";
    else if (x > 1 && g === prev + 1) grid[prev][x] = "\\";
    else grid[g][x] = "=";
    for (let y = g + 1; y < H; y++) grid[y][x] = "#";
  }
  const put = (x, ch) => {
    const g = ground[x];
    if (grid[g][x] !== "=") return;
    grid[g - 1][x] = ch;
  };
  put(4, "@");
  put(7, "E");
  put(10, "*");
  const fuels = [12, 14, 24, 28, 38, 50, 54, 66, 72, 84];
  for (const x of fuels) put(x, "F");
  put(22, "9");
  put(40, "0");
  put(52, "9");
  put(70, "0");
  put(33, "A");
  put(60, "M");
  put(80, "S");
  return grid.map((row) => row.join(""));
}

const DECK4 = {
  id: 4,
  name: "CRASH SITE · ALIEN SURFACE",
  blurb: "The ship is down. Fuel tubes are scattered across the rock. The pod will not lift without them.",
  objective: "FUEL 0/10",
  need: "fuel",
  exitHint: "Return to the escape pod",
  note: "SURFACE LOG: THE BUNGLE CAME DOWN WITH THE SHIP. KEEP THE LAMP ON.",
  outdoor: true,
  logs: [
    "SURFACE LOG: THE BUNGLE CAME DOWN WITH THE SHIP. KEEP THE LAMP ON.",
    "POD CHECKLIST: TEN FUEL TUBES. THEN BURN.",
  ],
  rows: planetRows(),
};

export const DECKS = [DECK1, DECK2, DECK3, DECK4].map(parseDeck);

export function cloneDeck(id) {
  const src = DECKS.find((d) => d.id === id) || DECKS[0];
  const doors = src.doors.map((d) => ({ ...d, open: false, breach: 0 }));
  const seals = [];
  for (const d of doors) {
    let seal = seals.find((s) => s.tx === d.tx && s.locked === d.locked && d.ty === s.tiles[s.tiles.length - 1].ty + 1);
    if (!seal) {
      seal = { tx: d.tx, locked: d.locked, open: false, breach: 0, tiles: [] };
      seals.push(seal);
    }
    seal.tiles.push(d);
    d.seal = seal;
  }
  return {
    ...src,
    tiles: src.tiles.map((row) => row.slice()),
    doors,
    seals,
    props: src.props.map((p) => ({ ...p })),
    pickups: src.pickups.map((p) => ({ ...p })),
    monsters: src.monsters.map((m) => ({ ...m })),
    lights: src.lights.map((l) => ({ ...l })),
    corpses: src.corpses.map((c) => ({ ...c })),
    notes: src.notes.map((n) => ({ ...n })),
    growths: (src.growths || []).map((g) => ({ ...g })),
    spawn: { ...src.spawn },
  };
}

function walkable(map, tx, ty, lockedSolid) {
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return false;
  const tile = map.tiles[ty][tx];
  if (tile === T.WALL || tile === T.PIPE || tile === T.VOID || tile === T.FLOOR) return false;
  if (tile === T.LOCKED && lockedSolid) return false;
  return true;
}

function supported(map, tx, ty) {
  const tile = tileAt(map, tx, ty);
  if (tile === T.LADDER || isStairTile(tile)) return true;
  const below = tileAt(map, tx, ty + 1);
  if (below === T.FLOOR || below === T.LADDER || isStairTile(below)) return true;
  if (tileAt(map, tx, ty - 1) === T.LADDER || tileAt(map, tx + 1, ty) === T.LADDER || tileAt(map, tx - 1, ty) === T.LADDER) return true;
  if (isStairTile(tileAt(map, tx + 1, ty)) || isStairTile(tileAt(map, tx - 1, ty)) || isStairTile(tileAt(map, tx, ty - 1)) || isStairTile(tileAt(map, tx + 1, ty + 1)) || isStairTile(tileAt(map, tx - 1, ty + 1))) return true;
  return false;
}

function reachable(map, lockedSolid) {
  const startX = Math.floor(map.spawn.x / TILE);
  const startY = Math.floor(map.spawn.y / TILE) - 1;
  const key = (x, y) => x + "," + y;
  const seen = new Set();
  const q = [[startX, startY]];
  seen.add(key(startX, startY));
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!walkable(map, nx, ny, lockedSolid) || !supported(map, nx, ny)) continue;
      const k = key(nx, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}

export function validateDecks() {
  for (const deck of DECKS) {
    const before = reachable(deck, true);
    const need = deck.pickups.find((p) => p.kind === deck.need);
    if (!need) throw new Error(`${deck.name} missing objective ${deck.need}`);
    const ox = Math.floor(need.x / TILE);
    const oy = Math.floor(need.y / TILE);
    let found = false;
    for (let y = oy - 2; y <= oy + 1; y++) if (before.has(ox + "," + y) || before.has((ox - 1) + "," + y) || before.has((ox + 1) + "," + y)) found = true;
    if (!found) throw new Error(`${deck.name} objective not reachable before locked door`);
    let exit = null;
    for (let y = 0; y < deck.h; y++) for (let x = 0; x < deck.w; x++) if (deck.tiles[y][x] === T.EXIT) exit = { x, y };
    if (!exit) throw new Error(`${deck.name} missing exit`);
    const after = reachable(deck, false);
    if (!after.has(exit.x + "," + exit.y) && !after.has(exit.x + "," + (exit.y - 1)) && !after.has((exit.x - 1) + "," + (exit.y - 1))) {
      throw new Error(`${deck.name} exit not reachable after unlock`);
    }
  }
  return true;
}
