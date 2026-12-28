import { TILE, T } from "./maps.js";

export const SUIT_PAL = {
  grey: { dark: "#2a3036", mid: "#4d5964", lite: "#8b969e", hi: "#c5ced4", boot: "#1a1c1f", trim: "#6a5840", pack: "#3a342c" },
  orange: { dark: "#6a3418", mid: "#c46228", lite: "#e08a45", hi: "#f0c090", boot: "#2a1a12", trim: "#f0d2a0", pack: "#5a3018" },
  hazmat: { dark: "#6a5a12", mid: "#c4b02a", lite: "#e0d060", hi: "#f4eeb0", boot: "#2a2610", trim: "#3a3a28", pack: "#4a4418" },
  black: { dark: "#121418", mid: "#24282e", lite: "#3c444c", hi: "#6a727a", boot: "#0a0b0d", trim: "#8a3030", pack: "#1a1c20" },
  bio: { dark: "#8a9088", mid: "#c8cec4", lite: "#e6ebe4", hi: "#f7faf6", boot: "#4a5048", trim: "#3a6a62", pack: "#6a7268" },
};

export const VISOR_PAL = {
  amber: "#d4923a",
  red: "#c43a32",
  nvg: "#6dcc62",
  gold: "#e0c060",
};

export const LAMP_PAL = {
  white: [232, 226, 210],
  amber: [232, 176, 80],
  red: [220, 80, 64],
  green: [120, 210, 110],
};

function hash(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

function paint(g, rows, pal) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]];
      if (!c) continue;
      g.fillStyle = c;
      g.fillRect(x, y, 1, 1);
    }
  }
}

function makeTile(rows, pal) {
  const c = document.createElement("canvas");
  c.width = TILE;
  c.height = TILE;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  paint(g, rows, pal);
  return c;
}

const METAL = {
  "#": "#2a3036",
  a: "#3c444c",
  b: "#525c66",
  c: "#6a7480",
  d: "#1c2228",
  r: "#6a4030",
  s: "#8a7060",
  k: "#14181c",
  y: "#c4a04a",
  g: "#3a6a48",
  e: "#c4533a",
  n: "#6aaa62",
  w: "#d8d2c6",
  p: "#1a2830",
  i: "#6a8890",
  m: "#4a4038",
  t: "#6a6054",
  o: "#8a3030",
};

export function bakeTiles() {
  const floorA = makeTile([
    "dddddddddddddddd",
    "daaaaaaaaaaaaabd",
    "dabbbbbbbbbbbbad",
    "dabaaaaaaaaabbad",
    "dabaaaccaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaraabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaasaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaacbbad",
    "dabaaaaaaaaabbad",
    "dabbbbbbbbbbbbad",
    "daaaaaaaaaaaaabd",
    "dddddddddddddddd",
  ], METAL);
  const floorB = makeTile([
    "dddddddddddddddd",
    "daaaaaaaaaaaaabd",
    "dabbbbbbbbbbbbad",
    "dabbaaaaaaaabbad",
    "dabbaaaaaaaabbad",
    "dabbaaaraaaabbad",
    "dabbaaaaaaaabbad",
    "dabbaaaaaaaabbad",
    "dabbaaaaaasabbad",
    "dabbaaaaaaaabbad",
    "dabbaaacaaaabbad",
    "dabbaaaaaaaabbad",
    "dabbaaaaaaaabbad",
    "dabbbbbbbbbbbbad",
    "daaaaaaaaaaaaabd",
    "dddddddddddddddd",
  ], METAL);
  const floorC = makeTile([
    "dddddddddddddddd",
    "daaaaaaaaaaaaabd",
    "dabbbbbbbbbbbbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabarraaaaaabbad",
    "dabaaraaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabaaaaaaaaabbad",
    "dabbbbbbbbbbbbad",
    "daaaaaaaaaaaaabd",
    "dddddddddddddddd",
  ], METAL);

  const grate = makeTile([
    "kkkkkkkkkkkkkkkk",
    "kddddddddddddddk",
    "kdabkdabkdabkddk",
    "kddddddddddddddk",
    "kdabkdabkdabkddk",
    "kddddddddddddddk",
    "kdabkdabkdabkddk",
    "kddkkkkkkkkkkddk",
    "kdabkdabkdabkddk",
    "kddddddddddddddk",
    "kdabkdabkdabkddk",
    "kddddddddddddddk",
    "kdabkdabkdabkddk",
    "kddddddddddddddk",
    "kddddddddddddddk",
    "kkkkkkkkkkkkkkkk",
  ], { ...METAL, a: "#2a3338", b: "#3a2a22" });

  const wall = makeTile([
    "kkkkkkkkkkkkkkkk",
    "kbbbbbbbbbbbbbbk",
    "kbaccaaaaaaccabk",
    "kbaaaaaaaaaaaabk",
    "kbaaakaaaaaaakbk",
    "kbaaaaaaaaaaaabk",
    "kbddddddddddddbk",
    "kbaaaaaaaaaaaabk",
    "kbaaaaaarraaaabk",
    "kbaaaaaaaaaaaabk",
    "kbaakaaaaaaakabk",
    "kbaaaaaaaaaaaabk",
    "kbaccaaaaaaccabk",
    "kbbbbbbbbbbbbbbk",
    "kddddddddddddddk",
    "kkkkkkkkkkkkkkkk",
  ], METAL);

  const vent = makeTile([
    "kkkkkkkkkkkkkkkk",
    "kbbbbbbbbbbbbbbk",
    "kbkkkkkkkkkkkkbk",
    "kbkdadadadadakbk",
    "kbkkkkkkkkkkkkbk",
    "kbkdadadadadakbk",
    "kbkkkkkkkkkkkkbk",
    "kbkdadadadadakbk",
    "kbkkkkkkkkkkkkbk",
    "kbkdadadadadakbk",
    "kbkkkkkkkkkkkkbk",
    "kbkdadadadadakbk",
    "kbkkkkkkkkkkkkbk",
    "kbbbbbbbbbbbbbbk",
    "krkbbbbbbbbbbkrk",
    "kkkkkkkkkkkkkkkk",
  ], METAL);

  const pillar = makeTile([
    "dddddddddddddddd",
    "ddkkkkkkkkkkkkdd",
    "ddkbbbbbbbbbbkdd",
    "ddkbcccccccbbkdd",
    "ddkbcaaaaaacbkdd",
    "ddkbcaaaaaacbkdd",
    "ddkbcaaarraacbkd",
    "ddkbcaaaaaacbkdd",
    "ddkbcaaaaaacbkdd",
    "ddkbcaaaaaacbkdd",
    "ddkbcccccccbbkdd",
    "ddkbbbbbbbbbbkdd",
    "ddkddddddddddkdd",
    "ddkkkkkkkkkkkkdd",
    "dddddddddddddddd",
    "dddddddddddddddd",
  ], METAL);

  const consoleTile = makeTile([
    "dddddddddddddddd",
    "ddkkkkkkkkkkkkdd",
    "ddkbbbbbbbbbbkdd",
    "ddkbkkkkkkkkbkdd",
    "ddkbkgkkwkekbkdd",
    "ddkbkkkkkkkkbkdd",
    "ddkbkeekkggkbkdd",
    "ddkbkkkkkkkkbkdd",
    "ddkbbbbbbbbbbkdd",
    "ddkbakakaakabkdd",
    "ddkbbbbbbbbbbkdd",
    "ddkkkkkkkkkkkkdd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
  ], METAL);

  const cryo = makeTile([
    "dddddddddddddddd",
    "dkkkkkkkkkkkkkkd",
    "dkbbbbbbbbbbbbkd",
    "dkbiiiiiiiiibbkd",
    "dkbippppppppibkd",
    "dkbipwwpppppibkd",
    "dkbippppppppibkd",
    "dkbippooopppibkd",
    "dkbippppppppibkd",
    "dkbiiiiiiiiibbkd",
    "dkbbbbbyybbbbbkd",
    "dkbbbbbbbbbbbbkd",
    "dkkkkkkkkkkkkkkd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
  ], METAL);

  const gurney = makeTile([
    "dddddddddddddddd",
    "dkkkkkkkkkkkkkkd",
    "dkwwwwwwwwwwwwkd",
    "dkwhhhhwwwwwwwkd",
    "dkwwwwwwwwwwwwkd",
    "dkwooooooooowwkd",
    "dkwwwwwwwwwwwwkd",
    "dkkkkkkkkkkkkkkd",
    "ddkddddddddddkdd",
    "ddkddddddddddkdd",
    "ddkkddddddddkkdd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
  ], METAL);

  const crate = makeTile([
    "dddddddddddddddd",
    "dkkkkkkkkkkkkkkd",
    "dkmmmmmmmmmmmmkd",
    "dkmttttttttttmkd",
    "dkmtmmmmmmmmtmkd",
    "dkmtmyyyyyymtmkd",
    "dkmtmmmmmmmmtmkd",
    "dkmttttttttttmkd",
    "dkmmmmmmmmmmmmkd",
    "dkmrrrmmmmmrrmkd",
    "dkmmmmmmmmmmmmkd",
    "dkkkkkkkkkkkkkkd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
  ], METAL);

  const locker = makeTile([
    "dddddddddddddddd",
    "dkkkkkkkkkkkkkkd",
    "dkbbbbbbbbbbbbkd",
    "dkbaaaaaaaaabbkd",
    "dkbaaaaaaaaabbkd",
    "dkbaaaakkaaabbkd",
    "dkbaaaaaaaaabbkd",
    "dkbbbbbbbbbbbbkd",
    "dkbaaaaaaaaabbkd",
    "dkbaaaakkaaabbkd",
    "dkbaaaaaaaaabbkd",
    "dkbbbbbbbbbbbbkd",
    "dkkkkkkkkkkkkkkd",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
  ], METAL);

  const door = (locked, open) => makeTile(open ? [
    "kkkkkkkkkkkkkkkk",
    "kbbbbbbbbbbbbbbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbddddddddddddbk",
    "kbbbbbbbbbbbbbbk",
    "kykykykykykykykk",
    "kkkkkkkkkkkkkkkk",
  ] : [
    "kkkkkkkkkkkkkkkk",
    "kbbbbbbbbbbbbbbk",
    "kbaaaaaaaaaaaabk",
    "kbaakkaaaakkaabk",
    "kbaaaaaaaaaaaabk",
    "kbaaaaaaaaaaaabk",
    "kbaaaaaaaaaaaabk",
    "kbaaaaaakkaaaabk",
    locked ? "kbaaaaaaaaaeaabk" : "kbaaaaaaaaanaabk",
    "kbaaaaaaaaaaaabk",
    "kbaaaaaaaaaaaabk",
    "kbaakkaaaakkaabk",
    "kbaaaaaaaaaaaabk",
    "kbbbbbbbbbbbbbbk",
    "kykykykykykykykk",
    "kkkkkkkkkkkkkkkk",
  ], locked && !open ? { ...METAL, a: "#4a3834", b: "#6a4840" } : METAL);

  const exit = makeTile([
    "kkkkkkkkkkkkkkkk",
    "kbbbbbbbbbbbbbbk",
    "kbnnnnnnnnnnnnbk",
    "kbnaaaaaaaaaanbk",
    "kbnaaayyyyyaanbk",
    "kbnaaaykk yaanbk".replace(/ /g, "y"),
    "kbnaaaykk yaanbk".replace(/ /g, "y"),
    "kbnaaayyyyyaanbk",
    "kbnaaaaaaaaaanbk",
    "kbnnnnnnnnnnnnbk",
    "kbbbbbbbbbbbbbbk",
    "kykykykykykykykk",
    "kkkkkkkkkkkkkkkk",
    "dddddddddddddddd",
    "dddddddddddddddd",
    "dddddddddddddddd",
  ], METAL);

  return {
    floor: [floorA, floorB, floorC],
    grate, wall, vent, pillar,
    console: consoleTile, cryo, gurney, crate, locker,
    door: door(false, false),
    doorOpen: door(false, true),
    locked: door(true, false),
    lockedOpen: door(true, true),
    exit,
  };
}

export function tileImage(atlas, map, tx, ty) {
  const tile = map.tiles[ty][tx];
  if (tile === T.WALL || tile === T.VOID) return atlas.wall;
  if (tile === T.GRATE) return atlas.grate;
  if (tile === T.VENT) return atlas.vent;
  if (tile === T.PILLAR) return atlas.pillar;
  if (tile === T.CONSOLE) return atlas.console;
  if (tile === T.CRYO) return atlas.cryo;
  if (tile === T.GURNEY) return atlas.gurney;
  if (tile === T.CRATE) return atlas.crate;
  if (tile === T.LOCKER) return atlas.locker;
  if (tile === T.EXIT) return atlas.exit;
  if (tile === T.DOOR || tile === T.LOCKED) {
    const door = map.doors.find((d) => d.tx === tx && d.ty === ty);
    const open = door && door.open;
    if (tile === T.LOCKED) return open ? atlas.lockedOpen : atlas.locked;
    return open ? atlas.doorOpen : atlas.door;
  }
  return atlas.floor[Math.floor(hash(tx, ty) * 3)];
}

export function drawBulkheadEdges(ctx, map, tx, ty, camX, camY, solidFn) {
  if (map.tiles[ty][tx] !== T.WALL && map.tiles[ty][tx] !== T.VOID) return;
  const x = Math.round(tx * TILE - camX);
  const y = Math.round(ty * TILE - camY);
  ctx.fillStyle = "#8a9098";
  if (!solidFn(map, tx, ty + 1)) ctx.fillRect(x, y + 13, 16, 3);
  if (!solidFn(map, tx, ty - 1)) ctx.fillRect(x, y, 16, 2);
  if (!solidFn(map, tx + 1, ty)) ctx.fillRect(x + 13, y, 3, 16);
  if (!solidFn(map, tx - 1, ty)) ctx.fillRect(x, y, 2, 16);
  ctx.fillStyle = "#1a1e22";
  if (!solidFn(map, tx, ty + 1)) ctx.fillRect(x, y + 15, 16, 1);
}

export function drawHazard(ctx, x, y) {
  for (let i = 0; i < 16; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? "#c4a04a" : "#2a2418";
    ctx.fillRect(x + i, y + 13, 4, 3);
  }
}

function plot(ctx, rows, pal, ox, oy) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(ox + x), Math.round(oy + y), 1, 1);
    }
  }
}

function plotRot(ctx, rows, pal, x, y, angle, cx, cy) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let py = 0; py < rows.length; py++) {
    const row = rows[py];
    for (let px = 0; px < row.length; px++) {
      const c = pal[row[px]];
      if (!c) continue;
      const lx = px - cx;
      const ly = py - cy;
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x + lx * cos - ly * sin), Math.round(y + lx * sin + ly * cos), 1, 1);
    }
  }
}

const BOOT = [
  ".kk.",
  "kbbk",
  "kbbk",
  ".kk.",
];

export function drawCorpse(ctx, x, y, rot) {
  const pal = { k: "#1a1412", s: "#6a584c", t: "#8a6a58", b: "#3a3028", o: "#6a1814", h: "#c8b0a0" };
  plotRot(ctx, [
    "............",
    "..kkkkkk....",
    ".kssssssk...",
    "ksttootssk..",
    ".ksssssskhh.",
    "..kkkkkk.kk.",
    "...oooo.....",
    "............",
  ], pal, x, y, rot, 6, 4);
  ctx.fillStyle = "rgba(72, 10, 10, 0.7)";
  for (let i = 1; i < 7; i++) {
    ctx.fillRect(Math.round(x - Math.cos(rot) * i * 2), Math.round(y - Math.sin(rot) * i * 2 + 2), 2, 1);
  }
}

export function drawPickup(ctx, p, t) {
  const bob = Math.round(Math.sin(t * 3 + p.x) * 1);
  const x = Math.round(p.x) - 3;
  const y = Math.round(p.y + bob) - 3;
  if (p.kind === "ammo") {
    plot(ctx, ["......", ".yyyy.", ".ywwy.", ".yyyy.", "......", "......"], { y: "#8a7040", w: "#d8c080" }, x, y);
  } else if (p.kind === "med") {
    plot(ctx, [".wwww.", ".wooow.", ".woooow", ".wooow.", ".wwww.", "......"], { w: "#d8d2c6", o: "#a33a32" }, x, y);
  } else if (p.kind === "scrap") {
    plot(ctx, ["......", ".ssss.", ".sccs.", ".ssss.", "......", "......"], { s: "#6a5840", c: "#b0a898" }, x, y);
  } else if (p.kind === "key") {
    plot(ctx, ["......", ".yyyy.", ".y..yy", ".yyyy.", "......", "......"], { y: "#d8b45a" }, x, y);
  } else {
    plot(ctx, ["..gg..", ".gwwg.", ".gwwg.", ".gwwg.", "..gg..", "......"], { g: "#3a6a58", w: "#8ad0a0" }, x, y);
  }
}

const GUNS_PIX = {
  pistol: [
    "..............",
    "....kkkkkk....",
    "...kssssssk...",
    "...kswwwwsk...",
    "....kkbbkk....",
    ".....kbbk.....",
    "......kk......",
  ],
  shotgun: [
    "................",
    "..kkkkkkkkkkkk..",
    ".krrssssssssrrk.",
    ".kswwsssssswwsk.",
    ".krrssssssssrrk.",
    "..kkbbbbbbbbkk..",
    "....kk....kk....",
    ".....kkkkkk.....",
  ],
  smg: [
    "...............",
    "...kkkkkkkkk...",
    "..ksssssssswk..",
    "..kswwwwwsssk..",
    "...kkbbkkkkk...",
    "....kmmmmk.....",
    "....kmmmmk.....",
    ".....kkkk......",
  ],
  carbine: [
    "..................",
    ".kk...............",
    "kbbkkkkkkkkkkk....",
    ".ksssssssssssswk..",
    "..kkbbbbkkkkkkk...",
    "....kmmmmk........",
    ".....kkkk.........",
  ],
  rail: [
    "....................",
    "..kkkkkkkkkkkkkkkk..",
    ".kssccssccssccsswwk.",
    ".kswwwwwwwwwwwwwwsk.",
    ".kssccssccssccssssk.",
    "..kkbbbbkkkkkkkkkk..",
    "....kk......kk......",
    ".....kkkkkkkk.......",
  ],
};

const GUN_PAL = {
  k: "#12161a",
  s: "#8a949c",
  w: "#e4dcc8",
  b: "#5a4634",
  r: "#8a3030",
  m: "#3a444c",
  c: "#6ec0c8",
};

export function drawPlayer(ctx, p, cosmetics, time) {
  const pal = SUIT_PAL[cosmetics.suit] || SUIT_PAL.grey;
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const limp = p.hp < p.maxHp * 0.38;
  const phase = p.walk;
  const stride = Math.sin(phase) * (p.moving ? (limp ? 3.4 : 4.4) : 0);
  const bob = p.moving ? Math.abs(Math.sin(phase)) * (limp ? 1.8 : 1.15) : Math.sin(time * 2.1) * 0.3;
  const sway = Math.sin(phase) * (p.moving ? 1.5 : 0.2);
  const ang = p.aim;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const px0 = p.x;
  const py0 = p.y - bob;

  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 8, 8, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  const bootPal = { k: "#0e1012", b: pal.boot };
  const placeBoot = (side, along) => {
    const ox = ca * along - sa * side;
    const oy = sa * along + ca * side;
    plotRot(ctx, BOOT, bootPal, px0 + ox, py0 + oy + 5, ang, 2, 2);
  };
  placeBoot(-3.4, stride);
  placeBoot(3.4, -stride + (limp ? -2.4 : 0));

  const lean = limp ? 0.18 : sway * 0.04;
  const bodyPal = {
    k: "#121416",
    d: pal.dark,
    m: pal.mid,
    l: pal.lite,
    h: pal.hi,
    t: pal.trim,
    p: pal.pack,
    v: visor,
    g: "#f4efe4",
    c: p.hp < p.maxHp * 0.5 ? "#2a1010" : visor,
  };

  plotRot(ctx, [
    ".kkkk.",
    "kpppppk",
    "kpttpk",
    "kpppppk",
    "kpttpk",
    ".kkkk.",
  ], bodyPal, px0, py0, ang + lean, 8.2, 3);

  plotRot(ctx, [
    "..dddddd..",
    ".dmmmmmmd.",
    "dmllllllmd",
    "dmltttllmd",
    "dmllllllmd",
    ".dmmmmmmd.",
    "..dddddd..",
  ], bodyPal, px0, py0, ang + lean, 5, 3.5);

  const arm = Math.sin(phase + 0.7) * (p.moving ? 1.2 : 0);
  plotRot(ctx, [
    "kkkk",
    "kllk",
    "kmmk",
    ".kk.",
  ], bodyPal, px0, py0, ang + lean, -1.5, 6.2 - arm * 0.15);
  plotRot(ctx, [
    "kkkk",
    "kllk",
    "kmmk",
    ".kk.",
  ], bodyPal, px0, py0, ang + lean, -1.2, -2.4 + arm * 0.15);

  plotRot(ctx, [
    "..hhhh..",
    ".hllllh.",
    "hlvvvvlh",
    "hlvgcvlh",
    "hlvvvvlh",
    ".hllllh.",
    "..hhhh..",
  ], bodyPal, px0, py0, ang + lean, -1.2, 3.5);

  const recoil = p.recoil || 0;
  const gun = GUNS_PIX[p.gun] || GUNS_PIX.pistol;
  const gunSway = Math.sin(phase * 0.5) * 0.4;
  const gunCy = Math.floor(gun.length / 2);
  plotRot(ctx, gun, GUN_PAL, px0, py0 + gunSway, ang + lean, -2 + recoil, gunCy);
}

export function drawMonster(ctx, m, time) {
  const x = m.x;
  const y = m.y;
  const wound = m.maxHp ? 1 - Math.max(0, m.hp) / m.maxHp : 0;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(x, y + (m.type === "stalker" ? 4 : 6), m.type === "brute" ? 11 : 7, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (m.type === "stalker") {
    const sk = Math.sin(m.walk * 1.8);
    const pal = { k: "#120e0c", d: "#2a221c", m: "#3e3228", e: "#f2efe4", p: "#d8d0c4", b: "#5a2018" };
    plotRot(ctx, [
      "..................",
      "....kkkkkkkk......",
      "..kkddddddddkk....",
      ".kddmmmmmmmmddk...",
      "kddmmppppmmmmddk..",
      ".kddmmmmmmmmddk...",
      "..kkddddddddkk....",
      "....kkkkkkkk......",
    ], pal, x, y, m.aim, 8, 4);
    const limb = (lx, ly, flip) => {
      plotRot(ctx, ["kk.", ".kd", "..k"], pal, x, y, m.aim + flip * sk * 0.4, lx, ly);
    };
    limb(2, 7, 1);
    limb(6, 7, -1);
    limb(2, -1, -1);
    limb(7, -1, 1);
    limb(10, 6, 1);
    limb(11, 0, -1);
    plotRot(ctx, ["ee", "pp"], pal, x, y, m.aim, -4, 3.2);
    return;
  }

  if (m.type === "brute") {
    const stomp = Math.abs(Math.sin(m.walk)) * 1.6;
    const sway = Math.sin(m.walk) * 0.08;
    const pal = { k: "#14100e", d: "#3a2e26", m: "#5a4638", l: "#6e5848", e: "#e05040", r: "#6a3028", a: "#2a2420" };
    plotRot(ctx, [".kk.", "kddk", "kddk", ".kk."], pal, x, y + 7 - stomp * 0.2, m.aim, 2, 2);
    plotRot(ctx, [".kk.", "kddk", "kddk", ".kk."], pal, x, y + 7 + stomp * 0.15, m.aim, 2, -3);
    plotRot(ctx, [
      "....kkkkkkkk....",
      "..kkddddddddkk..",
      ".kddmmmmmmmmddk.",
      "kddmllllllllmddk",
      "kdmllllllllllmdk",
      "kddmllllllllmddk",
      ".kddmmmmmmmmddk.",
      "..kkddddddddkk..",
      "....kkkkkkkk....",
    ], pal, x, y - stomp * 0.3, m.aim + sway, 8, 4.5);
    plotRot(ctx, [
      "kkkkkk",
      "kddddk",
      "kdrrdk",
      ".kkkk.",
    ], pal, x, y, m.aim + sway, -6, -2 + sway * 8);
    plotRot(ctx, [
      "kkkkkk",
      "kddddk",
      "kdrrdk",
      ".kkkk.",
    ], pal, x, y, m.aim + sway, -5, 8 - sway * 8);
    plotRot(ctx, [
      ".kkkk.",
      "kmmmmk",
      "kmeekk",
      ".kkkk.",
    ], pal, x, y, m.aim, -7, 3);
    return;
  }

  const limp = Math.sin(m.walk);
  const drag = Math.sin(m.walk * 0.5) * (2.2 + wound * 2);
  const twitch = Math.sin(time * 19 + m.x) > 0.82 ? 1 : 0;
  const reach = 1 + Math.sin(m.walk * 1.3) * 1.4;
  const pal = {
    k: "#161210",
    s: "#5a5048",
    t: "#7a6458",
    o: "#6a1814",
    h: "#d8cfc4",
    j: "#b8a898",
    e: "#f0e6dc",
    b: "#3a3028",
  };
  plotRot(ctx, [".kk.", "kbbk", ".kk."], pal, x, y + 6, m.aim, 2, 2);
  plotRot(ctx, [".kk.", "kbbk", ".kk."], pal, x, y + 6 + drag * 0.4, m.aim, 2, -2);
  plotRot(ctx, [
    "..kkkkk..",
    ".ksssssk.",
    "ksstttssk",
    "ksttootsk",
    "ksstttssk",
    ".ksssssk.",
    "..kkkkk..",
  ], pal, x, y, m.aim + limp * 0.05, 4.5, 4);
  plotRot(ctx, [
    "kkk...",
    "kttk..",
    ".kttk.",
    "..kkk.",
  ], pal, x, y, m.aim, -2, 6 + reach);
  plotRot(ctx, [
    "...kkk",
    "..kttk",
    ".kttk.",
    ".kkk..",
  ], pal, x, y, m.aim, -1, -3);
  plotRot(ctx, [
    ".hhhh.",
    "hhjjhh",
    "hjeejh",
    "hhjjhh",
    ".hhhh.",
  ], pal, x, y, m.aim, -5, 2.5 + twitch);
  if (wound > 0.35) {
    ctx.fillStyle = "#5a0c0c";
    ctx.fillRect(Math.round(x - 1), Math.round(y + 2), 2, 2);
  }
}

export function drawGunIcon(canvas, gunId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const rows = GUNS_PIX[gunId] || GUNS_PIX.pistol;
  const cols = Math.max(...rows.map((r) => r.length));
  const scale = Math.max(1, Math.min(3, Math.floor((canvas.width - 4) / cols), Math.floor((canvas.height - 2) / rows.length)));
  const ox = Math.floor((canvas.width - cols * scale) / 2);
  const oy = Math.floor((canvas.height - rows.length * scale) / 2);
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const c = GUN_PAL[rows[y][x]];
      if (!c) continue;
      g.fillStyle = c;
      g.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    }
  }
}

export function drawSuitIcon(canvas, suitId, visorId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(canvas.width / 2, canvas.height / 2 + 2);
  g.scale(2.35, 2.35);
  drawPlayer(g, {
    x: 0, y: 0, aim: -Math.PI / 2, walk: 0.8, moving: false,
    hp: 100, maxHp: 100, recoil: 0, gun: "pistol",
  }, { suit: suitId, visor: visorId }, 0);
  g.restore();
}

export function drawCasing(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.kind === "shell") {
    ctx.fillStyle = "#6a1814";
    ctx.fillRect(x, y, 3, 2);
    ctx.fillStyle = "#c43a32";
    ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = "#e0c070";
    ctx.fillRect(x + 2, y, 1, 2);
  } else {
    ctx.fillStyle = "#8a6a28";
    ctx.fillRect(x, y, 3, 2);
    ctx.fillStyle = "#e0c060";
    ctx.fillRect(x, y, 2, 1);
    ctx.fillStyle = "#f4e8b0";
    ctx.fillRect(x, y, 1, 1);
  }
}
