import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  COLOR_SHIP, WORLD_SIZE,
  BODY_TYPES, COLOR_STAR, COLOR_PLANET, COLOR_MOON, COLOR_ASTEROID, COLOR_RUIN,
  RETROFIT_TYPES, EVENTS,
} from '../core/Constants.js';
import { wrapNear, getBodyColor } from '../core/MathUtils.js';
import ShipRenderer from './ShipRenderer.js';
import BodyRenderer from './BodyRenderer.js';

/**
 * OrbitalSwitch — handles the core "orbit switch" mechanic.
 * TAB cycles targets, SPACE enters/leaves orbit, UP/DOWN switches orbit ring.
 */
export default class OrbitalSwitch {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.selectedIndex = 0;
    this._cargoOrderSystem = null;
    this._signalSourceSystem = null;
    this._signalLockIndex = -1; // 锁定的信号源索引，-1=未锁定

    // Fuel system
    this.fuel = 1.0;
    this.fuelMax = 1.0;
    this.fuelBurnRate = 0.12;
    this.fuelRegenRate = 0.06;
    this.thrustPower = 80;
    this.maxSpeed = 400; // Speed cap

    // Fuel bar visual — positioned prominently above signal area
    this.fuelBarBg = scene.add.graphics();
    this.fuelBarBg.setScrollFactor(0).setDepth(98);
    this.fuelBarFg = scene.add.graphics();
    this.fuelBarFg.setScrollFactor(0).setDepth(99);
    this.fuelLabel = scene.add.text(10, 0, '燃料', {
      fontFamily: 'monospace', fontSize: '12px', color: '#00ffaa',
    }).setScrollFactor(0).setDepth(100);

    // 燃料不足警告 — 极简风格
    this._fuelWarnText = scene.add.text(0, 0, '', {
      fontFamily: 'monospace', fontSize: '14px', color: '#ff6644',
      align: 'center',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(150).setAlpha(0);

    this.orbitRingsGraphics = null;

    this._createVisuals();

    // Renderers (extracted rendering logic)
    this.shipRenderer = new ShipRenderer(scene);
    this.bodyRenderer = new BodyRenderer(scene, physics);

    // 监听改装件切换事件
    this._unsubRetrofit = EventBus.on('retrofit:changed', () => {
      // 外观会在下次 _drawShip 时自动更新
    });
  }

  /**
   * 设置信号源系统引用（由 GameScene 调用）
   */
  setSignalSourceSystem(sys) {
    this._signalSourceSystem = sys;
  }

  /**
   * 抑制下一次 SPACE 按键（跃迁后调用，防止误触发射）
   */
  suppressNextSpacePress() {
    this._spaceWasDown = true;
  }

  /**
   * 设置货船订单系统引用（由 GameScene 调用）
   */
  setCargoOrderSystem(cargoOrderSystem) {
    this._cargoOrderSystem = cargoOrderSystem;
  }

  _createVisuals() {
    // Shared graphics for orbit rings and selection
    this.orbitRingsGraphics = this.scene.add.graphics();
    this.orbitRingsGraphics.setDepth(2);

    this._setupInput();
  }

  _setupInput() {
    this.keys = {
      left: this.scene.input.keyboard.addKey('LEFT'),
      right: this.scene.input.keyboard.addKey('RIGHT'),
      up: this.scene.input.keyboard.addKey('UP'),
      down: this.scene.input.keyboard.addKey('DOWN'),
      w: this.scene.input.keyboard.addKey('W'),
      a: this.scene.input.keyboard.addKey('A'),
      s: this.scene.input.keyboard.addKey('S'),
      d: this.scene.input.keyboard.addKey('D'),
      space: this.scene.input.keyboard.addKey('SPACE'),
      tab: this.scene.input.keyboard.addKey('TAB'),
      ctrl: this.scene.input.keyboard.addKey('CTRL'),
    };

    this._spaceWasDown = false;
    this._tabWasDown = false;
    this._ctrlWasDown = false;

    // 急停冷却
    this._emergStopCooldown = 0;
    this._emergStopMaxCooldown = 10;

    // Use Phaser events for Z/X/C (more reliable than addKey for these keys)
    this.scene.input.keyboard.on('keydown-Z', () => {
      if (this.physics.ship.orbiting >= 0) {
        const body = this.physics.bodies[this.physics.ship.orbiting];
        if (body && body.type !== BODY_TYPES.STAR_GATE) {
          this.physics.switchOrbitLevel(this.physics.ship.orbitLevel - 1);
        }
      }
    });

    this.scene.input.keyboard.on('keydown-X', () => {
      if (this.physics.ship.orbiting >= 0) {
        const body = this.physics.bodies[this.physics.ship.orbiting];
        if (body && body.type !== BODY_TYPES.STAR_GATE) {
          this.physics.switchOrbitLevel(this.physics.ship.orbitLevel + 1);
        }
      }
    });

    // F key for star gate warp — use addKey + checkDown (most reliable)
    this.keys.f = this.scene.input.keyboard.addKey('F');
  }

  _handleFWarp() {
    const ship = this.physics.ship;
    if (ship.orbiting < 0) return;
    const body = this.physics.bodies[ship.orbiting];
    if (!body) return;

    if (body.type === BODY_TYPES.STAR_TRAIL && body.targetRegion !== undefined) {
      EventBus.emit('trail:warp', body.targetRegion);
      return;
    }
  }

  /**
   * 急停能力 — Ctrl 瞬间减速至趋近于0，10s冷却
   */
  _handleEmergencyStop() {
    // 检查是否已解锁
    if (!GameState.upgrades || GameState.upgrades.emergStop < 1) return;
    // 检查冷却
    if (this._emergStopCooldown > 0) return;
    // 在轨道中不能使用
    if (this.physics.ship.orbiting >= 0) return;

    const ship = this.physics.ship;
    // 瞬间减速至 2% 当前速度
    ship.vx *= 0.02;
    ship.vy *= 0.02;
    this._emergStopCooldown = this._emergStopMaxCooldown;

    EventBus.emit('ship:emergStop');
  }

  /**
   * 获取急停冷却进度（0=就绪，0~1=冷却中）
   */
  getEmergStopCooldownRatio() {
    if (!GameState.upgrades || GameState.upgrades.emergStop < 1) return -1; // 未解锁
    if (this._emergStopCooldown <= 0) return 0;
    return this._emergStopCooldown / this._emergStopMaxCooldown;
  }

  /**
   * State-based input check in update.
   */
  _checkSpecialKeys(dt) {
    // SPACE - edge trigger
    const spaceDown = this.keys.space.isDown;
    if (spaceDown && !this._spaceWasDown) {
      this._handleSpace();
    }
    this._spaceWasDown = spaceDown;

    // TAB 不再切换目标（仅用于 DirectionArrows 显示导航提示）
    // 入轨目标由自动最近选择决定

    // F - star gate warp
    if (this.scene.input.keyboard.checkDown(this.keys.f, 250)) {
      this._handleFWarp();
    }

    // CTRL - 急停（瞬间减速）
    const ctrlDown = this.keys.ctrl.isDown;
    if (ctrlDown && !this._ctrlWasDown) {
      this._handleEmergencyStop();
    }
    this._ctrlWasDown = ctrlDown;

    // 急停冷却计时
    if (this._emergStopCooldown > 0) {
      this._emergStopCooldown -= dt;
    }
  }

  _handleSpace() {
    const ship = this.physics.ship;
    if (ship.orbiting >= 0 || ship.inserting) {
      if (ship.orbiting >= 0) {
        const body = this.physics.bodies[ship.orbiting];
        if (body && (body.type === BODY_TYPES.STAR_GATE || body.type === BODY_TYPES.STAR_TRAIL)) {
          ship.orbiting = -1;
          ship.inserting = false;
          ship.vx = 0;
          ship.vy = 50;
          EventBus.emit('ship:launched');
          return;
        }
        if (body && body.type === BODY_TYPES.SPACE_STATION) {
          EventBus.emit('station:entering');
          return;
        }
      }
      this.physics.launch();
      EventBus.emit('ship:launched');
    } else if (this._signalLockIndex >= 0) {
      // 已锁定 → 解锁释放
      this._signalLockIndex = -1;
      ship.vx = 0;
      ship.vy = 50;
      EventBus.emit('ship:launched');
    } else {
      // 未锁定 → 检查附近是否有信号源可锁定
      if (this._signalSourceSystem && this._signalSourceSystem._initialized) {
        const src = this._signalSourceSystem.signalSources;
        for (let i = 0; i < src.length; i++) {
          if (!src[i].active || src[i].scanned) continue;
          const dx = src[i].x - ship.x;
          const dy = src[i].y - ship.y;
          if (dx * dx + dy * dy < 60 * 60) {
            this._signalLockIndex = i;
            // 不立即snap，由 _handleMovement 平滑移动
            EventBus.emit('signal:locked', { index: i });
            return;
          }
        }
      }
      // 无信号源 → 正常入轨
      if (this.selectedIndex >= 0) {
        const body = this.physics.bodies[this.selectedIndex];
        this.physics.startOrbit(this.selectedIndex);
        GameState.setOrbitingBody(this.selectedIndex);
        if (body.type === BODY_TYPES.STAR_TRAIL) {
          EventBus.emit('trail:entered');
          EventBus.emit('docking:mute');
        } else if (body.type === BODY_TYPES.STAR_GATE) {
          EventBus.emit('gate:entered');
          EventBus.emit('docking:mute');
        } else if (body.type === BODY_TYPES.SPACE_STATION) {
          EventBus.emit('station:entering');
        } else {
          EventBus.emit('ship:orbitStart', this.selectedIndex);
        }
      }
    }
  }

  _cycleTarget(direction) {
    if (this.physics.bodies.length === 0) return;
    this.selectedIndex = (this.selectedIndex + direction + this.physics.bodies.length) % this.physics.bodies.length;
    GameState.setOrbitTarget(this.selectedIndex);
    EventBus.emit('orbit:targetChanged', this.selectedIndex);
  }

  update(time, dt) {
    try {
      this._drawOrbitRings(time);
      this.bodyRenderer.drawBodies(this.physics.ship, this.selectedIndex, time);
      this.shipRenderer.drawShip(
        this.physics.ship,
        GameState.equippedRetrofit,
        time,
        this.physics.ship.orbiting >= 0 || this.physics.ship.inserting
      );
    } catch (e) {
      // 渲染异常不阻断游戏逻辑
    }
    this._handleMovement(dt);
    this._checkSpecialKeys(dt);

    // Auto-select nearest body when free-flying
    if (this.physics.ship.orbiting < 0 && !this.physics.ship.inserting) {
      const nearest = this.physics.getBodiesByDistance();
      if (nearest.length > 0) {
        this.selectedIndex = nearest[0].index;
      }
    }
  }

  _handleMovement(dt) {
    const ship = this.physics.ship;

    // 锁定信号源：平滑滑向中心 + 扫描完成自动解锁
    if (this._signalLockIndex >= 0) {
      const sources = this._signalSourceSystem ? this._signalSourceSystem.signalSources : null;
      const src = sources && this._signalLockIndex < sources.length ? sources[this._signalLockIndex] : null;
      if (src && src.active && !src.scanned) {
        const dx = src.x - ship.x;
        const dy = src.y - ship.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0.5) {
          const speed = Math.min(dist * 2.5, 60);
          ship.vx = (dx / dist) * speed;
          ship.vy = (dy / dist) * speed;
        } else {
          ship.x = src.x;
          ship.y = src.y;
          ship.vx = 0;
          ship.vy = 0;
        }
      } else {
        this._signalLockIndex = -1;
        ship.vx = 0;
        ship.vy = 50;
        EventBus.emit('ship:launched');
      }
      this.fuel = Math.min(this.fuelMax, this.fuel + this.fuelRegenRate * dt);
      this._drawFuelBar();
      this._showFuelWarning(false);
      return;
    }

    if (ship.orbiting >= 0 || ship.inserting) {
      this.fuel = Math.min(this.fuelMax, this.fuel + this.fuelRegenRate * dt);
      this._drawFuelBar();
      this._showFuelWarning(false);
      return;
    }

    // 应用升级效果
    const engineLv = (GameState.upgrades && GameState.upgrades.engine) || 0;
    const fuelLv = (GameState.upgrades && GameState.upgrades.fuel) || 0;
    const thrustMult = 1 + engineLv * 0.2;      // 每级+20%推力
    const speedBonus = 1 + engineLv * 0.15;      // 每级+15%速度上限
    this.fuelMax = 1.0 + fuelLv * 0.3;

    const fuelRatio = this.fuel / this.fuelMax;
    const effectiveThrust = this.thrustPower * (0.3 + fuelRatio * 0.7) * thrustMult;
    let ax = 0, ay = 0;
    let isThrusting = false;

    if (this.fuel > 0) {
      if (this.keys.left.isDown || this.keys.a.isDown) {
        if (ship.vx > 20) {
          ax -= effectiveThrust * 0.6; // Gentle braking
        } else {
          ax -= effectiveThrust;
        }
        isThrusting = true;
      }
      if (this.keys.right.isDown || this.keys.d.isDown) {
        if (ship.vx < -20) {
          ax += effectiveThrust * 0.6;
        } else {
          ax += effectiveThrust;
        }
        isThrusting = true;
      }
      if (this.keys.up.isDown || this.keys.w.isDown) {
        if (ship.vy > 20) {
          ay -= effectiveThrust * 0.6;
        } else {
          ay -= effectiveThrust;
        }
        isThrusting = true;
      }
      if (this.keys.down.isDown || this.keys.s.isDown) {
        if (ship.vy < -20) {
          ay += effectiveThrust * 0.6;
        } else {
          ay += effectiveThrust;
        }
        isThrusting = true;
      }
    }

    // 燃料不足警告：低燃料 + 按推力键
    const pressingAny = this.keys.left.isDown || this.keys.a.isDown ||
      this.keys.right.isDown || this.keys.d.isDown ||
      this.keys.up.isDown || this.keys.w.isDown ||
      this.keys.down.isDown || this.keys.s.isDown;
    if (this.fuel < 0.2 && pressingAny) {
      this._showFuelWarning(true);
    } else {
      this._showFuelWarning(false);
    }

    if (isThrusting) {
      this.fuel = Math.max(0, this.fuel - this.fuelBurnRate * dt);
    } else {
      this.fuel = Math.min(this.fuelMax, this.fuel + this.fuelRegenRate * dt);
    }

    ship.vx += ax * dt;
    ship.vy += ay * dt;

    // Speed cap — 引擎升级提升上限
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    let effectiveMax = this.maxSpeed * speedBonus;

    // 货船速度惩罚
    if (this._cargoOrderSystem && GameState.equippedRetrofit === RETROFIT_TYPES.CARGO) {
      effectiveMax *= this._cargoOrderSystem.getSpeedPenalty();
    }

    if (speed > effectiveMax) {
      const ratio = effectiveMax / speed;
      ship.vx *= ratio;
      ship.vy *= ratio;
    }

    this._drawFuelBar();
  }

  _drawFuelBar() {
    this.fuelBarBg.clear();
    this.fuelBarFg.clear();

    const barX = 14;
    const barY = 68;
    const barW = 80;
    const barH = 6;

    // Background with border
    this.fuelBarBg.fillStyle(0x0a1a15, 0.9);
    this.fuelBarBg.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    this.fuelBarBg.fillStyle(0x112233, 0.8);
    this.fuelBarBg.fillRect(barX, barY, barW, barH);

    // Fill
    const ratio = this.fuel / this.fuelMax;
    const color = ratio > 0.5 ? 0x00ffaa : ratio > 0.2 ? 0xffcc33 : 0xff4444;
    this.fuelBarFg.fillStyle(color, 0.9);
    this.fuelBarFg.fillRect(barX, barY, barW * ratio, barH);

    // Glowing end marker
    if (ratio > 0.03) {
      this.fuelBarFg.fillStyle(color, 0.5);
      this.fuelBarFg.fillCircle(barX + barW * ratio, barY + barH / 2, 5);
    }

    // Percentage text on the right of bar
    this.fuelLabel.setY(barY - 2);
    this.fuelLabel.setX(barX + barW + 8);
    this.fuelLabel.setFontSize('12px');
    this.fuelLabel.setText(`燃料 ${Math.round(ratio * 100)}%`);
    if (this.fuel < 0.15) {
      this.fuelLabel.setColor('#ff4422');
    } else {
      this.fuelLabel.setColor('#00ffaa');
    }
  }

  _showFuelWarning(show) {
    if (show) {
      const isDepleted = this.fuel <= 0;
      const alpha = 0.5 + Math.sin(Date.now() * 0.01) * 0.4;

      this._fuelWarnText.setText(isDepleted ? '· 燃料耗尽 ·' : '· 燃料不足 ·');
      this._fuelWarnText.setColor(isDepleted ? '#ff4444' : '#ff8844');
      this._fuelWarnText.setFontSize('12px');
      // 紧跟在燃料百分比文字后面
      const barX = 14;
      const barW = 80;
      const labelX = barX + barW + 8;
      // 估算燃料百分比文字宽度："燃料 100%" 大约 80px
      this._fuelWarnText.setPosition(labelX + 82, 66);
      this._fuelWarnText.setOrigin(0, 0);
      this._fuelWarnText.setAlpha(alpha);
    } else {
      this._fuelWarnText.setAlpha(0);
    }
  }

  /**
   * Draw orbital rings for all bodies.
   */
  _drawOrbitRings(time) {
    this.orbitRingsGraphics.clear();
    const ship = this.physics.ship;
    const sx = ship.x, sy = ship.y;
    const cam = this.scene.cameras.main;
    const viewR = Math.max(cam.width, cam.height) / cam.zoom;

    for (let i = 0; i < this.physics.bodies.length; i++) {
      const body = this.physics.bodies[i];

      // Skip orbit rings for star gates (they have custom shape)
      if (body.type === BODY_TYPES.STAR_GATE) continue;

      const bx = wrapNear(body.x, sx);
      const by = wrapNear(body.y, sy);

      // Culling: skip if too far from ship
      const dx = bx - sx, dy = by - sy;
      const maxR = body.orbitRadii[body.orbitRadii.length - 1] || 80;
      if (dx * dx + dy * dy > (viewR + maxR) * (viewR + maxR)) continue;

      const isSelected = (i === this.selectedIndex && ship.orbiting < 0);
      const isOrbiting = (i === ship.orbiting);

      for (let j = 0; j < body.orbitRadii.length; j++) {
        const r = body.orbitRadii[j];
        const isCurrentRing = isOrbiting && j === ship.orbitLevel;

        let alpha, thickness, color;

        if (isCurrentRing) {
          alpha = 0.5 + Math.sin(time * 0.004) * 0.15;
          thickness = 1.5;
          color = COLOR_SHIP;
        } else if (isSelected) {
          alpha = 0.2 + j * 0.05;
          thickness = 1;
          color = COLOR_SHIP;
        } else {
          alpha = 0.08;
          thickness = 0.5;
          color = this._getBodyColor(body.type);
        }

        this.orbitRingsGraphics.lineStyle(thickness, color, alpha);
        this.orbitRingsGraphics.strokeCircle(bx, by, r);
      }

      // Draw orbit level indicators (small dots on current ring)
      if (isOrbiting) {
        const r = body.orbitRadii[ship.orbitLevel] || body.orbitRadii[0];
        this.orbitRingsGraphics.fillStyle(COLOR_SHIP, 0.4);
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
          const dotAngle = a + time * 0.001;
          this.orbitRingsGraphics.fillCircle(
            bx + Math.cos(dotAngle) * r,
            by + Math.sin(dotAngle) * r,
            1.5
          );
        }
      }
    }

    // Draw insertion arc if inserting
    if (ship.inserting && ship.orbiting >= 0) {
      const body = this.physics.bodies[ship.orbiting];
      if (body) {
        const bx = wrapNear(body.x, sx);
        const by = wrapNear(body.y, sy);
        const progress = ship.insertProgress;

        this.orbitRingsGraphics.lineStyle(2, COLOR_SHIP, 0.4 * (1 - progress));
        const startAngle = ship.orbitAngle - 0.5;
        const endAngle = ship.orbitAngle + 0.3;
        this.orbitRingsGraphics.beginPath();
        this.orbitRingsGraphics.arc(bx, by, ship.insertTargetR, startAngle, endAngle);
        this.orbitRingsGraphics.strokePath();
      }
    }

    // 卫星/小行星淡化轨道线
    const drawnOrbits = new Set(); // 避免重复绘制同距轨道
    for (const body of this.physics.bodies) {
      if (body._parentIndex < 0) continue;
      const parent = this.physics.bodies[body._parentIndex];
      if (!parent) continue;

      const px = wrapNear(parent.x, sx);
      const py = wrapNear(parent.y, sy);
      const key = `${body._parentIndex}_${body.orbitDist}`;
      if (drawnOrbits.has(key)) continue;
      drawnOrbits.add(key);

      // 视距裁剪
      const pdx = px - sx, pdy = py - sy;
      if (pdx * pdx + pdy * pdy > (viewR + body.orbitDist + 50) * (viewR + body.orbitDist + 50)) continue;

      // 轨道线（淡化虚线效果：用分段弧线）
      const color = body.type === BODY_TYPES.ASTEROID ? 0x666655 : 0x888899;
      const arcLen = Math.PI * 0.3;    // 每段弧长
      const gapLen = Math.PI * 0.15;   // 间隙
      const step = arcLen + gapLen;
      const segments = Math.floor(Math.PI * 2 / step);

      for (let s = 0; s < segments; s++) {
        const startA = s * step;
        const endA = startA + arcLen;
        this.orbitRingsGraphics.lineStyle(0.8, color, 0.15);
        this.orbitRingsGraphics.beginPath();
        this.orbitRingsGraphics.arc(px, py, body.orbitDist, startA, endA, false);
        this.orbitRingsGraphics.strokePath();
      }
    }
  }

  _getBodyColor(type) {
    return getBodyColor(type);
  }

  getStatusText() {
    const ship = this.physics.ship;
    const speed = Math.round(this.physics.getShipSpeed());

    if (ship.orbiting >= 0) {
      const body = this.physics.bodies[ship.orbiting];
      if (body && body.type === BODY_TYPES.STAR_TRAIL) {
        return '星轨就绪 | SPACE 离开 | F 跳跃';
      }
      if (body && body.type === BODY_TYPES.STAR_GATE) {
        return '星门到达 | SPACE 离开';
      }
      const levelCount = body.orbitRadii.length;
      const level = ship.orbitLevel + 1;
      const inserting = ship.inserting ? ' [入轨中...]' : '';
      return `SPACE 发射 | ↑↓ 轨道层 ${level}/${levelCount}${inserting} | ${body.type} | 速度:${speed}`;
    }

    const body = this.physics.bodies[this.selectedIndex];
    const dist = Math.round(this.physics.getDistanceToBody(this.selectedIndex));
    const name = body ? `${body.type} (${body.orbitRadii.length}轨道)` : '—';
    return `SPACE 入轨 | 目标:${name} 距离:${dist} | 速度:${speed}`;
  }

  destroy() {
    if (this._unsubRetrofit) this._unsubRetrofit();
    if (this.fuelBarBg) this.fuelBarBg.destroy();
    if (this.fuelBarFg) this.fuelBarFg.destroy();
    if (this.fuelLabel) this.fuelLabel.destroy();
    if (this._fuelWarnText) this._fuelWarnText.destroy();
    if (this.orbitRingsGraphics) this.orbitRingsGraphics.destroy();
    if (this.shipRenderer) this.shipRenderer.destroy();
    if (this.bodyRenderer) this.bodyRenderer.destroy();
  }
}
