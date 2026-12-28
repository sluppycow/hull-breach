import { TILE, T } from "./maps.js";

export const SUIT_PAL = {
  grey: { dark: "#2a3036", mid: "#4d5964", lite: "#8b969e", hi: "#c5ced4", boot: "#1a1c1f", trim: "#6a5840" },
  orange: { dark: "#6a3418", mid: "#c46228", lite: "#e08a45", hi: "#f0c090", boot: "#2a1a12", trim: "#f0d2a0" },
  hazmat: { dark: "#6a5a12", mid: "#c4b02a", lite: "#e0d060", hi: "#f4eeb0", boot: "#2a2610", trim: "#3a3a28" },
  black: { dark: "#121418", mid: "#24282e", lite: "#3c444c", hi: "#6a727a", boot: "#0a0b0d", trim: "#8a3030" },
  bio: { dark: "#8a9088", mid: "#c8cec4", lite: "#e6ebe4", hi: "#f7faf6", boot: "#4a5048", trim: "#3a6a62" },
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

function px(ctx, x, y, c) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, 1, 1);
}

export function bakeTiles() {
  const make = (draw) => {
    const c = document.createElement("canvas");
    c.width = TILE;
    c.height = TILE;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    draw(g);
    return c;
  };

  const floor = (variant) => make((g) => {
    g.fillStyle = variant ? "#4a5158" : "#434a52";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#2c3238";
    g.fillRect(0, 0, 16, 1);
    g.fillRect(0, 0, 1, 16);
    g.fillStyle = "#6a727a";
    g.fillRect(1, 1, 14, 1);
    g.fillStyle = "#2c3136";
    for (let i = 0; i < 6; i++) {
      const x = 2 + ((variant * 3 + i * 5) % 12);
      const y = 3 + ((variant * 7 + i * 3) % 11);
      g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = "#5a5044";
    g.fillRect(3, 3, 1, 1);
    g.fillRect(12, 12, 1, 1);
    if (variant === 2) {
      g.fillStyle = "#3a2820";
      g.fillRect(6, 8, 4, 1);
      g.fillRect(8, 7, 1, 3);
    }
  });

  const grate = make((g) => {
    g.fillStyle = "#1c2024";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#3a4248";
    for (let y = 1; y < 16; y += 3) g.fillRect(1, y, 14, 1);
    g.fillStyle = "#2a3036";
    for (let x = 2; x < 15; x += 4) g.fillRect(x, 1, 1, 14);
    g.fillStyle = "#0e1012";
    g.fillRect(0, 0, 16, 1);
  });

  const wall = make((g) => {
    g.fillStyle = "#3a424a";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#545e68";
    g.fillRect(1, 1, 14, 6);
    g.fillStyle = "#2c333a";
    g.fillRect(1, 8, 14, 7);
    g.fillStyle = "#4a4034";
    g.fillRect(2, 3, 2, 1);
    g.fillRect(12, 11, 2, 1);
    g.fillStyle = "#1a1e22";
    g.fillRect(0, 7, 16, 1);
    g.fillStyle = "#5a4638";
    g.fillRect(7, 10, 2, 2);
  });

  const vent = make((g) => {
    g.fillStyle = "#24282c";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#121416";
    g.fillRect(2, 2, 12, 12);
    g.fillStyle = "#3a4248";
    for (let y = 3; y < 13; y += 2) g.fillRect(3, y, 10, 1);
    g.fillStyle = "#5a4030";
    g.fillRect(1, 1, 2, 1);
    g.fillRect(13, 14, 2, 1);
  });

  const pillar = make((g) => {
    g.fillStyle = "#3a342c";
    g.fillRect(3, 1, 10, 14);
    g.fillStyle = "#5a5248";
    g.fillRect(4, 2, 8, 3);
    g.fillStyle = "#2a2620";
    g.fillRect(4, 12, 8, 2);
    g.fillStyle = "#6a4030";
    g.fillRect(7, 6, 2, 4);
  });

  const consoleTile = make((g) => {
    g.fillStyle = "#2c3338";
    g.fillRect(1, 4, 14, 10);
    g.fillStyle = "#1a2220";
    g.fillRect(3, 6, 10, 5);
    g.fillStyle = "#3a6a48";
    g.fillRect(4, 7, 3, 1);
    g.fillStyle = "#8a4030";
    g.fillRect(9, 8, 2, 1);
    g.fillStyle = "#4a5158";
    g.fillRect(2, 13, 12, 1);
  });

  const cryo = make((g) => {
    g.fillStyle = "#3a444c";
    g.fillRect(2, 1, 12, 14);
    g.fillStyle = "#1a2830";
    g.fillRect(4, 3, 8, 9);
    g.fillStyle = "#6a8890";
    g.fillRect(5, 4, 2, 6);
    g.fillStyle = "#8a3030";
    g.fillRect(8, 8, 3, 2);
    g.fillStyle = "#c4b080";
    g.fillRect(4, 13, 8, 1);
  });

  const gurney = make((g) => {
    g.fillStyle = "#4a4038";
    g.fillRect(1, 5, 14, 6);
    g.fillStyle = "#6a6054";
    g.fillRect(2, 6, 12, 3);
    g.fillStyle = "#8a3030";
    g.fillRect(4, 7, 5, 1);
    g.fillStyle = "#2a2a2a";
    g.fillRect(2, 11, 2, 2);
    g.fillRect(12, 11, 2, 2);
  });

  const door = (locked, open) => make((g) => {
    g.fillStyle = "#2a3036";
    g.fillRect(0, 0, 16, 16);
    if (open) {
      g.fillStyle = "#1a1e22";
      g.fillRect(1, 1, 14, 14);
      g.fillStyle = "#4a4034";
      g.fillRect(1, 1, 2, 14);
      g.fillRect(13, 1, 2, 14);
    } else {
      g.fillStyle = locked ? "#4a3028" : "#3a444c";
      g.fillRect(1, 1, 14, 14);
      g.fillStyle = "#2a3036";
      g.fillRect(7, 1, 2, 14);
      g.fillStyle = locked ? "#c4533a" : "#c4a060";
      g.fillRect(11, 7, 2, 2);
      g.fillStyle = "#1a1e22";
      g.fillRect(3, 3, 3, 1);
    }
  });

  const exit = make((g) => {
    g.fillStyle = "#243028";
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = "#3a5a40";
    g.fillRect(2, 2, 12, 12);
    g.fillStyle = "#8aaa70";
    g.fillRect(6, 4, 4, 8);
    g.fillStyle = "#1a2218";
    g.fillRect(7, 6, 2, 4);
  });

  return {
    floor: [floor(0), floor(1), floor(2)],
    grate,
    wall,
    vent,
    pillar,
    console: consoleTile,
    cryo,
    gurney,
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
  if (tile === T.EXIT) return atlas.exit;
  if (tile === T.DOOR || tile === T.LOCKED) {
    const door = map.doors.find((d) => d.tx === tx && d.ty === ty);
    const open = door && door.open;
    if (tile === T.LOCKED) return open ? atlas.lockedOpen : atlas.locked;
    return open ? atlas.doorOpen : atlas.door;
  }
  const v = Math.floor(hash(tx, ty) * 3);
  return atlas.floor[v];
}

export function drawCorpse(ctx, x, y, rot) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(rot);
  ctx.fillStyle = "#4a3834";
  ctx.fillRect(-8, -3, 13, 5);
  ctx.fillStyle = "#6a5044";
  ctx.fillRect(-6, -2, 8, 3);
  ctx.fillStyle = "#2e2826";
  ctx.fillRect(4, -4, 4, 4);
  ctx.fillStyle = "#a03028";
  ctx.fillRect(-3, 2, 6, 2);
  ctx.restore();
}

export function drawPickup(ctx, p, t) {
  const bob = Math.round(Math.sin(t * 3 + p.x) * 1);
  const x = Math.round(p.x);
  const y = Math.round(p.y + bob);
  if (p.kind === "ammo") {
    ctx.fillStyle = "#8a7040";
    ctx.fillRect(x - 3, y - 2, 6, 4);
    ctx.fillStyle = "#c4a060";
    ctx.fillRect(x - 2, y - 1, 4, 2);
  } else if (p.kind === "med") {
    ctx.fillStyle = "#d8d2c6";
    ctx.fillRect(x - 3, y - 3, 6, 6);
    ctx.fillStyle = "#a33a32";
    ctx.fillRect(x - 1, y - 2, 2, 4);
    ctx.fillRect(x - 2, y - 1, 4, 2);
  } else if (p.kind === "scrap") {
    ctx.fillStyle = "#6a5840";
    ctx.fillRect(x - 3, y - 2, 5, 3);
    ctx.fillStyle = "#8a8478";
    ctx.fillRect(x - 1, y - 3, 3, 2);
  } else if (p.kind === "key") {
    ctx.fillStyle = "#c4a060";
    ctx.fillRect(x - 3, y - 1, 6, 2);
    ctx.fillRect(x + 1, y - 3, 2, 3);
  } else if (p.kind === "cell") {
    ctx.fillStyle = "#3a6a58";
    ctx.fillRect(x - 2, y - 4, 4, 8);
    ctx.fillStyle = "#8ad0a0";
    ctx.fillRect(x - 1, y - 2, 2, 3);
  }
}

function part(ctx, x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export function drawPlayer(ctx, p, cosmetics, time) {
  const pal = SUIT_PAL[cosmetics.suit] || SUIT_PAL.grey;
  const visor = VISOR_PAL[cosmetics.visor] || VISOR_PAL.amber;
  const limp = p.hp < p.maxHp * 0.38;
  const phase = p.walk;
  const stride = Math.sin(phase) * (p.moving ? (limp ? 3.2 : 4.2) : 0);
  const bob = p.moving ? Math.abs(Math.sin(phase)) * (limp ? 1.8 : 1.2) : Math.sin(time * 2) * 0.35;
  const sway = Math.sin(phase) * (p.moving ? 1.4 : 0.25);
  const ang = p.aim;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const px0 = p.x;
  const py0 = p.y - bob;

  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 7, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const boot = (side, along) => {
    const ox = ca * along - sa * side;
    const oy = sa * along + ca * side;
    part(ctx, px0 + ox - 2, py0 + oy + 4, 4, 3, pal.boot);
    part(ctx, px0 + ox - 1, py0 + oy + 3, 3, 2, pal.dark);
  };
  const drag = limp ? -2.2 : 0;
  boot(-3.1, stride);
  boot(3.1, -stride + drag);

  ctx.save();
  ctx.translate(px0, py0);
  ctx.rotate(ang);
  ctx.rotate(limp ? 0.16 : sway * 0.035);

  part(ctx, -5, -4, 9, 8, pal.mid);
  part(ctx, -3, -3, 6, 5, pal.lite);
  part(ctx, -6, -6, 4, 4, pal.dark);
  part(ctx, 2, -6, 4, 4, pal.dark);
  part(ctx, -2, -1, 4, 2, pal.trim);

  const arm = Math.sin(phase + 0.6) * (p.moving ? 1.3 : 0);
  part(ctx, 1, -7 + arm * 0.25, 5, 3, pal.mid);
  part(ctx, 1, 4 - arm * 0.25, 5, 3, pal.mid);

  part(ctx, 3, -4, 6, 8, pal.lite);
  part(ctx, 5, -3, 4, 5, visor);
  part(ctx, 7, -2, 1, 2, "#f4efe4");
  if (p.hp < p.maxHp * 0.5) {
    ctx.fillStyle = "#2a1010";
    ctx.fillRect(6, -3, 1, 5);
    ctx.fillRect(5, 0, 4, 1);
  }

  const recoil = p.recoil || 0;
  const gunY = Math.sin(phase * 0.5) * 0.5;
  drawGunLocal(ctx, p.gun, 6 - recoil, gunY, pal);
  ctx.restore();
}

function drawGunLocal(ctx, gun, x, y, pal) {
  if (gun === "shotgun") {
    part(ctx, x, y - 1, 11, 3, "#4a4034");
    part(ctx, x + 9, y - 1, 4, 3, "#8a7048");
    part(ctx, x + 2, y + 2, 3, 3, pal.dark);
  } else if (gun === "smg") {
    part(ctx, x, y - 1, 9, 3, "#3a444c");
    part(ctx, x + 3, y + 2, 3, 4, "#1a1e22");
    part(ctx, x + 8, y - 1, 3, 2, "#c4b8a0");
  } else if (gun === "carbine") {
    part(ctx, x, y - 1, 12, 3, "#4a5448");
    part(ctx, x + 4, y + 2, 3, 4, "#2a2e28");
    part(ctx, x + 9, y - 3, 3, 2, "#8a9080");
  } else if (gun === "rail") {
    part(ctx, x - 1, y - 2, 14, 3, "#3a4650");
    part(ctx, x + 10, y - 3, 5, 4, "#7aa0b0");
    part(ctx, x + 3, y + 1, 4, 3, "#1a2228");
  } else {
    part(ctx, x, y - 1, 8, 3, "#5a6066");
    part(ctx, x + 7, y - 1, 3, 2, "#d0c8b4");
    part(ctx, x + 2, y + 2, 3, 3, "#2a2e32");
  }
}

export function drawMonster(ctx, m, time) {
  const x = m.x;
  const y = m.y;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(x, y + (m.type === "stalker" ? 3 : 5), m.type === "brute" ? 9 : 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (m.type === "stalker") {
    const sway = Math.sin(m.walk) * 2.4;
    const crawl = Math.sin(m.walk * 1.7) * 1.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(m.aim);
    part(ctx, -8, -3 + crawl * 0.2, 14, 5, "#3a3028");
    part(ctx, -5, -4, 9, 3, "#524438");
    part(ctx, 4, -3, 4, 4, "#5a4034");
    part(ctx, 7, -2, 2, 2, "#e06048");
    part(ctx, -7, -6 + sway * 0.3, 3, 3, "#241c18");
    part(ctx, -2, 3 - sway * 0.3, 3, 3, "#241c18");
    part(ctx, 2, -6 - sway * 0.2, 3, 3, "#241c18");
    part(ctx, -10, 1, 4, 2, "#5a2820");
    ctx.restore();
    return;
  }

  if (m.type === "brute") {
    const stomp = Math.abs(Math.sin(m.walk)) * 2;
    const sway = Math.sin(m.walk) * 1.8;
    ctx.save();
    ctx.translate(x, y - stomp * 0.35);
    ctx.rotate(m.aim);
    part(ctx, -5, 6, 4, 4, "#1a1614");
    part(ctx, 2, 6, 4, 4, "#1a1614");
    part(ctx, -8, -7, 16, 13, "#4a3c32");
    part(ctx, -6, -5, 12, 9, "#5c4a3c");
    part(ctx, -10, -4 + sway * 0.25, 4, 7, "#2e2822");
    part(ctx, 6, -4 - sway * 0.25, 4, 7, "#2e2822");
    part(ctx, -3, -11, 8, 5, "#3a342c");
    part(ctx, 2, -9, 3, 2, "#d05040");
    part(ctx, -5, 1, 10, 2, "#6a4a38");
    ctx.restore();
    return;
  }

  const limp = Math.sin(m.walk);
  const drag = Math.sin(m.walk * 0.5) * 2.8;
  const twitch = Math.sin(time * 17 + m.x) > 0.86 ? 2 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(m.aim);
  part(ctx, -3, 5, 3, 3, "#1c1816");
  part(ctx, 2, 5 + drag * 0.35, 3, 3, "#1c1816");
  part(ctx, -5, -4, 9, 8, "#6a7468");
  part(ctx, -3, -2, 6, 5, "#8a5848");
  part(ctx, -7, -3 + limp, 3, 4, "#3e4840");
  part(ctx, 4, -3 - limp, 3, 4, "#3e4840");
  part(ctx, 1 + twitch, -9, 6, 5, "#5a4a3c");
  part(ctx, 4 + twitch, -8, 3, 2, "#f06048");
  part(ctx, 5 + twitch, -8, 1, 1, "#ffe0c0");
  part(ctx, -2, 1, 4, 2, "#c03830");
  ctx.restore();
}

export function drawGunIcon(canvas, gunId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(10, canvas.height / 2);
  const pal = SUIT_PAL.grey;
  if (gunId === "shotgun") {
    g.fillStyle = "#3a342c"; g.fillRect(4, -3, 40, 6);
    g.fillStyle = "#6a5840"; g.fillRect(40, -3, 12, 6);
    g.fillStyle = pal.dark; g.fillRect(10, 3, 8, 8);
  } else if (gunId === "smg") {
    g.fillStyle = "#2c3338"; g.fillRect(6, -3, 34, 6);
    g.fillStyle = "#1a1e22"; g.fillRect(16, 3, 8, 12);
    g.fillStyle = "#8a8478"; g.fillRect(38, -2, 8, 3);
  } else if (gunId === "carbine") {
    g.fillStyle = "#3a4038"; g.fillRect(4, -3, 46, 6);
    g.fillStyle = "#2a2e28"; g.fillRect(18, 3, 8, 10);
    g.fillStyle = "#6a7068"; g.fillRect(36, -6, 10, 3);
  } else if (gunId === "rail") {
    g.fillStyle = "#2a3038"; g.fillRect(2, -3, 50, 6);
    g.fillStyle = "#4a6070"; g.fillRect(42, -6, 16, 10);
    g.fillStyle = "#1a2228"; g.fillRect(14, 3, 12, 8);
  } else {
    g.fillStyle = "#3a3e42"; g.fillRect(8, -3, 28, 6);
    g.fillStyle = "#8a8478"; g.fillRect(34, -2, 8, 3);
    g.fillStyle = "#2a2e32"; g.fillRect(14, 3, 8, 8);
  }
  g.restore();
}

export function drawSuitIcon(canvas, suitId, visorId) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const pal = SUIT_PAL[suitId] || SUIT_PAL.grey;
  const visor = VISOR_PAL[visorId] || VISOR_PAL.amber;
  g.fillStyle = pal.boot; g.fillRect(28, 28, 6, 4); g.fillRect(38, 28, 6, 4);
  g.fillStyle = pal.mid; g.fillRect(26, 14, 20, 14);
  g.fillStyle = pal.lite; g.fillRect(30, 16, 12, 8);
  g.fillStyle = pal.dark; g.fillRect(22, 16, 6, 8); g.fillRect(44, 16, 6, 8);
  g.fillStyle = pal.lite; g.fillRect(30, 6, 14, 10);
  g.fillStyle = visor; g.fillRect(36, 8, 8, 6);
}
