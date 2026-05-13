import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  WORMHOLE_DETECT_RANGE,
  WORMHOLE_REFRESH_INTERVAL,
  WORLD_SIZE,
  RETROFIT_TYPES,
} from '../core/Constants.js';

// 环面最短距离
function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

/**
 * WormholeSystem -- 虫洞探索器玩法
 *
 * 装备后立刻在当前星域生成一个隐藏虫洞：
 *   - 虫洞不可见，除非靠近 WORMHOLE_DETECT_RANGE
 *   - 按 E 显示方向箭头（紫色，持续3秒）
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

    // E 键显示方向
    this._eKey = scene.input.keyboard.addKey('E');
    this._eWasDown = false;

    // F 键进入虫洞
    this._fKey = scene.input.keyboard.addKey('F');
    this._fWasDown = false;

    // 方向箭头（紫色）
    this._arrowGfx = scene.add.graphics();
    this._arrowGfx.setScrollFactor(0);
    this._arrowGfx.setDepth(140);
    this._arrowAlpha = 0;
    this._arrowTimer = 0;
    this._arrowDuration = 3;

    // 靠近时的涟漪动画
    this._rippleGfx = scene.add.graphics();
    this._rippleGfx.setDepth(3);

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

    this._arrowTarget = null;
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
  }

  _despawnWormhole() {
    this.wormhole = null;
    this._refreshTimer = 0;
    this._promptText.setAlpha(0);
    this._arrowGfx.clear();
    this._rippleGfx.clear();
  }

  /**
   * 每帧更新
   */
  update(dt, time) {
    const equipped = GameState.equippedRetrofit === RETROFIT_TYPES.WORMHOLE;

    if (!equipped) {
      if (this.wormhole) this._despawnWormhole();
      this._arrowGfx.clear();
      this._rippleGfx.clear();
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

    // E 键：显示方向箭头
    const eDown = this._eKey.isDown;
    if (eDown && !this._eWasDown) {
      this._onDetectPress();
    }
    this._eWasDown = eDown;

    // F 键：进入虫洞
    const fDown = this._fKey.isDown;
    if (fDown && !this._fWasDown) {
      this._onEnterPress();
    }
    this._fWasDown = fDown;

    // 箭头淡出
    if (this._arrowTimer > 0) {
      this._arrowTimer -= dt;
      this._arrowAlpha = Math.min(1, this._arrowTimer / 0.5);
      if (this._arrowTimer <= 0) this._arrowAlpha = 0;
    }

    this._drawRipples(time);
    this._drawDirectionArrow();
    this._updatePrompt(time);
  }

  /**
   * 按 E 显示虫洞方向（紫色箭头，持续3秒）
   */
  _onDetectPress() {
    if (!this.wormhole || !this.wormhole.active) return;
    const ship = this.physics.ship;
    if (!ship) return;

    this._arrowTimer = this._arrowDuration;
    this._arrowTarget = { x: this.wormhole.x, y: this.wormhole.y };
    EventBus.emit('wormhole:detect');
  }

  /**
   * 按 F 进入虫洞（需要在 WORMHOLE_DETECT_RANGE 内）
   */
  _onEnterPress() {
    if (!this.wormhole || !this.wormhole.active) return;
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
   * 获取虫洞可见状态（靠近时才可见）
   */
  isWormholeVisible() {
    if (!this.wormhole || !this.wormhole.active) return false;
    const ship = this.physics.ship;
    if (!ship) return false;
    const dx = wrapDelta(this.wormhole.x - ship.x);
    const dy = wrapDelta(this.wormhole.y - ship.y);
    return Math.sqrt(dx * dx + dy * dy) < WORMHOLE_DETECT_RANGE;
  }

  /**
   * 涟漪动画（靠近虫洞时显示）
   */
  _drawRipples(time) {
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
   * 方向箭头（紫色，屏幕边缘指向虫洞）
   */
  _drawDirectionArrow() {
    this._arrowGfx.clear();
    if (this._arrowAlpha < 0.01 || !this._arrowTarget) return;

    const cam = this.scene.cameras.main;
    const sw = cam.width;
    const sh = cam.height;
    const ship = this.physics.ship;
    const margin = 50;
    const a = this._arrowAlpha;
    const sx = ship.x;
    const sy = ship.y;

    const dx = wrapDelta(this._arrowTarget.x - sx);
    const dy = wrapDelta(this._arrowTarget.y - sy);
    const dist = Math.sqrt(dx * dx + dy * dy);

    const angle = Math.atan2(dy, dx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfW = sw / 2 - margin;
    const halfH = sh / 2 - margin;

    let ax, ay;
    if (Math.abs(cos) * halfH > Math.abs(sin) * halfW) {
      ax = cos > 0 ? sw - margin : margin;
      ay = sh / 2 + sin * halfW / Math.abs(cos);
    } else {
      ax = sw / 2 + cos * halfH / Math.abs(sin);
      ay = sin > 0 ? sh - margin : margin;
    }
    ax = Math.max(margin, Math.min(sw - margin, ax));
    ay = Math.max(margin, Math.min(sh - margin, ay));

    const ha = Math.atan2(sin, cos);
    const s = 9;
    const tipX = ax + cos * s;
    const tipY = ay + sin * s;
    const lx = ax + Math.cos(ha + 2.4) * s;
    const ly = ay + Math.sin(ha + 2.4) * s;
    const rx = ax + Math.cos(ha - 2.4) * s;
    const ry = ay + Math.sin(ha - 2.4) * s;

    const color = 0xaa44ff;
    this._arrowGfx.lineStyle(1.5, color, a * 0.8);
    this._arrowGfx.lineBetween(lx, ly, tipX, tipY);
    this._arrowGfx.lineBetween(rx, ry, tipX, tipY);

    const tailX = ax - cos * 20;
    const tailY = ay - sin * 20;
    this._arrowGfx.lineStyle(0.8, color, a * 0.3);
    this._arrowGfx.lineBetween(ax - cos * 6, ay - sin * 6, tailX, tailY);

    // 距离标签
    const distText = dist >= 1000 ? `${(dist / 1000).toFixed(1)}k` : `${Math.round(dist)}`;
    this._arrowGfx.fillStyle(color, a * 0.6);
    this._arrowGfx.fillRect(ax - 12, ay - 22, 24, 12);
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

  /**
   * 获取虫洞信息（供 DirectionArrows 等使用）
   */
  getWormhole() {
    return this.wormhole;
  }

  /**
   * 获取刷新倒计时（供 HUD 显示）
   */
  getRefreshCountdown() {
    return Math.max(0, WORMHOLE_REFRESH_INTERVAL - this._refreshTimer);
  }

  destroy() {
    this._arrowGfx.destroy();
    this._rippleGfx.destroy();
    this._promptText.destroy();
  }
}
