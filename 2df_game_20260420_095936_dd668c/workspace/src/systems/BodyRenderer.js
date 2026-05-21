/**
 * BodyRenderer — draws celestial bodies with their unique visual styles.
 * Extracted from OrbitalSwitch for separation of concerns.
 */
import {
  BODY_TYPES, COLOR_SHIP,
} from '../core/Constants.js';
import { wrapNear, getBodyColor } from '../core/MathUtils.js';

export default class BodyRenderer {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.bodyGraphics = [];

    // Create graphics objects for each existing body
    for (let i = 0; i < this.physics.bodies.length; i++) {
      const g = this.scene.add.graphics();
      g.setDepth(0);
      this.bodyGraphics.push(g);
    }
  }

  /**
   * Draw all celestial bodies.
   * @param {object} ship - physics ship object
   * @param {number} selectedIndex - currently selected body index
   * @param {number} time - current time
   */
  drawBodies(ship, selectedIndex, time) {
    const sx = ship.x, sy = ship.y;

    // Ensure bodyGraphics array is large enough (region jumps may add bodies)
    while (this.bodyGraphics.length < this.physics.bodies.length) {
      const g = this.scene.add.graphics();
      g.setDepth(0);
      this.bodyGraphics.push(g);
    }

    for (let i = 0; i < this.physics.bodies.length; i++) {
      const body = this.physics.bodies[i];
      const g = this.bodyGraphics[i];
      g.clear();

      // Wrapped position relative to ship
      const bx = wrapNear(body.x, sx);
      const by = wrapNear(body.y, sy);

      // Culling: skip if off screen
      const cam = this.scene.cameras.main;
      const margin = 200;
      const hw = cam.width / cam.zoom + margin;
      const hh = cam.height / cam.zoom + margin;
      if (Math.abs(bx - sx) > hw || Math.abs(by - sy) > hh) continue;

      const color = getBodyColor(body.type);
      const pulse = 1 + Math.sin(time * 0.003 + i) * 0.05;

      // Skip circle for star gate/trail -- they have custom shapes below
      const isCustomShape = body.type === BODY_TYPES.STAR_GATE || body.type === BODY_TYPES.STAR_TRAIL
        || body.type === BODY_TYPES.SPACE_STATION || body.type === BODY_TYPES.METEOR;

      if (!isCustomShape) {
        // Body fill
        g.fillStyle(color, 1);
        g.fillCircle(bx, by, body.radius * pulse);

        // Body outline (brighter for moons and asteroids)
        const outlineAlpha = (body.type === BODY_TYPES.MOON || body.type === BODY_TYPES.ASTEROID) ? 0.9 : 0.6;
        g.lineStyle(1.5, color, outlineAlpha);
        g.strokeCircle(bx, by, body.radius * pulse + 2);

        // Extra glow for moons/asteroids to make them more visible
        if (body.type === BODY_TYPES.MOON || body.type === BODY_TYPES.ASTEROID) {
          g.lineStyle(1, color, 0.15);
          g.strokeCircle(bx, by, body.radius * pulse + 6);
        }
      }

      // Glow for stars and ruins
      if (body.type === BODY_TYPES.STAR || body.type === BODY_TYPES.RUIN) {
        g.lineStyle(2, color, 0.15 + Math.sin(time * 0.002) * 0.05);
        g.strokeCircle(bx, by, body.radius * 1.5);
        g.lineStyle(1, color, 0.08);
        g.strokeCircle(bx, by, body.radius * 2);
      }

      // Star Trail -- Jump Gate (two spinning concentric rings with energy flow)
      if (body.type === BODY_TYPES.STAR_TRAIL) {
        const isOrbiting = (ship.orbiting === i);
        const thick = isOrbiting ? 2.5 : 1.5;
        const c = isOrbiting ? 0xcc88ff : 0xaa44ff;
        const a = isOrbiting ? 0.85 : 0.55;
        const outerR = 28;
        const innerR = 16;

        // Outer ring (slow spin)
        const outerAngle = time * 0.001;
        g.lineStyle(thick, c, a);
        g.beginPath();
        g.arc(bx, by, outerR, outerAngle, outerAngle + Math.PI * 1.7, false);
        g.strokePath();

        // Inner ring (faster, opposite spin)
        const innerAngle = -time * 0.002;
        g.lineStyle(thick * 0.8, c, a * 0.7);
        g.beginPath();
        g.arc(bx, by, innerR, innerAngle, innerAngle + Math.PI * 1.5, false);
        g.strokePath();

        // Energy segments between rings (spinning spokes)
        for (let s = 0; s < 6; s++) {
          const sa = time * 0.003 + s * (Math.PI / 3);
          const p = 0.3 + Math.sin(time * 0.005 + s * 1.1) * 0.3;
          g.lineStyle(1, c, a * p);
          g.lineBetween(
            bx + Math.cos(sa) * innerR, by + Math.sin(sa) * innerR,
            bx + Math.cos(sa) * outerR, by + Math.sin(sa) * outerR
          );
        }

        // Center vortex glow
        const vortexPulse = 0.8 + Math.sin(time * 0.006) * 0.2;
        g.fillStyle(c, 0.15 * vortexPulse);
        g.fillCircle(bx, by, innerR * 0.8);
        g.fillStyle(0xffffff, 0.1 * vortexPulse);
        g.fillCircle(bx, by, 5);

        // Orbital dots on outer ring
        for (let d = 0; d < 4; d++) {
          const da = time * 0.002 + d * (Math.PI / 2);
          g.fillStyle(0xffffff, 0.6);
          g.fillCircle(bx + Math.cos(da) * outerR, by + Math.sin(da) * outerR, 2);
        }
      }

      // Star Gate -- two bright white arcs facing each other
      if (body.type === BODY_TYPES.STAR_GATE) {
        const isOrbiting = (ship.orbiting === i);
        const thick = isOrbiting ? 3 : 2;
        const a = isOrbiting ? 0.8 : 0.6;
        const r = 18;
        const gap = 30;

        g.lineStyle(thick, 0xffffff, a);

        // Top arc -- opening downward
        g.beginPath();
        g.arc(bx, by - gap, r, Math.PI, 0, false);
        g.strokePath();

        // Bottom arc -- opening upward
        g.beginPath();
        g.arc(bx, by + gap, r, 0, Math.PI, false);
        g.strokePath();
      }

      // Space Station -- diamond shape with antenna lines
      if (body.type === BODY_TYPES.SPACE_STATION) {
        const isOrbiting = (ship.orbiting === i);
        const thick = isOrbiting ? 2 : 1.5;
        const c = 0x00ccaa;
        const a = isOrbiting ? 0.9 : 0.65;
        const s = body.radius * 0.8;

        // Diamond body
        g.fillStyle(c, a);
        g.fillTriangle(bx, by - s, bx + s * 0.7, by, bx, by + s * 0.6);
        g.fillTriangle(bx, by - s, bx - s * 0.7, by, bx, by + s * 0.6);

        // Solar panels (left and right)
        g.fillStyle(0x2244aa, a * 0.7);
        g.fillRect(bx - s * 1.4, by - s * 0.2, s * 0.6, s * 0.4);
        g.fillRect(bx + s * 0.8, by - s * 0.2, s * 0.6, s * 0.4);

        // Antenna
        g.lineStyle(1, c, a * 0.6);
        g.lineBetween(bx, by - s, bx, by - s * 1.5);
        g.fillStyle(0xff4444, a);
        g.fillCircle(bx, by - s * 1.5, 2);

        // Glow ring
        g.lineStyle(1, c, 0.15 + Math.sin(time * 0.003) * 0.05);
        g.strokeCircle(bx, by, body.radius * 1.5);
      }

      // Meteor -- small fast-moving rock with trail
      if (body.type === BODY_TYPES.METEOR) {
        const c = 0xcc8844;
        const a = 0.8;
        const s = body.radius;

        // Body (small irregular shape)
        g.fillStyle(c, a);
        g.fillCircle(bx, by, s);

        // Bright edge
        g.lineStyle(1, 0xffaa55, 0.5);
        g.strokeCircle(bx, by, s + 1);

        // Motion trail hint
        g.lineStyle(1, c, 0.2);
        g.lineBetween(bx, by, bx - body.radius * 2, by - body.radius * 1);
      }

      // Signal source -- orange beacon with pulse
      if (body.type === BODY_TYPES.SIGNAL_SOURCE) {
        const scanned = body._scanned;
        const beaconColor = scanned ? 0x666666 : 0xff8844;
        const beaconAlpha = scanned ? 0.3 : (0.6 + Math.sin(time * 0.005 + i * 2) * 0.3);
        const pulseR = 10 + Math.sin(time * 0.004 + i * 1.5) * 5;

        // Outer pulse ring
        g.lineStyle(1.5, beaconColor, beaconAlpha * 0.4);
        g.strokeCircle(bx, by, pulseR);

        // Inner circle
        g.lineStyle(2, beaconColor, beaconAlpha);
        g.strokeCircle(bx, by, 5);

        // Center dot
        g.fillStyle(beaconColor, beaconAlpha);
        g.fillCircle(bx, by, 2.5);

        // Scanned cross-out
        if (scanned) {
          g.lineStyle(1, 0x666666, 0.5);
          g.lineBetween(bx - 5, by - 5, bx + 5, by + 5);
          g.lineBetween(bx - 5, by + 5, bx + 5, by - 5);
        }
      }
    }
  }

  destroy() {
    for (const g of this.bodyGraphics) {
      if (g) g.destroy();
    }
    this.bodyGraphics = [];
  }
}
