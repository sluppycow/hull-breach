// Original dark-space phonk for Bungle Cruise.
// Every voice is synthesized in WebAudio. No samples, and no quoted melody.

export const PHONK_BPM = 142;
export const PHONK_BARS = 48;
export const PHONK_STEPS = PHONK_BARS * 16;

const STEP = 60 / PHONK_BPM / 4;
const LOOP = PHONK_STEPS * STEP;

const F1 = 43.65;
const AB1 = 51.91;
const BB1 = 58.27;
const C2 = 65.41;
const DB2 = 69.3;
const EB2 = 77.78;
const F2 = 87.31;

function midi(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

function sectionOf(bar) {
  if (bar < 4) return "intro";
  if (bar < 12) return "build";
  if (bar < 28) return "drop";
  if (bar < 36) return "break";
  return "return";
}

function driveCurve(amount) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount);
  }
  return curve;
}

function makeNoise(ctx, seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = white * 0.72 + brown * 3.2;
  }
  return buf;
}

export function createPhonkEngine(ctx, destination) {
  const noise = makeNoise(ctx, 1.6);
  const grit = driveCurve(4.6);
  const soft = driveCurve(2.1);
  const clip = driveCurve(1.15);

  const master = ctx.createGain();
  master.gain.value = 0.0001;
  const shaper = ctx.createWaveShaper();
  shaper.curve = clip;
  shaper.oversample = "2x";
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 14000;
  filter.Q.value = 0.65;

  const drumBus = ctx.createGain();
  const bassBus = ctx.createGain();
  const toneBus = ctx.createGain();
  const vinylBus = ctx.createGain();
  drumBus.gain.value = 1;
  bassBus.gain.value = 1;
  toneBus.gain.value = 1;
  vinylBus.gain.value = 0.038;

  const delayA = ctx.createDelay(0.8);
  const delayB = ctx.createDelay(1.1);
  delayA.delayTime.value = 0.19;
  delayB.delayTime.value = 0.31;
  const fbA = ctx.createGain();
  const fbB = ctx.createGain();
  fbA.gain.value = 0.32;
  fbB.gain.value = 0.24;
  const wet = ctx.createGain();
  wet.gain.value = 0.26;
  const damp = ctx.createBiquadFilter();
  damp.type = "lowpass";
  damp.frequency.value = 2100;
  const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (panL) panL.pan.value = -0.42;
  if (panR) panR.pan.value = 0.46;

  drumBus.connect(filter);
  bassBus.connect(filter);
  toneBus.connect(filter);
  vinylBus.connect(filter);
  toneBus.connect(delayA);
  delayA.connect(fbA);
  fbA.connect(delayA);
  delayA.connect(damp);
  toneBus.connect(delayB);
  delayB.connect(fbB);
  fbB.connect(delayB);
  delayB.connect(damp);
  if (panL && panR) {
    damp.connect(panL);
    damp.connect(panR);
    panL.connect(wet);
    panR.connect(wet);
  } else {
    damp.connect(wet);
  }
  wet.connect(filter);
  filter.connect(shaper);
  shaper.connect(master);
  master.connect(destination);

  let vinyl = null;
  let step = 0;
  let nextTime = 0;
  let timer = 0;
  let running = false;
  let mode = "menu";
  let heat = 0;
  let enabled = true;

  function route(node, bus, pan) {
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node.connect(p);
      p.connect(bus);
    } else {
      node.connect(bus);
    }
  }

  function env(time, peak, attack, release) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + attack + release);
    return g;
  }

  function kick(time, vel) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(168, time);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.11);
    const body = ctx.createOscillator();
    body.type = "sine";
    body.frequency.setValueAtTime(52, time);
    const g = env(time, 0.95 * vel, 0.003, 0.24);
    const bg = env(time, 0.42 * vel, 0.004, 0.18);
    const click = ctx.createOscillator();
    click.type = "square";
    click.frequency.setValueAtTime(210, time);
    const cg = env(time, 0.07 * vel, 0.001, 0.018);
    osc.connect(g);
    body.connect(bg);
    click.connect(cg);
    g.connect(drumBus);
    bg.connect(drumBus);
    cg.connect(drumBus);
    osc.start(time);
    body.start(time);
    click.start(time);
    osc.stop(time + 0.28);
    body.stop(time + 0.22);
    click.stop(time + 0.03);
  }

  function clap(time, vel) {
    for (let i = 0; i < 3; i++) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1180 + i * 220;
      bp.Q.value = 0.7;
      const g = env(time + i * 0.011, 0.34 * vel, 0.0015, 0.12);
      src.connect(bp);
      bp.connect(g);
      route(g, drumBus, i === 1 ? 0.12 : -0.08);
      src.start(time + i * 0.011);
      src.stop(time + 0.18);
    }
    const snap = ctx.createOscillator();
    snap.type = "triangle";
    snap.frequency.setValueAtTime(196, time);
    snap.frequency.exponentialRampToValueAtTime(92, time + 0.06);
    const sg = env(time, 0.16 * vel, 0.001, 0.055);
    snap.connect(sg);
    sg.connect(drumBus);
    snap.start(time);
    snap.stop(time + 0.08);
  }

  function hat(time, vel, open, pan) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = open ? 6400 : 8200;
    const g = env(time, (open ? 0.11 : 0.062) * vel, 0.001, open ? 0.1 : 0.026);
    src.connect(hp);
    hp.connect(g);
    route(g, drumBus, pan || 0);
    src.start(time);
    src.stop(time + (open ? 0.13 : 0.038));
  }

  function bass(time, freq, dur, slideTo, vel) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);
    const gritOsc = ctx.createOscillator();
    gritOsc.type = "sawtooth";
    gritOsc.frequency.setValueAtTime(freq, time);
    if (slideTo) {
      const dest = Math.max(28, slideTo);
      const slideAt = time + Math.min(dur * 0.62, 0.26);
      osc.frequency.exponentialRampToValueAtTime(dest, slideAt);
      gritOsc.frequency.exponentialRampToValueAtTime(dest, slideAt);
    }
    const shaperBass = ctx.createWaveShaper();
    shaperBass.curve = grit;
    shaperBass.oversample = "2x";
    const mix = ctx.createGain();
    mix.gain.value = 0.55;
    const g = env(time, 0.78 * vel, 0.006, dur);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(780, time);
    lp.frequency.exponentialRampToValueAtTime(240, time + dur);
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(freq, time);
    if (slideTo) sub.frequency.exponentialRampToValueAtTime(Math.max(28, slideTo), time + Math.min(dur * 0.62, 0.26));
    const subG = env(time, 0.34 * vel, 0.01, dur);
    osc.connect(shaperBass);
    gritOsc.connect(mix);
    mix.connect(shaperBass);
    shaperBass.connect(lp);
    lp.connect(g);
    g.connect(bassBus);
    sub.connect(subG);
    subG.connect(bassBus);
    osc.start(time);
    gritOsc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.05);
    gritOsc.stop(time + dur + 0.05);
    sub.stop(time + dur + 0.05);
  }

  function cowbell(time, freq, vel, pan) {
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = "square";
    o2.type = "square";
    o1.frequency.setValueAtTime(freq, time);
    o2.frequency.setValueAtTime(freq * 1.481, time);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = Math.min(1800, freq * 1.15);
    bp.Q.value = 1.7;
    const shaperBell = ctx.createWaveShaper();
    shaperBell.curve = soft;
    const g = env(time, 0.16 * vel, 0.0015, 0.11);
    o1.connect(bp);
    o2.connect(bp);
    bp.connect(shaperBell);
    shaperBell.connect(g);
    route(g, toneBus, pan || 0);
    o1.start(time);
    o2.start(time);
    o1.stop(time + 0.14);
    o2.stop(time + 0.14);
  }

  function pad(time, notes, dur, vel) {
    for (const n of notes) {
      for (const det of [-9, 7]) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(midi(n), time);
        osc.detune.setValueAtTime(det, time);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(320, time);
        lp.frequency.linearRampToValueAtTime(860, time + dur * 0.4);
        lp.frequency.linearRampToValueAtTime(300, time + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(0.034 * vel, time + 0.22);
        g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        osc.connect(lp);
        lp.connect(g);
        g.connect(toneBus);
        osc.start(time);
        osc.stop(time + dur + 0.05);
      }
    }
  }

  function lead(time, note, dur, vel) {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midi(note), time);
    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(midi(note) * 0.5, time);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1450;
    const g = env(time, 0.07 * vel, 0.03, dur);
    const g2 = env(time, 0.03 * vel, 0.04, dur);
    osc.connect(lp);
    lp.connect(g);
    osc2.connect(g2);
    g.connect(toneBus);
    g2.connect(toneBus);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  function riser(time, dur) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(400, time);
    bp.frequency.exponentialRampToValueAtTime(2800, time + dur);
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.08, time + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(toneBus);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  function crackle(time) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.value = 1600 + Math.random() * 2600;
    const g = env(time, 0.028, 0.001, 0.018);
    src.connect(hp);
    hp.connect(g);
    g.connect(vinylBus);
    src.start(time);
    src.stop(time + 0.028);
  }

  // Original hooks in F minor. Rests are 0. These are not quoted from any record.
  const HOOK_A = [77, 0, 80, 84, 0, 82, 80, 0, 77, 0, 75, 77, 0, 80, 84, 82];
  const HOOK_B = [84, 82, 0, 80, 0, 77, 75, 77, 0, 80, 82, 0, 84, 0, 80, 77];
  const HOOK_C = [80, 0, 84, 0, 87, 85, 84, 0, 82, 0, 80, 0, 77, 80, 82, 84];
  const BASS_DROP = [
    [F1, 0, 0, F1, 0, 0, AB1, 0, C2, 0, BB1, 0, AB1, 0, F1, 0],
    [F1, 0, EB2, 0, 0, DB2, 0, C2, 0, AB1, 0, BB1, 0, C2, 0, AB1],
    [F1, 0, 0, AB1, 0, F1, 0, 0, BB1, 0, C2, 0, EB2, 0, DB2, C2],
    [F2, 0, EB2, 0, DB2, 0, C2, 0, BB1, 0, AB1, 0, F1, 0, AB1, BB1],
  ];
  function hookFor(bar, section) {
    if (section === "return" && bar % 4 >= 2) return HOOK_C;
    return bar % 2 === 0 ? HOOK_A : HOOK_B;
  }

  function scheduleStep(index, time) {
    const bar = Math.floor(index / 16) % PHONK_BARS;
    const s = index % 16;
    const section = sectionOf(bar);
    const drop = section === "drop" || section === "return";
    const build = section === "build";
    const intro = section === "intro";
    const brk = section === "break";

    if (s === 0 && bar % 2 === 0) {
      const chord = brk ? [53, 56, 60, 61] : intro ? [53, 56, 60] : [53, 56, 60, 63];
      pad(time, chord, STEP * 30, intro || brk ? 0.85 : 1);
    }
    if ((intro || brk) && (s === 0 || s === 8)) {
      lead(time, s === 0 ? 72 : 68, STEP * 6, intro ? 0.9 : 0.75);
    }
    if (brk && s === 4 && bar % 2 === 1) lead(time, 73, STEP * 7, 0.7);
    if (drop && bar % 4 === 2 && s === 4) lead(time, 75, STEP * 4, 0.55);
    if (build && bar === 11 && s === 0) riser(time, STEP * 16);

    const hook = hookFor(bar, section);
    const bellOn = drop
      || (build && bar >= 8)
      || (brk && s % 2 === 0)
      || (intro && bar >= 2 && (s === 0 || s === 3 || s === 6 || s === 10 || s === 14));
    if (bellOn && hook[s]) {
      const pan = (s % 4 === 0 ? -0.18 : 0.16);
      cowbell(time, midi(hook[s]), drop ? 1 : 0.7, pan);
    }

    if (drop || build) {
      const line = BASS_DROP[bar % 4];
      if (line[s]) {
        let slide = 0;
        if (drop && s === 3) slide = line[6] || AB1;
        else if (drop && (s === 12 || s === 14)) slide = line[(s + 2) % 16] || F1;
        else if (build && s === 0) slide = AB1;
        const vel = drop ? 1 : 0.72;
        bass(time, line[s], STEP * (drop ? 2.6 : 1.9), slide, vel);
      }
    } else if ((intro || brk) && s === 0) {
      bass(time, F1, STEP * 7, brk ? DB2 : AB1, intro ? 0.55 : 0.62);
    }

    if (drop) {
      if (s === 0 || s === 6 || s === 10 || (bar % 2 === 1 && s === 14)) kick(time, s === 0 ? 1 : 0.84);
      if (s === 4 || s === 12) clap(time, 1);
      hat(time, s % 2 === 0 ? 0.92 : 0.55, false, s % 2 === 0 ? -0.22 : 0.24);
      if (s === 7 || s === 15) hat(time, 0.78, true, 0.3);
      if (s === 13) {
        hat(time + STEP * 0.33, 0.5, false, -0.1);
        hat(time + STEP * 0.66, 0.68, false, 0.12);
      }
      if (s === 15) {
        hat(time + STEP * 0.33, 0.62, false, 0.08);
        hat(time + STEP * 0.66, 0.8, false, -0.06);
      }
    } else if (build) {
      if (s === 0 || s === 8) kick(time, 0.88);
      if (bar >= 7 && (s === 4 || s === 12)) clap(time, 0.82);
      if (bar >= 6 ? true : s % 2 === 0) hat(time, bar >= 6 ? 0.62 : 0.48, false, s % 2 ? 0.18 : -0.16);
      if (bar >= 10 && s === 15) {
        hat(time + STEP * 0.33, 0.52, false, 0);
        hat(time + STEP * 0.66, 0.7, false, 0.1);
      }
    } else if (brk) {
      if (s === 0) kick(time, 0.58);
      if (s === 8) clap(time, 0.5);
      if (s % 4 === 0) hat(time, 0.38, true, 0.2);
    } else {
      if (bar >= 2 && s === 0) kick(time, 0.5);
      if (s % 4 === 2) hat(time, 0.3, false, -0.1);
    }

    if (index % 5 === 0) crackle(time + 0.012);
  }

  function applyMood() {
    if (!running) return;
    const now = ctx.currentTime;
    const explore = mode === "explore" || mode === "planet" || mode === "station";
    const combat = Math.max(0, Math.min(1, heat));
    const open = mode === "menu" || !explore ? 1 : 0.26 + combat * 0.74;
    const cutoff = 780 + open * 12200;
    filter.frequency.cancelScheduledValues(now);
    filter.frequency.setTargetAtTime(cutoff, now, 0.18);
    drumBus.gain.setTargetAtTime(0.38 + open * 0.62, now, 0.16);
    bassBus.gain.setTargetAtTime(0.58 + open * 0.42, now, 0.16);
    toneBus.gain.setTargetAtTime(0.68 + open * 0.32, now, 0.2);
    master.gain.setTargetAtTime(enabled ? 0.58 : 0.0001, now, 0.08);
  }

  function catchUp() {
    const now = ctx.currentTime;
    if (nextTime >= now - 0.02) return;
    const late = now - nextTime;
    const skip = Math.floor(late / STEP);
    if (skip <= 0) return;
    step = (step + skip) % PHONK_STEPS;
    nextTime += skip * STEP;
  }

  function tick() {
    if (!running || !enabled) return;
    catchUp();
    const horizon = ctx.currentTime + 0.22;
    let guard = 0;
    while (nextTime < horizon && guard < 32) {
      scheduleStep(step, nextTime);
      nextTime += STEP;
      step = (step + 1) % PHONK_STEPS;
      guard += 1;
    }
  }

  function startVinyl() {
    if (vinyl) return;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 700;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3800;
    src.connect(hp);
    hp.connect(lp);
    lp.connect(vinylBus);
    src.start();
    vinyl = src;
  }

  return {
    loopSeconds: LOOP,
    start() {
      if (running) return;
      running = true;
      step = 0;
      nextTime = ctx.currentTime + 0.06;
      startVinyl();
      applyMood();
      tick();
      if (!timer) timer = setInterval(tick, 25);
    },
    stop() {
      running = false;
      if (timer) clearInterval(timer);
      timer = 0;
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
    },
    setEnabled(v) {
      enabled = !!v;
      if (enabled && running) {
        nextTime = Math.max(nextTime, ctx.currentTime + 0.04);
        tick();
      }
      applyMood();
    },
    setMode(next) {
      mode = next || "menu";
      applyMood();
    },
    setHeat(v) {
      heat = Math.max(0, Math.min(1, v || 0));
      applyMood();
    },
    tick,
    scheduleAll(startAt, seconds) {
      const end = startAt + seconds;
      let t = startAt;
      let i = 0;
      const steps = Math.ceil(seconds / STEP) + 2;
      startVinyl();
      master.gain.setValueAtTime(0.58, startAt);
      filter.frequency.setValueAtTime(14000, startAt);
      while (i < steps && t < end) {
        scheduleStep(i % PHONK_STEPS, t);
        t += STEP;
        i += 1;
      }
    },
  };
}

export async function renderPhonkPreview(seconds = 36) {
  const rate = 44100;
  const length = Math.ceil(rate * seconds);
  const offline = new OfflineAudioContext(2, length, rate);
  const engine = createPhonkEngine(offline, offline.destination);
  engine.scheduleAll(0.02, seconds);
  const rendered = await offline.startRendering();
  const fade = Math.floor(rate * 0.35);
  for (let c = 0; c < rendered.numberOfChannels; c++) {
    const data = rendered.getChannelData(c);
    for (let i = 0; i < fade; i++) {
      const g = i / fade;
      data[data.length - fade + i] *= 1 - g;
    }
  }
  return rendered;
}

export function audioBufferToWav(buffer) {
  const channels = buffer.numberOfChannels;
  const rate = buffer.sampleRate;
  const frames = buffer.length;
  const bytes = frames * channels * 2;
  const out = new ArrayBuffer(44 + bytes);
  const view = new DataView(out);
  const write = (offset, text) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, bytes, true);
  let o = 44;
  const data = [];
  for (let c = 0; c < channels; c++) data.push(buffer.getChannelData(c));
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return out;
}
