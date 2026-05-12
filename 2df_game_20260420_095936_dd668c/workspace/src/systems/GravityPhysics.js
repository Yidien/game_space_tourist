import { GRAVITY_G, GRAVITY_MIN_DIST, WORLD_SIZE } from '../core/Constants.js';
import EventBus from '../core/EventBus.js';

/**
 * GravityPhysics — N-body gravitational simulation.
 * Supports multiple orbital rings, smooth orbital insertion, and torus world wrapping.
 */

// Wrap delta to shortest path on a torus of size W
function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

// Wrap coord to be nearest to ref on torus
function wrapNear(coord, ref) {
  return ref + wrapDelta(coord - ref);
}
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
    this.bodies = bodyDefs.map((def, i) => ({
      x: def.x,
      y: def.y,
      mass: def.mass,
      type: def.type,
      radius: def.radius ?? Math.sqrt(def.mass) * 2,
      orbitRadii: def.orbitRadii || [30, 55, 85],
      targetRegion: def.targetRegion,
      id: def.id,
      vx: 0,
      vy: 0,
      // 轨道运动参数（围绕父天体旋转）
      orbitParentId: def.orbitParentId || null,  // 父天体 id
      orbitDist: def.orbitDist || 0,             // 到父天体的距离
      orbitAngle: def.orbitAngle || (i * 0.7),   // 初始角度（随机分布）
      _parentIndex: -1,                          // 运行时解析的父索引
    }));

    // 解析父天体索引
    for (const body of this.bodies) {
      if (body.orbitParentId) {
        const idx = this.bodies.findIndex(b => b.id === body.orbitParentId);
        body._parentIndex = idx;
        // 初始化时计算初始位置
        if (idx >= 0) {
          const parent = this.bodies[idx];
          body.x = parent.x + Math.cos(body.orbitAngle) * body.orbitDist;
          body.y = parent.y + Math.sin(body.orbitAngle) * body.orbitDist;
        }
      }
    }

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

    // 更新天体轨道运动
    this._updateBodyOrbits(dt);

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
      const dx = wrapDelta(body.x - this.ship.x);
      const dy = wrapDelta(body.y - this.ship.y);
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
    const insertSpeed = targetR === 0 ? 0.6 : 0.4;
    const dir = this.ship.orbitDir || 1;

    // 获取当前（可能已移动的）轨道中心
    const newCx = wrapNear(body.x, this.ship.x);
    const newCy = wrapNear(body.y, this.ship.y);

    // 追踪轨道中心位移，同步补偿飞船和起始点
    const shiftX = newCx - this.ship._orbitCenterX;
    const shiftY = newCy - this.ship._orbitCenterY;
    this.ship._orbitCenterX = newCx;
    this.ship._orbitCenterY = newCy;
    this.ship.x += shiftX;
    this.ship.y += shiftY;
    if (this.ship.insertStartX !== undefined) {
      this.ship.insertStartX += shiftX;
      this.ship.insertStartY += shiftY;
    }

    const cx = newCx;
    const cy = newCy;

    this.ship.insertProgress += insertSpeed * dt;

    if (this.ship.insertProgress >= 1) {
      this.ship.inserting = false;
      this.ship.insertProgress = 1;

      if (targetR === 0) {
        this.ship.x = cx;
        this.ship.y = cy;
        this.ship.vx = 0;
        this.ship.vy = 0;
        // 只有空间站才触发停靠事件，星门不触发
        if (body.type === 'space_station') {
          EventBus.emit('station:arrived');
        }
        return;
      }

      const dx = this.ship.x - cx;
      const dy = this.ship.y - cy;
      this.ship.orbitAngle = Math.atan2(dy, dx);
      this.ship.x = cx + Math.cos(this.ship.orbitAngle) * targetR;
      this.ship.y = cy + Math.sin(this.ship.orbitAngle) * targetR;

      const orbitalSpeed = Math.sqrt((GRAVITY_G * body.mass) / targetR);
      this.ship.vx = -Math.sin(this.ship.orbitAngle) * orbitalSpeed * dir;
      this.ship.vy = Math.cos(this.ship.orbitAngle) * orbitalSpeed * dir;
      return;
    }

    const t = this._easeInOut(this.ship.insertProgress);

    if (targetR === 0) {
      const startX = this.ship.insertStartX !== undefined ? this.ship.insertStartX : this.ship.x;
      const startY = this.ship.insertStartY !== undefined ? this.ship.insertStartY : this.ship.y;
      this.ship.x = startX + (cx - startX) * t;
      this.ship.y = startY + (cy - startY) * t;
      this.ship.vx *= (1 - t * 0.3);
      this.ship.vy *= (1 - t * 0.3);
      return;
    }

    const dx = this.ship.x - cx;
    const dy = this.ship.y - cy;
    const currentR = Math.sqrt(dx * dx + dy * dy);
    const currentAngle = Math.atan2(dy, dx);

    const orbitalSpeed = Math.sqrt((GRAVITY_G * body.mass) / targetR);
    this.ship.orbitAngle = currentAngle + (orbitalSpeed / targetR) * dt * t * dir;

    const newR = currentR + (targetR - currentR) * (0.04 + t * 0.1);

    this.ship.x = cx + Math.cos(this.ship.orbitAngle) * newR;
    this.ship.y = cy + Math.sin(this.ship.orbitAngle) * newR;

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

    // Always use wrapped coordinates for orbit center
    const cx = wrapNear(body.x, this.ship.x);
    const cy = wrapNear(body.y, this.ship.y);

    // Star gate: ship stays at center, no orbital movement
    if (body.type === 'star_gate') {
      this.ship.x = cx;
      this.ship.y = cy;
      this.ship.vx = 0;
      this.ship.vy = 0;
      return;
    }

    // 追踪轨道中心移动（补偿移动卫星带来的漂移）
    const prevCx = this.ship._orbitCenterX;
    const prevCy = this.ship._orbitCenterY;
    const shiftX = cx - prevCx;
    const shiftY = cy - prevCy;
    this.ship._orbitCenterX = cx;
    this.ship._orbitCenterY = cy;
    this.ship.x += shiftX;
    this.ship.y += shiftY;

    const orbitRadius = body.orbitRadii[this.ship.orbitLevel] || body.orbitRadii[0];
    const orbitalSpeed = Math.sqrt((GRAVITY_G * body.mass) / orbitRadius);
    const dir = this.ship.orbitDir || 1;

    this.ship.orbitAngle += (orbitalSpeed / orbitRadius) * dt * dir;

    this.ship.x = cx + Math.cos(this.ship.orbitAngle) * orbitRadius;
    this.ship.y = cy + Math.sin(this.ship.orbitAngle) * orbitRadius;

    this.ship.vx = -Math.sin(this.ship.orbitAngle) * orbitalSpeed * dir;
    this.ship.vy = Math.cos(this.ship.orbitAngle) * orbitalSpeed * dir;
  }

  /**
   * 更新有父天体的天体轨道运动（卫星绕行星、小行星带绕恒星）
   */
  _updateBodyOrbits(dt) {
    for (const body of this.bodies) {
      if (body._parentIndex < 0) continue;
      const parent = this.bodies[body._parentIndex];
      if (!parent) continue;

      // 轨道角速度：sqrt(G*M / r)，质量大的父天体转速更合理
      const speed = Math.sqrt((GRAVITY_G * parent.mass) / body.orbitDist) * 0.3;
      body.orbitAngle += (speed / body.orbitDist) * dt;

      body.x = parent.x + Math.cos(body.orbitAngle) * body.orbitDist;
      body.y = parent.y + Math.sin(body.orbitAngle) * body.orbitDist;
    }
  }

  /**
   * Start orbiting a body — begins smooth insertion.
   */
  startOrbit(bodyIndex, orbitLevel = -1) {
    if (bodyIndex < 0 || bodyIndex >= this.bodies.length) return;

    const body = this.bodies[bodyIndex];
    const wbx = wrapNear(body.x, this.ship.x);
    const wby = wrapNear(body.y, this.ship.y);
    const dx = this.ship.x - wbx;
    const dy = this.ship.y - wby;
    const currentDist = Math.sqrt(dx * dx + dy * dy);

    // Star gate: 平滑入轨（不瞬移）
    if (body.type === 'star_gate') {
      this.ship.orbiting = bodyIndex;
      this.ship.orbitLevel = 0;
      this.ship.orbitAngle = Math.atan2(this.ship.y - wby, this.ship.x - wbx);
      this.ship.orbitDir = 1;
      this.ship._orbitCenterX = wbx;
      this.ship._orbitCenterY = wby;
      this.ship.inserting = true;
      this.ship.insertProgress = 0;
      this.ship.insertTargetR = 0;
      this.ship.insertStartX = this.ship.x;
      this.ship.insertStartY = this.ship.y;
      return;
    }

    // Space station: 停靠动画 — 飞船缓慢移动到空间站中心
    if (body.type === 'space_station') {
      this.ship.orbiting = bodyIndex;
      this.ship.orbitLevel = 0;
      this.ship.orbitAngle = 0;
      this.ship.orbitDir = 1;
      this.ship._orbitCenterX = wbx;
      this.ship._orbitCenterY = wby;
      // 使用 insertion 动画让飞船平滑移动到中心（目标半径=0）
      this.ship.inserting = true;
      this.ship.insertProgress = 0;
      this.ship.insertTargetR = 0;
      this.ship.insertStartX = this.ship.x;
      this.ship.insertStartY = this.ship.y;
      return;
    }

    // Star trail: 从当前位置平滑入轨（不跳到中心）
    if (body.type === 'star_trail') {
      const targetR = body.orbitRadii[0] || 30;
      this.ship.orbiting = bodyIndex;
      this.ship.orbitLevel = 0;
      this.ship.orbitAngle = Math.atan2(this.ship.y - wby, this.ship.x - wbx);
      this.ship.orbitDir = 1;
      this.ship.inserting = true;
      this.ship.insertProgress = 0;
      this.ship.insertTargetR = targetR;
      this.ship._orbitCenterX = wbx;
      this.ship._orbitCenterY = wby;
      return;
    }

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
    this.ship.orbitAngle = Math.atan2(dy, dx);

    // Store wrapped center for orbit use
    this.ship._orbitCenterX = wbx;
    this.ship._orbitCenterY = wby;

    const cross = dx * this.ship.vy - dy * this.ship.vx;
    this.ship.orbitDir = cross >= 0 ? 1 : -1;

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
      const dx = wrapDelta(body.x - px);
      const dy = wrapDelta(body.y - py);
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);

      if (dist < GRAVITY_MIN_DIST) continue;

      const force = (GRAVITY_G * body.mass) / distSq;
      gx += force * (dx / dist);
      gy += force * (dy / dist);
    }

    return { gx, gy, magnitude: Math.sqrt(gx * gx + gy * gy) };
  }

  getDistanceToBody(bodyIndex) {
    if (bodyIndex < 0 || bodyIndex >= this.bodies.length) return Infinity;
    const body = this.bodies[bodyIndex];
    const dx = wrapDelta(body.x - this.ship.x);
    const dy = wrapDelta(body.y - this.ship.y);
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
