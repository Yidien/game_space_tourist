import { GRAVITY_G, GRAVITY_MIN_DIST } from '../core/Constants.js';
import EventBus from '../core/EventBus.js';

/**
 * GravityPhysics — N-body gravitational simulation.
 * Supports multiple orbital rings per body and smooth orbital insertion.
 */
export default class GravityPhysics {
  constructor() {
    this.bodies = [];
    this.ship = null;
  }

  /**
   * Initialize with body definitions and ship position.
   * Each body can have orbitRadii: [offset1, offset2, ...] for multiple orbital rings.
   */
  init(bodyDefs, shipPos) {
    this.bodies = bodyDefs.map(def => ({
      x: def.x,
      y: def.y,
      mass: def.mass,
      type: def.type,
      radius: def.radius || Math.sqrt(def.mass) * 2,
      orbitRadii: def.orbitRadii || [30, 55, 85],  // Multiple orbit offsets
      vx: 0,
      vy: 0,
      id: def.id,
    }));

    this.ship = {
      x: shipPos.x,
      y: shipPos.y,
      vx: shipPos.vx || 0,
      vy: shipPos.vy || 0,
      mass: 1,
      orbiting: -1,          // Index of body being orbited (-1 = free flight)
      orbitLevel: 0,         // Which orbital ring (index into orbitRadii)
      orbitAngle: 0,
      inserting: false,      // True during smooth insertion into orbit
      insertProgress: 0,     // 0..1 progress of orbital insertion
      insertStartX: 0,
      insertStartY: 0,
      insertTargetR: 0,
    };
  }

  /**
   * Step physics forward by dt seconds.
   */
  update(dt) {
    if (!this.ship) return;

    if (this.ship.inserting) {
      this._updateInsertion(dt);
    } else if (this.ship.orbiting >= 0) {
      this._updateOrbit(dt);
    } else {
      this._updateFreeFlight(dt);
    }
  }

  /**
   * Free flight: apply gravitational forces from all bodies.
   */
  _updateFreeFlight(dt) {
    let ax = 0, ay = 0;

    for (const body of this.bodies) {
      const dx = body.x - this.ship.x;
      const dy = body.y - this.ship.y;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);

      if (dist < GRAVITY_MIN_DIST) continue;

      const force = (GRAVITY_G * body.mass) / distSq;
      ax += force * (dx / dist);
      ay += force * (dy / dist);
    }

    this.ship.vx += ax * dt;
    this.ship.vy += ay * dt;
    this.ship.x += this.ship.vx * dt;
    this.ship.y += this.ship.vy * dt;
  }

  /**
   * Smooth insertion into orbit — position/velocity lerp with gradual radius transition.
   */
  _updateInsertion(dt) {
    const body = this.bodies[this.ship.orbiting];
    if (!body) {
      this.ship.inserting = false;
      this.ship.orbiting = -1;
      return;
    }

    const targetR = this.ship.insertTargetR;
    const insertSpeed = 0.4;
    const dir = this.ship.orbitDir || 1;

    this.ship.insertProgress += insertSpeed * dt;

    if (this.ship.insertProgress >= 1) {
      this.ship.inserting = false;
      this.ship.insertProgress = 1;

      const dx = this.ship.x - body.x;
      const dy = this.ship.y - body.y;
      this.ship.orbitAngle = Math.atan2(dy, dx);
      this.ship.x = body.x + Math.cos(this.ship.orbitAngle) * targetR;
      this.ship.y = body.y + Math.sin(this.ship.orbitAngle) * targetR;

      const orbitalSpeed = Math.sqrt((GRAVITY_G * body.mass) / targetR);
      this.ship.vx = -Math.sin(this.ship.orbitAngle) * orbitalSpeed * dir;
      this.ship.vy = Math.cos(this.ship.orbitAngle) * orbitalSpeed * dir;
      return;
    }

    const t = this._easeInOut(this.ship.insertProgress);

    const dx = this.ship.x - body.x;
    const dy = this.ship.y - body.y;
    const currentR = Math.sqrt(dx * dx + dy * dy);
    const currentAngle = Math.atan2(dy, dx);

    const orbitalSpeed = Math.sqrt((GRAVITY_G * body.mass) / targetR);
    this.ship.orbitAngle = currentAngle + (orbitalSpeed / targetR) * dt * t * dir;

    const newR = currentR + (targetR - currentR) * (0.04 + t * 0.1);

    this.ship.x = body.x + Math.cos(this.ship.orbitAngle) * newR;
    this.ship.y = body.y + Math.sin(this.ship.orbitAngle) * newR;

    // Target tangent velocity in the correct orbit direction
    const tangentAngle = this.ship.orbitAngle + (Math.PI / 2) * dir;
    const targetVx = Math.cos(tangentAngle) * orbitalSpeed;
    const targetVy = Math.sin(tangentAngle) * orbitalSpeed;

    this.ship.vx += (targetVx - this.ship.vx) * t * 0.3;
    this.ship.vy += (targetVy - this.ship.vy) * t * 0.3;
  }

  /**
   * Ease in-out for smooth transitions.
   */
  _easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  /**
   * Orbit mode: ship circles around the target body at the selected ring.
   */
  _updateOrbit(dt) {
    const body = this.bodies[this.ship.orbiting];
    if (!body) {
      this.ship.orbiting = -1;
      return;
    }

    const orbitRadius = body.orbitRadii[this.ship.orbitLevel] || body.orbitRadii[0];
    const orbitalSpeed = Math.sqrt((GRAVITY_G * body.mass) / orbitRadius);
    const dir = this.ship.orbitDir || 1;

    this.ship.orbitAngle += (orbitalSpeed / orbitRadius) * dt * dir;

    this.ship.x = body.x + Math.cos(this.ship.orbitAngle) * orbitRadius;
    this.ship.y = body.y + Math.sin(this.ship.orbitAngle) * orbitRadius;

    // Velocity tangent to orbit, in the correct direction
    this.ship.vx = -Math.sin(this.ship.orbitAngle) * orbitalSpeed * dir;
    this.ship.vy = Math.cos(this.ship.orbitAngle) * orbitalSpeed * dir;
  }

  /**
   * Start orbiting a body — begins smooth insertion.
   * @param {number} bodyIndex
   * @param {number} orbitLevel - Which orbital ring (-1 = auto-pick nearest)
   */
  startOrbit(bodyIndex, orbitLevel = -1) {
    if (bodyIndex < 0 || bodyIndex >= this.bodies.length) return;

    const body = this.bodies[bodyIndex];
    const dx = this.ship.x - body.x;
    const dy = this.ship.y - body.y;
    const currentDist = Math.sqrt(dx * dx + dy * dy);

    // Auto-pick the nearest orbit ring
    let level = orbitLevel;
    if (level < 0) {
      let bestDist = Infinity;
      for (let i = 0; i < body.orbitRadii.length; i++) {
        const d = Math.abs(currentDist - body.orbitRadii[i]);
        if (d < bestDist) { bestDist = d; level = i; }
      }
    }

    const targetR = body.orbitRadii[level] || body.orbitRadii[0];

    this.ship.orbiting = bodyIndex;
    this.ship.orbitLevel = level;

    // Set orbit angle from ship's current position relative to body
    this.ship.orbitAngle = Math.atan2(dy, dx);

    // Determine orbit direction from ship's velocity (clockwise or counter-clockwise)
    // Cross product of position vector and velocity vector
    const cross = dx * this.ship.vy - dy * this.ship.vx;
    this.ship.orbitDir = cross >= 0 ? 1 : -1; // 1 = CCW, -1 = CW

    this.ship.inserting = true;
    this.ship.insertProgress = 0;
    this.ship.insertTargetR = targetR;
  }

  /**
   * Switch to a different orbital ring while already in orbit.
   */
  switchOrbitLevel(newLevel) {
    if (this.ship.orbiting < 0) return;

    const body = this.bodies[this.ship.orbiting];
    if (!body) return;

    const clampedLevel = Math.max(0, Math.min(newLevel, body.orbitRadii.length - 1));
    if (clampedLevel === this.ship.orbitLevel) return;

    // Start a re-insertion to the new ring
    this.ship.inserting = true;
    this.ship.insertProgress = 0;
    this.ship.orbitLevel = clampedLevel;
    this.ship.insertTargetR = body.orbitRadii[clampedLevel];
    EventBus.emit('orbit:levelSwitched', clampedLevel);
  }

  /**
   * Launch from current orbit into free flight.
   */
  launch() {
    if (this.ship.orbiting < 0 && !this.ship.inserting) return;

    this.ship.inserting = false;

    const body = this.bodies[this.ship.orbiting];
    if (body) {
      const orbitRadius = body.orbitRadii[this.ship.orbitLevel] || body.orbitRadii[0];
      const orbitalSpeed = Math.sqrt((GRAVITY_G * body.mass) / orbitRadius);
      const launchSpeed = orbitalSpeed * 1.5;
      const dir = this.ship.orbitDir || 1;
      const tangentAngle = this.ship.orbitAngle + (Math.PI / 2) * dir;

      this.ship.vx = Math.cos(tangentAngle) * launchSpeed;
      this.ship.vy = Math.sin(tangentAngle) * launchSpeed;
    }

    this.ship.orbiting = -1;
  }

  /**
   * Get gravitational field strength at a point.
   */
  getFieldAt(px, py) {
    let gx = 0, gy = 0;

    for (const body of this.bodies) {
      const dx = body.x - px;
      const dy = body.y - py;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);

      if (dist < GRAVITY_MIN_DIST) continue;

      const force = (GRAVITY_G * body.mass) / distSq;
      gx += force * (dx / dist);
      gy += force * (dy / dist);
    }

    return { gx, gy, magnitude: Math.sqrt(gx * gx + gy * gy) };
  }

  /**
   * Get distance from ship to a body.
   */
  getDistanceToBody(bodyIndex) {
    if (bodyIndex < 0 || bodyIndex >= this.bodies.length) return Infinity;
    const body = this.bodies[bodyIndex];
    const dx = this.ship.x - body.x;
    const dy = this.ship.y - body.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Get all bodies sorted by distance from ship.
   */
  getBodiesByDistance() {
    return this.bodies
      .map((body, index) => ({ index, body, distance: this.getDistanceToBody(index) }))
      .sort((a, b) => a.distance - b.distance);
  }

  /**
   * Get ship velocity magnitude.
   */
  getShipSpeed() {
    if (!this.ship) return 0;
    return Math.sqrt(this.ship.vx * this.ship.vx + this.ship.vy * this.ship.vy);
  }

  /**
   * Get number of orbit levels for a body.
   */
  getOrbitLevelCount(bodyIndex) {
    if (bodyIndex < 0 || bodyIndex >= this.bodies.length) return 0;
    return this.bodies[bodyIndex].orbitRadii.length;
  }
}
