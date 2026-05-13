import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  WORMHOLE_DETECT_RANGE,
  WORMHOLE_REFRESH_INTERVAL,
  WORLD_SIZE,
  RETROFIT_TYPES,
} from '../core/Constants.js';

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
 * WormholeSystem -- 虫洞探索器玩法
 *
 * 装备后立刻在当前星域生成一个隐藏虫洞：
 *   - 虫洞不可见，除非靠近 WORMHOLE_DETECT_RANGE
 *   - 按 E 在飞船位置设下探测器，探测器箭头指向虫洞位置
 *   - 虫洞位置每30秒刷新一次
 *   - 靠近后按 F 进入虫洞空间
 */
export default class WormholeSystem {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    // 虫洞状态
    this.wormhole = null; // { x, y, active }
    this._refreshTimer = 0;

    // E 键设下探测器
    this._eKey = scene.input.keyboard.addKey('E');
    this._eKey.on('down', () => this._deployDetector());

    // F 键进入虫洞
    this._fKey = scene.input.keyboard.addKey('F');
    this._fWasDown = false;

    // 探测器列表（世界坐标绘制）
    this._detectors = [];
    this._maxDetectors = 5;

    this._detectorGfx = scene.add.graphics();
    this._detectorGfx.setDepth(3);

    // "F 进入虫洞" 提示
    this._promptText = scene.add.text(
      scene.cameras.main.width / 2,
      scene.cameras.main.height / 2 - 80,
      'F 进入虫洞',
      {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#aa44ff',
        align: 'center',
      }
    );
    this._promptText.setOrigin(0.5);
    this._promptText.setScrollFactor(0);
    this._promptText.setDepth(150);
    this._promptText.setAlpha(0);
  }

  /**
   * 在当前星域随机生成虫洞（远离天体）
   */
  _spawnWormhole() {
    const bodies = this.physics.bodies;
    const W = WORLD_SIZE;
    let x, y, valid;
    let attempts = 0;

    do {
      x = (Math.random() - 0.5) * W * 0.7;
      y = (Math.random() - 0.5) * W * 0.7;
      valid = true;
      for (const body of bodies) {
        const dx = wrapDelta(body.x - x);
        const dy = wrapDelta(body.y - y);
        if (dx * dx + dy * dy < 200 * 200) {
          valid = false;
          break;
        }
      }
      attempts++;
    } while (!valid && attempts < 50);

    this.wormhole = { x, y, active: true };
    this._refreshTimer = 0;
  }

  /**
   * 刷新虫洞位置（30秒周期）
   */
  _refreshWormhole() {
    const bodies = this.physics.bodies;
    const W = WORLD_SIZE;
    let x, y, valid;
    let attempts = 0;

    do {
      x = (Math.random() - 0.5) * W * 0.7;
      y = (Math.random() - 0.5) * W * 0.7;
      valid = true;
      for (const body of bodies) {
        const dx = wrapDelta(body.x - x);
        const dy = wrapDelta(body.y - y);
        if (dx * dx + dy * dy < 200 * 200) {
          valid = false;
          break;
        }
      }
      attempts++;
    } while (!valid && attempts < 50);

    this.wormhole.x = x;
    this.wormhole.y = y;
    this._refreshTimer = 0;
    // 刷新后清除旧探测器（方向已失效）
    this._detectors = [];
  }

  _despawnWormhole() {
    this.wormhole = null;
    this._refreshTimer = 0;
    this._detectors = [];
    this._promptText.setAlpha(0);
    this._detectorGfx.clear();
  }

  /**
   * 按 E 设下探测器（在飞船当前位置）
   */
  _deployDetector() {
    if (!this.wormhole || !this.wormhole.active) return;
    if (GameState.equippedRetrofit !== RETROFIT_TYPES.WORMHOLE) return;
    if (!this.physics || !this.physics.ship) return;
    const ship = this.physics.ship;
    if (!ship) return;

    if (this._detectors.length >= this._maxDetectors) {
      this._detectors.shift();
    }

    this._detectors.push({
      x: ship.x,
      y: ship.y,
      age: 0,
      lifetime: 20,
    });

    EventBus.emit('wormhole:detect');
  }

  /**
   * 每帧更新
   */
  update(dt, time) {
    const equipped = GameState.equippedRetrofit === RETROFIT_TYPES.WORMHOLE;

    if (!equipped) {
      if (this.wormhole) this._despawnWormhole();
      this._detectorGfx.clear();
      this._promptText.setAlpha(0);
      return;
    }

    // 装备后立刻生成虫洞
    if (!this.wormhole) {
      this._spawnWormhole();
    }

    // 30秒刷新位置
    this._refreshTimer += dt;
    if (this._refreshTimer >= WORMHOLE_REFRESH_INTERVAL) {
      this._refreshWormhole();
    }

    // 更新探测器寿命
    for (let i = this._detectors.length - 1; i >= 0; i--) {
      this._detectors[i].age += dt;
      if (this._detectors[i].age > this._detectors[i].lifetime) {
        this._detectors.splice(i, 1);
      }
    }

    // F 键：进入虫洞
    const fDown = this._fKey.isDown;
    if (fDown && !this._fWasDown) {
      this._onEnterPress();
    }
    this._fWasDown = fDown;

    // 绘制
    this._drawDetectors(time);
    this._drawRipples(time);
    this._updatePrompt(time);
  }

  /**
   * 按 F 进入虫洞（需要在 WORMHOLE_DETECT_RANGE 内）
   */
  _onEnterPress() {
    if (!this.wormhole || !this.wormhole.active) return;
    if (!this.physics || !this.physics.ship) return;
    const ship = this.physics.ship;
    if (!ship) return;

    const dx = wrapDelta(this.wormhole.x - ship.x);
    const dy = wrapDelta(this.wormhole.y - ship.y);
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < WORMHOLE_DETECT_RANGE) {
      EventBus.emit('wormhole:enter', {
        lastDockedStation: GameState.lastDockedStation,
      });
      this._despawnWormhole();
    }
  }

  /**
   * 虫洞是否可见（靠近时才可见）
   */
  isWormholeVisible() {
    if (!this.wormhole || !this.wormhole.active) return false;
    if (!this.physics || !this.physics.ship) return false;
    const ship = this.physics.ship;
    if (!ship) return false;
    const dx = wrapDelta(this.wormhole.x - ship.x);
    const dy = wrapDelta(this.wormhole.y - ship.y);
    return Math.sqrt(dx * dx + dy * dy) < WORMHOLE_DETECT_RANGE;
  }

  /**
   * 绘制探测器（紫色圆点 + 紫色箭头指向虫洞）
   */
  _drawDetectors(time) {
    this._detectorGfx.clear();
    if (!this.wormhole || !this.wormhole.active) return;
    if (!this.physics || !this.physics.ship) return;

    const sx = this.physics.ship.x;
    const sy = this.physics.ship.y;

    for (const det of this._detectors) {
      const lifeRatio = 1 - (det.age / det.lifetime);
      const alpha = lifeRatio * 0.8;

      const px = wrapNear(det.x, sx);
      const py = wrapNear(det.y, sy);

      // 探测器中心点（紫色）
      this._detectorGfx.fillStyle(0xaa44ff, alpha);
      this._detectorGfx.fillCircle(px, py, 3);

      // 扩散波纹（紫色）
      for (let i = 0; i < 3; i++) {
        const ringAge = (det.age * 0.5 + i * 0.3) % 1.5;
        const ringR = 8 + ringAge * 25;
        const ringAlpha = alpha * (1 - ringAge / 1.5) * 0.3;
        if (ringAlpha > 0.01) {
          this._detectorGfx.lineStyle(0.8, 0xaa44ff, ringAlpha);
          this._detectorGfx.strokeCircle(px, py, ringR);
        }
      }

      // 箭头指向虫洞
      const dx = wrapDelta(this.wormhole.x - det.x);
      const dy = wrapDelta(this.wormhole.y - det.y);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 3) {
        const nx = dx / dist;
        const ny = dy / dist;
        const arrowLen = 12;
        const ha = Math.atan2(ny, nx);

        this._detectorGfx.lineStyle(1.5, 0xaa44ff, alpha);
        this._detectorGfx.lineBetween(px, py, px + nx * arrowLen, py + ny * arrowLen);
        this._detectorGfx.lineBetween(
          px + nx * arrowLen, py + ny * arrowLen,
          px + nx * arrowLen + Math.cos(ha + 2.5) * 4,
          py + ny * arrowLen + Math.sin(ha + 2.5) * 4
        );
        this._detectorGfx.lineBetween(
          px + nx * arrowLen, py + ny * arrowLen,
          px + nx * arrowLen + Math.cos(ha - 2.5) * 4,
          py + ny * arrowLen + Math.sin(ha - 2.5) * 4
        );

        // 距离标签（探测器旁）
        const distLabel = dist >= 1000 ? `${(dist / 1000).toFixed(1)}k` : `${Math.round(dist)}`;
        this._detectorGfx.fillStyle(0xaa44ff, alpha * 0.5);
        this._detectorGfx.fillRect(px - 10, py - 18, 20, 10);
      }
    }
  }

  /**
   * 涟漪动画（靠近虫洞时显示）
   */
  _drawRipples(time) {
    if (!this._rippleGfx) {
      this._rippleGfx = this.scene.add.graphics();
      this._rippleGfx.setDepth(3);
    }
    this._rippleGfx.clear();
    if (!this.isWormholeVisible()) return;

    const wh = this.wormhole;
    const color = 0xaa44ff;

    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.002 + i * (Math.PI * 2 / 3)) % (Math.PI * 2);
      const rippleR = 20 + (phase / (Math.PI * 2)) * 80;
      const rippleA = (1 - phase / (Math.PI * 2)) * 0.5;

      this._rippleGfx.lineStyle(1.5, color, rippleA);
      this._rippleGfx.strokeCircle(wh.x, wh.y, rippleR);
    }

    const glowPulse = 0.4 + Math.sin(time * 0.005) * 0.3;
    this._rippleGfx.fillStyle(color, glowPulse * 0.3);
    this._rippleGfx.fillCircle(wh.x, wh.y, 15);
    this._rippleGfx.fillStyle(color, glowPulse * 0.5);
    this._rippleGfx.fillCircle(wh.x, wh.y, 6);
  }

  /**
   * "F 进入虫洞" 提示（靠近时显示）
   */
  _updatePrompt(time) {
    if (!this.isWormholeVisible()) {
      this._promptText.setAlpha(0);
      return;
    }
    const pulse = 0.5 + Math.sin(time * 0.003) * 0.3;
    this._promptText.setAlpha(pulse);
  }

  getWormhole() {
    return this.wormhole;
  }

  getRefreshCountdown() {
    return Math.max(0, WORMHOLE_REFRESH_INTERVAL - this._refreshTimer);
  }

  destroy() {
    this._detectorGfx.destroy();
    if (this._rippleGfx) this._rippleGfx.destroy();
    this._promptText.destroy();
  }
}
