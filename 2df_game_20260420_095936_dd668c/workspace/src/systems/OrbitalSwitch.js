import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import {
  COLOR_SHIP,
  BODY_TYPES, COLOR_STAR, COLOR_PLANET, COLOR_MOON, COLOR_ASTEROID, COLOR_RUIN,
} from '../core/Constants.js';

/**
 * OrbitalSwitch — handles the core "orbit switch" mechanic.
 * TAB cycles targets, SPACE enters/leaves orbit, UP/DOWN switches orbit ring.
 */
export default class OrbitalSwitch {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.selectedIndex = 0;

    // Fuel system
    this.fuel = 1.0;
    this.fuelMax = 1.0;
    this.fuelBurnRate = 0.12;
    this.fuelRegenRate = 0.06;
    this.thrustPower = 80;

    // Fuel bar visual — positioned prominently above signal area
    this.fuelBarBg = scene.add.graphics();
    this.fuelBarBg.setScrollFactor(0).setDepth(98);
    this.fuelBarFg = scene.add.graphics();
    this.fuelBarFg.setScrollFactor(0).setDepth(99);
    this.fuelLabel = scene.add.text(10, 0, '燃料', {
      fontFamily: 'monospace', fontSize: '10px', color: '#00ffaa',
    }).setScrollFactor(0).setDepth(100);

    this.bodyGraphics = [];
    this.shipGraphics = null;
    this.orbitRingsGraphics = null;

    this._createVisuals();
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
      tab: this.scene.input.keyboard.addKey('TAB'),
      space: this.scene.input.keyboard.addKey('SPACE'),
      left: this.scene.input.keyboard.addKey('LEFT'),
      right: this.scene.input.keyboard.addKey('RIGHT'),
      up: this.scene.input.keyboard.addKey('UP'),
      down: this.scene.input.keyboard.addKey('DOWN'),
      w: this.scene.input.keyboard.addKey('W'),
      a: this.scene.input.keyboard.addKey('A'),
      s: this.scene.input.keyboard.addKey('S'),
      d: this.scene.input.keyboard.addKey('D'),
    };

    this.keys.tab.on('down', () => this._cycleTarget(1));

    this.keys.space.on('down', () => {
      const ship = this.physics.ship;
      if (ship.orbiting >= 0 || ship.inserting) {
        this.physics.launch();
        EventBus.emit('ship:launched');
      } else if (this.selectedIndex >= 0) {
        this.physics.startOrbit(this.selectedIndex);
        GameState.setOrbitingBody(this.selectedIndex);
        EventBus.emit('ship:orbitStart', this.selectedIndex);
      }
    });

    // UP/DOWN switches orbit ring while in orbit
    this.keys.up.on('down', () => {
      if (this.physics.ship.orbiting >= 0) {
        const newLevel = this.physics.ship.orbitLevel + 1;
        this.physics.switchOrbitLevel(newLevel);
      }
    });

    this.keys.down.on('down', () => {
      if (this.physics.ship.orbiting >= 0) {
        const newLevel = this.physics.ship.orbitLevel - 1;
        this.physics.switchOrbitLevel(newLevel);
      }
    });
  }

  _cycleTarget(direction) {
    if (this.physics.bodies.length === 0) return;
    this.selectedIndex = (this.selectedIndex + direction + this.physics.bodies.length) % this.physics.bodies.length;
    GameState.setOrbitTarget(this.selectedIndex);
    EventBus.emit('orbit:targetChanged', this.selectedIndex);
  }

  update(time, dt) {
    this._drawOrbitRings(time);
    this._drawBodies(time);
    this._drawShip(time);
    this._handleMovement(dt);

    // Auto-select nearest body when free-flying
    if (this.physics.ship.orbiting < 0 && !this.physics.ship.inserting) {
      const nearest = this.physics.getBodiesByDistance();
      if (nearest.length > 0) {
        this.selectedIndex = nearest[0].index;
      }
    }
  }

  _handleMovement(dt) {
    if (this.physics.ship.orbiting >= 0 || this.physics.ship.inserting) {
      this.fuel = Math.min(this.fuelMax, this.fuel + this.fuelRegenRate * dt);
      this._drawFuelBar();
      return;
    }

    let ax = 0, ay = 0;
    let isThrusting = false;

    if (this.fuel > 0) {
      if (this.keys.left.isDown || this.keys.a.isDown) { ax -= this.thrustPower; isThrusting = true; }
      if (this.keys.right.isDown || this.keys.d.isDown) { ax += this.thrustPower; isThrusting = true; }
      if (this.keys.up.isDown || this.keys.w.isDown) { ay -= this.thrustPower; isThrusting = true; }
      if (this.keys.down.isDown || this.keys.s.isDown) { ay += this.thrustPower; isThrusting = true; }
    }

    if (isThrusting) {
      this.fuel = Math.max(0, this.fuel - this.fuelBurnRate * dt);
    } else {
      this.fuel = Math.min(this.fuelMax, this.fuel + this.fuelRegenRate * dt);
    }

    this.physics.ship.vx += ax * dt;
    this.physics.ship.vy += ay * dt;
    this._drawFuelBar();
  }

  _drawFuelBar() {
    this.fuelBarBg.clear();
    this.fuelBarFg.clear();

    const barX = 10;
    const barY = 55;
    const barW = 80;
    const barH = 7;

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
    this.fuelLabel.setFontSize('13px');
    if (this.fuel < 0.15) {
      this.fuelLabel.setText(`燃料不足！ ${Math.round(ratio * 100)}%`);
      this.fuelLabel.setColor('#ff4422');
    } else {
      this.fuelLabel.setText(`燃料 ${Math.round(ratio * 100)}%`);
      this.fuelLabel.setColor('#00ffaa');
    }
  }

  /**
   * Draw orbital rings for all bodies.
   */
  _drawOrbitRings(time) {
    this.orbitRingsGraphics.clear();
    const ship = this.physics.ship;

    for (let i = 0; i < this.physics.bodies.length; i++) {
      const body = this.physics.bodies[i];
      const isSelected = (i === this.selectedIndex && ship.orbiting < 0);
      const isOrbiting = (i === ship.orbiting);

      for (let j = 0; j < body.orbitRadii.length; j++) {
        const r = body.orbitRadii[j];
        const isCurrentRing = isOrbiting && j === ship.orbitLevel;

        let alpha, thickness, color;

        if (isCurrentRing) {
          // Active orbit ring — bright and pulsing
          alpha = 0.5 + Math.sin(time * 0.004) * 0.15;
          thickness = 1.5;
          color = COLOR_SHIP;
        } else if (isSelected) {
          // Selected body rings — visible, showing available orbits
          alpha = 0.2 + j * 0.05;
          thickness = 1;
          color = COLOR_SHIP;
        } else {
          // Other bodies — very faint
          alpha = 0.08;
          thickness = 0.5;
          color = this._getBodyColor(body.type);
        }

        this.orbitRingsGraphics.lineStyle(thickness, color, alpha);
        this.orbitRingsGraphics.strokeCircle(body.x, body.y, r);
      }

      // Draw orbit level indicators (small dots on current ring)
      if (isOrbiting) {
        const r = body.orbitRadii[ship.orbitLevel] || body.orbitRadii[0];
        this.orbitRingsGraphics.fillStyle(COLOR_SHIP, 0.4);
        for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
          const dotAngle = a + time * 0.001;
          this.orbitRingsGraphics.fillCircle(
            body.x + Math.cos(dotAngle) * r,
            body.y + Math.sin(dotAngle) * r,
            1.5
          );
        }
      }
    }

    // Draw insertion arc if inserting
    if (ship.inserting && ship.orbiting >= 0) {
      const body = this.physics.bodies[ship.orbiting];
      if (body) {
        const progress = ship.insertProgress;
        const arcColor = COLOR_SHIP;

        // Draw a short arc showing the insertion path
        this.orbitRingsGraphics.lineStyle(2, arcColor, 0.4 * (1 - progress));
        const startAngle = ship.orbitAngle - 0.5;
        const endAngle = ship.orbitAngle + 0.3;
        this.orbitRingsGraphics.beginPath();
        this.orbitRingsGraphics.arc(body.x, body.y, ship.insertTargetR, startAngle, endAngle);
        this.orbitRingsGraphics.strokePath();
      }
    }
  }

  _drawBodies(time) {
    for (let i = 0; i < this.physics.bodies.length; i++) {
      const body = this.physics.bodies[i];
      const g = this.bodyGraphics[i];
      g.clear();

      const color = this._getBodyColor(body.type);
      const pulse = 1 + Math.sin(time * 0.003 + i) * 0.05;

      // Body fill
      g.fillStyle(color, 1);
      g.fillCircle(body.x, body.y, body.radius * pulse);

      // Body outline
      g.lineStyle(1, color, 0.6);
      g.strokeCircle(body.x, body.y, body.radius * pulse + 2);

      // Glow for stars and ruins
      if (body.type === BODY_TYPES.STAR || body.type === BODY_TYPES.RUIN) {
        g.lineStyle(2, color, 0.15 + Math.sin(time * 0.002) * 0.05);
        g.strokeCircle(body.x, body.y, body.radius * 1.5);
        g.lineStyle(1, color, 0.08);
        g.strokeCircle(body.x, body.y, body.radius * 2);
      }
    }
  }

  _drawShip(time) {
    this.shipGraphics.clear();

    const ship = this.physics.ship;
    const x = ship.x;
    const y = ship.y;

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

      // Glow during fast flight
      if (speed > 50) {
        this.shipGraphics.fillStyle(COLOR_SHIP, 0.12);
        this.shipGraphics.fillCircle(x, y, 8 + Math.sin(time * 0.01) * 2);
      }
    }
  }

  _getBodyColor(type) {
    switch (type) {
      case BODY_TYPES.STAR: return COLOR_STAR;
      case BODY_TYPES.PLANET: return COLOR_PLANET;
      case BODY_TYPES.MOON: return COLOR_MOON;
      case BODY_TYPES.ASTEROID: return COLOR_ASTEROID;
      case BODY_TYPES.RUIN: return COLOR_RUIN;
      default: return 0xffffff;
    }
  }

  getStatusText() {
    const ship = this.physics.ship;
    const speed = Math.round(this.physics.getShipSpeed());

    if (ship.orbiting >= 0) {
      const body = this.physics.bodies[ship.orbiting];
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
}
