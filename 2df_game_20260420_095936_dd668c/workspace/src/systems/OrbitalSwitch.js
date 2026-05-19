import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  COLOR_SHIP, WORLD_SIZE,
  BODY_TYPES, COLOR_STAR, COLOR_PLANET, COLOR_MOON, COLOR_ASTEROID, COLOR_RUIN,
  RETROFIT_TYPES,
} from '../core/Constants.js';

// Wrap a coordinate to be nearest to ref on the torus
function wrapNear(coord, ref) {
  const W = WORLD_SIZE;
  let d = coord - ref;
  d = ((d % W) + W) % W;
  return d > W / 2 ? ref + d - W : ref + d;
}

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

    this.bodyGraphics = [];
    this.shipGraphics = null;
    this.orbitRingsGraphics = null;

    this._createVisuals();

    // 监听改装件切换事件
    this._unsubRetrofit = EventBus.on('retrofit:changed', () => {
      // 外观会在下次 _drawShip 时自动更新
    });
  }

  /**
   * 设置货船订单系统引用（由 GameScene 调用）
   */
  setCargoOrderSystem(cargoOrderSystem) {
    this._cargoOrderSystem = cargoOrderSystem;
  }

  _createVisuals() {
    for (let i = 0; i < this.physics.bodies.length; i++) {
      const g = this.scene.add.graphics();
      g.setDepth(0);
      this.bodyGraphics.push(g);
    }

    this.shipGraphics = this.scene.add.graphics();
    this.shipGraphics.setDepth(5);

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

    // Native backup for F key
    this._fHandler = (e) => {
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        this._handleFWarp();
      }
    };
    window.addEventListener('keydown', this._fHandler);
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
      this._drawBodies(time);
      this._drawShip(time);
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

  _drawBodies(time) {
    const ship = this.physics.ship;
    const sx = ship.x, sy = ship.y;

    // 确保 bodyGraphics 数组足够大（跳转区域后天体数可能变多）
    while (this.bodyGraphics.length < this.physics.bodies.length) {
      const g = this.scene.add.graphics();
      g.setDepth(0);
      this.bodyGraphics.push(g);
    }

    for (let i = 0; i < this.physics.bodies.length; i++) {
      const body = this.physics.bodies[i];
      const g = this.bodyGraphics[i];
      g.clear();

      // Wrapped position relative to ship
      const bx = wrapNear(body.x, sx);
      const by = wrapNear(body.y, sy);

      // Culling: skip if off screen
      const cam = this.scene.cameras.main;
      const margin = 200;
      const hw = cam.width / cam.zoom + margin;
      const hh = cam.height / cam.zoom + margin;
      if (Math.abs(bx - sx) > hw || Math.abs(by - sy) > hh) continue;

      const color = this._getBodyColor(body.type);
      const pulse = 1 + Math.sin(time * 0.003 + i) * 0.05;

      // Skip circle for star gate/trail — they have custom shapes below
      const isCustomShape = body.type === BODY_TYPES.STAR_GATE || body.type === BODY_TYPES.STAR_TRAIL
        || body.type === BODY_TYPES.SPACE_STATION || body.type === BODY_TYPES.METEOR;

      if (!isCustomShape) {
        // Body fill
        g.fillStyle(color, 1);
        g.fillCircle(bx, by, body.radius * pulse);

        // Body outline (brighter for moons and asteroids)
        const outlineAlpha = (body.type === BODY_TYPES.MOON || body.type === BODY_TYPES.ASTEROID) ? 0.9 : 0.6;
        g.lineStyle(1.5, color, outlineAlpha);
        g.strokeCircle(bx, by, body.radius * pulse + 2);

        // Extra glow for moons/asteroids to make them more visible
        if (body.type === BODY_TYPES.MOON || body.type === BODY_TYPES.ASTEROID) {
          g.lineStyle(1, color, 0.15);
          g.strokeCircle(bx, by, body.radius * pulse + 6);
        }
      }

      // Glow for stars and ruins
      if (body.type === BODY_TYPES.STAR || body.type === BODY_TYPES.RUIN) {
        g.lineStyle(2, color, 0.15 + Math.sin(time * 0.002) * 0.05);
        g.strokeCircle(bx, by, body.radius * 1.5);
        g.lineStyle(1, color, 0.08);
        g.strokeCircle(bx, by, body.radius * 2);
      }

      // Star Trail — Jump Gate (two spinning concentric rings with energy flow)
      if (body.type === BODY_TYPES.STAR_TRAIL) {
        const isOrbiting = (ship.orbiting === i);
        const thick = isOrbiting ? 2.5 : 1.5;
        const c = isOrbiting ? 0xcc88ff : 0xaa44ff;
        const a = isOrbiting ? 0.85 : 0.55;
        const outerR = 28;
        const innerR = 16;

        // Outer ring (slow spin)
        const outerAngle = time * 0.001;
        g.lineStyle(thick, c, a);
        g.beginPath();
        g.arc(bx, by, outerR, outerAngle, outerAngle + Math.PI * 1.7, false);
        g.strokePath();

        // Inner ring (faster, opposite spin)
        const innerAngle = -time * 0.002;
        g.lineStyle(thick * 0.8, c, a * 0.7);
        g.beginPath();
        g.arc(bx, by, innerR, innerAngle, innerAngle + Math.PI * 1.5, false);
        g.strokePath();

        // Energy segments between rings (spinning spokes)
        for (let s = 0; s < 6; s++) {
          const sa = time * 0.003 + s * (Math.PI / 3);
          const pulse = 0.3 + Math.sin(time * 0.005 + s * 1.1) * 0.3;
          g.lineStyle(1, c, a * pulse);
          g.lineBetween(
            bx + Math.cos(sa) * innerR, by + Math.sin(sa) * innerR,
            bx + Math.cos(sa) * outerR, by + Math.sin(sa) * outerR
          );
        }

        // Center vortex glow
        const vortexPulse = 0.8 + Math.sin(time * 0.006) * 0.2;
        g.fillStyle(c, 0.15 * vortexPulse);
        g.fillCircle(bx, by, innerR * 0.8);
        g.fillStyle(0xffffff, 0.1 * vortexPulse);
        g.fillCircle(bx, by, 5);

        // Orbital dots on outer ring
        for (let d = 0; d < 4; d++) {
          const da = time * 0.002 + d * (Math.PI / 2);
          g.fillStyle(0xffffff, 0.6);
          g.fillCircle(bx + Math.cos(da) * outerR, by + Math.sin(da) * outerR, 2);
        }
      }

      // Star Gate — two bright white arcs facing each other
      if (body.type === BODY_TYPES.STAR_GATE) {
        const isOrbiting = (ship.orbiting === i);
        const thick = isOrbiting ? 3 : 2;
        const a = isOrbiting ? 0.8 : 0.6;
        const r = 18;
        const gap = 30;

        g.lineStyle(thick, 0xffffff, a);

        // Top arc — opening downward
        g.beginPath();
        g.arc(bx, by - gap, r, Math.PI, 0, false);
        g.strokePath();

        // Bottom arc — opening upward
        g.beginPath();
        g.arc(bx, by + gap, r, 0, Math.PI, false);
        g.strokePath();
      }

      // Space Station — diamond shape with antenna lines
      if (body.type === BODY_TYPES.SPACE_STATION) {
        const isOrbiting = (ship.orbiting === i);
        const thick = isOrbiting ? 2 : 1.5;
        const c = 0x00ccaa;
        const a = isOrbiting ? 0.9 : 0.65;
        const s = body.radius * 0.8;

        // Diamond body
        g.fillStyle(c, a);
        g.fillTriangle(bx, by - s, bx + s * 0.7, by, bx, by + s * 0.6);
        g.fillTriangle(bx, by - s, bx - s * 0.7, by, bx, by + s * 0.6);

        // Solar panels (left and right)
        g.fillStyle(0x2244aa, a * 0.7);
        g.fillRect(bx - s * 1.4, by - s * 0.2, s * 0.6, s * 0.4);
        g.fillRect(bx + s * 0.8, by - s * 0.2, s * 0.6, s * 0.4);

        // Antenna
        g.lineStyle(1, c, a * 0.6);
        g.lineBetween(bx, by - s, bx, by - s * 1.5);
        g.fillStyle(0xff4444, a);
        g.fillCircle(bx, by - s * 1.5, 2);

        // Glow ring
        g.lineStyle(1, c, 0.15 + Math.sin(time * 0.003) * 0.05);
        g.strokeCircle(bx, by, body.radius * 1.5);
      }

      // Meteor — small fast-moving rock with trail
      if (body.type === BODY_TYPES.METEOR) {
        const c = 0xcc8844;
        const a = 0.8;
        const s = body.radius;

        // Body (small irregular shape)
        g.fillStyle(c, a);
        g.fillCircle(bx, by, s);

        // Bright edge
        g.lineStyle(1, 0xffaa55, 0.5);
        g.strokeCircle(bx, by, s + 1);

        // Motion trail hint
        g.lineStyle(1, c, 0.2);
        g.lineBetween(bx, by, bx - body.radius * 2, by - body.radius * 1);
      }

      // Signal source — orange beacon with pulse
      if (body.type === BODY_TYPES.SIGNAL_SOURCE) {
        const scanned = body._scanned;
        const beaconColor = scanned ? 0x666666 : 0xff8844;
        const beaconAlpha = scanned ? 0.3 : (0.6 + Math.sin(time * 0.005 + i * 2) * 0.3);
        const pulseR = 10 + Math.sin(time * 0.004 + i * 1.5) * 5;

        // Outer pulse ring
        g.lineStyle(1.5, beaconColor, beaconAlpha * 0.4);
        g.strokeCircle(bx, by, pulseR);

        // Inner circle
        g.lineStyle(2, beaconColor, beaconAlpha);
        g.strokeCircle(bx, by, 5);

        // Center dot
        g.fillStyle(beaconColor, beaconAlpha);
        g.fillCircle(bx, by, 2.5);

        // Scanned cross-out
        if (scanned) {
          g.lineStyle(1, 0x666666, 0.5);
          g.lineBetween(bx - 5, by - 5, bx + 5, by + 5);
          g.lineBetween(bx - 5, by + 5, bx + 5, by - 5);
        }
      }
    }
  }

  _drawShip(time) {
    this.shipGraphics.clear();

    const ship = this.physics.ship;
    const x = ship.x;
    const y = ship.y;
    const equipped = GameState.equippedRetrofit;

    if (ship.orbiting >= 0 || ship.inserting) {
      // In orbit or inserting: diamond shape
      const size = ship.inserting ? 5 + ship.insertProgress * 2 : 6;
      this.shipGraphics.fillStyle(COLOR_SHIP, 1);
      this.shipGraphics.fillTriangle(
        x, y - size,
        x - size * 0.7, y + size * 0.5,
        x + size * 0.7, y + size * 0.5
      );

      // Glow
      const glowAlpha = ship.inserting ? 0.15 + ship.insertProgress * 0.2 : 0.3;
      this.shipGraphics.fillStyle(COLOR_SHIP, glowAlpha);
      this.shipGraphics.fillCircle(x, y, size * 1.8);

      // 改装件外观覆盖（轨道中也显示）
      this._drawRetrofitOverlay(x, y, size, time, equipped);

      // Insertion flash effect
      if (ship.inserting) {
        const flashAlpha = (1 - ship.insertProgress) * 0.3;
        this.shipGraphics.lineStyle(1, COLOR_SHIP, flashAlpha);
        this.shipGraphics.strokeCircle(x, y, 12 + ship.insertProgress * 8);
      }
    } else {
      // Free flight: arrow
      const speed = this.physics.getShipSpeed();
      const angle = speed > 1 ? Math.atan2(ship.vy, ship.vx) : -Math.PI / 2;
      const size = 8;

      // 货船改装：加宽箭头
      const widthMult = (equipped === RETROFIT_TYPES.CARGO) ? 1.4 : 1.0;

      this.shipGraphics.fillStyle(COLOR_SHIP, 1);
      this.shipGraphics.fillTriangle(
        x + Math.cos(angle) * size,
        y + Math.sin(angle) * size,
        x + Math.cos(angle + 2.5) * size * 0.7 * widthMult,
        y + Math.sin(angle + 2.5) * size * 0.7 * widthMult,
        x + Math.cos(angle - 2.5) * size * 0.7 * widthMult,
        y + Math.sin(angle - 2.5) * size * 0.7 * widthMult
      );

      // 改装件外观（自由飞行中）
      this._drawRetrofitOverlayFreeFlight(x, y, angle, size, time, equipped);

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

      // Glow during fast flight
      if (speed > 50) {
        this.shipGraphics.fillStyle(COLOR_SHIP, 0.12);
        this.shipGraphics.fillCircle(x, y, 8 + Math.sin(time * 0.01) * 2);
      }
    }
  }

  /**
   * 绘制改装件视觉覆盖层（轨道/入轨模式）
   */
  _drawRetrofitOverlay(x, y, size, time, equipped) {
    if (!equipped) return;

    if (equipped === RETROFIT_TYPES.PROBE) {
      // 探针延伸：前端橙色探针
      const probeLen = size * 2.5;
      const probeW = 2;
      this.shipGraphics.lineStyle(probeW, 0xff8844, 0.9);
      this.shipGraphics.lineBetween(x, y - size, x, y - size - probeLen);
      // 探针头亮点
      this.shipGraphics.fillStyle(0xff8844, 0.8);
      this.shipGraphics.fillCircle(x, y - size - probeLen, 2.5);
    } else if (equipped === RETROFIT_TYPES.WORMHOLE) {
      // 能量环绕环：紫色旋转环
      const ringR = size * 2;
      const ringPulse = 0.6 + Math.sin(time * 0.005) * 0.3;
      this.shipGraphics.lineStyle(1.5, 0xaa44ff, ringPulse);
      const startA = time * 0.003;
      this.shipGraphics.beginPath();
      this.shipGraphics.arc(x, y, ringR, startA, startA + Math.PI * 1.6, false);
      this.shipGraphics.strokePath();
      // 第二环（反向）
      this.shipGraphics.lineStyle(1, 0xaa44ff, ringPulse * 0.5);
      this.shipGraphics.beginPath();
      this.shipGraphics.arc(x, y, ringR * 0.7, -startA, -startA + Math.PI * 1.4, false);
      this.shipGraphics.strokePath();
    } else if (equipped === RETROFIT_TYPES.CARGO) {
      // 加宽货舱：金色矩形货舱
      const cargoW = size * 1.8;
      const cargoH = size * 0.6;
      this.shipGraphics.fillStyle(0xccaa44, 0.6);
      this.shipGraphics.fillRect(x - cargoW / 2, y + size * 0.3, cargoW, cargoH);
      this.shipGraphics.lineStyle(1, 0xccaa44, 0.4);
      this.shipGraphics.strokeRect(x - cargoW / 2, y + size * 0.3, cargoW, cargoH);
    }
  }

  /**
   * 绘制改装件视觉覆盖层（自由飞行模式）
   */
  _drawRetrofitOverlayFreeFlight(x, y, angle, size, time, equipped) {
    if (!equipped) return;

    if (equipped === RETROFIT_TYPES.PROBE) {
      // 探针延伸：沿飞行方向前方
      const probeLen = size * 2;
      const tipX = x + Math.cos(angle) * (size + probeLen);
      const tipY = y + Math.sin(angle) * (size + probeLen);
      this.shipGraphics.lineStyle(2, 0xff8844, 0.8);
      this.shipGraphics.lineBetween(
        x + Math.cos(angle) * size,
        y + Math.sin(angle) * size,
        tipX, tipY
      );
      this.shipGraphics.fillStyle(0xff8844, 0.9);
      this.shipGraphics.fillCircle(tipX, tipY, 2.5);
    } else if (equipped === RETROFIT_TYPES.WORMHOLE) {
      // 能量环绕环
      const ringR = size * 1.5;
      const ringPulse = 0.5 + Math.sin(time * 0.005) * 0.3;
      this.shipGraphics.lineStyle(1.5, 0xaa44ff, ringPulse);
      const startA = time * 0.003;
      this.shipGraphics.beginPath();
      this.shipGraphics.arc(x, y, ringR, startA, startA + Math.PI * 1.6, false);
      this.shipGraphics.strokePath();
    } else if (equipped === RETROFIT_TYPES.CARGO) {
      // 加宽货舱（飞行方向后方）
      const backX = x - Math.cos(angle) * size * 0.5;
      const backY = y - Math.sin(angle) * size * 0.5;
      const perpAngle = angle + Math.PI / 2;
      const halfW = size * 0.8;
      this.shipGraphics.fillStyle(0xccaa44, 0.5);
      this.shipGraphics.fillRect(
        backX - Math.cos(perpAngle) * halfW,
        backY - Math.sin(perpAngle) * halfW,
        halfW * 2, size * 0.4
      );
    }
  }

  _getBodyColor(type) {
    switch (type) {
      case BODY_TYPES.STAR: return COLOR_STAR;
      case BODY_TYPES.PLANET: return COLOR_PLANET;
      case BODY_TYPES.MOON: return COLOR_MOON;
      case BODY_TYPES.ASTEROID: return COLOR_ASTEROID;
      case BODY_TYPES.METEOR: return 0xcc8844;
      case BODY_TYPES.RUIN: return COLOR_RUIN;
      case BODY_TYPES.SPACE_STATION: return 0x00ccaa;
      case BODY_TYPES.STAR_GATE: return 0x44aaff;
      case BODY_TYPES.STAR_TRAIL: return 0xaa44ff;
      case BODY_TYPES.SIGNAL_SOURCE: return 0xff8844;
      default: return 0xffffff;
    }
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
    window.removeEventListener('keydown', this._fHandler);
    if (this.fuelBarBg) this.fuelBarBg.destroy();
    if (this.fuelBarFg) this.fuelBarFg.destroy();
    if (this.fuelLabel) this.fuelLabel.destroy();
    if (this._fuelWarnText) this._fuelWarnText.destroy();
    if (this.orbitRingsGraphics) this.orbitRingsGraphics.destroy();
    if (this.shipGraphics) this.shipGraphics.destroy();
    for (const g of this.bodyGraphics) { if (g) g.destroy(); }
  }
}
