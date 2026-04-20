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

// Ambient is created directly in GameScene._createAmbient()
