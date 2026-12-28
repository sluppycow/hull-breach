// High-detail pixel sprites for the 422×195 side-view canvas.
// All drawing is integer-plotted so nearest-neighbor upscale stays crisp.

export const PAL = {
  voidBlack: "#080A0D",
  hullShadow: "#101419",
  hullBase: "#1C2228",
  steelMid: "#3B444E",
  steelEdge: "#5A6673",
  rustDark: "#472419",
  rustMid: "#6E3B28",
  amber: "#D9822B",
  amberGlow: "#E8A64A",
  crimson: "#C9322E",
  flesh: "#B5ADA0",
  bone: "#CFC6B4",
  tendon: "#6B635C",
  blood: "#7A2323",
  bloodDeep: "#451313",
  eye: "#E0F0FC",
};

export const SUIT_PAL = {
  grey: { d: "#23282E", m: "#3B434C", l: "#5C6772", h: "#8A96A2", s: "#161A1E", p: "#2A3036", t: "#D9822B", b: "#12151A", k: "#080A0D", led: "#D9822B", stripe: null },
  orange: { d: "#8A4A22", m: "#C46A32", l: "#E09258", h: "#F0C090", s: "#5A2C14", p: "#565A48", t: "#B85A28", b: "#2A1A12", k: "#140C08", led: "#D9822B", stripe: "#B85A28" },
  hazmat: { d: "#8A7A22", m: "#C4B03A", l: "#E0D060", h: "#F4EEB0", s: "#5A5014", p: "#4A4418", t: "#3A3A28", b: "#2A2610", k: "#141208", led: "#D9822B", stripe: "#3A3A28" },
  black: { d: "#14171B", m: "#262C33", l: "#3A434C", h: "#5C6770", s: "#0C0E11", p: "#1A1E24", t: "#4FD4E4", b: "#08090C", k: "#050608", led: "#C9322E", stripe: null },
  bio: { d: "#8A9088", m: "#C8CEC4", l: "#E6EBE4", h: "#F7FAF6", s: "#5A6058", p: "#6A7268", t: "#3A6A62", b: "#3A4038", k: "#1A1E1A", led: "#D9822B", stripe: "#3A6A62" },
};

export const VISOR_PAL = {
  amber: "#D9822B",
  red: "#C9322E",
  nvg: "#6DCC62",
  gold: "#E0C060",
};

export const LAMP_PAL = {
  white: [255, 240, 206],
  amber: [232, 176, 80],
  red: [220, 80, 64],
  green: [120, 210, 110],
};

function rect(ctx, x, y, w, h, c) {
  if (!c || w <= 0 || h <= 0) return;
  ctx.fillStyle = c;
  ctx.fillRect(x | 0, y | 0, w, h);
}

function px(ctx, x, y, c) {
  rect(ctx, x, y, 1, 1, c);
}

function strokePx(ctx, x0, y0, x1, y1, color, thick = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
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
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]];
      if (c) px(ctx, ox + x, oy + y, c);
    }
  }
}

function blitRot(ctx, rows, pal, x, y, angle, pivotX, pivotY) {
  const h = rows.length;
  const w = rows[0].length;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([cx, cy]) => {
    const lx = cx - pivotX;
    const ly = cy - pivotY;
    return [x + lx * cos - ly * sin, y + lx * sin + ly * cos];
  });
  const minX = Math.floor(Math.min(...corners.map((c) => c[0]))) - 1;
  const maxX = Math.ceil(Math.max(...corners.map((c) => c[0]))) + 1;
  const minY = Math.floor(Math.min(...corners.map((c) => c[1]))) - 1;
  const maxY = Math.ceil(Math.max(...corners.map((c) => c[1]))) + 1;
  for (let dy = minY; dy <= maxY; dy++) {
    for (let dx = minX; dx <= maxX; dx++) {
      const rx = dx + 0.5 - x;
      const ry = dy + 0.5 - y;
      const lx = rx * cos + ry * sin + pivotX;
      const ly = -rx * sin + ry * cos + pivotY;
      const sx = Math.floor(lx);
      const sy = Math.floor(ly);
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const c = pal[rows[sy][sx]];
      if (c) px(ctx, dx, dy, c);
    }
  }
}

const GUN_PAL = {
  k: "#080A0D",
  d: "#1A2026",
  s: "#3B444E",
  m: "#5A6673",
  l: "#8A96A2",
  h: "#C5CED4",
  w: "#6E3B28",
  b: "#2A221C",
  a: "#D9822B",
  c: "#6CB2CC",
  r: "#7A2323",
  g: "#E8A64A",
};

const GUNS_PIX = {
  pistol: [
    "..........................",
    ".......kkkkkkkkkkk........",
    "......kmlllllllllmk.......",
    "......ksddddddddlsk.......",
    ".....kkssmmmmmmssskk......",
    "......kksssssssssk........",
    ".......kbwwwwwwbk.........",
    ".......kbbaaaabbk.........",
    "........kkkkkkkk..........",
    ".........kkbbkk...........",
    "..........kkkk............",
  ],
  shotgun: [
    "....................................",
    ".....kkkkkkkkkkkkkkkkkkkkkk.........",
    "....kmlllllllllllllllllllmk.........",
    "...kksdddddddddddddddddddskk........",
    "....kwwwwwwwwwwwwwwwwwwwwwwk........",
    "....krwwwwwwwwwwwwwwwwwwwrk.........",
    ".....kkbbbbbbbbbbbbbbbbbbkk.........",
    ".......kk............kkkk...........",
    "........kkkkkkkkkkkkkk..............",
    "..........kkkkkk....................",
    "...........kkkk.....................",
  ],
  smg: [
    "................................",
    "........kkkkkkkkkkkkkk..........",
    ".......kmllllllllllllmk.........",
    "......kksdddddddddddlskk........",
    ".......kkssmmmmmmmmsskk.........",
    "........kbbbbbbbbbbbbk..........",
    "........kb..........bk..........",
    "........kbbbbbbbbbbbbk..........",
    "........kbddddddddddbk..........",
    ".........kkkkkkkkkkkk...........",
    "...........kkkkkk...............",
  ],
  carbine: [
    "..........................................",
    "..kk......................................",
    ".kllkkkkkkkkkkkkkkkkkkkkkkkk..............",
    "..kmllllllllllllllllllllllmk..............",
    "...ksdddddddddddddddddddddskk.............",
    "....kkssmmmmmmsskkkkkkkkkkkk..............",
    "......kbbbbbbbbk..........................",
    ".......kkddddkk...........................",
    "........kbbbbk............................",
    ".........kkkk.............................",
    "..........kk..............................",
  ],
  rail: [
    "..............................................",
    "......kkkkkkkkkkkkkkkkkkkkkkkkkk..............",
    ".....kmlllccllccllccllccllllllmk..............",
    "....kksdddccddddccddddccddddddskk.............",
    ".....kmllllllllllllllllllllllllmk.............",
    "......kkssmmmmmmsskkkkkkkkkkkkkk..............",
    ".......kbbbbbbbbbbk...........................",
    "........kkddddddkk............................",
    ".........kbbbbbbk.............................",
    "..........kkkkkk..............................",
    "...........kkkk...............................",
  ],
};

export function gunLength(id) {
  return (GUNS_PIX[id] || GUNS_PIX.pistol)[0].length;
}

export function drawGun(ctx, gunId, x, y, angle, recoil = 0) {
  const rows = GUNS_PIX[gunId] || GUNS_PIX.pistol;
  const ox = x - Math.cos(angle) * recoil;
  const oy = y - Math.sin(angle) * recoil;
  blitRot(ctx, rows, GUN_PAL, ox, oy, angle, 4, Math.floor(rows.length / 2));
}

export function drawGunIcon(canvas, gunId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const rows = GUNS_PIX[gunId] || GUNS_PIX.pistol;
  const cols = rows[0].length;
  const scale = Math.max(1, Math.min(3, Math.floor((canvas.width - 4) / cols), Math.floor((canvas.height - 4) / rows.length)));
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

function suitOf(id) {
  return SUIT_PAL[id] || SUIT_PAL.grey;
}

const SPECIALIST_BODY = [
  "..........................................",
  "...........kkkkkkkkkkkk...................",
  ".........kkddddddddddddkk.................",
  "........kddmmmmmmmmmmmmddk................",
  ".......kdmmllllllllllmmmmdk...............",
  ".......kdmhhhhhhhhhhhmmmmmdk..............",
  "......kkdssssssssssssssssddk..............",
  "......kdkkvvvvvvvvvvvvvvkkdkG.............",
  "......kddkkvvvvvvvvvvvvkkddk..............",
  "......kdddkkkkkkkkkkkkkkdddk..............",
  ".......kddddddddddddddddddk...............",
  "........kkddddddddddddddkk................",
  "..........kkkkkkkkkkkkkk..................",
  "............kksssssskk....................",
  ".........kkkddddddddddkkk.................",
  ".......kkddmmmmmmmmmmmmddkk...............",
  "......kddmllllllllllllmmmddk..............",
  ".....kkdmlhhhhhhhhhhhlmmmddkk.............",
  "....kpdkmmmmmmmmmmmmmmmmmddkpk............",
  "....kppkdmmmmmmmmmmmmmmmmdkppk............",
  "....kppkdtttttttttttttttdkppk.............",
  "....kp.kdnnnn.nnnn.nnnn.dk.pk.............",
  "....kppkdnnsn.nnsn.nnsn.dkppk.............",
  ".....kkddddddddddddddddddkk...............",
  ".......kddddddddddddddddk.................",
  "........kkddddddddddddkk..................",
  ".........kddddddddddddk...................",
];

function drawBoot(ctx, x, y, pal, lift) {
  const yy = y - lift;
  rect(ctx, x - 2, yy - 6, 12, 6, pal.k);
  rect(ctx, x - 1, yy - 6, 10, 4, pal.b);
  rect(ctx, x, yy - 6, 6, 1, pal.m);
  rect(ctx, x + 1, yy - 5, 4, 1, pal.l);
  rect(ctx, x + 7, yy - 5, 2, 2, pal.s);
  rect(ctx, x - 1, yy - 3, 10, 1, pal.d);
  rect(ctx, x - 2, yy - 1, 13, 1, "#050608");
  px(ctx, x + 8, yy - 4, pal.l);
}

function drawLeg(ctx, x, hip, feet, pal, lift, near) {
  const knee = hip + 13 - lift;
  const col = near ? pal.m : pal.d;
  const hi = near ? pal.l : pal.m;
  rect(ctx, x - 1, hip - lift, 8, 13, pal.k);
  rect(ctx, x, hip - lift, 6, 12, col);
  rect(ctx, x + 1, hip + 1 - lift, 2, 9, hi);
  rect(ctx, x + 3, hip + 2 - lift, 2, 7, pal.d);
  if (near) {
    rect(ctx, x + 5, hip + 4 - lift, 4, 6, pal.k);
    rect(ctx, x + 6, hip + 5 - lift, 2, 4, pal.s);
    px(ctx, x + 6, hip + 6 - lift, pal.t);
    px(ctx, x + 7, hip + 7 - lift, pal.m);
  }
  rect(ctx, x - 2, knee, 10, 6, pal.k);
  rect(ctx, x - 1, knee + 1, 8, 4, pal.s);
  rect(ctx, x, knee + 1, 6, 1, pal.l);
  rect(ctx, x, knee + 3, 6, 1, pal.d);
  px(ctx, x + 2, knee + 2, pal.h);
  const shinTop = knee + 6;
  const shinH = Math.max(4, feet - 7 - shinTop);
  rect(ctx, x, shinTop, 7, shinH, pal.k);
  rect(ctx, x + 1, shinTop, 5, shinH, col);
  rect(ctx, x + 1, shinTop, 1, shinH, hi);
  rect(ctx, x + 4, shinTop + 1, 1, Math.max(1, shinH - 2), pal.d);
  drawBoot(ctx, x - 1, feet, pal, lift);
}

export function drawPlayer(ctx, p, cosmetics, time) {
  const pal = suitOf(cosmetics.suit);
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const face = p.face || 1;
  const phase = p.walk || 0;
  const moving = !!p.moving;
  const crouch = !!p.crouch;
  const limp = p.hp < p.maxHp * 0.38;
  const bob = moving ? Math.round(Math.abs(Math.sin(phase))) : (Math.sin(time * 2.2) > 0.55 ? 1 : 0);
  const x = Math.round(p.x);
  const feet = Math.round(p.y);
  const hip = feet - (crouch ? 18 : 26) - bob;
  const chest = hip - (crouch ? 14 : 20);
  const aim = p.aim || 0;
  const stride = moving ? Math.round(Math.sin(phase) * (limp ? 2 : 4)) : 0;
  const nearLift = moving ? Math.round(Math.max(0, Math.sin(phase)) * 2) : 0;
  const farLift = moving ? Math.round(Math.max(0, -Math.sin(phase)) * 2) : 0;
  const bodyPal = {
    ".": null,
    k: pal.k,
    d: pal.d,
    m: pal.m,
    l: pal.l,
    h: pal.h,
    s: pal.s,
    p: pal.p,
    t: pal.stripe || pal.t,
    n: pal.s,
    v: visor,
    G: p.lamp ? "#F4E6B4" : pal.m,
  };

  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(face, 1);
  rect(ctx, -18, feet - 1, 34, 2, "rgba(0,0,0,0.5)");

  // life-support pack behind the carrier
  rect(ctx, -18, chest + 6, 9, 20, pal.k);
  rect(ctx, -17, chest + 7, 7, 18, pal.p);
  rect(ctx, -16, chest + 8, 5, 1, pal.l);
  rect(ctx, -16, chest + 11, 5, 8, pal.s);
  rect(ctx, -15, chest + 12, 3, 5, pal.d);
  px(ctx, -16, chest + 9, pal.led);
  px(ctx, -15, chest + 9, (time % 2.4) < 0.16 ? "#FFF1C8" : pal.led);
  rect(ctx, -17, chest + 22, 7, 2, pal.s);
  rect(ctx, -14, chest + 3, 2, 4, pal.m);
  px(ctx, -13, chest + 2, pal.h);
  rect(ctx, -16, chest + 16, 2, 5, "#2A221C");

  drawLeg(ctx, -9 - stride, hip, feet, pal, farLift, false);
  drawLeg(ctx, 1 + stride, hip, feet, pal, nearLift, true);

  rect(ctx, -9, hip - 3, 18, 6, pal.k);
  rect(ctx, -8, hip - 2, 16, 4, pal.d);
  rect(ctx, -7, hip - 2, 10, 1, pal.m);
  px(ctx, 5, hip - 1, pal.t);
  rect(ctx, -2, hip - 1, 4, 2, pal.s);

  const bodyY = chest - 14 + (crouch ? 4 : 0) + (limp ? 1 : 0);
  plot(ctx, SPECIALIST_BODY, bodyPal, -16, bodyY);
  // visor glow core
  rect(ctx, -2, bodyY + 7, 8, 1, visor);
  px(ctx, 2, bodyY + 7, "#FFF4D2");
  px(ctx, 6, bodyY + 7, visor);
  // comms brick
  rect(ctx, -14, bodyY + 7, 4, 6, pal.k);
  rect(ctx, -13, bodyY + 8, 2, 4, pal.s);
  px(ctx, -13, bodyY + 9, pal.l);
  px(ctx, -12, bodyY + 11, pal.m);
  if (p.hp < p.maxHp * 0.5) rect(ctx, -1, bodyY + 10, 6, 1, PAL.blood);
  // rim light on the forward edge
  rect(ctx, 8, bodyY + 4, 1, 8, pal.h);
  rect(ctx, 7, chest + 8, 1, 10, pal.l);

  ctx.restore();

  const shoulderX = x + face * 4;
  const shoulderY = chest + 10;
  const reach = p.gun === "rail" ? 18 : p.gun === "carbine" || p.gun === "shotgun" ? 16 : 12;
  const handX = shoulderX + Math.cos(aim) * reach;
  const handY = shoulderY + Math.sin(aim) * reach;
  const supportX = handX - Math.cos(aim) * 7;
  const supportY = handY - Math.sin(aim) * 7 + 1;
  strokePx(ctx, shoulderX - face * 5, shoulderY + 4, supportX, supportY, pal.k, 5);
  strokePx(ctx, shoulderX - face * 5, shoulderY + 4, supportX, supportY, pal.d, 3);
  strokePx(ctx, shoulderX - face * 5, shoulderY + 3, supportX, supportY - 1, pal.m, 1);
  strokePx(ctx, shoulderX + face, shoulderY, handX, handY, pal.k, 5);
  strokePx(ctx, shoulderX + face, shoulderY, handX, handY, pal.m, 3);
  strokePx(ctx, shoulderX + face, shoulderY - 1, handX, handY - 1, pal.l, 1);
  rect(ctx, supportX - 2, supportY - 2, 5, 4, pal.k);
  rect(ctx, supportX - 1, supportY - 1, 3, 2, pal.d);
  rect(ctx, handX - 2, handY - 2, 5, 4, pal.k);
  rect(ctx, handX - 1, handY - 1, 3, 2, pal.m);
  drawGun(ctx, p.gun || "pistol", handX, handY, aim, p.recoil || 0);
  if (p.lamp) {
    const lx = handX + Math.cos(aim) * 10;
    const ly = handY + Math.sin(aim) * 10 + 2;
    px(ctx, lx, ly, "#FFF6D8");
    px(ctx, lx + Math.cos(aim), ly + Math.sin(aim), "#FFFFFF");
  }
}

function drawHusk(ctx, m, time) {
  const face = m.face || 1;
  const x = Math.round(m.x);
  const feet = Math.round(m.y);
  const wound = m.maxHp ? 1 - Math.max(0, m.hp) / m.maxHp : 0;
  const step = Math.sin(m.walk || 0);
  const twitchGate = Math.sin(time * 17 + m.x * 0.13);
  const twitch = twitchGate > 0.55 ? (Math.sin(time * 48) > 0 ? 2 : -2) : 0;
  const jaw = 3 + (Math.sin(time * 7 + m.x) > 0.15 ? 2 : 0);
  const drag = 10 + Math.round(step * 3);
  const top = feet - 68;

  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(face, 1);
  rect(ctx, -18, feet - 1, 46, 2, "rgba(0,0,0,0.5)");

  // planted leg, thin and wrong
  rect(ctx, -8, feet - 28, 7, 24, "#140E0C");
  rect(ctx, -7, feet - 27, 5, 22, "#3A2420");
  rect(ctx, -6, feet - 26, 2, 10, "#6B635C");
  rect(ctx, -5, feet - 18, 1, 8, "#B5ADA0");
  rect(ctx, -9, feet - 7, 9, 6, "#1A100E");
  rect(ctx, -8, feet - 5, 7, 2, "#2A1814");
  rect(ctx, -10, feet - 2, 11, 2, "#0C0806");
  px(ctx, -4, feet - 16, PAL.bone);

  // dragging ruined leg
  strokePx(ctx, 1, feet - 26, 8, feet - 18, "#2A1410", 4);
  strokePx(ctx, 8, feet - 18, 16, feet - 10, "#5A1814", 3);
  strokePx(ctx, 16, feet - 10, 22 + drag * 0.35, feet - 3, "#7A2323", 3);
  rect(ctx, 20 + drag * 0.35, feet - 5, 9, 4, "#451313");
  px(ctx, 14, feet - 12, PAL.bone);
  px(ctx, 18, feet - 8, "#8A8074");
  rect(ctx, 24 + drag * 0.3, feet - 2, 8, 1, PAL.blood);
  px(ctx, 28 + drag * 0.3, feet - 3, PAL.bone);

  // shredded suit
  rect(ctx, -13, top + 24, 9, 30, "#161210");
  rect(ctx, -12, top + 25, 7, 26, "#3A2824");
  rect(ctx, -11, top + 26, 3, 9, "#5A4034");
  rect(ctx, -13, top + 40, 2, 12, "#2A1814");
  rect(ctx, 7, top + 30, 3, 14, "#3A1814");
  rect(ctx, -5, top + 50, 3, 8, "#4A1814");
  rect(ctx, 3, top + 52, 2, 7, "#2A100E");
  rect(ctx, -12, top + 48, 2, 6, "#6B635C");

  // open chest
  rect(ctx, -5, top + 22, 16, 28, "#1A0C0C");
  rect(ctx, -4, top + 23, 14, 24, "#451313");
  rect(ctx, -3, top + 24, 12, 7, "#7A2323");
  for (let i = 0; i < 8; i++) {
    const ry = top + 25 + i * 3;
    const rw = 12 - (i > 5 ? 2 : 0);
    rect(ctx, -3, ry, rw, 1, i % 2 ? "#E6DCC8" : "#CFC6B4");
    px(ctx, -3 + rw, ry, "#8A8074");
    px(ctx, -2, ry + 1, "#6B635C");
  }
  rect(ctx, 2, top + 25, 1, 22, "#8A8074");
  rect(ctx, 4, top + 30, 5, 9, "#7A2323");
  rect(ctx, 5, top + 32, 3, 6, "#2A0808");
  rect(ctx, -1, top + 46, 1, 9, "#6B635C");
  rect(ctx, 2, top + 47, 1, 11, "#7A2323");
  rect(ctx, 5, top + 46, 1, 8, "#6B635C");
  px(ctx, 2, top + 58, PAL.blood);

  // elongated claw arm
  strokePx(ctx, 8, top + 26, 18, top + 23, "#3A2420", 3);
  strokePx(ctx, 18, top + 23, 28, top + 28, "#8A8074", 2);
  rect(ctx, 27, top + 26, 6, 3, PAL.flesh);
  px(ctx, 33, top + 26, PAL.bone);
  px(ctx, 34, top + 28, PAL.bone);
  px(ctx, 32, top + 30, "#CFC6B4");
  px(ctx, 31, top + 31, PAL.bone);
  strokePx(ctx, -11, top + 28, -18, top + 44, "#2A1814", 3);
  rect(ctx, -20, top + 43, 5, 3, "#3A2420");
  px(ctx, -21, top + 45, PAL.bone);

  // snapped neck and skull
  const hx = 3 + twitch;
  const hy = top + 2 + (twitch > 0 ? 3 : twitch < 0 ? -1 : 0);
  rect(ctx, -2, top + 16, 4, 9, "#5A5048");
  rect(ctx, hx + 1, hy + 13, 3, 7, "#8A8074");
  px(ctx, hx + 2, hy + 15, PAL.bone);
  px(ctx, hx, hy + 17, "#6B635C");
  // skull silhouette
  rect(ctx, hx - 5, hy + 3, 13, 11, "#2A2420");
  rect(ctx, hx - 4, hy + 2, 11, 10, "#C8BCAA");
  rect(ctx, hx - 3, hy + 1, 9, 3, "#E6DCC8");
  rect(ctx, hx - 2, hy, 6, 2, "#F4EEE4");
  rect(ctx, hx - 6, hy + 5, 3, 6, "#A89888");
  rect(ctx, hx + 6, hy + 4, 3, 6, "#B5ADA0");
  px(ctx, hx + 1, hy + 2, "#8A8074");
  px(ctx, hx + 2, hy + 3, "#6B635C");
  px(ctx, hx + 1, hy + 4, "#451313");
  // sockets
  rect(ctx, hx - 2, hy + 5, 3, 3, "#140E0C");
  rect(ctx, hx + 3, hy + 5, 3, 3, "#140E0C");
  px(ctx, hx - 1, hy + 6, "#080604");
  px(ctx, hx + 4, hy + 6, "#080604");
  // nasal cavity
  px(ctx, hx + 1, hy + 8, "#2A1814");
  px(ctx, hx + 2, hy + 9, "#1A100E");
  // unhinged jaw
  rect(ctx, hx - 3, hy + 11, 10, 2, "#1A0C0C");
  rect(ctx, hx - 2, hy + 13, 9, jaw, "#451313");
  rect(ctx, hx - 1, hy + 13 + jaw, 8, 3, "#7A2323");
  rect(ctx, hx, hy + 15 + jaw, 6, 2, "#5A1814");
  px(ctx, hx, hy + 13, "#E6DCC8");
  px(ctx, hx + 3, hy + 13, "#E6DCC8");
  px(ctx, hx + 6, hy + 13, "#CFC6B4");
  px(ctx, hx + 1, hy + 14 + jaw, PAL.bone);
  px(ctx, hx + 4, hy + 14 + jaw, PAL.bone);
  if (wound > 0.3) {
    rect(ctx, -9, top + 42, 3, 7, PAL.blood);
    rect(ctx, 6, top + 38, 2, 6, PAL.bloodDeep);
  }
  ctx.restore();
}

function drawSkitterer(ctx, m, time) {
  const face = m.face || 1;
  const frozen = !!m.frozen;
  const sk = frozen ? 0 : (m.walk || 0);
  const ceil = !!m.ceil;
  const x = Math.round(m.x);
  const y = Math.round(m.y);

  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(face, 1);
  if (ceil) ctx.scale(1, -1);
  const feet = ceil ? -y : y;
  const bodyY = feet - 24;
  rect(ctx, -32, feet - 1, 64, 2, "rgba(0,0,0,0.45)");

  for (let i = 0; i < 6; i++) {
    const base = -16 + i * 6;
    const kick = frozen ? 0 : Math.round(Math.sin(sk * 6 + i * 1.15) * 4);
    const side = i < 3 ? -1 : 1;
    const reach = 16 + (i % 3) * 3;
    const kx = base + side * reach;
    const ky = bodyY + 2 + kick - (i % 2);
    const fx = kx + side * (10 + (i % 2) * 2);
    strokePx(ctx, base, bodyY + 6, kx, ky, "#1A1410", 4);
    strokePx(ctx, base, bodyY + 6, kx, ky, "#F4EEE4", 2);
    strokePx(ctx, kx, ky, fx, feet - 1, "#2A2420", 3);
    strokePx(ctx, kx, ky, fx, feet - 1, "#E6DCC8", 2);
    rect(ctx, kx - 2, ky - 2, 4, 4, "#2A2420");
    rect(ctx, kx - 1, ky - 1, 2, 2, "#FFFFFF");
    rect(ctx, fx - 2, feet - 3, 5, 2, "#1A1410");
    px(ctx, fx + side, feet - 2, "#F4EEE4");
    px(ctx, fx + side * 2, feet - 1, "#8A8074");
  }

  // rib cage and curved spine
  rect(ctx, -14, bodyY + 4, 24, 12, "#14100E");
  rect(ctx, -12, bodyY + 5, 20, 9, "#5A5048");
  rect(ctx, -10, bodyY + 6, 16, 5, "#B5ADA0");
  rect(ctx, -8, bodyY + 7, 10, 2, "#E6DCC8");
  rect(ctx, -12, bodyY + 10, 10, 4, "#3A2420");
  rect(ctx, 0, bodyY + 9, 10, 5, "#451313");
  rect(ctx, 2, bodyY + 10, 6, 2, "#7A2323");
  for (let i = 0; i < 8; i++) {
    const rx = -12 + i * 3;
    const spike = 4 + ((i === 2 || i === 3 || i === 4) ? 3 : 0);
    rect(ctx, rx, bodyY - spike, 2, 8 + spike, "#1A1410");
    rect(ctx, rx, bodyY - spike, 1, 7 + spike, "#F4EEE4");
    px(ctx, rx, bodyY - spike - 1, "#FFFFFF");
    px(ctx, rx + 1, bodyY - spike + 1, "#8A8074");
  }
  rect(ctx, -4, bodyY - 7, 8, 3, "#3A2018");
  px(ctx, -1, bodyY - 8, "#7A2323");

  // skull
  rect(ctx, 12, bodyY - 10, 18, 16, "#2A2420");
  rect(ctx, 13, bodyY - 9, 16, 14, "#E6DCC8");
  rect(ctx, 14, bodyY - 10, 12, 3, "#F4EEE4");
  rect(ctx, 16, bodyY - 11, 8, 2, "#FFFFFF");
  rect(ctx, 26, bodyY - 6, 4, 9, "#CFC6B4");
  rect(ctx, 15, bodyY + 3, 12, 2, "#B5ADA0");
  rect(ctx, 16, bodyY - 4, 3, 3, "#1A1410");
  rect(ctx, 21, bodyY - 4, 3, 3, "#1A1410");
  rect(ctx, 17, bodyY, 3, 3, "#1A1410");
  rect(ctx, 22, bodyY, 3, 3, "#1A1410");
  px(ctx, 17, bodyY - 3, "#080604");
  px(ctx, 22, bodyY - 3, "#080604");
  px(ctx, 18, bodyY + 1, "#080604");
  px(ctx, 23, bodyY + 1, "#080604");
  rect(ctx, 19, bodyY + 3, 3, 2, "#2A1814");
  if (frozen) rect(ctx, 16, bodyY + 5, 9, 1, "#8A8074");
  if (m.hp < m.maxHp * 0.6) rect(ctx, -8, bodyY + 9, 7, 2, PAL.blood);
  ctx.restore();
}

function drawBrute(ctx, m, time) {
  const face = m.face || 1;
  const x = Math.round(m.x);
  const feet = Math.round(m.y);
  const stomp = Math.round(Math.abs(Math.sin(m.walk || 0)) * 2);
  const swing = Math.round(Math.sin((m.walk || 0) * 0.7) * 3);
  const top = feet - 108 + stomp;
  const wound = m.maxHp ? 1 - m.hp / m.maxHp : 0;

  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(face, 1);
  rect(ctx, -30, feet - 2, 70, 3, "rgba(0,0,0,0.55)");

  // legs
  rect(ctx, -20, feet - 38, 16, 32, "#120C0A");
  rect(ctx, -18, feet - 36, 12, 28, "#3A2018");
  rect(ctx, -16, feet - 32, 4, 12, "#6E3B28");
  rect(ctx, -15, feet - 24, 2, 8, "#8A8074");
  rect(ctx, -22, feet - 9, 18, 8, "#140E0C");
  rect(ctx, -20, feet - 6, 14, 3, "#2A1814");
  rect(ctx, -22, feet - 2, 18, 2, "#0C0806");
  rect(ctx, 2, feet - 32, 18, 26, "#1A100E");
  rect(ctx, 4, feet - 30, 14, 22, "#4A2820");
  rect(ctx, 8, feet - 24, 4, 10, "#6E3B28");
  rect(ctx, 0, feet - 9, 20, 8, "#120C0A");
  rect(ctx, 2, feet - 4, 16, 3, "#1A100E");

  // hunched torso, narrower at the waist so the silhouette is not a box
  rect(ctx, -28, top + 28, 46, 18, "#100C0A");
  rect(ctx, -22, top + 44, 36, 22, "#100C0A");
  rect(ctx, -18, top + 64, 30, 18, "#100C0A");
  rect(ctx, -26, top + 30, 42, 16, "#3A2018");
  rect(ctx, -20, top + 46, 32, 18, "#3A241C");
  rect(ctx, -16, top + 64, 26, 16, "#2A1814");
  rect(ctx, -24, top + 32, 22, 16, "#243038");
  rect(ctx, -22, top + 34, 16, 3, "#5A6673");
  rect(ctx, -21, top + 35, 8, 1, "#C5CED4");
  rect(ctx, -20, top + 40, 12, 2, "#1C2228");
  rect(ctx, -23, top + 44, 3, 10, "#3B444E");
  rect(ctx, -8, top + 32, 8, 4, "#6E3B28");
  rect(ctx, 2, top + 34, 16, 20, "#5A241C");
  rect(ctx, 4, top + 36, 12, 14, "#7A2323");
  rect(ctx, 6, top + 40, 7, 8, "#451313");
  for (let i = 0; i < 7; i++) {
    rect(ctx, -8, top + 50 + i * 3, 18, 1, i % 2 ? "#E6DCC8" : "#CFC6B4");
    px(ctx, 10, top + 50 + i * 3, "#8A8074");
  }
  rect(ctx, 0, top + 50, 1, 20, "#8A8074");
  rect(ctx, 3, top + 54, 7, 12, "#7A2323");
  rect(ctx, 5, top + 56, 4, 8, "#2A0808");
  rect(ctx, -10, top + 66, 12, 8, "#1A0C0C");
  rect(ctx, -23, top + 34, 2, 18, "#6E3B28");
  rect(ctx, 0, top + 36, 2, 16, "#472419");
  px(ctx, -18, top + 38, "#C5CED4");
  px(ctx, -10, top + 38, "#8A96A2");
  px(ctx, -18, top + 48, "#5A6673");
  px(ctx, -8, top + 48, "#5A6673");

  // cables
  strokePx(ctx, -20, top + 52, -26, top + 72, "#2A221C", 1);
  strokePx(ctx, -26, top + 72, -23, top + 88, "#472419", 1);
  strokePx(ctx, 18, top + 48, 24, top + 68, "#1A1410", 1);
  strokePx(ctx, 24, top + 68, 21, top + 84, "#3A2018", 1);
  px(ctx, -23, top + 88, PAL.blood);
  px(ctx, 21, top + 84, "#6B635C");

  // skull
  rect(ctx, -9, top + 14, 18, 18, "#14100E");
  rect(ctx, -7, top + 12, 14, 4, "#2A2420");
  rect(ctx, -7, top + 16, 14, 13, "#C8BCAA");
  rect(ctx, -5, top + 13, 10, 3, "#E6DCC8");
  rect(ctx, -3, top + 12, 6, 2, "#F4EEE4");
  rect(ctx, -8, top + 18, 3, 7, "#8A8074");
  rect(ctx, 6, top + 18, 3, 7, "#A89888");
  rect(ctx, -4, top + 19, 4, 3, "#140E0C");
  rect(ctx, 2, top + 19, 4, 3, "#140E0C");
  px(ctx, -2, top + 20, "#080604");
  px(ctx, 4, top + 20, "#080604");
  px(ctx, 0, top + 23, "#2A1814");
  rect(ctx, -4, top + 25, 10, 3, "#451313");
  px(ctx, -2, top + 26, PAL.bone);
  px(ctx, 1, top + 26, PAL.bone);
  px(ctx, 4, top + 26, PAL.bone);
  rect(ctx, -3, top + 28, 8, 2, PAL.blood);
  px(ctx, -1, top + 15, "#6B635C");

  // broken arm
  rect(ctx, -32, top + 38, 10, 24, "#120E0C");
  rect(ctx, -30, top + 40, 7, 20, "#2A1814");
  rect(ctx, -34, top + 60, 12, 9, "#3A2018");
  rect(ctx, -32, top + 64, 8, 3, "#4A2820");
  px(ctx, -33, top + 68, PAL.bone);

  // club arm, kept outside the torso so the drag reads in silhouette
  rect(ctx, 16, top + 34, 12, 12, "#120E0C");
  rect(ctx, 18, top + 36, 8, 8, "#6E3B28");
  rect(ctx, 22, top + 46 + swing, 10, 26, "#3A241C");
  rect(ctx, 24, top + 48 + swing, 6, 22, "#6E3B28");
  rect(ctx, 20, feet - 34 + swing, 28, 26, "#4A2820");
  rect(ctx, 22, feet - 32 + swing, 24, 5, "#8A5A38");
  rect(ctx, 22, feet - 24 + swing, 24, 8, "#5A3828");
  rect(ctx, 24, feet - 16 + swing, 20, 6, "#2A1814");
  rect(ctx, 42, feet - 30 + swing, 10, 16, "#6E3B28");
  rect(ctx, 46, feet - 20 + swing, 6, 10, "#8A5A38");
  px(ctx, 30, feet - 22 + swing, "#C8BCAA");
  px(ctx, 34, feet - 18 + swing, "#8A8074");
  rect(ctx, 22, feet - 8, 18, 3, "#0C0806");
  px(ctx, 44, feet - 12 + swing, PAL.bone);
  px(ctx, 48, feet - 10 + swing, "#E6DCC8");
  px(ctx, 40, feet - 7, PAL.bone);
  px(ctx, 46, feet - 6, PAL.bone);

  if (wound > 0.25) {
    rect(ctx, -12, top + 46, 7, 9, PAL.blood);
    rect(ctx, 8, top + 58, 6, 8, PAL.bloodDeep);
    rect(ctx, 28, feet - 22, 5, 7, PAL.blood);
  }
  ctx.restore();
}

export function drawMonster(ctx, m, time) {
  if (m.type === "stalker") drawSkitterer(ctx, m, time);
  else if (m.type === "brute") drawBrute(ctx, m, time);
  else drawHusk(ctx, m, time);
}

export function eyePoints(m) {
  const face = m.face || 1;
  if (m.type === "stalker") {
    const bodyY = (m.ceil ? m.y + 24 : m.y - 24);
    const hx = m.x + face * 18;
    return [
      { x: hx, y: bodyY - 3 },
      { x: hx + face * 5, y: bodyY - 3 },
      { x: hx + face, y: bodyY + 1 },
      { x: hx + face * 6, y: bodyY + 1 },
    ];
  }
  if (m.type === "brute") {
    const top = m.y - 108;
    return [
      { x: m.x + face * -2, y: top + 20 },
      { x: m.x + face * 4, y: top + 20 },
    ];
  }
  const top = m.y - 68;
  return [
    { x: m.x + face * -1, y: top + 6 },
    { x: m.x + face * 4, y: top + 6 },
  ];
}

export function drawEyeGlints(ctx, monsters, camX, camY, player, litFn) {
  for (const m of monsters) {
    if (m.dead) continue;
    const dist = Math.hypot(m.x - player.x, m.y - player.y);
    if (dist < 36 || dist > 230) continue;
    const lit = litFn(m);
    if (lit && dist < 90) continue;
    const pulse = 0.45 + 0.4 * Math.abs(Math.sin(performance.now() / 400 + m.x));
    const fade = dist > 180 ? 0.45 : 0.85;
    const a = pulse * fade * (lit ? 0.55 : 1);
    for (const e of eyePoints(m)) {
      const x = Math.round(e.x - camX);
      const y = Math.round(e.y - camY);
      ctx.fillStyle = `rgba(165, 205, 230, ${0.22 * a})`;
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = `rgba(224, 240, 252, ${a})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export function drawCorpse(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  rect(ctx, x - 16, y - 6, 28, 5, "#2A1814");
  rect(ctx, x - 12, y - 10, 12, 5, "#3A2420");
  rect(ctx, x - 8, y - 9, 8, 1, PAL.bone);
  rect(ctx, x - 8, y - 7, 7, 1, PAL.flesh);
  rect(ctx, x + 8, y - 11, 8, 6, PAL.flesh);
  rect(ctx, x + 12, y - 8, 3, 2, PAL.blood);
  rect(ctx, x - 18, y - 2, 34, 2, PAL.bloodDeep);
  rect(ctx, x + 10, y - 14, 2, 10, "#5A1814");
}

export function drawProp(ctx, prop, time) {
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);
  if (prop.kind === "crate") {
    rect(ctx, x - 9, y - 14, 18, 14, "#1A1410");
    rect(ctx, x - 8, y - 13, 16, 12, "#6E3B28");
    rect(ctx, x - 7, y - 12, 14, 2, "#8A5A38");
    rect(ctx, x - 8, y - 8, 16, 2, PAL.amber);
    rect(ctx, x - 1, y - 13, 2, 12, "#3A2418");
    px(ctx, x - 6, y - 11, "#C4A070");
    return;
  }
  if (prop.kind === "locker") {
    rect(ctx, x - 8, y - 28, 16, 28, "#101419");
    rect(ctx, x - 7, y - 27, 14, 26, "#3B444E");
    rect(ctx, x - 6, y - 25, 12, 10, "#1C2228");
    rect(ctx, x - 6, y - 13, 12, 10, "#1C2228");
    rect(ctx, x + 3, y - 21, 2, 2, PAL.amber);
    rect(ctx, x + 3, y - 9, 2, 2, PAL.amber);
    rect(ctx, x - 7, y - 27, 14, 1, "#5A6673");
    return;
  }
  if (prop.kind === "console") {
    const on = Math.sin(time * 6 + prop.x) > 0.1;
    rect(ctx, x - 9, y - 18, 18, 18, "#101419");
    rect(ctx, x - 8, y - 17, 16, 12, "#1C2830");
    rect(ctx, x - 6, y - 15, 4, 3, on ? "#68C778" : "#1A3020");
    rect(ctx, x + 1, y - 15, 4, 3, Math.sin(time * 9 + prop.x) > 0.3 ? PAL.crimson : "#3A1814");
    rect(ctx, x - 6, y - 6, 12, 2, "#3B444E");
    rect(ctx, x - 8, y - 17, 16, 1, "#5A6673");
    return;
  }
  if (prop.kind === "gurney") {
    rect(ctx, x - 16, y - 12, 32, 3, "#5A6673");
    rect(ctx, x - 15, y - 16, 30, 5, "#C8C2B4");
    rect(ctx, x - 14, y - 15, 8, 2, PAL.blood);
    rect(ctx, x - 13, y - 9, 2, 9, "#2A3036");
    rect(ctx, x + 11, y - 9, 2, 9, "#2A3036");
    rect(ctx, x - 14, y - 1, 4, 1, "#101419");
    rect(ctx, x + 10, y - 1, 4, 1, "#101419");
    return;
  }
  if (prop.kind === "cryo") {
    const flicker = Math.sin(time * 2.2 + prop.x) > -0.15;
    rect(ctx, x - 9, y - 32, 18, 32, "#101820");
    rect(ctx, x - 8, y - 31, 16, 28, flicker ? "#3A5860" : "#243840");
    rect(ctx, x - 6, y - 28, 12, 18, "#142028");
    rect(ctx, x - 4, y - 24, 8, 12, "#6B635C");
    rect(ctx, x - 2, y - 22, 3, 3, PAL.flesh);
    rect(ctx, x - 7, y - 5, 14, 2, PAL.amber);
    rect(ctx, x + 4, y - 29, 2, 10, "#D8EEF2");
    px(ctx, x - 6, y - 30, flicker ? "#8AD0D8" : "#3A5058");
  }
}

export function drawPickup(ctx, p, time) {
  const x = Math.round(p.x);
  const y = Math.round(p.y + Math.sin(time * 3 + p.x) * 0.6);
  if (p.kind === "ammo") {
    rect(ctx, x - 4, y - 3, 8, 5, "#3A3020");
    rect(ctx, x - 3, y - 2, 6, 3, "#C4A060");
    px(ctx, x - 2, y - 2, "#F0E0A8");
  } else if (p.kind === "scrap") {
    rect(ctx, x - 4, y - 3, 8, 5, "#3A3020");
    rect(ctx, x - 2, y - 2, 3, 3, "#C5CED4");
  } else if (p.kind === "key") {
    rect(ctx, x - 4, y - 2, 7, 3, "#D8B45A");
    rect(ctx, x + 2, y - 1, 3, 4, "#D8B45A");
    px(ctx, x - 3, y - 1, "#F4E6B4");
  } else if (p.kind === "cell") {
    rect(ctx, x - 3, y - 5, 6, 9, "#1A3028");
    rect(ctx, x - 2, y - 4, 4, 7, "#3A6A58");
    rect(ctx, x - 1, y - 3, 2, 5, "#8AD0A0");
  } else if (p.kind === "med") {
    rect(ctx, x - 4, y - 4, 8, 8, "#D8D2C6");
    rect(ctx, x - 1, y - 3, 2, 6, "#A33A32");
    rect(ctx, x - 3, y - 1, 6, 2, "#A33A32");
  }
}

export function drawCasing(ctx, c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.kind === "shell") {
    rect(ctx, x, y, 4, 2, "#8A2420");
    rect(ctx, x + 3, y, 1, 2, "#E0C070");
  } else {
    rect(ctx, x, y, 3, 2, "#C4A05A");
    px(ctx, x, y, "#F4E8B0");
  }
}

export function drawDoor(ctx, seal, map, time, tile) {
  const x = seal.tx * tile;
  let top = Infinity;
  let bot = -Infinity;
  for (const t of seal.tiles) {
    top = Math.min(top, t.ty * tile);
    bot = Math.max(bot, t.ty * tile + tile);
  }
  if (!Number.isFinite(top)) return;
  const h = bot - top;
  if (seal.open) {
    rect(ctx, x + 1, top, 3, h, "#2A3036");
    rect(ctx, x + 12, top, 3, h, "#2A3036");
    rect(ctx, x + 2, top, 1, h, "#5A6673");
    return;
  }
  rect(ctx, x, top, tile, h, "#101419");
  rect(ctx, x + 1, top + 1, tile - 2, h - 2, seal.locked ? "#4A2824" : "#2A333C");
  rect(ctx, x + 2, top + 2, tile - 4, h - 4, seal.locked ? "#6A3830" : "#3B444E");
  // caution stripes
  for (let y = top + 4; y < bot - 6; y += 6) {
    rect(ctx, x + 3, y, tile - 6, 2, "#1A1408");
    rect(ctx, x + 3, y, 4, 2, PAL.amber);
    rect(ctx, x + 9, y, 4, 2, PAL.amber);
  }
  const led = seal.locked ? PAL.crimson : "#68C778";
  const blink = Math.sin(time * 2.2 + seal.tx) > 0 ? led : "#243028";
  rect(ctx, x + 7, top + Math.floor(h / 2), 2, 2, blink);
  rect(ctx, x + 1, bot - 3, tile - 2, 2, PAL.amber);
  rect(ctx, x + 2, top + 2, tile - 4, 1, "#5A6673");
}

export function drawLadder(ctx, x, y, tile) {
  rect(ctx, x + 3, y, 2, tile, "#5A6673");
  rect(ctx, x + tile - 5, y, 2, tile, "#5A6673");
  rect(ctx, x + 3, y + 4, tile - 6, 2, "#8A96A2");
  rect(ctx, x + 3, y + 11, tile - 6, 2, "#3B444E");
}

export function drawSuitIcon(canvas, suitId, visorId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#12161A";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(Math.floor(canvas.width / 2), canvas.height - 4);
  drawPlayer(g, {
    x: 0, y: 0, face: 1, aim: -0.06, walk: 0.4, moving: false,
    hp: 100, maxHp: 100, recoil: 0, gun: "carbine", lamp: true, crouch: false,
  }, { suit: suitId, visor: visorId }, 0.2);
  g.restore();
}

export { rect, px, strokePx, plot };
