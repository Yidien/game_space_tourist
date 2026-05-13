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

// 环面最短距离
function wrapDelta(d) {
  const W = WORLD_SIZE;
  d = ((d % W) + W) % W;
  return d > W / 2 ? d - W : d;
}

/**
 * SignalSourceSystem -- manages ancient signal sources in the current region.
 * Equip the probe retrofit to activate. Press E to detect direction, orbit
 * a signal source to begin scanning, complete scan to earn credits.
 */
export default class SignalSourceSystem {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    // Signal source data: virtual objects (not added to physics.bodies)
    this.signalSources = [];
    this._sourceBodyIndices = [];
    this.refreshTimer = 0;
    this._initialized = false;

    // E key
    this._eKey = scene.input.keyboard.addKey('E');
    this._eWasDown = false;

    // Direction arrow graphics (orange)
    this._arrowGfx = scene.add.graphics();
    this._arrowGfx.setScrollFactor(0);
    this._arrowGfx.setDepth(140);
    this._arrowAlpha = 0;
    this._arrowTimer = 0;
    this._arrowDuration = 3;

    // Scan state
    this._scanning = false;
    this._scanProgress = 0;
    this._scanTargetIndex = -1;

    // HUD text for probe countdown
    this._hudText = scene.add.text(14, 120, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#ff8844',
    });
    this._hudText.setScrollFactor(0);
    this._hudText.setDepth(100);
    this._hudText.setAlpha(0);

    // Signal source pulse graphics
    this._pulseGfx = scene.add.graphics();
    this._pulseGfx.setDepth(3);

    // Scan progress graphics
    this._scanGfx = scene.add.graphics();
    this._scanGfx.setDepth(10);

    // Listen for retrofit changes to init/cleanup
    this._unsub = EventBus.on('retrofit:changed', (id) => {
      if (id === RETROFIT_TYPES.PROBE) {
        this._initSources();
      }
      // 换其他装备时不清除信号源，避免破坏天体索引
    });
  }

  /**
   * 初始化信号源位置并加入物理引擎（只追加到末尾，不破坏已有索引）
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
      let x, y, valid;
      let attempts = 0;
      do {
        x = (Math.random() - 0.5) * W * 0.8;
        y = (Math.random() - 0.5) * W * 0.8;
        valid = true;
        for (const body of bodies) {
          const dx = wrapDelta(body.x - x);
          const dy = wrapDelta(body.y - y);
          if (dx * dx + dy * dy < 150 * 150) {
            valid = false;
            break;
          }
        }
        attempts++;
      } while (!valid && attempts < 50);

      this.signalSources.push({
        x, y,
        active: true,
        scanned: false,
        scanProgress: 0,
        pulsePhase: Math.random() * Math.PI * 2,
      });

      // 追加到末尾，记录索引（不破坏已有天体的索引）
      const idx = bodies.length;
      this._sourceBodyIndices.push(idx);
      bodies.push({
        x, y,
        mass: 0,
        type: 'signal_source',
        radius: 3,
        orbitRadii: [15, 25],
        vx: 0, vy: 0,
        id: `signal_${i}`,
        _signalIndex: i,
      });
    }
  }

  /**
   * 刷新信号源位置（只更新坐标，不增删物理体）
   */
  _refreshSources() {
    const bodies = this.physics.bodies;
    const W = WORLD_SIZE;

    for (let i = 0; i < this.signalSources.length; i++) {
      const src = this.signalSources[i];
      let x, y, valid;
      let attempts = 0;
      do {
        x = (Math.random() - 0.5) * W * 0.8;
        y = (Math.random() - 0.5) * W * 0.8;
        valid = true;
        for (const body of bodies) {
          if (body.type === 'signal_source') continue;
          const dx = wrapDelta(body.x - x);
          const dy = wrapDelta(body.y - y);
          if (dx * dx + dy * dy < 150 * 150) {
            valid = false;
            break;
          }
        }
        attempts++;
      } while (!valid && attempts < 50);

      src.x = x;
      src.y = y;
      src.active = true;
      src.scanned = false;
      src.scanProgress = 0;

      // 同步更新物理体位置
      if (i < this._sourceBodyIndices.length) {
        const body = bodies[this._sourceBodyIndices[i]];
        if (body) { body.x = x; body.y = y; }
      }
    }
    this.refreshTimer = SIGNAL_SOURCE_REFRESH;
  }

  /**
   * 清除信号源状态（不移除物理体，避免破坏索引）
   */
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

  /**
   * Update loop -- called each frame from GameScene.
   */
  update(dt, time) {
    const equipped = GameState.equippedRetrofit === RETROFIT_TYPES.PROBE;

    // HUD visibility
    this._hudText.setAlpha(equipped ? 1 : 0);

    if (!equipped || !this._initialized) {
      this._arrowGfx.clear();
      this._pulseGfx.clear();
      this._scanGfx.clear();
      return;
    }

    // Refresh timer
    if (this.refreshTimer > 0) {
      this.refreshTimer -= dt;
      if (this.refreshTimer <= 0) {
        this._refreshSources();
      }
    }

    // Check if ship is orbiting any signal source
    this._checkOrbitScan(dt, time);

    // E key detection (edge trigger)
    const eDown = this._eKey.isDown;
    if (eDown && !this._eWasDown) {
      this._onDetectPress();
    }
    this._eWasDown = eDown;

    // Update arrow fade
    if (this._arrowTimer > 0) {
      this._arrowTimer -= dt;
      this._arrowAlpha = Math.min(1, this._arrowTimer / 0.5);
      if (this._arrowTimer <= 0) {
        this._arrowAlpha = 0;
      }
    }

    // Draw visuals
    this._drawPulseAnimations(time);
    this._drawDirectionArrow();
    this._drawScanProgress(time);

    // HUD text
    const secs = Math.ceil(this.refreshTimer);
    const activeCount = this.signalSources.filter(s => s.active && !s.scanned).length;
    this._hudText.setText(`遗迹信号: ${activeCount}个 | 刷新 ${secs}s`);
  }

  /**
   * Check if ship is orbiting a signal source position.
   * Signal sources are virtual -- check proximity instead of physics orbit.
   */
  _checkOrbitScan(dt, time) {
    const ship = this.physics.ship;
    if (!ship) return;

    // 飞船自由飞行时，靠近信号源即开始扫描（无需入轨）
    const sx = ship.x, sy = ship.y;

    for (let i = 0; i < this.signalSources.length; i++) {
      const src = this.signalSources[i];
      if (!src.active || src.scanned) continue;

      const dx = wrapDelta(src.x - sx);
      const dy = wrapDelta(src.y - sy);
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 30) {
        // 足够近，开始扫描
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

          // 标记物理体为已扫描（变灰）
          for (const body of this.physics.bodies) {
            if (body.type === 'signal_source' && body._signalIndex === i) {
              body._scanned = true;
              break;
            }
          }

          GameState.addCredits(SIGNAL_REWARD);
          EventBus.emit('signal:scanComplete', { reward: SIGNAL_REWARD });
        }
        return;
      }
    }

    // 远离信号源，中断扫描
    if (this._scanning) {
      this._scanning = false;
      this._scanProgress = 0;
      this._scanTargetIndex = -1;
    }
  }

  /**
   * E key pressed -- show direction arrows to nearest unscanned signal source.
   */
  _onDetectPress() {
    // Find nearest unscanned source
    const ship = this.physics.ship;
    if (!ship) return;

    let nearestDist = Infinity;
    let nearestSrc = null;

    for (const src of this.signalSources) {
      if (!src.active || src.scanned) continue;
      const dx = wrapDelta(src.x - ship.x);
      const dy = wrapDelta(src.y - ship.y);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestSrc = src;
      }
    }

    if (nearestSrc) {
      this._arrowTimer = this._arrowDuration;
      this._arrowTarget = nearestSrc;
      EventBus.emit('signal:detect');
    }
  }

  /**
   * Draw pulse animations for active signal sources (visible only when probe equipped).
   */
  _drawPulseAnimations(time) {
    this._pulseGfx.clear();

    for (const src of this.signalSources) {
      if (!src.active || src.scanned) continue;

      const pulse = 0.6 + Math.sin(time * 0.004 + src.pulsePhase) * 0.4;
      const radius = 8 + Math.sin(time * 0.003 + src.pulsePhase) * 4;

      // Outer pulse ring
      this._pulseGfx.lineStyle(1.5, 0xff8844, pulse * 0.3);
      this._pulseGfx.strokeCircle(src.x, src.y, radius + 10 + Math.sin(time * 0.005) * 5);

      // Inner pulse
      this._pulseGfx.lineStyle(2, 0xff8844, pulse * 0.5);
      this._pulseGfx.strokeCircle(src.x, src.y, radius);

      // Center bright point
      this._pulseGfx.fillStyle(0xff8844, pulse * 0.7);
      this._pulseGfx.fillCircle(src.x, src.y, 3);
    }
  }

  /**
   * 箭头已移至 ProbeSystem（画在探测器上），此处留空
   */
  _drawDirectionArrow() {
    this._arrowGfx.clear();
  }

  /**
   * Draw scan progress ring around the signal source being scanned.
   */
  _drawScanProgress(time) {
    this._scanGfx.clear();
    if (!this._scanning || this._scanTargetIndex < 0) return;

    const src = this.signalSources[this._scanTargetIndex];
    if (!src) return;

    const progress = Math.min(src.scanProgress, 1);
    const radius = 30;

    // Background ring
    this._scanGfx.lineStyle(3, 0x333333, 0.5);
    this._scanGfx.strokeCircle(src.x, src.y, radius);

    // Progress arc
    const endAngle = -Math.PI / 2 + progress * Math.PI * 2;
    this._scanGfx.lineStyle(3, 0xff8844, 0.9);
    this._scanGfx.beginPath();
    this._scanGfx.arc(src.x, src.y, radius, -Math.PI / 2, endAngle, false);
    this._scanGfx.strokePath();

    // Percentage text (world coordinates)
    const pct = Math.round(progress * 100);
    // No text in world space -- scanning info shown via EventBus to HUD
  }

  /**
   * Check if all signal sources are scanned.
   */
  areAllScanned() {
    return this.signalSources.length > 0 && this.signalSources.every(s => s.scanned);
  }

  /**
   * Cleanup.
   */
  destroy() {
    if (this._unsub) this._unsub();
    this._arrowGfx.destroy();
    this._pulseGfx.destroy();
    this._scanGfx.destroy();
    this._hudText.destroy();
  }
}
