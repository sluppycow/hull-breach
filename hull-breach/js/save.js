const KEY = "hullbreach_save_v1";

export const GUNS = {
  pistol: {
    id: "pistol",
    name: "MK-4 SECURITY PISTOL",
    cost: 0,
    mag: 8,
    reserve: 16,
    damage: 22,
    rate: 0.42,
    spread: 0.035,
    reload: 1.45,
    recoil: 2.4,
    pellets: 1,
    range: 420,
    pierce: 1,
    kick: 1.6,
    weight: 1.4,
  },
  shotgun: {
    id: "shotgun",
    name: "BREACH 12G SHOTGUN",
    cost: 120,
    mag: 5,
    reserve: 10,
    damage: 12,
    rate: 0.95,
    spread: 0.2,
    reload: 2.35,
    recoil: 6.2,
    pellets: 7,
    range: 240,
    pierce: 1,
    kick: 3.4,
    weight: 3.6,
  },
  smg: {
    id: "smg",
    name: "PLASMA CUTTER",
    cost: 180,
    mag: 24,
    reserve: 48,
    damage: 11,
    rate: 0.1,
    spread: 0.08,
    reload: 1.75,
    recoil: 1.5,
    pellets: 1,
    range: 340,
    pierce: 1,
    kick: 1.1,
    weight: 2.8,
  },
  carbine: {
    id: "carbine",
    name: "ASSAULT CARBINE",
    cost: 260,
    mag: 20,
    reserve: 40,
    damage: 16,
    rate: 0.14,
    spread: 0.045,
    reload: 1.95,
    recoil: 2.2,
    pellets: 1,
    range: 460,
    pierce: 1,
    kick: 1.8,
    weight: 3.2,
  },
  rail: {
    id: "rail",
    name: "PULSE RIFLE",
    cost: 400,
    mag: 3,
    reserve: 6,
    damage: 78,
    rate: 1.2,
    spread: 0.012,
    reload: 2.55,
    recoil: 7.4,
    pellets: 1,
    range: 560,
    pierce: 3,
    kick: 4.2,
    weight: 4.4,
  },
};

export const UPGRADES = [
  { id: "lamp", name: "FLASHLIGHT BEAM", desc: "Longer throw and a slightly wider cone." },
  { id: "armor", name: "SUIT ARMOR", desc: "Raises maximum suit integrity." },
  { id: "handling", name: "WEAPON HANDLING", desc: "Faster reloads and steadier recovery." },
  { id: "power", name: "FIREPOWER", desc: "Heavier hits from every issued weapon." },
  { id: "meds", name: "MEDKIT CAPACITY", desc: "Carry more field dressings." },
];

export const SUITS = [
  { id: "grey", name: "EVA KHAKI", cost: 0 },
  { id: "orange", name: "EVA SAFETY ORANGE", cost: 60 },
  { id: "hazmat", name: "HAZMAT YELLOW", cost: 60 },
  { id: "black", name: "DEEP-SPACE BLACK", cost: 80 },
  { id: "bio", name: "BIO-WHITE", cost: 80 },
];

export const VISORS = [
  { id: "amber", name: "AMBER", cost: 0 },
  { id: "red", name: "TACTICAL RED", cost: 40 },
  { id: "nvg", name: "GREEN NVG", cost: 50 },
  { id: "gold", name: "POLARIZED GOLD", cost: 50 },
];

export const LAMPS = [
  { id: "white", name: "COLD WHITE", cost: 0 },
  { id: "amber", name: "SODIUM AMBER", cost: 35 },
  { id: "red", name: "EMERGENCY RED", cost: 35 },
  { id: "green", name: "NVG GREEN", cost: 45 },
];

export const SMOKE_TINTS = [
  { id: "grey", name: "DEFAULT GREY", color: "#bab6ac" },
  { id: "white", name: "WHITE", color: "#f4f1ea" },
  { id: "black", name: "BLACK", color: "#2a2826" },
  { id: "red", name: "RED", color: "#e05048" },
  { id: "orange", name: "ORANGE", color: "#e89040" },
  { id: "yellow", name: "YELLOW", color: "#e0d050" },
  { id: "green", name: "GREEN", color: "#48c868" },
  { id: "cyan", name: "CYAN", color: "#40c8d0" },
  { id: "blue", name: "BLUE", color: "#5088e8" },
  { id: "purple", name: "PURPLE", color: "#a868e0" },
  { id: "pink", name: "PINK", color: "#e878b0" },
  { id: "rainbow", name: "RAINBOW", color: "#f4f1ea" },
];

export const SMOKE_RAINBOW = ["#f4f1ea", "#e05048", "#e89040", "#e0d050", "#48c868", "#40c8d0", "#5088e8", "#a868e0", "#e878b0"];

export function smokeColor(id, time = 0, salt = 0) {
  if (id === "rainbow") return SMOKE_RAINBOW[Math.abs(Math.floor(time * 7 + salt)) % SMOKE_RAINBOW.length];
  const hit = SMOKE_TINTS.find((tint) => tint.id === id);
  return (hit && hit.color) || SMOKE_TINTS[0].color;
}

export function defaultSave() {
  return {
    scrap: 0,
    owned: ["pistol"],
    equipped: "pistol",
    upgrades: { lamp: 0, armor: 0, handling: 0, power: 0, meds: 0 },
    ownedSuits: ["grey"],
    ownedVisors: ["amber"],
    ownedLamps: ["white"],
    suit: "grey",
    visor: "amber",
    lampTint: "white",
    gunSmoke: "grey",
    unlocked: [1],
    cleared: [],
    muted: false,
    seenHelp: false,
    settings: defaultSettings(),
  };
}

export function defaultSettings() {
  return {
    master: 0.8,
    music: 0.55,
    musicOn: true,
    sfx: 0.85,
    ambience: 0.7,
    quality: "low",
    brightness: 1,
    gamma: 1,
    shake: true,
    gore: "med",
    aimAssist: false,
    touchSize: 1,
    touchOpacity: 0.82,
    leftHand: false,
    laser: "green",
    hints: true,
    fps: false,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const data = { ...defaultSave(), ...JSON.parse(raw) };
    data.upgrades = { ...defaultSave().upgrades, ...(data.upgrades || {}) };
    data.settings = { ...defaultSettings(), ...(data.settings || {}) };
    if (!["low", "med", "high"].includes(data.settings.quality)) data.settings.quality = "low";
    if (!Array.isArray(data.owned) || !data.owned.includes("pistol")) data.owned = ["pistol", ...(data.owned || [])];
    if (!data.owned.includes(data.equipped)) data.equipped = "pistol";
    if (!SMOKE_TINTS.some((tint) => tint.id === data.gunSmoke)) data.gunSmoke = "grey";
    return data;
  } catch {
    return defaultSave();
  }
}

export function writeSave(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function upgradeCost(level) {
  return 45 + level * 40;
}
