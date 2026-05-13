import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  SIGNAL_SOURCE_COUNT,
  SIGNAL_SOURCE_REFRESH,
  SIGNAL_SCAN_TIME,
  SIGNAL_REWARD,
  WORLD_SIZE,
  RETROFIT_TYPES,
} from '../core/Constants.js';

function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

/**
 * SignalSourceSystem — 虚拟信号源（不加入 physics.bodies，避免破坏天体索引）
 * 装备探针后激活，刷新时只更新坐标，不增删物理体。
 */
export default class SignalSourceSystem {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    this.signalSources = [];
    this._sourceBodyIndices = [];
    this.refreshTimer = 0;
    this._initialized = false;

    this._eKey = scene.input.keyboard.addKey('E');
    this._eWasDown = false;

    this._arrowGfx = scene.add.graphics();
    this._arrowGfx.setScrollFactor(0);
    this._arrowGfx.setDepth(140);
    this._arrowAlpha = 0;
    this._arrowTimer = 0;
    this._arrowDuration = 3;
    this._arrowTarget = null;

    this._scanning = false;
    this._scanProgress = 0;
    this._scanTargetIndex = -1;

    this._hudText = scene.add.text(14, 120, '', {
      fontFamily: 'monospace', fontSize: '12px', color: '#ff8844',
    });
    this._hudText.setScrollFactor(0).setDepth(100).setAlpha(0);

    this._pulseGfx = scene.add.graphics();
    this._pulseGfx.setDepth(3);
    this._scanGfx = scene.add.graphics();
    this._scanGfx.setDepth(10);

    // 切换改装件时重新初始化（信号源保留在物理体中，只是重置虚拟数据）
    EventBus.on('retrofit:changed', () => {
      this._initialized = false;
      this.signalSources = [];
      this._sourceBodyIndices = [];
      if (GameState.equippedRetrofit === RETROFIT_TYPES.PROBE) {
        this._initSources();
      }
    });
  }

  /**
   * 初始化信号源：追加到 physics.bodies 末尾（不破坏已有索引），记录索引
   */
  _initSources() {
    if (this._initialized) return;
    this._initialized = true;
    this.signalSources = [];
    this._sourceBodyIndices = [];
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

      // 追加物理体到末尾，记录索引
      const bodyIdx = bodies.length;
      this._sourceBodyIndices.push(bodyIdx);
      bodies.push({
        x, y, mass: 5, type: 'signal_source', radius: 3,
        orbitRadii: [15, 25], vx: 0, vy: 0,
        id: `signal_${i}`, _signalIndex: i,
      });
    }
  }

  /**
   * 刷新：原地更新坐标（绝不增删物理体），同步释放入轨飞船
   */
  _refreshSources() {
    // 释放正在入轨/扫描信号源的飞船
    const ship = this.physics.ship;
    if (ship && this._scanning) {
      this._scanning = false;
      this._scanProgress = 0;
      this._scanTargetIndex = -1;
    }
    // 如果飞船正在环绕信号源，释放它
    if (ship && ship.orbiting >= 0) {
      const orbBody = this.physics.bodies[ship.orbiting];
      if (orbBody && orbBody.type === 'signal_source') {
        ship.orbiting = -1;
        ship.inserting = false;
        ship.vx = 0;
        ship.vy = 0;
      }
    }

    const bodies = this.physics.bodies;
    const W = WORLD_SIZE;

    for (let i = 0; i < this.signalSources.length; i++) {
      const src = this.signalSources[i];
      let x, y, valid, attempts = 0;
      do {
        x = (Math.random() - 0.5) * W * 0.8;
        y = (Math.random() - 0.5) * W * 0.8;
        valid = true;
        for (const body of bodies) {
          if (body.type === 'signal_source') continue;
          const dx = wrapDelta(body.x - x);
          const dy = wrapDelta(body.y - y);
          if (dx * dx + dy * dy < 150 * 150) { valid = false; break; }
        }
        attempts++;
      } while (!valid && attempts < 50);

      // 同步更新坐标
      src.x = x;
      src.y = y;
      src.active = true;
      src.scanned = false;
      src.scanProgress = 0;

      if (i < this._sourceBodyIndices.length) {
        const body = bodies[this._sourceBodyIndices[i]];
        if (body) { body.x = x; body.y = y; body._scanned = false; }
      }
    }
    this.refreshTimer = SIGNAL_SOURCE_REFRESH;
  }

  /** 清除虚拟数据（不碰物理体，不破坏索引） */
  _clearSources() {
    this.signalSources = [];
    this._sourceBodyIndices = [];
    this._initialized = false;
    this._scanning = false;
    this._scanProgress = 0;
    this._scanTargetIndex = -1;
    this._arrowAlpha = 0;
    this._arrowTimer = 0;
    this.refreshTimer = 0;
    this._arrowGfx.clear();
    this._pulseGfx.clear();
    this._scanGfx.clear();
    this._hudText.setAlpha(0);
  }

  update(dt, time) {
    const equipped = GameState.equippedRetrofit === RETROFIT_TYPES.PROBE;
    this._hudText.setAlpha(equipped && this._initialized ? 1 : 0);

    if (!equipped || !this._initialized) {
      this._arrowGfx.clear();
      this._pulseGfx.clear();
      this._scanGfx.clear();
      return;
    }

    if (this.refreshTimer > 0) {
      this.refreshTimer -= dt;
      if (this.refreshTimer <= 0) this._refreshSources();
    }

    this._checkOrbitScan(dt, time);

    const eDown = this._eKey.isDown;
    if (eDown && !this._eWasDown) this._onDetectPress();
    this._eWasDown = eDown;

    if (this._arrowTimer > 0) {
      this._arrowTimer -= dt;
      this._arrowAlpha = Math.min(1, this._arrowTimer / 0.5);
      if (this._arrowTimer <= 0) this._arrowAlpha = 0;
    }

    this._drawPulseAnimations(time);
    this._arrowGfx.clear();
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
      this._arrowTimer = this._arrowDuration;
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

  _drawScanProgress(time) {
    this._scanGfx.clear();
    if (!this._scanning || this._scanTargetIndex < 0) return;
    const src = this.signalSources[this._scanTargetIndex];
    if (!src) return;
    const progress = Math.min(src.scanProgress, 1);
    const radius = 30;
    this._scanGfx.lineStyle(3, 0x333333, 0.5);
    this._scanGfx.strokeCircle(src.x, src.y, radius);
    const endAngle = -Math.PI / 2 + progress * Math.PI * 2;
    this._scanGfx.lineStyle(3, 0xff8844, 0.9);
    this._scanGfx.beginPath();
    this._scanGfx.arc(src.x, src.y, radius, -Math.PI / 2, endAngle, false);
    this._scanGfx.strokePath();
  }

  areAllScanned() {
    return this.signalSources.length > 0 && this.signalSources.every(s => s.scanned);
  }

  destroy() {
    if (this._unsub) this._unsub();
    this._arrowGfx.destroy();
    this._pulseGfx.destroy();
    this._scanGfx.destroy();
    this._hudText.destroy();
  }
}
