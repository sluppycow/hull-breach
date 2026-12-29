const SFX_ROOT = new URL("../sfx/", import.meta.url);

const FILES = {
  gun_pistol: "gun_pistol.mp3",
  gun_pistol_b: "gun_pistol_b.mp3",
  gun_shotgun: "gun_shotgun.mp3",
  gun_rifle: "gun_rifle.mp3",
  gun_burst: "gun_burst.mp3",
  gun_click: "gun_click.mp3",
  shot_reload: "shot_reload.mp3",
  gun_plasma: "gun_plasma.mp3",
  gun_rail: "gun_rail.mp3",
  casing: "casing.mp3",
  foot_metal: "foot_metal.mp3",
  foot_dirt: "foot_dirt.mp3",
  latch: "latch.mp3",
  door: "door.mp3",
  hatch: "hatch.mp3",
  growl: "growl.mp3",
  growl_low: "growl_low.mp3",
  beast: "beast.mp3",
  monster: "monster.mp3",
  breath: "breath.mp3",
  whisper: "whisper.mp3",
  shriek: "shriek.mp3",
  scream: "scream.mp3",
  scream_m: "scream_m.mp3",
  bats: "bats.mp3",
  wet: "wet.mp3",
  amb_station: "amb_station.mp3",
  amb_wind: "amb_wind.mp3",
  amb_howl: "amb_howl.mp3",
  amb_night: "amb_night.mp3",
  amb_drone: "amb_drone.mp3",
  creak: "creak.mp3",
  groan: "groan.mp3",
  vent: "vent.mp3",
  computer: "computer.mp3",
  force: "force.mp3",
};

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let ambBus = null;
  let muted = false;
  let unlocked = false;
  let rumble = null;
  let heartTimer = 0;
  let clangTimer = 4;
  let beds = [];
  let scene = "menu";
  let loading = null;
  const buffers = {};
  const levels = { master: 0.8, music: 0.55, sfx: 0.85, ambience: 0.7 };

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    ambBus = ctx.createGain();
    musicBus.connect(master);
    sfxBus.connect(master);
    ambBus.connect(master);
    master.connect(ctx.destination);
    applyLevels();
    return ctx;
  }

  function applyLevels() {
    if (!master) return;
    const m = muted ? 0 : levels.master;
    master.gain.value = m;
    musicBus.gain.value = levels.music;
    sfxBus.gain.value = levels.sfx;
    ambBus.gain.value = levels.ambience;
  }

  function loadAll() {
    if (loading || !ctx) return loading;
    loading = Promise.all(Object.entries(FILES).map(async ([key, file]) => {
      try {
        const res = await fetch(new URL(file, SFX_ROOT));
        if (!res.ok) return;
        const raw = await res.arrayBuffer();
        buffers[key] = await ctx.decodeAudioData(raw.slice(0));
      } catch {
        buffers[key] = null;
      }
    }));
    return loading;
  }

  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === "suspended") c.resume();
    unlocked = true;
    loadAll()?.then(() => {
      if (!rumble) startRumble();
      setScene(scene);
    });
    if (!rumble) startRumble();
  }

  function envGain(bus, duration, peak = 0.2) {
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    g.connect(bus);
    return g;
  }

  function noiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startRumble() {
    if (!ctx || rumble) return;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = "sine";
    osc.frequency.value = 38;
    osc2.type = "triangle";
    osc2.frequency.value = 57;
    filter.type = "lowpass";
    filter.frequency.value = 90;
    g.gain.value = 0.045;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(ambBus);
    osc.start();
    osc2.start();
    rumble = { osc, osc2, g };
  }

  function tone(freq, dur, type, peak, slide, bus) {
    if (!unlocked || muted) return;
    ensure();
    const o = ctx.createOscillator();
    const g = envGain(bus || sfxBus, dur, peak);
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, ctx.currentTime + dur);
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  }

  function burst(dur, peak, freq, q = 0.8, bus) {
    if (!unlocked || muted) return;
    ensure();
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = envGain(bus || sfxBus, dur, peak);
    src.connect(filter);
    filter.connect(g);
    src.start();
  }

  function play(key, peak = 0.7, rate = 1, bus, pan = 0) {
    if (!unlocked || muted) return false;
    ensure();
    const buf = buffers[key];
    if (!buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = peak;
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(g);
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(panner);
      panner.connect(bus || sfxBus);
    } else g.connect(bus || sfxBus);
    src.start();
    return true;
  }

  function stopBeds() {
    for (const bed of beds) {
      try { bed.src.stop(); } catch { /* already stopped */ }
    }
    beds = [];
  }

  function loopBed(key, peak) {
    const buf = buffers[key];
    if (!buf || !ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = peak;
    src.connect(g);
    g.connect(ambBus);
    src.start();
    beds.push({ src, g, key });
  }

  function setScene(next) {
    scene = next || "menu";
    if (!unlocked || !ctx) return;
    const want = scene === "planet"
      ? [["amb_wind", 0.42], ["amb_howl", 0.18], ["amb_night", 0.16], ["amb_drone", 0.08]]
      : scene === "station"
        ? [["amb_station", 0.38], ["amb_drone", 0.16]]
        : [["amb_drone", 0.22], ["amb_station", 0.12]];
    const keys = want.map((w) => w[0]).join(",");
    if (beds.map((b) => b.key).join(",") === keys) return;
    stopBeds();
    for (const [key, peak] of want) loopBed(key, peak);
  }

  function nearGain(dist, base) {
    return Math.max(0.02, base * (1 - Math.min(1, dist / 520)));
  }

  return {
    unlock,
    isUnlocked: () => unlocked,
    setMuted(v) {
      muted = v;
      applyLevels();
    },
    isMuted: () => muted,
    setLevels(next) {
      if (!next) return;
      for (const k of ["master", "music", "sfx", "ambience"]) {
        if (typeof next[k] === "number") levels[k] = Math.max(0, Math.min(1, next[k]));
      }
      applyLevels();
    },
    setScene,
    footstep(metal = true, heavy = false) {
      const key = metal ? "foot_metal" : "foot_dirt";
      if (!play(key, heavy ? 0.55 : 0.34, heavy ? 0.86 : 0.96 + Math.random() * 0.08)) {
        burst(heavy ? 0.09 : 0.06, heavy ? 0.16 : 0.09, metal ? 180 : 140, 0.7);
      }
    },
    gun(kind) {
      const rate = 0.96 + Math.random() * 0.08;
      if (kind === "shotgun") {
        if (!play("gun_shotgun", 0.95, rate)) burst(0.22, 0.38, 420, 0.5);
        play("gun_click", 0.22, 0.8);
      } else if (kind === "smg") {
        if (!play("gun_plasma", 0.55, rate)) burst(0.07, 0.18, 900, 0.8);
        play("gun_click", 0.12, 1.3);
      } else if (kind === "carbine") {
        if (!play("gun_rifle", 0.82, rate)) burst(0.1, 0.24, 700, 0.7);
        play("gun_burst", 0.18, 1.15);
      } else if (kind === "rail") {
        if (!play("gun_rail", 0.9, rate)) burst(0.28, 0.32, 1400, 1.2);
        play("force", 0.28, 0.7);
      } else if (!play(Math.random() < 0.5 ? "gun_pistol" : "gun_pistol_b", 0.78, rate)) {
        burst(0.12, 0.26, 640, 0.7);
      }
    },
    dry() {
      if (!play("gun_click", 0.35, 1.4)) tone(180, 0.04, "square", 0.04);
    },
    casing() {
      if (!play("casing", 0.28, 0.9 + Math.random() * 0.3)) tone(880 + Math.random() * 200, 0.05, "triangle", 0.025, 420);
    },
    wetBreath(dist) {
      const near = nearGain(dist, 0.7);
      if (!play("breath", near, 0.92, sfxBus, 0)) {
        burst(0.46, near * 0.12, 170, 0.32);
      }
      play("wet", near * 0.45, 0.8);
    },
    ventScrape(dist) {
      const near = nearGain(dist, 0.55);
      if (!play("vent", near, 1.4)) burst(0.3, near * 0.12, 2400, 3.4);
    },
    sting() {
      if (!play("scream", 0.28, 0.7, ambBus)) {
        tone(36, 0.72, "sawtooth", 0.14, 20);
      }
    },
    stalk(kind, dist) {
      const near = nearGain(dist, 0.62);
      if (kind === "stalker") {
        if (!play("whisper", near, 1.05)) tone(360, 0.16, "sawtooth", near, 140);
      } else if (kind === "brute") {
        if (!play("growl_low", near, 0.78)) tone(48, 0.22, "sawtooth", near + 0.02, 32);
      } else if (kind === "hound") {
        if (!play("growl", near, 1.15)) tone(120, 0.18, "sawtooth", near, 60);
      } else if (kind === "leech") {
        if (!play("wet", near, 0.7)) tone(180, 0.16, "sawtooth", near, 80);
      } else if (kind === "splitjaw" || kind === "spire") {
        if (!play("shriek", near * 0.8, 0.9)) tone(220, 0.2, "sawtooth", near, 90);
      } else if (kind === "crawler") {
        if (!play("bats", near * 0.7, 0.85)) tone(300, 0.16, "sawtooth", near, 140);
      } else if (!play("monster", near, 0.85)) tone(120, 0.18, "sawtooth", near, 60);
    },
    reload(stage, gun) {
      if (gun === "shotgun") {
        if (stage === 0) play("shot_reload", 0.55, 1.05) || burst(0.08, 0.1, 700, 1);
        else if (stage === 1) play("latch", 0.4, 0.9) || tone(240, 0.06, "square", 0.04, 160);
        else play("gun_click", 0.4, 0.75) || burst(0.06, 0.1, 800, 1.1);
        return;
      }
      if (stage === 0) {
        if (!play("latch", 0.42, 1.15)) burst(0.05, 0.08, 1200, 1.4);
      } else if (stage === 1) {
        if (!play("gun_click", 0.38, 0.85)) tone(240, 0.06, "square", 0.04, 160);
      } else if (!play("hatch", 0.28, 1.35)) burst(0.06, 0.1, 800, 1.1);
    },
    door() {
      if (!play("door", 0.55, 1)) {
        burst(0.35, 0.12, 220, 0.6);
      }
      play("hatch", 0.4, 0.95);
    },
    pickup() { tone(520, 0.08, "triangle", 0.05, 740); },
    hurt() {
      if (!play("scream_m", 0.22, 1.3)) {
        burst(0.12, 0.16, 300, 0.6);
      }
    },
    rasp(kind) {
      if (kind === "stalker") {
        if (!play("whisper", 0.4, 1.2)) tone(420, 0.18, "sawtooth", 0.035, 180);
      } else if (kind === "brute") {
        if (!play("beast", 0.7, 0.8)) tone(55, 0.28, "sawtooth", 0.08, 36);
      } else if (kind === "hound") {
        if (!play("growl", 0.62, 1.25)) tone(140, 0.22, "sawtooth", 0.04, 70);
      } else if (kind === "splitjaw" || kind === "spire") {
        if (!play("shriek", 0.7, 1)) tone(260, 0.22, "sawtooth", 0.05, 80);
      } else if (kind === "leech") {
        if (!play("wet", 0.5, 0.65)) burst(0.18, 0.05, 500, 1.1);
      } else if (kind === "crawler") {
        if (!play("bats", 0.45, 0.7)) tone(180, 0.2, "sawtooth", 0.04, 90);
      } else if (!play("monster", 0.55, 1)) {
        tone(140, 0.22, "sawtooth", 0.04, 70);
      }
    },
    heartbeat() {
      tone(48, 0.09, "sine", 0.12, 36);
      setTimeout(() => tone(42, 0.08, "sine", 0.08, 30), 140);
    },
    breath() {
      if (!play("breath", 0.18, 1.15)) burst(0.28, 0.04, 600, 0.4);
    },
    clang() {
      const roll = Math.random();
      if (roll < 0.34) play("creak", 0.28, 0.85 + Math.random() * 0.2, ambBus);
      else if (roll < 0.62) play("groan", 0.26, 0.8, ambBus);
      else if (roll < 0.82) play("vent", 0.22, 0.9, ambBus);
      else if (scene === "planet") play(Math.random() < 0.5 ? "bats" : "growl", 0.2, 0.8, ambBus);
      else play(Math.random() < 0.5 ? "whisper" : "scream", 0.12, 0.65, ambBus);
      if (!buffers.creak) {
        tone(180 + Math.random() * 80, 0.4, "triangle", 0.03, 90, ambBus);
      }
    },
    ui() {
      if (!play("computer", 0.18, 1.4, musicBus)) tone(320, 0.05, "square", 0.03, 240, musicBus);
    },
    mantle() {
      play("foot_metal", 0.3, 0.7);
      play("latch", 0.2, 0.7);
    },
    update(dt, lowHp, playing, nextScene) {
      if (nextScene) setScene(nextScene);
      if (!unlocked || muted) return;
      if (!playing && scene !== "menu") setScene("menu");
      clangTimer -= dt;
      if (clangTimer <= 0) {
        clangTimer = (playing ? 4.5 : 6) + Math.random() * 7;
        this.clang();
      }
      if (playing && lowHp) {
        heartTimer -= dt;
        if (heartTimer <= 0) {
          heartTimer = 0.85;
          this.heartbeat();
        }
      } else heartTimer = 0;
    },
  };
}
