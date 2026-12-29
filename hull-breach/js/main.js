import { createAudio } from "./audio.js";
import { loadSave, writeSave, defaultSave, defaultSettings, GUNS, UPGRADES, SUITS, VISORS, LAMPS, SMOKE_TINTS, SMOKE_RAINBOW, upgradeCost } from "./save.js";
import { DECKS, validateDecks } from "./maps.js";
import { drawGunIcon, drawSuitIcon } from "./art.js";
import { createGame } from "./game.js";

validateDecks();

const canvas = document.getElementById("view");
const audio = createAudio();
let save = loadSave();
if (!save.settings) save.settings = defaultSettings();
audio.setMuted(!!save.muted);
audio.setLevels(save.settings);

function persist() { writeSave(save); }

function applySettings() {
  const s = save.settings || defaultSettings();
  audio.setMuted(!!save.muted);
  audio.setLevels(s);
  document.documentElement.style.setProperty("--bright", String(s.brightness || 1));
  document.documentElement.style.setProperty("--gamma", String(s.gamma || 1));
  const lifted = Math.abs((s.brightness || 1) - 1) > 0.01 || Math.abs((s.gamma || 1) - 1) > 0.01;
  document.body.classList.toggle("lift-view", lifted);
  document.documentElement.style.setProperty("--touch-scale", String(s.touchSize || 1));
  document.documentElement.style.setProperty("--touch-opacity", String(s.touchOpacity || 0.82));
  document.body.classList.toggle("left-hand", !!s.leftHand);
}

function paintSmokeSwatch(canvas, id) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#0c0e11";
  g.fillRect(0, 0, canvas.width, canvas.height);
  if (id === "rainbow") {
    for (let i = 0; i < SMOKE_RAINBOW.length; i++) {
      g.fillStyle = SMOKE_RAINBOW[i];
      g.fillRect(1 + (i % 3) * 4, 1 + Math.floor(i / 3) * 4, 4, 4);
    }
    return;
  }
  const tint = SMOKE_TINTS.find((item) => item.id === id) || SMOKE_TINTS[0];
  g.fillStyle = tint.color;
  g.fillRect(2, 3, 8, 6);
  g.fillRect(5, 1, 6, 4);
  g.fillRect(1, 6, 4, 4);
  g.fillStyle = id === "black" ? "#4a4642" : "#ffffff";
  g.fillRect(4, 3, 2, 1);
}

function setGunSmoke(id) {
  if (!SMOKE_TINTS.some((tint) => tint.id === id)) return;
  save.gunSmoke = id;
  persist();
  audio.unlock();
  audio.ui();
  syncSmokeSwatches();
}

function syncSmokeSwatches() {
  const current = save.gunSmoke || "grey";
  document.querySelectorAll(".smoke-swatch").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.smoke === current);
    btn.setAttribute("aria-pressed", btn.dataset.smoke === current ? "true" : "false");
  });
}

function mountSmokeSwatches(root) {
  if (!root || root.childElementCount) return;
  for (const tint of SMOKE_TINTS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "smoke-swatch";
    btn.dataset.smoke = tint.id;
    btn.title = tint.name;
    btn.setAttribute("aria-label", "GUN SMOKE " + tint.name);
    const canvas = document.createElement("canvas");
    canvas.width = 13;
    canvas.height = 13;
    paintSmokeSwatch(canvas, tint.id);
    btn.appendChild(canvas);
    btn.addEventListener("click", () => setGunSmoke(tint.id));
    root.appendChild(btn);
  }
  syncSmokeSwatches();
}

function fillSettings() {
  const s = save.settings || defaultSettings();
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
  const check = (id, value) => { const el = document.getElementById(id); if (el) el.checked = !!value; };
  set("set-master", Math.round(s.master * 100));
  set("set-music", Math.round(s.music * 100));
  set("set-sfx", Math.round(s.sfx * 100));
  set("set-ambience", Math.round(s.ambience * 100));
  set("set-brightness", Math.round((s.brightness || 1) * 100));
  set("set-gamma", Math.round((s.gamma || 1) * 100));
  set("set-touch-size", Math.round((s.touchSize || 1) * 100));
  set("set-touch-opacity", Math.round((s.touchOpacity || 0.82) * 100));
  set("set-quality", s.quality || "low");
  set("set-gore", s.gore || "med");
  set("set-laser", s.laser || "green");
  check("set-music-on", s.musicOn !== false);
  check("set-shake", s.shake !== false);
  check("set-aim", !!s.aimAssist);
  check("set-left", !!s.leftHand);
  check("set-hints", s.hints !== false);
  check("set-fps", !!s.fps);
  refreshSettingsWidgets();
  syncSmokeSwatches();
}

function dressSettings() {
  const grid = document.getElementById("settings-grid");
  if (!grid || grid.dataset.dressed) return;
  grid.dataset.dressed = "1";
  grid.querySelectorAll('input[type="range"]').forEach((input) => {
    input.classList.add("native-hidden");
    const wrap = document.createElement("div");
    wrap.className = "px-slider";
    wrap.innerHTML = '<div class="px-track"><i class="px-fill"></i><b class="px-knob"></b></div><span class="px-val"></span>';
    input.after(wrap);
    const paint = () => {
      const min = Number(input.min);
      const max = Number(input.max);
      const t = (Number(input.value) - min) / Math.max(1, max - min);
      wrap.querySelector(".px-fill").style.width = `${Math.round(t * 100)}%`;
      wrap.querySelector(".px-knob").style.left = `${Math.round(t * 100)}%`;
      wrap.querySelector(".px-val").textContent = String(input.value);
    };
    const setFromX = (clientX) => {
      const rect = wrap.querySelector(".px-track").getBoundingClientRect();
      const t = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const min = Number(input.min);
      const max = Number(input.max);
      input.value = String(Math.round(min + t * (max - min)));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      paint();
    };
    wrap.addEventListener("pointerdown", (e) => {
      audio.unlock();
      audio.ui();
      wrap.setPointerCapture(e.pointerId);
      setFromX(e.clientX);
    });
    wrap.addEventListener("pointermove", (e) => {
      if (e.buttons) setFromX(e.clientX);
    });
    input.addEventListener("input", paint);
    paint();
    wrap._paint = paint;
  });
  grid.querySelectorAll("select").forEach((select) => {
    select.classList.add("native-hidden");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "px-select";
    const menu = document.createElement("div");
    menu.className = "px-menu";
    const sync = () => {
      btn.textContent = select.options[select.selectedIndex]?.textContent || select.value;
      menu.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.value === select.value));
    };
    [...select.options].forEach((opt) => {
      const item = document.createElement("button");
      item.type = "button";
      item.dataset.value = opt.value;
      item.textContent = opt.textContent;
      item.addEventListener("click", () => {
        select.value = opt.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        menu.classList.remove("open");
        sync();
        audio.ui();
      });
      menu.appendChild(item);
    });
    btn.addEventListener("click", () => {
      audio.unlock();
      audio.ui();
      menu.classList.toggle("open");
    });
    select.after(btn);
    btn.after(menu);
    select.addEventListener("change", sync);
    sync();
    btn._sync = sync;
  });
  grid.querySelectorAll('input[type="checkbox"]').forEach((input) => {
    input.classList.add("native-hidden");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "px-check";
    btn.setAttribute("aria-pressed", input.checked ? "true" : "false");
    const sync = () => {
      btn.classList.toggle("on", input.checked);
      btn.setAttribute("aria-pressed", input.checked ? "true" : "false");
    };
    btn.addEventListener("click", () => {
      input.checked = !input.checked;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      sync();
      audio.unlock();
      audio.ui();
    });
    input.addEventListener("change", sync);
    input.after(btn);
    sync();
    btn._sync = sync;
  });
}

function refreshSettingsWidgets() {
  document.querySelectorAll(".px-slider").forEach((el) => el._paint && el._paint());
  document.querySelectorAll(".px-select").forEach((el) => el._sync && el._sync());
  document.querySelectorAll(".px-check").forEach((el) => el._sync && el._sync());
}

function bindSettings() {
  const num = (id, key, scale) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      save.settings[key] = Number(el.value) / scale;
      persist();
      applySettings();
    });
  };
  num("set-master", "master", 100);
  num("set-music", "music", 100);
  num("set-sfx", "sfx", 100);
  num("set-ambience", "ambience", 100);
  num("set-brightness", "brightness", 100);
  num("set-gamma", "gamma", 100);
  num("set-touch-size", "touchSize", 100);
  num("set-touch-opacity", "touchOpacity", 100);
  const pick = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", () => {
      save.settings[key] = el.value;
      persist();
      applySettings();
    });
  };
  pick("set-quality", "quality");
  pick("set-gore", "gore");
  pick("set-laser", "laser");
  const flag = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", () => {
      save.settings[key] = el.checked;
      persist();
      applySettings();
    });
  };
  flag("set-music-on", "musicOn");
  flag("set-shake", "shake");
  flag("set-aim", "aimAssist");
  flag("set-left", "leftHand");
  flag("set-hints", "hints");
  flag("set-fps", "fps");
  const reset = document.getElementById("btn-reset-save");
  if (reset) reset.addEventListener("click", () => {
    save = defaultSave();
    persist();
    applySettings();
    fillSettings();
    muteLabel();
    audio.ui();
  });
}

const game = createGame(canvas, audio, () => save, persist);

function muteLabel() {
  const text = save.muted ? "AUDIO OFF" : "AUDIO ON";
  document.getElementById("btn-mute").textContent = text;
  document.getElementById("btn-mute-pause").textContent = text;
  const settingsMute = document.getElementById("btn-mute-settings");
  if (settingsMute) settingsMute.textContent = text;
}

function toggleMute() {
  save.muted = !save.muted;
  audio.setMuted(save.muted);
  persist();
  muteLabel();
  audio.unlock();
  audio.ui();
}

function show(id) {
  ["screen-title", "screen-settings", "screen-decks", "screen-armory", "screen-pause", "screen-dead", "screen-clear"].forEach((s) => {
    document.getElementById(s).classList.toggle("hidden", s !== id);
  });
  const playing = game.getMode() === "play" && id !== "screen-armory" && id !== "screen-decks" && id !== "screen-title";
  document.getElementById("hud").classList.toggle("hidden", !playing);
  document.getElementById("btn-pause").classList.toggle("hidden", !playing);
}

function renderDecks() {
  const root = document.getElementById("deck-list");
  root.innerHTML = "";
  for (const deck of DECKS) {
    const open = save.unlocked.includes(deck.id);
    const cleared = save.cleared.includes(deck.id);
    const card = document.createElement("div");
    card.className = "deck-card" + (open ? "" : " locked");
    card.innerHTML = `<div><h3>${deck.name}</h3><p>${open ? deck.blurb : "Sealed until the previous deck is extracted."}</p><p>${cleared ? "CLEARED" : open ? "READY" : "LOCKED"}</p></div>`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card-btn";
    btn.textContent = open ? "DEPLOY" : "LOCKED";
    btn.disabled = !open;
    btn.addEventListener("click", () => {
      audio.unlock();
      audio.ui();
      game.startDeck(deck.id);
      syncTouch();
    });
    card.appendChild(btn);
    root.appendChild(card);
  }
}

let armoryTab = "guns";

function renderArmory() {
  document.getElementById("armory-scrap").textContent = "SCRAP " + save.scrap;
  const body = document.getElementById("armory-body");
  body.innerHTML = "";
  if (armoryTab === "guns") {
    for (const gun of Object.values(GUNS)) {
      const owned = save.owned.includes(gun.id);
      const row = document.createElement("div");
      row.className = "item";
      const c = document.createElement("canvas");
      c.width = 96; c.height = 56;
      drawGunIcon(c, gun.id);
      const info = document.createElement("div");
      info.innerHTML = `<h3>${gun.name}</h3><p>MAG ${gun.mag} · DMG ${gun.damage}${gun.pellets > 1 ? "x" + gun.pellets : ""} · RELOAD ${gun.reload.toFixed(2)}s</p><div class="meta">${owned ? (save.equipped === gun.id ? "EQUIPPED" : "OWNED") : gun.cost + " SCRAP"}</div>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card-btn" + (owned ? " owned" : "") + (save.equipped === gun.id ? " equipped" : "");
      btn.textContent = !owned ? "BUY" : save.equipped === gun.id ? "EQUIPPED" : "EQUIP";
      btn.addEventListener("click", () => {
        audio.unlock();
        if (!owned) {
          if (save.scrap < gun.cost) return;
          save.scrap -= gun.cost;
          save.owned.push(gun.id);
        }
        save.equipped = gun.id;
        persist();
        audio.ui();
        renderArmory();
      });
      row.append(c, info, btn);
      body.appendChild(row);
    }
  } else if (armoryTab === "upgrades") {
    for (const up of UPGRADES) {
      const lvl = save.upgrades[up.id] || 0;
      const row = document.createElement("div");
      row.className = "item";
      const c = document.createElement("canvas");
      c.width = 72; c.height = 40;
      const g = c.getContext("2d");
      g.fillStyle = "#0c0e11";
      g.fillRect(0, 0, 72, 40);
      g.fillStyle = "#8d4e34";
      for (let i = 0; i < 3; i++) g.fillRect(12 + i * 16, 16, 10, 8);
      g.fillStyle = "#c4a060";
      for (let i = 0; i < lvl; i++) g.fillRect(12 + i * 16, 16, 10, 8);
      const info = document.createElement("div");
      info.innerHTML = `<h3>${up.name}</h3><p>${up.desc}</p><div class="meta">LEVEL ${lvl} / 3</div>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card-btn";
      const cost = upgradeCost(lvl);
      btn.textContent = lvl >= 3 ? "MAX" : cost + " SCRAP";
      btn.disabled = lvl >= 3;
      btn.addEventListener("click", () => {
        if (lvl >= 3 || save.scrap < cost) return;
        save.scrap -= cost;
        save.upgrades[up.id] = lvl + 1;
        persist();
        audio.unlock();
        audio.ui();
        renderArmory();
      });
      row.append(c, info, btn);
      body.appendChild(row);
    }
  } else {
    const groups = [
      { title: "EVA SUIT", list: SUITS, owned: "ownedSuits", key: "suit" },
      { title: "VISOR TINT", list: VISORS, owned: "ownedVisors", key: "visor" },
      { title: "LAMP TINT", list: LAMPS, owned: "ownedLamps", key: "lampTint" },
    ];
    for (const group of groups) {
      const head = document.createElement("p");
      head.className = "fine";
      head.textContent = group.title;
      body.appendChild(head);
      for (const item of group.list) {
        const owned = save[group.owned].includes(item.id);
        const row = document.createElement("div");
        row.className = "item";
        const c = document.createElement("canvas");
        c.width = 96; c.height = 72;
        if (group.key === "suit") drawSuitIcon(c, item.id, save.visor);
        else if (group.key === "visor") drawSuitIcon(c, save.suit, item.id);
        else {
          const g = c.getContext("2d");
          g.fillStyle = "#0c0e11";
          g.fillRect(0, 0, c.width, c.height);
          drawSuitIcon(c, save.suit, save.visor);
          const col = item.id === "amber" ? "#e0b050" : item.id === "red" ? "#d05040" : item.id === "green" ? "#70d070" : "#e8e2d2";
          g.fillStyle = col;
          for (let x = 58; x <= 90; x++) {
            const t = (x - 58) / 32;
            const y0 = Math.round(28 - t * 12);
            const y1 = Math.round(28 + t * 12);
            g.fillRect(x, y0, 1, Math.max(1, y1 - y0));
          }
        }
        const info = document.createElement("div");
        info.innerHTML = `<h3>${item.name}</h3><p>Rendered on the suit, visor, or beam.</p><div class="meta">${owned ? (save[group.key] === item.id ? "WORN" : "OWNED") : item.cost + " SCRAP"}</div>`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "card-btn" + (owned ? " owned" : "");
        btn.textContent = !owned ? "BUY" : save[group.key] === item.id ? "WORN" : "WEAR";
        btn.addEventListener("click", () => {
          audio.unlock();
          if (!owned) {
            if (save.scrap < item.cost) return;
            save.scrap -= item.cost;
            save[group.owned].push(item.id);
          }
          save[group.key] = item.id;
          persist();
          audio.ui();
          renderArmory();
        });
        row.append(c, info, btn);
        body.appendChild(row);
      }
    }
    const pick = document.createElement("div");
    pick.className = "smoke-pick";
    pick.innerHTML = "<h3>GUN SMOKE</h3><p>Muzzle smoke color for every gun.</p>";
    const swatches = document.createElement("div");
    swatches.className = "smoke-swatches";
    pick.appendChild(swatches);
    body.appendChild(pick);
    mountSmokeSwatches(swatches);
  }
}

function syncTouch() {
  const touch = game.input.touch;
  document.getElementById("touch").classList.toggle("hidden", !(touch && game.getMode() === "play"));
}

function fitCanvas() {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  const phone = vw <= 960 && vh <= 520;
  // Integer CSS scale keeps every world pixel a hard square. Phones stay at 1x
  // so a 390px-tall view can still show the deck below, stairs, and a drop.
  let scale = 1;
  if (!phone && vw % 2 === 0 && vh % 2 === 0 && vw >= 960 && vh >= 540) scale = 2;
  const logicalW = Math.max(160, Math.round(vw / scale));
  const logicalH = Math.max(120, Math.round(vh / scale));
  canvas.style.width = (logicalW * scale) + "px";
  canvas.style.height = (logicalH * scale) + "px";
  canvas.style.left = Math.floor((vw - logicalW * scale) / 2) + "px";
  canvas.style.top = Math.floor((vh - logicalH * scale) / 2) + "px";
  canvas.style.right = "auto";
  canvas.style.bottom = "auto";
  game.resizeView(logicalW, logicalH);
}

function fitRotate() {
  const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 700;
  document.getElementById("rotate").classList.toggle("hidden", !portrait);
  fitCanvas();
}

document.getElementById("btn-deploy").addEventListener("click", () => {
  audio.unlock();
  audio.ui();
  renderDecks();
  show("screen-decks");
});
document.getElementById("btn-decks").addEventListener("click", () => {
  audio.unlock();
  renderDecks();
  show("screen-decks");
});
document.getElementById("btn-armory").addEventListener("click", () => {
  audio.unlock();
  audio.ui();
  renderArmory();
  show("screen-armory");
});
document.getElementById("btn-mute").addEventListener("click", toggleMute);
document.getElementById("btn-mute-pause").addEventListener("click", toggleMute);
document.getElementById("btn-mute-settings").addEventListener("click", toggleMute);
document.getElementById("btn-settings").addEventListener("click", () => {
  audio.unlock();
  audio.ui();
  fillSettings();
  show("screen-settings");
});
document.getElementById("btn-resume").addEventListener("click", () => game.setPaused(false));
document.getElementById("btn-abort").addEventListener("click", () => game.showMenu());
document.getElementById("btn-retry").addEventListener("click", () => {
  audio.unlock();
  game.startDeck(game.getDeck ? game.getDeck() : lastDeck);
});
document.getElementById("btn-dead-menu").addEventListener("click", () => game.showMenu());
document.getElementById("btn-clear-menu").addEventListener("click", () => game.showMenu());
document.getElementById("btn-pause").addEventListener("click", () => game.setPaused(true));

document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.addEventListener("click", () => {
    game.showMenu();
    show("screen-title");
  });
});
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    armoryTab = tab.dataset.tab;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t === tab));
    renderArmory();
  });
});

// fix retry to remember deck
let lastDeck = 1;
const origStart = game.startDeck.bind(game);
game.startDeck = (id, showcase) => {
  lastDeck = id || lastDeck;
  origStart(lastDeck, showcase);
  syncTouch();
};
document.getElementById("btn-retry").onclick = () => {
  audio.unlock();
  game.startDeck(game.getDeck ? game.getDeck() : lastDeck);
};

window.addEventListener("resize", () => {
  fitRotate();
  syncTouch();
});
window.addEventListener("orientationchange", fitRotate);

// seamless control switching
window.addEventListener("pointerdown", (e) => {
  audio.unlock();
  if (e.pointerType === "touch") game.setTouch(true);
  if (e.pointerType === "mouse") game.setTouch(false);
  syncTouch();
});

dressSettings();
bindSettings();
mountSmokeSwatches(document.getElementById("set-smoke"));
applySettings();
fillSettings();
document.querySelectorAll(".menu-btn").forEach((btn) => {
  btn.addEventListener("pointerenter", () => {
    audio.unlock();
    audio.ui();
  });
});
muteLabel();
fitRotate();
fitCanvas();

window.__HULL = {
  renderPhonkPreview: async (seconds = 34) => {
    const music = await import("./music.js");
    const buffer = await music.renderPhonkPreview(seconds);
    const wav = music.audioBufferToWav(buffer);
    const bytes = new Uint8Array(wav);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  },
  game,
  getSave: () => save,
  setSave: (next) => { save = next; persist(); },
  startDeck: (id) => game.startDeck(id),
  stageShowcase: () => game.stageShowcase(),
  openBody: () => game.openBody(),
  getKit: () => game.getKit(),
  applySupply: (kind) => game.applySupply(kind),
  stageMedbay: () => game.stageMedbay(),
  stageBrute: () => game.stageBrute(),
  stageLineup: () => game.stageLineup(),
  stageCloseupSpecialist: () => game.stageCloseupSpecialist(),
  stageTraversal: (kind) => game.stageTraversal(kind),
  stageGrowth: () => game.stageGrowth(),
  stageClimb: (phase) => game.stageClimb(phase),
  stageReload: (phase) => game.stageReload(phase),
  nudge: (dir, jump) => game.nudge(dir, jump),
  releaseMove: () => game.releaseMove(),
  stageCloseupMonsters: () => game.stageCloseupMonsters(),
  stageCloseupNewMonsters: () => game.stageCloseupNewMonsters(),
  stageCloseupBackground: () => game.stageCloseupBackground(),
  setCloseup: (v) => game.setCloseup(v),
  resizeView: (w, h) => game.resizeView(w, h),
  poseAim: (angle) => game.poseAim(angle),
  stageKill: (type, at) => game.stageKill(type, at),
  setFullLight: (v) => game.setFullLight(v),
  openArmory: () => { renderArmory(); show("screen-armory"); },
  openDecks: () => { renderDecks(); show("screen-decks"); },
  menu: () => { game.showMenu(); show("screen-title"); },
  errors: [],
};

window.addEventListener("error", (e) => {
  window.__HULL.errors.push(String(e.message || e.error));
});
window.addEventListener("unhandledrejection", (e) => {
  window.__HULL.errors.push(String(e.reason));
});
