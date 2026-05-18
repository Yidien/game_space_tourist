import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  SIGNAL_SOURCE_COUNT, SIGNAL_SOURCE_REFRESH, SIGNAL_SCAN_TIME,
  SIGNAL_REWARD, WORLD_SIZE, RETROFIT_TYPES,
} from '../core/Constants.js';

function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

/**
 * SignalSourceSystem — 遗迹信号源（完全虚拟，不碰 physics.bodies）
 *
 * 装备探针后激活。信号源可见（橙色脉冲圆环），靠近自动减速并开始扫描。
 * 不需要入轨，只需靠近信号源即可触发扫描进度条。
 */
export default class SignalSourceSystem {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    this.signalSources = [];
    this._initialized = false;
    this.refreshTimer = 0;
    this._scanning = false;
    this._scanProgress = 0;
    this._scanTargetIndex = -1;

    this._eKey = scene.input.keyboard.addKey('E');
    this._eWasDown = false;

    this._pulseGfx = scene.add.graphics();
    this._pulseGfx.setDepth(3);

    this._scanGfx = scene.add.graphics();
    this._scanGfx.setDepth(10);

    this._arrowGfx = scene.add.graphics();
    this._arrowGfx.setScrollFactor(0).setDepth(140);
    this._arrowAlpha = 0;
    this._arrowTimer = 0;
    this._arrowTarget = null;

    this._hudText = scene.add.text(14, 120, '', {
      fontFamily: 'monospace', fontSize: '12px', color: '#ff8844',
    });
    this._hudText.setScrollFactor(0).setDepth(100).setAlpha(0);

    // 装备探针时初始化
    EventBus.on('retrofit:changed', () => {
      this._initialized = false;
      this.signalSources = [];
      this._scanning = false;
      this._scanProgress = 0;
      this._scanTargetIndex = -1;
      if (GameState.equippedRetrofit === RETROFIT_TYPES.PROBE) {
        this._initSources();
      }
    });

    // 切换星域时重新生成信号源（当前星域专用）
    EventBus.on('region:changed', () => {
      this._initialized = false;
      this.signalSources = [];
      this._scanning = false;
      this._scanProgress = 0;
      this._scanTargetIndex = -1;
      if (GameState.equippedRetrofit === RETROFIT_TYPES.PROBE) {
        this._initSources();
      }
    });
  }

  _initSources() {
    if (this._initialized) return;
    this._initialized = true;
    this.signalSources = [];
    this.refreshTimer = SIGNAL_SOURCE_REFRESH;

    const bodies = this.physics.bodies;
    const W = WORLD_SIZE;

    for (let i = 0; i < SIGNAL_SOURCE_COUNT; i++) {
      let x, y, valid, attempts = 0;
      do {
        x = (Math.random() - 0.5) * W * 0.8;
        y = (Math.random() - 0.5) * W * 0.8;
        valid = true;
        for (const body of bodies) {
          const dx = wrapDelta(body.x - x);
          const dy = wrapDelta(body.y - y);
          if (dx * dx + dy * dy < 150 * 150) { valid = false; break; }
        }
        attempts++;
      } while (!valid && attempts < 50);

      this.signalSources.push({
        x, y, active: true, scanned: false, scanProgress: 0,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  _refreshSources() {
    if (this._scanning) {
      this._scanning = false;
      this._scanProgress = 0;
      this._scanTargetIndex = -1;
    }

    const bodies = this.physics.bodies;
    const W = WORLD_SIZE;

    for (const src of this.signalSources) {
      let x, y, valid, attempts = 0;
      do {
        x = (Math.random() - 0.5) * W * 0.8;
        y = (Math.random() - 0.5) * W * 0.8;
        valid = true;
        for (const body of bodies) {
          const dx = wrapDelta(body.x - x);
          const dy = wrapDelta(body.y - y);
          if (dx * dx + dy * dy < 150 * 150) { valid = false; break; }
        }
        attempts++;
      } while (!valid && attempts < 50);

      src.x = x;
      src.y = y;
      src.active = true;
      src.scanned = false;
      src.scanProgress = 0;
    }
    this.refreshTimer = SIGNAL_SOURCE_REFRESH;
  }

  update(dt, time) {
    const equipped = GameState.equippedRetrofit === RETROFIT_TYPES.PROBE;
    this._hudText.setAlpha(equipped && this._initialized ? 1 : 0);

    if (!equipped || !this._initialized) {
      // 探针已装备但信号源未初始化 → 重新初始化
      if (equipped && !this._initialized) {
        this._initSources();
      }
      if (!equipped || !this._initialized) {
        this._pulseGfx.clear();
        this._scanGfx.clear();
        this._arrowGfx.clear();
        return;
      }
    }

    if (this.refreshTimer > 0) {
      this.refreshTimer -= dt;
      if (this.refreshTimer <= 0) this._refreshSources();
    }

    this._checkOrbitScan(dt);

    const eDown = this._eKey.isDown;
    if (eDown && !this._eWasDown) this._onDetectPress();
    this._eWasDown = eDown;

    if (this._arrowTimer > 0) {
      this._arrowTimer -= dt;
      this._arrowAlpha = Math.min(1, this._arrowTimer / 0.5);
      if (this._arrowTimer <= 0) { this._arrowAlpha = 0; this._arrowTarget = null; }
    }

    this._drawPulseAnimations(time);
    this._drawArrow();
    this._drawScanProgress(time);

    const secs = Math.ceil(this.refreshTimer);
    const activeCount = this.signalSources.filter(s => s.active && !s.scanned).length;
    this._hudText.setText(`遗迹信号: ${activeCount}个 | 刷新 ${secs}s`);
  }

  _checkOrbitScan(dt) {
    const ship = this.physics.ship;
    if (!ship) return;

    for (let i = 0; i < this.signalSources.length; i++) {
      const src = this.signalSources[i];
      if (!src.active || src.scanned) continue;

      const dx = wrapDelta(src.x - ship.x);
      const dy = wrapDelta(src.y - ship.y);
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 30) {
        if (!this._scanning || this._scanTargetIndex !== i) {
          this._scanning = true;
          this._scanProgress = 0;
          this._scanTargetIndex = i;
          EventBus.emit('signal:scanStart');
        }
        this._scanProgress += dt;
        src.scanProgress = this._scanProgress / SIGNAL_SCAN_TIME;

        if (this._scanProgress >= SIGNAL_SCAN_TIME) {
          src.scanned = true;
          src.active = false;
          this._scanning = false;
          this._scanProgress = 0;
          this._scanTargetIndex = -1;
          GameState.addCredits(SIGNAL_REWARD);
          EventBus.emit('signal:scanComplete', { reward: SIGNAL_REWARD });
        }
        return;
      }
    }

    if (this._scanning) {
      this._scanning = false;
      this._scanProgress = 0;
      this._scanTargetIndex = -1;
    }
  }

  _onDetectPress() {
    const ship = this.physics.ship;
    if (!ship) return;
    let nearestDist = Infinity, nearestSrc = null;
    for (const src of this.signalSources) {
      if (!src.active || src.scanned) continue;
      const dx = wrapDelta(src.x - ship.x);
      const dy = wrapDelta(src.y - ship.y);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < nearestDist) { nearestDist = dist; nearestSrc = src; }
    }
    if (nearestSrc) {
      this._arrowTimer = 3;
      this._arrowTarget = nearestSrc;
      EventBus.emit('signal:detect');
    }
  }

  _drawPulseAnimations(time) {
    this._pulseGfx.clear();
    for (const src of this.signalSources) {
      if (!src.active || src.scanned) continue;
      const pulse = 0.6 + Math.sin(time * 0.004 + src.pulsePhase) * 0.4;
      const radius = 8 + Math.sin(time * 0.003 + src.pulsePhase) * 4;

      this._pulseGfx.lineStyle(1.5, 0xff8844, pulse * 0.3);
      this._pulseGfx.strokeCircle(src.x, src.y, radius + 10 + Math.sin(time * 0.005) * 5);
      this._pulseGfx.lineStyle(2, 0xff8844, pulse * 0.5);
      this._pulseGfx.strokeCircle(src.x, src.y, radius);
      this._pulseGfx.fillStyle(0xff8844, pulse * 0.7);
      this._pulseGfx.fillCircle(src.x, src.y, 3);
    }
  }

  _drawArrow() {
    this._arrowGfx.clear();
    if (!this._arrowTarget || this._arrowAlpha <= 0) return;
    const ship = this.physics.ship;
    if (!ship) return;

    const src = this._arrowTarget;
    const dx = wrapDelta(src.x - ship.x);
    const dy = wrapDelta(src.y - ship.y);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 20) return;

    // 转换为屏幕坐标（_arrowGfx 的 scrollFactor=0）
    const cam = this.scene.cameras.main;
    const shipSX = cam.width / 2;
    const shipSY = cam.height / 2;
    const nx = dx / dist;
    const ny = dy / dist;
    const len = 15;
    const px = shipSX + nx * len;
    const py = shipSY + ny * len;
    const a = this._arrowAlpha;

    this._arrowGfx.lineStyle(2, 0xff8844, a);
    this._arrowGfx.lineBetween(shipSX, shipSY, px, py);

    const ha = Math.atan2(ny, nx);
    this._arrowGfx.lineBetween(px, py, px + Math.cos(ha + 2.5) * 5, py + Math.sin(ha + 2.5) * 5);
    this._arrowGfx.lineBetween(px, py, px + Math.cos(ha - 2.5) * 5, py + Math.sin(ha - 2.5) * 5);
  }

  _drawScanProgress(time) {
    this._scanGfx.clear();
    if (!this._scanning || this._scanTargetIndex < 0) return;
    const src = this.signalSources[this._scanTargetIndex];
    if (!src) return;
    const progress = Math.min(src.scanProgress, 1);
    const r = 30;
    this._scanGfx.lineStyle(3, 0x333333, 0.5);
    this._scanGfx.strokeCircle(src.x, src.y, r);
    const endAngle = -Math.PI / 2 + progress * Math.PI * 2;
    this._scanGfx.lineStyle(3, 0xff8844, 0.9);
    this._scanGfx.beginPath();
    this._scanGfx.arc(src.x, src.y, r, -Math.PI / 2, endAngle, false);
    this._scanGfx.strokePath();
  }

  areAllScanned() {
    return this.signalSources.length > 0 && this.signalSources.every(s => s.scanned);
  }

  destroy() {
    this._arrowGfx.destroy();
    this._pulseGfx.destroy();
    this._scanGfx.destroy();
    this._hudText.destroy();
  }
}
