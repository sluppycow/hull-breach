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
};

const SOLID = new Set([T.WALL, T.FLOOR, T.DOOR, T.LOCKED, T.PIPE]);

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
      if (rows[yy][x] === "=" || rows[yy][x] === "#") return yy * TILE;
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

  return {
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
  };
}

const DECK1 = {
  id: 1,
  name: "DECK 01 · DOCKING BAY",
  blurb: "Cargo clamps, a dead security cage, and one keycard between you and the boat lock.",
  objective: "Recover the docking keycard",
  need: "key",
  exitHint: "Cycle the extraction airlock",
  note: "BAY LOG: CLAMPS JAMMED. CREW NOT RESPONDING.",
  logs: [
    "BAY LOG: CLAMPS JAMMED. CREW NOT RESPONDING.",
    "SECURITY: DO NOT OPEN THE EAST LOCK WITHOUT THE CARD.",
    "LAST SHIFT: SOMETHING MOVED IN THE VENTS.",
  ],
  rows: [
    "################################################################################",
    "#..W....*........W........*.........W.........*..........W........*...........W#",
    "#...................D..........................................................#",
    "#...................D..........................................................#",
    "#......C.........B..D...........N..............C...............................#",
    "#..@................D................1.........................................#",
    "#...................D.................................H........................#",
    "#...................D.................................H........................#",
    "#...................D.................................H........................#",
    "#...................D.................................H........................#",
    "======================================================H========================#",
    "#-----------------------------------------------------H------------------------#",
    "#..W....*.............................................H..........W.............#",
    "#.....................................................H..........L.............#",
    "#.....................................................H..........L.............#",
    "#..........S................2..............A..........H.X........L.C...........#",
    "#.....................................................H..........L.............#",
    "#.....................................................H..........L.............#",
    "#..................................K..................H..........L........E....#",
    "===============================================================================#",
    "################################################################################",
  ],
};

const DECK2 = {
  id: 2,
  name: "DECK 02 · MEDBAY & QUARANTINE",
  blurb: "Gurneys in the ward, cryo glass fogged from the inside, quarantine still sealed.",
  objective: "Recover the quarantine power cell",
  need: "cell",
  exitHint: "Reach the medbay extraction lock",
  note: "MED LOG: ISOLATE WARD C. DO NOT OPEN WITHOUT POWER.",
  logs: [
    "MED LOG: ISOLATE WARD C. DO NOT OPEN WITHOUT POWER.",
    "TRIAGE: THREE CREW NEVER REACHED THE GURNEYS.",
    "QUARANTINE SEAL STILL DRAWING EMERGENCY POWER.",
  ],
  rows: [
    "##################################################################################",
    "#..W....*........W........*..........W.........*...........W........*...........W#",
    "#.....................D..........................................................#",
    "#.....................D..........................................................#",
    "#......C.........G....D....G.Y.Y...........................N.....................#",
    "#..@..................D...................1......................................#",
    "#.....................D...............................H..........................#",
    "#.....................D...............................H..........................#",
    "#.....................D...............................H..........................#",
    "#.....................D...............................H..........................#",
    "======================================================H==========================#",
    "#-----------------------------------------------------H--------------------------#",
    "#..W....*.............................................H..........W...............#",
    "#.....................................................H..........L...............#",
    "#.....................................................H..........L...............#",
    "#..........X................2............M............H.P........L.C.............#",
    "#.....................................................H..........L...............#",
    "#.....................................................H..........L...............#",
    "#.....................................................H..........L...........E...#",
    "=================================================================================#",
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
  note: "ENG LOG: BRUTE MASS IN THE CORE RING. KEEP FIRING.",
  logs: [
    "ENG LOG: BRUTE MASS IN THE CORE RING. KEEP FIRING.",
    "COOLANT: PRESSURE DROPPING. RING DOORS CYCLED OPEN.",
    "OVERRIDE KEY LAST SIGNED OUT TO THE CORE OFFICE.",
  ],
  rows: [
    "####################################################################################",
    "#..W....*........W........*..........W.........*...........W........*.............W#",
    "#.....................D............................................................#",
    "#.....................D...................4........................................#",
    "#......C.........B....D.........N..............C.................V.................#",
    "#..@..................D............................................................#",
    "#.....................D.................................H..........................#",
    "#.....................D.................................H..........................#",
    "#.....................D.................................H..........................#",
    "#.....................D.................................H..........................#",
    "========================================================H==========================#",
    "#-------------------------------------------------------H--------------------------#",
    "#..W....*...............................................H..........W...............#",
    "#.......................................................H..........L...............#",
    "#.......................................................H..........L...............#",
    "#..........S..................3..............A..........H.X........L.C.............#",
    "#.......................................................H.K........L...............#",
    "#.......................................................H..........L...............#",
    "#.......................................................H..........L...........E...#",
    "===================================================================================#",
    "####################################################################################",
  ],
};

export const DECKS = [DECK1, DECK2, DECK3].map(parseDeck);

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
  if (tile === T.LADDER) return true;
  if (tileAt(map, tx, ty + 1) === T.FLOOR || tileAt(map, tx, ty + 1) === T.LADDER) return true;
  if (tileAt(map, tx, ty - 1) === T.LADDER || tileAt(map, tx + 1, ty) === T.LADDER || tileAt(map, tx - 1, ty) === T.LADDER) return true;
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
