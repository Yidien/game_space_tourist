import EventBus from '../core/EventBus.js';
import { BODY_TYPES } from '../core/Constants.js';

/**
 * AnomalySignal — detects proximity to ruins and shows signal strength.
 * Like a metal detector: stronger signal = closer to ruin.
 */
export default class AnomalySignal {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.signalStrength = 0;       // 0..1
    this.nearestRuinIndex = -1;
    this.nearestRuinDist = Infinity;

    // Visual: pulsing signal ring around ship
    this.signalGraphics = scene.add.graphics();
    this.signalGraphics.setDepth(6);

    // Signal bar HUD
    this.signalBar = scene.add.graphics();
    this.signalBar.setScrollFactor(0);
    this.signalBar.setDepth(98);

    this.signalLabel = scene.add.text(14, 0, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#ff8844',
    });
    this.signalLabel.setScrollFactor(0);
    this.signalLabel.setDepth(98);

    this.maxRange = 400;  // Range at which signal starts
    this.lastDrawTime = 0;
  }

  update(time) {
    this._detectNearestRuin();
    this._updateSignalVisuals(time);
  }

  _detectNearestRuin() {
    const ship = this.physics.ship;
    if (!ship) return;

    let minDist = Infinity;
    let minIndex = -1;

    for (let i = 0; i < this.physics.bodies.length; i++) {
      const body = this.physics.bodies[i];
      if (body.type !== BODY_TYPES.RUIN) continue;

      const dist = this.physics.getDistanceToBody(i);
      if (dist < minDist) {
        minDist = dist;
        minIndex = i;
      }
    }

    this.nearestRuinIndex = minIndex;
    this.nearestRuinDist = minDist;

    // Signal strength: 0 at maxRange, 1 when very close
    if (minIndex >= 0) {
      this.signalStrength = Math.max(0, 1 - (minDist / this.maxRange));
    } else {
      this.signalStrength = 0;
    }
  }

  _updateSignalVisuals(time) {
    this.signalGraphics.clear();
    this.signalBar.clear();

    if (this.signalStrength < 0.01) {
      this.signalLabel.setText('');
      return;
    }

    const ship = this.physics.ship;
    const strength = this.signalStrength;
    const pulse = 1 + Math.sin(time * 0.008 * (1 + strength * 3)) * 0.3 * strength;

    // Signal rings around ship
    const numRings = Math.floor(strength * 4) + 1;
    for (let i = 1; i <= numRings; i++) {
      const r = 15 + i * 8 * pulse;
      const alpha = strength * 0.3 * (1 - i / (numRings + 1));
      this.signalGraphics.lineStyle(1, 0xff8844, alpha);
      this.signalGraphics.strokeCircle(ship.x, ship.y, r);
    }

    // Center glow
    this.signalGraphics.fillStyle(0xff8844, strength * 0.15);
    this.signalGraphics.fillCircle(ship.x, ship.y, 12);

    // Signal bar — below fuel
    const barX = 14;
    const barY = 84;
    const barW = 80;
    const barH = 4;

    // Background with border
    this.signalBar.fillStyle(0x1a0a00, 0.9);
    this.signalBar.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    this.signalBar.fillStyle(0x1a0a00, 0.8);
    this.signalBar.fillRect(barX, barY, barW, barH);

    const fillColor = strength > 0.7 ? 0xff4422 : 0xff8844;
    this.signalBar.fillStyle(fillColor, 0.9);
    this.signalBar.fillRect(barX, barY, barW * strength, barH);

    // Pulsing indicator at end of bar
    if (strength > 0.3) {
      this.signalBar.fillStyle(0xff8844, 0.5 + Math.sin(time * 0.01) * 0.3);
      this.signalBar.fillCircle(barX + barW * strength, barY + barH / 2, 4);
    }

    // Label with percentage
    const pct = Math.round(strength * 100);
    const label = strength > 0.7 ? `引力异常！非常接近！ ${pct}%`
      : strength > 0.3 ? `检测到引力异常... ${pct}%`
      : `微弱信号... ${pct}%`;
    this.signalLabel.setText(label);
    this.signalLabel.setX(barX + barW + 8);
    this.signalLabel.setY(barY - 2);
  }

  /**
   * Get current signal strength (0..1).
   */
  getStrength() {
    return this.signalStrength;
  }

  /**
   * Check if ship is close enough to interact with a ruin.
   */
  isNearRuin() {
    return this.signalStrength > 0.6;
  }
}
