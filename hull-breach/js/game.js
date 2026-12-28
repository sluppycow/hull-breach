import { TILE, T, cloneDeck, tileSolid, tileAt, tileBlocksLight } from "./maps.js";
import { GUNS } from "./save.js";
import {
  drawColumn, drawDoor, drawProp, drawCorpse, drawPickup, drawPlayer, drawMonster,
  bakeMapLayer, drawLiveTiles,
  drawCasing, drawGunIcon, drawEyeGlints, drawTitleScene, LAMP_PAL, PLAYER_H, gunLength,
} from "./art.js";

let VIEW_W = 640;
let VIEW_H = 360;

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function len(x, y) { return Math.hypot(x, y); }
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function los(map, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 6));
  for (let i = 1; i < steps; i++) {
    const x = x0 + (dx * i) / steps;
    const y = y0 + (dy * i) / steps;
    if (tileBlocksLight(map, Math.floor(x / TILE), Math.floor(y / TILE))) return false;
  }
  return true;
}

function buildSegments(map, blocks) {
  const segs = [];
  const add = (x1, y1, x2, y2) => segs.push({ x1, y1, x2, y2 });
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (!blocks(map, x, y)) continue;
      const x0 = x * TILE;
      const y0 = y * TILE;
      if (!blocks(map, x, y - 1)) add(x0, y0, x0 + TILE, y0);
      if (!blocks(map, x, y + 1)) add(x0, y0 + TILE, x0 + TILE, y0 + TILE);
      if (!blocks(map, x - 1, y)) add(x0, y0, x0, y0 + TILE);
      if (!blocks(map, x + 1, y)) add(x0 + TILE, y0, x0 + TILE, y0 + TILE);
    }
  }
  return segs;
}

function nearbySegs(segs, x, y, range) {
  const r = range + 56;
  const out = [];
  for (const s of segs) {
    const mx = (s.x1 + s.x2) * 0.5;
    const my = (s.y1 + s.y2) * 0.5;
    if (Math.abs(mx - x) <= r && Math.abs(my - y) <= r) out.push(s);
  }
  return out;
}

function raycast(ox, oy, angle, maxDist, segs) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = maxDist;
  for (const s of segs) {
    const ex = s.x2 - s.x1;
    const ey = s.y2 - s.y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-8) continue;
    const sx = s.x1 - ox;
    const sy = s.y1 - oy;
    const t = (sx * ey - sy * ex) / den;
    const u = (sx * dy - sy * dx) / den;
    if (t > 0.5 && t < best && u >= 0 && u <= 1) best = t;
  }
  return { x: ox + dx * best, y: oy + dy * best, d: best };
}

function visibility(ox, oy, aim, half, range, segs) {
  const angles = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) angles.push(aim - half + (half * 2 * i) / steps);
  for (const s of segs) {
    for (const p of [[s.x1, s.y1], [s.x2, s.y2]]) {
      const a = Math.atan2(p[1] - oy, p[0] - ox);
      if (Math.abs(angDiff(a, aim)) <= half + 0.02) angles.push(a - 0.0008, a, a + 0.0008);
    }
  }
  angles.sort((a, b) => a - b);
  const pts = [];
  let prev = null;
  for (const a of angles) {
    if (a < aim - half - 0.001 || a > aim + half + 0.001) continue;
    if (prev !== null && Math.abs(a - prev) < 0.0004) continue;
    prev = a;
    pts.push(raycast(ox, oy, a, range, segs));
  }
  return pts;
}

function monsterHeight(m) {
  if (m.type === "brute") return 118;
  if (m.type === "stalker") return m.ceil ? 32 : 46;
  return 68;
}

function propBox(p) {
  if (p.kind !== "crate" && p.kind !== "locker" && p.kind !== "cryo") return null;
  const hw = p.kind === "crate" ? 14 : 12;
  const h = p.kind === "crate" ? 24 : p.kind === "locker" ? 44 : 52;
  return { x0: p.x - hw, x1: p.x + hw, y0: p.y - h, y1: p.y };
}

function rayCircle(ox, oy, dx, dy, cx, cy, r, maxD) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = fx * dx + fy * dy;
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t < 0.4 || t > maxD) return null;
  return t;
}

export function createGame(canvas, audio, getSave, persist) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const light = document.createElement("canvas");
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lctx = light.getContext("2d");

  const keys = new Set();
  const input = {
    mx: 0, my: 0, aimX: 0, aimY: 0,
    fire: false, fireQueued: false, reload: false, interact: false, light: false, med: false, swap: false, sprint: false, crouch: false,
    touch: false, mouseWorld: null,
  };

  let mode = "menu";
  let hudT = 0;
  let map = null;
  let segs = [];
  let lightSegs = [];
  let player = null;
  let monsters = [];
  let particles = [];
  let decals = [];
  let casings = [];
  let smoke = [];
  let dust = [];
  let cam = { x: 0, y: 0 };
  let time = 0;
  let shake = 0;
  let muzzle = 0;
  let toastT = 0;
  let prompt = "";
  let objectiveDone = false;
  let carried = { key: false, cell: false, med: 0 };
  let runScrap = 0;
  let fps = 60;
  let fpsAcc = 0;
  let fpsFrames = 0;
  let footT = 0;
  let currentDeck = 1;
  let attract = 0;
  let showcaseHold = 0;
  let fullLight = false;
  let lightFlicker = 0;
  let proxT = 0;
  let zoom = 1;
  let closeup = 0;
  let dying = 0;
  let camFocusX = null;
  let mapLayer = null;
  let grain = null;

  const ui = {
    hud: document.getElementById("hud"),
    toast: document.getElementById("toast"),
    prompt: document.getElementById("prompt"),
    hp: document.getElementById("hp-fill"),
    stam: document.getElementById("stam-fill"),
    deck: document.getElementById("deck-name"),
    objective: document.getElementById("objective"),
    weapon: document.getElementById("weapon-name"),
    ammo: document.getElementById("ammo-read"),
    scrap: document.getElementById("scrap-read"),
    kit: document.getElementById("kit-read"),
    bat: document.getElementById("bat-fill"),
    arm: document.getElementById("arm-fill"),
    o2: document.getElementById("o2-read"),
    hpRead: document.getElementById("hp-read"),
    armRead: document.getElementById("arm-read"),
    batRead: document.getElementById("bat-read"),
    magPips: document.getElementById("mag-pips"),
    reloadWrap: document.getElementById("reload-wrap"),
    reloadFill: document.getElementById("reload-fill"),
    gunIcon: document.getElementById("gun-icon"),
    ecg: document.getElementById("ecg"),
  };

  function save() { return getSave(); }
  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove("hidden");
    toastT = 2.2;
  }
  function maxHp() { return 100 + save().upgrades.armor * 18; }
  function medCap() { return 1 + save().upgrades.meds; }
  function lampRange() { return 250 + save().upgrades.lamp * 18; }
  function lampHalf() { return 0.34 + save().upgrades.lamp * 0.015; }
  function bodyH() { return player && player.crouch ? 40 : 60; }
  function viewZoom() {
    if (closeup > 0) return closeup;
    return (VIEW_H * 0.12) / PLAYER_H;
  }
  function resizeView(w, h) {
    VIEW_W = Math.max(160, w | 0);
    VIEW_H = Math.max(120, h | 0);
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    light.width = VIEW_W;
    light.height = VIEW_H;
    ctx.imageSmoothingEnabled = false;
    lctx.imageSmoothingEnabled = false;
    grain = null;
    zoom = viewZoom();
  }
  function reloadScale() { return 1 - save().upgrades.handling * 0.12; }
  function dmgScale() { return 1 + save().upgrades.power * 0.16; }

  function rebuildSegs() {
    segs = buildSegments(map, tileSolid);
    lightSegs = buildSegments(map, tileBlocksLight);
    for (const p of map.props) {
      const box = propBox(p);
      if (!box) continue;
      const add = (list) => {
        list.push({ x1: box.x0, y1: box.y0, x2: box.x1, y2: box.y0 });
        list.push({ x1: box.x0, y1: box.y1, x2: box.x1, y2: box.y1 });
        list.push({ x1: box.x0, y1: box.y0, x2: box.x0, y2: box.y1 });
        list.push({ x1: box.x1, y1: box.y0, x2: box.x1, y2: box.y1 });
      };
      add(segs);
      add(lightSegs);
    }
  }

  function gunState(id) {
    const g = GUNS[id];
    return { id, mag: g.mag, reserve: g.reserve, cool: 0, reloading: 0, reloadStage: 0 };
  }

  function startDeck(id, showcase = false) {
    currentDeck = id;
    map = cloneDeck(id);
    rebuildSegs();
    mapLayer = bakeMapLayer(map);
    const s = save();
    const hp = maxHp();
    player = {
      x: map.spawn.x,
      y: map.spawn.y,
      vx: 0,
      vy: 0,
      face: 1,
      aim: 0,
      hp,
      maxHp: hp,
      stam: 100,
      walk: 0,
      moving: false,
      backpedal: false,
      onGround: true,
      climbing: false,
      recoil: 0,
      hurt: 0,
      lamp: true,
      lampBat: 100,
      crouch: false,
      crumple: 0,
      gun: s.equipped,
      guns: {},
      gunTuck: 0,
    };
    for (const gid of s.owned) player.guns[gid] = gunState(gid);
    if (!player.guns[player.gun]) player.gun = "pistol";
    monsters = map.monsters.map((m, i) => ({
      ...m,
      id: i,
      hp: m.type === "brute" ? 180 : m.type === "stalker" ? 36 : 52,
      maxHp: m.type === "brute" ? 180 : m.type === "stalker" ? 36 : 52,
      face: -1,
      walk: Math.random() * 6,
      state: "idle",
      dead: false,
      stagger: 0,
      bleed: 0,
      attack: 0,
      frozen: false,
      eyesLit: false,
      seenBeam: false,
      hitch: 0,
      pool: 0,
      crumple: 0,
      limbHurt: 0,
      gunTuck: 0,
    }));
    for (const m of monsters) {
      const dx = m.x - map.spawn.x;
      if (Math.abs(dx) < 240 && Math.abs((m.ceil ? map.spawn.y : m.y) - map.spawn.y) < 90) {
        const dir = dx >= 0 ? 1 : -1;
        const nx = clamp(map.spawn.x + dir * 300, 48, map.pxW - 48);
        m.x = nx;
        if (!m.ceil) m.y = floorYAt(m.x, map.spawn.y);
      }
    }
    particles = [];
    closeup = 0;
    camFocusX = null;
    dying = 0;
    decals = [];
    casings = [];
    smoke = [];
    dust = [];
    showcaseHold = 0;
    fullLight = false;
    lightFlicker = 0;
    map.corpses.forEach((c) => {
      decals.push({ kind: "floor", x: c.x, y: c.y - 2, w: 32, h: 4, a: 0.8 });
      decals.push({ kind: "wall", x: c.x + 12, y: c.y - 36, w: 4, h: 24, a: 0.7 });
    });
    objectiveDone = false;
    carried = { key: false, cell: false, med: Math.min(1, medCap()) };
    runScrap = 0;
    mode = "play";
    document.getElementById("screen-title").classList.add("hidden");
    document.getElementById("screen-decks").classList.add("hidden");
    document.getElementById("screen-armory").classList.add("hidden");
    document.getElementById("screen-pause").classList.add("hidden");
    document.getElementById("screen-dead").classList.add("hidden");
    document.getElementById("screen-clear").classList.add("hidden");
    ui.hud.classList.remove("hidden");
    document.getElementById("btn-pause").classList.remove("hidden");
    document.getElementById("touch").classList.toggle("hidden", !input.touch);
    if (!s.seenHelp) {
      toast("SLOW AND QUIET. CHECK EVERY DOOR.");
      s.seenHelp = true;
      persist();
    }
    if (showcase) stageShowcase();
    syncHud();
  }

  function floorYAt(x, fromY) {
    const tx = Math.floor(x / TILE);
    let ty = Math.floor(fromY / TILE);
    for (let y = Math.max(0, ty); y < map.h; y++) {
      if (tileAt(map, tx, y) === T.FLOOR) return y * TILE;
    }
    return map.pxH - TILE;
  }

  function stageShowcase() {
    const floor = floorYAt(10 * TILE, 0);
    player.x = 8 * TILE;
    player.y = floor;
    player.face = 1;
    player.aim = -0.02;
    player.lamp = true;
    player.gun = player.guns.carbine ? "carbine" : player.gun;
    const husk = monsters.find((m) => m.type === "crew") || monsters[0];
    if (husk) {
      husk.x = player.x + 214;
      husk.y = floor;
      husk.face = -1;
      husk.hp = Math.round(husk.maxHp * 0.46);
      husk.bleed = 3;
      husk.eyesLit = true;
    }
    const stalk = monsters.find((m) => m.type === "stalker");
    if (stalk) {
      stalk.x = player.x + 318;
      stalk.y = floor;
      stalk.ceil = false;
      stalk.face = -1;
      stalk.frozen = true;
      stalk.eyesLit = true;
    }
    decals.push({ kind: "floor", x: player.x + 56, y: floor - 2, w: 44, h: 6, a: 0.9 });
    decals.push({ kind: "wall", x: player.x + 80, y: floor - 60, w: 6, h: 40, a: 0.85 });
    decals.push({ kind: "floor", x: player.x + 104, y: floor - 2, w: 32, h: 4, a: 0.75 });
    casings.push({ x: player.x + 20, y: floor - 4, vx: 0, vy: 0, kind: "brass", life: 20, grounded: true });
    casings.push({ x: player.x + 32, y: floor - 4, vx: 0, vy: 0, kind: "brass", life: 20, grounded: true });
    const lurker = monsters.find((m) => m.ceil);
    if (lurker) {
      lurker.x = player.x + 168;
      lurker.face = -1;
      lurker.eyesLit = true;
    }
    monsters = monsters.filter((m) => m === husk || m === stalk || m === lurker);
    showcaseHold = 20;
    ui.toast.classList.add("hidden");
    toastT = 0;
    syncHud();
  }

  function stageMedbay() {
    startDeck(2, false);
    const floor = floorYAt(26 * TILE, 0);
    player.x = 25 * TILE;
    player.y = floor;
    player.face = 1;
    player.aim = -0.04;
    player.lamp = true;
    for (const seal of map.seals) {
      if (seal.locked) continue;
      seal.open = true;
      seal.breach = 0;
      for (const tile of seal.tiles) tile.open = true;
    }
    rebuildSegs();
    showcaseHold = 4;
    ui.toast.classList.add("hidden");
    toastT = 0;
    syncHud();
  }

  function stageLineup() {
    startDeck(1, false);
    const floor = floorYAt(8 * TILE, 0);
    player.x = 6 * TILE;
    player.y = floor;
    player.face = 1;
    player.aim = -0.04;
    player.lamp = true;
    player.gun = "carbine";
    if (!player.guns.carbine) player.guns.carbine = gunState("carbine");
    const spots = [
      { type: "crew", x: player.x + 140 },
      { type: "stalker", x: player.x + 260 },
      { type: "brute", x: player.x + 400 },
    ];
    monsters = spots.map((s, i) => ({
      type: s.type,
      x: s.x,
      y: floor,
      ceil: false,
      id: i,
      hp: s.type === "brute" ? 180 : s.type === "stalker" ? 36 : 52,
      maxHp: s.type === "brute" ? 180 : s.type === "stalker" ? 36 : 52,
      face: -1,
      walk: 0.4,
      state: "idle",
      dead: false,
      stagger: 0,
      bleed: 0,
      attack: 0,
      frozen: s.type === "stalker",
      eyesLit: true,
      seenBeam: true,
      hitch: 0,
      pool: 0,
    }));
    decals.push({ kind: "floor", x: player.x + 72, y: floor - 2, w: 56, h: 4, a: 0.85 });
    decals.push({ kind: "wall", x: player.x + 96, y: floor - 72, w: 4, h: 44, a: 0.8 });
    showcaseHold = 8;
    ui.toast.classList.add("hidden");
    toastT = 0;
    syncHud();
  }

  function stageBrute() {
    startDeck(3, false);
    const floor = floorYAt(24 * TILE, 14 * TILE);
    player.x = 22 * TILE;
    player.y = floor;
    player.face = 1;
    player.aim = -0.02;
    player.lamp = true;
    const brute = monsters.find((m) => m.type === "brute");
    if (brute) {
      brute.x = player.x + 192;
      brute.y = floor;
      brute.face = -1;
      brute.eyesLit = true;
    }
    showcaseHold = 4;
    ui.toast.classList.add("hidden");
    toastT = 0;
    syncHud();
  }

  function ownedGuns() { return save().owned.filter((id) => player.guns[id]); }

  function swapGun() {
    const list = ownedGuns();
    const i = list.indexOf(player.gun);
    player.gun = list[(i + 1) % list.length];
    audio.ui();
    syncHud();
  }

  function tryReload() {
    const gs = player.guns[player.gun];
    const def = GUNS[player.gun];
    if (!gs || gs.reloading > 0 || gs.mag >= def.mag || gs.reserve <= 0) return;
    gs.reloading = def.reload * reloadScale();
    gs.reloadStage = 0;
    audio.reload(0);
  }

  function chest() {
    return { x: player.x, y: player.y - (player.crouch ? 28 : 42) };
  }

  function lampOrigin() {
    const len = gunLength(player.gun) * 0.62;
    const tuck = player.gunTuck || 0;
    const reach = (10 + len) * (1 - tuck * 0.55);
    return {
      x: player.x + Math.cos(player.aim) * reach - Math.sin(player.aim) * 3,
      y: player.y - (player.crouch ? 30 : 40) + Math.sin(player.aim) * reach + Math.cos(player.aim) * 3,
    };
  }

  function pointBlocked(x, y) {
    if (tileSolid(map, Math.floor(x / TILE), Math.floor(y / TILE))) return true;
    for (const p of map.props) {
      const box = propBox(p);
      if (box && x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) return true;
    }
    return false;
  }

  function updateGunTuck() {
    const chestY = player.y - (player.crouch ? 28 : 42);
    const reach = gunLength(player.gun) + 10;
    let free = reach;
    for (let d = 8; d <= reach; d += 2) {
      const x = player.x + Math.cos(player.aim) * d;
      const y = chestY + Math.sin(player.aim) * d;
      if (pointBlocked(x, y)) {
        free = Math.max(6, d - 3);
        break;
      }
    }
    const want = clamp(1 - free / reach, 0, 0.78);
    player.gunTuck += (want - (player.gunTuck || 0)) * 0.45;
  }

  function monsterColliders(m) {
    const face = m.face || 1;
    if (m.type === "brute") {
      return [
        { part: "head", x: m.x + face * 3, y: m.y - 78, r: 13 },
        { part: "torso", x: m.x, y: m.y - 50, r: 24 },
        { part: "limb", x: m.x + face * 30, y: m.y - 26, r: 13 },
        { part: "limb", x: m.x - face * 20, y: m.y - 42, r: 11 },
        { part: "limb", x: m.x - face * 6, y: m.y - 16, r: 12 },
        { part: "limb", x: m.x + face * 14, y: m.y - 16, r: 12 },
      ];
    }
    if (m.type === "stalker") {
      const bodyY = m.ceil ? m.y + 16 : m.y - 28;
      return [
        { part: "head", x: m.x + face * 26, y: bodyY - 1, r: 9 },
        { part: "torso", x: m.x - face * 2, y: bodyY, r: 16 },
        { part: "limb", x: m.x - face * 16, y: m.ceil ? m.y + 8 : m.y - 10, r: 8 },
        { part: "limb", x: m.x + face * 8, y: m.ceil ? m.y + 8 : m.y - 10, r: 8 },
        { part: "limb", x: m.x - face * 4, y: m.ceil ? m.y + 4 : m.y - 6, r: 7 },
      ];
    }
    return [
      { part: "head", x: m.x + face * 16, y: m.y - 56, r: 10 },
      { part: "torso", x: m.x + face * 2, y: m.y - 36, r: 14 },
      { part: "limb", x: m.x - face * 16, y: m.y - 28, r: 8 },
      { part: "limb", x: m.x + face * 18, y: m.y - 26, r: 8 },
      { part: "limb", x: m.x - face * 8, y: m.y - 12, r: 8 },
      { part: "limb", x: m.x + face * 10, y: m.y - 12, r: 8 },
    ];
  }

  function monsterBlocks(x, y, h) {
    for (const m of monsters) {
      if (m.dead || m.ceil) continue;
      const hw = m.type === "brute" ? 18 : m.type === "stalker" ? 16 : 11;
      if (Math.abs(x - m.x) < hw + 8 && y > m.y - monsterHeight(m) && y - h < m.y + 2) return true;
    }
    return false;
  }

  function fire() {
    const gs = player.guns[player.gun];
    const def = GUNS[player.gun];
    if (!gs || gs.reloading > 0 || gs.cool > 0) return;
    if (gs.mag <= 0) {
      audio.dry();
      tryReload();
      return;
    }
    gs.mag -= 1;
    const handling = save().upgrades.handling;
    gs.cool = def.rate * (1 - handling * 0.06);
    player.recoil = def.recoil * (1 - handling * 0.12);
    muzzle = def.id === "shotgun" || def.id === "rail" ? 0.14 : 0.1;
    shake = Math.min(10, shake + def.kick * (1 - handling * 0.1));
    player.vx -= Math.cos(player.aim) * def.kick * 16;
    audio.gun(def.id);
    const origin = lampOrigin();
    const reach = 8;
    const ox = origin.x + Math.cos(player.aim) * reach;
    const oy = origin.y + Math.sin(player.aim) * reach;
    casings.push({
      x: origin.x,
      y: origin.y + 4,
      vx: -player.face * (36 + Math.random() * 32),
      vy: -80 - Math.random() * 40,
      kind: def.id === "shotgun" ? "shell" : "brass",
      life: 22,
      grounded: false,
    });
    if (casings.length > 40) casings.shift();
    const puffs = def.id === "shotgun" || def.id === "rail" ? 4 : 3;
    for (let i = 0; i < puffs; i++) {
      smoke.push({
        x: ox, y: oy,
        vx: Math.cos(player.aim) * (20 + Math.random() * 24),
        vy: Math.sin(player.aim) * 16 - 20 - Math.random() * 12,
        life: 0.9 + Math.random() * 0.4,
        r: def.id === "shotgun" ? 6.4 : 4.4,
      });
    }
    audio.casing();
    for (let p = 0; p < def.pellets; p++) {
      const spread = (Math.random() - 0.5) * def.spread * 2;
      shootRay(ox, oy, player.aim + spread, def);
    }
    syncHud();
  }

  function shootRay(ox, oy, angle, def) {
    const hit = raycast(ox, oy, angle, def.range, nearbySegs(segs, ox, oy, def.range));
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const hits = [];
    for (const m of monsters) {
      if (m.dead) continue;
      let best = null;
      for (const part of monsterColliders(m)) {
        const d = rayCircle(ox, oy, dx, dy, part.x, part.y, part.r, hit.d);
        if (d == null) continue;
        if (!best || d < best.d) best = { m, d, x: ox + dx * d, y: oy + dy * d, part: part.part };
      }
      if (best) hits.push(best);
    }
    hits.sort((a, b) => a.d - b.d);
    let used = 0;
    for (const h of hits) {
      if (used >= def.pierce) break;
      hurtMonster(h.m, def.damage * dmgScale(), h.x, h.y, h.part);
      used++;
    }
    if (!used) {
      particles.push({ x: hit.x, y: hit.y, vx: 0, vy: 0, life: 0.12, color: "#c4b090", size: 1 });
      decals.push({ kind: "wall", x: hit.x, y: hit.y, w: 3, h: 3, a: 0.35 });
    }
  }

  function hurtMonster(m, dmg, hx, hy, part = "torso") {
    const head = part === "head";
    const limb = part === "limb";
    m.hp -= dmg * (head ? 2.35 : limb ? 0.72 : 1);
    m.stagger = head ? (m.type === "brute" ? 0.42 : 0.7) : limb ? 0.38 : (m.type === "brute" ? 0.18 : 0.3);
    m.bleed = limb ? 4.2 : head ? 3.4 : 2.6;
    if (limb) m.limbHurt = 2.8;
    m.frozen = false;
    m.state = "chase";
    const bits = head ? 20 : limb ? 14 : 12;
    for (let i = 0; i < bits; i++) {
      particles.push({
        x: hx, y: hy,
        vx: (Math.random() - 0.5) * (head ? 140 : 100),
        vy: -40 - Math.random() * (head ? 110 : 80),
        life: 0.3 + Math.random() * 0.25,
        color: i % 3 ? "#6a1010" : "#3a0808",
        size: head && i % 4 === 0 ? 2 : 1,
      });
    }
    decals.push({ kind: "wall", x: m.x + m.face * 8, y: hy, w: 6, h: 16 + Math.random() * 16, a: 0.85 });
    decals.push({ kind: "floor", x: m.x, y: (m.ceil ? floorYAt(m.x, m.y) : m.y) - 2, w: 20, h: 4, a: 0.8 });
    if (m.hp <= 0) {
      m.dead = true;
      m.hp = 0;
      m.crumple = 0.01;
      decals.push({ kind: "floor", x: m.x, y: floorYAt(m.x, m.y) - 2, w: 16, h: 4, a: 0.9, pool: true, r: 12 });
    }
  }

  function hurtPlayer(dmg) {
    if (showcaseHold > 0) return;
    if (player.hurt > 0.4) return;
    player.hp -= dmg;
    player.hurt = 0.55;
    shake = Math.min(12, shake + 6);
    audio.hurt();
    if (player.hp <= 0) {
      player.hp = 0;
      player.crumple = 0.01;
      dying = 0.85;
      mode = "dying";
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    }
  }

  function solidBox(x, y, hw, h) {
    const x0 = Math.floor((x - hw) / TILE);
    const x1 = Math.floor((x + hw) / TILE);
    const y0 = Math.floor((y - h) / TILE);
    const y1 = Math.floor((y - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tileSolid(map, tx, ty)) return true;
      }
    }
    for (const p of map.props) {
      const box = propBox(p);
      if (!box) continue;
      if (x + hw > box.x0 && x - hw < box.x1 && y > box.y0 && y - h < box.y1) return true;
    }
    return false;
  }

  function onLadder() {
    const tx = Math.floor(player.x / TILE);
    const y0 = Math.floor((player.y - 44) / TILE);
    const y1 = Math.floor((player.y - 4) / TILE);
    for (let ty = y0; ty <= y1 + 1; ty++) {
      if (tileAt(map, tx, ty) === T.LADDER || tileAt(map, tx, ty + 1) === T.LADDER) return true;
    }
    return false;
  }

  function updatePlayer(dt) {
    const left = keys.has("KeyA") || keys.has("ArrowLeft") || input.mx < -0.28;
    const right = keys.has("KeyD") || keys.has("ArrowRight") || input.mx > 0.28;
    const climbUp = keys.has("KeyW") || keys.has("ArrowUp") || input.my < -0.4;
    const climbDown = keys.has("KeyS") || keys.has("ArrowDown") || input.my > 0.4;
    const wantCrouch = !onLadder() && (keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyC") || input.crouch);
    player.crouch = !!wantCrouch && player.onGround;
    player.climbing = onLadder() && (climbUp || climbDown || player.climbing && Math.abs(input.my) > 0.2);

    let ix = 0;
    if (left) ix -= 1;
    if (right) ix += 1;
    const sprint = (keys.has("ShiftLeft") || keys.has("ShiftRight") || input.sprint) && player.stam > 1 && ix !== 0 && !player.climbing;
    player.backpedal = ix !== 0 && Math.sign(ix) !== player.face;
    let speed = player.backpedal ? 30 : 48;
    if (player.crouch) speed = 26;
    if (sprint && !player.crouch) speed = 78;
    if (player.hp < player.maxHp * 0.38) speed *= 0.72;
    const target = ix * speed;
    player.vx += (target - player.vx) * Math.min(1, dt * (player.onGround ? 8 : 3));
    if (ix === 0) player.vx *= Math.max(0, 1 - dt * 10);

    if (player.climbing) {
      player.vy = (climbDown ? 1 : climbUp ? -1 : 0) * 42;
      player.onGround = false;
    } else {
      player.vy += 1040 * dt;
      if (player.vy > 440) player.vy = 440;
    }

    const nx = player.x + player.vx * dt;
    if (!solidBox(nx, player.y, 8, bodyH()) && !monsterBlocks(nx, player.y, bodyH())) player.x = nx;
    else player.vx = 0;

    const ny = player.y + player.vy * dt;
    if (player.vy >= 0 && !player.climbing) {
      const foot = floorYAt(player.x, player.y - 8);
      if (ny >= foot && player.y <= foot + 4) {
        player.y = foot;
        player.vy = 0;
        player.onGround = true;
      } else if (!solidBox(player.x, ny, 8, bodyH())) {
        player.y = ny;
        player.onGround = false;
      } else {
        player.vy = 0;
      }
    } else if (!solidBox(player.x, ny, 8, bodyH())) {
      player.y = ny;
    } else player.vy = 0;

    player.x = clamp(player.x, 24, map.pxW - 24);
    player.moving = Math.abs(player.vx) > 8 || player.climbing;
    if (player.moving) {
      player.walk += dt * (sprint ? 11 : player.backpedal ? 6 : 8) * (player.hp < player.maxHp * 0.38 ? 0.7 : 1);
      footT -= dt;
      if (footT <= 0 && player.onGround) {
        footT = sprint ? 0.28 : 0.42;
        audio.footstep(true, player.hp < player.maxHp * 0.38);
      }
    }
    if (sprint) player.stam = Math.max(0, player.stam - dt * 28);
    else player.stam = Math.min(100, player.stam + dt * 16);
    if (player.lamp) {
      player.lampBat = Math.max(0, player.lampBat - dt * 1.15);
      if (player.lampBat <= 0) player.lamp = false;
    } else player.lampBat = Math.min(100, player.lampBat + dt * 0.35);

    // aim
    if (showcaseHold > 0) {
      // staged poses keep the authored aim so screenshots can show head and gun tracking
    } else if (input.touch && (Math.abs(input.aimX) > 0.2 || Math.abs(input.aimY) > 0.2)) {
      player.aim = Math.atan2(input.aimY, input.aimX);
    } else if (input.mouseWorld) {
      player.aim = Math.atan2(input.mouseWorld.y - (player.y - (player.crouch ? 28 : 42)), input.mouseWorld.x - player.x);
    }
    if (Math.cos(player.aim) < -0.05) player.face = -1;
    else if (Math.cos(player.aim) > 0.05) player.face = 1;
    updateGunTuck();

    player.recoil = Math.max(0, player.recoil - dt * 10);
    player.hurt = Math.max(0, player.hurt - dt);
    for (const gs of Object.values(player.guns)) {
      gs.cool = Math.max(0, gs.cool - dt);
      if (gs.reloading > 0) {
        const prev = gs.reloading;
        gs.reloading -= dt;
        if (prev > gs.reloading + 0.4 && gs.reloadStage < 2) {
          gs.reloadStage++;
          audio.reload(gs.reloadStage);
        }
        if (gs.reloading <= 0) {
          const def = GUNS[gs.id];
          const need = def.mag - gs.mag;
          const take = Math.min(need, gs.reserve);
          gs.mag += take;
          gs.reserve -= take;
          gs.reloading = 0;
          audio.reload(2);
        }
      }
    }

    if (input.fire || input.fireQueued || keys.has("Space")) fire();
    input.fireQueued = false;
    if (input.reload || keys.has("KeyR")) { input.reload = false; keys.delete("KeyR"); tryReload(); }
    if (input.light || keys.has("KeyF")) {
      input.light = false; keys.delete("KeyF");
      if (!player.lamp && player.lampBat <= 1) toast("LAMP BATTERY DEAD");
      else player.lamp = !player.lamp;
    }
    if (input.swap || keys.has("KeyQ")) { input.swap = false; keys.delete("KeyQ"); swapGun(); }
    if (input.med || keys.has("KeyH")) {
      input.med = false; keys.delete("KeyH");
      if (carried.med > 0 && player.hp < player.maxHp) {
        carried.med--;
        player.hp = Math.min(player.maxHp, player.hp + 36);
        audio.pickup();
      }
    }
    if (input.interact || keys.has("KeyE") || ((keys.has("KeyW") || keys.has("ArrowUp")) && !onLadder())) {
      input.interact = false;
      keys.delete("KeyE");
      if (!onLadder()) {
        keys.delete("KeyW");
        keys.delete("ArrowUp");
      }
      interact();
    } else input.interact = false;

    updatePrompt();
  }

  function nearestInteract() {
    let best = null;
    let bestD = 28;
    const consider = (x, y, kind, ref) => {
      const d = len(player.x - x, (player.y - 14) - y);
      if (d < bestD) { bestD = d; best = { kind, ref, x, y }; }
    };
    for (const seal of map.seals) consider(seal.tx * TILE + 16, player.y - 32, "door", seal);
    for (const p of map.pickups) if (!p.taken) consider(p.x, p.y, "pickup", p);
    for (const n of map.notes) consider(n.x, n.y, "note", n);
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (map.tiles[y][x] === T.EXIT) consider(x * TILE + 16, y * TILE + 16, "exit", null);
      }
    }
    return best;
  }

  function updatePrompt() {
    prompt = "";
    const it = nearestInteract();
    if (!it) return;
    if (it.kind === "door") prompt = it.ref.locked ? "E / USE  ·  LOCKED SEAL" : it.ref.open ? "" : "E / USE  ·  BREACH DOOR";
    else if (it.kind === "pickup") prompt = it.ref.kind === "crate" || it.ref.kind === "locker" ? "E / USE  ·  SEARCH" : "E / USE  ·  TAKE";
    else if (it.kind === "note") prompt = "E / USE  ·  READ CONSOLE";
    else if (it.kind === "exit") prompt = objectiveDone ? "E / USE  ·  EXTRACT" : "EXTRACTION SEALED";
    if (onLadder()) prompt = prompt || "W/S  ·  CLIMB LADDER";
  }

  function takePickup(p) {
    if (p.taken) return;
    if (p.kind === "crate" || p.kind === "locker") {
      p.taken = true;
      if (p.loot === "ammo") {
        const gs = player.guns[player.gun];
        gs.reserve += 6;
        toast("SEARCHED  ·  AMMUNITION");
      } else if (p.loot === "med" && carried.med < medCap()) {
        carried.med++;
        toast("SEARCHED  ·  MEDKIT");
      } else {
        save().scrap += 8;
        runScrap += 8;
        persist();
        toast("SEARCHED  ·  SCRAP");
      }
      audio.pickup();
      return;
    }
    p.taken = true;
    if (p.kind === "key") { carried.key = true; objectiveDone = map.need === "key"; toast("DOCKING KEYCARD"); }
    else if (p.kind === "cell") { carried.cell = true; objectiveDone = map.need === "cell"; toast("POWER CELL"); }
    else if (p.kind === "ammo") { player.guns[player.gun].reserve += 8; toast("AMMUNITION"); }
    else if (p.kind === "med") { carried.med = Math.min(medCap(), carried.med + 1); toast("MEDKIT"); }
    else if (p.kind === "scrap") { save().scrap += p.amount || 10; runScrap += p.amount || 10; persist(); toast("SCRAP"); }
    audio.pickup();
  }

  function interact() {
    const it = nearestInteract();
    if (!it) return;
    if (it.kind === "door") {
      const seal = it.ref;
      if (seal.open) return;
      if (seal.locked) {
        const has = map.need === "cell" ? carried.cell : carried.key;
        if (!has) {
          toast(map.need === "cell" ? "QUARANTINE SEAL NEEDS A POWER CELL" : "AIRLOCK NEEDS A KEYCARD");
          audio.dry();
          return;
        }
        seal.locked = false;
        objectiveDone = true;
        toast("SEAL RELEASED");
      }
      seal.breach = 0.55;
      audio.door();
      toast("BREACHING");
    } else if (it.kind === "pickup") takePickup(it.ref);
    else if (it.kind === "note") toast(it.ref.text);
    else if (it.kind === "exit") {
      if (!objectiveDone) {
        toast("EXTRACTION LOCKED UNTIL THE DECK OBJECTIVE IS DONE");
        return;
      }
      completeDeck();
    }
  }

  function completeDeck() {
    const s = save();
    if (!s.cleared.includes(currentDeck)) s.cleared.push(currentDeck);
    const next = currentDeck + 1;
    if (next <= 3 && !s.unlocked.includes(next)) s.unlocked.push(next);
    s.scrap += 20;
    persist();
    mode = "clear";
    document.getElementById("clear-copy").textContent = `${map.name} secured. Scrap banked. ${next <= 3 ? "Next deck unlocked." : "All decks walked."}`;
    document.getElementById("screen-clear").classList.remove("hidden");
    ui.hud.classList.add("hidden");
    document.getElementById("btn-pause").classList.add("hidden");
    document.getElementById("touch").classList.add("hidden");
  }

  function updateDoors(dt) {
    let changed = false;
    for (const seal of map.seals) {
      if (seal.breach > 0) {
        seal.breach -= dt;
        if (seal.breach <= 0) {
          seal.open = true;
          for (const d of seal.tiles) d.open = true;
          changed = true;
        }
      }
    }
    if (changed) rebuildSegs();
  }

  function inBeam(m) {
    if (!player.lamp) return false;
    const c = lampOrigin();
    const tx = m.x;
    const ty = m.ceil ? m.y + 12 : m.y - monsterHeight(m) * 0.5;
    const d = len(tx - c.x, ty - c.y);
    if (d > lampRange()) return false;
    const a = Math.atan2(ty - c.y, tx - c.x);
    if (Math.abs(angDiff(a, player.aim)) > lampHalf()) return false;
    return los(map, c.x, c.y, tx, ty);
  }

  function updateMonsters(dt) {
    proxT -= dt;
    for (const m of monsters) {
      if (m.dead) {
        const floor = floorYAt(m.x, m.y);
        const pool = decals.find((d) => d.pool && Math.abs(d.x - m.x) < 3);
        if (pool && pool.w < 44) { pool.w += dt * 12; pool.h = Math.min(8, pool.h + dt * 2); }
        m.y = floor;
        m.crumple = Math.min(1, (m.crumple || 0) + dt * 1.6);
        continue;
      }
      m.stagger = Math.max(0, m.stagger - dt);
      m.limbHurt = Math.max(0, (m.limbHurt || 0) - dt);
      if (m.bleed > 0) {
        m.bleed -= dt;
        if (Math.random() < dt * 5) {
          const limbX = m.x + (m.limbHurt > 0 ? m.face * 12 : 0);
          decals.push({ kind: "floor", x: limbX, y: floorYAt(m.x, m.y) - 2, w: 6, h: 2, a: 0.7 });
        }
      }
      const sameLevel = Math.abs((m.ceil ? floorYAt(m.x, m.y) : m.y) - player.y) < 48;
      const dist = Math.abs(player.x - m.x);
      const lit = inBeam(m);
      m.eyesLit = m.type === "stalker" ? (lit || dist < 70) : lit;
      if (lit && !m.seenBeam) {
        m.seenBeam = true;
        m.hitch = m.type === "crew" ? 0.34 : 0;
        audio.sting();
      }
      if (m.hitch > 0) m.hitch -= dt;
      if (proxT <= 0 && dist < 180 && sameLevel) {
        if (m.type === "crew") audio.wetBreath(dist);
        else if (m.type === "stalker") audio.ventScrape(dist);
        else audio.stalk("brute", dist);
        proxT = 1.6;
      }

      const wounded = m.hp < m.maxHp * 0.5;
      let speed = m.type === "brute" ? 26 : m.type === "stalker" ? 24 : 32;
      if (wounded) speed *= m.type === "crew" ? 0.58 : 0.74;
      if (m.stagger > 0) speed *= 0.12;
      if (m.limbHurt > 0) speed *= 0.58;

      // skitterer freezes at the edge of the beam, then scuttles
      if (m.type === "stalker" && lit && dist > 48 && dist < 140 && m.state !== "chase") {
        m.frozen = true;
        m.face = player.x < m.x ? -1 : 1;
      } else if (m.type === "stalker" && m.frozen && (!lit || dist < 46)) {
        m.frozen = false;
        m.state = "chase";
        speed = 92;
      } else m.frozen = false;

      const sees = sameLevel && dist < 200 && los(map, m.x, m.y - 12, player.x, player.y - 20);
      if ((sees && (lit || dist < 92 || muzzle > 0)) || m.state === "chase") {
        m.state = "chase";
        if (!m.frozen && !(m.hitch > 0)) {
          const dir = player.x < m.x ? -1 : 1;
          m.face = dir;
          const step = speed * dt * (m.type === "stalker" && m.state === "chase" && dist < 140 ? 1.8 : 1);
          const nx = m.x + dir * step;
          const hw = m.type === "brute" ? 16 : m.type === "stalker" ? 14 : 10;
          const blockedTile = tileSolid(map, Math.floor((nx + dir * hw) / TILE), Math.floor((m.y - 10) / TILE));
          const blockedProp = solidBox(nx, m.ceil ? m.y + monsterHeight(m) : m.y, hw, m.ceil ? 8 : monsterHeight(m));
          const blockedPlayer = !m.ceil && Math.abs(nx - player.x) < hw + 8 && Math.abs(m.y - player.y) < 36;
          let blockedMate = false;
          for (const o of monsters) {
            if (o === m || o.dead || !!o.ceil !== !!m.ceil) continue;
            if (Math.abs(nx - o.x) < hw + 10 && Math.abs(m.y - o.y) < 28) blockedMate = true;
          }
          if (!blockedTile && !blockedProp && !blockedPlayer && !blockedMate) m.x = nx;
          m.walk += dt * (m.type === "brute" ? 4.2 : m.type === "stalker" ? 12 : wounded ? 4 : 7);
          if (m.type === "brute" && Math.sin(m.walk) > 0.96) {
            shake = Math.min(10, shake + 3.2);
            lightFlicker = 0.18;
            audio.footstep(true, true);
          }
        }
      } else {
        m.walk += dt * 1.4;
      }

      if (m.ceil) m.y = Math.floor(m.y / TILE) * TILE + 4;
      else m.y = floorYAt(m.x, m.y - 4);

      m.attack -= dt;
      const reach = m.type === "brute" ? 22 : m.type === "stalker" ? 18 : 16;
      if (sameLevel && dist < reach && m.attack <= 0 && m.stagger <= 0 && !m.frozen && !(m.hitch > 0)) {
        m.attack = (m.type === "brute" ? 1.2 : 0.9) * (m.limbHurt > 0 ? 1.7 : 1);
        hurtPlayer(m.type === "brute" ? 26 : m.type === "stalker" ? 16 : 13);
        audio.rasp(m.type);
      }
    }
  }

  function updateFx(dt) {
    muzzle = Math.max(0, muzzle - dt);
    shake = Math.max(0, shake - dt * 8);
    lightFlicker = Math.max(0, lightFlicker - dt);
    toastT -= dt;
    if (toastT <= 0) ui.toast.classList.add("hidden");
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const c of casings) {
      c.life -= dt;
      if (c.grounded) continue;
      c.vy += 560 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const floor = floorYAt(c.x, c.y - 4);
      if (c.y >= floor - 4) {
        c.y = floor - 4;
        if (Math.abs(c.vy) > 60) {
          c.vy *= -0.35;
          c.vx *= 0.6;
          audio.casing();
        } else {
          c.vy = 0;
          c.vx = 0;
          c.grounded = true;
        }
      }
    }
    casings = casings.filter((c) => c.life > 0);
    for (const s of smoke) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.r += dt * 6;
    }
    smoke = smoke.filter((s) => s.life > 0);
    if (player.lamp && dust.length < 22 && Math.random() < 0.5) {
      const c = lampOrigin();
      const a = player.aim + (Math.random() - 0.5) * lampHalf();
      const d = 18 + Math.random() * lampRange() * 0.7;
      dust.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, life: 0.5 + Math.random() * 0.5 });
    }
    for (const m of dust) m.life -= dt;
    dust = dust.filter((m) => m.life > 0);
    time += dt;
    attract += dt;
  }

  function syncHud() {
    if (!player) return;
    const gs = player.guns[player.gun];
    const def = GUNS[player.gun];
    const hpPct = clamp(player.hp / player.maxHp, 0, 1);
    ui.hp.style.width = `${hpPct * 100}%`;
    ui.stam.style.width = `${player.stam}%`;
    const armPct = clamp(0.42 + save().upgrades.armor * 0.18, 0, 1);
    if (ui.arm) ui.arm.style.width = `${armPct * 100}%`;
    if (ui.bat) ui.bat.style.width = `${clamp(player.lampBat, 0, 100)}%`;
    if (ui.hpRead) ui.hpRead.textContent = String(Math.round(hpPct * 100));
    if (ui.o2) ui.o2.textContent = String(Math.round(player.stam));
    if (ui.armRead) ui.armRead.textContent = String(Math.round(armPct * 100));
    if (ui.batRead) ui.batRead.textContent = String(Math.round(player.lampBat));
    if (ui.magPips) {
      const key = player.gun + ":" + gs.mag + ":" + def.mag;
      if (ui.magPips.dataset.key !== key) {
        ui.magPips.dataset.key = key;
        let html = "";
        for (let i = 0; i < def.mag; i++) html += `<i class="${i < gs.mag ? "on" : ""}"></i>`;
        ui.magPips.innerHTML = html;
      }
    }
    ui.hud.classList.toggle("hurt", player.hurt > 0);
    ui.hud.classList.toggle("critical", hpPct < 0.38);
    ui.deck.textContent = map.name;
    ui.objective.textContent = objectiveDone ? map.exitHint : map.objective;
    ui.weapon.textContent = def.name;
    ui.ammo.textContent = gs.reloading > 0 ? "RELOADING" : `${gs.mag} / ${gs.reserve}`;
    ui.scrap.textContent = "SCRAP " + save().scrap;
    ui.kit.textContent = "MED " + carried.med;
    if (ui.gunIcon) drawGunIcon(ui.gunIcon, player.gun);
    if (ui.reloadWrap && ui.reloadFill) {
      if (gs.reloading > 0) {
        const total = def.reload * reloadScale();
        ui.reloadWrap.classList.remove("hidden");
        ui.reloadFill.style.width = `${clamp(1 - gs.reloading / total, 0, 1) * 100}%`;
      } else ui.reloadWrap.classList.add("hidden");
    }
    drawEcg(hpPct);
    if (prompt && showcaseHold <= 0) {
      ui.prompt.textContent = prompt;
      ui.prompt.classList.remove("hidden");
    } else ui.prompt.classList.add("hidden");
  }

  function drawEcg(hpPct) {
    const c = ui.ecg;
    if (!c) return;
    const g = c.getContext("2d");
    g.fillStyle = "#07110C";
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = hpPct < 0.38 ? "#C9322E" : "#68C778";
    g.beginPath();
    const beat = hpPct < 0.38 ? 7 : 4;
    for (let x = 0; x < c.width; x++) {
      const t = time * beat + x * 0.18;
      let y = 6 + Math.sin(t) * 1.2;
      const spike = (time * beat + x * 0.05) % 6;
      if (spike > 5.2) y = 2;
      else if (spike > 4.8) y = 10;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }

  function updateCamera() {
    zoom = viewZoom();
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    const worldW = VIEW_W / zoom;
    const worldH = VIEW_H / zoom;
    const focusX = camFocusX == null ? player.x : camFocusX;
    cam.x = clamp(focusX - worldW * (closeup > 0 ? 0.38 : 0.34) + sx, 0, Math.max(0, map.pxW - worldW));
    cam.y = clamp(player.y - worldH * (closeup > 0 ? 0.82 : 0.68) + sy, 0, Math.max(0, map.pxH - worldH));
  }

  function drawWorld() {
    const worldW = VIEW_W / zoom;
    const worldH = VIEW_H / zoom;
    if (mapLayer) ctx.drawImage(mapLayer, Math.round(-cam.x), Math.round(-cam.y));
    drawLiveTiles(ctx, map, cam.x, cam.y, worldW, worldH, time);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const seal of map.seals) drawDoor(ctx, seal, map, time);
    ctx.restore();
    for (const d of decals) {
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      ctx.fillStyle = `rgba(122, 35, 35, ${d.a})`;
      ctx.fillRect(Math.round(x), Math.round(y), d.w || 3, d.h || 2);
      ctx.fillStyle = "rgba(69, 19, 19, 0.85)";
      ctx.fillRect(Math.round(x + 1), Math.round(y), 1, 1);
    }
    for (const c of map.corpses) drawCorpse(ctx, { x: c.x - cam.x, y: c.y - cam.y });
    for (const p of map.props) drawProp(ctx, { ...p, x: p.x - cam.x, y: p.y - cam.y }, time);
    for (const p of map.pickups) {
      if (p.taken || p.kind === "crate" || p.kind === "locker") continue;
      drawPickup(ctx, { ...p, x: p.x - cam.x, y: p.y - cam.y }, time);
    }
    for (const c of casings) drawCasing(ctx, { ...c, x: c.x - cam.x, y: c.y - cam.y });
    for (const m of monsters) {
      if (m.dead && (m.crumple || 0) >= 1) {
        drawCorpse(ctx, { x: m.x - cam.x, y: floorYAt(m.x, m.y) - cam.y });
        continue;
      }
      drawMonster(ctx, { ...m, x: m.x - cam.x, y: m.y - cam.y }, time);
    }
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - cam.y), p.size, p.size);
    }
    drawPlayer(ctx, { ...player, x: player.x - cam.x, y: player.y - cam.y }, save(), time);
    if (muzzle > 0) {
      const c = lampOrigin();
      const mx = c.x - cam.x + Math.cos(player.aim) * 8;
      const my = c.y - cam.y + Math.sin(player.aim) * 8;
      ctx.fillStyle = "rgba(255, 236, 180, 0.95)";
      ctx.fillRect(Math.round(mx), Math.round(my), 6, 4);
      ctx.fillStyle = "rgba(255, 150, 60, 0.85)";
      ctx.fillRect(Math.round(mx + Math.cos(player.aim) * 5), Math.round(my + Math.sin(player.aim) * 5), 3, 3);
    }
    const gs = player.guns[player.gun];
    if (gs && gs.reloading > 0) {
      const total = GUNS[player.gun].reload * reloadScale();
      const pct = clamp(1 - gs.reloading / total, 0, 1);
      ctx.strokeStyle = "#c4a060";
      ctx.beginPath();
      ctx.arc(player.x - cam.x, player.y - 40 - cam.y, 22, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
    }
  }

  function punchLight(ox, oy, radius, alpha) {
    const g = lctx.createRadialGradient(ox, oy, 2, ox, oy, radius);
    g.addColorStop(0, `rgba(0,0,0,${alpha})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(ox, oy, radius, 0, Math.PI * 2);
    lctx.fill();
  }

  function drawLighting() {
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.fillStyle = fullLight ? "rgba(6, 8, 11, 0.16)" : "rgba(4, 5, 7, 0.92)";
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = "destination-out";

    const z = zoom;
    const sx = (wx) => (wx - cam.x) * z;
    const sy = (wy) => (wy - cam.y) * z;
    const c = lampOrigin();
    punchLight(sx(player.x), sy(player.y - 32), 44 * z, 0.8);
    punchLight(sx(player.x + player.face * 4), sy(player.y - 54), 20 * z, 0.5);

    for (const L of map.lights) {
      const flick = lightFlicker > 0 ? (Math.random() > 0.45 ? 0.12 : 1) : 0.45 + 0.55 * Math.abs(Math.sin(time * 1.4 + L.phase));
      const strobe = 0.2 + 0.8 * Math.abs(Math.sin(time * Math.PI * 2 * 0.35 + L.phase));
      punchLight(sx(L.x), sy(L.y), 46 * z, 0.34 * flick * strobe);
    }
    for (const n of map.notes) punchLight(sx(n.x), sy(n.y), 16 * z, 0.28);
    for (const seal of map.seals) punchLight(sx(seal.tx * TILE + 16), sy(player.y - 22), 14 * z, 0.2);

    if (muzzle > 0) punchLight(sx(c.x + Math.cos(player.aim) * 16), sy(c.y + Math.sin(player.aim) * 16), 110 * z, 0.95);

    let beamPts = null;
    if (player.lamp) {
      const ox = c.x;
      const oy = c.y;
      const pts = visibility(ox, oy, player.aim, lampHalf(), lampRange(), nearbySegs(lightSegs, ox, oy, lampRange()));
      if (pts.length > 2) {
        beamPts = pts;
        lctx.save();
        lctx.beginPath();
        lctx.moveTo(sx(ox), sy(oy));
        for (const p of pts) lctx.lineTo(sx(p.x), sy(p.y));
        lctx.closePath();
        lctx.clip();
        const g = lctx.createRadialGradient(sx(ox), sy(oy), 8, sx(ox), sy(oy), lampRange() * z);
        g.addColorStop(0, "rgba(0,0,0,1)");
        g.addColorStop(0.55, "rgba(0,0,0,0.96)");
        g.addColorStop(0.82, "rgba(0,0,0,0.7)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        lctx.fillStyle = g;
        lctx.fillRect(0, 0, VIEW_W, VIEW_H);
        lctx.restore();
      }
    }

    if (!fullLight) {
      if (!grain || grain.width !== VIEW_W || grain.height !== VIEW_H) {
        grain = document.createElement("canvas");
        grain.width = VIEW_W;
        grain.height = VIEW_H;
        const gg = grain.getContext("2d");
        const img = gg.createImageData(VIEW_W, VIEW_H);
        for (let y = 0; y < VIEW_H; y++) {
          for (let x = 0; x < VIEW_W; x++) {
            let n = (x * 374761393 + y * 668265263) | 0;
            n = (n ^ (n >>> 13)) * 1274126177;
            const h = ((n ^ (n >>> 16)) >>> 0) / 4294967296;
            if (h < 0.9) continue;
            const i = (y * VIEW_W + x) * 4;
            const warm = h > 0.975;
            img.data[i] = warm ? 168 : 10;
            img.data[i + 1] = warm ? 156 : 11;
            img.data[i + 2] = warm ? 132 : 13;
            img.data[i + 3] = warm ? 28 : 46;
          }
        }
        gg.putImageData(img, 0, 0);
      }
    }

    if (beamPts) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx(c.x), sy(c.y));
      for (const p of beamPts) ctx.lineTo(sx(p.x), sy(p.y));
      ctx.closePath();
      ctx.clip();
      const tint = LAMP_PAL[save().lampTint] || LAMP_PAL.white;
      const tg = ctx.createRadialGradient(sx(c.x), sy(c.y), 6, sx(c.x), sy(c.y), lampRange() * z);
      tg.addColorStop(0, `rgba(${tint[0]},${tint[1]},${tint[2]},0.42)`);
      tg.addColorStop(0.55, `rgba(${tint[0]},${tint[1]},${tint[2]},0.2)`);
      tg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = tg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      for (const speck of dust) {
        ctx.fillStyle = "rgba(216, 206, 186, 0.38)";
        ctx.fillRect(Math.round(sx(speck.x)), Math.round(sy(speck.y)), 1, 1);
      }
      ctx.restore();
    }

    lctx.globalCompositeOperation = "source-over";
    ctx.drawImage(light, 0, 0);
    if (!fullLight && grain) {
      ctx.drawImage(grain, 0, 0);
      for (let i = 0; i < 36; i++) {
        const gx = (i * 47 + Math.floor(time * 11) + (i % 5) * 13) % VIEW_W;
        const gy = (i * 29 + Math.floor(time * 7)) % VIEW_H;
        ctx.fillStyle = i % 4 === 0 ? "rgba(186, 172, 146, 0.16)" : "rgba(8, 9, 11, 0.28)";
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    if (!fullLight && player) {
      const px = sx(player.x);
      const py = sy(player.y - 32);
      const glow = ctx.createRadialGradient(px, py, 3, px, py, 38 * z);
      glow.addColorStop(0, "rgba(214, 196, 158, 0.2)");
      glow.addColorStop(0.5, "rgba(168, 146, 108, 0.08)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 38 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(181, 122, 58, 0.85)";
      ctx.fillRect(Math.round(sx(player.x + player.face * 8)), Math.round(sy(player.y - 55)), Math.max(1, Math.round(2 * z)), Math.max(1, Math.round(z)));
      ctx.fillStyle = "rgba(239, 226, 184, 0.7)";
      ctx.fillRect(Math.round(sx(player.x - player.face * 8)), Math.round(sy(player.y - 38)), 1, 1);
    }

    for (const L of map.lights) {
      const on = lightFlicker > 0 ? Math.random() > 0.5 : Math.sin(time * Math.PI * 2 * 0.35 + L.phase) > 0;
      ctx.fillStyle = on ? "#C9322E" : "#4a201c";
      ctx.fillRect(Math.round(sx(L.x)), Math.round(sy(L.y)), Math.max(2, Math.round(4 * z)), Math.max(1, Math.round(2 * z)));
    }
    drawEyeGlints(ctx, monsters, cam.x, cam.y, player, inBeam, z);
    for (const s of smoke) {
      const a = Math.max(0, Math.min(0.65, s.life * 0.65));
      ctx.fillStyle = `rgba(186, 182, 172, ${a})`;
      ctx.fillRect(Math.round(sx(s.x)), Math.round(sy(s.y)), Math.max(1, Math.ceil(s.r * z)), Math.max(1, Math.ceil(s.r * 0.7 * z)));
    }
  }

  function drawAttract() {
    drawTitleScene(ctx, attract, VIEW_W, VIEW_H);
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (mode !== "play" && mode !== "pause" && mode !== "dying") {
      drawAttract();
      return;
    }
    updateCamera();
    ctx.fillStyle = "#040507";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
    ctx.imageSmoothingEnabled = false;
    drawWorld();
    ctx.restore();
    drawLighting();
    if (player.hp < player.maxHp * 0.45 || player.hurt > 0) {
      const a = clamp((1 - player.hp / player.maxHp) * 0.7 + player.hurt * 0.3, 0, 0.65);
      ctx.fillStyle = `rgba(70, 0, 0, ${a * 0.35})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  function update(dt) {
    fpsAcc += dt;
    fpsFrames++;
    if (fpsAcc >= 0.5) {
      fps = fpsFrames / fpsAcc;
      fpsAcc = 0;
      fpsFrames = 0;
    }
    if (mode === "play") {
      updatePlayer(dt);
      updateDoors(dt);
      if (showcaseHold > 0) {
        showcaseHold -= dt;
        ui.prompt.classList.add("hidden");
      } else updateMonsters(dt);
      updateFx(dt);
      hudT -= dt;
      if (hudT <= 0) {
        hudT = 0.08;
        syncHud();
      }
      audio.update(dt, player.hp < player.maxHp * 0.4, true);
    } else if (mode === "dying") {
      player.crumple = Math.min(1, (player.crumple || 0) + dt * 1.5);
      dying -= dt;
      updateFx(dt);
      if (dying <= 0) {
        mode = "dead";
        document.getElementById("screen-dead").classList.remove("hidden");
      }
    } else {
      attract += dt;
      audio.update(dt, false, false);
    }
    render();
  }

  function setPaused(v) {
    if (v && mode === "play") {
      mode = "pause";
      document.getElementById("screen-pause").classList.remove("hidden");
    } else if (!v && mode === "pause") {
      mode = "play";
      document.getElementById("screen-pause").classList.add("hidden");
    }
  }

  function showMenu() {
    mode = "menu";
    ui.hud.classList.add("hidden");
    document.getElementById("btn-pause").classList.add("hidden");
    ["screen-pause", "screen-dead", "screen-clear", "screen-decks", "screen-armory"].forEach((id) => {
      document.getElementById(id).classList.add("hidden");
    });
    document.getElementById("screen-title").classList.remove("hidden");
    document.getElementById("touch").classList.add("hidden");
  }

  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    audio.unlock();
    if (e.code === "Escape") {
      if (mode === "play") setPaused(true);
      else if (mode === "pause") setPaused(false);
    }
    if (mode === "play" && e.code.startsWith("Digit")) {
      const idx = Number(e.code.slice(5)) - 1;
      const list = ownedGuns();
      if (list[idx]) { player.gun = list[idx]; syncHud(); }
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  canvas.addEventListener("mousedown", (e) => {
    audio.unlock();
    if (mode === "play" && e.button === 0) input.fire = true;
  });
  window.addEventListener("mouseup", () => { input.fire = false; });
  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const z = zoom || 1;
    input.mouseWorld = { x: cam.x + x / z, y: cam.y + y / z };
  });

  const touchRoot = document.getElementById("touch");
  const moveStick = document.getElementById("stick-move");
  const aimStick = document.getElementById("stick-aim");
  const active = { move: null, aim: null };
  function stickVec(el, e) {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const m = Math.hypot(x, y) || 1;
    const k = Math.min(1, m);
    el.querySelector(".knob").style.transform = `translate(${(x / m) * k * 22}px, ${(y / m) * k * 22}px)`;
    return { x: (x / m) * k, y: (y / m) * k };
  }
  function resetStick(el) { el.querySelector(".knob").style.transform = ""; }
  moveStick.addEventListener("pointerdown", (e) => {
    active.move = e.pointerId;
    const v = stickVec(moveStick, e);
    input.mx = v.x; input.my = v.y;
    input.touch = true;
  });
  aimStick.addEventListener("pointerdown", (e) => {
    active.aim = e.pointerId;
    const v = stickVec(aimStick, e);
    input.aimX = v.x; input.aimY = v.y;
    input.touch = true;
  });
  window.addEventListener("pointermove", (e) => {
    if (e.pointerId === active.move) {
      const v = stickVec(moveStick, e);
      input.mx = v.x; input.my = v.y;
    } else if (e.pointerId === active.aim) {
      const v = stickVec(aimStick, e);
      input.aimX = v.x; input.aimY = v.y;
    }
  });
  window.addEventListener("pointerup", (e) => {
    if (e.pointerId === active.move) {
      active.move = null; input.mx = 0; input.my = 0; resetStick(moveStick);
    }
    if (e.pointerId === active.aim) {
      active.aim = null; resetStick(aimStick);
    }
  });
  touchRoot.querySelectorAll(".tbtn").forEach((btn) => {
    const act = btn.dataset.act;
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      audio.unlock();
      input.touch = true;
      btn.classList.add("pressed");
      if (act === "fire") { input.fire = true; input.fireQueued = true; }
      if (act === "sprint") input.sprint = true;
      if (act === "crouch") input.crouch = true;
      if (act === "reload") input.reload = true;
      if (act === "interact") input.interact = true;
      if (act === "light") input.light = true;
      if (act === "med") input.med = true;
      if (act === "swap") input.swap = true;
    });
    const up = () => {
      btn.classList.remove("pressed");
      if (act === "fire") input.fire = false;
      if (act === "sprint") input.sprint = false;
      if (act === "crouch") input.crouch = false;
    };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
  });

  window.addEventListener("touchstart", () => {
    input.touch = true;
    if (mode === "play") document.getElementById("touch").classList.remove("hidden");
  }, { passive: true });

  if (matchMedia("(pointer: coarse)").matches || ("ontouchstart" in window && navigator.maxTouchPoints > 0 && window.innerWidth < 1100)) {
    input.touch = window.innerWidth <= 980 || matchMedia("(pointer: coarse)").matches;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    startDeck,
    showMenu,
    setPaused,
    setTouch(v) {
      input.touch = v;
      document.getElementById("touch").classList.toggle("hidden", !(v && mode === "play"));
    },
    getMode: () => mode,
    getFps: () => fps,
    getPlayer: () => player,
    getMonsters: () => monsters,
    getSave: save,
    stageShowcase: () => startDeck(1, true),
    stageMedbay,
    stageBrute,
    stageLineup,
    resizeView,
    setFullLight(v) { fullLight = !!v; },
    setCloseup(v) { closeup = v || 0; },
    stageCloseupSpecialist() {
      stageLineup();
      fullLight = true;
      player.lamp = true;
      closeup = Math.max(3.4, (VIEW_H * 0.62) / PLAYER_H);
      camFocusX = null;
      monsters = [];
      player.gun = "carbine";
      if (!player.guns.carbine) player.guns.carbine = gunState("carbine");
      showcaseHold = 30;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    stageCloseupMonsters() {
      stageLineup();
      fullLight = false;
      player.lamp = true;
      closeup = Math.max(1.28, (VIEW_H * 0.30) / PLAYER_H);
      const floor = player.y;
      player.x = 2 * TILE;
      player.lamp = true;
      player.aim = -0.02;
      player.face = 1;
      fullLight = false;
      monsters = [
        { type: "crew", x: player.x + 100 },
        { type: "stalker", x: player.x + 172 },
        { type: "brute", x: player.x + 246 },
      ].map((s, i) => ({
        type: s.type, x: s.x, y: floor, ceil: false, id: i,
        hp: 40, maxHp: 40, face: -1, walk: 0.6, state: "idle", dead: false,
        stagger: 0, bleed: 0, attack: 0, frozen: false, eyesLit: true, seenBeam: true, hitch: 0, pool: 0, crumple: 0, limbHurt: 0,
      }));
      camFocusX = player.x + 168;
      showcaseHold = 30;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    poseAim(angle) {
      if (!player) return;
      player.aim = angle;
      player.face = Math.cos(angle) >= 0 ? 1 : -1;
      showcaseHold = 12;
      input.mouseWorld = null;
      input.aimX = 0;
      input.aimY = 0;
    },
    input,
    canvas,
    VIEW_W,
    VIEW_H,
  };
}
