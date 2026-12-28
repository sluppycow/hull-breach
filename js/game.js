import { TILE, T, cloneDeck, tileSolid } from "./maps.js";
import { GUNS } from "./save.js";
import { bakeTiles, tileImage, drawCorpse, drawPickup, drawPlayer, drawMonster, LAMP_PAL } from "./art.js";
import { drawText } from "./font.js";

const VIEW_W = 320;
const VIEW_H = 180;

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
  const steps = Math.max(1, Math.ceil(dist / 4));
  for (let i = 1; i < steps; i++) {
    const x = x0 + (dx * i) / steps;
    const y = y0 + (dy * i) / steps;
    if (tileSolid(map, Math.floor(x / TILE), Math.floor(y / TILE))) return false;
  }
  return true;
}

function circleBlocked(map, x, y, r) {
  const minX = Math.floor((x - r) / TILE);
  const maxX = Math.floor((x + r) / TILE);
  const minY = Math.floor((y - r) / TILE);
  const maxY = Math.floor((y + r) / TILE);
  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      if (!tileSolid(map, tx, ty)) continue;
      const nx = clamp(x, tx * TILE, tx * TILE + TILE);
      const ny = clamp(y, ty * TILE, ty * TILE + TILE);
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
    }
  }
  return false;
}

function moveCircle(map, ent, dx, dy, r) {
  if (!circleBlocked(map, ent.x + dx, ent.y, r)) ent.x += dx;
  if (!circleBlocked(map, ent.x, ent.y + dy, r)) ent.y += dy;
}

function buildSegments(map) {
  const segs = [];
  const add = (x1, y1, x2, y2) => segs.push({ x1, y1, x2, y2 });
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (!tileSolid(map, x, y)) continue;
      const x0 = x * TILE;
      const y0 = y * TILE;
      if (!tileSolid(map, x, y - 1)) add(x0, y0, x0 + TILE, y0);
      if (!tileSolid(map, x, y + 1)) add(x0, y0 + TILE, x0 + TILE, y0 + TILE);
      if (!tileSolid(map, x - 1, y)) add(x0, y0, x0, y0 + TILE);
      if (!tileSolid(map, x + 1, y)) add(x0 + TILE, y0, x0 + TILE, y0 + TILE);
    }
  }
  return segs;
}

function nearbySegs(segs, x, y, range) {
  const r = range + 28;
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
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
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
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
  const angles = [aim - half, aim + half];
  const steps = 28;
  for (let i = 0; i <= steps; i++) angles.push(aim - half + (half * 2 * i) / steps);
  for (const s of segs) {
    for (const p of [[s.x1, s.y1], [s.x2, s.y2]]) {
      const a = Math.atan2(p[1] - oy, p[0] - ox);
      if (Math.abs(angDiff(a, aim)) <= half + 0.02) {
        angles.push(a - 0.0008, a, a + 0.0008);
      }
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

export function createGame(canvas, audio, getSave, persist) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const atlas = bakeTiles();
  const light = document.createElement("canvas");
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lctx = light.getContext("2d");

  const keys = new Set();
  const input = {
    mx: 0, my: 0, aimX: 0, aimY: 0,
    fire: false, fireQueued: false, reload: false, interact: false, light: false, med: false, swap: false, sprint: false,
    touch: false, mouseWorld: null,
  };

  let mode = "menu";
  let map = null;
  let segs = [];
  let player = null;
  let monsters = [];
  let bullets = [];
  let particles = [];
  let decals = [];
  let prints = [];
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
  let breathT = 0;
  let currentDeck = 1;
  let attract = 0;
  let showcaseHold = 0;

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
  };

  function save() { return getSave(); }

  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove("hidden");
    toastT = 2.2;
  }

  function maxHp() { return 100 + save().upgrades.armor * 18; }
  function medCap() { return 1 + save().upgrades.meds; }
  function lampRange() { return 132 + save().upgrades.lamp * 18; }
  function lampHalf() { return 0.52 + save().upgrades.lamp * 0.035; }
  function reloadScale() { return 1 - save().upgrades.handling * 0.12; }
  function dmgScale() { return 1 + save().upgrades.power * 0.16; }

  function gunState(id) {
    const g = GUNS[id];
    return { id, mag: g.mag, reserve: g.reserve, cool: 0, reloading: 0, reloadStage: 0 };
  }

  function startDeck(id, showcase = false) {
    currentDeck = id;
    map = cloneDeck(id);
    segs = buildSegments(map);
    const s = save();
    const hp = maxHp();
    player = {
      x: map.spawn.x,
      y: map.spawn.y,
      vx: 0, vy: 0,
      aim: 0,
      hp,
      maxHp: hp,
      stam: 100,
      walk: 0,
      moving: false,
      recoil: 0,
      hurt: 0,
      gun: s.equipped,
      guns: {},
      lamp: true,
      blood: 0,
    };
    for (const gid of s.owned) player.guns[gid] = gunState(gid);
    if (!player.guns[player.gun]) player.gun = "pistol";
    monsters = map.monsters.map((m, i) => ({
      ...m,
      id: i,
      hp: m.type === "brute" ? 170 : m.type === "stalker" ? 34 : 48,
      maxHp: m.type === "brute" ? 170 : m.type === "stalker" ? 34 : 48,
      aim: Math.random() * Math.PI * 2,
      walk: Math.random() * 6,
      state: "idle",
      alert: 0,
      attack: 0,
      tx: m.x,
      ty: m.y,
      dead: false,
      pool: 0,
      seen: false,
      dart: 0,
    }));
    bullets = [];
    particles = [];
    decals = [];
    prints = [];
    map.corpses.forEach((c) => {
      decals.push({ x: c.x, y: c.y + 2, r: 5, a: 0.7 });
    });
    objectiveDone = false;
    carried = { key: false, cell: false, med: Math.min(1, medCap()) };
    runScrap = 0;
    cam.x = player.x - VIEW_W / 2;
    cam.y = player.y - VIEW_H / 2;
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
    if (showcase) {
      stageShowcase();
      ui.toast.classList.add("hidden");
      toastT = 0;
    }
    syncHud();
  }

  function stageShowcase() {
    // Place the operator in a lit corridor with a body, blood, and a nearby infected.
    // Long mid-deck corridor: door ahead, body and blood in the beam, infected closing in.
    player.x = 6 * TILE + 8;
    player.y = 11 * TILE + 8;
    player.aim = 0;
    player.lamp = true;
    decals.push({ x: player.x + 26, y: player.y + 5, r: 8, a: 0.9 });
    decals.push({ x: player.x + 44, y: player.y - 3, r: 5, a: 0.75 });
    decals.push({ x: player.x + 58, y: player.y + 2, r: 3.5, a: 0.7 });
    prints.push({ x: player.x + 14, y: player.y + 4, a: 0 });
    prints.push({ x: player.x + 20, y: player.y + 2, a: 0 });
    prints.push({ x: player.x + 27, y: player.y + 4, a: 0 });
    if (monsters[0]) {
      monsters[0].x = player.x + 52;
      monsters[0].y = player.y - 2;
      monsters[0].aim = Math.PI;
      monsters[0].state = "chase";
      monsters[0].walk = 1.2;
    }
    if (monsters[1]) {
      monsters[1].x = player.x + 108;
      monsters[1].y = player.y - 10;
      monsters[1].aim = Math.PI;
    }
    map.corpses.push({ x: player.x + 34, y: player.y + 12, rot: 0.2 });
    if (monsters[0]) monsters[0].y = player.y - 12;
    showcaseHold = 2.5;
    decals.push({ x: player.x + 30, y: player.y + 10, r: 6, a: 0.85 });
    const door = map.doors.find((d) => d.tx === 20 && d.ty === 12);
    if (door) door.open = false;
    segs = buildSegments(map);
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
    gs.cool = def.rate;
    player.recoil = def.recoil;
    muzzle = 0.08;
    shake = Math.min(6, shake + def.kick);
    audio.gun(def.id);
    const ox = player.x + Math.cos(player.aim) * 8;
    const oy = player.y + Math.sin(player.aim) * 8;
    for (let p = 0; p < def.pellets; p++) {
      const spread = (Math.random() - 0.5) * def.spread * 2;
      shootRay(ox, oy, player.aim + spread, def);
    }
    noise(player.x, player.y, 220);
    syncHud();
  }

  function shootRay(ox, oy, angle, def) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let hitWall = def.range;
    const wall = raycast(ox, oy, angle, def.range, nearbySegs(segs, ox, oy, def.range));
    hitWall = wall.d;
    const hits = [];
    for (const m of monsters) {
      if (m.dead) continue;
      const rx = m.x - ox;
      const ry = m.y - oy;
      const proj = rx * dx + ry * dy;
      if (proj < 0 || proj > hitWall) continue;
      const lat = Math.abs(rx * dy - ry * dx);
      const rad = m.type === "brute" ? 8 : m.type === "stalker" ? 6 : 5.5;
      if (lat <= rad) hits.push({ m, proj });
    }
    hits.sort((a, b) => a.proj - b.proj);
    const limit = def.pierce;
    let used = 0;
    for (const h of hits) {
      if (used >= limit) break;
      hurtMonster(h.m, def.damage * dmgScale(), angle);
      used++;
      if (def.pierce <= 1) break;
    }
    if (used === 0) {
      particles.push({ x: ox + dx * hitWall, y: oy + dy * hitWall, vx: 0, vy: 0, life: 0.12, color: "#c4b090", size: 1 });
    }
    bullets.push({ x: ox, y: oy, x2: ox + dx * (used ? hits[0].proj : hitWall), y2: oy + dy * (used ? hits[0].proj : hitWall), life: 0.04 });
  }

  function hurtMonster(m, dmg, angle) {
    m.hp -= dmg;
    m.alert = 4;
    m.state = "chase";
    const bx = Math.cos(angle);
    const by = Math.sin(angle);
    for (let i = 0; i < 7; i++) {
      particles.push({
        x: m.x, y: m.y,
        vx: bx * (20 + Math.random() * 40) + (Math.random() - 0.5) * 30,
        vy: by * (20 + Math.random() * 40) + (Math.random() - 0.5) * 30,
        life: 0.25 + Math.random() * 0.2,
        color: i % 2 ? "#8e2420" : "#5a1412",
        size: 1,
      });
    }
    decals.push({ x: m.x + bx * 4, y: m.y + by * 4, r: 2 + Math.random() * 3, a: 0.8 });
    if (decals.length > 280) decals.shift();
    if (m.hp <= 0) {
      m.dead = true;
      m.pool = 2;
      decals.push({ x: m.x, y: m.y, r: 4, a: 0.9, pool: true, grow: 4 });
      audio.rasp(m.type);
      const drop = 6 + Math.floor(Math.random() * 8);
      save().scrap += drop;
      runScrap += drop;
      persist();
    }
  }

  function noise(x, y, radius) {
    for (const m of monsters) {
      if (m.dead) continue;
      if (len(m.x - x, m.y - y) < radius) {
        m.alert = Math.max(m.alert, 3);
        m.tx = x;
        m.ty = y;
        if (m.state === "idle") m.state = "investigate";
      }
    }
  }

  function hurtPlayer(dmg) {
    if (player.hurt > 0) return;
    const reduced = dmg * (1 - save().upgrades.armor * 0.08);
    player.hp -= reduced;
    player.hurt = 0.55;
    shake = 5;
    audio.hurt();
    decals.push({ x: player.x, y: player.y, r: 3, a: 0.7 });
    if (player.hp <= 0) {
      player.hp = 0;
      mode = "dead";
      document.getElementById("screen-dead").classList.remove("hidden");
      ui.hud.classList.add("hidden");
    }
    syncHud();
  }

  function useMed() {
    if (carried.med <= 0 || player.hp >= player.maxHp) return;
    carried.med -= 1;
    player.hp = Math.min(player.maxHp, player.hp + 42);
    audio.pickup();
    toast("DRESSING SEALED");
    syncHud();
  }

  function nearestInteract() {
    let best = null;
    let bestD = 20;
    const consider = (x, y, kind, ref) => {
      const d = len(player.x - x, player.y - y);
      if (d < bestD) { bestD = d; best = { kind, ref, x, y }; }
    };
    for (const d of map.doors) consider(d.tx * TILE + 8, d.ty * TILE + 8, "door", d);
    for (const p of map.pickups) if (!p.taken) consider(p.x, p.y, "pickup", p);
    for (const n of map.notes) consider(n.x, n.y, "note", n);
    const exit = findExit();
    if (exit) consider(exit.x, exit.y, "exit", exit);
    return best;
  }

  function findExit() {
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        if (map.tiles[y][x] === T.EXIT) return { x: x * TILE + 8, y: y * TILE + 8 };
      }
    }
    return null;
  }

  function interact() {
    const it = nearestInteract();
    if (!it) return;
    if (it.kind === "door") {
      const d = it.ref;
      if (d.open) return;
      if (d.locked) {
        const need = map.need;
        const has = need === "cell" ? carried.cell : carried.key;
        if (!has) {
          toast(need === "cell" ? "QUARANTINE SEAL NEEDS A POWER CELL" : "AIRLOCK NEEDS A KEYCARD");
          audio.dry();
          return;
        }
        d.locked = false;
        objectiveDone = true;
        toast("SEAL RELEASED");
      }
      d.breach = 0.7;
      audio.door();
      toast("BREACHING");
      noise(it.x, it.y, 90);
    } else if (it.kind === "pickup") {
      takePickup(it.ref);
    } else if (it.kind === "note") {
      toast(it.ref.text);
    } else if (it.kind === "exit") {
      if (!objectiveDone) {
        toast("EXTRACTION LOCKED UNTIL THE DECK OBJECTIVE IS DONE");
        return;
      }
      completeDeck();
    }
  }

  function takePickup(p) {
    p.taken = true;
    audio.pickup();
    if (p.kind === "ammo") {
      const gs = player.guns[player.gun];
      const def = GUNS[player.gun];
      gs.reserve += Math.ceil(def.mag * 0.75);
      toast("AMMUNITION RECOVERED");
    } else if (p.kind === "med") {
      if (carried.med < medCap()) {
        carried.med += 1;
        toast("FIELD DRESSING");
      } else toast("MED POUCH FULL");
    } else if (p.kind === "scrap") {
      save().scrap += p.amount;
      runScrap += p.amount;
      persist();
      toast("SCRAP +" + p.amount);
    } else if (p.kind === "key") {
      carried.key = true;
      objectiveDone = map.need === "key";
      toast("KEYCARD ACQUIRED");
    } else if (p.kind === "cell") {
      carried.cell = true;
      objectiveDone = map.need === "cell";
      toast("POWER CELL ACQUIRED");
    }
    syncHud();
  }

  function completeDeck() {
    const s = save();
    if (!s.cleared.includes(currentDeck)) s.cleared.push(currentDeck);
    const next = currentDeck + 1;
    if (next <= 3 && !s.unlocked.includes(next)) s.unlocked.push(next);
    s.scrap += 35;
    persist();
    mode = "clear";
    audio.door();
    const copy = document.getElementById("clear-copy");
    copy.textContent = `${map.name} secured. Scrap banked. ${next <= 3 ? "Next deck unlocked." : "All decks walked."}`;
    document.getElementById("screen-clear").classList.remove("hidden");
    ui.hud.classList.add("hidden");
    document.getElementById("btn-pause").classList.add("hidden");
  }

  function updatePlayer(dt) {
    let ix = 0;
    let iy = 0;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
    if (input.touch) {
      ix += input.mx;
      iy += input.my;
    }
    const mag = len(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }

    if (input.mouseWorld && !input.touch) {
      player.aim = Math.atan2(input.mouseWorld.y - player.y, input.mouseWorld.x - player.x);
    } else if (input.touch && len(input.aimX, input.aimY) > 0.25) {
      player.aim = Math.atan2(input.aimY, input.aimX);
    }

    const wantSprint = (keys.has("ShiftLeft") || keys.has("ShiftRight") || input.sprint) && player.stam > 1 && mag > 0.2;
    const limp = player.hp < player.maxHp * 0.38;
    let speed = 54;
    if (wantSprint) speed = 86;
    if (limp) speed *= 0.72;
    const faceMove = ix * Math.cos(player.aim) + iy * Math.sin(player.aim);
    if (faceMove < -0.2) speed *= 0.62;

    const tx = ix * speed;
    const ty = iy * speed;
    const accel = mag > 0.05 ? 7.5 : 9.5;
    player.vx += (tx - player.vx) * Math.min(1, accel * dt);
    player.vy += (ty - player.vy) * Math.min(1, accel * dt);
    if (mag < 0.05 && len(player.vx, player.vy) < 4) { player.vx = 0; player.vy = 0; }

    moveCircle(map, player, player.vx * dt, player.vy * dt, 5);
    player.moving = len(player.vx, player.vy) > 8;
    if (player.moving) {
      player.walk += dt * (wantSprint ? 11 : limp ? 6.2 : 8);
      footT -= dt;
      if (footT <= 0) {
        footT = wantSprint ? 0.28 : limp ? 0.52 : 0.4;
        const grate = map.tiles[Math.floor(player.y / TILE)]?.[Math.floor(player.x / TILE)] === T.GRATE;
        audio.footstep(true, wantSprint || grate);
        noise(player.x, player.y, wantSprint ? 150 : 78);
        const onBlood = decals.some((d) => len(d.x - player.x, d.y - player.y) < d.r + 4);
        if (onBlood) {
          player.blood = 7;
          prints.push({ x: player.x, y: player.y + 3, a: player.aim });
          if (prints.length > 80) prints.shift();
        } else if (player.blood > 0) {
          player.blood -= 1;
          prints.push({ x: player.x, y: player.y + 3, a: player.aim });
        }
      }
    }
    if (wantSprint) {
      player.stam = Math.max(0, player.stam - 28 * dt);
      breathT -= dt;
      if (breathT <= 0) { breathT = 0.7; audio.breath(); }
    } else {
      player.stam = Math.min(100, player.stam + 16 * dt);
    }
    player.recoil = Math.max(0, player.recoil - dt * 10);
    player.hurt = Math.max(0, player.hurt - dt);

    const gs = player.guns[player.gun];
    if (gs) {
      gs.cool = Math.max(0, gs.cool - dt);
      if (gs.reloading > 0) {
        const prev = gs.reloading;
        gs.reloading -= dt;
        if (prev > gs.reloading + 0.4 && gs.reloadStage < 2) {
          gs.reloadStage++;
          audio.reload(gs.reloadStage);
        }
        if (gs.reloading <= 0) {
          const def = GUNS[player.gun];
          const need = def.mag - gs.mag;
          const take = Math.min(need, gs.reserve);
          gs.mag += take;
          gs.reserve -= take;
          gs.reloading = 0;
          audio.reload(2);
          syncHud();
        }
      }
    }

    if (input.fire || input.fireQueued || keys.has("Space")) {
      fire();
      input.fireQueued = false;
    }
    if (input.reload) { input.reload = false; tryReload(); }
    if (keys.has("KeyR")) { keys.delete("KeyR"); tryReload(); }
    if (input.interact) { input.interact = false; interact(); }
    if (keys.has("KeyE")) { keys.delete("KeyE"); interact(); }
    if (input.light) { input.light = false; player.lamp = !player.lamp; audio.ui(); }
    if (keys.has("KeyF")) { keys.delete("KeyF"); player.lamp = !player.lamp; audio.ui(); }
    if (input.med) { input.med = false; useMed(); }
    if (keys.has("KeyH")) { keys.delete("KeyH"); useMed(); }
    if (input.swap) { input.swap = false; swapGun(); }
    if (keys.has("KeyQ")) { keys.delete("KeyQ"); swapGun(); }

    for (const p of map.pickups) {
      if (!p.taken && len(p.x - player.x, p.y - player.y) < 10) takePickup(p);
    }

    const it = nearestInteract();
    prompt = "";
    if (it) {
      if (it.kind === "door") prompt = it.ref.locked ? "E / USE  ·  LOCKED SEAL" : it.ref.open ? "" : "E / USE  ·  BREACH DOOR";
      else if (it.kind === "pickup") prompt = "E / USE  ·  TAKE";
      else if (it.kind === "note") prompt = "E / USE  ·  READ CONSOLE";
      else if (it.kind === "exit") prompt = objectiveDone ? "E / USE  ·  EXTRACT" : "EXTRACTION SEALED";
    }
  }

  function updateDoors(dt) {
    let changed = false;
    for (const d of map.doors) {
      if (d.breach > 0) {
        d.breach -= dt;
        if (d.breach <= 0) {
          d.open = true;
          changed = true;
        }
      }
    }
    if (changed) segs = buildSegments(map);
  }

  function updateMonsters(dt) {
    for (const m of monsters) {
      if (m.dead) {
        m.pool += dt;
        const pool = decals.find((d) => d.pool && len(d.x - m.x, d.y - m.y) < 2);
        if (pool && pool.r < 11) pool.r += dt * 1.4;
        continue;
      }
      const dist = len(player.x - m.x, player.y - m.y);
      const sees = dist < (m.type === "stalker" ? 130 : 110) && los(map, m.x, m.y, player.x, player.y);
      const lit = player.lamp && Math.abs(angDiff(Math.atan2(m.y - player.y, m.x - player.x), player.aim)) < lampHalf() && dist < lampRange();
      if (sees && (lit || dist < 36 || muzzle > 0)) {
        m.seen = true;
        m.alert = 4;
        m.tx = player.x;
        m.ty = player.y;
        m.state = "chase";
        if (m.type === "stalker" && lit && m.dart <= 0) m.dart = 0.55;
      } else if (m.alert > 0) {
        m.alert -= dt;
      } else if (m.state !== "idle") {
        m.state = "idle";
      }

      let speed = m.type === "brute" ? 26 : m.type === "stalker" ? 24 : 32;
      if (m.type === "stalker" && m.state !== "chase") speed = 16;
      if (m.dart > 0) { speed = 92; m.dart -= dt; }
      if (m.type === "crew") speed *= 0.92;

      if (m.state === "chase" || m.state === "investigate") {
        const ang = Math.atan2(m.ty - m.y, m.tx - m.x);
        m.aim = ang;
        const step = speed * dt;
        moveCircle(map, m, Math.cos(ang) * step, Math.sin(ang) * step, m.type === "brute" ? 7 : 5);
        m.walk += dt * (m.type === "brute" ? 5 : m.dart > 0 ? 14 : 7);
        if (m.state === "investigate" && len(m.tx - m.x, m.ty - m.y) < 8) m.state = "idle";
      } else {
        m.walk += dt * 2;
        if (Math.random() < dt * 0.3) {
          m.aim += (Math.random() - 0.5) * 0.8;
        }
        if (m.type === "stalker") {
          // lurk: drift toward nearby wall shadow
          const tx = Math.floor(m.x / TILE);
          const ty = Math.floor(m.y / TILE);
          if (!tileSolid(map, tx + 1, ty) && Math.random() < dt) m.x += 4 * dt;
        }
      }

      m.attack -= dt;
      const reach = m.type === "brute" ? 14 : 11;
      if (dist < reach && m.attack <= 0 && sees) {
        m.attack = m.type === "brute" ? 1.15 : 0.85;
        hurtPlayer(m.type === "brute" ? 26 : m.type === "stalker" ? 16 : 12);
        audio.rasp(m.type);
      } else if (m.state === "chase" && Math.random() < dt * 0.25) {
        audio.rasp(m.type);
      }
    }
  }

  function updateFx(dt) {
    muzzle = Math.max(0, muzzle - dt);
    shake = Math.max(0, shake - dt * 8);
    toastT -= dt;
    if (toastT <= 0) ui.toast.classList.add("hidden");
    for (const b of bullets) b.life -= dt;
    bullets = bullets.filter((b) => b.life > 0);
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const d of map.doors) {
      // flicker handled in draw
    }
    time += dt;
    attract += dt;
  }

  function syncHud() {
    if (!player) return;
    const gs = player.guns[player.gun];
    const def = GUNS[player.gun];
    ui.hp.style.width = `${clamp(player.hp / player.maxHp, 0, 1) * 100}%`;
    ui.stam.style.width = `${player.stam}%`;
    ui.deck.textContent = map.name;
    ui.objective.textContent = objectiveDone ? map.exitHint : map.objective;
    ui.weapon.textContent = def.name;
    ui.ammo.textContent = gs.reloading > 0 ? "RELOADING" : `${gs.mag} / ${gs.reserve}`;
    ui.scrap.textContent = "SCRAP " + save().scrap;
    ui.kit.textContent = "MED " + carried.med;
    if (prompt) {
      ui.prompt.textContent = prompt;
      ui.prompt.classList.remove("hidden");
    } else ui.prompt.classList.add("hidden");
  }

  function worldToScreen(x, y) {
    return { x: x - cam.x, y: y - cam.y };
  }

  function litAt(x, y) {
    if (!player) return true;
    const d = len(x - player.x, y - player.y);
    if (muzzle > 0 && d < 70) return true;
    if (d < 16) return true;
    for (const L of map.lights) {
      if (len(x - L.x, y - L.y) < 26) return true;
    }
    if (!player.lamp) return false;
    if (d > lampRange()) return false;
    const a = Math.atan2(y - player.y, x - player.x);
    if (Math.abs(angDiff(a, player.aim)) > lampHalf()) return false;
    return los(map, player.x, player.y, x, y);
  }

  function drawWorld() {
    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const x1 = Math.min(map.w - 1, Math.ceil((cam.x + VIEW_W) / TILE) + 1);
    const y1 = Math.min(map.h - 1, Math.ceil((cam.y + VIEW_H) / TILE) + 1);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const img = tileImage(atlas, map, tx, ty);
        ctx.drawImage(img, Math.round(tx * TILE - cam.x), Math.round(ty * TILE - cam.y));
      }
    }

    for (const d of decals) {
      const s = worldToScreen(d.x, d.y);
      ctx.fillStyle = `rgba(168, 28, 24, ${Math.min(1, d.a + 0.15)})`;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, d.r, d.r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of prints) {
      const s = worldToScreen(p.x, p.y);
      ctx.fillStyle = "rgba(90, 20, 18, 0.55)";
      ctx.fillRect(Math.round(s.x - 1), Math.round(s.y), 2, 2);
    }
    for (const c of map.corpses) {
      const s = worldToScreen(c.x, c.y);
      drawCorpse(ctx, s.x, s.y, c.rot);
    }
    for (const p of map.pickups) {
      if (p.taken) continue;
      const s = worldToScreen(p.x, p.y);
      drawPickup(ctx, { ...p, x: s.x, y: s.y }, time);
    }
    for (const b of bullets) {
      const a = worldToScreen(b.x, b.y);
      const c = worldToScreen(b.x2, b.y2);
      ctx.strokeStyle = "rgba(240, 220, 170, 0.8)";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    }
    for (const m of monsters) {
      if (!m.dead && !litAt(m.x, m.y) && len(m.x - player.x, m.y - player.y) > 20) continue;
      const s = worldToScreen(m.x, m.y);
      if (m.dead) {
        drawCorpse(ctx, s.x, s.y, m.aim);
      } else {
        ctx.save();
        ctx.translate(Math.round(s.x), Math.round(s.y));
        ctx.scale(1.15, 1.15);
        drawMonster(ctx, { ...m, x: 0, y: 0 }, time);
        ctx.restore();
      }
    }
    for (const p of particles) {
      const s = worldToScreen(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), p.size, p.size);
    }
    const ps = worldToScreen(player.x, player.y);
    ctx.save();
    ctx.translate(Math.round(ps.x), Math.round(ps.y));
    ctx.scale(1.2, 1.2);
    drawPlayer(ctx, { ...player, x: 0, y: 0 }, save(), time);
    ctx.restore();

    if (muzzle > 0) {
      ctx.fillStyle = "rgba(255, 220, 150, 0.85)";
      const mx = ps.x + Math.cos(player.aim) * 12;
      const my = ps.y + Math.sin(player.aim) * 12;
      ctx.fillRect(Math.round(mx), Math.round(my), 3, 2);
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
    lctx.fillStyle = "#000";
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);

    lctx.globalCompositeOperation = "destination-out";
    const ps = worldToScreen(player.x, player.y);

    for (const L of map.lights) {
      const flick = 0.55 + 0.45 * Math.abs(Math.sin(time * (2.2 + (L.phase % 3)) + L.phase));
      const strobe = Math.sin(time * 7 + L.phase) > 0.15 ? 1 : 0.25;
      const s = worldToScreen(L.x, L.y);
      punchLight(s.x, s.y, 30, 0.42 * flick * strobe);
    }

    // sparking consoles
    for (const n of map.notes) {
      if (Math.sin(time * 11 + n.x) > 0.65) {
        const s = worldToScreen(n.x, n.y);
        punchLight(s.x, s.y, 16, 0.35);
      }
    }

    if (muzzle > 0) punchLight(ps.x, ps.y, 78, 0.8);

    if (player.lamp) {
      const pts = visibility(player.x, player.y, player.aim, lampHalf(), lampRange(), nearbySegs(segs, player.x, player.y, lampRange()));
      if (pts.length > 2) {
        lctx.save();
        lctx.beginPath();
        lctx.moveTo(ps.x, ps.y);
        for (const p of pts) lctx.lineTo(p.x - cam.x, p.y - cam.y);
        lctx.closePath();
        lctx.clip();
        const tint = LAMP_PAL[save().lampTint] || LAMP_PAL.white;
        const g = lctx.createRadialGradient(ps.x, ps.y, 6, ps.x, ps.y, lampRange());
        g.addColorStop(0, "rgba(0,0,0,1)");
        g.addColorStop(0.42, "rgba(0,0,0,0.92)");
        g.addColorStop(0.78, "rgba(0,0,0,0.55)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        lctx.fillStyle = g;
        lctx.fillRect(0, 0, VIEW_W, VIEW_H);
        lctx.restore();

        // warm beam tint
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ps.x, ps.y);
        for (const p of pts) ctx.lineTo(p.x - cam.x, p.y - cam.y);
        ctx.closePath();
        ctx.clip();
        const tg = ctx.createRadialGradient(ps.x, ps.y, 4, ps.x, ps.y, lampRange());
        tg.addColorStop(0, `rgba(${tint[0]},${tint[1]},${tint[2]},0.22)`);
        tg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = tg;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.restore();
      }
    } else {
      punchLight(ps.x, ps.y, 18, 0.35);
    }

    lctx.globalCompositeOperation = "source-over";
    ctx.drawImage(light, 0, 0);

    // emergency lamp pixels
    for (const L of map.lights) {
      const s = worldToScreen(L.x, L.y);
      const on = Math.sin(time * 7 + L.phase) > 0.1;
      ctx.fillStyle = on ? "#c4533a" : "#4a201c";
      ctx.fillRect(Math.round(s.x - 1), Math.round(s.y - 1), 2, 2);
    }
  }

  function drawVignette() {
    if (!player) return;
    const low = 1 - player.hp / player.maxHp;
    if (low > 0.35 || player.hurt > 0) {
      const a = clamp((low - 0.3) * 0.9 + player.hurt * 0.4, 0, 0.72);
      const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 40, VIEW_W / 2, VIEW_H / 2, 220);
      g.addColorStop(0, "rgba(80,0,0,0)");
      g.addColorStop(1, `rgba(90, 8, 8, ${a})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (player.hp < player.maxHp * 0.5) {
      ctx.strokeStyle = "rgba(20, 8, 8, 0.7)";
      ctx.beginPath();
      ctx.moveTo(VIEW_W * 0.62, 8);
      ctx.lineTo(VIEW_W * 0.7, 28);
      ctx.lineTo(VIEW_W * 0.66, 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(VIEW_W * 0.2, VIEW_H - 10);
      ctx.lineTo(VIEW_W * 0.28, VIEW_H - 30);
      ctx.stroke();
    }
  }

  function drawAttract() {
    ctx.fillStyle = "#07080a";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const ox = (attract * 8) % 16;
    for (let y = 0; y < VIEW_H; y += 16) {
      for (let x = -16; x < VIEW_W; x += 16) {
        ctx.drawImage(atlas.floor[(x + y) & 1 ? 0 : 1], x + ox, y);
      }
    }
    ctx.fillStyle = "#1a1e22";
    ctx.fillRect(0, 0, VIEW_W, 36);
    ctx.fillRect(0, VIEW_H - 28, VIEW_W, 28);
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(attract * 2));
    ctx.fillStyle = `rgba(160, 40, 32, ${0.25 * pulse})`;
    ctx.fillRect(0, 40, VIEW_W, 8);
    drawText(ctx, "KEPLER-9", 16, 48, "#8d4e34", 1);
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (mode !== "play" && mode !== "pause") {
      drawAttract();
      return;
    }
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    cam.x = player.x - VIEW_W / 2 + Math.cos(player.aim) * 22 + sx;
    cam.y = player.y - VIEW_H / 2 + Math.sin(player.aim) * 14 + sy;

    ctx.fillStyle = "#050608";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawWorld();
    drawLighting();
    drawVignette();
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
      if (showcaseHold > 0) showcaseHold -= dt;
      else updateMonsters(dt);
      updateFx(dt);
      syncHud();
      audio.update(dt, player.hp < player.maxHp * 0.4, true);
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
    document.getElementById("touch").classList.toggle("hidden", !input.touch);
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

  canvas.addEventListener("mousemove", (e) => {
    if (input.touch) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    input.mouseWorld = { x: x + cam.x, y: y + cam.y };
  });
  canvas.addEventListener("mousedown", (e) => {
    audio.unlock();
    if (e.button === 0 && mode === "play") input.fire = true;
  });
  window.addEventListener("mouseup", () => { input.fire = false; });
  canvas.addEventListener("wheel", (e) => {
    if (mode !== "play") return;
    e.preventDefault();
    swapGun();
  }, { passive: false });

  function bindTouch() {
    const touchRoot = document.getElementById("touch");
    const moveStick = document.getElementById("stick-move");
    const aimStick = document.getElementById("stick-aim");

    function stickVec(stick, ev) {
      const r = stick.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = (ev.clientX - cx) / (r.width * 0.42);
      let dy = (ev.clientY - cy) / (r.height * 0.42);
      const m = len(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      const knob = stick.querySelector(".knob");
      knob.style.transform = `translate(${dx * 22}px, ${dy * 22}px)`;
      return { x: dx, y: dy };
    }

    function resetStick(stick) {
      stick.querySelector(".knob").style.transform = "translate(0,0)";
    }

    const active = { move: null, aim: null };

    function onDown(e) {
      audio.unlock();
      input.touch = true;
      touchRoot.classList.remove("hidden");
      const t = e.target;
      if (t === moveStick || moveStick.contains(t)) {
        active.move = e.pointerId;
        const v = stickVec(moveStick, e);
        input.mx = v.x; input.my = v.y;
        moveStick.setPointerCapture(e.pointerId);
      } else if (t === aimStick || aimStick.contains(t)) {
        active.aim = e.pointerId;
        const v = stickVec(aimStick, e);
        input.aimX = v.x; input.aimY = v.y;
        aimStick.setPointerCapture(e.pointerId);
      }
    }
    function onMove(e) {
      if (e.pointerId === active.move) {
        const v = stickVec(moveStick, e);
        input.mx = v.x; input.my = v.y;
      } else if (e.pointerId === active.aim) {
        const v = stickVec(aimStick, e);
        input.aimX = v.x; input.aimY = v.y;
      }
    }
    function onUp(e) {
      if (e.pointerId === active.move) {
        active.move = null;
        input.mx = 0; input.my = 0;
        resetStick(moveStick);
      }
      if (e.pointerId === active.aim) {
        active.aim = null;
        resetStick(aimStick);
      }
    }
    moveStick.addEventListener("pointerdown", onDown);
    aimStick.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    touchRoot.querySelectorAll(".tbtn").forEach((btn) => {
      const act = btn.dataset.act;
      const down = (e) => {
        e.preventDefault();
        audio.unlock();
        input.touch = true;
        if (act === "fire") { input.fire = true; input.fireQueued = true; }
        if (act === "sprint") input.sprint = true;
        if (act === "reload") input.reload = true;
        if (act === "interact") input.interact = true;
        if (act === "light") input.light = true;
        if (act === "med") input.med = true;
        if (act === "swap") input.swap = true;
      };
      const up = () => {
        if (act === "fire") input.fire = false;
        if (act === "sprint") input.sprint = false;
      };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointerleave", up);
    });
  }

  bindTouch();

  window.addEventListener("touchstart", () => {
    input.touch = true;
    if (mode === "play") document.getElementById("touch").classList.remove("hidden");
  }, { passive: true });

  window.addEventListener("mousemove", () => {
    if (input.touch && matchMedia("(pointer: fine)").matches) {
      // keep touch controls if the device is coarse; desktop mouse can dismiss them
    }
    if (!matchMedia("(pointer: coarse)").matches && input.touch) {
      // seamless: a real mouse move after touch on hybrid devices restores desktop aim
    }
  });

  // Detect initial control scheme
  if (matchMedia("(pointer: coarse)").matches || "ontouchstart" in window && navigator.maxTouchPoints > 0 && window.innerWidth < 1100) {
    input.touch = window.innerWidth <= 980 || matchMedia("(pointer: coarse)").matches;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // refresh mouse world each frame
    if (input.mouseWorld && player) {
      // mouseWorld stored in world space at last move; recompute from last screen if needed
    }
    update(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // keep mouse aim accurate as camera moves
  let lastMouse = null;
  canvas.addEventListener("mousemove", (e) => { lastMouse = e; });
  setInterval(() => {
    if (!lastMouse || input.touch || !player) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((lastMouse.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((lastMouse.clientY - rect.top) / rect.height) * VIEW_H;
    input.mouseWorld = { x: x + cam.x, y: y + cam.y };
  }, 32);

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
    getSave: save,
    stageShowcase: () => startDeck(1, true),
    input,
    canvas,
    VIEW_W,
    VIEW_H,
  };
}
