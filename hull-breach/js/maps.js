export const TILE = 16;

export const T = {
  VOID: 0,
  FLOOR: 1,
  GRATE: 2,
  WALL: 3,
  DOOR: 4,
  VENT: 5,
  PILLAR: 6,
  CONSOLE: 7,
  CRYO: 8,
  GURNEY: 9,
  LOCKED: 10,
  EXIT: 11,
  CRATE: 12,
  LOCKER: 13,
};

const SOLID = new Set([T.VOID, T.WALL, T.DOOR, T.PILLAR, T.CONSOLE, T.CRYO, T.GURNEY, T.LOCKED, T.VENT, T.CRATE, T.LOCKER]);

export function isSolid(tile, doors) {
  if (tile === T.DOOR || tile === T.LOCKED) return true;
  return SOLID.has(tile);
}

export function tileSolid(map, tx, ty) {
  if (ty < 0 || tx < 0 || ty >= map.h || tx >= map.w) return true;
  const tile = map.tiles[ty][tx];
  if (tile === T.DOOR || tile === T.LOCKED) {
    const door = map.doors.find((d) => d.tx === tx && d.ty === ty);
    return !door || !door.open;
  }
  return SOLID.has(tile);
}

function parseDeck(def) {
  const rows = def.rows;
  const h = rows.length;
  const w = rows[0].length;
  for (const row of rows) {
    if (row.length !== w) throw new Error(`${def.id} row width ${row.length} != ${w}`);
  }
  const tiles = [];
  const doors = [];
  const pickups = [];
  const monsters = [];
  const lights = [];
  const corpses = [];
  const notes = [];
  let spawn = { x: TILE * 2, y: TILE * 2 };

  for (let y = 0; y < h; y++) {
    const line = [];
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      let tile = T.FLOOR;
      const cx = x * TILE + TILE / 2;
      const cy = y * TILE + TILE / 2;
      switch (ch) {
        case "#": tile = T.WALL; break;
        case " ": tile = T.VOID; break;
        case ".": tile = T.FLOOR; break;
        case ",": tile = T.GRATE; break;
        case "=": tile = T.VENT; break;
        case "O": tile = T.PILLAR; break;
        case "C": tile = T.CONSOLE; notes.push({ x: cx, y: cy, text: (def.logs && def.logs[(x + y) % def.logs.length]) || def.note || "CONSOLE DEAD. LAST LOG CORRUPTED." }); break;
        case "Y": tile = T.CRYO; break;
        case "G": tile = T.GURNEY; break;
        case "B":
          tile = T.CRATE;
          pickups.push({ kind: "crate", x: cx, y: cy, taken: false, loot: ((x + y) % 2) ? "ammo" : "scrap" });
          break;
        case "N":
          tile = T.LOCKER;
          pickups.push({ kind: "locker", x: cx, y: cy, taken: false, loot: ((x * 3 + y) % 2) ? "med" : "scrap" });
          break;
        case "D":
          tile = T.DOOR;
          doors.push({ tx: x, ty: y, open: false, locked: false, breach: 0 });
          break;
        case "L":
          tile = T.LOCKED;
          doors.push({ tx: x, ty: y, open: false, locked: true, breach: 0 });
          break;
        case "E": tile = T.EXIT; break;
        case "@": tile = T.FLOOR; spawn = { x: cx, y: cy }; break;
        case "X": tile = T.FLOOR; corpses.push({ x: cx, y: cy, rot: (x * 1.7 + y) % 6.28 }); break;
        case "*": tile = T.FLOOR; lights.push({ x: cx, y: cy, phase: (x * 13 + y * 7) % 10 }); break;
        case "K": tile = T.FLOOR; pickups.push({ kind: "key", x: cx, y: cy, taken: false }); break;
        case "P": tile = T.FLOOR; pickups.push({ kind: "cell", x: cx, y: cy, taken: false }); break;
        case "A": tile = T.FLOOR; pickups.push({ kind: "ammo", x: cx, y: cy, taken: false }); break;
        case "M": tile = T.FLOOR; pickups.push({ kind: "med", x: cx, y: cy, taken: false }); break;
        case "S": tile = T.FLOOR; pickups.push({ kind: "scrap", x: cx, y: cy, taken: false, amount: 12 + ((x * 3 + y) % 9) }); break;
        case "1": tile = T.FLOOR; monsters.push({ type: "crew", x: cx, y: cy }); break;
        case "2": tile = T.FLOOR; monsters.push({ type: "stalker", x: cx, y: cy }); break;
        case "3": tile = T.FLOOR; monsters.push({ type: "brute", x: cx, y: cy }); break;
        default: throw new Error(`${def.id} bad glyph ${ch} at ${x},${y}`);
      }
      line.push(tile);
    }
    tiles.push(line);
  }

  return {
    ...def,
    w,
    h,
    tiles,
    doors,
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
    "##################################################",
    "#@....*....#........#............#...............#",
    "#..........D........D....1.......#.......A.......#",
    "#....C..B..#........#............#...............#",
    "#..........#........#............D...............#",
    "#####D######........######D#######.......###L#####",
    "#..........#........#............#.......#.......#",
    "#...S..N...#...,,...#....Y..K....#...2...#...S...#",
    "#..........#........#............#.......#.......#",
    "#....X.....#........#......C.....#.......#.......#",
    "#..........##########............#########D#######",
    "#...................#............#...............#",
    "#....A..............D.....*......#.......M.......#",
    "#...................#............#...............#",
    "##########D##########............#.......*.......#",
    "#.........#.........#............#...............#",
    "#....1....#....S....D............#.......E.......#",
    "#.........#.........#............#...............#",
    "#....*....#.........#............#...............#",
    "##################################################",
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
    "####################################################",
    "#@.....*.....#..........#..............#...........#",
    "#............D..........D......1.......#.....A.....#",
    "#.....C..B...#..........#..............#...........#",
    "#............#..........#..............D...........#",
    "######D#######..........#####D##########...........#",
    "#............#..........#..............#.....N.....#",
    "#....G..G....#...,,.....#....Y..P.Y....#.....2.....#",
    "#............#..........#..............#...........#",
    "#.....X......#..........#.......C......#...........#",
    "#............############..............######L######",
    "#.......................#..............#...........#",
    "#.....S.................D......*.......#.....S.....#",
    "#.......................#..............#...........#",
    "#.....M.................#..............#.....X.....#",
    "############D############..............#...........#",
    "#..........#............#..............#####D#######",
    "#....2.....#.....A......D..............#...........#",
    "#..........#............#..............#.....E.....#",
    "#....*.....#............#..............#...........#",
    "####################################################",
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
    "######################################################",
    "#@....*......#...........#...............#...........#",
    "#............D...........D.......1.......#.....A.....#",
    "#.....C..B...#...........#...............#...........#",
    "#............#...........#...............D...........#",
    "#######D######...........######D##########...........#",
    "#............#...........#...............#.....N.....#",
    "#....,,......#....O......#.....C....K....#.....2.....#",
    "#............#...........#...............#...........#",
    "#.....S......#...........#...............#...........#",
    "#............#############...............######L######",
    "#........................#...............#...........#",
    "#.....A..................D.......*.......#.....S.....#",
    "#........................#...............#...........#",
    "#.....M..................#...............#.....X.....#",
    "#############D############...............#...........#",
    "#...........#............#...............######D######",
    "#.....3.....#.....S......D...............#...........#",
    "#...........#............#...............#.....E.....#",
    "#.....*.....#............#...............#...........#",
    "#...........#............#.......2.......#...........#",
    "######################################################",
  ],
};

export const DECKS = [DECK1, DECK2, DECK3].map(parseDeck);

export function cloneDeck(id) {
  const src = DECKS.find((d) => d.id === id);
  if (!src) throw new Error("missing deck " + id);
  return parseDeck({
    id: src.id,
    name: src.name,
    blurb: src.blurb,
    objective: src.objective,
    need: src.need,
    exitHint: src.exitHint,
    note: src.note,
    rows: src.rows,
  });
}

export function validateDecks() {
  for (const deck of DECKS) {
    const flat = deck.rows.join("");
    if (!flat.includes("@")) throw new Error(deck.name + " missing spawn");
    if (!flat.includes("E")) throw new Error(deck.name + " missing exit");
    if (deck.need === "key" && !flat.includes("K")) throw new Error(deck.name + " missing key");
    if (deck.need === "cell" && !flat.includes("P")) throw new Error(deck.name + " missing cell");
    if (!flat.includes("L")) throw new Error(deck.name + " missing locked door");
  }
  return true;
}
