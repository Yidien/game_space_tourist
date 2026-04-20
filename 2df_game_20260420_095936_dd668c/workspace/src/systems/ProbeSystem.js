import EventBus from '../core/EventBus.js';

/**
 * ProbeSystem — deploy probes that reveal gravity field data.
 * Probes are placed by the player and create visible markers in the gravity field.
 * Press E to drop a probe. Probes persist and reveal local gravity strength.
 */
export default class ProbeSystem {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.probes = [];         // Array of { x, y, age, lifetime }
    this.maxProbes = 8;

    this.graphics = scene.add.graphics();
    this.graphics.setDepth(3);

    // Input
    this.keyE = scene.input.keyboard.addKey('E');
    this.keyE.on('down', () => this._deployProbe());
  }

  _deployProbe() {
    const ship = this.physics.ship;
    if (!ship) return;

    if (this.probes.length >= this.maxProbes) {
      // Remove oldest
      this.probes.shift();
    }

    const field = this.physics.getFieldAt(ship.x, ship.y);

    this.probes.push({
      x: ship.x,
      y: ship.y,
      age: 0,
      lifetime: 15,  // seconds
      fieldMagnitude: field.magnitude,
      fieldGx: field.gx,
      fieldGy: field.gy,
    });

    EventBus.emit('probe:deployed', { x: ship.x, y: ship.y });
  }

  update(dt, time) {
    // Age probes
    for (let i = this.probes.length - 1; i >= 0; i--) {
      this.probes[i].age += dt;
      if (this.probes[i].age > this.probes[i].lifetime) {
        this.probes.splice(i, 1);
      }
    }

    this._drawProbes(time);
  }

  _drawProbes(time) {
    this.graphics.clear();

    for (const probe of this.probes) {
      const lifeRatio = 1 - (probe.age / probe.lifetime);
      const alpha = lifeRatio * 0.8;
      const pulse = 1 + Math.sin(time * 0.005 + probe.x) * 0.2;

      // Probe center dot
      this.graphics.fillStyle(0x44ffcc, alpha);
      this.graphics.fillCircle(probe.x, probe.y, 3);

      // Signal rings expanding outward
      const numRings = 3;
      for (let i = 0; i < numRings; i++) {
        const ringAge = (probe.age * 0.5 + i * 0.3) % 1.5;
        const ringR = 8 + ringAge * 25;
        const ringAlpha = alpha * (1 - ringAge / 1.5) * 0.4;

        if (ringAlpha > 0.01) {
          this.graphics.lineStyle(0.8, 0x44ffcc, ringAlpha);
          this.graphics.strokeCircle(probe.x, probe.y, ringR);
        }
      }

      // Gravity field direction arrow at probe location
      const arrowLen = 15;
      const mag = probe.fieldMagnitude;
      if (mag > 0.1) {
        const nx = probe.fieldGx / mag;
        const ny = probe.fieldGy / mag;

        this.graphics.lineStyle(1, 0x44ffcc, alpha * 0.5);
        this.graphics.lineBetween(
          probe.x, probe.y,
          probe.x + nx * arrowLen,
          probe.y + ny * arrowLen
        );

        // Arrowhead
        const ha = Math.atan2(ny, nx);
        this.graphics.lineBetween(
          probe.x + nx * arrowLen, probe.y + ny * arrowLen,
          probe.x + nx * arrowLen + Math.cos(ha + 2.5) * 5,
          probe.y + ny * arrowLen + Math.sin(ha + 2.5) * 5
        );
        this.graphics.lineBetween(
          probe.x + nx * arrowLen, probe.y + ny * arrowLen,
          probe.x + nx * arrowLen + Math.cos(ha - 2.5) * 5,
          probe.y + ny * arrowLen + Math.sin(ha - 2.5) * 5
        );
      }

      // Gravity magnitude text near probe
      if (probe.age < 2) {
        // Fade in then out
        const textAlpha = probe.age < 1 ? probe.age : 2 - probe.age;
        // Note: text rendering is expensive, skip for now
      }
    }
  }

  getProbeCount() {
    return this.probes.length;
  }
}
