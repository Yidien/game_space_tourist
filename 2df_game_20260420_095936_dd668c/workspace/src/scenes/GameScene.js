import Phaser from 'phaser';
import { SCENE_GAME, BODY_TYPES, MASS_STAR, MASS_PLANET, MASS_MOON, MASS_RUIN, FONT_SIZE_SMALL } from '../core/Constants.js';
import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import AudioManager from '../audio/AudioManager.js';
import '../audio/sfx.js';
import GravityPhysics from '../systems/GravityPhysics.js';
import ContourRenderer from '../systems/ContourRenderer.js';
import OrbitalSwitch from '../systems/OrbitalSwitch.js';
import AnomalySignal from '../systems/AnomalySignal.js';
import ProbeSystem from '../systems/ProbeSystem.js';
import RuinSystem from '../systems/RuinSystem.js';

/**
 * GameScene — main gameplay scene for Orbit Archaeologist.
 * Vertical slice: physics + contours + orbits + anomaly + probes + ruins.
 */
export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_GAME });
  }

  create() {
    GameState.reset();

    // Init audio on first interaction, then start ambient
    const initAudio = () => {
      AudioManager.init();
      const ctx = AudioManager.context;
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        this._createAmbient(ctx);
      }
    };
    this.input.once('pointerdown', initAudio);
    this.input.keyboard.once('keydown', initAudio);

    // Initialize physics engine
    this.physics_engine = new GravityPhysics();
    this._loadRegion(0);

    // Core systems
    this.contourRenderer = new ContourRenderer(this, this.physics_engine);
    this.orbitalSwitch = new OrbitalSwitch(this, this.physics_engine);

    // Vertical slice systems
    this.anomalySignal = new AnomalySignal(this, this.physics_engine);
    this.probeSystem = new ProbeSystem(this, this.physics_engine);
    this.ruinSystem = new RuinSystem(this, this.physics_engine, this.anomalySignal);

    // HUD
    this.hudText = this.add.text(10, 30, '', {
      fontFamily: 'monospace',
      fontSize: FONT_SIZE_SMALL,
      color: '#00ffcc',
      backgroundColor: '#0a0e1acc',
      padding: { x: 4, y: 2 },
    });
    this.hudText.setScrollFactor(0).setDepth(100);

    this.add.text(
      this.cameras.main.width / 2, 8,
      '轨道考古学家 — Orbit Archaeologist',
      { fontFamily: 'monospace', fontSize: '13px', color: '#00ffcc88' }
    ).setOrigin(0.5, 0).setScrollFactor(0).setDepth(100);

    this.add.text(
      this.cameras.main.width / 2, this.cameras.main.height - 8,
      'WASD 移动  SPACE 入轨·发射  ↑↓ 轨道层  E 探测器  滚轮缩放',
      { fontFamily: 'monospace', fontSize: '12px', color: '#ccddee' }
    ).setOrigin(0.5, 1).setScrollFactor(0).setDepth(100);

    this.notificationText = this.add.text(
      this.cameras.main.width / 2, 70, '',
      { fontFamily: 'monospace', fontSize: '16px', color: '#ffcc33' }
    ).setOrigin(0.5).setScrollFactor(0).setDepth(100).setAlpha(0);

    // Ruin counter HUD
    this.ruinCounter = this.add.text(
      this.cameras.main.width - 10, 10, '',
      { fontFamily: 'monospace', fontSize: '11px', color: '#ff8844' }
    ).setOrigin(1, 0).setScrollFactor(0).setDepth(100);

    // Camera
    this.cameras.main.setBackgroundColor(0x0a0e1a);

    // Mouse wheel zoom
    this.input.on('wheel', (_pointer, _go, _dx, dy) => {
      const cam = this.cameras.main;
      cam.setZoom(Phaser.Math.Clamp(cam.zoom - dy * 0.001, 0.2, 2.5));
    });

    // Event listeners — visuals + audio
    this._unsubOrbitStart = EventBus.on('ship:orbitStart', (idx) => {
      const body = this.physics_engine.bodies[idx];
      if (body) this._showNotification(`进入轨道: ${body.type}`);
      AudioManager.play('orbit_start');
    });

    this._unsubLaunched = EventBus.on('ship:launched', () => {
      this._showNotification('发射!');
      AudioManager.play('launch');
    });

    this._unsubOrbitSwitch = EventBus.on('orbit:levelSwitched', () => {
      AudioManager.play('orbit_switch');
    });

    this._unsubRuinScanned = EventBus.on('ruin:scanned', () => {
      this._showNotification('遗迹已解析！');
      AudioManager.play('ruin_complete');
    });

    this._unsubProbe = EventBus.on('probe:deployed', () => {
      AudioManager.play('probe_deploy');
    });
  }

  _loadRegion(regionIndex) {
    const regions = [
      {
        bodies: [
          { x: 0, y: 0, mass: MASS_STAR * 1.2, type: BODY_TYPES.STAR, radius: 32,
            orbitRadii: [55, 90, 130], id: 'star_main' },
          { x: 250, y: 30, mass: MASS_PLANET, type: BODY_TYPES.PLANET, radius: 14,
            orbitRadii: [28, 48], id: 'planet_1' },
          { x: 280, y: 30, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [15, 25], id: 'moon_1a' },
          { x: -200, y: 180, mass: MASS_PLANET * 1.5, type: BODY_TYPES.PLANET, radius: 16,
            orbitRadii: [32, 55, 80], id: 'planet_2' },
          { x: -160, y: 230, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 6,
            orbitRadii: [18, 30], id: 'moon_2a' },
          { x: 350, y: -250, mass: MASS_MOON * 0.8, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 28], id: 'asteroid_1' },
          { x: -350, y: -180, mass: MASS_RUIN, type: BODY_TYPES.RUIN, radius: 10,
            orbitRadii: [22, 38, 58], id: 'ruin_1' },
          { x: -310, y: -160, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'moon_ruin' },
          { x: 100, y: 400, mass: MASS_PLANET * 0.8, type: BODY_TYPES.PLANET, radius: 11,
            orbitRadii: [25, 45], id: 'planet_3' },
        ],
        shipStart: { x: 100, y: 80, vx: 0, vy: 0 },
      },
    ];

    const region = regions[regionIndex] || regions[0];
    this.physics_engine.init(region.bodies, region.shipStart);
    GameState.setRegion(regionIndex);
    GameState.totalRuins = region.bodies.filter(b => b.type === BODY_TYPES.RUIN).length;
  }

  update(time, delta) {
    if (GameState.isPaused) return;

    const dt = delta / 1000;

    // Update all systems
    this.physics_engine.update(dt);
    this.contourRenderer.update(time);
    this.orbitalSwitch.update(time, dt);
    this.anomalySignal.update(time);
    this.probeSystem.update(dt, time);
    this.ruinSystem.update(dt, time);

    // Anomaly pulse sound (throttled)
    const strength = this.anomalySignal.getStrength();
    if (strength > 0.1) {
      if (!this._lastAnomalySound || time - this._lastAnomalySound > 2000 / (1 + strength * 3)) {
        AudioManager.play('anomaly_pulse');
        this._lastAnomalySound = time;
      }
    }

    // Ruin scan sound (throttled)
    if (this.ruinSystem.isScanning && (!this._lastScanSound || time - this._lastScanSound > 1500)) {
      AudioManager.play('ruin_scan');
      this._lastScanSound = time;
    }

    // Camera
    this._updateCamera();

    // HUD
    this.hudText.setText(this.orbitalSwitch.getStatusText());
    const scanned = this.ruinSystem.getScannedCount();
    const total = this.ruinSystem.getTotalCount();
    this.ruinCounter.setText(`遗迹: ${scanned}/${total}`);
  }

  _updateCamera() {
    const ship = this.physics_engine.ship;
    if (!ship) return;
    const cam = this.cameras.main;
    const tx = ship.x - cam.width / (2 * cam.zoom);
    const ty = ship.y - cam.height / (2 * cam.zoom);
    cam.scrollX += (tx - cam.scrollX) * 0.08;
    cam.scrollY += (ty - cam.scrollY) * 0.08;
  }

  _showNotification(text) {
    this.notificationText.setText(text);
    this.notificationText.setAlpha(1);
    this.tweens.add({ targets: this.notificationText, alpha: 0, duration: 2000, ease: 'Power2' });
  }

  /**
   * EVE-style ambient: dark, minimal, slowly evolving.
   * Layers: deep drone + minor pad + sparse twinkles.
   */
  _createAmbient(ctx) {
    const master = ctx.createGain();
    const masterFilter = ctx.createBiquadFilter();
    master.gain.setValueAtTime(0.09, ctx.currentTime);
    masterFilter.type = 'lowpass';
    masterFilter.frequency.setValueAtTime(400, ctx.currentTime);
    master.connect(masterFilter);
    masterFilter.connect(ctx.destination);
    this._ambientMaster = master;

    // === Layer 1: Deep dark drone (D1 = 36.7Hz) ===
    const drone = ctx.createOscillator();
    const droneGain = ctx.createGain();
    const droneLp = ctx.createBiquadFilter();
    drone.type = 'sine';
    drone.frequency.setValueAtTime(36.7, ctx.currentTime);
    droneLp.type = 'lowpass';
    droneLp.frequency.setValueAtTime(55, ctx.currentTime);
    droneGain.gain.setValueAtTime(0.25, ctx.currentTime);
    drone.connect(droneLp);
    droneLp.connect(droneGain);
    droneGain.connect(master);
    drone.start();

    // === Layer 2: Minor pad — A3(220) + C4(261.6) + E4(329.6), very slow breathing ===
    const padChord = [220, 261.6, 329.6];
    padChord.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, ctx.currentTime);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(250, ctx.currentTime);
      g.gain.setValueAtTime(0.025, ctx.currentTime);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start();

      // Very slow LFO for organic breathing
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.008 + i * 0.002, ctx.currentTime);
      lfoG.gain.setValueAtTime(0.015, ctx.currentTime);
      lfo.connect(lfoG);
      lfoG.connect(g.gain);
      lfo.start();
    });

    // === Layer 3: Sparse high twinkle — very quiet, very infrequent ===
    const twinkleGain = ctx.createGain();
    const twinkleLp = ctx.createBiquadFilter();
    twinkleLp.type = 'lowpass';
    twinkleLp.frequency.setValueAtTime(1200, ctx.currentTime);
    twinkleGain.gain.setValueAtTime(0, ctx.currentTime);
    twinkleGain.connect(twinkleLp);
    twinkleLp.connect(master);

    // Schedule random twinkle notes — very soft, long intervals
    const twinkleNotes = [440, 523.3, 659.3];
    const scheduleTwinkle = () => {
      if (!this._ambientMaster) return;
      const hz = twinkleNotes[Math.floor(Math.random() * twinkleNotes.length)];
      const t = ctx.currentTime;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(400, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.006, t + 3);   // Very slow attack
      g.gain.exponentialRampToValueAtTime(0.001, t + 8); // Very long decay
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 9);

      // Next twinkle in 8-15 seconds
      const delay = 8000 + Math.random() * 7000;
      this._twinkleTimer = setTimeout(scheduleTwinkle, delay);
    };

    // Start twinkling after a short delay
    this._twinkleTimer = setTimeout(scheduleTwinkle, 2000);
  }

  shutdown() {
    if (this._unsubOrbitStart) this._unsubOrbitStart();
    if (this._unsubLaunched) this._unsubLaunched();
    if (this._unsubOrbitSwitch) this._unsubOrbitSwitch();
    if (this._unsubRuinScanned) this._unsubRuinScanned();
    if (this._unsubProbe) this._unsubProbe();
    if (this._twinkleTimer) clearTimeout(this._twinkleTimer);
    if (this._ambientMaster) {
      try {
        this._ambientMaster.gain.exponentialRampToValueAtTime(0.001, AudioManager.context.currentTime + 1);
      } catch (e) {}
    }
  }
}
