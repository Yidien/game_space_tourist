/**
 * sfx.js — Orbit Archaeologist procedural sound effects.
 * All sounds synthesized via Web Audio API, no external files needed.
 */
import AudioManager from './AudioManager.js';

// Helper: tone sweep
function tone(ctx, startHz, endHz, dur, type = 'sine', vol = 0.15) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(startHz, ctx.currentTime);
  if (endHz !== startHz) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(endHz, 20), ctx.currentTime + dur);
  }
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + dur + 0.01);
}

// Helper: pure sine tone with lowpass fade
function shimmer(ctx, hz, dur, vol = 0.1) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hz, ctx.currentTime);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(hz * 2, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(hz * 0.3, ctx.currentTime + dur);
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + dur + 0.01);
}

// === Entering orbit — warm low chord settling ===
AudioManager.register('orbit_start', (ctx) => {
  shimmer(ctx, 330, 1.2, 0.06);   // E4 — warm
  shimmer(ctx, 220, 1.5, 0.07);   // A3 — main tone
  setTimeout(() => shimmer(ctx, 165, 1.2, 0.05), 100);  // E3
  setTimeout(() => shimmer(ctx, 110, 1.8, 0.04), 200);  // A2 — deep anchor
});

// === Launching from orbit — gentle ascending swell ===
AudioManager.register('launch', (ctx) => {
  shimmer(ctx, 165, 0.6, 0.06);   // E3
  setTimeout(() => shimmer(ctx, 220, 0.8, 0.07), 80);   // A3
  setTimeout(() => shimmer(ctx, 330, 1.0, 0.05), 160);  // E4
  setTimeout(() => shimmer(ctx, 440, 1.2, 0.04), 240);  // A4 — soft tail
});

// === Switch orbit level — subtle click ===
AudioManager.register('orbit_switch', (ctx) => {
  tone(ctx, 600, 600, 0.04, 'sine', 0.10);
  tone(ctx, 900, 900, 0.03, 'sine', 0.06);
});

// === Probe deploy — mechanical click + sonar ping ===
AudioManager.register('probe_deploy', (ctx) => {
  tone(ctx, 1500, 800, 0.06, 'square', 0.08);
  setTimeout(() => tone(ctx, 2000, 2000, 0.4, 'sine', 0.06), 70);
});

// === Anomaly signal — low pulsing hum ===
AudioManager.register('anomaly_pulse', (ctx) => {
  tone(ctx, 80, 120, 0.5, 'sine', 0.10);
  tone(ctx, 160, 240, 0.4, 'triangle', 0.05);
});

// === Ruin scanning — deep resonant sweep ===
AudioManager.register('ruin_scan', (ctx) => {
  tone(ctx, 100, 300, 0.8, 'sine', 0.10);
  tone(ctx, 200, 600, 0.6, 'triangle', 0.05);
});

// === Ruin scanned complete — triumphant chord ===
AudioManager.register('ruin_complete', (ctx) => {
  tone(ctx, 440, 440, 0.15, 'sine', 0.12);
  setTimeout(() => tone(ctx, 554, 554, 0.15, 'sine', 0.10), 100);
  setTimeout(() => tone(ctx, 659, 659, 0.2, 'sine', 0.14), 200);
  setTimeout(() => tone(ctx, 880, 880, 0.3, 'triangle', 0.08), 300);
});

// === Generic UI click ===
AudioManager.register('click', (ctx) => tone(ctx, 800, 800, 0.03, 'sine', 0.08));

// === Emergency stop — short sharp brake sound ===
AudioManager.register('emerg_stop', (ctx) => {
  tone(ctx, 900, 200, 0.15, 'sawtooth', 0.15);
  setTimeout(() => tone(ctx, 200, 80, 0.1, 'square', 0.10), 50);
});

// === Airlock docking — hiss + clunk + pressurize ===
AudioManager.register('airlock', (ctx) => {
  // 气密嘶嘶声（白噪模拟）
  const bufferSize = ctx.sampleRate * 0.6;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.max(0, 1 - i / bufferSize);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(3000, ctx.currentTime);
  filter.Q.setValueAtTime(2, ctx.currentTime);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.18, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(ctx.currentTime);

  // 金属锁扣声（短促低频）
  tone(ctx, 180, 60, 0.08, 'square', 0.20);
  setTimeout(() => tone(ctx, 250, 100, 0.06, 'triangle', 0.15), 80);

  // 增压完成（上升和弦）
  setTimeout(() => {
    tone(ctx, 220, 220, 0.3, 'sine', 0.08);
    tone(ctx, 330, 330, 0.3, 'sine', 0.06);
  }, 250);
});

// Ambient is created directly in GameScene._createAmbient()

// === Signal detect — rising sweep (triangle) ===
AudioManager.register('signal_detect', (ctx) => {
  tone(ctx, 440, 660, 0.3, 'triangle', 0.10);
});

// === Signal scan complete — bright major chord ===
AudioManager.register('signal_scan_complete', (ctx) => {
  tone(ctx, 523, 523, 0.15, 'sine', 0.12);
  setTimeout(() => tone(ctx, 659, 659, 0.15, 'sine', 0.10), 100);
  setTimeout(() => tone(ctx, 784, 784, 0.25, 'sine', 0.14), 200);
});

// === Wormhole detect — low distorted sweep (sawtooth + lowpass) ===
AudioManager.register('wormhole_detect', (ctx) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(200, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.5);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(600, ctx.currentTime);
  gain.gain.setValueAtTime(0.10, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.51);
});

// === Wormhole enter — descending plunge ===
AudioManager.register('wormhole_enter', (ctx) => {
  tone(ctx, 800, 100, 0.4, 'sine', 0.12);
});

// === Wormhole exit — ascending rise ===
AudioManager.register('wormhole_exit', (ctx) => {
  tone(ctx, 100, 800, 0.4, 'sine', 0.12);
});

// === Wormhole edge hit — impact + noise burst ===
AudioManager.register('wormhole_edge_hit', (ctx) => {
  tone(ctx, 300, 100, 0.15, 'square', 0.15);
  // Noise burst
  const bufferSize = ctx.sampleRate * 0.1;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
  noise.connect(gain);
  gain.connect(ctx.destination);
  noise.start(ctx.currentTime);
});

// === Treasure collect — rising bright chord ===
AudioManager.register('treasure_collect', (ctx) => {
  tone(ctx, 523, 523, 0.12, 'triangle', 0.10);
  setTimeout(() => tone(ctx, 659, 659, 0.12, 'sine', 0.10), 80);
  setTimeout(() => tone(ctx, 784, 784, 0.15, 'sine', 0.12), 160);
  setTimeout(() => tone(ctx, 1047, 1047, 0.2, 'triangle', 0.08), 240);
});

// === Cargo accept — short confirmation chirp ===
AudioManager.register('cargo_accept', (ctx) => {
  tone(ctx, 440, 660, 0.15, 'sine', 0.10);
});

// === Cargo deliver — triumphant triple chord ===
AudioManager.register('cargo_deliver', (ctx) => {
  tone(ctx, 440, 440, 0.15, 'sine', 0.12);
  setTimeout(() => tone(ctx, 554, 554, 0.15, 'sine', 0.10), 120);
  setTimeout(() => tone(ctx, 659, 659, 0.2, 'sine', 0.14), 240);
  setTimeout(() => tone(ctx, 880, 880, 0.3, 'triangle', 0.08), 360);
});

// === Retrofit buy — low square + rising sine ===
AudioManager.register('retrofit_buy', (ctx) => {
  tone(ctx, 200, 150, 0.08, 'square', 0.12);
  setTimeout(() => tone(ctx, 330, 660, 0.25, 'sine', 0.08), 80);
});

// === Retrofit equip — dual tone switch ===
AudioManager.register('retrofit_equip', (ctx) => {
  tone(ctx, 600, 600, 0.08, 'sine', 0.10);
  setTimeout(() => tone(ctx, 900, 900, 0.08, 'sine', 0.10), 100);
});
