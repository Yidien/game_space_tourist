import { COLOR_SHIP } from '../core/Constants.js';

/**
 * ParticleFX — procedural particle effects for ship engine, orbit entry, launch, etc.
 */
export default class ParticleFX {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    // Particle pool
    this.particles = [];
    this.maxParticles = 200;

    this.graphics = scene.add.graphics();
    this.graphics.setDepth(4);
  }

  update(dt) {
    // Update and draw particles
    this.graphics.clear();

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
      p.size *= Math.pow(0.99, dt * 60);

      if (p.life <= 0) {
        // Swap-and-pop: O(1) removal instead of splice O(n)
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }

      this.graphics.fillStyle(p.color, p.alpha * 0.7);
      this.graphics.fillCircle(p.x, p.y, p.size);
    }
  }

  /**
   * Emit engine trail particles behind the ship.
   */
  emitEngineTrail(count = 2) {
    const ship = this.physics.ship;
    if (!ship) return;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;

      const speed = this.physics.getShipSpeed();
      const angle = speed > 5 ? Math.atan2(ship.vy, ship.vx) : Math.PI;
      const spread = 0.5;

      this.particles.push({
        x: ship.x - Math.cos(angle) * 6 + (Math.random() - 0.5) * 4,
        y: ship.y - Math.sin(angle) * 6 + (Math.random() - 0.5) * 4,
        vx: -Math.cos(angle) * (20 + Math.random() * 15) + (Math.random() - 0.5) * 10,
        vy: -Math.sin(angle) * (20 + Math.random() * 15) + (Math.random() - 0.5) * 10,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        size: 1.5 + Math.random() * 1.5,
        color: COLOR_SHIP,
      });
    }
  }

  /**
   * Burst of particles for orbit entry.
   */
  emitOrbitBurst(x, y) {
    for (let i = 0; i < 30; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 60;

      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.6 + Math.random() * 0.4,
        maxLife: 1.0,
        size: 1 + Math.random() * 2,
        color: 0x00ffcc,
      });
    }
  }

  /**
   * Burst of particles for launch.
   */
  emitLaunchBurst(x, y) {
    for (let i = 0; i < 25; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 80;

      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
        size: 1 + Math.random() * 2.5,
        color: 0xffcc33,
      });
    }
  }

  /**
   * Sparkle effect for ruin scan completion.
   */
  emitRuinSparkle(x, y) {
    for (let i = 0; i < 20; i++) {
      if (this.particles.length >= this.maxParticles) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 15 + Math.random() * 30;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0 + Math.random() * 0.5,
        maxLife: 1.5,
        size: 1 + Math.random() * 1.5,
        color: 0xff8844,
      });
    }
  }

  /**
   * White lightning trail for warp jump.
   */
  emitWarpTrail(count = 5) {
    const ship = this.physics.ship;
    if (!ship) return;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) break;

      // White/lightning particles trailing behind
      this.particles.push({
        x: ship.x + (Math.random() - 0.5) * 8,
        y: ship.y + 10 + Math.random() * 15,
        vx: (Math.random() - 0.5) * 30,
        vy: 20 + Math.random() * 40,
        life: 0.3 + Math.random() * 0.2,
        maxLife: 0.5,
        size: 2 + Math.random() * 3,
        color: Math.random() > 0.3 ? 0xffffff : 0xccddff,
      });

      // Electric sparks
      this.particles.push({
        x: ship.x + (Math.random() - 0.5) * 20,
        y: ship.y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 100,
        vy: (Math.random() - 0.5) * 100,
        life: 0.1 + Math.random() * 0.15,
        maxLife: 0.25,
        size: 1 + Math.random() * 1.5,
        color: 0xeeeeff,
      });
    }
  }
}
