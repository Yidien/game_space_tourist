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
import WormholeRenderer from '../systems/WormholeRenderer.js';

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

    // Scatter dim background stars
    this._createBackgroundStars();

    // Create treasures (invisible until probed)
    this._createTreasures();

    // Create exit wormhole
    this._createExitWormhole();

    // Renderer (extracted drawing logic)
    this._renderer = new WormholeRenderer(this);

    // Probe arrow state
    this._probeAlpha = 0;
    this._probeTimer = 0;

    // Treasure collect UI state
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

    this._mapVisible = true;
    this._mWasDown = false;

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
        this._renderer.shipGraphics.setAlpha(this._renderer.shipGraphics.alpha > 0.5 ? 0.2 : 1);
      }

      if (this._edgeHitTimer <= 0) {
        // Teleport back to last docked station
        this._exitToGameScene();
        return;
      }

      // During edge hit, no input allowed
      this._renderer.drawEdge(this.worldCenter, this.edgeRadius);
      this._renderer.drawExitWormhole(this.exitWormhole, time);
      this._renderer.drawTreasures(this.treasures, this.ship, time);
      this._renderer.drawShip(this.ship, time);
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
      if (this._collectProgress >= WORMHOLE_TREASURE_SEARCH_TIME - 0.1) {
        try {
          this._onTreasureCollected();
        } catch (e) {
          // 防止收集完成时的异常导致游戏崩溃
          this._collecting = false;
          this._collectProgress = 0;
          this._collectTargetIndex = -1;
        }
      }
    }

    // Camera follow ship
    this._updateCamera();

    // Draw everything
    this._renderer.drawEdge(this.worldCenter, this.edgeRadius);
    this._renderer.drawExitWormhole(this.exitWormhole, time);
    this._renderer.drawTreasures(this.treasures, this.ship, time);
    this._renderer.drawProbeArrows(this.ship, this.exitWormhole, this.treasures, this._probeAlpha, this.cameras.main);
    this._renderer.drawCollectProgress(this.treasures, this._collecting, this._collectTargetIndex, this._collectProgress);
    this._renderer.drawShip(this.ship, time);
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
    this._renderer.drawMap(this.ship, this.exitWormhole, this.treasures, this.edgeRadius, this._mapVisible);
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
    const idx = this._collectTargetIndex;
    const t = this.treasures[idx];
    if (!t) return;

    t.collected = true;
    t.collectProgress = 1;

    // 随机金币奖励 20-60
    const reward = 20 + Math.floor(Math.random() * 41);
    try { GameState.addCredits(reward); } catch (e) {}

    // 金币通知标志 — 在 emit 之前设置，确保不受异常影响
    this._rewardAmount = reward;
    this._rewardDisplaying = true;
    this.time.delayedCall(2500, () => {
      this._rewardDisplaying = false;
    });

    this._collecting = false;
    this._collectProgress = 0;
    this._collectTargetIndex = -1;

    // EventBus 可能因 GameScene 残留监听器抛异常，单独 try-catch
    try { EventBus.emit('treasure:collected', { reward }); } catch (e) {}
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
   * Draw interact prompt (F for treasure/exit).
   */
  _drawInteractPrompt() {
    // 金币奖励显示 — 每帧由 _drawInteractPrompt 绘制（与"采集中..."完全相同流程）
    if (this._rewardDisplaying) {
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

  shutdown() {
    if (this._renderer) this._renderer.destroy();
    GameState.inWormholeSpace = false;
  }
}
