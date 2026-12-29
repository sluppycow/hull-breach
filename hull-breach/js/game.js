import { TILE, T, cloneDeck, tileSolid, tileAt, tileBlocksLight, stairSurfaceY, isStairTile } from "./maps.js";
import { GUNS, smokeColor } from "./save.js";
import { drawText } from "./font.js";
import {
  MAX_CARRY, ITEMS, LIMBS, freshLimbs, freshInv, bleedRate, totalWeight, loadRatio,
  drawItemIcon, drawBodySilhouette, limbAtBody, makeCursorUrls, partHurt,
} from "./kit.js";
import {
  drawColumn, drawDoor, drawProp, drawCorpse, drawPickup, drawPlayer, drawMonster,
  bakeMapLayer, drawLiveTiles, drawStationBackdrop, drawGrowths, drawGrowthGlows, drawBlood, drawCrashScene,
  drawCasing, drawGunIcon, drawEyeGlints, drawTitleScene, drawClimbGrip, drawKillScene, LAMP_PAL, PLAYER_H, gunLength,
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
  if (m.type === "brute") return 104;
  if (m.type === "stalker") return m.ceil ? 48 : 58;
  if (m.type === "hound") return 56;
  if (m.type === "leech") return 52;
  if (m.type === "splitjaw") return 72;
  if (m.type === "crawler") return 42;
  if (m.type === "spire") return 140;
  if (m.type === "fused") return m.awake ? 64 : 32;
  return 66;
}

function monsterHp(type) {
  if (type === "brute") return 180;
  if (type === "stalker") return 36;
  if (type === "fused") return 48;
  if (type === "hound") return 40;
  if (type === "leech") return 22;
  if (type === "splitjaw") return 44;
  if (type === "crawler") return 34;
  if (type === "spire") return 40;
  return 52;
}

  const PROP_SPEC = {
    debris: { hw: 11, h: 13, mode: "step" },
    scrapmetal: { hw: 12, h: 10, mode: "step" },
    pipebit: { hw: 14, h: 8, mode: "step" },
    hullbit: { hw: 11, h: 14, mode: "step" },
    cratebit: { hw: 13, h: 12, mode: "step" },
    gurney: { hw: 16, h: 15, mode: "step" },
    panel: { hw: 8, h: 16, mode: "step" },
    console: { hw: 10, h: 17, mode: "mantle" },
    climbbox: { hw: 11, h: 28, mode: "mantle" },
    rock: { hw: 12, h: 20, mode: "mantle" },
    fungus: { hw: 8, h: 18, mode: "mantle" },
    locker: { hw: 9, h: 29, mode: "mantle" },
    cryo: { hw: 10, h: 31, mode: "mantle" },
    // Tall corridor props vault instead of sealing the only path.
    crane: { hw: 14, h: 42, mode: "mantle" },
    spire: { hw: 7, h: 40, mode: "mantle" },
  };

  function propSpec(p) {
    // Loot crates stay walk-through. Wreck and pod stay open so the crash route and extraction still work.
    if (!p || p.kind === "crate" || p.kind === "medcrate" || p.kind === "ammocase" || p.kind === "supply") return null;
    if (p.kind === "wreck" || p.kind === "pod" || p.kind === "cable" || p.kind === "puddle" || p.kind === "wirecoil" || p.kind === "wallscrap") return null;
    return PROP_SPEC[p.kind] || null;
  }

  function propBox(p) {
    const spec = propSpec(p);
    if (!spec || spec.mode === "step") return null;
    return { x0: p.x - spec.hw, x1: p.x + spec.hw, y0: p.y - spec.h, y1: p.y, mode: spec.mode, h: spec.h, prop: p };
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
    jump: false, panel: false, touch: false, mouseWorld: null, mouseScreen: null, stairUp: false, stairDown: false, aimHeld: false,
  };

  let mode = "menu";
  let hudT = 0;
  let map = null;

  function stepBoxes() {
    const boxes = [];
    if (!map) return boxes;
    for (const p of map.props) {
      const spec = propSpec(p);
      if (!spec || spec.mode !== "step") continue;
      boxes.push({ x0: p.x - spec.hw, x1: p.x + spec.hw, y0: p.y - spec.h, y1: p.y, h: spec.h });
    }
    for (const c of map.corpses || []) {
      boxes.push({ x0: c.x - 14, x1: c.x + 14, y0: c.y - 11, y1: c.y, h: 11 });
    }
    for (const m of monsters) {
      if (!m.dead) continue;
      const fy = floorYAt(m.x, m.y);
      boxes.push({ x0: m.x - 12, x1: m.x + 12, y0: fy - 10, y1: fy, h: 10 });
    }
    return boxes;
  }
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
  let camSmoothY = null;
  let frameDt = 0.016;
  let stairJumpBlock = false;
  let climbSpaceLock = false;
  let crashT = 0;
  let crashSkipLock = 0;
  let crashAlarm = 0;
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
  let killScene = null;
  let camFocusX = null;
  let mapLayer = null;
  let grain = null;
  let beamMask = null;
  let beamTint = null;
  let panelOpen = false;
  let selectedLimb = "legs";
  let cursors = null;
  let hoverHand = false;
  let beamMaskImg = null;
  let beamTintImg = null;
  let beamBox = null;
  let beamPoly = null;
  let beamHits = null;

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
    ammoPix: document.getElementById("ammo-pix"),
    stairUp: document.querySelector('.tbtn[data-act="stair-up"]'),
    stairDown: document.querySelector('.tbtn[data-act="stair-down"]'),
  };

  function paintHudIcons() {
    const icons = {
      heart: ["..RR.RR..", ".RWRRRWR.", ".RRRRRRR.", ".RRRRRRR.", "..RRRRR..", "...RRR...", "....R...."],
      o2: ["...CC....", "..CWWC...", "..CCCC...", ".CCWWCC..", ".CCCCCC..", "..C..C...", "..CCCC..."],
      armor: ["..AAAAA..", ".AWWWWWA.", ".AAYYYAA.", ".AAYYYAA.", "..AAAAA..", "..A...A..", "...AAA..."],
      battery: [".........", ".YYYYYYB.", ".YWWYYYYB", ".YYYYYYB.", ".YYYYYYB.", ".........", "........."],
      gear: ["...GG....", ".G.GG.G..", "..GWWG...", "GGW..WGG.", "..GWWG...", ".G.GG.G..", "...GG...."],
      med: [".........", "..WWWWW..", "..WWRWW..", "..WRRRW..", "..WWRWW..", "..WWWWW..", "........."],
      jump: ["....G....", "...GGG...", "..GGGGG..", "....G....", "....G....", "....G....", "........."],
      crouch: ["...TT....", "...TT....", "..TTTT...", ".TT..TT..", ".T....T..", "TT....TT.", "........."],
      reload: ["..YYYY...", ".Y....Y..", "Y......Y.", ".Y....Y..", "..YYYY...", ".........", "........."],
      lamp: ["...YY....", "..YWWY...", "..YYYY...", "...YY....", "...TT....", "...TT....", "........."],
      hand: ["..H.H.H..", "..HHHHH..", ".HHHHHH..", ".HHHHHH..", "..HHHH...", "..HHHH...", "........."],
      gun: [".........", ".GGGGGGG.", "GGGGGG...", "..GG.....", "..TT.....", ".........", "........."],
      body: ["...CC....", "..CCCC...", "...CC....", "..CCCC...", ".C.CC.C..", "...CC....", "..C..C..."],
      up: ["....G....", "...GGG...", "..GGGGG..", "....G....", "....G....", ".........", "........."],
      down: ["....Y....", "....Y....", "..YYYYY..", "...YYY...", "....Y....", ".........", "........."],
    };
    const pal = { R: "#ff5a4a", W: "#fff4e4", C: "#7ad4f0", A: "#f0b050", Y: "#ffe08a", B: "#c48428", G: "#d8c8a0", T: "#8a7050", H: "#f0d2b0" };
    document.querySelectorAll("canvas.pico").forEach((c) => {
      const rows = icons[c.dataset.ico];
      if (!rows) return;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, c.width, c.height);
      const scale = c.width >= 22 ? 2 : 1;
      const ox = scale === 2 ? 2 : 1;
      const oy = scale === 2 ? 4 : 2;
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const col = pal[row[x]];
          if (!col) continue;
          g.fillStyle = col;
          g.fillRect(ox + x * scale, oy + y * scale, scale, scale);
        }
      });
    });
  }
  paintHudIcons();

  function save() { return getSave(); }
  function settings() {
    const s = save();
    return (s && s.settings) || {};
  }
  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove("hidden");
    toastT = 2.2;
  }
  function maxHp() { return 150 + save().upgrades.armor * 22; }
  function medCap() { return 1 + save().upgrades.meds; }
  function lampRange() { return 560 + save().upgrades.lamp * 22; }
  function lampHalf() { return 0.30 + save().upgrades.lamp * 0.015; }
  function bodyH() { return player && player.crouch ? 40 : 60; }
  function viewZoom() {
    if (closeup > 0) return Math.max(1, Math.round(closeup));
    return 1;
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
      // Flashlight occlusion is walls, floors, and doors only. Props must not
      // shear the cone into a flat shelf or leave the deck in shadow.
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
      stam: 160,
      stamMax: 160,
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
      lean: 0,
      land: 0,
      stumble: 0,
      limbs: freshLimbs(),
      inv: freshInv(),
      fallFrom: map.spawn.y,
      jumpLock: 0,
      limp: false,
      aimBend: 0,
      footLiftL: 0,
      footLiftR: 0,
      strideScale: 1,
    };
    player.inv.medkit = Math.min(1, medCap());
    for (const gid of s.owned) player.guns[gid] = gunState(gid);
    if (!player.guns[player.gun]) player.gun = "pistol";
    const spawned = map.monsters.filter((_, i) => map.outdoor || i % 2 === 0);
    monsters = spawned.map((m, i) => ({
      ...m,
      id: i,
      hp: monsterHp(m.type),
      maxHp: monsterHp(m.type),
      awake: m.type === "fused" ? !!m.awake : true,
      latched: false,
      shriek: 0,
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
    camSmoothY = null;
    dying = 0;
    killScene = null;
    decals = [];
    casings = [];
    smoke = [];
    dust = [];
    showcaseHold = 0;
    fullLight = false;
    lightFlicker = 0;
    if (!map.outdoor && settings().gore !== "off") scatterGore();
    map.corpses.forEach((c) => {
      decals.push({ kind: "pool", pool: true, x: c.x, y: c.y - 2, w: 28, h: 4, a: 0.9 });
      decals.push({ kind: "drip", x: c.x + 12, y: c.y - 36, w: 3, h: 22, a: 0.85 });
      decals.push({ kind: "hand", x: c.x + 18, y: c.y - 28, a: 0.8 });
      decals.push({ kind: "splatter", x: c.x - 10, y: c.y - 8, a: 0.8 });
    });
    objectiveDone = false;
    carried = { key: false, cell: false, fuel: 0, med: player.inv.medkit };
    player.usingStairs = false;
    stairJumpBlock = false;
    runScrap = 0;
    mode = "play";
    panelOpen = false;
    const kitPanel = document.getElementById("kit-panel");
    if (kitPanel) kitPanel.classList.add("hidden");
    document.getElementById("screen-title").classList.add("hidden");
    document.getElementById("screen-decks").classList.add("hidden");
    document.getElementById("screen-armory").classList.add("hidden");
    document.getElementById("screen-pause").classList.add("hidden");
    document.getElementById("screen-dead").classList.add("hidden");
    document.getElementById("screen-clear").classList.add("hidden");
    ui.hud.classList.remove("hidden");
    document.getElementById("btn-pause").classList.remove("hidden");
    document.getElementById("touch").classList.toggle("hidden", !input.touch);
    audio.setScene(map.outdoor ? "planet" : "station");
    if (settings().hints !== false) {
      if (map.outdoor) toast("FIND 10 FUEL TUBES. GET BACK TO THE POD.");
      else if (!s.seenHelp) {
        toast("BUNGLE CONTAINMENT FAILED. CHECK EVERY DOOR.");
        s.seenHelp = true;
        persist();
      }
    } else if (!s.seenHelp) {
      s.seenHelp = true;
      persist();
    }
    if (showcase) stageShowcase();
    syncHud();
    syncCursor();
  }

  function scatterGore() {
    for (let ty = 1; ty < map.h - 1; ty++) {
      for (let tx = 2; tx < map.w - 2; tx++) {
        if (tileAt(map, tx, ty) !== T.FLOOR) continue;
        const n = (tx * 17 + ty * 31 + map.id * 13) & 255;
        const x = tx * TILE + 8 + (n % 12);
        const y = ty * TILE;
        if (n % 5 === 0) decals.push({ kind: "pool", pool: true, x, y: y - 2, w: 10 + (n % 10), h: 3, a: 0.85 });
        if (n % 7 === 1) decals.push({ kind: "splatter", x: x + 6, y: y - 6, a: 0.8 });
        if (n % 8 === 2) decals.push({ kind: "drag", x: x - 8, y: y - 3, w: 16 + (n % 8), a: 0.8 });
        if (n % 6 === 3 && tileAt(map, tx, ty - 1) === T.AIR) {
          decals.push({ kind: "drip", x: x + 4, y: y - 28 - (n % 10), h: 14 + (n % 12), a: 0.85 });
        }
        if (n % 11 === 4 && tileAt(map, tx, ty - 1) === T.AIR) {
          decals.push({ kind: "hand", x: x, y: y - 22, a: 0.8 });
        }
        if (n % 9 === 5) decals.push({ kind: "smear", x: x - 4, y: y - 2, w: 14, a: 0.75 });
      }
    }
  }

  function floorYAt(x, fromY) {
    const tx = Math.floor(x / TILE);
    const start = Math.max(0, Math.floor((fromY - 2) / TILE) - 1);
    let stairY = null;
    for (let y = start; y < map.h; y++) {
      const tile = tileAt(map, tx, y);
      if (tile !== T.STAIR_R && tile !== T.STAIR_L) continue;
      const sy = stairSurfaceY(tile, tx, y, x);
      if (Math.abs(sy - fromY) > 40) continue;
      if (stairY == null || Math.abs(sy - fromY) < Math.abs(stairY - fromY)) stairY = sy;
    }
    // a stair under the feet wins over the deck slab in the same column
    if (stairY != null && Math.abs(stairY - fromY) <= 28) return stairY;
    for (let y = start; y < map.h; y++) {
      const tile = tileAt(map, tx, y);
      if (tile === T.FLOOR && y * TILE >= fromY - 10) return y * TILE;
    }
    if (stairY != null) return stairY;
    for (let y = start; y < map.h; y++) {
      if (tileAt(map, tx, y) === T.FLOOR) return y * TILE;
    }
    return map.pxH - TILE;
  }

  function carryKg() {
    return totalWeight(player, save(), GUNS);
  }

  function legsBroken() {
    return !!(player && player.limbs && player.limbs.legs.broken && !player.limbs.legs.splinted);
  }

  function woundLimb(id, kind, amount = 1) {
    const part = player.limbs[id];
    if (!part) return;
    if (kind === "cut") {
      part.cut = Math.min(3, part.cut + amount);
      part.bleed = Math.min(3, part.bleed + amount);
    } else if (kind === "bruise") {
      part.bruise = Math.min(3, part.bruise + amount);
      part.pain = Math.min(3, part.pain + amount);
    } else if (kind === "broken") {
      part.broken = true;
      part.splinted = false;
      part.pain = Math.min(3, part.pain + 1);
    }
  }

  function applyFallTrauma(drop) {
    if (drop < 56 || showcaseHold > 0) return;
    const kg = carryKg();
    const load = loadRatio(kg);
    const risk = drop * (1 + Math.max(0, load - 0.55) * 0.85);
    woundLimb("legs", "bruise", risk > 90 ? 2 : 1);
    if (risk > 78) woundLimb("torso", "bruise", 1);
    if (risk > 108) woundLimb("legs", "cut", 1);
    if (risk > 148) woundLimb("arms", "cut", 1);
    if (risk > 132) woundLimb("legs", "broken");
    if (risk > 190) woundLimb("arms", "broken");
    player.hp = Math.max(1, player.hp - Math.min(28, Math.floor(risk / 12)));
    player.hurt = 0.6;
    player.stumble = 1;
    shake = Math.min(12, shake + 7);
    audio.hurt();
    const bits = [];
    if (player.limbs.legs.broken && !player.limbs.legs.splinted) bits.push("LEG FRACTURE");
    if (player.limbs.legs.bleed > 0) bits.push("BLEEDING");
    if (player.limbs.legs.bruise > 0) bits.push("BRUISED");
    toast(bits.length ? "FALL TRAUMA  ·  " + bits.join(" · ") : "HARD LANDING");
    syncBodyPanel();
  }

  function killPlayer(killer) {
    player.hp = 0;
    player.crumple = 0.01;
    dying = 0.85;
    mode = "dying";
    panelOpen = false;
    const panel = document.getElementById("kit-panel");
    if (panel) panel.classList.add("hidden");
    ui.hud.classList.add("hidden");
    document.getElementById("btn-pause").classList.add("hidden");
    document.getElementById("touch").classList.add("hidden");
    if (killer && (killer.type === "brute" || killer.type === "splitjaw" || killer.type === "leech")) {
      beginKillScene(killer);
    }
  }

  function beginKillScene(killer) {
    const face = killer.x >= player.x ? -1 : 1;
    killer.face = face;
    killer.latched = false;
    killer.ceil = false;
    killer.y = floorYAt(killer.x, player.y);
    killScene = {
      type: killer.type,
      monster: killer,
      t: 0,
      dur: killer.type === "splitjaw" ? 2.35 : killer.type === "brute" ? 2.15 : 2.05,
      hold: false,
      beat: 0,
      face,
      px: player.x,
      py: player.y,
      mx: killer.x,
      my: killer.y,
    };
    dying = killScene.dur + 0.15;
    player.crumple = 0;
    camFocusX = (player.x + killer.x) * 0.5;
    camSmoothY = null;
    closeup = 2;
    player.lamp = true;
    player.face = face < 0 ? 1 : -1;
    player.aim = player.face > 0 ? 0.02 : Math.PI - 0.02;
    killer.jawOpen = killer.type === "splitjaw" ? 4 : null;
    mode = "dying";
  }

  function goreSpray(x, y, n, spread) {
    const room = Math.max(0, 64 - particles.length);
    const count = Math.min(n, room);
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * spread,
        vy: -30 - Math.random() * spread * 0.6,
        life: 0.28 + Math.random() * 0.35,
        color: i % 3 ? "#a0242c" : "#6a1010",
        size: i % 5 === 0 ? 2 : 1,
      });
    }
  }

  function killSceneView() {
    const killer = killScene.monster;
    const lift = killScene.lift || 0;
    const shake = killScene.shake || 0;
    return {
      type: killScene.type,
      t: killScene.t,
      face: killScene.face,
      lift,
      px: killScene.px - cam.x,
      py: killScene.py - cam.y,
      mx: killer.x - cam.x + shake,
      my: killer.y - cam.y - lift,
      time,
      cosmetics: save(),
      player: {
        ...player,
        x: killScene.px - cam.x,
        y: killScene.py - cam.y,
        moving: false,
        crouch: false,
        crumple: 0,
        lamp: true,
      },
      killer: {
        ...killer,
        x: killer.x - cam.x + shake,
        y: killer.y - cam.y - lift,
        face: killScene.face,
        ceil: false,
        jawOpen: killer.jawOpen,
      },
    };
  }

  function poseKillScene() {
    const s = killScene;
    if (!s) return;
    if (s.type === "brute") {
      s.monster.x = s.mx;
      s.monster.y = s.my;
      s.lift = 0;
      s.shake = 0;
    } else if (s.type === "splitjaw") {
      const open = Math.min(4, Math.round(Math.min(1, s.t / 0.28) * 4));
      s.monster.jawOpen = open;
      const lunge = s.t < 0.26 ? 0 : Math.min(1, (s.t - 0.26) / 0.28);
      const targetX = s.px - s.face * 4;
      const back = s.t < 1.78 ? 0 : Math.min(1, (s.t - 1.78) / 0.28);
      s.monster.x = s.mx + (targetX - s.mx) * lunge + s.face * back * 22;
      s.monster.y = s.my;
      s.shake = s.t > 0.7 && s.t < 1.72 ? (Math.sin(s.t * 36) > 0 ? 3 : -3) : 0;
      if (s.t < 0.52) s.lift = Math.round(lunge * 4);
      else if (s.t < 1.78) s.lift = 22 + (Math.sin(s.t * 18) > 0 ? 3 : 0);
      else s.lift = Math.max(0, 22 - Math.round((s.t - 1.78) * 40));
    } else if (s.type === "leech") {
      s.lift = 0;
      s.shake = 0;
      if (s.t < 0.16) {
        const u = s.t / 0.16;
        s.monster.x = s.mx + (s.px - s.mx) * u;
        s.monster.y = s.py;
      } else if (s.t < 1.02) {
        s.monster.x = s.px + s.face * 2;
        s.monster.y = s.py - 2;
      } else {
        s.monster.x = s.px + s.face * 34;
        s.monster.y = s.py;
      }
    }
  }

  function updateKillScene(dt) {
    if (!killScene) return;
    if (!killScene.hold) killScene.t += dt;
    poseKillScene();
    const s = killScene;
    const beat = (at, id) => s.t >= at && s.beat < id;
    if (s.type === "brute") {
      if (beat(0.5, 1)) {
        s.beat = 1;
        audio.tear();
        goreSpray(s.px, s.py - 22, 18, 160);
        decals.push({ kind: "splatter", x: s.px, y: s.py - 18, a: 0.95 });
        decals.push({ kind: "drip", x: s.px + 4, y: s.py - 40, w: 3, h: 22, a: 0.9 });
      }
      if (beat(1.05, 2)) {
        s.beat = 2;
        audio.thud();
        decals.push({ kind: "pool", pool: true, x: s.px - 16, y: s.py - 2, w: 34, h: 5, a: 0.95 });
        decals.push({ kind: "splatter", x: s.px + 10, y: s.py - 8, a: 0.9 });
        goreSpray(s.px, s.py - 8, 10, 90);
      }
    } else if (s.type === "splitjaw") {
      if (beat(0.42, 1)) {
        s.beat = 1;
        audio.crunch();
        goreSpray(s.px, s.py - 28, 12, 110);
      }
      if (beat(1.05, 2)) {
        s.beat = 2;
        audio.chew();
        audio.crunch();
        decals.push({ kind: "drip", x: s.mx + s.face * 10, y: s.my - 48, w: 3, h: 18, a: 0.9 });
        goreSpray(s.px, s.py - 20, 8, 80);
      }
      if (beat(1.55, 3)) {
        s.beat = 3;
        audio.chew();
      }
      if (beat(1.88, 4)) {
        s.beat = 4;
        audio.thud();
        decals.push({ kind: "pool", pool: true, x: s.px - 12, y: s.py - 2, w: 28, h: 5, a: 0.95 });
        decals.push({ kind: "splatter", x: s.px + 6, y: s.py - 10, a: 0.9 });
      }
    } else if (s.type === "leech") {
      if (beat(0.2, 1)) {
        s.beat = 1;
        audio.squelch();
      }
      if (beat(0.98, 2)) {
        s.beat = 2;
        audio.pop();
        audio.splatter();
        goreSpray(s.px, s.py - 24, 22, 180);
        decals.push({ kind: "pool", pool: true, x: s.px - 18, y: s.py - 2, w: 40, h: 6, a: 0.95 });
        decals.push({ kind: "splatter", x: s.px - 8, y: s.py - 16, a: 0.95 });
        decals.push({ kind: "splatter", x: s.px + 12, y: s.py - 22, a: 0.9 });
        decals.push({ kind: "drip", x: s.px - 22, y: s.py - 46, w: 3, h: 28, a: 0.9 });
        decals.push({ kind: "drip", x: s.px + 20, y: s.py - 40, w: 3, h: 22, a: 0.85 });
        decals.push({ kind: "hand", x: s.px + 16, y: s.py - 30, a: 0.8 });
        const tx = Math.floor(s.px / TILE);
        for (let dx = -4; dx <= 4; dx++) {
          const col = tx + dx;
          if (col < 0 || col >= map.w) continue;
          const ty = Math.floor((s.py - 20) / TILE);
          const tile = map.tiles[ty] && map.tiles[ty][col];
          if (tile === T.WALL || tile === T.PIPE) {
            decals.push({ kind: "drip", x: col * TILE + 14, y: s.py - 52, w: 3, h: 26, a: 0.9 });
            decals.push({ kind: "splatter", x: col * TILE + 16, y: s.py - 28, a: 0.88 });
          }
        }
      }
    }
    if (decals.length > 220) decals.splice(0, decals.length - 220);
  }

  function stageShowcase() {
    const floor = floorYAt(20 * TILE, 0);
    player.x = 20 * TILE;
    player.y = floor;
    player.face = 1;
    player.aim = 0.24;
    player.lamp = true;
    if (!player.guns.carbine) player.guns.carbine = gunState("carbine");
    player.gun = "carbine";
    const husk = monsters.find((m) => m.type === "crew") || monsters[0];
    if (husk) {
      husk.x = 23 * TILE;
      husk.y = floorYAt(23 * TILE, 0);
      husk.face = -1;
      husk.hp = Math.round(husk.maxHp * 0.46);
      husk.bleed = 3;
      husk.eyesLit = true;
    }
    const stalk = monsters.find((m) => m.type === "stalker");
    if (stalk) {
      stalk.x = 24 * TILE + 10;
      stalk.y = floorYAt(24 * TILE, 0);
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
    audio.reload(0, player.gun);
    player.reloadDrop = false;
  }

  function chest() {
    return { x: player.x, y: player.y - (player.crouch ? 28 : 42) };
  }

  function lampOrigin() {
    if (player.mantleT > 0) {
      return {
        x: player.x + (player.face || 1) * 6,
        y: player.y - 38,
      };
    }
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
        { part: "head", x: m.x + face * 4, y: m.y - 86, r: 12 },
        { part: "torso", x: m.x, y: m.y - 52, r: 20 },
        { part: "limb", x: m.x + face * 32, y: m.y - 28, r: 16 },
        { part: "limb", x: m.x - face * 14, y: m.y - 40, r: 9 },
        { part: "limb", x: m.x - face * 6, y: m.y - 16, r: 10 },
        { part: "limb", x: m.x + face * 10, y: m.y - 16, r: 10 },
      ];
    }
    if (m.type === "stalker") {
      const bodyY = m.ceil ? m.y + 28 : m.y - 30;
      return [
        { part: "head", x: m.x + face * 8, y: m.ceil ? m.y + 42 : m.y - 52, r: 8 },
        { part: "torso", x: m.x, y: bodyY, r: 12 },
        { part: "limb", x: m.x - face * 10, y: m.ceil ? m.y + 12 : m.y - 12, r: 7 },
        { part: "limb", x: m.x + face * 12, y: m.ceil ? m.y + 14 : m.y - 12, r: 7 },
        { part: "limb", x: m.x + face * 16, y: m.ceil ? m.y + 24 : m.y - 28, r: 7 },
      ];
    }
    if (m.type === "crawler") {
      return [
        { part: "head", x: m.x + face * 18, y: m.y - 36, r: 8 },
        { part: "torso", x: m.x, y: m.y - 22, r: 13 },
        { part: "limb", x: m.x - face * 16, y: m.y - 10, r: 7 },
        { part: "limb", x: m.x + face * 16, y: m.y - 10, r: 7 },
      ];
    }
    if (m.type === "spire") {
      return [
        { part: "head", x: m.x + face * 5, y: m.y - 108, r: 10 },
        { part: "torso", x: m.x, y: m.y - 64, r: 12 },
        { part: "limb", x: m.x - face * 10, y: m.y - 32, r: 7 },
        { part: "limb", x: m.x + face * 16, y: m.y - 40, r: 7 },
      ];
    }
    if (m.type === "hound") {
      return [
        { part: "head", x: m.x + face * 16, y: m.y - 40, r: 9 },
        { part: "torso", x: m.x, y: m.y - 28, r: 13 },
        { part: "limb", x: m.x - face * 12, y: m.y - 12, r: 8 },
        { part: "limb", x: m.x + face * 12, y: m.y - 12, r: 8 },
      ];
    }
    if (m.type === "leech") {
      const cy = m.latched ? player.y - 28 : (m.ceil ? m.y + 28 : m.y - 28);
      return [
        { part: "head", x: m.x + face * 4, y: cy - 16, r: 8 },
        { part: "torso", x: m.x, y: cy, r: 12 },
        { part: "limb", x: m.x - 8, y: cy + 12, r: 7 },
        { part: "limb", x: m.x + 8, y: cy + 12, r: 7 },
      ];
    }
    if (m.type === "splitjaw") {
      return [
        { part: "head", x: m.x + face * 6, y: m.y - 66, r: 11 },
        { part: "torso", x: m.x, y: m.y - 38, r: 13 },
        { part: "limb", x: m.x - face * 10, y: m.y - 16, r: 8 },
        { part: "limb", x: m.x + face * 10, y: m.y - 16, r: 8 },
      ];
    }
    if (m.type === "fused") {
      if (!m.awake) {
        return [
          { part: "head", x: m.x + face * 6, y: m.y - 26, r: 8 },
          { part: "torso", x: m.x, y: m.y - 14, r: 12 },
          { part: "limb", x: m.x - face * 10, y: m.y - 8, r: 7 },
        ];
      }
      return [
        { part: "head", x: m.x + face * 6, y: m.y - 60, r: 10 },
        { part: "torso", x: m.x, y: m.y - 36, r: 13 },
        { part: "limb", x: m.x - face * 12, y: m.y - 24, r: 8 },
        { part: "limb", x: m.x + face * 12, y: m.y - 26, r: 8 },
        { part: "limb", x: m.x + face * 6, y: m.y - 12, r: 8 },
      ];
    }
    return [
      { part: "head", x: m.x + face * 6, y: m.y - 64, r: 10 },
      { part: "torso", x: m.x, y: m.y - 38, r: 13 },
      { part: "limb", x: m.x - face * 10, y: m.y - 28, r: 8 },
      { part: "limb", x: m.x + face * 12, y: m.y - 26, r: 8 },
      { part: "limb", x: m.x - face * 6, y: m.y - 12, r: 8 },
      { part: "limb", x: m.x + face * 8, y: m.y - 12, r: 8 },
    ];
  }

  function stairNearPoint(x, feetY) {
    const tx = Math.floor(x / TILE);
    const y0 = Math.floor((feetY - 40) / TILE);
    const y1 = Math.floor((feetY + 8) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tile = tileAt(map, tx + dx, ty);
        if (tile !== T.STAIR_R && tile !== T.STAIR_L) continue;
        const sy = stairSurfaceY(tile, tx + dx, ty, clamp(x, (tx + dx) * TILE, (tx + dx) * TILE + TILE));
        if (Math.abs(feetY - sy) < 40) return true;
      }
    }
    return false;
  }

  function walkableFloor(tx, ty, feetY, x) {
    if (tileAt(map, tx, ty) !== T.FLOOR) return false;
    const top = ty * TILE;
    if (feetY >= top - 8 && feetY <= top + 36) return true;
    // stair lips sit under the deck the player just left, so the slab must not catch the body
    if (x != null && feetY > top && stairNearPoint(x, feetY)) return true;
    return false;
  }

  function circleHitsSolid(cx, cy, r, feetY) {
    const x0 = Math.floor((cx - r) / TILE);
    const x1 = Math.floor((cx + r) / TILE);
    const y0 = Math.floor((cy - r) / TILE);
    const y1 = Math.floor((cy + r) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!tileSolid(map, tx, ty)) continue;
        if (feetY != null && walkableFloor(tx, ty, feetY, cx)) continue;
        const nx = clamp(cx, tx * TILE, tx * TILE + TILE);
        const ny = clamp(cy, ty * TILE, ty * TILE + TILE);
        if ((cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) <= r * r) return true;
      }
    }
    for (const p of map.props) {
      const box = propBox(p);
      if (!box) continue;
      const nx = clamp(cx, box.x0, box.x1);
      const ny = clamp(cy, box.y0, box.y1);
      if ((cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) <= r * r) return true;
    }
    return false;
  }

  function playerPartsBlocked(x, y, h) {
    const headY = y - (player.crouch ? 36 : 54);
    if (circleHitsSolid(x + player.face * 2, headY, 6, y)) return true;
    if (circleHitsSolid(x, y - h * 0.52, 9, y)) return true;
    if (circleHitsSolid(x - player.face * 4, y - 16, 6, y)) return true;
    if (circleHitsSolid(x + player.face * 6, y - 14, 6, y)) return true;
    return false;
  }

  function monsterBlocks(x, y, h) {
    const probes = [
      { x: x, y: y - h * 0.5, r: 9 },
      { x: x + player.face * 2, y: y - (player.crouch ? 36 : 52), r: 6 },
      { x: x, y: y - 14, r: 7 },
    ];
    for (const m of monsters) {
      if (m.dead || m.ceil) continue;
      for (const part of monsterColliders(m)) {
        for (const probe of probes) {
          if (Math.hypot(probe.x - part.x, probe.y - part.y) < probe.r + part.r) return true;
        }
      }
    }
    return false;
  }

  const AIM_FIRE = 0.46;
  let aimWasPast = false;
  function playerAiming() {
    if (input.touch && input.aimHeld) return Math.hypot(input.aimX, input.aimY) > 0.16;
    return mode === "play" && !!input.mouseWorld && !input.touch;
  }
  function updateAimFire() {
    const stick = document.getElementById("stick-aim");
    const mag = Math.hypot(input.aimX, input.aimY);
    const past = input.touch && input.aimHeld && mag >= AIM_FIRE;
    if (stick) {
      stick.classList.toggle("aiming", input.touch && input.aimHeld && !past);
      stick.classList.toggle("firing", past);
      stick.classList.toggle("held", input.touch && input.aimHeld);
    }
    if (!input.touch || !input.aimHeld) {
      if (input.touch) input.fire = false;
      aimWasPast = false;
      return;
    }
    const auto = player.gun === "smg" || player.gun === "carbine";
    if (past) {
      if (auto) input.fire = true;
      else if (!aimWasPast) input.fireQueued = true;
      else input.fire = false;
    } else {
      input.fire = false;
    }
    aimWasPast = past;
  }

  function laserHit() {
    const origin = lampOrigin();
    const maxDist = 680;
    const hit = raycast(origin.x, origin.y, player.aim, maxDist, nearbySegs(segs, origin.x, origin.y, maxDist));
    let dist = hit.d;
    const dx = Math.cos(player.aim);
    const dy = Math.sin(player.aim);
    for (const m of monsters) {
      if (m.dead) continue;
      for (const part of monsterColliders(m)) {
        const d = rayCircle(origin.x, origin.y, dx, dy, part.x, part.y, part.r, dist);
        if (d != null && d < dist) dist = d;
      }
    }
    return { ox: origin.x, oy: origin.y, x: origin.x + dx * dist, y: origin.y + dy * dist, dist };
  }

  function drawLaser() {
    if (mode !== "play" || !player || !input.touch) return;
    const hit = laserHit();
    const steps = Math.max(1, Math.floor(hit.dist));
    const laser = settings().laser || "green";
    const laserCol = laser === "red" ? ["#ffd0c8", "#ff5a4a"] : laser === "amber" ? ["#fff1b0", "#ffc44a"] : laser === "cyan" ? ["#e8fdff", "#5ad8ee"] : ["#d8ffe4", "#3dff78"];
    const nx = -Math.sin(player.aim);
    const ny = Math.cos(player.aim);
    for (let i = 4; i < steps; i += 1) {
      const x = Math.round(hit.ox + Math.cos(player.aim) * i - cam.x);
      const y = Math.round(hit.oy + Math.sin(player.aim) * i - cam.y);
      ctx.fillStyle = i % 3 === 0 ? laserCol[0] : laserCol[1];
      ctx.fillRect(x, y, 2, 2);
      ctx.fillRect(Math.round(x + nx), Math.round(y + ny), 1, 1);
    }
    const ex = Math.round(hit.x - cam.x);
    const ey = Math.round(hit.y - cam.y);
    ctx.fillStyle = "#f4fff8";
    ctx.fillRect(ex - 2, ey - 2, 5, 5);
    ctx.fillStyle = laserCol[0];
    ctx.fillRect(ex - 1, ey - 1, 3, 3);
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
    const stuck = latchedLeech();
    if (stuck) hurtMonster(stuck, Math.max(12, def.damage), stuck.x, stuck.y - 18, "torso");
    const handling = save().upgrades.handling;
    gs.cool = def.rate * (1 - handling * 0.06);
    player.recoil = def.recoil * (1 - handling * 0.12);
    player.lean = (player.lean || 0) - player.face * def.kick * 0.12;
    muzzle = def.id === "shotgun" || def.id === "rail" ? 0.14 : 0.1;
    if (settings().shake !== false) shake = Math.min(10, shake + def.kick * (1 - handling * 0.1));
    player.vx -= Math.cos(player.aim) * def.kick * 18;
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
    const puffs = def.id === "shotgun" || def.id === "rail" ? 6 : 5;
    const tint = save().gunSmoke || "grey";
    for (let i = 0; i < puffs; i++) {
      smoke.push({
        x: ox + Math.cos(player.aim) * (i * 2),
        y: oy + Math.sin(player.aim) * (i * 2),
        vx: Math.cos(player.aim) * (18 + Math.random() * 28) + (Math.random() - 0.5) * 16,
        vy: Math.sin(player.aim) * 14 - 16 - Math.random() * 18,
        life: 1.15 + Math.random() * 0.45,
        r: (def.id === "shotgun" ? 7.2 : 5.2) + Math.random() * 1.6,
        tint,
        salt: i * 1.7 + Math.random(),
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
      decals.push({ kind: "splatter", x: hit.x, y: hit.y, a: 0.5 });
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
    decals.push({ kind: "drip", x: m.x + m.face * 8, y: hy, w: 4, h: 16 + Math.round(Math.random() * 12), a: 0.85 });
    decals.push({ kind: "splatter", x: m.x, y: hy + 6, a: 0.8 });
    decals.push({ kind: "pool", pool: true, x: m.x, y: (m.ceil ? floorYAt(m.x, m.y) : m.y) - 2, w: 18, h: 4, a: 0.8 });
    if (m.latched) detachLeech(m, false);
    if (m.hp <= 0) {
      m.dead = true;
      m.hp = 0;
      m.latched = false;
      m.crumple = 0.01;
      decals.push({ kind: "pool", x: m.x, y: floorYAt(m.x, m.y) - 2, w: 20, h: 4, a: 0.9, pool: true, r: 12 });
      decals.push({ kind: "drag", x: m.x - 10, y: floorYAt(m.x, m.y) - 3, w: 22, a: 0.85 });
    }
  }

  function hurtPlayer(dmg, killer) {
    if (showcaseHold > 0) return;
    if (player.hurt > 0.4) return;
    player.hp -= dmg * 0.68;
    player.hurt = 0.55;
    player.stumble = 1;
    player.lean = (player.lean || 0) - player.face * 0.8;
    player.vx -= player.face * 28;
    shake = Math.min(12, shake + 6);
    const hit = dmg >= 20 ? "torso" : (Math.random() < 0.5 ? "arms" : "legs");
    woundLimb(hit, dmg >= 16 ? "cut" : "bruise", 1);
    if (dmg >= 24) woundLimb(hit, "bruise", 1);
    audio.hurt();
    syncBodyPanel();
    if (player.hp <= 0) killPlayer(killer);
  }

  function solidBox(x, y, hw, h, stepFeet) {
    const x0 = Math.floor((x - hw) / TILE);
    const x1 = Math.floor((x + hw) / TILE);
    const y0 = Math.floor((y - h) / TILE);
    const y1 = Math.floor((y - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!tileSolid(map, tx, ty)) continue;
        if (stepFeet != null && walkableFloor(tx, ty, stepFeet, x)) continue;
        return true;
      }
    }
    for (const p of map.props) {
      const box = propBox(p);
      if (!box) continue;
      if (player && player.mantleT > 0) continue;
      if (x + hw > box.x0 && x - hw < box.x1 && y > box.y0 && y - h < box.y1) return true;
    }
    return false;
  }

  function mantleAhead(dir) {
    if (!map || !dir) return null;
    let best = null;
    let bestD = 22;
    for (const p of map.props) {
      const box = propBox(p);
      if (!box || box.mode !== "mantle") continue;
      const gap = dir > 0 ? box.x0 - (player.x + 8) : (player.x - 8) - box.x1;
      if (gap < -6 || gap > bestD) continue;
      if (Math.abs(player.y - box.y1) > 18) continue;
      bestD = gap;
      best = box;
    }
    return best;
  }

  function ledgeAhead(dir) {
    if (!map || !dir || !player || nearStair()) return null;
    const probe = player.x + dir * 16;
    const here = playerFloorY(player.x, player.y);
    const there = floorYAt(probe, player.y - 24);
    const rise = here - there;
    if (rise < 18 || rise > 44) return null;
    const landX = probe + dir * 10;
    if (!clearStand(landX, there)) return null;
    const face = dir > 0 ? player.x + 8 : player.x - 8;
    return {
      x0: dir > 0 ? face : face - 8,
      x1: dir > 0 ? face + 8 : face,
      y0: there,
      y1: here,
      h: rise,
      ledge: true,
      landX,
      landY: there,
    };
  }

  function climbTarget(dir) {
    return mantleAhead(dir) || ledgeAhead(dir);
  }

  function climbEase(t) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  }

  function applyClimbPose(u) {
    const dir = player.climbDir || 1;
    const box = player.climbBox;
    if (!box) return;
    const floor = player.mantleFromY;
    const nearX = dir > 0 ? box.x0 - 11 : box.x1 + 11;
    const lipX = dir > 0 ? box.x0 + 2 : box.x1 - 2;
    const topX = (box.x0 + box.x1) * 0.5;
    const farX = player.mantleToX;
    const hangY = floor - Math.min(24, Math.max(16, box.h - 6));
    let x = player.x;
    let y = player.y;
    if (u < 0.18) {
      const t = climbEase(u / 0.18);
      x = player.mantleFromX + (nearX - player.mantleFromX) * t;
      y = floor;
    } else if (u < 0.36) {
      x = nearX;
      y = floor;
    } else if (u < 0.64) {
      const t = climbEase((u - 0.36) / 0.28);
      x = nearX + (lipX - nearX) * t * 0.45;
      y = floor + (hangY - floor) * t;
    } else if (u < 0.84) {
      const t = climbEase((u - 0.64) / 0.2);
      const fromX = nearX + (lipX - nearX) * 0.45;
      x = fromX + (lipX + dir * 4 - fromX) * t;
      y = hangY;
    } else {
      const t = climbEase((u - 0.84) / 0.16);
      const fromX = lipX + dir * 4;
      x = fromX + (farX - fromX) * t;
      y = hangY + (player.mantleToY - hangY) * t;
    }
    player.x = x;
    player.y = y;
    player.climbH = box.h;
    player.climbLift = Math.max(0, floor - y);
    // Keep both hands on the near lip until the leg comes over.
    const lipHold = u < 0.8;
    player.climbReach = lipHold
      ? (dir > 0 ? (box.x0 + 2 - x) : (x - (box.x1 - 2)))
      : 12;
    player.face = dir;
    player.aim = dir > 0 ? 0.42 : Math.PI - 0.42;
    player.mantle = u;
    player.vx = 0;
    player.vy = 0;
  }

  function clearStand(x, y) {
    if (x < 24 || x > map.pxW - 24) return false;
    const h = bodyH();
    return !solidBox(x, y, 8, h, y) && !playerPartsBlocked(x, y, h);
  }

  function beginMantle(box, dir) {
    let landX = box.landX != null ? box.landX : (dir > 0 ? box.x1 + 12 : box.x0 - 12);
    let landY = box.landY != null ? box.landY : playerFloorY(landX, player.y);
    if (!clearStand(landX, landY)) {
      const topX = (box.x0 + box.x1) * 0.5;
      if (!box.ledge && clearStand(topX, box.y0)) {
        landX = topX;
        landY = box.y0;
      } else {
        const backX = dir > 0 ? box.x0 - 12 : box.x1 + 12;
        player.x = backX;
        player.vx = 0;
        return false;
      }
    }
    player.mantleT = 0.001;
    player.mantleDur = Math.max(0.62, Math.min(0.9, 0.68 + box.h / 220));
    player.mantleFromX = player.x;
    player.mantleFromY = player.y;
    player.mantleToX = landX;
    player.mantleToY = landY;
    player.climbDir = dir;
    player.climbBox = box;
    player.climbProp = box.prop || null;
    player.climbLedge = !!box.ledge;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;
    applyClimbPose(0.001);
    audio.mantle();
    return true;
  }

  function unstickPlayer() {
    if (!player || player.mantleT > 0) return;
    if (clearStand(player.x, player.y)) {
      player.safeX = player.x;
      player.safeY = player.y;
      return;
    }
    for (let d = 2; d <= 28; d += 2) {
      for (const dir of [-1, 1]) {
        const x = player.x + dir * d;
        const y = playerFloorY(x, player.y);
        if (clearStand(x, y)) {
          player.x = x;
          player.y = y;
          player.vx = 0;
          return;
        }
      }
    }
    if (player.safeX != null) {
      player.x = player.safeX;
      player.y = player.safeY;
      player.vx = 0;
    }
  }

  function deckStandY(x, feetY) {
    const tx = Math.floor(x / TILE);
    let best = null;
    let bestD = 20;
    for (let dx = -3; dx <= 3; dx++) {
      for (let ty = 0; ty < map.h; ty++) {
        if (tileAt(map, tx + dx, ty) !== T.FLOOR) continue;
        const fy = ty * TILE;
        const d = Math.abs(fy - feetY);
        if (d <= bestD) { best = fy; bestD = d; }
      }
    }
    return best;
  }

  function stairIntent() {
    const up = keys.has("KeyW") || keys.has("ArrowUp") || input.stairUp;
    const down = keys.has("KeyS") || keys.has("ArrowDown") || input.stairDown;
    if (up !== down) return up ? -1 : 1;
    if (up || down) return 0;
    if (!input.touch) return 0;
    if (Math.abs(input.my) > 0.6 && Math.abs(input.my) > Math.abs(input.mx) + 0.05) return input.my < 0 ? -1 : 1;
    return 0;
  }

  function stairFooting(x, feetY) {
    const tx = Math.floor(x / TILE);
    for (let ty = 0; ty < map.h; ty++) {
      const tile = tileAt(map, tx, ty);
      if (tile !== T.STAIR_R && tile !== T.STAIR_L) continue;
      const sy = stairSurfaceY(tile, tx, ty, x);
      if (Math.abs(sy - feetY) <= 6) return true;
    }
    return false;
  }

  function midStairHold() {
    if (!player || map.outdoor || player.usingStairs || !player.onGround) return false;
    if (deckStandY(player.x, player.y) != null) return false;
    return stairFooting(player.x, player.y);
  }

  function smallTop(x, floor) {
    let top = floor;
    for (const box of stepBoxes()) {
      const h = floor - box.y0;
      if (h < 3 || h > 16) continue;
      if (x + 4 > box.x0 && x - 4 < box.x1 && box.y0 < top) top = box.y0;
    }
    return top;
  }

  function supportY(x, fromY) {
    const floor = playerFloorY(x, fromY);
    let top = floor;
    for (const box of stepBoxes()) {
      const h = floor - box.y0;
      // Body steps up onto low lips. Feet stay on the old walk cycle, with no per-leg lift.
      if (h < 4 || h > 28) continue;
      if (x + 7 > box.x0 && x - 7 < box.x1 && box.y0 < top) top = box.y0;
    }
    return top;
  }

  function footMarks() {
    const face = player.face || 1;
    const phase = player.walk || 0;
    const pace = player.strideScale || 1;
    const stride = (player.sprinting ? 12 : player.crouch ? 4 : 8) * pace;
    const wave = player.moving ? Math.sin(phase) : 0;
    return {
      nearX: player.x + face * (7 + wave * stride),
      farX: player.x - face * (6 - wave * stride),
      nearSwing: player.moving && wave > 0.05,
      farSwing: player.moving && wave < -0.05,
      wave,
    };
  }

  function plantedBodyY() {
    const floor = supportY(player.x, player.y);
    const marks = footMarks();
    const nearTop = smallTop(marks.nearX, floor);
    const farTop = smallTop(marks.farX, floor);
    // Stand on the lower planted foot so the other leg can rise onto the debris.
    const plants = [];
    if (!marks.nearSwing) plants.push(nearTop);
    if (!marks.farSwing) plants.push(farTop);
    if (!plants.length) plants.push(floor);
    return Math.max(...plants);
  }

  function updateFeet(dt) {
    if (!player || !map || player.mantleT > 0) return;
    const floor = playerFloorY(player.x, player.y);
    const marks = footMarks();
    const face = player.face || 1;
    const nearTop = smallTop(marks.nearX, floor);
    const farTop = smallTop(marks.farX, floor);
    const ahead = floor - smallTop(player.x + face * 18, floor);
    const body = player.y;
    // Foot lift is measured from the body, so a planted foot sits on the debris while the torso stays down.
    const nearPlant = Math.max(0, body - nearTop);
    const farPlant = Math.max(0, body - farTop);
    const swingBoost = ahead > 1 ? 5 : 3.2;
    const wantR = marks.nearSwing ? Math.max(nearPlant, ahead > 1 ? ahead + swingBoost : 3.2) : nearPlant;
    const wantL = marks.farSwing ? Math.max(farPlant, ahead > 1 ? ahead + 3.5 : 2.2) : farPlant;
    const k = Math.min(1, dt * 14);
    player.footLiftR = (player.footLiftR || 0) + (wantR - (player.footLiftR || 0)) * k;
    player.footLiftL = (player.footLiftL || 0) + (wantL - (player.footLiftL || 0)) * k;
    player.footPlantR = nearPlant;
    player.footPlantL = farPlant;
  }

  function playerFloorY(x, fromY) {
    if (!map.outdoor && player && player.usingStairs) return floorYAt(x, fromY);
    if (!map.outdoor && player) {
      const deck = deckStandY(x, player.y);
      if (deck != null) return deck;
      if (player.onGround && stairFooting(player.x, player.y)) return player.y;
    }
    return floorYAt(x, fromY);
  }

  function nearStair() {
    const tx = Math.floor(player.x / TILE);
    const y0 = Math.floor((player.y - 28) / TILE);
    const y1 = Math.floor((player.y + 4) / TILE);
    let best = 0;
    let bestD = 40;
    for (let ty = y0; ty <= y1; ty++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tile = tileAt(map, tx + dx, ty);
        if (tile !== T.STAIR_R && tile !== T.STAIR_L) continue;
        const sy = stairSurfaceY(tile, tx + dx, ty, clamp(player.x, (tx + dx) * TILE, (tx + dx) * TILE + TILE));
        const d = Math.abs(player.y - sy) + Math.abs(player.x - ((tx + dx) * TILE + 16)) * 0.35;
        if (d < bestD) { bestD = d; best = tile; }
      }
    }
    return best;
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
    const touchMove = input.touch && Math.abs(input.mx) > 0.14;
    const left = keys.has("KeyA") || keys.has("ArrowLeft") || (touchMove && input.mx < 0);
    const right = keys.has("KeyD") || keys.has("ArrowRight") || (touchMove && input.mx > 0);
    const climbUp = keys.has("KeyW") || keys.has("ArrowUp") || input.my < -0.45 || input.stairUp;
    const climbDown = keys.has("KeyS") || keys.has("ArrowDown") || input.my > 0.45 || input.stairDown;
    const stair = nearStair();
    if (!stair) { input.stairUp = false; input.stairDown = false; }
    const wantCrouch = !onLadder() && (keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyC") || input.crouch);
    player.crouch = !!wantCrouch && player.onGround;
    player.climbing = onLadder() && (climbUp || climbDown || player.climbing && Math.abs(input.my) > 0.2);
    const stairDir = stairIntent();
    const wantStair = !!stair && !map.outdoor && stairDir !== 0;
    if (wantStair) player.usingStairs = true;
    else if (player.usingStairs) {
      const deck = map.outdoor ? null : deckStandY(player.x, player.y);
      if (stairDir === 0 || !stair || (deck != null && Math.abs(player.y - deck) <= 3)) player.usingStairs = false;
    }
    if ((stair || player.usingStairs) && (keys.has("KeyW") || keys.has("ArrowUp"))) stairJumpBlock = true;
    const stairMove = !!player.usingStairs && player.onGround && !player.climbing && stairDir !== 0;
    if ((player.search || 0) > 0) {
      input.jump = false;
      input.mx = 0;
    }

    let ix = 0;
    let moveMag = 1;
    if (stairMove) {
      const uphill = stair === T.STAIR_R ? 1 : -1;
      ix = stairDir < 0 ? uphill : -uphill;
    } else if (midStairHold()) {
      ix = 0;
    } else {
      if (left) ix -= 1;
      if (right) ix += 1;
      if (touchMove && !keys.has("KeyA") && !keys.has("KeyD") && !keys.has("ArrowLeft") && !keys.has("ArrowRight")) {
        moveMag = Math.min(1, Math.abs(input.mx));
      }
      if ((player.search || 0) > 0) ix = 0;
    }
    const analogRun = input.touch && moveMag >= 0.88 && ix !== 0;
    const sprint = ((keys.has("ShiftLeft") || keys.has("ShiftRight") || input.sprint || analogRun) && player.stam > 1 && ix !== 0 && !player.climbing && !legsBroken() && !player.crouch);
    player.sprinting = !!sprint;
    player.backpedal = ix !== 0 && Math.sign(ix) !== player.face;
    let speed = player.backpedal ? 30 : 48;
    if (touchMove && !sprint && !player.crouch) {
      const t = clamp((moveMag - 0.14) / 0.72, 0, 1);
      speed = (player.backpedal ? 16 : 20) + t * (player.backpedal ? 14 : 28);
    }
    if (player.crouch) speed = 26;
    if (sprint && !player.crouch) speed = 108;
    if (player.hp < player.maxHp * 0.38) speed *= 0.72;
    const load = loadRatio(carryKg());
    if (load > 0.7) speed *= clamp(1 - (load - 0.7) * 0.85, 0.52, 1);
    if (legsBroken()) speed *= 0.4;
    else if (player.limbs.legs.broken) speed *= 0.82;
    if (player.limbs.legs.bruise > 0 || player.limbs.legs.pain > 0) speed *= 0.9;
    player.limp = legsBroken() || !!(player.limbs.legs.broken && player.limbs.legs.splinted) || player.hp < player.maxHp * 0.38;
    player.jumpLock = Math.max(0, (player.jumpLock || 0) - dt);
    const target = ix * speed * (touchMove && !sprint ? 1 : 1);
    const prevVx = player.vx;
    const wasGround = player.onGround;
    const fallVy = player.vy;
    // weighty inertia: slower spool-up, longer slide on release
    player.vx += (target - player.vx) * Math.min(1, dt * (player.onGround ? 6.2 : 2.4));
    if (ix === 0) player.vx *= Math.max(0, 1 - dt * 7.2);
    if (player.stumble > 0.2) player.vx *= Math.max(0, 1 - dt * 1.4);

    const jumpPressed = input.jump || ((keys.has("KeyW") || keys.has("ArrowUp")) && !onLadder() && !stair && !player.usingStairs && !stairJumpBlock);
    const mantleDir = ix || player.face || 1;
    const mantleBox = player.onGround && !player.crouch && !player.climbing ? climbTarget(mantleDir) : null;
    const spaceClimb = keys.has("Space") && mantleBox && player.jumpLock <= 0;
    if (player.mantleT > 0) {
      if (!player.climbFreeze) player.mantleT += dt;
      const u = Math.min(1, player.mantleT / player.mantleDur);
      applyClimbPose(u);
      input.jump = false;
      if (u >= 1 && !player.climbFreeze) {
        player.x = player.mantleToX;
        player.y = player.mantleToY;
        player.mantleT = 0;
        player.mantle = 0;
        player.climbH = 0;
        player.climbLift = 0;
        player.climbReach = 0;
        player.climbProp = null;
        player.climbBox = null;
        player.climbLedge = false;
        player.onGround = true;
        player.vy = 0;
        player.vx = 0;
      }
    } else {
    if ((jumpPressed || spaceClimb) && mantleBox && player.jumpLock <= 0) {
      beginMantle(mantleBox, mantleDir);
      player.jumpLock = 0.28;
      input.jump = false;
      keys.delete("KeyW");
      keys.delete("ArrowUp");
      if (spaceClimb) climbSpaceLock = true;
    } else if (jumpPressed && player.onGround && !player.climbing && player.jumpLock <= 0 && !player.crouch) {
      player.vy = legsBroken() ? -170 : -302;
      player.onGround = false;
      player.fallFrom = player.y;
      player.jumpLock = 0.22;
      input.jump = false;
      keys.delete("KeyW");
      keys.delete("ArrowUp");
    }

    if (player.mantleT > 0) {
      // mantle owns the body this frame
    } else if (player.climbing) {
      player.vy = (climbDown ? 1 : climbUp ? -1 : 0) * 42;
      player.onGround = false;
    } else {
      player.vy += 1040 * dt;
      if (player.vy > 440) player.vy = 440;
    }

    if (!(player.mantleT > 0)) {
    const nx = player.x + player.vx * dt;
    const blockedMove = solidBox(nx, player.y, 8, bodyH(), player.y) || playerPartsBlocked(nx, player.y, bodyH()) || monsterBlocks(nx, player.y, bodyH());
    if (midStairHold()) {
      player.vx = 0;
    } else if (!blockedMove) player.x = nx;
    else {
      const dir = ix || Math.sign(player.vx) || player.face;
      const box = player.onGround && !player.crouch ? climbTarget(dir) : null;
      if (!(box && beginMantle(box, dir))) player.vx = 0;
    }

    if (player.onGround && !player.climbing && !(player.mantleT > 0)) {
      const step = supportY(player.x, player.y);
      const rise = player.y - step;
      if (rise > 0.35 && rise <= 18 && !playerPartsBlocked(player.x, step, bodyH())) {
        // Body height follows the planted feet instead of snapping onto the lip.
        player.y += (step - player.y) * Math.min(1, dt * 7);
        if (Math.abs(player.y - step) < 0.35) player.y = step;
        player.vy = 0;
      } else if (rise > 18 && rise <= 34 && !playerPartsBlocked(player.x, step, bodyH())) {
        player.y = step;
        player.vy = 0;
      } else if (rise < -0.35 && rise >= -18) {
        player.y += (step - player.y) * Math.min(1, dt * 7);
        if (Math.abs(player.y - step) < 0.35) player.y = step;
        player.vy = 0;
      } else if (rise < -18 && rise >= -34) {
        player.y = step;
        player.vy = 0;
      } else if (rise < -34) {
        player.onGround = false;
        player.fallFrom = player.y;
      } else {
        player.y += (step - player.y) * Math.min(1, dt * 10);
        player.vy = 0;
      }
    }

    const ny = player.y + player.vy * dt;
    if (player.mantleT > 0) {
      // already placed by the mantle arc
    } else if (player.onGround && !player.climbing) {
      // Stay planted while the body eases onto a low step. A tight landing window
      // used to drop the soldier through the deck halfway up the lip.
      player.vy = 0;
    } else if (player.vy >= 0 && !player.climbing) {
      const foot = supportY(player.x, player.y - 8);
      if (ny >= foot - 1 && player.y <= foot + 14) {
        player.y = foot;
        player.vy = 0;
        player.onGround = true;
      } else if (!solidBox(player.x, ny, 8, bodyH(), ny) && !playerPartsBlocked(player.x, ny, bodyH())) {
        player.y = ny;
        player.onGround = false;
      } else {
        player.vy = 0;
      }
    } else if (!solidBox(player.x, ny, 8, bodyH(), ny) && !playerPartsBlocked(player.x, ny, bodyH())) {
      player.y = ny;
    } else player.vy = 0;
    }
    }
    player.step = supportY(player.x, player.y) < playerFloorY(player.x, player.y) - 2 ? 1 : Math.max(0, (player.step || 0) - dt * 5);
    unstickPlayer();

    if (wasGround && !player.onGround && player.fallFrom == null) player.fallFrom = player.y;
    if (!wasGround && player.onGround) {
      const drop = player.y - (player.fallFrom == null ? player.y : player.fallFrom);
      if (fallVy > 90) {
        player.land = Math.min(1, fallVy / 280);
        player.lean = (player.lean || 0) + Math.sign(player.vx || player.face) * 0.45;
      }
      if (drop > 56) applyFallTrauma(drop);
      player.fallFrom = player.y;
    }
    if (player.onGround) player.fallFrom = player.y;
    const wantLean = clamp(player.vx / 52, -1.2, 1.2) + (ix !== 0 && Math.sign(ix) !== Math.sign(prevVx || ix) ? ix * 0.25 : 0);
    player.lean = (player.lean || 0) + (wantLean - (player.lean || 0)) * Math.min(1, dt * 7);
    player.land = Math.max(0, (player.land || 0) - dt * 3.4);
    player.stumble = Math.max(0, (player.stumble || 0) - dt * 1.5);

    player.x = clamp(player.x, 24, map.pxW - 24);
    player.moving = Math.abs(player.vx) > 8 || player.climbing;
    if (player.moving) {
      player.walk += dt * (sprint ? 11 : player.backpedal ? 6 : 8) * (player.hp < player.maxHp * 0.38 || legsBroken() ? 0.7 : 1);
      footT -= dt;
      if (footT <= 0 && player.onGround) {
        footT = sprint ? 0.28 : 0.42;
        audio.footstep(!map.outdoor, player.hp < player.maxHp * 0.38);
      }
    }
    const stamMax = player.stamMax || 160;
    if (sprint) player.stam = Math.max(0, player.stam - dt * 14 * (1 + Math.max(0, load - 0.5)));
    else player.stam = Math.min(stamMax, player.stam + dt * 34);
    const bleed = bleedRate(player.limbs);
    if (bleed > 0 && showcaseHold <= 0) {
      player.hp -= bleed * dt * 0.55;
      if (Math.random() < dt * 7) {
        decals.push({ kind: "splatter", x: player.x, y: player.y - 3, a: 0.7 });
      }
      if (player.hp <= 0) killPlayer();
    }
    if (player.lamp) {
      player.lampBat = Math.max(0, player.lampBat - dt * 1.15);
      if (player.lampBat <= 0) player.lamp = false;
    } else player.lampBat = Math.min(100, player.lampBat + dt * 0.35);

    // aim
    const aimingNow = (input.touch && input.aimHeld && (Math.abs(input.aimX) > 0.2 || Math.abs(input.aimY) > 0.2))
      || (!input.touch && !!input.mouseWorld);
    if (showcaseHold > 0) {
      // staged poses keep the authored aim so screenshots can show head and gun tracking
    } else if (input.touch && input.aimHeld && (Math.abs(input.aimX) > 0.2 || Math.abs(input.aimY) > 0.2)) {
      player.aim = Math.atan2(input.aimY, input.aimX);
    } else if (!input.touch && input.mouseWorld) {
      player.aim = Math.atan2(input.mouseWorld.y - (player.y - (player.crouch ? 28 : 42)), input.mouseWorld.x - player.x);
    } else if (!aimingNow && ix !== 0) {
      player.face = ix < 0 ? -1 : 1;
      player.aim = player.face > 0 ? 0 : Math.PI;
    }
    if (settings().aimAssist && aimingNow && showcaseHold <= 0) {
      let best = null;
      let bestD = 220;
      for (const m of monsters) {
        if (m.dead) continue;
        const d = Math.hypot(m.x - player.x, (m.y - 18) - (player.y - 42));
        if (d < bestD) { bestD = d; best = m; }
      }
      if (best) {
        const want = Math.atan2((best.y - 18) - (player.y - 42), best.x - player.x);
        player.aim += angDiff(want, player.aim) * 0.08;
      }
    }
    if (showcaseHold <= 0) {
      const arms = player.limbs.arms;
      const sway = (arms.broken && !arms.splinted ? 0.07 : 0) + arms.cut * 0.012 + arms.bruise * 0.008 + arms.pain * 0.006;
      if (sway) player.aim += Math.sin(time * 11) * sway;
      if ((player.aimShake || 0) > 0) {
        player.aimShake = Math.max(0, player.aimShake - dt);
        player.aim += Math.sin(time * 38) * 0.07 * player.aimShake;
      }
    }
    if (aimingNow || showcaseHold > 0) {
      // Head tracks the aim; the body only turns once the aim crosses behind.
      const facingAim = Math.cos(player.aim) * (player.face || 1);
      if (facingAim < -0.32) player.face = Math.cos(player.aim) < 0 ? -1 : 1;
    }
    const lookPitch = Math.atan2(Math.sin(player.aim), Math.cos(player.aim) * (player.face || 1));
    const headWant = Math.max(-0.42, Math.min(0.46, lookPitch));
    const headEase = 1 - Math.exp(-dt / 0.11);
    player.headPitch = (player.headPitch || 0) + (headWant - (player.headPitch || 0)) * headEase;
    updateSearch(dt);
    updateLegTrail(dt);
    if (player.prevFace != null && player.prevFace !== player.face) player.turn = 1;
    player.prevFace = player.face;
    player.turn = Math.max(0, (player.turn || 0) - dt * 5.5);
    player.crouchAmt = (player.crouchAmt || 0) + ((player.crouch ? 1 : 0) - (player.crouchAmt || 0)) * Math.min(1, dt * 9);
    updateGunTuck();

    player.recoil = Math.max(0, player.recoil - dt * 10);
    player.hurt = Math.max(0, player.hurt - dt);
    for (const gs of Object.values(player.guns)) {
      gs.cool = Math.max(0, gs.cool - dt);
      if (gs.reloading > 0 && showcaseHold <= 0) {
        const prev = gs.reloading;
        const total = GUNS[gs.id].reload * reloadScale();
        gs.reloading -= dt;
        if (gs.id === player.gun) player.reload = Math.max(0, 1 - gs.reloading / Math.max(0.05, total));
        if (gs.id === player.gun && !player.reloadDrop && player.reload > 0.32) {
          player.reloadDrop = true;
          casings.push({
            x: player.x + player.face * 6,
            y: player.y - 28,
            vx: player.face * (18 + Math.random() * 16) + player.vx * 0.2,
            vy: -30 - Math.random() * 20,
            kind: "mag",
            life: 16,
            grounded: false,
          });
        }
        if (prev > gs.reloading + 0.4 && gs.reloadStage < 2) {
          gs.reloadStage++;
          audio.reload(gs.reloadStage, gs.id);
        }
        if (gs.reloading <= 0) {
          const def = GUNS[gs.id];
          const need = def.mag - gs.mag;
          const take = Math.min(need, gs.reserve);
          gs.mag += take;
          gs.reserve -= take;
          gs.reloading = 0;
          if (gs.id === player.gun) player.reload = 0;
          audio.reload(2, gs.id);
        }
      }
    }
    if (!player.guns[player.gun] || player.guns[player.gun].reloading <= 0) player.reload = 0;

    updateAimFire();
    if (!keys.has("Space")) climbSpaceLock = false;
    const climbBusy = player.mantleT > 0 || climbSpaceLock || (player.onGround && climbTarget(player.face || 1));
    if (input.fire || input.fireQueued || (keys.has("Space") && !climbBusy)) fire();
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
      useMedkit();
    }
    if (input.interact || keys.has("KeyE")) {
      input.interact = false;
      keys.delete("KeyE");
      interact();
    } else input.interact = false;

    updatePrompt();
  }

  function sealBounds(seal) {
    let top = Infinity;
    let bot = -Infinity;
    for (const t of seal.tiles) {
      top = Math.min(top, t.ty * TILE);
      bot = Math.max(bot, t.ty * TILE + TILE);
    }
    return { top, bot, cx: seal.tx * TILE + TILE / 2 };
  }

  function doorReachable(seal) {
    if (!player || !seal || seal.open) return false;
    const b = sealBounds(seal);
    if (!Number.isFinite(b.top)) return false;
    // either side, same floor: collision keeps the body about 24px from the hatch center
    if (Math.abs(player.x - b.cx) > 46) return false;
    return player.y >= b.bot - 8 && player.y <= b.bot + 16;
  }

  function nearestInteract() {
    let door = null;
    let doorD = 46;
    for (const seal of map.seals) {
      if (!doorReachable(seal)) continue;
      const b = sealBounds(seal);
      const d = Math.abs(player.x - b.cx);
      if (d < doorD) { doorD = d; door = seal; }
    }
    if (door) {
      const b = sealBounds(door);
      return { kind: "door", ref: door, x: b.cx, y: player.y - 14 };
    }
    let exit = null;
    let exitD = 30;
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (map.tiles[y][x] !== T.EXIT) continue;
        const d = len(player.x - (x * TILE + 16), (player.y - 14) - (y * TILE + 16));
        if (d < exitD) { exitD = d; exit = { kind: "exit", ref: null, x: x * TILE + 16, y: y * TILE + 16 }; }
      }
    }
    if (exit) return exit;
    let best = null;
    let bestD = 28;
    const consider = (x, y, kind, ref) => {
      const d = len(player.x - x, (player.y - 14) - y);
      if (d < bestD) { bestD = d; best = { kind, ref, x, y }; }
    };
    for (const p of map.pickups) if (!p.taken) consider(p.x, p.y, "pickup", p);
    for (const n of map.notes) consider(n.x, n.y, "note", n);
    return best;
  }

  function updatePrompt() {
    prompt = "";
    const it = nearestInteract();
    if (it) {
      if (it.kind === "door") prompt = it.ref.locked ? "E / USE  ·  LOCKED HATCH" : it.ref.open ? "" : "E / USE  ·  OPEN HATCH";
      else if (it.kind === "pickup") prompt = ["crate", "locker", "medcrate", "ammocase", "supply"].includes(it.ref.kind) ? "E / USE  ·  SEARCH" : it.ref.kind === "fuel" ? "E / USE  ·  TAKE FUEL" : "E / USE  ·  TAKE";
      else if (it.kind === "note") prompt = "E / USE  ·  READ CONSOLE";
      else if (it.kind === "exit") prompt = objectiveDone ? "E / USE  ·  EXTRACT" : "EXTRACTION SEALED";
    }
    if (latchedLeech()) prompt = "E / USE  ·  RIP LEECH OFF";
    else if (onLadder()) prompt = prompt || "W/S  ·  CLIMB LADDER";
    else if (nearStair() && !map.outdoor) prompt = prompt || "W/S  ·  TAKE STAIRS";
  }

  function grantLoot(loot, searched) {
    const prefix = searched ? "SEARCHED  ·  " : "";
    if (loot === "ammo") {
      player.guns[player.gun].reserve += searched ? 8 : 8;
      toast(prefix + "AMMUNITION");
    } else if (loot === "bandage" || loot === "splint" || loot === "painkillers") {
      player.inv[loot] = (player.inv[loot] || 0) + 1;
      toast(prefix + ITEMS[loot].name);
    } else if (loot === "med" || loot === "medkit") {
      if (player.inv.medkit < medCap()) player.inv.medkit++;
      carried.med = player.inv.medkit;
      toast(prefix + "TRAUMA KIT");
    } else {
      save().scrap += 8;
      runScrap += 8;
      persist();
      toast(prefix + "SCRAP");
    }
    syncBodyPanel();
  }

  function beginSearch(pickup) {
    if (!player || player.searchT > 0 || !pickup || pickup.taken) return;
    player.searchT = 0.001;
    player.searchDur = 0.68;
    player.search = 0.001;
    player.searchPickup = pickup;
    player.searchGranted = false;
    player.vx = 0;
    audio.rummage();
  }

  function updateSearch(dt) {
    if (!player || !(player.searchT > 0)) return;
    player.searchT += dt;
    player.search = Math.min(1, player.searchT / (player.searchDur || 0.68));
    player.vx = 0;
    player.moving = false;
    if (!player.searchGranted && player.search >= 0.52) {
      player.searchGranted = true;
      if (player.searchPickup && !player.searchPickup.taken) takePickup(player.searchPickup);
    }
    if (player.searchT >= (player.searchDur || 0.68)) {
      player.searchT = 0;
      player.search = 0;
      player.searchPickup = null;
      player.searchGranted = false;
    }
  }

  function updateLegTrail(dt) {
    if (!player) return;
    for (const d of decals) {
      if (!d.trail) continue;
      d.life -= dt;
      d.a = Math.max(0, (d.life / d.lifeMax) * 0.88);
    }
    for (let i = decals.length - 1; i >= 0; i--) {
      if (decals[i].trail && decals[i].life <= 0) decals.splice(i, 1);
    }
    const legs = player.limbs && player.limbs.legs;
    if (!legs || !legs.broken || legs.splinted || !player.onGround) return;
    player.bloodT = (player.bloodT || 0) - dt;
    const moving = Math.abs(player.vx) > 8;
    if (!moving && player.bloodT > 0) return;
    if (player.bloodT > 0) return;
    player.bloodT = moving ? 0.11 : 0.42;
    let trails = 0;
    for (const d of decals) if (d.trail) trails++;
    if (trails >= 36) {
      const idx = decals.findIndex((d) => d.trail);
      if (idx >= 0) decals.splice(idx, 1);
    }
    decals.push({
      kind: "splatter",
      trail: true,
      x: player.x - (player.face || 1) * 3 + (Math.random() * 4 - 2),
      y: player.y - 1,
      a: 0.88,
      life: 6.5,
      lifeMax: 6.5,
    });
  }

  function takePickup(p) {
    if (p.taken) return;
    if (p.kind === "crate" || p.kind === "locker" || p.kind === "medcrate" || p.kind === "ammocase" || p.kind === "supply") {
      p.taken = true;
      const fallback = p.kind === "ammocase" ? "ammo" : p.kind === "medcrate" ? "bandage" : ((p.loot === "med") ? "medkit" : p.loot);
      grantLoot(fallback || "scrap", true);
      audio.pickup();
      return;
    }
    p.taken = true;
    if (p.kind === "key") { carried.key = true; objectiveDone = map.need === "key"; toast(map.id === 3 ? "REACTOR OVERRIDE KEY" : "DOCKING KEYCARD"); }
    else if (p.kind === "cell") { carried.cell = true; objectiveDone = map.need === "cell"; toast("POWER CELL"); }
    else if (p.kind === "fuel") {
      carried.fuel = (carried.fuel || 0) + 1;
      player.inv.fuel = carried.fuel;
      objectiveDone = carried.fuel >= 10;
      toast("FUEL TUBE  " + carried.fuel + "/10");
    }
    else if (p.kind === "ammo") { player.guns[player.gun].reserve += 8; toast("AMMUNITION"); }
    else if (p.kind === "med") { grantLoot("medkit", false); }
    else if (p.kind === "scrap") { save().scrap += p.amount || 10; runScrap += p.amount || 10; persist(); toast("SCRAP"); }
    audio.pickup();
    syncBodyPanel();
  }

  function useMedkit() {
    if (!player || player.inv.medkit <= 0) {
      toast("NO TRAUMA KIT");
      return;
    }
    player.inv.medkit--;
    carried.med = player.inv.medkit;
    for (const id of LIMBS) {
      const part = player.limbs[id];
      part.cut = 0;
      part.bleed = 0;
      part.bruise = Math.max(0, part.bruise - 1);
      part.pain = Math.max(0, part.pain - 1);
      if (part.broken) part.splinted = true;
    }
    player.hp = Math.min(player.maxHp, player.hp + 36);
    audio.pickup();
    toast("TRAUMA KIT APPLIED");
    syncBodyPanel();
  }

  function limbNeeds(id, kind) {
    const part = player.limbs[id];
    if (kind === "bandage") return part.cut > 0 || part.bleed > 0;
    if (kind === "splint") return part.broken && !part.splinted;
    if (kind === "painkillers") return part.bruise > 0 || part.pain > 0;
    if (kind === "medkit") return true;
    return false;
  }

  function applySupply(kind) {
    if (!player || !player.inv[kind]) {
      toast("NONE LEFT");
      return;
    }
    if (kind !== "medkit" && !limbNeeds(selectedLimb, kind)) {
      const match = LIMBS.find((id) => limbNeeds(id, kind));
      if (match) selectedLimb = match;
    }
    const part = player.limbs[selectedLimb];
    if (kind === "bandage") {
      if (part.cut <= 0 && part.bleed <= 0) { toast("NO CUT ON THAT LIMB"); return; }
      part.cut = 0;
      part.bleed = 0;
      player.inv.bandage--;
      toast("BANDAGE  ·  BLEEDING STOPPED");
    } else if (kind === "splint") {
      if (!part.broken || part.splinted) { toast("NO OPEN FRACTURE"); return; }
      part.splinted = true;
      player.inv.splint--;
      toast("SPLINT SET");
    } else if (kind === "painkillers") {
      if (part.bruise <= 0 && part.pain <= 0) { toast("NO PAIN THERE"); return; }
      part.bruise = 0;
      part.pain = 0;
      player.inv.painkillers--;
      player.stam = Math.min(player.stamMax || 160, player.stam + 22);
      toast("PAIN DOWN");
    } else if (kind === "medkit") {
      useMedkit();
      return;
    } else return;
    audio.pickup();
    syncBodyPanel();
  }

  function limbStatus(part) {
    const bits = [];
    if (part.broken) bits.push(part.splinted ? "SPLINTED" : "BROKEN");
    if (part.bleed > 0 || part.cut > 0) bits.push("CUT");
    if (part.bruise > 0 || part.pain > 0) bits.push("BRUISED");
    return bits.join(" · ") || "OK";
  }

  function syncBodyPanel() {
    const panel = document.getElementById("kit-panel");
    if (!panel || !player) return;
    panel.classList.toggle("hidden", !panelOpen);
    panel.setAttribute("aria-hidden", panelOpen ? "false" : "true");
    if (!panelOpen) return;
    const kg = carryKg();
    const weight = document.getElementById("weight-read");
    if (weight) weight.textContent = `${kg.toFixed(1)} / ${MAX_CARRY.toFixed(1)} KG`;
    const sil = document.getElementById("body-sil");
    if (sil) {
      drawBodySilhouette(sil, player.limbs, selectedLimb);
      if (!sil._limbPick) {
        sil._limbPick = true;
        sil.addEventListener("click", (e) => {
          const rect = sil.getBoundingClientRect();
          selectedLimb = limbAtBody(sil, e.clientX - rect.left, e.clientY - rect.top);
          syncBodyPanel();
        });
      }
    }
    const list = document.getElementById("limb-list");
    if (list) {
      list.innerHTML = "";
      for (const id of LIMBS) {
        const btn = document.createElement("button");
        btn.type = "button";
        const part = player.limbs[id];
        btn.className = "limb-btn" + (selectedLimb === id ? " sel" : "") + (part.bleed || part.cut ? " cut" : "") + (part.bruise || part.pain ? " bruise" : "") + (part.broken ? " broken" : "");
        btn.textContent = id.toUpperCase() + "  " + limbStatus(part);
        btn.addEventListener("click", () => { selectedLimb = id; syncBodyPanel(); });
        list.appendChild(btn);
      }
    }
    const grid = document.getElementById("inv-grid");
    if (grid) {
      grid.innerHTML = "";
      const slots = [];
      for (const id of save().owned) slots.push({ kind: id, name: id === "pistol" ? "PISTOL" : id === "carbine" ? "CARBINE" : GUNS[id].name.split(" ").slice(-1)[0], count: id === player.gun ? "EQ" : "1", use: null });
      let rounds = 0;
      for (const gs of Object.values(player.guns)) rounds += (gs.mag || 0) + (gs.reserve || 0);
      slots.push({ kind: "ammo", name: "AMMO", count: String(rounds), use: null });
      for (const id of ["bandage", "splint", "painkillers", "medkit"]) slots.push({ kind: id, name: ITEMS[id].name, count: String(player.inv[id] || 0), use: id });
      slots.push({ kind: "scrap", name: "SCRAP", count: String(save().scrap), use: null });
      const need = player.limbs[selectedLimb];
      for (const slot of slots) {
        const btn = document.createElement("button");
        btn.type = "button";
        const match = slot.use === "medkit" || (slot.use === "bandage" && (need.cut || need.bleed)) || (slot.use === "splint" && need.broken && !need.splinted) || (slot.use === "painkillers" && (need.bruise || need.pain));
        btn.className = "inv-slot" + (match ? " match" : "");
        const icon = document.createElement("canvas");
        icon.width = 40;
        icon.height = 40;
        icon.className = "inv-ico";
        drawItemIcon(icon, slot.kind);
        const label = document.createElement("span");
        label.textContent = slot.name;
        const count = document.createElement("b");
        count.textContent = slot.count;
        btn.append(icon, label, count);
        if (slot.use) btn.addEventListener("click", () => applySupply(slot.use));
        grid.appendChild(btn);
      }
    }
  }

  function setPanel(open) {
    if (mode !== "play" && open) return;
    panelOpen = !!open;
    if (panelOpen) {
      selectedLimb = LIMBS.find((id) => partHurt(player.limbs[id])) || selectedLimb;
      if (player.limbs.legs.broken || player.limbs.legs.bleed) selectedLimb = "legs";
      input.fire = false;
    }
    syncBodyPanel();
    syncCursor();
  }

  function syncCursor() {
    const body = document.body;
    body.classList.remove("cursor-aim", "cursor-hand", "play-cursor");
    if (input.touch || mode !== "play" || panelOpen) return;
    body.classList.add("play-cursor");
    body.classList.add(hoverHand ? "cursor-hand" : "cursor-aim");
  }

  function adoptMouse() {
    if (!input.touch) return;
    input.touch = false;
    input.mx = 0;
    input.my = 0;
    input.aimHeld = false;
    input.aimX = 0;
    input.aimY = 0;
    input.fire = false;
    if (mode === "play") document.getElementById("touch").classList.add("hidden");
    syncCursor();
  }

  function drawCrosshair() {
    if (input.touch || mode !== "play" || !input.mouseScreen || panelOpen) return;
    const x = Math.round(input.mouseScreen.x);
    const y = Math.round(input.mouseScreen.y);
    const hand = hoverHand;
    ctx.fillStyle = "#080a0d";
    ctx.fillRect(x - 8, y - 1, 5, 3);
    ctx.fillRect(x + 4, y - 1, 5, 3);
    ctx.fillRect(x - 1, y - 8, 3, 5);
    ctx.fillRect(x - 1, y + 4, 3, 5);
    ctx.fillStyle = hand ? "#efe2b8" : "#f2f4f6";
    ctx.fillRect(x - 7, y, 4, 1);
    ctx.fillRect(x + 4, y, 4, 1);
    ctx.fillRect(x, y - 7, 1, 4);
    ctx.fillRect(x, y + 4, 1, 4);
    ctx.fillStyle = hand ? "#c4a060" : "#c9322e";
    ctx.fillRect(x, y, 1, 1);
  }

  function detachLeech(m, ripped) {
    if (!m || !m.latched) return;
    m.latched = false;
    m.latchAge = 0;
    m.ceil = false;
    m.x = clamp(player.x + player.face * 46, 24, map.pxW - 24);
    m.y = floorYAt(m.x, player.y);
    m.stagger = 0.8;
    m.latchCool = 2.4;
    if (ripped) {
      hurtPlayer(8);
      toast("LEECH RIPPED OFF");
    } else toast("LEECH DROPPED OFF");
  }

  function latchedLeech() {
    return monsters.find((m) => m.type === "leech" && m.latched && !m.dead) || null;
  }

  function interact() {
    const stuck = latchedLeech();
    if (stuck) {
      detachLeech(stuck, true);
      return;
    }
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
      seal.slide = seal.slide || 0;
      audio.door();
      toast("HATCH OPENING");
    } else if (it.kind === "pickup") {
      const box = it.ref;
      if (box.kind === "crate" || box.kind === "locker" || box.kind === "medcrate" || box.kind === "ammocase" || box.kind === "supply") beginSearch(box);
      else takePickup(box);
    }
    else if (it.kind === "note") toast(it.ref.text);
    else if (it.kind === "exit") {
        if (!objectiveDone) {
        toast(map.need === "fuel" ? "NEED 10 FUEL TUBES BEFORE THE POD WILL LIFT" : "EXTRACTION LOCKED UNTIL THE DECK OBJECTIVE IS DONE");
        return;
      }
      completeDeck();
    }
  }

  function completeDeck() {
    const s = save();
    if (!s.cleared.includes(currentDeck)) s.cleared.push(currentDeck);
    const next = currentDeck + 1;
    if (next <= 4 && !s.unlocked.includes(next)) s.unlocked.push(next);
    s.scrap += 20;
    persist();
    if (currentDeck === 3) {
      crashT = 8.4;
      crashSkipLock = 0.45;
      mode = "crash";
      shake = 0;
      audio.sting();
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
      return;
    }
    mode = "clear";
    document.getElementById("clear-copy").textContent = currentDeck === 4
      ? "Escape pod clear of the crash site. Scrap banked."
      : `${map.name} secured. Scrap banked. ${next <= 4 ? "Next deck unlocked." : "All decks walked."}`;
    document.getElementById("screen-clear").classList.remove("hidden");
    ui.hud.classList.add("hidden");
    document.getElementById("btn-pause").classList.add("hidden");
    document.getElementById("touch").classList.add("hidden");
  }

  function tryBumpDoors() {
    if (!player || mode !== "play") return;
    const touchMove = input.touch && Math.abs(input.mx) > 0.2;
    const left = keys.has("KeyA") || keys.has("ArrowLeft") || (touchMove && input.mx < 0);
    const right = keys.has("KeyD") || keys.has("ArrowRight") || (touchMove && input.mx > 0);
    if (!left && !right) return;
    for (const seal of map.seals) {
      if (seal.open || seal.locked || seal.breach > 0 || !doorReachable(seal)) continue;
      const b = sealBounds(seal);
      const pushingIn = (player.x <= b.cx && right) || (player.x >= b.cx && left);
      if (!pushingIn) continue;
      seal.breach = 0.55;
      seal.slide = seal.slide || 0;
      audio.door();
      toast("HATCH OPENING");
    }
  }

  function updateDoors(dt) {
    let changed = false;
    for (const seal of map.seals) {
      if (seal.slide == null) seal.slide = seal.open ? 1 : 0;
      if (seal.breach > 0) {
        seal.breach -= dt;
        seal.slide = Math.min(1, seal.slide + dt / 0.42);
        if (seal.breach <= 0) {
          seal.open = true;
          seal.breach = 0;
          for (const d of seal.tiles) d.open = true;
          changed = true;
        }
      } else if (seal.open && seal.slide < 1) {
        seal.slide = Math.min(1, seal.slide + dt / 0.28);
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
      m.latchCool = Math.max(0, (m.latchCool || 0) - dt);
      m.limbHurt = Math.max(0, (m.limbHurt || 0) - dt);
      if (m.bleed > 0) {
        m.bleed -= dt;
        if (Math.random() < dt * 5) {
          const limbX = m.x + (m.limbHurt > 0 ? m.face * 12 : 0);
          decals.push({ kind: "splatter", x: limbX, y: floorYAt(m.x, m.y) - 3, a: 0.7 });
        }
      }
      const sameLevel = Math.abs((m.ceil ? floorYAt(m.x, m.y) : m.y) - player.y) < 48;
      const dist = Math.abs(player.x - m.x);
      const lit = inBeam(m);
      m.eyesLit = lit;
      m.shriek = Math.max(0, (m.shriek || 0) - dt);
      if (m.type === "fused" && !m.awake && (lit || dist < 64)) {
        m.awake = true;
        m.state = "chase";
        m.hitch = 0.2;
      }
      if (m.type === "hound" && (muzzle > 0 || player.sprinting) && dist < (player.sprinting ? 280 : 460)) {
        m.state = "chase";
        m.heard = 2.4;
      }
      m.heard = Math.max(0, (m.heard || 0) - dt);
      if (m.type === "splitjaw" && lit && (m.shriekCd || 0) <= 0) {
        m.shriek = 1.1;
        m.shriekCd = 3.2;
        player.aimShake = Math.max(player.aimShake || 0, 1.6);
        shake = Math.min(12, shake + 5);
        for (const o of monsters) {
          if (o !== m && !o.dead && Math.abs(o.x - m.x) < 360) o.state = "chase";
        }
        toast("SPLITJAW SHRIEK");
      }
      m.shriekCd = Math.max(0, (m.shriekCd || 0) - dt);
      if (m.type === "leech") {
        if (m.latched) {
          m.x = player.x + player.face * 6;
          m.y = player.y;
          m.ceil = false;
          m.latchAge = (m.latchAge || 0) + dt;
          m.latchT = (m.latchT || 0) + dt;
          if (m.latchT > 0.7) {
            m.latchT = 0;
            const limb = Math.random() < 0.5 ? "arms" : "legs";
            woundLimb(limb, "cut", 1);
            player.hp -= 2;
            syncBodyPanel();
            if (player.hp <= 0) {
              killPlayer(m);
              return;
            }
          }
          if (m.latchAge > 3.6) detachLeech(m, false);
          continue;
        }
        if ((m.latchCool || 0) <= 0 && dist < 28 && Math.abs((m.ceil ? floorYAt(m.x, m.y) : m.y) - player.y) < 70) {
          m.latched = true;
          m.latchAge = 0;
          m.ceil = false;
          woundLimb("arms", "cut", 1);
          toast("LEECH LATCHED");
          continue;
        }
      }
      if (lit && !m.seenBeam) {
        m.seenBeam = true;
        m.hitch = m.type === "crew" ? 0.34 : 0;
        audio.sting();
      }
      if (m.hitch > 0) m.hitch -= dt;
      if (proxT <= 0 && dist < 180 && sameLevel) {
        if (m.type === "crew") audio.wetBreath(dist);
        else if (m.type === "stalker") audio.ventScrape(dist);
        else audio.stalk(m.type, dist);
        proxT = 1.6;
      }

      const wounded = m.hp < m.maxHp * 0.5;
      // sustained chase stays under a walking player (48) and well under sprint (108)
      let speed = m.type === "brute" ? 26 : m.type === "stalker" ? 28 : m.type === "hound" ? 32 : m.type === "fused" && m.awake ? 30 : m.type === "splitjaw" ? 18 : m.type === "crawler" ? 22 : m.type === "spire" ? 18 : 30;
      if (wounded) speed *= m.type === "crew" ? 0.58 : 0.74;
      if (m.stagger > 0) speed *= 0.12;
      if (m.limbHurt > 0) speed *= 0.58;
      m.lunge = Math.max(0, (m.lunge || 0) - dt);
      m.lungeCd = Math.max(0, (m.lungeCd || 0) - dt);
      if (m.lunge > 0) speed = Math.min(40, speed * 1.28);
      else if (m.state === "chase" && dist < 64 && m.lungeCd <= 0) {
        m.lunge = 0.22;
        m.lungeCd = 1.7;
      }

      // skitterer freezes at the edge of the beam, then a short burst
      if (m.type === "stalker" && lit && dist > 48 && dist < 140 && m.state !== "chase") {
        m.frozen = true;
        m.face = player.x < m.x ? -1 : 1;
      } else if (m.type === "stalker" && m.frozen && (!lit || dist < 46)) {
        m.frozen = false;
        m.state = "chase";
        m.lunge = 0.28;
        m.lungeCd = 1.8;
        speed = 38;
      } else m.frozen = false;

      const sees = (sameLevel || m.type === "hound") && dist < (m.type === "hound" ? 420 : 200) && (m.type === "hound" || los(map, m.x, m.y - 12, player.x, player.y - 20));
      const fusedIdle = m.type === "fused" && !m.awake;
      const splitHold = m.type === "splitjaw" && dist < 150 && m.state !== "chase";
      if (!fusedIdle && !splitHold && ((sees && (lit || dist < 92 || muzzle > 0 || m.heard > 0)) || m.state === "chase")) {
        m.state = "chase";
        if (!m.frozen && !(m.hitch > 0)) {
          const dir = player.x < m.x ? -1 : 1;
          m.face = dir;
          const step = speed * dt;
          const nx = m.x + dir * step;
          const hw = m.type === "brute" ? 16 : m.type === "stalker" || m.type === "hound" ? 14 : 10;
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
      const reach = m.type === "brute" ? 22 : m.type === "stalker" || m.type === "hound" ? 18 : m.type === "leech" ? 14 : 16;
      if (sameLevel && dist < reach && m.attack <= 0 && m.stagger <= 0 && !m.frozen && !(m.hitch > 0)) {
        m.attack = (m.type === "brute" ? 1.2 : 0.9) * (m.limbHurt > 0 ? 1.7 : 1);
        hurtPlayer(m.type === "brute" ? 26 : m.type === "stalker" || m.type === "hound" ? 16 : m.type === "fused" ? 18 : 13, m);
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
    ui.stam.style.width = `${clamp(player.stam / (player.stamMax || 160), 0, 1) * 100}%`;
    const armPct = clamp(0.42 + save().upgrades.armor * 0.18, 0, 1);
    if (ui.arm) ui.arm.style.width = `${armPct * 100}%`;
    if (ui.bat) ui.bat.style.width = `${clamp(player.lampBat, 0, 100)}%`;
    if (ui.hpRead) ui.hpRead.textContent = String(Math.round(hpPct * 100));
    if (ui.o2) ui.o2.textContent = String(Math.round(clamp(player.stam / (player.stamMax || 160), 0, 1) * 100));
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
    if (map.need === "fuel") ui.objective.textContent = objectiveDone ? map.exitHint : `FUEL ${carried.fuel || 0}/10`;
    else ui.objective.textContent = objectiveDone ? map.exitHint : map.objective;
    ui.weapon.textContent = def.name;
    const ammoText = gs.reloading > 0 ? "RELOAD" : `${gs.mag}/${gs.reserve}`;
    ui.ammo.textContent = ammoText;
    drawAmmoPix(ammoText, gs.reloading > 0);
    ui.scrap.textContent = String(save().scrap);
    ui.kit.textContent = String(player.inv ? player.inv.medkit : carried.med);
    if (ui.gunIcon) drawGunIcon(ui.gunIcon, player.gun);
    const stairNow = nearStair() && !map.outdoor;
    if (ui.stairUp) ui.stairUp.classList.toggle("hidden", !stairNow);
    if (ui.stairDown) ui.stairDown.classList.toggle("hidden", !stairNow);
    if (ui.reloadWrap && ui.reloadFill) {
      if (gs.reloading > 0) {
        const total = def.reload * reloadScale();
        ui.reloadWrap.classList.remove("hidden");
        ui.reloadFill.style.width = `${clamp(1 - gs.reloading / total, 0, 1) * 100}%`;
      } else ui.reloadWrap.classList.add("hidden");
    }
    drawEcg(hpPct);
    if (prompt && showcaseHold <= 0 && settings().hints !== false) {
      ui.prompt.textContent = prompt;
      ui.prompt.classList.remove("hidden");
    } else {
      ui.prompt.textContent = "";
      ui.prompt.classList.add("hidden");
    }
  }

  function drawAmmoPix(text, reloading) {
    const c = ui.ammoPix;
    if (!c) return;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    const scale = 2;
    const label = String(text).toUpperCase();
    const w = label.length * 6 * scale;
    const x = Math.max(0, c.width - w);
    drawText(g, label, x + 1, 3, "#1a1008", scale);
    drawText(g, label, x, 2, reloading ? "#f0c878" : "#fff4d2", scale);
  }

  function drawEcg(hpPct) {
    const c = ui.ecg;
    if (!c) return;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#08140e";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#143024";
    for (let x = 0; x < c.width; x += 4) g.fillRect(x, 0, 1, c.height);
    g.fillStyle = hpPct < 0.38 ? "#ff5a4a" : "#7dff9a";
    const beat = hpPct < 0.38 ? 7 : 4;
    const mid = Math.floor(c.height / 2);
    for (let x = 0; x < c.width; x++) {
      const t = time * beat + x * 0.18;
      let y = mid + Math.round(Math.sin(t) * 1.4);
      const spike = (time * beat + x * 0.05) % 6;
      if (spike > 5.2) y = 3;
      else if (spike > 4.8) y = c.height - 5;
      g.fillRect(x, y, 1, 2);
      g.fillStyle = hpPct < 0.38 ? "#8a2018" : "#1e6a38";
      g.fillRect(x, y + 2, 1, 1);
      g.fillStyle = hpPct < 0.38 ? "#ff5a4a" : "#7dff9a";
    }
  }

  function updateCamera() {
    zoom = viewZoom();
    const shakeOn = settings().shake !== false;
    const sx = shake && shakeOn ? Math.round((Math.random() - 0.5) * shake) : 0;
    const sy = shake && shakeOn ? Math.round((Math.random() - 0.5) * shake) : 0;
    const worldW = VIEW_W / zoom;
    const worldH = VIEW_H / zoom;
    const focusX = camFocusX == null ? player.x : camFocusX;
    cam.x = Math.round(clamp(focusX - worldW * (closeup > 0 ? 0.38 : 0.34) + sx, 0, Math.max(0, map.pxW - worldW)));
    const head = player.y - (player.crouch ? 46 : 70);
    const feet = player.y + 8;
    const outdoorBias = map.outdoor && closeup <= 0 ? 0.66 : 0.56;
    let target = player.y - worldH * (closeup > 0 ? 0.82 : outdoorBias);
    if (target > head - 16) target = head - 16;
    if (target + worldH < feet + 28) target = feet + 28 - worldH;
    if (VIEW_H <= 430 && closeup <= 0) {
      // keep the body, stairs, and slopes out of the HUD and the touch strip
      const hudClear = 78;
      const touchClear = VIEW_H - 112;
      const headLimit = player.y - 64 - hudClear;
      const feetLimit = player.y + 8 - touchClear;
      if (target < headLimit) target = headLimit;
      if (target > feetLimit) target = feetLimit;
      if (nearStair() || map.outdoor) {
        const slopeLook = player.y + 42 - touchClear;
        if (target < slopeLook) target = slopeLook;
        if (target < headLimit) target = headLimit;
      }
    }
    target = clamp(target, 0, Math.max(0, map.pxH - worldH));
    if (camSmoothY == null || closeup > 0) camSmoothY = target;
    else {
      const k = 1 - Math.exp(-frameDt * 8);
      camSmoothY += (target - camSmoothY) * k;
      if (Math.abs(target - camSmoothY) < 0.4) camSmoothY = target;
    }
    cam.y = Math.round(clamp(camSmoothY + sy, 0, Math.max(0, map.pxH - worldH)));
  }

  function drawWorld() {
    const worldW = VIEW_W / zoom;
    const worldH = VIEW_H / zoom;
    drawStationBackdrop(ctx, map, cam.x, cam.y, worldW, worldH, time);
    ctx.imageSmoothingEnabled = false;
    if (mapLayer) ctx.drawImage(mapLayer, Math.round(-cam.x), Math.round(-cam.y));
    drawLiveTiles(ctx, map, cam.x, cam.y, worldW, worldH, time);
    drawGrowths(ctx, map, cam.x, cam.y, worldW, worldH, time);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const seal of map.seals) drawDoor(ctx, seal, map, time);
    ctx.restore();
    for (const d of decals) drawBlood(ctx, d, cam.x, cam.y);
    const viewW = VIEW_W / zoom;
    const viewH = VIEW_H / zoom;
    const seen = (x, y, pad) => x > cam.x - pad && x < cam.x + viewW + pad && y > cam.y - pad && y < cam.y + viewH + pad;
    for (const c of map.corpses) {
      if (!seen(c.x, c.y, 40)) continue;
      drawCorpse(ctx, { x: c.x - cam.x, y: c.y - cam.y });
    }
    for (const p of map.props) {
      if (!seen(p.x, p.y, 56)) continue;
      drawProp(ctx, { ...p, x: p.x - cam.x, y: p.y - cam.y }, time);
    }
    for (const p of map.pickups) {
      if (p.taken || p.kind === "crate" || p.kind === "locker" || p.kind === "medcrate" || p.kind === "ammocase" || p.kind === "supply") continue;
      if (!seen(p.x, p.y, 24)) continue;
      drawPickup(ctx, { ...p, x: p.x - cam.x, y: p.y - cam.y }, time);
    }
    for (const c of casings) drawCasing(ctx, { ...c, x: c.x - cam.x, y: c.y - cam.y });
    for (const m of monsters) {
      if (killScene && m === killScene.monster) continue;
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
    let grip = null;
    if (!killScene) {
      grip = drawPlayer(ctx, { ...player, limp: !!player.limp, x: player.x - cam.x, y: player.y - cam.y }, save(), time);
    }
    if (player.mantleT > 0 && (player.mantle || 0) > 0.08 && (player.mantle || 0) < 0.94) {
      // Keep the crate behind the climber so the reaching hands and the knee on the lip stay visible.
      if (player.climbLedge && player.climbBox && mapLayer) {
        const box = player.climbBox;
        ctx.save();
        ctx.beginPath();
        ctx.rect(Math.round(box.x0 - cam.x) - 2, Math.round(box.y0 - cam.y), Math.round(box.x1 - box.x0) + 8, 5);
        ctx.clip();
        ctx.drawImage(mapLayer, Math.round(-cam.x), Math.round(-cam.y));
        ctx.restore();
      }
      if (grip) {
        drawClimbGrip(ctx, {
          handX: grip.handX,
          handY: grip.handY,
          supportX: grip.supportX,
          supportY: grip.supportY,
        }, save());
      }
    }
    drawLaser();
    if (muzzle > 0) {
      const c = lampOrigin();
      const mx = c.x - cam.x + Math.cos(player.aim) * 8;
      const my = c.y - cam.y + Math.sin(player.aim) * 8;
      const fx = Math.round(mx);
      const fy = Math.round(my);
      const ax = Math.round(Math.cos(player.aim) * 4);
      const ay = Math.round(Math.sin(player.aim) * 4);
      ctx.fillStyle = "#ffe8b4";
      ctx.fillRect(fx, fy, 3, 3);
      ctx.fillRect(fx + ax, fy + ay, 2, 2);
      ctx.fillStyle = "#ff9a3c";
      ctx.fillRect(fx - 1, fy + 1, 1, 1);
      ctx.fillRect(fx + 3, fy, 1, 1);
      ctx.fillRect(fx + 1, fy - 1, 1, 1);
      ctx.fillRect(fx + ax + 2, fy + ay + 1, 2, 1);
      ctx.fillStyle = "#c45a20";
      ctx.fillRect(fx + ax + 3, fy + ay, 1, 1);
    }
    const gs = player.guns[player.gun];
    if (gs && gs.reloading > 0) {
      const total = GUNS[player.gun].reload * reloadScale();
      const pct = clamp(1 - gs.reloading / total, 0, 1);
      const cx = Math.round(player.x - cam.x);
      const cy = Math.round(player.y - 40 - cam.y);
      const steps = 28;
      const lit = Math.round(pct * steps);
      ctx.fillStyle = "#c4a060";
      for (let i = 0; i < lit; i++) {
        const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
        ctx.fillRect(cx + Math.round(Math.cos(a) * 22), cy + Math.round(Math.sin(a) * 22), 2, 2);
      }
    }
  }

  function drawPlanetHaze() {
    for (let i = 0; i < 18; i++) {
      const y = Math.round(((i * 37 + Math.floor(time * 12)) % (VIEW_H + 20)) - 8);
      const x = Math.round(((i * 91 + time * (8 + i)) % (VIEW_W + 40)) - 20);
      ctx.fillStyle = i % 3 === 0 ? "rgba(70, 62, 52, 0.18)" : "rgba(40, 36, 32, 0.12)";
      ctx.fillRect(x, y, 18 + (i % 5) * 6, 2);
    }
    ctx.fillStyle = "rgba(8, 6, 10, 0.16)";
    ctx.fillRect(0, VIEW_H - 28, VIEW_W, 28);
  }

  function finishCrash() {
    crashT = 0;
    startDeck(4);
  }

  function skipCrash() {
    if (mode !== "crash" || crashSkipLock > 0) return;
    finishCrash();
  }

  function drawCrash() {
    const t = 8.4 - crashT;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    drawCrashScene(ctx, t, time, VIEW_W, VIEW_H);
    const caption = t < 2.1 ? "BUNGLE ALARM" : t < 3.6 ? "HULL BREAKING" : t < 5.7 ? "RE-ENTRY" : t < 7.4 ? "IMPACT" : "";
    if (caption) drawText(ctx, caption, 12, 12, t > 5.7 ? "#ff6a58" : "#f0c878");
    if (crashSkipLock <= 0) drawText(ctx, "TAP OR PRESS A KEY TO SKIP", 12, VIEW_H - 16, "#c8b8a0");
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / ((edge1 - edge0) || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function ensureBeamCanvases() {
    if (beamMask && beamMask.width === VIEW_W && beamMask.height === VIEW_H) return;
    beamMask = document.createElement("canvas");
    beamTint = document.createElement("canvas");
    beamMask.width = beamTint.width = VIEW_W;
    beamMask.height = beamTint.height = VIEW_H;
    beamMask.getContext("2d").imageSmoothingEnabled = false;
    beamTint.getContext("2d").imageSmoothingEnabled = false;
    beamMaskImg = beamMask.getContext("2d").createImageData(VIEW_W, VIEW_H);
    beamTintImg = beamTint.getContext("2d").createImageData(VIEW_W, VIEW_H);
    beamBox = null;
  }

  function occDistance(samples, angle) {
    if (!samples.length) return 0;
    if (angle <= samples[0].a) return samples[0].d;
    if (angle >= samples[samples.length - 1].a) return samples[samples.length - 1].d;
    let lo = 0;
    let hi = samples.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].a < angle) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    // A floor lip or wall corner is a depth jump. Lerping across it
    // collapses the beam onto the near hit and hides the corridor.
    if (Math.abs(a.d - b.d) > 10) return (angle - a.a) <= (b.a - angle) ? a.d : b.d;
    const span = b.a - a.a || 1e-6;
    const t = (angle - a.a) / span;
    return a.d + (b.d - a.d) * t;
  }

  function beamIntensityAt(field, wx, wy) {
    const dx = wx - field.ox;
    const dy = wy - field.oy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return 1;
    const angle = Math.atan2(dy, dx);
    const ad = Math.abs(angDiff(angle, field.aim));
    if (ad > field.half + 0.04) return 0;
    const occ = occDistance(field.samples, angle);
    if (dist > occ + 5) return 0;
    const cone = beamConeFade(ad, dist, field.half, field.fadeEnd);
    const occFade = dist > occ - 6 ? clamp((occ + 4 - dist) / 10, 0, 1) : 1;
    return cone * occFade;
  }

  function beamConeFade(ad, dist, half, range) {
    if (dist > range || ad > half + 0.045) return 0;
    const core = half * 0.26;
    let cone = 1;
    if (ad > core) {
      const t = clamp((ad - core) / Math.max(1e-4, half + 0.04 - core), 0, 1);
      const s = t * t * (3 - 2 * t);
      cone = (1 - s) * (1 - 0.35 * s);
    }
    const distFade = 1 - 0.74 * smoothstep(range * 0.07, range * 0.98, dist);
    const near = 0.72 + 0.28 * (1 - smoothstep(6, range * 0.24, dist));
    return cone * distFade * near;
  }

  function floorBeamAt(field, wx, surface) {
    const wy = surface - 1.5;
    const dx = wx - field.ox;
    const dy = wy - field.oy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return 1;
    const angle = Math.atan2(dy, dx);
    const ad = Math.abs(angDiff(angle, field.aim));
    if (ad > field.half + 0.05) return 0;
    const occ = occDistance(field.samples, angle);
    // The floor is the hit. Light the catwalk the ray lands on, not the deck below.
    if (dist > occ + 7) return 0;
    const cone = beamConeFade(ad, dist, field.half, field.fadeEnd);
    const occFade = dist > occ - 5 ? clamp((occ + 5 - dist) / 10, 0, 1) : 1;
    return cone * occFade;
  }

  function paintFadedBeam(pts, ox, oy, z, sx, sy) {
    ensureBeamCanvases();
    const samples = pts.map((p) => ({
      a: Math.atan2(p.y - oy, p.x - ox),
      d: Math.hypot(p.x - ox, p.y - oy),
    })).sort((a, b) => a.a - b.a);
    const range = lampRange();
    const field = {
      ox, oy, aim: player.aim, half: lampHalf(), samples,
      fadeEnd: range * 1.0,
    };
    const mctx = beamMask.getContext("2d");
    const tctx = beamTint.getContext("2d");
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    if (beamBox) {
      const bw = beamBox.x1 - beamBox.x0 + 1;
      const bh = beamBox.y1 - beamBox.y0 + 1;
      mctx.clearRect(beamBox.x0, beamBox.y0, bw, bh);
      tctx.clearRect(beamBox.x0, beamBox.y0, bw, bh);
      for (let y = beamBox.y0; y <= beamBox.y1; y++) {
        const row = (y * VIEW_W + beamBox.x0) * 4;
        beamMaskImg.data.fill(0, row, row + bw * 4);
        beamTintImg.data.fill(0, row, row + bw * 4);
      }
    } else {
      mctx.clearRect(0, 0, VIEW_W, VIEW_H);
      tctx.clearRect(0, 0, VIEW_W, VIEW_H);
      beamMaskImg.data.fill(0);
      beamTintImg.data.fill(0);
    }
    const mask = beamMaskImg;
    const tintImg = beamTintImg;
    const tint = LAMP_PAL[save().lampTint] || LAMP_PAL.white;
    const originX = sx(ox);
    const originY = sy(oy);
    const reach = field.fadeEnd * z + 8;
    const x0 = Math.max(0, Math.floor(originX - reach));
    const y0 = Math.max(0, Math.floor(originY - reach));
    const x1 = Math.min(VIEW_W - 1, Math.ceil(originX + reach));
    const y1 = Math.min(VIEW_H - 1, Math.ceil(originY + reach));
    beamBox = { x0, y0, x1, y1 };
    const invZ = 1 / z;
    const fadeEnd = field.fadeEnd;
    const half = field.half;
    const grainT = (time * 20) | 0;
    const stamp = (x, y, inten) => {
      if (inten <= 0.01) return;
      const grainN = ((x * 13 + y * 7 + grainT) & 7) / 7;
      inten *= 0.92 + grainN * 0.08;
      const steps = 5;
      const scaled = inten * steps;
      const base = Math.floor(scaled);
      const frac = scaled - base;
      const bayer = ((x & 1) + ((y & 1) << 1)) / 4;
      inten = (base + (frac > bayer ? 1 : 0)) / steps;
      if (inten <= 0.01) return;
      const i = (y * VIEW_W + x) * 4;
      const punch = Math.min(255, (inten * 268) | 0);
      if (punch <= mask.data[i + 3]) return;
      mask.data[i] = 255;
      mask.data[i + 1] = 255;
      mask.data[i + 2] = 255;
      mask.data[i + 3] = punch;
      tintImg.data[i] = tint[0];
      tintImg.data[i + 1] = tint[1];
      tintImg.data[i + 2] = tint[2];
      tintImg.data[i + 3] = (inten * 34) | 0;
    };
    const fadeAt = (wx, wy) => {
      const dx = wx - ox;
      const dy = wy - oy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1) return 1;
      const ad = Math.abs(angDiff(Math.atan2(dy, dx), field.aim));
      return beamConeFade(ad, dist, half, fadeEnd);
    };
    if (!beamPoly) beamPoly = [];
    beamPoly.length = 0;
    beamPoly.push(originX, originY);
    for (const p of pts) beamPoly.push(sx(p.x), sy(p.y));
    const polyN = beamPoly.length / 2;
    let minY = y1;
    let maxY = y0;
    for (let i = 0; i < polyN; i++) {
      const py = beamPoly[i * 2 + 1];
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    minY = Math.max(y0, Math.floor(minY));
    maxY = Math.min(y1, Math.ceil(maxY));
    if (!beamHits) beamHits = [];
    const hits = beamHits;
    for (let y = minY; y <= maxY; y++) {
      const ys = y + 0.5;
      hits.length = 0;
      for (let i = 0, j = polyN - 1; i < polyN; j = i++) {
        const yi = beamPoly[i * 2 + 1];
        const yj = beamPoly[j * 2 + 1];
        if ((yi > ys) === (yj > ys)) continue;
        const xi = beamPoly[i * 2];
        const xj = beamPoly[j * 2];
        hits.push(xi + (ys - yi) * (xj - xi) / ((yj - yi) || 1e-6));
      }
      hits.sort((a, b) => a - b);
      const wy = cam.y + ys * invZ;
      for (let k = 0; k + 1 < hits.length; k += 2) {
        const xa = Math.max(x0, Math.ceil(hits[k] - 0.5));
        const xb = Math.min(x1, Math.floor(hits[k + 1] - 0.5));
        for (let x = xa; x <= xb; x++) {
          const wx = cam.x + (x + 0.5) * invZ;
          stamp(x, y, fadeAt(wx, wy));
        }
      }
    }
    // Light the catwalk the cone actually lands on: surface plus the grating
    // face, fading with depth so the beam does not end in a flat black cut.
    if (map) {
      const ty0 = Math.max(0, Math.floor((cam.y + y0 * invZ) / TILE) - 1);
      const ty1 = Math.min(map.h - 1, Math.floor((cam.y + y1 * invZ) / TILE) + 1);
      const tx0 = Math.max(0, Math.floor((cam.x + x0 * invZ) / TILE));
      const tx1 = Math.min(map.w - 1, Math.floor((cam.x + x1 * invZ) / TILE));
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const tile = tileAt(map, tx, ty);
          if (tile !== T.FLOOR && !isStairTile(tile)) continue;
          const px0 = Math.max(x0, Math.floor(sx(tx * TILE)));
          const px1 = Math.min(x1, Math.ceil(sx((tx + 1) * TILE)));
          for (let x = px0; x <= px1; x++) {
            const wx = cam.x + (x + 0.5) * invZ;
            const surface = isStairTile(tile) ? stairSurfaceY(tile, tx, ty, wx) : ty * TILE;
            const hit = floorBeamAt(field, wx, surface);
            if (hit <= 0.02) continue;
            const pyTop = Math.max(y0, Math.floor(sy(surface - 1)));
            const pyBot = Math.min(y1, Math.ceil(sy(surface + TILE - 1)));
            for (let y = pyTop; y <= pyBot; y++) {
              const wy = cam.y + (y + 0.5) * invZ;
              const depth = wy - surface;
              let face = 1;
              if (depth > 2) face = Math.max(0.78, 1 - (depth - 2) / 28);
              else if (depth < -1) face = 0.7;
              // Floor art is dark brown; a partial punch still reads as black.
              stamp(x, y, Math.min(1, Math.max(hit * face, hit * 0.92)));
            }
          }
        }
      }
    }
    mctx.putImageData(mask, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    tctx.putImageData(tintImg, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    return field;
  }

  let lightBuf = null;
  function ensureLightBuf() {
    if (!lightBuf || lightBuf.width !== VIEW_W || lightBuf.height !== VIEW_H) {
      lightBuf = lctx.createImageData(VIEW_W, VIEW_H);
    }
  }
  function fillLightBuf(r, g, b, a) {
    const packed = ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
    new Uint32Array(lightBuf.data.buffer).fill(packed >>> 0);
  }
  function punchEllipse(ox, oy, rx, ry, alpha) {
    const x0 = Math.max(0, Math.floor(ox - rx));
    const y0 = Math.max(0, Math.floor(oy - ry));
    const x1 = Math.min(VIEW_W - 1, Math.ceil(ox + rx));
    const y1 = Math.min(VIEW_H - 1, Math.ceil(oy + ry));
    const data = lightBuf.data;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x + 0.5 - ox) / rx;
        const ny = (y + 0.5 - oy) / ry;
        const d = Math.hypot(nx, ny);
        if (d > 1) continue;
        const t = 1 - d;
        const steps = 4;
        const scaled = t * steps;
        const base = Math.floor(scaled);
        const frac = scaled - base;
        const dither = ((x & 1) + ((y & 1) << 1)) / 4;
        const q = (base + (frac > dither ? 1 : 0)) / steps;
        if (q <= 0) continue;
        const i = (y * VIEW_W + x) * 4 + 3;
        data[i] = Math.round(data[i] * (1 - alpha * q));
      }
    }
  }
  function punchLight(ox, oy, radius, alpha) {
    const x0 = Math.max(0, Math.floor(ox - radius));
    const y0 = Math.max(0, Math.floor(oy - radius));
    const x1 = Math.min(VIEW_W - 1, Math.ceil(ox + radius));
    const y1 = Math.min(VIEW_H - 1, Math.ceil(oy + radius));
    const r2 = radius * radius;
    const data = lightBuf.data;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - ox;
        const dy = y + 0.5 - oy;
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        const t = 1 - Math.sqrt(d2) / radius;
        const steps = 4;
        const scaled = t * steps;
        const base = Math.floor(scaled);
        const frac = scaled - base;
        const dither = ((x & 1) + ((y & 1) << 1)) / 4;
        const q = (base + (frac > dither ? 1 : 0)) / steps;
        if (q <= 0) continue;
        const i = (y * VIEW_W + x) * 4 + 3;
        data[i] = Math.round(data[i] * (1 - alpha * q));
      }
    }
  }
  function punchBeamMask() {
    if (!beamMaskImg || !lightBuf) return;
    const md = beamMaskImg.data;
    const ld = lightBuf.data;
    const x0 = beamBox ? beamBox.x0 : 0;
    const y0 = beamBox ? beamBox.y0 : 0;
    const x1 = beamBox ? beamBox.x1 : VIEW_W - 1;
    const y1 = beamBox ? beamBox.y1 : VIEW_H - 1;
    for (let y = y0; y <= y1; y++) {
      let i = (y * VIEW_W + x0) * 4 + 3;
      for (let x = x0; x <= x1; x++, i += 4) {
        const punch = md[i];
        if (punch) ld[i] = Math.round(ld[i] * (1 - punch / 255));
      }
    }
  }

  function glowDot(x, y, color, size) {
    const px = Math.round(x);
    const py = Math.round(y);
    const s = Math.max(1, size | 0);
    ctx.fillStyle = color;
    ctx.fillRect(px, py, s, s);
  }

  function pixelHalo(cx, cy, rgb, radius, alpha) {
    const r = Math.max(2, Math.round(radius));
    const ox = Math.round(cx);
    const oy = Math.round(cy);
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d < 1.2 || d > r) continue;
        const t = 1 - d / r;
        if (((x + y) & 1) === 0 && t < 0.62) continue;
        ctx.fillStyle = `rgba(${rgb},${(alpha * t * t).toFixed(3)})`;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }

  function drawDarkGlows(sx, sy, z) {
    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time * 3.2));
    const lootGlow = {
      crate: "196, 156, 84",
      locker: "150, 168, 180",
      medcrate: "196, 78, 72",
      ammocase: "196, 156, 72",
      supply: "120, 168, 140",
      console: "90, 190, 140",
    };
    ctx.save();
    ctx.setTransform(z, 0, 0, z, 0, 0);
    ctx.imageSmoothingEnabled = false;
    for (const p of map.props) {
      if (!lootGlow[p.kind]) continue;
      const x = sx(p.x);
      const y = sy(p.y - 12);
      if (x < -20 || y < -20 || x > VIEW_W + 20 || y > VIEW_H + 20) continue;
      ctx.globalAlpha = p.kind === "console" ? 0.5 : 0.48;
      drawProp(ctx, { ...p, x: p.x - cam.x, y: p.y - cam.y }, time);
    }
    for (const p of map.pickups) {
      if (p.taken) continue;
      const keyish = p.kind === "key" || p.kind === "cell" || p.kind === "fuel";
      const loot = p.kind === "ammo" || p.kind === "med" || p.kind === "scrap";
      if (!keyish && !loot) continue;
      const x = sx(p.x);
      const y = sy(p.y);
      if (x < -16 || y < -16 || x > VIEW_W + 16 || y > VIEW_H + 16) continue;
      ctx.globalAlpha = keyish ? 0.62 + pulse * 0.22 : 0.46;
      drawPickup(ctx, { ...p, x: p.x - cam.x, y: p.y - cam.y }, time);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;

    for (const p of map.props) {
      const rgb = lootGlow[p.kind];
      if (!rgb) continue;
      const x = sx(p.x);
      const y = sy(p.y - (p.kind === "console" ? 10 : 12));
      if (x < -16 || y < -16 || x > VIEW_W + 16 || y > VIEW_H + 16) continue;
      pixelHalo(x, y, rgb, (p.kind === "console" ? 7 : 8) * z, p.kind === "console" ? 0.34 : 0.26);
      if (p.kind === "console") glowDot(x - z, y - 2 * z, "rgba(140, 230, 170, 0.8)", Math.max(1, z));
    }
    for (const p of map.pickups) {
      if (p.taken) continue;
      const keyish = p.kind === "key" || p.kind === "cell" || p.kind === "fuel";
      const loot = p.kind === "ammo" || p.kind === "med" || p.kind === "scrap";
      if (!keyish && !loot) continue;
      const x = sx(p.x);
      const y = sy(p.y);
      if (x < -12 || y < -12 || x > VIEW_W + 12 || y > VIEW_H + 12) continue;
      if (keyish) {
        const rgb = p.kind === "key" ? "255, 214, 96" : "110, 220, 150";
        pixelHalo(x, y, rgb, 8 * z, 0.38 + pulse * 0.22);
      } else {
        pixelHalo(x, y, p.kind === "med" ? "196, 78, 72" : "196, 156, 84", 6 * z, 0.28);
      }
    }
    for (const seal of map.seals) {
      const bot = Math.max(...seal.tiles.map((t) => t.ty));
      const x = sx(seal.tx * TILE + 16);
      const y = sy(bot * TILE - 18);
      const on = seal.locked ? "rgba(255, 74, 58, 0.95)" : "rgba(93, 255, 160, 0.95)";
      glowDot(x - z, y, on, Math.max(2, Math.round(2 * z)));
      glowDot(x - 3 * z, y, seal.locked ? "rgba(120, 24, 20, 0.45)" : "rgba(24, 90, 48, 0.45)", Math.max(1, z));
    }
    for (let ty = 0; ty < map.h; ty++) {
      for (let tx = 0; tx < map.w; tx++) {
        if (tileAt(map, tx, ty) !== T.EXIT) continue;
        const x = sx(tx * TILE + 16);
        const y = sy(ty * TILE + 12);
        glowDot(x - 2 * z, y, "rgba(232, 168, 64, 0.9)", Math.max(2, Math.round(3 * z)));
      }
    }
    for (const L of map.lights) {
      const on = lightFlicker > 0 ? Math.random() > 0.5 : Math.sin(time * Math.PI * 2 * 0.35 + L.phase) > 0;
      glowDot(sx(L.x), sy(L.y), on ? "rgba(201, 50, 46, 0.95)" : "rgba(74, 32, 28, 0.7)", Math.max(2, Math.round(2 * z)));
    }
    drawGrowthGlows(ctx, map, cam.x, cam.y, z, time);
  }

  function drawPlanetStarlight() {
    const horizon = Math.round(VIEW_H * 0.46);
    ctx.fillStyle = "rgba(8, 6, 14, 0.28)";
    ctx.fillRect(0, 0, VIEW_W, horizon);
    for (let i = 0; i < 48; i++) {
      const x = (i * 89 + 17) % VIEW_W;
      const y = (i * 47 + 9) % Math.max(8, horizon - 8);
      const tw = (Math.sin(time * 1.4 + i) + 1) * 0.5;
      ctx.fillStyle = tw > 0.75 ? "rgba(220, 214, 196, 0.7)" : "rgba(120, 116, 128, 0.45)";
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = "rgba(18, 14, 22, 0.55)";
    for (let i = 0; i < 16; i++) {
      const x = (i * 52 + Math.round(cam.x * 0.08)) % (VIEW_W + 40) - 20;
      const peak = 10 + (i * 7) % 16;
      ctx.fillRect(x, horizon - peak, 18, peak);
    }
  }

  function floorRevealAt(px, py, footX, footY, rx, ry) {
    let lit = 0;
    if (player.lamp && beamMaskImg && px >= 0 && py >= 0 && px < VIEW_W && py < VIEW_H) {
      lit = beamMaskImg.data[((py * VIEW_W + px) * 4) + 3] / 255;
    }
    const nx = (px + 0.5 - footX) / rx;
    const ny = (py + 0.5 - footY) / ry;
    const d = Math.hypot(nx, ny);
    if (d < 1) lit = Math.max(lit, (1 - d) * 0.9);
    return lit;
  }

  function drawLitFloorRead(sx, sy, z) {
    const footX = sx(player.x);
    const footY = sy(player.y + 4);
    const rx = 54 * z;
    const ry = 20 * z;
    const tx0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const ty0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const tx1 = Math.min(map.w - 1, Math.ceil((cam.x + VIEW_W / z) / TILE) + 1);
    const ty1 = Math.min(map.h - 1, Math.ceil((cam.y + VIEW_H / z) / TILE) + 1);
    let band0 = VIEW_H;
    let band1 = 0;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const tile = tileAt(map, tx, ty);
        if (tile !== T.FLOOR && !isStairTile(tile)) continue;
        const top = Math.floor(sy(ty * TILE));
        const bot = Math.ceil(sy((ty + 1) * TILE));
        if (top < band0) band0 = top;
        if (bot > band1) band1 = bot;
      }
    }
    band0 = Math.max(0, band0);
    band1 = Math.min(VIEW_H - 1, band1);
    if (band1 < band0) return;
    const img = ctx.getImageData(0, band0, VIEW_W, band1 - band0 + 1);
    const data = img.data;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const tile = tileAt(map, tx, ty);
        if (tile !== T.FLOOR && !isStairTile(tile)) continue;
        const x0 = tx * TILE;
        for (let i = 0; i < TILE; i++) {
          const wx = x0 + i + 0.5;
          const surface = isStairTile(tile) ? stairSurfaceY(tile, tx, ty, wx) : ty * TILE;
          const px = Math.round(sx(wx));
          if (px < 0 || px >= VIEW_W) continue;
          const depth1 = isStairTile(tile) ? 10 : TILE - 1;
          for (let depth = 1; depth <= depth1; depth++) {
            const py = Math.round(sy(surface + depth));
            if (py < band0 || py > band1) continue;
            const lit = floorRevealAt(px, py, footX, footY, rx, ry);
            if (lit < 0.16) continue;
            const idx = ((py - band0) * VIEW_W + px) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            // Leave monsters and warm props alone. Only lift dark catwalk pixels.
            if (r > g + 10 || Math.max(r, g, b) > 62) continue;
            const lift = 0.7 + lit * 1.55;
            data[idx] = Math.min(255, (r * lift + 12 * lit) | 0);
            data[idx + 1] = Math.min(255, (g * lift + 10 * lit) | 0);
            data[idx + 2] = Math.min(255, (b * lift + 7 * lit) | 0);
          }
        }
      }
    }
    ctx.putImageData(img, 0, band0);
  }

  function drawWalkEdgeHints(sx, sy, z) {
    const zpx = Math.max(1, Math.round(z));
    ctx.fillStyle = "rgba(176, 184, 190, 0.16)";
    const tx0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const ty0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const tx1 = Math.min(map.w - 1, Math.ceil((cam.x + VIEW_W / z) / TILE) + 1);
    const ty1 = Math.min(map.h - 1, Math.ceil((cam.y + VIEW_H / z) / TILE) + 1);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const tile = tileAt(map, tx, ty);
        if (tile === T.FLOOR) {
          const above = tileAt(map, tx, ty - 1);
          if (above === T.FLOOR || above === T.WALL || above === T.PIPE) continue;
          ctx.fillRect(Math.round(sx(tx * TILE)), Math.round(sy(ty * TILE)), Math.max(1, Math.round(TILE * z)), zpx);
        } else if (isStairTile(tile)) {
          for (let i = 0; i < TILE; i++) {
            const surface = stairSurfaceY(tile, tx, ty, tx * TILE + i + 0.5);
            ctx.fillRect(Math.round(sx(tx * TILE + i)), Math.round(sy(surface)), zpx, zpx);
          }
        }
      }
    }
    for (const p of map.props) {
      if (p.kind !== "climbbox") continue;
      const box = propBox(p);
      if (!box) continue;
      ctx.fillRect(Math.round(sx(box.x0)), Math.round(sy(box.y0)), Math.max(1, Math.round((box.x1 - box.x0) * z)), zpx);
    }
  }

  function drawLighting() {
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = "source-over";
    ensureLightBuf();
    const bright = settings().brightness || 1;
    const gamma = settings().gamma || 1;
    const lift = clamp((bright - 1) * 36 + (gamma - 1) * 18, 0, 22);
    if (fullLight) fillLightBuf(6, 8, 11, 41);
    else if (map.outdoor) fillLightBuf(2, 3, 6, Math.round(252 - lift));
    else fillLightBuf(1, 1, 2, Math.round(250 - lift));

    const z = zoom;
    const sx = (wx) => (wx - cam.x) * z;
    const sy = (wy) => (wy - cam.y) * z;
    const c = lampOrigin();
    // Dim body halo so the full silhouette stays readable even when the beam aims away.
    const bodyMid = player.y - (player.crouch ? 24 : 36);
    punchLight(sx(player.x), sy(bodyMid), 50 * z, 0.72);
    punchLight(sx(player.x), sy(player.y - (player.crouch ? 40 : 62)), 26 * z, 0.55);
    punchLight(sx(player.x), sy(player.y - 8), 28 * z, 0.5);
    punchLight(sx(player.x), sy(player.y + 6), 26 * z, 0.4);
    // Dim floor pool so the grating immediately around the boots stays readable.
    punchEllipse(sx(player.x), sy(player.y + 4), 54 * z, 20 * z, 0.82);

    if (muzzle > 0) punchLight(sx(c.x + Math.cos(player.aim) * 16), sy(c.y + Math.sin(player.aim) * 16), 72 * z, 0.9);
    let beamField = null;
    if (player.lamp) {
      const ox = c.x;
      const oy = c.y;
      const pts = visibility(ox, oy, player.aim, lampHalf(), lampRange(), nearbySegs(lightSegs, ox, oy, lampRange()));
      if (pts.length > 2) {
        beamField = paintFadedBeam(pts, ox, oy, z, sx, sy);
        if (beamField) punchBeamMask();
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
            img.data[i + 3] = warm ? 10 : 16;
          }
        }
        gg.putImageData(img, 0, 0);
      }
    }

    if (beamField && beamTint) {
      ctx.drawImage(beamTint, 0, 0);
      for (const speck of dust) {
        const inten = beamIntensityAt(beamField, speck.x, speck.y);
        if (inten < 0.04) continue;
        ctx.fillStyle = `rgba(216, 206, 186, ${0.12 + inten * 0.34})`;
        ctx.fillRect(Math.round(sx(speck.x)), Math.round(sy(speck.y)), 1, 1);
      }
    }

    lctx.putImageData(lightBuf, 0, 0);
    ctx.drawImage(light, 0, 0);
    if (!fullLight && grain) {
      ctx.drawImage(grain, 0, 0);
      const flecks = settings().quality === "high" ? 56 : settings().quality === "med" ? 44 : 36;
      for (let i = 0; i < flecks; i++) {
        const gx = (i * 47 + Math.floor(time * 11) + (i % 5) * 13) % VIEW_W;
        const gy = (i * 29 + Math.floor(time * 7)) % VIEW_H;
        ctx.fillStyle = i % 4 === 0 ? "rgba(186, 172, 146, 0.16)" : "rgba(8, 9, 11, 0.28)";
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    if (!fullLight && player) {
      const px = sx(player.x);
      const py = sy(player.y - (player.crouch ? 24 : 36));
      const radius = 40 * z;
      const x0 = Math.max(0, Math.floor(px - radius));
      const y0 = Math.max(0, Math.floor(py - radius));
      const x1 = Math.min(VIEW_W - 1, Math.ceil(px + radius));
      const y1 = Math.min(VIEW_H - 1, Math.ceil(py + radius));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - px;
          const dy = (y + 0.5 - py) * 0.72;
          const d = Math.hypot(dx, dy);
          if (d > radius) continue;
          const t = 1 - d / radius;
          if (((x + y) & 1) === 0 && t < 0.5) continue;
          ctx.fillStyle = t > 0.58 ? "rgba(186, 168, 132, 0.2)" : "rgba(176, 160, 128, 0.08)";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    if (!fullLight && map && !map.outdoor) {
      drawLitFloorRead(sx, sy, z);
      drawWalkEdgeHints(sx, sy, z);
    }
    if (!fullLight) drawDarkGlows(sx, sy, z);
    if (map.outdoor && !fullLight) drawPlanetStarlight();
    drawEyeGlints(ctx, monsters, cam.x, cam.y, player, inBeam, z, (m) => {
      const c = lampOrigin();
      const ty = m.ceil ? m.y + 12 : m.y - 40;
      return los(map, c.x, c.y, m.x, ty);
    });
    for (const s of smoke) {
      const a = Math.max(0, Math.min(0.92, s.life * 0.78));
      const px = Math.round(sx(s.x));
      const py = Math.round(sy(s.y));
      const r = Math.max(2, Math.ceil(s.r * z));
      ctx.globalAlpha = a;
      ctx.fillStyle = smokeColor(s.tint || save().gunSmoke || "grey", time, s.salt || 0);
      ctx.fillRect(px, py, r, Math.max(2, r - 1));
      ctx.fillRect(px - 1, py + 1, 2, Math.max(1, r - 2));
      ctx.fillRect(px + r - 1, py - 1, 2, 2);
      ctx.fillRect(px + 1, py + r - 1, Math.max(1, r - 2), 1);
      ctx.globalAlpha = Math.min(1, a + 0.15);
      ctx.fillRect(px + 1, py, Math.max(1, r - 2), 1);
      ctx.globalAlpha = 1;
    }
  }

  function drawAttract() {
    drawTitleScene(ctx, attract, VIEW_W, VIEW_H);
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (mode === "crash") {
      drawCrash();
      return;
    }
    if (mode !== "play" && mode !== "pause" && mode !== "dying") {
      drawAttract();
      if (settings().fps) drawText(ctx, "FPS " + Math.round(fps), 8, VIEW_H - 14, "#c8d0c4");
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
    if (map.outdoor) drawPlanetHaze();
    drawLighting();
    if (killScene) {
      ctx.save();
      ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
      ctx.imageSmoothingEnabled = false;
      drawKillScene(ctx, killSceneView());
      ctx.restore();
    }
    drawCrosshair();
    if (settings().fps) drawText(ctx, "FPS " + Math.round(fps), 8, VIEW_H - 14, "#c8d0c4");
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
    frameDt = dt;
    if (mode === "play") {
      if (input.panel || keys.has("KeyB") || keys.has("Tab")) {
        input.panel = false;
        keys.delete("KeyB");
        keys.delete("Tab");
        setPanel(!panelOpen);
      }
      if (!panelOpen) {
        updatePlayer(dt);
        tryBumpDoors();
        updateDoors(dt);
        if (showcaseHold > 0) {
          showcaseHold -= dt;
          ui.prompt.classList.add("hidden");
        } else updateMonsters(dt);
        updateFx(dt);
      } else {
        input.fire = false;
        input.fireQueued = false;
      }
      hudT -= dt;
      if (hudT <= 0) {
        hudT = 0.08;
        syncHud();
      }
      let heat = muzzle > 0 ? 1 : 0;
      if (player) {
        for (const m of monsters) {
          if (m.dead) continue;
          const dist = Math.hypot(m.x - player.x, m.y - player.y);
          if (dist < 260) heat = Math.max(heat, 1 - dist / 260);
          if (m.state === "chase" && dist < 340) heat = Math.max(heat, 0.72);
        }
      }
      audio.update(dt, player.hp < player.maxHp * 0.4, true, map && map.outdoor ? "planet" : "station", heat);
    } else if (mode === "crash") {
      crashT -= dt;
      crashSkipLock = Math.max(0, crashSkipLock - dt);
      time += dt;
      crashAlarm -= dt;
      if (crashAlarm <= 0 && crashT > 1.2) {
        crashAlarm = 0.55;
        audio.sting();
      }
      if (crashT <= 0) finishCrash();
    } else if (mode === "dying") {
      time += dt;
      if (killScene) {
        updateKillScene(dt);
        dying -= dt;
      } else {
        player.crumple = Math.min(1, (player.crumple || 0) + dt * 1.5);
        player.lean = (player.lean || 0) + player.face * dt * 1.8;
        player.vx *= Math.max(0, 1 - dt * 3);
        dying -= dt;
      }
      updateFx(dt);
      if (dying <= 0 && !(killScene && killScene.hold)) {
        mode = "dead";
        document.getElementById("screen-dead").classList.remove("hidden");
      }
    } else {
      attract += dt;
      audio.update(dt, false, false, "menu");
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
    panelOpen = false;
    const kitPanel = document.getElementById("kit-panel");
    if (kitPanel) kitPanel.classList.add("hidden");
    document.body.classList.remove("cursor-aim", "cursor-hand", "play-cursor");
    ui.hud.classList.add("hidden");
    document.getElementById("btn-pause").classList.add("hidden");
    ["screen-pause", "screen-dead", "screen-clear", "screen-decks", "screen-armory"].forEach((id) => {
      document.getElementById(id).classList.add("hidden");
    });
    document.getElementById("screen-title").classList.remove("hidden");
    document.getElementById("touch").classList.add("hidden");
    audio.setScene("menu");
  }

  const kitClose = document.getElementById("kit-close");
  if (kitClose) kitClose.addEventListener("click", () => setPanel(false));
  const bodySil = document.getElementById("body-sil");
  if (bodySil) bodySil.addEventListener("click", (e) => {
    const r = bodySil.getBoundingClientRect();
    const y = ((e.clientY - r.top) / r.height) * bodySil.height;
    selectedLimb = y < 24 ? "head" : y < 54 ? (e.clientX < r.left + r.width * 0.32 || e.clientX > r.left + r.width * 0.68 ? "arms" : "torso") : "legs";
    syncBodyPanel();
  });

  window.addEventListener("keydown", (e) => {
    if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === "KeyE" && mode === "play") input.interact = true;
    audio.unlock();
    if (mode === "crash") {
      skipCrash();
      return;
    }
    if (e.code === "Escape") {
      if (panelOpen) setPanel(false);
      else if (mode === "play") setPaused(true);
      else if (mode === "pause") setPaused(false);
    }
    if (mode === "play" && e.code.startsWith("Digit")) {
      const idx = Number(e.code.slice(5)) - 1;
      const list = ownedGuns();
      if (list[idx]) { player.gun = list[idx]; syncHud(); }
    }
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (e.code === "KeyW" || e.code === "ArrowUp") stairJumpBlock = false;
  });

  canvas.addEventListener("mousedown", (e) => {
    audio.unlock();
    adoptMouse();
    if (mode === "play" && e.button === 0) input.fire = true;
  });
  window.addEventListener("mouseup", () => { input.fire = false; });
  canvas.addEventListener("mousemove", (e) => {
    adoptMouse();
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const z = zoom || 1;
    input.mouseWorld = { x: cam.x + x / z, y: cam.y + y / z };
    input.mouseScreen = { x, y };
    if (mode === "play" && map && player && !panelOpen) {
      const it = nearestInteract();
      hoverHand = !!it;
    } else hoverHand = panelOpen;
    syncCursor();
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
    const travel = el.id === "stick-aim" ? 34 : 24;
    el.querySelector(".knob").style.transform = `translate(${(x / m) * k * travel}px, ${(y / m) * k * travel}px)`;
    return { x: (x / m) * k, y: (y / m) * k };
  }
  function resetStick(el) { el.querySelector(".knob").style.transform = ""; }
  const blockTouch = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const el of [touchRoot, moveStick, aimStick, canvas]) {
    el.addEventListener("touchstart", blockTouch, { passive: false });
    el.addEventListener("touchmove", blockTouch, { passive: false });
    el.addEventListener("contextmenu", blockTouch);
    el.addEventListener("selectstart", blockTouch);
  }
  touchRoot.querySelectorAll(".tbtn").forEach((btn) => {
    btn.addEventListener("touchstart", blockTouch, { passive: false });
    btn.addEventListener("touchmove", blockTouch, { passive: false });
    btn.addEventListener("contextmenu", blockTouch);
    btn.addEventListener("selectstart", blockTouch);
  });
  document.addEventListener("contextmenu", (e) => {
    if (e.target && (e.target === canvas || touchRoot.contains(e.target))) e.preventDefault();
  });
  document.addEventListener("selectstart", (e) => {
    if (e.target && (e.target === canvas || touchRoot.contains(e.target) || e.target === document.body)) e.preventDefault();
  });
  moveStick.addEventListener("pointerdown", (e) => {
    if (e.cancelable) e.preventDefault();
    active.move = e.pointerId;
    const v = stickVec(moveStick, e);
    input.mx = v.x; input.my = v.y;
    input.touch = true;
  });
  aimStick.addEventListener("pointerdown", (e) => {
    if (e.cancelable) e.preventDefault();
    active.aim = e.pointerId;
    const v = stickVec(aimStick, e);
    input.aimX = v.x; input.aimY = v.y;
    input.aimHeld = true;
    input.touch = true;
    aimStick.classList.add("held");
  });
  window.addEventListener("pointerdown", () => {
    if (mode === "crash") skipCrash();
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
      active.aim = null;
      input.aimHeld = false;
      input.aimX = 0;
      input.aimY = 0;
      input.fire = false;
      aimWasPast = false;
      aimStick.classList.remove("held", "aiming", "firing");
      resetStick(aimStick);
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
      if (act === "stair-up") input.stairUp = true;
      if (act === "stair-down") input.stairDown = true;
      if (act === "reload") input.reload = true;
      if (act === "interact") input.interact = true;
      if (act === "light") input.light = true;
      if (act === "med") input.med = true;
      if (act === "swap") input.swap = true;
      if (act === "jump") input.jump = true;
      if (act === "body") input.panel = true;
    });
    const up = () => {
      btn.classList.remove("pressed");
      if (act === "fire") input.fire = false;
      if (act === "sprint") input.sprint = false;
      if (act === "crouch") input.crouch = false;
      if (act === "stair-up") input.stairUp = false;
      if (act === "stair-down") input.stairDown = false;
    };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
  });

  window.addEventListener("touchstart", (e) => {
    input.touch = true;
    if (mode === "play") document.getElementById("touch").classList.remove("hidden");
    const t = e.target;
    if (t && (t === canvas || (touchRoot && touchRoot.contains(t)))) {
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false });
  window.addEventListener("touchmove", (e) => {
    const t = e.target;
    if (t && (t === canvas || (touchRoot && touchRoot.contains(t)))) {
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false });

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
    getDeck: () => currentDeck,
    getFps: () => fps,
    debug() {
      return {
        mode,
        deck: currentDeck,
        objectiveDone,
        carried: { ...carried },
        seals: map ? map.seals.map((s) => ({ tx: s.tx, locked: s.locked, open: s.open, breach: s.breach })) : [],
        prompt,
      };
    },
    getPlayer: () => player,
    getMonsters: () => monsters,
    getSave: save,
    stageShowcase: () => startDeck(1, true),
    setPanel,
    openBody() {
      if (!player) startDeck(1, false);
      woundLimb("legs", "cut", 2);
      woundLimb("legs", "broken");
      woundLimb("arms", "bruise", 2);
      woundLimb("torso", "bruise", 1);
      player.inv.bandage = Math.max(player.inv.bandage, 2);
      player.inv.splint = Math.max(player.inv.splint, 1);
      player.inv.painkillers = Math.max(player.inv.painkillers, 1);
      setPanel(true);
    },
    getKit() {
      return player ? { limbs: player.limbs, inv: player.inv, kg: carryKg(), max: MAX_CARRY, y: player.y, onGround: player.onGround } : null;
    },
    applySupply,
    useMedkit,
    stageMedbay,
    stageBrute,
    stageLineup,
    resizeView,
    setFullLight(v) { fullLight = !!v; },
    setCloseup(v) { closeup = v || 0; },
    stageGrowth() {
      startDeck(1, false);
      fullLight = true;
      player.lamp = true;
      monsters = [];
      const growth = (map.growths || []).find((g) => g.y > 80 && g.y < 220) || (map.growths || [])[0];
      if (growth) {
        player.x = growth.x - 36;
        player.y = floorYAt(player.x, growth.y + 40);
        camFocusX = growth.x + 8;
      }
      closeup = 3;
      showcaseHold = 20;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    stageTraversal(kind) {
      startDeck(1, false);
      fullLight = true;
      player.lamp = true;
      monsters = [];
      closeup = 3;
      const floor = floorYAt(player.x, player.y);
      player.y = floor;
      const prop = kind === "mantle"
        ? { kind: "climbbox", x: player.x + 28, y: floor }
        : { kind: "debris", x: player.x + 28, y: floor };
      map.props = map.props.filter((p) => Math.abs(p.x - player.x) > 70);
      map.props.push(prop);
      rebuildSegs();
      camFocusX = player.x + 24;
      showcaseHold = 0;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
    },
    stageClimb(phase) {
      startDeck(1, false);
      fullLight = true;
      player.lamp = true;
      monsters = [];
      const floor = floorYAt(player.x, player.y);
      player.y = floor;
      player.face = 1;
      player.x = Math.max(48, player.x);
      map.props = map.props.filter((p) => Math.abs(p.x - player.x) > 80);
      map.props.push({ kind: "climbbox", x: player.x + 28, y: floor });
      rebuildSegs();
      const box = mantleAhead(1);
      if (!box) throw new Error("climb box missing");
      beginMantle(box, 1);
      const u = Math.max(0.04, Math.min(0.96, phase == null ? 0.5 : phase));
      player.mantleT = u * player.mantleDur;
      player.climbFreeze = true;
      applyClimbPose(u);
      closeup = 3;
      camFocusX = player.x + 18;
      showcaseHold = 12;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    stageReload(phase) {
      startDeck(1, false);
      fullLight = true;
      player.lamp = true;
      monsters = [];
      player.gun = "carbine";
      if (!player.guns.carbine) player.guns.carbine = gunState("carbine");
      player.guns.carbine.mag = 4;
      player.guns.carbine.reserve = 20;
      tryReload();
      const total = GUNS.carbine.reload * reloadScale();
      const u = Math.max(0.05, Math.min(0.95, phase == null ? 0.4 : phase));
      player.guns.carbine.reloading = total * (1 - u);
      player.reload = u;
      player.reloadDrop = u > 0.32;
      closeup = Math.max(3, Math.round((VIEW_H * 0.62) / PLAYER_H));
      camFocusX = player.x + 16;
      showcaseHold = 8;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    nudge(dir, jump) {
      if (!player) return;
      if (dir < 0) keys.add("KeyA");
      if (dir > 0) keys.add("KeyD");
      if (jump) input.jump = true;
    },
    releaseMove() {
      keys.delete("KeyA");
      keys.delete("KeyD");
    },
    stageCloseupSpecialist() {
      stageLineup();
      fullLight = false;
      player.lamp = true;
      closeup = Math.max(3, Math.round((VIEW_H * 0.62) / PLAYER_H));
      camFocusX = player.x + 18;
      monsters = [];
      player.x = 7 * TILE;
      map.props = map.props.filter((p) => Math.abs(p.x - player.x) > 36);
      map.corpses = (map.corpses || []).filter((c) => Math.abs(c.x - player.x) > 36);
      rebuildSegs();
      player.y = floorYAt(player.x, player.y);
      player.aim = 0.34;
      player.gun = "carbine";
      if (!player.guns.carbine) player.guns.carbine = gunState("carbine");
      showcaseHold = 30;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    stageCloseupNewMonsters() {
      stageLineup();
      fullLight = false;
      player.lamp = true;
      player.gun = "carbine";
      if (!player.guns.carbine) player.guns.carbine = gunState("carbine");
      closeup = 2;
      const floor = player.y;
      player.x = 3 * TILE;
      player.aim = 0.02;
      player.face = 1;
      monsters = [
        { type: "fused", x: player.x + 108, awake: true },
        { type: "hound", x: player.x + 178 },
        { type: "leech", x: player.x + 236, ceil: false },
        { type: "splitjaw", x: player.x + 292 },
      ].map((s, i) => ({
        type: s.type, x: s.x, y: floor, ceil: !!s.ceil, id: i,
        hp: monsterHp(s.type), maxHp: monsterHp(s.type), face: -1, walk: 0.5, state: "idle", dead: false,
        stagger: 0, bleed: 0, attack: 0, frozen: false, eyesLit: true, seenBeam: true, hitch: 0, pool: 0, crumple: 0, limbHurt: 0,
        awake: s.type === "fused", latched: false, shriek: 0,
      }));
      camFocusX = player.x + 170;
      showcaseHold = 30;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    stageCloseupMonsters() {
      stageLineup();
      fullLight = false;
      player.lamp = true;
      closeup = 2;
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
    stageCloseupBackground() {
      startDeck(1, false);
      fullLight = false;
      player.lamp = true;
      closeup = 2;
      player.x = 21 * TILE;
      player.y = floorYAt(player.x, 5 * TILE);
      player.face = 1;
      player.aim = 0.62;
      player.gun = "carbine";
      if (!player.guns.carbine) player.guns.carbine = gunState("carbine");
      monsters = [];
      const crate = map.props.find((p) => p.kind === "medcrate");
      if (crate) {
        crate.x = player.x + 28;
        crate.y = player.y;
      }
      camFocusX = player.x + 70;
      showcaseHold = 30;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
    },
    stageKill(type, at) {
      const deck = type === "brute" ? 3 : 1;
      startDeck(deck, false);
      fullLight = false;
      player.lamp = true;
      monsters = monsters.filter((m) => m.type === type).slice(0, 1);
      let killer = monsters[0];
      const floor = floorYAt(player.x + 48, player.y);
      player.y = floor;
      player.x = Math.max(140, player.x + 80);
      player.y = floorYAt(player.x, player.y);
      player.face = 1;
      player.aim = 0.02;
      if (!killer) {
        killer = {
          type, x: player.x + 34, y: floor, ceil: false, id: 1,
          hp: monsterHp(type), maxHp: monsterHp(type), face: -1, walk: 0.4, state: "chase", dead: false,
          stagger: 0, bleed: 0, attack: 0, frozen: false, eyesLit: true, seenBeam: true, hitch: 0, pool: 0, crumple: 0, limbHurt: 0,
          latched: false,
        };
        monsters = [killer];
      }
      killer.x = player.x + (type === "brute" ? 46 : type === "leech" ? 10 : 34);
      killer.y = floor;
      killer.face = -1;
      killer.ceil = false;
      killer.dead = false;
      beginKillScene(killer);
      killScene.t = at == null ? 0.4 : at;
      killScene.hold = true;
      updateKillScene(0);
      camFocusX = (killScene.px + killScene.monster.x) * 0.5;
      closeup = 2;
      showcaseHold = 40;
      ui.hud.classList.add("hidden");
      document.getElementById("btn-pause").classList.add("hidden");
      document.getElementById("touch").classList.add("hidden");
      ui.toast.classList.add("hidden");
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
