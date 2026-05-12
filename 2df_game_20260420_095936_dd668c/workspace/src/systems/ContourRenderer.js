import { CONTOUR_COLOR, CONTOUR_ALPHA, WORLD_SIZE } from '../core/Constants.js';

function wrapNear(coord, ref) {
  const W = WORLD_SIZE;
  let d = coord - ref;
  d = ((d % W) + W) % W;
  return d > W / 2 ? ref + d - W : ref + d;
}

/**
 * ContourRenderer — draws gravity contour rings only around the active body.
 * Shows the orbiting body's gravity field clearly, others are dimmed.
 */
export default class ContourRenderer {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(-10);
    this.lastDrawTime = 0;
    this.drawInterval = 80;
  }

  update(time) {
    if (time - this.lastDrawTime < this.drawInterval) return;
    this.lastDrawTime = time;
    this.draw();
  }

  draw() {
    this.graphics.clear();
    this._drawGridDots();
    this._drawActiveBodyRings();
  }

  _drawGridDots() {
    const cam = this.scene.cameras.main;
    const cx = cam.scrollX + cam.width / (2 * cam.zoom);
    const cy = cam.scrollY + cam.height / (2 * cam.zoom);
    const hw = cam.width / (2 * cam.zoom) + 50;
    const hh = cam.height / (2 * cam.zoom) + 50;
    const spacing = 50;

    this.graphics.fillStyle(0x1a2030, 0.2);
    const x0 = Math.floor((cx - hw) / spacing) * spacing;
    const y0 = Math.floor((cy - hh) / spacing) * spacing;

    for (let gx = x0; gx < cx + hw; gx += spacing) {
      for (let gy = y0; gy < cy + hh; gy += spacing) {
        this.graphics.fillCircle(gx, gy, 1);
      }
    }
  }

  /**
   * Draw contour rings only around the active body (orbiting or nearest).
   */
  _drawActiveBodyRings() {
    const bodies = this.physics.bodies;
    const ship = this.physics.ship;
    if (!bodies || bodies.length === 0 || !ship) return;

    let activeIndex = -1;
    if (ship.orbiting >= 0 && !ship.inserting) {
      // Orbiting: draw around the body we're orbiting
      activeIndex = ship.orbiting;
    } else {
      // Free flight or inserting: always draw around nearest body
      let minDist = Infinity;
      for (let i = 0; i < bodies.length; i++) {
        const d = this.physics.getDistanceToBody(i);
        if (d < minDist) { minDist = d; activeIndex = i; }
      }
    }

    if (activeIndex < 0) return;

    const body = bodies[activeIndex];

    // For star trails, draw contours at ring center (body position)
    let bx = wrapNear(body.x, ship.x);
    let by = wrapNear(body.y, ship.y);
    // Star trail ring is centered at body position, no offset needed

    const isOrbiting = ship.orbiting === activeIndex;

    if (body.orbitRadii) {
      const minR = body.radius + 8;
      const maxR = (body.orbitRadii[body.orbitRadii.length - 1] || 80) + 40;

      for (let cr = minR; cr < maxR; cr += 8) {
        this.graphics.lineStyle(0.5, CONTOUR_COLOR, 0.12);
        this.graphics.strokeCircle(bx, by, cr);
      }

      for (let j = 0; j < body.orbitRadii.length; j++) {
        const r = body.orbitRadii[j];
        const isActive = isOrbiting && j === ship.orbitLevel;

        if (isActive) {
          this.graphics.lineStyle(2, CONTOUR_COLOR, 0.85);
          this.graphics.strokeCircle(bx, by, r);
          this.graphics.lineStyle(4, CONTOUR_COLOR, 0.15);
          this.graphics.strokeCircle(bx, by, r);

          for (let k = 1; k <= 4; k++) {
            const innerR = r - k * 10;
            if (innerR > body.radius + 5) {
              this.graphics.lineStyle(1, CONTOUR_COLOR, 0.35 - k * 0.06);
              this.graphics.strokeCircle(bx, by, innerR);
            }
          }

          for (let k = 1; k <= 4; k++) {
            const outerR = r + k * 10;
            this.graphics.lineStyle(1, CONTOUR_COLOR, 0.35 - k * 0.06);
            this.graphics.strokeCircle(bx, by, outerR);
          }
        } else {
          this.graphics.lineStyle(1.2, CONTOUR_COLOR, 0.3);
          this.graphics.strokeCircle(bx, by, r);
        }
      }
    }

    // Gravity arrows
    const arrowRadius = (body.orbitRadii?.[0] || 30) + 5;
    this.graphics.lineStyle(0.8, CONTOUR_COLOR, CONTOUR_ALPHA * 0.35);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const ax = bx + Math.cos(angle) * arrowRadius;
      const ay = by + Math.sin(angle) * arrowRadius;
      const dnx = bx - ax, dny = by - ay;
      const dist = Math.sqrt(dnx * dnx + dny * dny);
      if (dist < 1) continue;
      this.graphics.lineBetween(ax, ay, ax + (dnx / dist) * 8, ay + (dny / dist) * 8);
    }
  }
}
