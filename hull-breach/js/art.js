import { TILE, T, tileAt } from "./maps.js";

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

function rect(ctx, x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function strokePx(ctx, x0, y0, x1, y1, color, thick = 1) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  const o = Math.floor(thick / 2);
  while (true) {
    rect(ctx, x0 - o, y0 - o, thick, thick, color);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function plot(ctx, rows, pal, ox, oy) {
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const c = pal[rows[y][x]];
      if (!c) continue;
      rect(ctx, ox + x, oy + y, 1, 1, c);
    }
  }
}

const GUNS_PIX = {
  pistol: [
    "................",
    "......kkkkkk....",
    ".....kssssssk...",
    ".....kswwwwskk..",
    "......kkbbkk....",
    ".......kbbk.....",
    "........kk......",
  ],
  shotgun: [
    "......................",
    "....kkkkkkkkkkkkkk....",
    "...krrssssssssssrrk...",
    "..kkswwsssssssswwskk..",
    "...krrssssssssssrrk...",
    "....kkbbbbbbbbbbkk....",
    "......kk......kk......",
    ".......kkkkkkkk.......",
  ],
  smg: [
    "...................",
    ".....kkkkkkkkkk....",
    "....kssssssssswk...",
    "....kswwwwwwsssk...",
    ".....kkbbkkkkkk....",
    "......kmmmmk.......",
    "......kmmmmk.......",
    ".......kkkk........",
  ],
  carbine: [
    "........................",
    "..kk....................",
    ".kbbkkkkkkkkkkkkkk......",
    "..ksssssssssssssswk.....",
    "...kkbbbbkkkkkkkkk......",
    ".....kmmmmk.............",
    "......kkkk..............",
  ],
  rail: [
    "............................",
    "....kkkkkkkkkkkkkkkkkkkk....",
    "...kssccssccssccssccsswwk...",
    "...kswwwwwwwwwwwwwwwwwwsk...",
    "...kssccssccssccssccssssk...",
    "....kkbbbbkkkkkkkkkkkkkk....",
    "......kk........kk..........",
    ".......kkkkkkkkkk...........",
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

export function gunLength(id) {
  const rows = GUNS_PIX[id] || GUNS_PIX.pistol;
  return rows[0].length;
}

export function drawGun(ctx, gunId, x, y, angle, recoil = 0) {
  const rows = GUNS_PIX[gunId] || GUNS_PIX.pistol;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  ctx.translate(-recoil, 0);
  plot(ctx, rows, GUN_PAL, -2, -Math.floor(rows.length / 2));
  ctx.restore();
}

const HELMET_PIX = [
  "....kkkkkkk....",
  "...kdddddddk...",
  "..kdmmmmmmmdk..",
  ".kdmmhhhhhmmdk.",
  ".kdvvvvvvvvvdkG",
  ".k.vvvvvvvvvdk.",
  ".kdvvvvvvvvdkk.",
  "..kddddddddk...",
  "...kkkkkkkk....",
];

const TORSO_PIX = [
  ".kk........kk.",
  "kddkkkkkkkkddk",
  "kpdkmmmmmmmdk.",
  "kppkdmlhlmdk..",
  "kppkdmmmmmmdk.",
  "kp.kdtt..ttdk.",
  "kppkdnk..kndk.",
  ".kkddddddddkk.",
  "...kddddddk...",
];

export function drawPlayer(ctx, p, cosmetics, time) {
  const pal = SUIT_PAL[cosmetics.suit] || SUIT_PAL.grey;
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const limp = p.hp < p.maxHp * 0.38;
  const face = p.face || 1;
  const phase = p.walk || 0;
  const moving = !!p.moving;
  const stride = moving ? Math.sin(phase) * (limp ? 2.2 : 3.2) : 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * (limp ? 1.4 : 0.8) : Math.sin(time * 2.1) * 0.2;
  const lean = (p.backpedal ? -1 : 1) + (limp ? 1 : 0);
  const hunch = limp ? 2 : 0;
  const x = Math.round(p.x);
  const feet = Math.round(p.y);
  const hip = feet - 14 - bob + hunch;
  const chest = hip - 11;
  const aim = p.aim || 0;
  const bodyPal = {
    k: "#07090b",
    d: pal.dark,
    m: pal.mid,
    l: pal.lite,
    h: pal.hi,
    p: pal.pack,
    t: pal.trim,
    n: "#12161a",
    v: visor,
    G: p.lamp ? "#f4e6b4" : "#4a4030",
    " ": null,
  };

  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(face, 1);

  rect(ctx, -11, feet - 1, 22, 2, "rgba(0,0,0,0.45)");

  // slim oxygen / comms rig, not a civilian tank
  rect(ctx, -12, chest + 3, 5, 12, "#07090b");
  rect(ctx, -11, chest + 4, 4, 10, pal.pack);
  rect(ctx, -11, chest + 5, 3, 1, pal.hi);
  rect(ctx, -10, chest + 8, 2, 4, pal.trim);
  rect(ctx, -12, chest + 13, 4, 2, "#14181c");
  rect(ctx, -9, chest + 2, 1, 3, "#8a949c");
  rect(ctx, -8, chest + 1, 1, 2, pal.lite);

  // far leg: reinforced knee, heavy combat boot
  const farLift = moving ? Math.max(0, -Math.sin(phase)) * (limp ? 0.6 : 1.8) : 0;
  const farX = -5 - stride;
  rect(ctx, farX, hip - farLift, 3, 5, pal.dark);
  rect(ctx, farX - 1, hip + 4 - farLift, 5, 3, "#1a2026");
  rect(ctx, farX, hip + 5 - farLift, 3, 1, pal.mid);
  rect(ctx, farX, hip + 7 - farLift, 3, Math.max(2, feet - 4 - (hip + 7 - farLift)), pal.dark);
  rect(ctx, farX - 2, feet - 3, 7, 3, "#0a0c0e");
  rect(ctx, farX - 1, feet - 3, 5, 1, pal.boot);
  rect(ctx, farX + 3, feet - 2, 2, 1, "#3a444c");
  rect(ctx, farX - 2, feet - 1, 7, 1, "#2a3036");

  // near leg, planted
  const nearLift = moving ? Math.max(0, Math.sin(phase)) * (limp ? 2 : 1.8) : 0;
  const drag = limp ? 2 : 0;
  const nearX = 2 + stride;
  rect(ctx, nearX, hip - nearLift + drag * 0.2, 4, 5, pal.mid);
  rect(ctx, nearX - 1, hip + 4 - nearLift, 6, 3, "#161c22");
  rect(ctx, nearX, hip + 5 - nearLift, 4, 1, pal.lite);
  rect(ctx, nearX + 1, hip + 4 - nearLift, 3, 1, pal.hi);
  rect(ctx, nearX, hip + 7 - nearLift + drag * 0.15, 4, Math.max(2, feet - 4 - (hip + 7 - nearLift)), pal.mid);
  rect(ctx, nearX - 1, feet - 4, 8, 4, "#08090b");
  rect(ctx, nearX, feet - 4, 6, 1, pal.boot);
  rect(ctx, nearX + 5, feet - 3, 2, 2, "#3a444c");
  rect(ctx, nearX - 1, feet - 1, 8, 1, "#2c3238");

  plot(ctx, TORSO_PIX, bodyPal, -7 + lean * 0.15, chest + 1);
  // ballistic pouches and plate highlight, tinted by the worn suit
  rect(ctx, -3 + lean * 0.15, chest + 6, 6, 1, pal.hi);
  rect(ctx, -4 + lean * 0.15, chest + 11, 3, 3, "#0c0e10");
  rect(ctx, 1 + lean * 0.15, chest + 11, 3, 3, "#0c0e10");
  rect(ctx, -3 + lean * 0.15, chest + 12, 1, 1, pal.trim);
  rect(ctx, 2 + lean * 0.15, chest + 12, 1, 1, pal.trim);
  rect(ctx, 4 + lean * 0.15, chest + 4, 3, 1, pal.lite);

  const hx = -6 + lean * 0.25;
  const hy = chest - 9 + (limp ? 1 : 0);
  plot(ctx, HELMET_PIX, bodyPal, hx, hy);
  // side comms brick and brow ridge
  rect(ctx, hx - 1, hy + 4, 3, 4, "#101418");
  rect(ctx, hx - 1, hy + 5, 2, 2, "#2a3036");
  rect(ctx, hx, hy + 6, 1, 1, "#c5ced4");
  rect(ctx, hx + 5, hy + 4, 4, 1, "#f7f1e4");
  rect(ctx, hx + 11, hy + 4, 2, 1, visor);
  if (p.hp < p.maxHp * 0.5) rect(ctx, hx + 6, hy + 7, 4, 1, "#6a1814");

  ctx.restore();

  // grounded two-handed tactical hold, pixel arms so every weapon aims cleanly
  const shoulderX = x + face * 2;
  const shoulderY = chest + 6;
  const reach = (p.gun === "rail" || p.gun === "carbine") ? 9 : p.gun === "shotgun" ? 8 : 7;
  const handX = shoulderX + Math.cos(aim) * reach;
  const handY = shoulderY + Math.sin(aim) * (reach * 0.62);
  const supportX = handX - Math.cos(aim) * 4;
  const supportY = handY - Math.sin(aim) * 3 + 1;
  strokePx(ctx, shoulderX - face * 3, shoulderY + 2, supportX, supportY, "#07090b", 3);
  strokePx(ctx, shoulderX - face * 3, shoulderY + 2, supportX, supportY, pal.mid, 2);
  strokePx(ctx, shoulderX + face, shoulderY, handX, handY, "#07090b", 3);
  strokePx(ctx, shoulderX + face, shoulderY, handX, handY, pal.lite, 2);
  rect(ctx, supportX - 1, supportY - 1, 3, 3, pal.dark);
  rect(ctx, handX - 1, handY - 1, 3, 3, pal.dark);
  drawGun(ctx, p.gun || "pistol", handX, handY, aim, p.recoil || 0);
  rect(ctx, handX + Math.cos(aim) * 5 - 1, handY + Math.sin(aim) * 5 - 1, 2, 2, pal.hi);
}

export function drawMonster(ctx, m, time) {
  const wound = m.maxHp ? 1 - Math.max(0, m.hp) / m.maxHp : 0;
  const face = m.face || 1;
  const x = Math.round(m.x);
  const feet = Math.round(m.y);
  const flinch = m.stagger > 0 ? 3 : 0;
  const litEyes = !!m.eyesLit;

  ctx.save();
  ctx.translate(x - face * flinch, 0);
  ctx.scale(face, 1);

  if (m.type === "stalker") {
    const frozen = !!m.frozen;
    const sk = frozen ? 0 : (m.walk || 0);
    const y = m.ceil ? m.y : feet;
    const bodyY = m.ceil ? y + 3 : y - 14;
    rect(ctx, -22, m.ceil ? y - 1 : feet - 1, 44, 2, "rgba(0,0,0,0.42)");

    // too-long jointed spider limbs, locked when frozen in the beam
    for (let i = 0; i < 6; i++) {
      const base = -15 + i * 5;
      const kick = frozen ? 0 : Math.sin(sk * 5.2 + i * 1.15) * 3.2;
      const side = i < 3 ? -1 : 1;
      const pale = i % 2 ? "#f4ece2" : "#d8c8b8";
      const char = i % 2 ? "#3a3028" : "#5c524a";
      if (m.ceil) {
        strokePx(ctx, base, y, base + side * 5, y + 7 + kick, pale, 2);
        strokePx(ctx, base + side * 5, y + 7 + kick, base + side * 11, y + 14 + kick * 0.4, char, 2);
        rect(ctx, base + side * 11 - 1, y + 13 + kick * 0.4, 4, 2, "#1a1410");
      } else {
        strokePx(ctx, base, bodyY + 4, base + side * 7, bodyY + 8 + kick, pale, 2);
        strokePx(ctx, base + side * 7, bodyY + 8 + kick, base + side * 12, feet - 3, char, 2);
        rect(ctx, base + side * 12 - 2, feet - 3, 6, 2, "#120e0c");
        rect(ctx, base + side * 7, bodyY + 7 + kick, 2, 2, "#efe6da");
      }
    }

    // hunched rib-spine, pale front plates, charred rear
    rect(ctx, -14, bodyY + 3, 22, 8, "#140e0c");
    rect(ctx, -12, bodyY + 2, 16, 5, "#cfc4b6");
    rect(ctx, -13, bodyY + 6, 10, 4, "#2a1c18");
    rect(ctx, -4, bodyY + 5, 12, 5, "#4a2820");
    rect(ctx, -2, bodyY + 6, 8, 2, "#6a3028");
    for (let i = 0; i < 7; i++) {
      const rx = -11 + i * 3;
      rect(ctx, rx, bodyY - 2 - (i === 3 ? 2 : 0), 1, 7, "#f7f1e8");
      rect(ctx, rx + 1, bodyY - 1, 1, 3, "#2a1814");
    }
    rect(ctx, -6, bodyY - 4, 5, 3, "#3a2018");
    rect(ctx, 2, bodyY - 3, 4, 2, "#1a100e");

    // featureless pale skull, faint pinprick eyes
    rect(ctx, 8, bodyY - 6, 12, 11, "#efe6da");
    rect(ctx, 9, bodyY - 5, 10, 9, "#fffaf4");
    rect(ctx, 11, bodyY - 6, 6, 2, "#ffffff");
    rect(ctx, 18, bodyY - 2, 3, 6, "#e4d4c6");
    rect(ctx, 10, bodyY + 4, 8, 2, "#d8c8b8");
    const eye = litEyes ? "#ffffff" : frozen ? "#c8d8c0" : "#2a2622";
    rect(ctx, 12, bodyY - 1, 1, 1, eye);
    rect(ctx, 16, bodyY - 1, 1, 1, eye);
    if (litEyes) {
      rect(ctx, 12, bodyY - 2, 1, 1, "#e8ffe8");
      rect(ctx, 16, bodyY - 2, 1, 1, "#e8ffe8");
    }
    if (frozen) {
      rect(ctx, 9, bodyY + 5, 8, 1, "#c8b8a8");
      rect(ctx, 13, bodyY + 6, 2, 1, "#8a7c70");
    }
    if (wound > 0.25) {
      rect(ctx, -6, bodyY + 6, 6, 2, "#5a0c0c");
      rect(ctx, -4, bodyY + 8, 2, 3, "#3a0808");
    }
    ctx.restore();
    return;
  }

  if (m.type === "brute") {
    const stomp = Math.abs(Math.sin(m.walk || 0)) * 2.6;
    const top = feet - 60 + stomp;
    const swing = Math.sin((m.walk || 0) * 0.7) * 4;
    rect(ctx, -22, feet - 2, 52, 3, "rgba(0,0,0,0.55)");

    // uneven legs, one shorter and dragging
    rect(ctx, -14, feet - 22, 10, 18, "#1c100e");
    rect(ctx, -15, feet - 6, 13, 6, "#0c0806");
    rect(ctx, -12, feet - 20, 3, 8, "#3a2018");
    rect(ctx, 2, feet - 18, 11, 14, "#3a2018");
    rect(ctx, 1, feet - 5, 14, 5, "#140e0c");
    rect(ctx, 8, feet - 16, 3, 6, "#5a3024");

    // fused torn armor and dark flesh, asymmetrical mass
    rect(ctx, -18, top + 16, 32, 30, "#1a0e0c");
    rect(ctx, -16, top + 18, 28, 26, "#3a2018");
    rect(ctx, -14, top + 20, 16, 12, "#2a3238");
    rect(ctx, -12, top + 21, 12, 3, "#8a949c");
    rect(ctx, -11, top + 25, 8, 2, "#1a1e22");
    rect(ctx, -13, top + 28, 4, 6, "#4a545c");
    rect(ctx, 2, top + 19, 14, 16, "#5a241c");
    rect(ctx, 4, top + 22, 8, 10, "#7a3428");
    rect(ctx, 6, top + 26, 4, 6, "#2a0c0c");
    rect(ctx, -6, top + 30, 8, 10, "#120808");
    rect(ctx, -2, top + 34, 5, 7, "#5a1814");
    rect(ctx, -17, top + 32, 6, 10, "#2a1612");
    rect(ctx, 8, top + 34, 6, 8, "#4a2018");
    // torn plate edges
    rect(ctx, -15, top + 18, 2, 8, "#9aa2aa");
    rect(ctx, 1, top + 20, 2, 10, "#6a727a");
    rect(ctx, -8, top + 32, 10, 1, "#6a1814");

    // small head sunk into the shoulders, pinprick eyes, torn mouth
    rect(ctx, -4, top + 9, 10, 10, "#241612");
    rect(ctx, -3, top + 8, 7, 2, "#2e1c18");
    rect(ctx, -2, top + 10, 8, 7, "#3e2820");
    rect(ctx, 5, top + 11, 2, 5, "#2a1814");
    rect(ctx, -5, top + 12, 2, 4, "#1c100e");
    rect(ctx, 0, top + 12, 1, 1, litEyes ? "#f0d2c4" : "#090303");
    rect(ctx, 3, top + 13, 1, 1, litEyes ? "#f0d2c4" : "#090303");
    rect(ctx, -1, top + 15, 6, 3, "#120606");
    rect(ctx, 0, top + 17, 4, 2, "#6a1814");
    rect(ctx, 1, top + 16, 1, 2, "#c8b0a0");
    rect(ctx, 3, top + 18, 2, 1, "#8a3028");

    // far arm, short and broken
    rect(ctx, -20, top + 22, 6, 16, "#1c1410");
    rect(ctx, -22, top + 36, 7, 6, "#2a1c16");
    rect(ctx, -21, top + 40, 4, 3, "#3a241c");

    // asymmetrical dragging club-arm, clearly outside the torso
    rect(ctx, 12, top + 18, 9, 8, "#241814");
    rect(ctx, 18, top + 24 + swing * 0.4, 6, 16, "#1a120e");
    rect(ctx, 16, top + 38 + swing * 0.3, 8, 8, "#2a1c16");
    rect(ctx, 12, feet - 18 + swing * 0.12, 20, 16, "#3a241c");
    rect(ctx, 14, feet - 16 + swing * 0.12, 16, 4, "#5a3828");
    rect(ctx, 13, feet - 8 + swing * 0.12, 18, 6, "#120c0a");
    rect(ctx, 28, feet - 14 + swing * 0.12, 6, 10, "#6a4030");
    rect(ctx, 30, feet - 6 + swing * 0.12, 4, 4, "#1a100c");
    rect(ctx, 18, feet - 12 + swing * 0.12, 3, 3, "#8a5840");
    rect(ctx, 24, feet - 4, 8, 2, "#0c0806");

    if (wound > 0.2) {
      rect(ctx, -8, top + 26, 7, 6, "#4a0808");
      rect(ctx, 6, top + 32, 5, 8, "#3a0808");
      rect(ctx, 20, feet - 12, 4, 5, "#4a0808");
    }
    ctx.restore();
    return;
  }

  // Husk: stretched infected crew
  const step = Math.sin(m.walk || 0);
  const drag = 10 + step * (2 + wound * 2);
  const twitchGate = Math.sin(time * 23 + m.x * 0.17);
  const twitch = twitchGate > 0.15 ? (Math.sin(time * 61) > 0 ? 2 : -2) : (twitchGate < -0.7 ? 1 : 0);
  const top = feet - 48 + (wound > 0.45 ? 3 : 0);
  const jawDrop = 2 + (Math.sin(time * 9 + m.x) > 0.4 ? 1 : 0);
  rect(ctx, -18, feet - 1, 42, 2, "rgba(0,0,0,0.48)");

  // standing leg
  rect(ctx, -6, feet - 20, 4, 16, "#2a1814");
  rect(ctx, -7, feet - 6, 6, 4, "#140e0c");
  rect(ctx, -8, feet - 3, 8, 3, "#1a100e");
  rect(ctx, -5, feet - 18, 2, 6, "#4a2820");

  // long dragging mangled limb
  rect(ctx, 0, feet - 22, 3, 8, "#241410");
  strokePx(ctx, 2, feet - 16, 8 + drag * 0.2, feet - 12, "#5a1814", 3);
  strokePx(ctx, 8 + drag * 0.2, feet - 12, 14 + drag * 0.35, feet - 6, "#6a1814", 3);
  rect(ctx, 13 + drag * 0.35, feet - 7, 5, 5, "#4a100e");
  rect(ctx, 16 + drag * 0.4, feet - 3, 8, 3, "#2a0c0c");
  rect(ctx, 20 + drag * 0.35, feet - 2, 5, 2, "#8a3028");
  rect(ctx, 10 + drag * 0.2, feet - 11, 2, 2, "#c8b0a0");
  rect(ctx, 18 + drag * 0.3, feet - 1, 10, 1, "#4a1010");

  // hunched, stretched torso in shredded blood-soaked station gear
  rect(ctx, -10, top + 16, 8, 22, "#1c1210");
  rect(ctx, -9, top + 17, 5, 18, "#3a2420");
  rect(ctx, -8, top + 18, 3, 6, "#5a4034");
  rect(ctx, -4, top + 14, 12, 20, "#4a100e");
  rect(ctx, -3, top + 15, 10, 8, "#6a1814");
  rect(ctx, -2, top + 28, 8, 8, "#3a0c0c");
  rect(ctx, -11, top + 13, 9, 4, "#2a1814");
  rect(ctx, 4, top + 14, 5, 3, "#2a100e");
  // shredded cloth strips
  rect(ctx, -10, top + 24, 2, 8, "#3a2820");
  rect(ctx, 6, top + 26, 2, 7, "#4a1814");
  rect(ctx, -1, top + 34, 3, 5, "#5a1410");

  // exposed ribcage and wet flesh
  rect(ctx, -1, top + 17, 9, 1, "#f4e6d6");
  rect(ctx, -1, top + 19, 9, 1, "#e6d4c2");
  rect(ctx, -1, top + 21, 8, 1, "#f4e6d6");
  rect(ctx, -1, top + 23, 8, 1, "#dccbb8");
  rect(ctx, -1, top + 25, 7, 1, "#efe0d0");
  rect(ctx, -1, top + 27, 6, 1, "#e0d0c0");
  rect(ctx, 2, top + 17, 1, 11, "#7a1814");
  rect(ctx, 0, top + 18, 1, 9, "#fff4e8");
  rect(ctx, 4, top + 20, 3, 6, "#6a1010");
  rect(ctx, 5, top + 22, 2, 4, "#8a2018");

  // reaching arm, too long
  rect(ctx, 6, top + 15, 8, 3, "#5a3028");
  rect(ctx, 13, top + 14, 8, 2, "#c8b4a4");
  rect(ctx, 20, top + 13, 4, 3, "#f0e4d6");
  rect(ctx, 23, top + 14, 2, 4, "#fff8f0");
  rect(ctx, 24, top + 17, 1, 3, "#efe0d0");
  rect(ctx, -13, top + 17, 3, 14, "#3a201c");
  rect(ctx, -14, top + 30, 4, 3, "#6a4034");

  // broken-angle head, hanging jaw, sunken pinprick eyes
  const hx = -2 + twitch;
  const hy = top + 1 + (twitch > 0 ? 2 : twitch < 0 ? -1 : 0);
  rect(ctx, -1, top + 12, 3, 8, "#6a584c");
  rect(ctx, hx + 1, hy + 6, 3, 7, "#8a7868");
  rect(ctx, hx + 2, hy + 8, 1, 4, "#c8b0a0");
  rect(ctx, hx - 1, hy + 1, 6, 6, "#c8b4a4");
  rect(ctx, hx, hy - 2, 5, 4, "#f0e4d6");
  rect(ctx, hx + 3, hy, 4, 4, "#d2c2b2");
  rect(ctx, hx - 4, hy + 1, 3, 5, "#b8a090");
  rect(ctx, hx - 5, hy + 3, 2, 3, "#8a7060");
  rect(ctx, hx + 3, hy + 2, 1, 1, litEyes ? "#ffffff" : "#120606");
  rect(ctx, hx + 1, hy + 3, 1, 1, litEyes ? "#ffffff" : "#0c0404");
  if (litEyes) {
    rect(ctx, hx + 3, hy + 1, 1, 1, "#f4ffe8");
    rect(ctx, hx + 1, hy + 2, 1, 1, "#f4ffe8");
  }
  rect(ctx, hx, hy + 5, 7, 2, "#080202");
  rect(ctx, hx + 1, hy + 7, 6, jawDrop, "#2a0808");
  rect(ctx, hx + 1, hy + 7 + jawDrop, 6, 3, "#5a1210");
  rect(ctx, hx + 2, hy + 10 + jawDrop, 5, 3, "#7a2018");
  rect(ctx, hx + 3, hy + 8 + jawDrop, 1, 3, "#f4e6d8");
  rect(ctx, hx + 1, hy + 8 + jawDrop, 1, 2, "#efe0d0");
  rect(ctx, hx + 5, hy + 9 + jawDrop, 1, 2, "#efe0d0");
  rect(ctx, hx - 2, hy - 1, 2, 1, "#6a1814");
  rect(ctx, hx + 4, hy - 2, 2, 2, "#4a100e");
  if (wound > 0.25) {
    rect(ctx, -7, top + 28, 4, 7, "#4a0808");
    rect(ctx, 3, top + 32, 3, 5, "#3a0808");
  }
  ctx.restore();
}

export function drawCorpse(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  rect(ctx, x - 12, y - 5, 20, 4, "#2a1814");
  rect(ctx, x - 10, y - 8, 9, 4, "#4a2820");
  rect(ctx, x - 2, y - 7, 8, 1, "#e6d4c2");
  rect(ctx, x - 2, y - 5, 7, 1, "#f4e6d6");
  rect(ctx, x + 8, y - 8, 6, 5, "#c8b0a0");
  rect(ctx, x + 12, y - 6, 3, 2, "#5a1210");
  rect(ctx, x - 14, y - 2, 26, 2, "#4a1010");
  rect(ctx, x - 18, y - 1, 8, 1, "#5a1010");
  rect(ctx, x + 10, y - 12, 2, 10, "#5a1814");
  rect(ctx, x + 9, y - 13, 3, 2, "#8a3028");
}

export function drawProp(ctx, prop, time) {
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);
  if (prop.kind === "crate") {
    rect(ctx, x - 7, y - 12, 14, 12, "#3a2a1c");
    rect(ctx, x - 6, y - 11, 12, 10, "#6a5038");
    rect(ctx, x - 6, y - 7, 12, 2, "#c4a04a");
    rect(ctx, x - 1, y - 11, 2, 10, "#3a2a1c");
    return;
  }
  if (prop.kind === "locker") {
    rect(ctx, x - 6, y - 22, 12, 22, "#1a1e22");
    rect(ctx, x - 5, y - 21, 10, 20, "#4a545c");
    rect(ctx, x - 4, y - 19, 8, 7, "#2a3338");
    rect(ctx, x - 4, y - 10, 8, 7, "#2a3338");
    rect(ctx, x + 2, y - 16, 1, 2, "#c4a04a");
    rect(ctx, x + 2, y - 7, 1, 2, "#c4a04a");
    return;
  }
  if (prop.kind === "console") {
    const on = Math.sin(time * 8 + prop.x) > 0.15;
    rect(ctx, x - 7, y - 16, 14, 16, "#1a1e22");
    rect(ctx, x - 6, y - 15, 12, 10, "#243038");
    rect(ctx, x - 4, y - 13, 3, 2, on ? "#6aaa62" : "#244028");
    rect(ctx, x + 1, y - 13, 3, 2, Math.sin(time * 11 + prop.x) > 0.4 ? "#c4533a" : "#4a201c");
    rect(ctx, x - 5, y - 5, 10, 2, "#3a444c");
    return;
  }
  if (prop.kind === "gurney") {
    rect(ctx, x - 12, y - 10, 24, 3, "#8a9098");
    rect(ctx, x - 11, y - 13, 22, 4, "#d8d2c6");
    rect(ctx, x - 10, y - 12, 6, 2, "#8a3030");
    rect(ctx, x - 10, y - 7, 2, 7, "#2a3036");
    rect(ctx, x + 8, y - 7, 2, 7, "#2a3036");
    rect(ctx, x - 11, y - 1, 3, 1, "#1a1e22");
    rect(ctx, x + 8, y - 1, 3, 1, "#1a1e22");
    return;
  }
  if (prop.kind === "cryo") {
    const flicker = Math.sin(time * 3 + prop.x) > -0.2;
    rect(ctx, x - 7, y - 26, 14, 26, "#1a2830");
    rect(ctx, x - 6, y - 25, 12, 22, flicker ? "#6a8890" : "#3a5058");
    rect(ctx, x - 4, y - 22, 8, 14, "#1a2830");
    rect(ctx, x - 3, y - 18, 6, 8, "#8a7060");
    rect(ctx, x - 2, y - 16, 2, 2, "#c8b0a0");
    rect(ctx, x - 5, y - 4, 10, 2, "#c4a04a");
    rect(ctx, x + 3, y - 24, 2, 8, "#d8eef2");
  }
}

export function drawPickup(ctx, p, time) {
  const x = Math.round(p.x);
  const y = Math.round(p.y + Math.sin(time * 3 + p.x) * 0.6);
  if (p.kind === "ammo") {
    rect(ctx, x - 3, y - 2, 6, 4, "#6a5840");
    rect(ctx, x - 2, y - 1, 4, 2, "#d8c48a");
  } else if (p.kind === "scrap") {
    rect(ctx, x - 3, y - 2, 6, 4, "#6a5840");
    rect(ctx, x - 1, y - 1, 2, 2, "#c5ced4");
  } else if (p.kind === "key") {
    rect(ctx, x - 3, y - 2, 6, 3, "#d8b45a");
    rect(ctx, x + 2, y - 1, 2, 3, "#d8b45a");
  } else if (p.kind === "cell") {
    rect(ctx, x - 2, y - 4, 4, 7, "#3a6a58");
    rect(ctx, x - 1, y - 3, 2, 5, "#8ad0a0");
  } else if (p.kind === "med") {
    rect(ctx, x - 3, y - 3, 6, 6, "#d8d2c6");
    rect(ctx, x - 1, y - 2, 2, 4, "#a33a32");
    rect(ctx, x - 2, y - 1, 4, 2, "#a33a32");
  }
}

export function drawCasing(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.kind === "shell") {
    rect(ctx, x, y, 3, 2, "#8a2420");
    rect(ctx, x + 2, y, 1, 2, "#e0c070");
  } else {
    rect(ctx, x, y, 3, 2, "#c4a05a");
    rect(ctx, x, y, 1, 1, "#f4e8b0");
  }
}

export function drawDoor(ctx, seal, map, time) {
  const x = seal.tx * TILE;
  let top = Infinity;
  let bot = -Infinity;
  for (const t of seal.tiles) {
    top = Math.min(top, t.ty * TILE);
    bot = Math.max(bot, t.ty * TILE + TILE);
  }
  if (!Number.isFinite(top)) return;
  const h = bot - top;
  if (seal.open) {
    rect(ctx, x + 1, top, 3, h, "#2a3036");
    rect(ctx, x + 12, top, 3, h, "#2a3036");
    return;
  }
  rect(ctx, x, top, TILE, h, seal.locked ? "#4a302c" : "#2a333c");
  rect(ctx, x + 2, top + 2, 12, h - 4, seal.locked ? "#6a4038" : "#4a5864");
  rect(ctx, x + 3, top + 4, 10, 2, "#1a1e22");
  const led = seal.locked ? "#c4533a" : "#6aaa62";
  const blink = Math.sin(time * 6 + seal.tx) > 0 ? led : "#243028";
  rect(ctx, x + 7, top + Math.floor(h / 2), 2, 2, blink);
  rect(ctx, x + 1, bot - 3, 14, 2, "#c4a04a");
}

export function drawLadder(ctx, x, y) {
  rect(ctx, x + 3, y, 2, TILE, "#8a9098");
  rect(ctx, x + 11, y, 2, TILE, "#8a9098");
  rect(ctx, x + 3, y + 4, 10, 2, "#c5ced4");
  rect(ctx, x + 3, y + 11, 10, 2, "#6a727a");
}

export function drawColumn(ctx, map, tx, ty, camX, camY, time) {
  const tile = tileAt(map, tx, ty);
  const x = Math.round(tx * TILE - camX);
  const y = Math.round(ty * TILE - camY);
  if (tile === T.WALL) {
    rect(ctx, x, y, TILE, TILE, "#1a1e22");
    rect(ctx, x + 1, y + 1, 14, 14, "#3a444e");
    rect(ctx, x + 2, y + 2, 2, 2, "#6a7480");
    rect(ctx, x + 12, y + 12, 2, 2, "#2a3036");
    return;
  }
  if (tile === T.PIPE) {
    rect(ctx, x, y, TILE, TILE, "#12161a");
    rect(ctx, x, y + 3, TILE, 4, "#3a2a22");
    rect(ctx, x, y + 4, TILE, 1, "#6a4030");
    rect(ctx, x, y + 10, TILE, 3, "#243038");
    rect(ctx, x + ((tx * 5) % 12), y + 10, 2, 3, "#6a8890");
    return;
  }
  if (tile === T.FLOOR) {
    rect(ctx, x, y, TILE, TILE, "#242a30");
    rect(ctx, x, y, TILE, 2, "#7a848c");
    rect(ctx, x, y + 2, TILE, 2, "#3e4850");
    rect(ctx, x, y + 4, TILE, 1, "#c4a04a");
    for (let i = 1; i < 15; i += 4) rect(ctx, x + i, y + 7, 2, 6, "#12161a");
    rect(ctx, x, y + 14, TILE, 2, "#101418");
    return;
  }
  if (tile === T.WINDOW) {
    rect(ctx, x, y, TILE, TILE, "#0a1018");
    rect(ctx, x + 1, y + 1, 14, 14, "#070b12");
    const star = (tx * 17 + ty * 9) % 11;
    rect(ctx, x + 3 + (star % 8), y + 3 + (star % 6), 1, 1, "#d8d2c6");
    rect(ctx, x + 9, y + 8, 1, 1, "#8a9098");
    rect(ctx, x, y, TILE, 1, "#6a7480");
    rect(ctx, x, y + 15, TILE, 1, "#2a3036");
    return;
  }
  if (tile === T.VENT) {
    rect(ctx, x, y, TILE, TILE, "#1c2228");
    for (let i = 2; i < 14; i += 3) rect(ctx, x + 2, y + i, 12, 1, "#0e1216");
    return;
  }
  if (tile === T.LADDER) {
    // back wall behind ladder
    rect(ctx, x, y, TILE, TILE, "#171c22");
    drawLadder(ctx, x, y);
    return;
  }
  if (tile === T.AIR || tile === T.EXIT || tile === T.DOOR || tile === T.LOCKED) {
    const shade = 18 + ((tx * 13 + ty * 7) % 5);
    rect(ctx, x, y, TILE, TILE, `rgb(${shade + 8},${shade + 12},${shade + 16})`);
    rect(ctx, x, y, 1, TILE, "#12161a");
    rect(ctx, x + 2, y + 7, 12, 1, "#2a333c");
    rect(ctx, x + 3, y + 3, 1, 1, "#6a7480");
    rect(ctx, x + 12, y + 12, 1, 1, "#4a545c");
    if ((tx + ty) % 3 === 0) rect(ctx, x + 2, y + 3, 1, 1, "#3a444c");
    if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL) {
      rect(ctx, x, y, TILE, 3, "#2a221c");
      rect(ctx, x + 1, y + 1, TILE - 2, 1, "#5a4030");
    }
    // overhead cable
    if (ty > 0 && tileAt(map, tx, ty - 1) === T.WALL && tx % 5 === 0) {
      rect(ctx, x + 7, y, 1, 8, "#3a3028");
    }
  }
}

export function drawGunIcon(canvas, gunId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const rows = GUNS_PIX[gunId] || GUNS_PIX.pistol;
  const cols = rows[0].length;
  const scale = Math.max(1, Math.min(3, Math.floor((canvas.width - 6) / cols), Math.floor((canvas.height - 4) / rows.length)));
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
  g.fillStyle = "#1a1e24";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(canvas.width / 2 - 6, canvas.height - 5);
  g.scale(1.5, 1.5);
  drawPlayer(g, {
    x: 0, y: 0, face: 1, aim: -0.08, walk: 0.9, moving: false,
    hp: 100, maxHp: 100, recoil: 0, gun: "carbine", lamp: true,
  }, { suit: suitId, visor: visorId }, 0);
  g.restore();
}
