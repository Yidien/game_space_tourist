/**
 * ShipRenderer — draws the ship and its retrofit overlay.
 * Extracted from OrbitalSwitch for separation of concerns.
 */
import { COLOR_SHIP, RETROFIT_TYPES } from '../core/Constants.js';
import { getBodyColor } from '../core/MathUtils.js';

export default class ShipRenderer {
  constructor(scene) {
    this.scene = scene;
    this.gfx = scene.add.graphics();
    this.gfx.setDepth(5);
  }

  /**
   * Draw the ship (diamond in orbit, arrow in free flight) plus retrofit overlays.
   * @param {object} ship - physics ship object with x,y,vx,vy,orbiting,inserting,insertProgress
   * @param {string|null} equippedRetrofit - currently equipped retrofit type
   * @param {number} time - current time
   * @param {boolean} isInOrbit - whether ship is orbiting or inserting
   * @param {object} [selectedBody] - currently selected body (unused but kept for interface compatibility)
   */
  drawShip(ship, equippedRetrofit, time, isInOrbit, selectedBody) {
    this.gfx.clear();

    const x = ship.x;
    const y = ship.y;
    const equipped = equippedRetrofit;

    if (ship.orbiting >= 0 || ship.inserting) {
      // In orbit or inserting: diamond shape
      const size = ship.inserting ? 5 + ship.insertProgress * 2 : 6;
      this.gfx.fillStyle(COLOR_SHIP, 1);
      this.gfx.fillTriangle(
        x, y - size,
        x - size * 0.7, y + size * 0.5,
        x + size * 0.7, y + size * 0.5
      );

      // Glow
      const glowAlpha = ship.inserting ? 0.15 + ship.insertProgress * 0.2 : 0.3;
      this.gfx.fillStyle(COLOR_SHIP, glowAlpha);
      this.gfx.fillCircle(x, y, size * 1.8);

      // Retrofit overlay (orbit mode)
      this._drawRetrofitOverlay(x, y, size, time, equipped);

      // Insertion flash effect
      if (ship.inserting) {
        const flashAlpha = (1 - ship.insertProgress) * 0.3;
        this.gfx.lineStyle(1, COLOR_SHIP, flashAlpha);
        this.gfx.strokeCircle(x, y, 12 + ship.insertProgress * 8);
      }
    } else {
      // Free flight: arrow
      const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
      const angle = speed > 1 ? Math.atan2(ship.vy, ship.vx) : -Math.PI / 2;
      const size = 8;

      // Cargo retrofit: wider arrow
      const widthMult = (equipped === RETROFIT_TYPES.CARGO) ? 1.4 : 1.0;

      this.gfx.fillStyle(COLOR_SHIP, 1);
      this.gfx.fillTriangle(
        x + Math.cos(angle) * size,
        y + Math.sin(angle) * size,
        x + Math.cos(angle + 2.5) * size * 0.7 * widthMult,
        y + Math.sin(angle + 2.5) * size * 0.7 * widthMult,
        x + Math.cos(angle - 2.5) * size * 0.7 * widthMult,
        y + Math.sin(angle - 2.5) * size * 0.7 * widthMult
      );

      // Retrofit overlay (free flight)
      this._drawRetrofitOverlayFreeFlight(x, y, angle, size, time, equipped);

      // Velocity trail
      if (speed > 10) {
        const trailLen = Math.min(speed * 0.3, 30);
        this.gfx.lineStyle(1, COLOR_SHIP, 0.3);
        this.gfx.lineBetween(
          x, y,
          x - Math.cos(angle) * trailLen,
          y - Math.sin(angle) * trailLen
        );
      }

      // Glow during fast flight
      if (speed > 50) {
        this.gfx.fillStyle(COLOR_SHIP, 0.12);
        this.gfx.fillCircle(x, y, 8 + Math.sin(time * 0.01) * 2);
      }
    }
  }

  /**
   * Draw retrofit overlay in orbit/insertion mode.
   */
  _drawRetrofitOverlay(x, y, size, time, equipped) {
    if (!equipped) return;

    if (equipped === RETROFIT_TYPES.PROBE) {
      const probeLen = size * 2.5;
      const probeW = 2;
      this.gfx.lineStyle(probeW, 0xff8844, 0.9);
      this.gfx.lineBetween(x, y - size, x, y - size - probeLen);
      this.gfx.fillStyle(0xff8844, 0.8);
      this.gfx.fillCircle(x, y - size - probeLen, 2.5);
    } else if (equipped === RETROFIT_TYPES.WORMHOLE) {
      const ringR = size * 2;
      const ringPulse = 0.6 + Math.sin(time * 0.005) * 0.3;
      this.gfx.lineStyle(1.5, 0xaa44ff, ringPulse);
      const startA = time * 0.003;
      this.gfx.beginPath();
      this.gfx.arc(x, y, ringR, startA, startA + Math.PI * 1.6, false);
      this.gfx.strokePath();
      this.gfx.lineStyle(1, 0xaa44ff, ringPulse * 0.5);
      this.gfx.beginPath();
      this.gfx.arc(x, y, ringR * 0.7, -startA, -startA + Math.PI * 1.4, false);
      this.gfx.strokePath();
    } else if (equipped === RETROFIT_TYPES.CARGO) {
      const cargoW = size * 1.8;
      const cargoH = size * 0.6;
      this.gfx.fillStyle(0xccaa44, 0.6);
      this.gfx.fillRect(x - cargoW / 2, y + size * 0.3, cargoW, cargoH);
      this.gfx.lineStyle(1, 0xccaa44, 0.4);
      this.gfx.strokeRect(x - cargoW / 2, y + size * 0.3, cargoW, cargoH);
    }
  }

  /**
   * Draw retrofit overlay in free flight mode.
   */
  _drawRetrofitOverlayFreeFlight(x, y, angle, size, time, equipped) {
    if (!equipped) return;

    if (equipped === RETROFIT_TYPES.PROBE) {
      const probeLen = size * 2;
      const tipX = x + Math.cos(angle) * (size + probeLen);
      const tipY = y + Math.sin(angle) * (size + probeLen);
      this.gfx.lineStyle(2, 0xff8844, 0.8);
      this.gfx.lineBetween(
        x + Math.cos(angle) * size,
        y + Math.sin(angle) * size,
        tipX, tipY
      );
      this.gfx.fillStyle(0xff8844, 0.9);
      this.gfx.fillCircle(tipX, tipY, 2.5);
    } else if (equipped === RETROFIT_TYPES.WORMHOLE) {
      const ringR = size * 1.5;
      const ringPulse = 0.5 + Math.sin(time * 0.005) * 0.3;
      this.gfx.lineStyle(1.5, 0xaa44ff, ringPulse);
      const startA = time * 0.003;
      this.gfx.beginPath();
      this.gfx.arc(x, y, ringR, startA, startA + Math.PI * 1.6, false);
      this.gfx.strokePath();
    } else if (equipped === RETROFIT_TYPES.CARGO) {
      const backX = x - Math.cos(angle) * size * 0.5;
      const backY = y - Math.sin(angle) * size * 0.5;
      const perpAngle = angle + Math.PI / 2;
      const halfW = size * 0.8;
      this.gfx.fillStyle(0xccaa44, 0.5);
      this.gfx.fillRect(
        backX - Math.cos(perpAngle) * halfW,
        backY - Math.sin(perpAngle) * halfW,
        halfW * 2, size * 0.4
      );
    }
  }

  destroy() {
    if (this.gfx) {
      this.gfx.destroy();
      this.gfx = null;
    }
  }
}
