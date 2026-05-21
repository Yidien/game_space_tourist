import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import { BODY_TYPES, COLOR_RUIN } from '../core/Constants.js';

/**
 * RuinSystem — manages ruin interactions and puzzle state.
 * When near a ruin, player can enter it to solve a gravitational puzzle.
 * Currently: simplified interaction (orbit the ruin to "scan" it).
 */
export default class RuinSystem {
  constructor(scene, physics, anomalySignal) {
    this.scene = scene;
    this.physics = physics;
    this.anomalySignal = anomalySignal;

    this.ruinStates = [];     // { bodyIndex, scanned, activated, scanProgress }
    this.activeRuin = -1;     // Index in ruinStates

    this.graphics = scene.add.graphics();
    this.graphics.setDepth(7);

    // Interaction prompt
    this.promptText = scene.add.text(
      scene.cameras.main.width / 2, scene.cameras.main.height - 32,
      '',
      { fontFamily: 'monospace', fontSize: '13px', color: '#ff8844' }
    ).setOrigin(0.5).setScrollFactor(0).setDepth(100);

    // Scan overlay
    this.scanOverlay = scene.add.graphics();
    this.scanOverlay.setDepth(8);

    // Find all ruins and initialize states
    this._initRuinStates();
  }

  _initRuinStates() {
    this.ruinStates = [];
    for (let i = 0; i < this.physics.bodies.length; i++) {
      const body = this.physics.bodies[i];
      if (body.type === BODY_TYPES.RUIN) {
        this.ruinStates.push({
          bodyIndex: i,
          scanned: false,
          activated: false,
          scanProgress: 0,
        });
      }
    }
    GameState.totalRuins = this.ruinStates.length;
  }

  update(dt, time) {
    const ship = this.physics.ship;
    if (!ship) return;

    this.graphics.clear();
    this.scanOverlay.clear();
    this.isScanning = false;

    // Check if ship is orbiting a ruin
    const orbitingBody = ship.orbiting >= 0 ? this.physics.bodies[ship.orbiting] : null;
    const isOrbitingRuin = orbitingBody && orbitingBody.type === BODY_TYPES.RUIN;

    if (isOrbitingRuin) {
      // Find the ruin state
      const ruinState = this.ruinStates.find(r => r.bodyIndex === ship.orbiting);

      if (ruinState && !ruinState.scanned) {
        // Scanning in progress — start immediately on orbit, even during insertion
        this.isScanning = true;
        // Slower scan during insertion animation, normal speed after
        const scanRate = ship.inserting ? 0.15 : 0.3;
        ruinState.scanProgress += dt * scanRate;

        if (ruinState.scanProgress >= 1) {
          ruinState.scanned = true;
          ruinState.activated = true;
          GameState.discoverRuin();
          EventBus.emit('ruin:scanned', ship.orbiting);
        }

        // Draw scan overlay
        this._drawScanOverlay(ruinState, time);
        const insertingHint = ship.inserting ? ' (入轨中...)' : '';
        this.promptText.setText(`扫描中... ${Math.round(ruinState.scanProgress * 100)}%${insertingHint}`);
      } else if (ruinState && ruinState.scanned) {
        this.promptText.setText('遗迹已解析 — [SPACE] 离开轨道');
      }
    } else if (this.anomalySignal.isNearRuin()) {
      this.promptText.setText('[SPACE] 进入遗迹轨道以扫描');
    } else {
      this.promptText.setText('');
    }

    // Draw ruin enhancements
    this._drawRuinEffects(time);
  }

  _drawScanOverlay(ruinState, time) {
    const body = this.physics.bodies[ruinState.bodyIndex];
    const progress = ruinState.scanProgress;

    // Rotating scan rings
    const numRings = 3;
    for (let i = 0; i < numRings; i++) {
      const r = body.radius + 15 + i * 12;
      const angle = time * 0.003 * (i % 2 === 0 ? 1 : -1);
      const arcLen = Math.PI * 2 * progress;

      this.scanOverlay.lineStyle(1.5, COLOR_RUIN, 0.5);
      this.scanOverlay.beginPath();
      this.scanOverlay.arc(body.x, body.y, r, angle, angle + arcLen);
      this.scanOverlay.strokePath();
    }

    // Filling glow as scan completes
    this.scanOverlay.fillStyle(COLOR_RUIN, progress * 0.1);
    this.scanOverlay.fillCircle(body.x, body.y, body.radius + 30 * progress);
  }

  _drawRuinEffects(time) {
    for (const ruin of this.ruinStates) {
      const body = this.physics.bodies[ruin.bodyIndex];
      if (!body) continue;

      if (ruin.activated) {
        // Activated ruin — glowing geometric pattern
        const pulse = 1 + Math.sin(time * 0.003) * 0.15;

        // Rotating inner pattern
        const innerR = body.radius * 0.7;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + time * 0.001;
          const px = body.x + Math.cos(a) * innerR * pulse;
          const py = body.y + Math.sin(a) * innerR * pulse;
          this.graphics.fillStyle(COLOR_RUIN, 0.4);
          this.graphics.fillCircle(px, py, 2);
        }

        // Outer glow ring
        this.graphics.lineStyle(1, COLOR_RUIN, 0.3 + Math.sin(time * 0.004) * 0.1);
        this.graphics.strokeCircle(body.x, body.y, body.radius * 1.8);
      }
    }
  }

  getScannedCount() {
    return this.ruinStates.filter(r => r.scanned).length;
  }

  getTotalCount() {
    return this.ruinStates.length;
  }
}
