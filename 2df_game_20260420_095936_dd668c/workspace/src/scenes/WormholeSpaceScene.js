import Phaser from 'phaser';
import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  SCENE_WORMHOLE,
  SCENE_GAME,
  WORMHOLE_SPACE_RADIUS,
  WORMHOLE_SHRINK_RATE_MIN,
  WORMHOLE_SHRINK_RATE_MAX,
  WORMHOLE_TREASURE_COUNT,
  WORMHOLE_TREASURE_SEARCH_TIME,
  COLOR_SHIP,
} from '../core/Constants.js';

/**
 * WormholeSpaceScene -- the interior space reached through a wormhole.
 * Dark background, scattered dim stars, invisible treasures, one exit wormhole,
 * shrinking edge. Probe with E (green=exit, gold=treasure), F to interact.
 */
export default class WormholeSpaceScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_WORMHOLE });
  }

  create(data) {
    this.lastDockedStation = (data && data.lastDockedStation) || GameState.lastDockedStation;
    this._entryPos = (data && data.entryPos) || null;
    this._entryRetrofit = (data && data.entryRetrofit) || GameState.equippedRetrofit;

    // Dark background
    this.cameras.main.setBackgroundColor(0x050510);

    // 保存改装件（进入虫洞前的改装件）
    if (this._entryRetrofit) {
      GameState.wormholeEntryRetrofit = this._entryRetrofit;
    }
    if (this._entryPos) {
      GameState.wormholeEntryPos = this._entryPos;
    }

    // World bounds (centered on 0,0)
    this.worldCenter = { x: 0, y: 0 };

    // Edge radius (shrinks over time)
    this.edgeRadius = WORMHOLE_SPACE_RADIUS;
    this.edgeShrinkRate = WORMHOLE_SHRINK_RATE_MIN + Math.random() * (WORMHOLE_SHRINK_RATE_MAX - WORMHOLE_SHRINK_RATE_MIN);
    this.edgeShrinkTimer = 0;
    this.edgeShrinkChangeInterval = 5 + Math.random() * 10; // Change rate every 5-15s

    // Ship physics (simplified, no gravity)
    this.ship = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    };
    this.shipSpeed = 250;
    this.shipGraphics = null;

    // Scatter dim background stars
    this._createBackgroundStars();

    // Create treasures (invisible until probed)
    this._createTreasures();

    // Create exit wormhole
    this._createExitWormhole();

    // Edge visualization
    this._edgeGfx = this.add.graphics();
    this._edgeGfx.setDepth(1);

    // Probe arrow graphics (for E key)
    this._probeGfx = this.add.graphics();
    this._probeGfx.setScrollFactor(0);
    this._probeGfx.setDepth(150);
    this._probeAlpha = 0;
    this._probeTimer = 0;

    // Treasure collect UI
    this._collectGfx = this.add.graphics();
    this._collectGfx.setDepth(10);
    this._collecting = false;
    this._collectProgress = 0;
    this._collectTargetIndex = -1;
    this._rewardDisplaying = false;
    this._rewardAmount = 0;

    // Prompt texts
    this._enterPrompt = this.add.text(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 80,
      'E 探宝',
      {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#888899',
        align: 'center',
      }
    );
    this._enterPrompt.setOrigin(0.5);
    this._enterPrompt.setScrollFactor(0);
    this._enterPrompt.setDepth(200);
    this._enterPromptTimer = 3;

    this._interactPrompt = this.add.text(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 60,
      '',
      {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffcc33',
        align: 'center',
      }
    );
    this._interactPrompt.setOrigin(0.5);
    this._interactPrompt.setScrollFactor(0);
    this._interactPrompt.setDepth(200);
    this._interactPrompt.setAlpha(0);

    this._edgeHitText = this.add.text(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2,
      '',
      {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ff4444',
        align: 'center',
      }
    );
    this._edgeHitText.setOrigin(0.5);
    this._edgeHitText.setScrollFactor(0);
    this._edgeHitText.setDepth(200);
    this._edgeHitText.setAlpha(0);

    // Input
    this._eKey = this.input.keyboard.addKey('E');
    this._fKey = this.input.keyboard.addKey('F');
    this._mKey = this.input.keyboard.addKey('M');
    this._wKey = this.input.keyboard.addKey('W');
    this._aKey = this.input.keyboard.addKey('A');
    this._sKey = this.input.keyboard.addKey('S');
    this._dKey = this.input.keyboard.addKey('D');
    this._upKey = this.input.keyboard.addKey('UP');
    this._downKey = this.input.keyboard.addKey('DOWN');
    this._leftKey = this.input.keyboard.addKey('LEFT');
    this._rightKey = this.input.keyboard.addKey('RIGHT');

    this._eWasDown = false;
    this._fWasDown = false;

    // Edge hit state
    this._edgeHit = false;
    this._edgeHitTimer = 0;
    this._edgeHitBlinkTimer = 0;

    // Map overlay (simple)
    this._mapGfx = this.add.graphics();
    this._mapGfx.setScrollFactor(0);
    this._mapGfx.setDepth(250);
    this._mapVisible = true;
    this._mWasDown = false;

    // Ship graphics
    this.shipGraphics = this.add.graphics();
    this.shipGraphics.setDepth(5);

    // Camera
    this.cameras.main.scrollX = -CANVAS_WIDTH / 2;
    this.cameras.main.scrollY = -CANVAS_HEIGHT / 2;

    // Mark as in wormhole space
    GameState.inWormholeSpace = true;

    // 进入动画：从黑屏淡入
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(1000, 0, 0, 0);
  }

  /**
   * Scatter dim background stars.
   */
  _createBackgroundStars() {
    const gfx = this.add.graphics();
    gfx.setDepth(0);
    const colors = [0x334466, 0x445577, 0x556688, 0x333355, 0x444466];

    for (let i = 0; i < 40; i++) {
      const x = (Math.random() - 0.5) * WORMHOLE_SPACE_RADIUS * 2.5;
      const y = (Math.random() - 0.5) * WORMHOLE_SPACE_RADIUS * 2.5;
      const r = 1 + Math.random() * 4;
      const color = colors[Math.floor(Math.random() * colors.length)];
      const alpha = 0.2 + Math.random() * 0.4;
      gfx.fillStyle(color, alpha);
      gfx.fillCircle(x, y, r);
    }
  }

  /**
   * Create invisible treasure points.
   */
  _createTreasures() {
    this.treasures = [];
    for (let i = 0; i < WORMHOLE_TREASURE_COUNT; i++) {
      const angle = (i / WORMHOLE_TREASURE_COUNT) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 150 + Math.random() * (WORMHOLE_SPACE_RADIUS * 0.6);
      this.treasures.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        collected: false,
        collectProgress: 0,
        discovered: false, // Shown after probing
      });
    }

    this._treasureGfx = this.add.graphics();
    this._treasureGfx.setDepth(4);
  }

  /**
   * Create the exit wormhole (green bright).
   */
  _createExitWormhole() {
    const angle = Math.random() * Math.PI * 2;
    const dist = 200 + Math.random() * (WORMHOLE_SPACE_RADIUS * 0.5);
    this.exitWormhole = {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
    };

    this._exitGfx = this.add.graphics();
    this._exitGfx.setDepth(4);
  }

  update(time, delta) {
    const dt = delta / 1000;

    // Enter prompt fade
    if (this._enterPromptTimer > 0) {
      this._enterPromptTimer -= dt;
      if (this._enterPromptTimer <= 0) {
        this._enterPrompt.setAlpha(0);
      }
    }

    // Edge hit state
    if (this._edgeHit) {
      this._edgeHitTimer -= dt;
      this._edgeHitBlinkTimer -= dt;

      // Blink effect
      if (this._edgeHitBlinkTimer <= 0) {
        this._edgeHitBlinkTimer = 0.15;
        this.shipGraphics.setAlpha(this.shipGraphics.alpha > 0.5 ? 0.2 : 1);
      }

      if (this._edgeHitTimer <= 0) {
        // Teleport back to last docked station
        this._exitToGameScene();
        return;
      }

      // During edge hit, no input allowed
      this._drawEdge();
      this._drawExitWormhole(time);
      this._drawTreasures(time);
      this._drawShip(time);
      return;
    }

    // Input
    this._handleMovement(dt);
    this._handleKeys(time);

    // Edge shrink
    this.edgeShrinkTimer += dt;
    if (this.edgeShrinkTimer >= this.edgeShrinkChangeInterval) {
      this.edgeShrinkTimer = 0;
      this.edgeShrinkChangeInterval = 5 + Math.random() * 10;
      this.edgeShrinkRate = WORMHOLE_SHRINK_RATE_MIN + Math.random() * (WORMHOLE_SHRINK_RATE_MAX - WORMHOLE_SHRINK_RATE_MIN);
    }
    this.edgeRadius -= this.edgeShrinkRate * dt;
    if (this.edgeRadius < 50) {
      this.edgeRadius = 50; // Minimum radius
    }

    // Check edge collision
    const distFromCenter = Math.sqrt(this.ship.x * this.ship.x + this.ship.y * this.ship.y);
    if (distFromCenter >= this.edgeRadius - 10) {
      this._onEdgeHit();
    }

    // Probe timer fade
    if (this._probeTimer > 0) {
      this._probeTimer -= dt;
      this._probeAlpha = Math.min(1, this._probeTimer / 0.5);
      if (this._probeTimer <= 0) {
        this._probeAlpha = 0;
      }
    }

    // Collection update
    if (this._collecting) {
      this._collectProgress += dt;
      // DEBUG: 直接在屏幕上显示采集进度
      if (this._enterPrompt) {
        this._enterPrompt.setText(`采集中 ${this._collectProgress.toFixed(1)} / ${WORMHOLE_TREASURE_SEARCH_TIME}`);
        this._enterPrompt.setColor('#ffcc33');
        this._enterPrompt.setAlpha(1);
      }
      if (this._collectProgress >= WORMHOLE_TREASURE_SEARCH_TIME) {
        this._onTreasureCollected();
      }
    }

    // Camera follow ship
    this._updateCamera();

    // Draw everything
    this._drawEdge();
    this._drawExitWormhole(time);
    this._drawTreasures(time);
    this._drawProbeArrows();
    this._drawCollectProgress();
    this._drawShip(time);
    this._drawInteractPrompt();
  }

  /**
   * Handle WASD/arrow movement.
   */
  _handleMovement(dt) {
    let ax = 0, ay = 0;
    const thrust = 300;

    if (this._wKey.isDown || this._upKey.isDown) ay -= thrust;
    if (this._sKey.isDown || this._downKey.isDown) ay += thrust;
    if (this._aKey.isDown || this._leftKey.isDown) ax -= thrust;
    if (this._dKey.isDown || this._rightKey.isDown) ax += thrust;

    this.ship.vx += ax * dt;
    this.ship.vy += ay * dt;

    // Speed cap
    const speed = Math.sqrt(this.ship.vx * this.ship.vx + this.ship.vy * this.ship.vy);
    if (speed > this.shipSpeed) {
      const ratio = this.shipSpeed / speed;
      this.ship.vx *= ratio;
      this.ship.vy *= ratio;
    }

    // Friction (gentle drag)
    this.ship.vx *= (1 - 0.3 * dt);
    this.ship.vy *= (1 - 0.3 * dt);

    this.ship.x += this.ship.vx * dt;
    this.ship.y += this.ship.vy * dt;
  }

  /**
   * Handle E (probe), F (interact), M (map).
   */
  _handleKeys(time) {
    // E -- probe (show direction arrows)
    const eDown = this._eKey.isDown;
    if (eDown && !this._eWasDown) {
      this._probeTimer = 3;
    }
    this._eWasDown = eDown;

    // F -- interact (treasure or exit)
    const fDown = this._fKey.isDown;
    if (fDown && !this._fWasDown) {
      this._onFPress();
    }
    this._fWasDown = fDown;

    // M -- toggle map
    const mDown = this._mKey.isDown;
    if (mDown && !this._mWasDown) {
      this._mapVisible = !this._mapVisible;
    }
    this._mWasDown = mDown;

    // Draw map overlay
    this._mapGfx.clear();
    if (this._mapVisible) {
      this._drawMap();
    }
  }

  /**
   * F key pressed.
   */
  _onFPress() {
    // Check exit wormhole proximity
    const edx = this.exitWormhole.x - this.ship.x;
    const edy = this.exitWormhole.y - this.ship.y;
    const exitDist = Math.sqrt(edx * edx + edy * edy);

    if (exitDist < 60) {
      // Exit wormhole — 退出动画淡出后回到原位
      EventBus.emit('wormhole:exit');
      GameState.inWormholeSpace = false;
      // 退出动画（纯黑淡出）
      this.cameras.main.fadeOut(800, 0, 0, 0);
      this.time.delayedCall(900, () => {
        this.scene.start(SCENE_GAME, {
          returnFromWormhole: true,
          entryPos: GameState.wormholeEntryPos,
          entryRetrofit: GameState.wormholeEntryRetrofit,
        });
      });
      return;
    }

    // Check treasure proximity
    for (let i = 0; i < this.treasures.length; i++) {
      const t = this.treasures[i];
      if (t.collected) continue;

      const dx = t.x - this.ship.x;
      const dy = t.y - this.ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 50) {
        // Start collecting
        if (!this._collecting || this._collectTargetIndex !== i) {
          this._collecting = true;
          this._collectProgress = 0;
          this._collectTargetIndex = i;
        }
        return;
      }
    }
  }

  /**
   * Treasure collection complete.
   */
  _onTreasureCollected() {
    if (this._collectTargetIndex < 0) return;
    try {
      const t = this.treasures[this._collectTargetIndex];
      if (!t) return;
      t.collected = true;
      t.collectProgress = 1;

      // 随机金币奖励 20-60
      const reward = 20 + Math.floor(Math.random() * 41);
      GameState.addCredits(reward);
      EventBus.emit('treasure:collected', { reward });

      this._collecting = false;
      this._collectProgress = 0;
      this._collectTargetIndex = -1;

      // 金币通知 — 创建独立文字对象（最彻底的方式）
      const rewardText = this.add.text(
        CANVAS_WIDTH / 2, 100,
        `+${reward} 金币!`,
        { fontFamily: 'monospace', fontSize: '28px', color: '#ff0000', align: 'center' }
      );
      rewardText.setOrigin(0.5);
      rewardText.setScrollFactor(0);
      rewardText.setDepth(9999);
      console.log('[WORMHOLE] rewardText created:', rewardText.text, 'depth:', rewardText.depth, 'alpha:', rewardText.alpha);
      this.time.delayedCall(3000, () => {
        console.log('[WORMHOLE] rewardText destroying');
        rewardText.destroy();
      });
    } catch (e) {
      this._collecting = false;
      this._collectProgress = 0;
      this._collectTargetIndex = -1;
    }
  }

  /**
   * Ship hit the edge.
   */
  _onEdgeHit() {
    if (this._edgeHit) return;
    this._edgeHit = true;
    this._edgeHitTimer = 2;
    this._edgeHitBlinkTimer = 0;

    // Bounce ship inward
    const dist = Math.sqrt(this.ship.x * this.ship.x + this.ship.y * this.ship.y);
    if (dist > 0) {
      const nx = this.ship.x / dist;
      const ny = this.ship.y / dist;
      this.ship.vx = -nx * 150;
      this.ship.vy = -ny * 150;
      // Move ship inside edge
      this.ship.x = nx * (this.edgeRadius - 50);
      this.ship.y = ny * (this.edgeRadius - 50);
    }

    this._edgeHitText.setText('边缘冲击! 传送中...');
    this._edgeHitText.setAlpha(1);

    EventBus.emit('wormhole:edgeHit');
  }

  /**
   * Exit back to GameScene at last docked station.
   */
  _exitToGameScene() {
    GameState.inWormholeSpace = false;
    this._edgeHitText.setAlpha(0);
    EventBus.emit('wormhole:exit', { edgeHit: true, lastDockedStation: this.lastDockedStation });
    // 退出动画（纯黑淡出）
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(700, () => {
      this.scene.start(SCENE_GAME, {
        returnFromWormhole: true,
        edgeHit: true,
        lastDockedStation: this.lastDockedStation,
      });
    });
  }

  /**
   * Update camera to follow ship.
   */
  _updateCamera() {
    const cam = this.cameras.main;
    const targetX = this.ship.x - cam.width / 2;
    const targetY = this.ship.y - cam.height / 2;
    cam.scrollX += (targetX - cam.scrollX) * 0.1;
    cam.scrollY += (targetY - cam.scrollY) * 0.1;
  }

  /**
   * Draw the shrinking edge (red dashed circle).
   */
  _drawEdge() {
    this._edgeGfx.clear();

    // Draw dashed circle for edge
    const segments = 60;
    const dashAngle = (Math.PI * 2) / segments;

    for (let i = 0; i < segments; i += 2) {
      const startA = i * dashAngle;
      const endA = (i + 1) * dashAngle;

      // Red gradient -- closer to center is fainter
      const alpha = 0.4 + Math.sin(Date.now() * 0.003 + i * 0.3) * 0.15;
      this._edgeGfx.lineStyle(2, 0xff4444, alpha);
      this._edgeGfx.beginPath();
      this._edgeGfx.arc(this.worldCenter.x, this.worldCenter.y, this.edgeRadius, startA, endA, false);
      this._edgeGfx.strokePath();
    }

    // Inner warning ring
    this._edgeGfx.lineStyle(1, 0xff4444, 0.15);
    this._edgeGfx.strokeCircle(this.worldCenter.x, this.worldCenter.y, this.edgeRadius - 30);
  }

  /**
   * Draw the exit wormhole (bright green double arcs).
   */
  _drawExitWormhole(time) {
    this._exitGfx.clear();
    const ex = this.exitWormhole.x;
    const ey = this.exitWormhole.y;
    const color = 0x44ffaa;
    const r = 20;
    const gap = 25;
    const pulse = 0.7 + Math.sin(time * 0.004) * 0.2;

    // Top arc
    this._exitGfx.lineStyle(2, color, pulse);
    this._exitGfx.beginPath();
    this._exitGfx.arc(ex, ey - gap, r, Math.PI, 0, false);
    this._exitGfx.strokePath();

    // Bottom arc
    this._exitGfx.beginPath();
    this._exitGfx.arc(ex, ey + gap, r, 0, Math.PI, false);
    this._exitGfx.strokePath();

    // Center glow
    this._exitGfx.fillStyle(color, pulse * 0.2);
    this._exitGfx.fillCircle(ex, ey, 8);
    this._exitGfx.fillStyle(0xffffff, pulse * 0.3);
    this._exitGfx.fillCircle(ex, ey, 3);
  }

  /**
   * Draw treasures (gold sparkle, only if discovered or near).
   */
  _drawTreasures(time) {
    this._treasureGfx.clear();

    for (const t of this.treasures) {
      if (t.collected) continue;

      const dx = t.x - this.ship.x;
      const dy = t.y - this.ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Discover treasure when close enough or when probing
      if (dist < 200) {
        t.discovered = true;
      }

      if (!t.discovered) continue;

      // Gold sparkle
      const pulse = 0.5 + Math.sin(time * 0.005 + t.x * 0.01) * 0.4;
      this._treasureGfx.fillStyle(0xffcc33, pulse);
      this._treasureGfx.fillCircle(t.x, t.y, 4);

      // Sparkle ring
      this._treasureGfx.lineStyle(1, 0xffcc33, pulse * 0.4);
      this._treasureGfx.strokeCircle(t.x, t.y, 8 + Math.sin(time * 0.003) * 3);
    }
  }

  /**
   * Draw probe arrows (E key): green=exit, gold=nearest treasure.
   */
  _drawProbeArrows() {
    this._probeGfx.clear();
    if (this._probeAlpha < 0.01) return;

    const a = this._probeAlpha;

    // Green arrow to exit
    this._drawSingleArrow(
      this.exitWormhole.x, this.exitWormhole.y,
      0x44ffaa, a
    );

    // Gold arrow to nearest uncollected treasure
    let nearestDist = Infinity;
    let nearestT = null;
    for (const t of this.treasures) {
      if (t.collected) continue;
      const dx = t.x - this.ship.x;
      const dy = t.y - this.ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestT = t;
      }
    }

    if (nearestT) {
      this._drawSingleArrow(nearestT.x, nearestT.y, 0xffcc33, a);
    }
  }

  /**
   * Draw a single direction arrow on screen edge.
   */
  _drawSingleArrow(targetX, targetY, color, alpha) {
    const cam = this.cameras.main;
    const sw = cam.width;
    const sh = cam.height;
    const margin = 50;
    const sx = this.ship.x;
    const sy = this.ship.y;

    const dx = targetX - sx;
    const dy = targetY - sy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 30) return;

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

    this._probeGfx.lineStyle(1.5, color, alpha * 0.8);
    this._probeGfx.lineBetween(lx, ly, tipX, tipY);
    this._probeGfx.lineBetween(rx, ry, tipX, tipY);

    const tailX = ax - cos * 20;
    const tailY = ay - sin * 20;
    this._probeGfx.lineStyle(0.8, color, alpha * 0.3);
    this._probeGfx.lineBetween(ax - cos * 6, ay - sin * 6, tailX, tailY);
  }

  /**
   * Draw collection progress bar.
   */
  _drawCollectProgress() {
    this._collectGfx.clear();
    if (!this._collecting || this._collectTargetIndex < 0) return;

    const t = this.treasures[this._collectTargetIndex];
    if (!t) return;

    const progress = Math.min(this._collectProgress / WORMHOLE_TREASURE_SEARCH_TIME, 1);
    const radius = 25;

    // Background ring
    this._collectGfx.lineStyle(3, 0x333333, 0.5);
    this._collectGfx.strokeCircle(t.x, t.y, radius);

    // Progress arc
    const endAngle = -Math.PI / 2 + progress * Math.PI * 2;
    this._collectGfx.lineStyle(3, 0xffcc33, 0.9);
    this._collectGfx.beginPath();
    this._collectGfx.arc(t.x, t.y, radius, -Math.PI / 2, endAngle, false);
    this._collectGfx.strokePath();
  }

  /**
   * Draw the ship.
   */
  _drawShip(time) {
    this.shipGraphics.clear();
    this.shipGraphics.setAlpha(1); // Reset alpha from edge hit blink

    const x = this.ship.x;
    const y = this.ship.y;
    const speed = Math.sqrt(this.ship.vx * this.ship.vx + this.ship.vy * this.ship.vy);
    const angle = speed > 1 ? Math.atan2(this.ship.vy, this.ship.vx) : -Math.PI / 2;
    const size = 8;

    // Arrow shape
    this.shipGraphics.fillStyle(COLOR_SHIP, 1);
    this.shipGraphics.fillTriangle(
      x + Math.cos(angle) * size,
      y + Math.sin(angle) * size,
      x + Math.cos(angle + 2.5) * size * 0.7,
      y + Math.sin(angle + 2.5) * size * 0.7,
      x + Math.cos(angle - 2.5) * size * 0.7,
      y + Math.sin(angle - 2.5) * size * 0.7
    );

    // Velocity trail
    if (speed > 10) {
      const trailLen = Math.min(speed * 0.3, 30);
      this.shipGraphics.lineStyle(1, COLOR_SHIP, 0.3);
      this.shipGraphics.lineBetween(
        x, y,
        x - Math.cos(angle) * trailLen,
        y - Math.sin(angle) * trailLen
      );
    }

    // Glow
    if (speed > 30) {
      this.shipGraphics.fillStyle(COLOR_SHIP, 0.1);
      this.shipGraphics.fillCircle(x, y, 10);
    }
  }

  /**
   * Draw interact prompt (F for treasure/exit).
   */
  _drawInteractPrompt() {
    // 金币奖励显示 — 每帧由 _drawInteractPrompt 绘制（与"采集中..."完全相同流程）
    if (this._rewardDisplaying) {
      console.log('[WORMHOLE] _drawInteractPrompt: reward displaying, amount:', this._rewardAmount);
      this._interactPrompt.setText(`+${this._rewardAmount} 金币!`);
      this._interactPrompt.setColor('#ffcc33');
      this._interactPrompt.setAlpha(1);
      return;
    }

    // Check exit proximity
    const edx = this.exitWormhole.x - this.ship.x;
    const edy = this.exitWormhole.y - this.ship.y;
    const exitDist = Math.sqrt(edx * edx + edy * edy);

    if (exitDist < 60) {
      this._interactPrompt.setText('F 退出虫洞');
      this._interactPrompt.setColor('#44ffaa');
      this._interactPrompt.setAlpha(0.8);
      return;
    }

    // Check treasure proximity
    for (const t of this.treasures) {
      if (t.collected) continue;
      const dx = t.x - this.ship.x;
      const dy = t.y - this.ship.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 50) {
        if (!this._collecting) {
          this._interactPrompt.setText('F 探宝');
          this._interactPrompt.setColor('#ffcc33');
          this._interactPrompt.setAlpha(0.8);
        } else {
          this._interactPrompt.setText('采集中...');
          this._interactPrompt.setColor('#ffcc33');
          this._interactPrompt.setAlpha(0.8);
        }
        return;
      }
    }

    // Nothing nearby
    if (!this._collecting) {
      this._interactPrompt.setAlpha(0);
    }
  }

  /**
   * Draw minimap overlay.
   */
  _drawMap() {
    const mapSize = 160;
    const mapX = CANVAS_WIDTH - mapSize - 14;
    const mapY = CANVAS_HEIGHT - mapSize - 14;
    const scale = mapSize / (this.edgeRadius * 2.5);
    const centerX = mapX + mapSize / 2;
    const centerY = mapY + mapSize / 2;

    // Background
    this._mapGfx.fillStyle(0x000000, 0.7);
    this._mapGfx.fillRect(mapX, mapY, mapSize, mapSize);
    this._mapGfx.lineStyle(1, 0x334455, 0.8);
    this._mapGfx.strokeRect(mapX, mapY, mapSize, mapSize);

    // Edge circle (red)
    this._mapGfx.lineStyle(1, 0xff4444, 0.6);
    this._mapGfx.strokeCircle(centerX, centerY, this.edgeRadius * scale);

    // Exit wormhole (green)
    const ex = centerX + this.exitWormhole.x * scale;
    const ey = centerY + this.exitWormhole.y * scale;
    this._mapGfx.fillStyle(0x44ffaa, 0.9);
    this._mapGfx.fillCircle(ex, ey, 3);

    // Treasures (gold, only discovered)
    for (const t of this.treasures) {
      if (t.collected || !t.discovered) continue;
      const tx = centerX + t.x * scale;
      const ty = centerY + t.y * scale;
      this._mapGfx.fillStyle(0xffcc33, 0.8);
      this._mapGfx.fillCircle(tx, ty, 2);
    }

    // Ship (white)
    const sx = centerX + this.ship.x * scale;
    const sy = centerY + this.ship.y * scale;
    this._mapGfx.fillStyle(0xffffff, 1);
    this._mapGfx.fillCircle(sx, sy, 2);
  }

  shutdown() {
    GameState.inWormholeSpace = false;
  }
}
