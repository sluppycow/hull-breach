export const MAX_CARRY = 16;

export const ITEMS = {
  bandage: { id: "bandage", name: "BANDAGE", weight: 0.12, use: "cut" },
  splint: { id: "splint", name: "SPLINT", weight: 0.45, use: "broken" },
  painkillers: { id: "painkillers", name: "PAINKILLERS", weight: 0.08, use: "bruise" },
  medkit: { id: "medkit", name: "TRAUMA KIT", weight: 0.7, use: "any" },
  ammo: { id: "ammo", name: "AMMO", weight: 0.03, use: null },
  scrap: { id: "scrap", name: "SCRAP", weight: 0.05, use: null },
};

export const LIMBS = ["head", "torso", "arms", "legs"];

export function freshPart() {
  return { cut: 0, bruise: 0, broken: false, bleed: 0, splinted: false, pain: 0 };
}

export function freshLimbs() {
  return { head: freshPart(), torso: freshPart(), arms: freshPart(), legs: freshPart() };
}

export function freshInv() {
  return { bandage: 1, splint: 1, painkillers: 1, medkit: 1 };
}

export function partHurt(part) {
  return !!(part && (part.cut > 0 || part.bruise > 0 || part.broken || part.bleed > 0 || part.pain > 0));
}

export function bleedRate(limbs) {
  let n = 0;
  for (const id of LIMBS) n += limbs[id].bleed || 0;
  return n;
}

export function carryWeight(player, save) {
  let kg = 0;
  for (const id of save.owned || []) {
    const gun = player.guns && player.guns[id];
    kg += (gun && gun.weight) || 0;
  }
  // gun weights live on the definition; caller passes gunWeight(id)
  return kg;
}

export function gunWeight(id, guns) {
  return (guns[id] && guns[id].weight) || 1.4;
}

export function totalWeight(player, save, guns) {
  let kg = 0.8; // suit and rig
  for (const id of save.owned || []) kg += gunWeight(id, guns);
  let rounds = 0;
  if (player.guns) {
    for (const gs of Object.values(player.guns)) rounds += (gs.mag || 0) + (gs.reserve || 0);
  }
  kg += rounds * ITEMS.ammo.weight;
  const inv = player.inv || freshInv();
  for (const id of ["bandage", "splint", "painkillers", "medkit"]) kg += (inv[id] || 0) * ITEMS[id].weight;
  kg += (save.scrap || 0) * ITEMS.scrap.weight;
  return kg;
}

export function loadRatio(kg) {
  return kg / MAX_CARRY;
}

function px(g, x, y, w, h, col) {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
}

function shadeRect(g, x, y, w, h, hi, mid, lo) {
  px(g, x, y, w, h, mid);
  px(g, x, y, w, 1, hi);
  px(g, x, y, 1, h, hi);
  px(g, x, y + h - 1, w, 1, lo);
  px(g, x + w - 1, y, 1, h, lo);
}

export function drawItemIcon(canvas, kind) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#07090c";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const s = Math.max(1, Math.floor(canvas.width / 16));
  const r = (x, y, w, h, col) => px(g, x * s, y * s, Math.max(1, w * s), Math.max(1, h * s), col);
  const box = (x, y, w, h, hi, mid, lo) => shadeRect(g, x * s, y * s, w * s, h * s, hi, mid, lo);
  if (kind === "bandage") {
    box(3, 5, 10, 7, "#f4efe4", "#d8d2c4", "#8a8478");
    r(4, 6, 8, 1, "#efe6d6");
    r(7, 4, 2, 9, "#c45a4a");
    r(5, 7, 6, 2, "#7a181e");
    r(7, 7, 2, 2, "#efe6d6");
    r(4, 11, 8, 1, "#6a6258");
  } else if (kind === "splint") {
    box(3, 2, 3, 12, "#c4a060", "#8a7040", "#4a3820");
    box(10, 2, 3, 12, "#a88850", "#6a5430", "#3a2c18");
    box(2, 5, 12, 2, "#efe6d6", "#c8c2b4", "#6a6258");
    box(2, 10, 12, 2, "#e8e0d0", "#b0a898", "#5a5448");
    r(4, 3, 1, 10, "#efe2b8");
  } else if (kind === "painkillers") {
    box(5, 2, 6, 12, "#6a8a78", "#2a3834", "#14201c");
    r(6, 3, 4, 3, "#efe6d6");
    r(6, 4, 4, 1, "#8a8478");
    box(6, 7, 4, 5, "#b8e0b0", "#68C778", "#2a5a34");
    r(7, 8, 2, 3, "#e8f8e0");
    r(5, 13, 6, 1, "#0c1210");
  } else if (kind === "medkit") {
    box(2, 4, 12, 10, "#f4efe4", "#c8c2b4", "#6a6258");
    r(3, 5, 10, 1, "#efe6d6");
    r(3, 12, 10, 1, "#8a8478");
    r(7, 6, 2, 6, "#c45a4a");
    r(5, 8, 6, 2, "#7a181e");
    r(7, 8, 2, 2, "#efe6d6");
    box(2, 3, 12, 2, "#b0a898", "#8a8478", "#4a463e");
    r(7, 3, 2, 1, "#efe2b8");
  } else if (kind === "ammo") {
    box(3, 7, 10, 6, "#c4a060", "#6a5430", "#2a2010");
    r(4, 8, 8, 1, "#e0c888");
    r(5, 4, 2, 4, "#efe2b8");
    r(9, 4, 2, 4, "#c4a060");
    r(5, 4, 2, 1, "#fff4d0");
    r(9, 7, 2, 1, "#8a7040");
    r(4, 12, 8, 1, "#1a140c");
  } else if (kind === "scrap") {
    box(3, 6, 10, 7, "#8a96a2", "#3a434c", "#161c22");
    r(5, 7, 3, 3, "#c5ced6");
    r(9, 9, 3, 2, "#6a7580");
    r(4, 11, 8, 1, "#0c1014");
    r(6, 8, 1, 1, "#efe6d6");
  } else if (kind === "pistol" || kind === "gun") {
    box(2, 7, 10, 3, "#8b95a2", "#2a3038", "#10141a");
    r(3, 6, 7, 1, "#6c7684");
    box(4, 10, 3, 4, "#5a4638", "#3a3020", "#1a140e");
    r(11, 7, 3, 2, "#6c7684");
    r(12, 7, 1, 1, "#efe2b8");
    r(6, 8, 2, 1, "#c9a05a");
  } else if (kind === "carbine" || kind === "shotgun" || kind === "smg" || kind === "rail") {
    box(1, 7, 13, 3, "#9aa3ae", "#2a3038", "#10141a");
    r(2, 6, 8, 1, "#6c7684");
    box(2, 5, 6, 2, "#4a5360", "#1c2026", "#0c0e12");
    box(5, 10, 3, 4, "#5a4638", "#3a3020", "#1a140e");
    r(12, 7, 3, 2, "#8b95a2");
    r(14, 7, 1, 1, "#efe2b8");
    r(8, 8, 2, 1, "#c9a05a");
    if (kind === "rail") r(4, 4, 7, 1, "#7ec8c4");
  }
}

function bodyTone(part, selected) {
  if (selected) return ["#8a8070", "#c8bca8", "#efe6d6", "#fff8ec"];
  if (part.broken && !part.splinted) return ["#5a2824", "#8a4038", "#c45a4a", "#e8a090"];
  if (part.bleed > 0 || part.cut > 0) return ["#4a1818", "#7a2828", "#a33a3a", "#d07070"];
  if (part.bruise > 0 || part.pain > 0) return ["#5a4a28", "#8a7040", "#b8a060", "#e0d0a0"];
  if (part.broken && part.splinted) return ["#2a4030", "#4a6848", "#6a8a62", "#b0c8a4"];
  return ["#4a463e", "#6e685c", "#9a9284", "#c8c0b0"];
}

function stampEllipse(g, cx, cy, rx, ry, ramp) {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const nx = (x + 0.5 - cx) / Math.max(0.4, rx);
      const ny = (y + 0.5 - cy) / Math.max(0.4, ry);
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const lit = nx * 0.45 - ny * 0.55;
      let col = ramp[1];
      if (lit > 0.25) col = ramp[3];
      else if (lit > -0.05) col = ramp[2];
      else if (lit < -0.35) col = ramp[0];
      if (d > 0.72) col = ramp[0];
      px(g, x, y, 1, 1, col);
    }
  }
}

function stampLimb(g, x0, y0, x1, y1, r, ramp) {
  const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    stampEllipse(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r * 0.92, ramp);
  }
}

export function limbAtBody(canvas, x, y) {
  const sx = canvas.width / 72;
  const sy = canvas.height / 128;
  const px = x / sx;
  const py = y / sy;
  if (py < 24) return "head";
  if (py < 62 && (px < 24 || px > 48)) return "arms";
  if (py < 64) return "torso";
  return "legs";
}

export function drawBodySilhouette(canvas, limbs, selected) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  const w = canvas.width;
  const h = canvas.height;
  g.fillStyle = "#07090c";
  g.fillRect(0, 0, w, h);
  const sx = w / 72;
  const sy = h / 128;
  g.save();
  g.scale(sx, sy);
  const head = bodyTone(limbs.head, selected === "head");
  const torso = bodyTone(limbs.torso, selected === "torso");
  const arms = bodyTone(limbs.arms, selected === "arms");
  const legs = bodyTone(limbs.legs, selected === "legs");

  stampEllipse(g, 36, 14, 8, 9, head);
  px(g, 32, 13, 3, 2, "#1a1410");
  px(g, 38, 13, 3, 2, "#1a1410");
  px(g, 34, 18, 5, 1, head[0]);
  stampLimb(g, 36, 22, 36, 28, 3.2, torso);
  stampEllipse(g, 24, 32, 6, 4.5, torso);
  stampEllipse(g, 48, 32, 6, 4.5, torso);
  stampEllipse(g, 36, 42, 11, 14, torso);
  stampEllipse(g, 36, 58, 9, 6, torso);

  stampLimb(g, 22, 34, 16, 48, 3.3, arms);
  stampLimb(g, 16, 48, 14, 60, 2.6, arms);
  stampEllipse(g, 13, 64, 3.2, 3.4, arms);
  stampLimb(g, 50, 34, 56, 48, 3.3, arms);
  stampLimb(g, 56, 48, 58, 60, 2.6, arms);
  stampEllipse(g, 59, 64, 3.2, 3.4, arms);

  stampLimb(g, 31, 62, 29, 82, 4.1, legs);
  stampEllipse(g, 29, 84, 3.4, 3.2, legs);
  stampLimb(g, 29, 86, 28, 104, 3.2, legs);
  stampEllipse(g, 28, 110, 5.2, 3.2, legs);
  stampLimb(g, 41, 62, 43, 82, 4.1, legs);
  stampEllipse(g, 43, 84, 3.4, 3.2, legs);
  stampLimb(g, 43, 86, 44, 104, 3.2, legs);
  stampEllipse(g, 45, 110, 5.2, 3.2, legs);

  const mark = (part, spots) => {
    if (part.bruise > 0 || part.pain > 0) {
      g.fillStyle = "#6a5428";
      for (const [x, y] of spots) {
        g.fillRect(x, y, 4, 3);
        g.fillStyle = "#8a7040";
        g.fillRect(x + 1, y, 2, 1);
        g.fillStyle = "#6a5428";
      }
    }
    if (part.cut > 0 || part.bleed > 0) {
      g.fillStyle = "#7a181e";
      for (const [x, y] of spots) {
        g.fillRect(x + 1, y - 3, 1, 7);
        g.fillRect(x - 1, y, 5, 1);
        g.fillStyle = "#a32828";
        g.fillRect(x + 2, y - 1, 1, 3);
        g.fillStyle = "#7a181e";
      }
      if (part.bleed > 0) {
        g.fillStyle = "#4c1014";
        g.fillRect(spots[0][0] + 1, spots[0][1] + 4, 1, 4);
      }
    }
    if (part.broken) {
      g.fillStyle = "#f0d2c4";
      const [x, y] = spots[0];
      g.fillRect(x - 1, y, 6, 1);
      g.fillRect(x + 2, y + 1, 1, 4);
      g.fillRect(x + 1, y + 3, 3, 1);
    }
  };
  mark(limbs.head, [[34, 12]]);
  mark(limbs.torso, [[34, 40], [38, 48]]);
  mark(limbs.arms, [[16, 46], [56, 46]]);
  mark(limbs.legs, [[29, 84], [43, 90]]);
  g.restore();
}

function cursorCanvas(draw) {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  draw(g);
  return c.toDataURL("image/png");
}

export function makeCursorUrls() {
  const aim = cursorCanvas((g) => {
    const p = (x, y, col = "#efe6d6") => { g.fillStyle = col; g.fillRect(x, y, 2, 2); };
    for (let i = 0; i < 5; i++) {
      p(14, 2 + i * 2, "#c9322e");
      p(14, 20 + i * 2, "#c9322e");
      p(2 + i * 2, 14, "#c9322e");
      p(20 + i * 2, 14, "#c9322e");
    }
    p(14, 14, "#f2f4f6");
    g.fillStyle = "#080a0d";
    g.fillRect(12, 12, 8, 2);
    g.fillRect(12, 18, 8, 2);
    g.fillRect(12, 12, 2, 8);
    g.fillRect(18, 12, 2, 8);
  });
  const hand = cursorCanvas((g) => {
    const p = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    p(8, 2, 4, 12, "#efe6d6");
    p(13, 6, 4, 10, "#e8ecef");
    p(18, 8, 4, 8, "#d8d2c4");
    p(23, 10, 3, 6, "#c8c2b4");
    p(6, 12, 20, 12, "#efe6d6");
    p(4, 16, 6, 8, "#e8ecef");
    p(8, 22, 16, 6, "#c8c2b4");
    p(8, 2, 4, 1, "#080a0d");
    p(6, 12, 1, 12, "#080a0d");
    p(25, 14, 1, 10, "#080a0d");
    p(8, 27, 16, 1, "#080a0d");
  });
  return { aim, hand };
}
