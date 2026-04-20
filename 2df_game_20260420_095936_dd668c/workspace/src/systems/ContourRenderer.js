import { CONTOUR_COLOR, CONTOUR_ALPHA } from '../core/Constants.js';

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

    // Determine which body to draw contours around
    let activeIndex = -1;
    if (ship.orbiting >= 0) {
      activeIndex = ship.orbiting;
    } else {
      // Find nearest body
      let minDist = Infinity;
      for (let i = 0; i < bodies.length; i++) {
        const d = this.physics.getDistanceToBody(i);
        if (d < minDist) { minDist = d; activeIndex = i; }
      }
    }

    if (activeIndex < 0) return;

    const body = bodies[activeIndex];
    const isOrbiting = ship.orbiting === activeIndex;

    // Draw rings for active body — matching its orbit radii
    if (body.orbitRadii) {
      // Draw extra contour lines between orbit rings for a dense field look
      const minR = body.radius + 8;
      const maxR = (body.orbitRadii[body.orbitRadii.length - 1] || 80) + 40;

      for (let cr = minR; cr < maxR; cr += 8) {
        this.graphics.lineStyle(0.5, CONTOUR_COLOR, 0.12);
        this.graphics.strokeCircle(body.x, body.y, cr);
      }

      for (let j = 0; j < body.orbitRadii.length; j++) {
        const r = body.orbitRadii[j];
        const isActive = isOrbiting && j === ship.orbitLevel;

        if (isActive) {
          // Active orbit ring — bright solid ring with glow
          this.graphics.lineStyle(2, CONTOUR_COLOR, 0.85);
          this.graphics.strokeCircle(body.x, body.y, r);

          // Glow effect
          this.graphics.lineStyle(4, CONTOUR_COLOR, 0.15);
          this.graphics.strokeCircle(body.x, body.y, r);

          // Inner contour lines
          for (let k = 1; k <= 4; k++) {
            const innerR = r - k * 10;
            if (innerR > body.radius + 5) {
              this.graphics.lineStyle(1, CONTOUR_COLOR, 0.35 - k * 0.06);
              this.graphics.strokeCircle(body.x, body.y, innerR);
            }
          }

          // Outer contour lines
          for (let k = 1; k <= 4; k++) {
            const outerR = r + k * 10;
            this.graphics.lineStyle(1, CONTOUR_COLOR, 0.35 - k * 0.06);
            this.graphics.strokeCircle(body.x, body.y, outerR);
          }
        } else {
          // Inactive orbit ring — visible but dimmer
          this.graphics.lineStyle(1.2, CONTOUR_COLOR, 0.3);
          this.graphics.strokeCircle(body.x, body.y, r);
        }
      }
    }

    // Gravity arrows around active body
    this._drawArrows(body, (body.orbitRadii?.[0] || 30) + 5, 6);
  }

  _drawArrows(body, radius, count) {
    const arrowLen = 8;
    this.graphics.lineStyle(0.8, CONTOUR_COLOR, CONTOUR_ALPHA * 0.35);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const ax = body.x + Math.cos(angle) * radius;
      const ay = body.y + Math.sin(angle) * radius;
      const dx = body.x - ax;
      const dy = body.y - ay;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      this.graphics.lineBetween(ax, ay, ax + nx * arrowLen, ay + ny * arrowLen);
    }
  }
}
