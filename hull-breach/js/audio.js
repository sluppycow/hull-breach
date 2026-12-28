export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let unlocked = false;
  let rumble = null;
  let heartTimer = 0;
  let clangTimer = 4;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === "suspended") c.resume();
    unlocked = true;
    if (!rumble) startRumble();
  }

  function envGain(duration, peak = 0.2) {
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    g.connect(master);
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
    g.connect(master);
    osc.start();
    osc2.start();
    rumble = { osc, osc2, g };
  }

  function tone(freq, dur, type, peak, slide) {
    if (!unlocked || muted) return;
    ensure();
    const o = ctx.createOscillator();
    const g = envGain(dur, peak);
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, ctx.currentTime + dur);
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  }

  function burst(dur, peak, freq, q = 0.8) {
    if (!unlocked || muted) return;
    ensure();
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = envGain(dur, peak);
    src.connect(filter);
    filter.connect(g);
    src.start();
  }

  return {
    unlock,
    isUnlocked: () => unlocked,
    setMuted(v) {
      muted = v;
      if (master) master.gain.value = muted ? 0 : 0.7;
    },
    isMuted: () => muted,
    footstep(metal = true, heavy = false) {
      burst(heavy ? 0.09 : 0.06, heavy ? 0.16 : 0.09, metal ? 180 : 140, 0.7);
      tone(heavy ? 70 : 90, 0.05, "square", 0.03, 40);
    },
    gun(kind) {
      if (kind === "shotgun") {
        burst(0.22, 0.38, 420, 0.5);
        tone(90, 0.18, "sawtooth", 0.12, 40);
      } else if (kind === "smg") {
        burst(0.07, 0.18, 900, 0.8);
        tone(220, 0.05, "square", 0.04, 80);
      } else if (kind === "carbine") {
        burst(0.1, 0.24, 700, 0.7);
        tone(140, 0.08, "sawtooth", 0.06, 60);
      } else if (kind === "rail") {
        burst(0.28, 0.32, 1400, 1.2);
        tone(180, 0.3, "sawtooth", 0.1, 50);
        tone(60, 0.25, "sine", 0.12, 30);
      } else {
        burst(0.12, 0.26, 640, 0.7);
        tone(160, 0.09, "square", 0.05, 70);
      }
    },
    dry() { tone(180, 0.04, "square", 0.04); },
    casing() { tone(880 + Math.random() * 200, 0.05, "triangle", 0.025, 420); },
    wetBreath(dist) {
      const near = Math.max(0.018, 0.085 - dist * 0.00045);
      burst(0.46, near, 170, 0.32);
      burst(0.24, near * 0.7, 460, 0.7);
      tone(54, 0.4, "sine", near * 0.75, 34);
    },
    ventScrape(dist) {
      const near = Math.max(0.014, 0.07 - dist * 0.0004);
      burst(0.3, near, 2400, 3.4);
      tone(980, 0.2, "sawtooth", near * 0.55, 240);
      tone(1480, 0.09, "square", near * 0.22, 420);
    },
    sting() {
      tone(36, 0.72, "sawtooth", 0.14, 20);
      tone(72, 0.52, "triangle", 0.07, 28);
      burst(0.42, 0.11, 110, 0.4);
    },
    stalk(kind, dist) {
      const near = Math.max(0.02, 0.08 - dist * 0.0005);
      if (kind === "stalker") tone(360, 0.16, "sawtooth", near, 140);
      else if (kind === "brute") tone(48, 0.22, "sawtooth", near + 0.02, 32);
      else tone(120, 0.18, "sawtooth", near, 60);
    },
    reload(stage) {
      if (stage === 0) burst(0.05, 0.08, 1200, 1.4);
      else if (stage === 1) tone(240, 0.06, "square", 0.04, 160);
      else burst(0.06, 0.1, 800, 1.1);
    },
    door() {
      burst(0.35, 0.12, 220, 0.6);
      tone(70, 0.4, "sawtooth", 0.05, 40);
    },
    pickup() { tone(520, 0.08, "triangle", 0.05, 740); },
    hurt() {
      burst(0.12, 0.16, 300, 0.6);
      tone(110, 0.12, "sawtooth", 0.06, 50);
    },
    rasp(kind) {
      if (kind === "stalker") {
        tone(420, 0.18, "sawtooth", 0.035, 180);
        burst(0.16, 0.05, 1800, 2);
      } else if (kind === "brute") {
        tone(55, 0.28, "sawtooth", 0.08, 36);
        burst(0.2, 0.08, 140, 0.5);
      } else {
        tone(140, 0.22, "sawtooth", 0.04, 70);
        burst(0.18, 0.05, 500, 1.1);
      }
    },
    heartbeat() {
      tone(48, 0.09, "sine", 0.12, 36);
      setTimeout(() => tone(42, 0.08, "sine", 0.08, 30), 140);
    },
    breath() { burst(0.28, 0.04, 600, 0.4); },
    clang() {
      tone(180 + Math.random() * 80, 0.4, "triangle", 0.03, 90);
      burst(0.2, 0.03, 900, 1.5);
    },
    ui() { tone(320, 0.05, "square", 0.03, 240); },
    update(dt, lowHp, playing) {
      if (!unlocked || muted || !playing) return;
      clangTimer -= dt;
      if (clangTimer <= 0) {
        clangTimer = 5 + Math.random() * 8;
        this.clang();
      }
      if (lowHp) {
        heartTimer -= dt;
        if (heartTimer <= 0) {
          heartTimer = 0.85;
          this.heartbeat();
        }
      } else heartTimer = 0;
    },
  };
}
