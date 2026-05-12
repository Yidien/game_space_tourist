import EventBus from '../core/EventBus.js';
import { WORLD_SIZE, RETROFIT_TYPES } from '../core/Constants.js';
import GameState from '../core/GameState.js';

function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

function wrapNear(coord, ref) {
  const W = WORLD_SIZE;
  let d = coord - ref;
  d = ((d % W) + W) % W;
  return d > W / 2 ? ref + d - W : ref + d;
}

/**
 * ProbeSystem — deploy probes that point toward nearest signal source.
 * Press E to drop a probe. Each probe draws an orange arrow toward
 * the closest unscanned signal source.
 */
export default class ProbeSystem {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.probes = [];
    this.maxProbes = 8;

    this.graphics = scene.add.graphics();
    this.graphics.setDepth(3);

    this._signalSourceSystem = null;

    this.keyE = scene.input.keyboard.addKey('E');
    this.keyE.on('down', () => this._deployProbe());
  }

  setSignalSourceSystem(sys) {
    this._signalSourceSystem = sys;
  }

  _deployProbe() {
    const ship = this.physics.ship;
    if (!ship) return;

    if (this.probes.length >= this.maxProbes) {
      this.probes.shift();
    }

    // 记录当前位置的引力场方向
    const field = this.physics.getFieldAt(ship.x, ship.y);

    this.probes.push({
      x: ship.x,
      y: ship.y,
      age: 0,
      lifetime: 15,
      fieldGx: field.gx,
      fieldGy: field.gy,
      fieldMag: field.magnitude,
    });

    EventBus.emit('probe:deployed', { x: ship.x, y: ship.y });
  }

  update(dt, time) {
    for (let i = this.probes.length - 1; i >= 0; i--) {
      this.probes[i].age += dt;
      if (this.probes[i].age > this.probes[i].lifetime) {
        this.probes.splice(i, 1);
      }
    }
    this._drawProbes(time);
  }

  _findNearestSignalSource(px, py) {
    if (!this._signalSourceSystem) return null;
    const sources = this._signalSourceSystem.signalSources;
    let nearest = null;
    let nearestDist = Infinity;
    for (const src of sources) {
      if (!src.active || src.scanned) continue;
      const dx = wrapDelta(src.x - px);
      const dy = wrapDelta(src.y - py);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = src;
      }
    }
    return nearest ? { src: nearest, dist: nearestDist } : null;
  }

  _drawProbes(time) {
    this.graphics.clear();
    const sx = this.physics.ship.x;
    const sy = this.physics.ship.y;

    for (const probe of this.probes) {
      const lifeRatio = 1 - (probe.age / probe.lifetime);
      const alpha = lifeRatio * 0.8;
      const pulse = 1 + Math.sin(time * 0.005 + probe.x) * 0.2;

      const px = wrapNear(probe.x, sx);
      const py = wrapNear(probe.y, sy);

      // 探针中心点
      this.graphics.fillStyle(0x44ffcc, alpha);
      this.graphics.fillCircle(px, py, 3);

      // 扩散波纹
      for (let i = 0; i < 3; i++) {
        const ringAge = (probe.age * 0.5 + i * 0.3) % 1.5;
        const ringR = 8 + ringAge * 25;
        const ringAlpha = alpha * (1 - ringAge / 1.5) * 0.4;
        if (ringAlpha > 0.01) {
          this.graphics.lineStyle(0.8, 0x44ffcc, ringAlpha);
          this.graphics.strokeCircle(px, py, ringR);
        }
      }

      // 箭头：有信号源时指向信号源，否则指向引力方向
      const target = this._findNearestSignalSource(probe.x, probe.y);
      if (target) {
        const dx = wrapDelta(target.src.x - probe.x);
        const dy = wrapDelta(target.src.y - probe.y);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 3) {
          const nx = dx / dist;
          const ny = dy / dist;
          const arrowLen = 12;
          const ha = Math.atan2(ny, nx);

          this.graphics.lineStyle(1.5, 0xff8844, alpha);
          this.graphics.lineBetween(px, py, px + nx * arrowLen, py + ny * arrowLen);
          this.graphics.lineBetween(
            px + nx * arrowLen, py + ny * arrowLen,
            px + nx * arrowLen + Math.cos(ha + 2.5) * 4,
            py + ny * arrowLen + Math.sin(ha + 2.5) * 4
          );
          this.graphics.lineBetween(
            px + nx * arrowLen, py + ny * arrowLen,
            px + nx * arrowLen + Math.cos(ha - 2.5) * 4,
            py + ny * arrowLen + Math.sin(ha - 2.5) * 4
          );
        }
      } else if (probe.fieldMag > 0.1) {
        // 无信号源时显示引力方向
        const nx = probe.fieldGx / probe.fieldMag;
        const ny = probe.fieldGy / probe.fieldMag;
        const arrowLen = 10;
        const ha = Math.atan2(ny, nx);

        this.graphics.lineStyle(1, 0x44ffcc, alpha * 0.6);
        this.graphics.lineBetween(px, py, px + nx * arrowLen, py + ny * arrowLen);
        this.graphics.lineBetween(
          px + nx * arrowLen, py + ny * arrowLen,
          px + nx * arrowLen + Math.cos(ha + 2.5) * 3,
          py + ny * arrowLen + Math.sin(ha + 2.5) * 3
        );
        this.graphics.lineBetween(
          px + nx * arrowLen, py + ny * arrowLen,
          px + nx * arrowLen + Math.cos(ha - 2.5) * 3,
          py + ny * arrowLen + Math.sin(ha - 2.5) * 3
        );
      }
    }
  }

  getProbeCount() {
    return this.probes.length;
  }
}
