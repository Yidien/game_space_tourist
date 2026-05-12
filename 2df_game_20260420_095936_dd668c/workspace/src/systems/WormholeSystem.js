import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  WORMHOLE_LIFETIME_MIN,
  WORMHOLE_LIFETIME_MAX,
  WORMHOLE_DETECT_RANGE,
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
 * WormholeSystem -- manages wormhole lifecycle in the current region.
 * Equip the wormhole detector retrofit to activate. Wormholes spawn at
 * random intervals, exist for a random lifetime, then disappear.
 * When the ship is within WORMHOLE_DETECT_RANGE, ripple animation appears
 * and "F Enter Wormhole" prompt is shown. Press F to enter.
 */
export default class WormholeSystem {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;

    // Wormhole state
    this.wormhole = null; // { x, y, active, visible, lifetime, age }
    this.spawnTimer = 0;
    this._nextSpawnDelay = this._randomSpawnDelay();

    // E key for detection
    this._eKey = scene.input.keyboard.addKey('E');
    this._eWasDown = false;

    // F key for entry
    this._fKey = scene.input.keyboard.addKey('F');
    this._fWasDown = false;

    // Direction arrow graphics (purple)
    this._arrowGfx = scene.add.graphics();
    this._arrowGfx.setScrollFactor(0);
    this._arrowGfx.setDepth(140);
    this._arrowAlpha = 0;
    this._arrowTimer = 0;
    this._arrowDuration = 3;

    // Ripple animation graphics
    this._rippleGfx = scene.add.graphics();
    this._rippleGfx.setDepth(3);

    // Prompt text ("F 进入虫洞")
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

    // Arrow target for E key
    this._arrowTarget = null;
  }

  /**
   * Random spawn delay between WORMHOLE_LIFETIME_MIN and WORMHOLE_LIFETIME_MAX.
   * Using the same range for spawn interval as the design doc suggests 30-90s.
   */
  _randomSpawnDelay() {
    return WORMHOLE_LIFETIME_MIN + Math.random() * (WORMHOLE_LIFETIME_MAX - WORMHOLE_LIFETIME_MIN);
  }

  /**
   * Random lifetime for the wormhole.
   */
  _randomLifetime() {
    return WORMHOLE_LIFETIME_MIN + Math.random() * (WORMHOLE_LIFETIME_MAX - WORMHOLE_LIFETIME_MIN);
  }

  /**
   * Spawn a new wormhole at a random position away from bodies.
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

    this.wormhole = {
      x, y,
      active: true,
      visible: false, // Becomes visible when ship is near
      lifetime: this._randomLifetime(),
      age: 0,
      ripples: [],
    };
  }

  /**
   * Remove current wormhole.
   */
  _despawnWormhole() {
    this.wormhole = null;
    this._nextSpawnDelay = this._randomSpawnDelay();
    this.spawnTimer = 0;
    this._promptText.setAlpha(0);
  }

  /**
   * Update loop -- called each frame from GameScene.
   */
  update(dt, time) {
    const equipped = GameState.equippedRetrofit === RETROFIT_TYPES.WORMHOLE;

    if (!equipped) {
      // Clean up if not equipped
      if (this.wormhole) {
        this._despawnWormhole();
      }
      this._arrowGfx.clear();
      this._rippleGfx.clear();
      this._promptText.setAlpha(0);
      this.spawnTimer = 0;
      return;
    }

    // Spawn timer
    if (!this.wormhole) {
      this.spawnTimer += dt;
      if (this.spawnTimer >= this._nextSpawnDelay) {
        this._spawnWormhole();
      }
    } else {
      // Update wormhole age
      this.wormhole.age += dt;
      if (this.wormhole.age >= this.wormhole.lifetime) {
        this._despawnWormhole();
        this._arrowGfx.clear();
        this._rippleGfx.clear();
        return;
      }

      // Check ship distance
      const ship = this.physics.ship;
      if (ship) {
        const dx = wrapDelta(this.wormhole.x - ship.x);
        const dy = wrapDelta(this.wormhole.y - ship.y);
        const dist = Math.sqrt(dx * dx + dy * dy);

        this.wormhole.visible = dist < WORMHOLE_DETECT_RANGE;
      }
    }

    // E key detection (edge trigger)
    const eDown = this._eKey.isDown;
    if (eDown && !this._eWasDown) {
      this._onDetectPress();
    }
    this._eWasDown = eDown;

    // F key entry (edge trigger)
    const fDown = this._fKey.isDown;
    if (fDown && !this._fWasDown) {
      this._onEnterPress();
    }
    this._fWasDown = fDown;

    // Update arrow fade
    if (this._arrowTimer > 0) {
      this._arrowTimer -= dt;
      this._arrowAlpha = Math.min(1, this._arrowTimer / 0.5);
      if (this._arrowTimer <= 0) {
        this._arrowAlpha = 0;
      }
    }

    // Draw visuals
    this._drawRipples(time);
    this._drawDirectionArrow();
    this._updatePrompt(time);
  }

  /**
   * E key pressed -- show direction arrow to wormhole (purple).
   */
  _onDetectPress() {
    if (!this.wormhole || !this.wormhole.active) return;

    const ship = this.physics.ship;
    if (!ship) return;

    const dx = wrapDelta(this.wormhole.x - ship.x);
    const dy = wrapDelta(this.wormhole.y - ship.y);
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < WORLD_SIZE / 2) {
      this._arrowTimer = this._arrowDuration;
      this._arrowTarget = { x: this.wormhole.x, y: this.wormhole.y };
      EventBus.emit('wormhole:detect');
    }
  }

  /**
   * F key pressed -- enter wormhole if ship is close enough.
   */
  _onEnterPress() {
    if (!this.wormhole || !this.wormhole.active || !this.wormhole.visible) return;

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
   * Draw ripple animation when wormhole is visible (ship nearby).
   */
  _drawRipples(time) {
    this._rippleGfx.clear();
    if (!this.wormhole || !this.wormhole.visible) return;

    const wh = this.wormhole;
    const color = 0xaa44ff;

    // Multiple expanding ripple rings
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.002 + i * (Math.PI * 2 / 3)) % (Math.PI * 2);
      const rippleR = 20 + (phase / (Math.PI * 2)) * 80;
      const rippleA = (1 - phase / (Math.PI * 2)) * 0.5;

      this._rippleGfx.lineStyle(1.5, color, rippleA);
      this._rippleGfx.strokeCircle(wh.x, wh.y, rippleR);
    }

    // Center glow
    const glowPulse = 0.4 + Math.sin(time * 0.005) * 0.3;
    this._rippleGfx.fillStyle(color, glowPulse * 0.3);
    this._rippleGfx.fillCircle(wh.x, wh.y, 15);
    this._rippleGfx.fillStyle(color, glowPulse * 0.5);
    this._rippleGfx.fillCircle(wh.x, wh.y, 6);
  }

  /**
   * Draw direction arrow (purple) on screen edge pointing to wormhole.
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

    // Project to screen edge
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

    // Arrow triangle
    const ha = Math.atan2(sin, cos);
    const s = 9;
    const tipX = ax + cos * s;
    const tipY = ay + sin * s;
    const lx = ax + Math.cos(ha + 2.4) * s;
    const ly = ay + Math.sin(ha + 2.4) * s;
    const rx = ax + Math.cos(ha - 2.4) * s;
    const ry = ay + Math.sin(ha - 2.4) * s;

    const color = 0xaa44ff; // Purple
    this._arrowGfx.lineStyle(1.5, color, a * 0.8);
    this._arrowGfx.lineBetween(lx, ly, tipX, tipY);
    this._arrowGfx.lineBetween(rx, ry, tipX, tipY);

    // Tail line
    const tailX = ax - cos * 20;
    const tailY = ay - sin * 20;
    this._arrowGfx.lineStyle(0.8, color, a * 0.3);
    this._arrowGfx.lineBetween(ax - cos * 6, ay - sin * 6, tailX, tailY);
  }

  /**
   * Update "F Enter Wormhole" prompt visibility.
   */
  _updatePrompt(time) {
    if (!this.wormhole || !this.wormhole.visible) {
      this._promptText.setAlpha(0);
      return;
    }

    const pulse = 0.5 + Math.sin(time * 0.003) * 0.3;
    this._promptText.setAlpha(pulse);
  }

  /**
   * Cleanup.
   */
  destroy() {
    this._arrowGfx.destroy();
    this._rippleGfx.destroy();
    this._promptText.destroy();
  }
}
