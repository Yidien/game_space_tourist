import Phaser from 'phaser';
import { SCENE_GAME, SCENE_WORMHOLE, BODY_TYPES, MASS_STAR, MASS_PLANET, MASS_MOON, MASS_RUIN, MASS_STAR_GATE, MASS_METEOR, WORLD_SIZE, FONT_SIZE_SMALL } from '../core/Constants.js';
import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import AudioManager from '../audio/AudioManager.js';
import '../audio/sfx.js';
import GravityPhysics from '../systems/GravityPhysics.js';
import ContourRenderer from '../systems/ContourRenderer.js';
import OrbitalSwitch from '../systems/OrbitalSwitch.js';
import AnomalySignal from '../systems/AnomalySignal.js';
import ProbeSystem from '../systems/ProbeSystem.js';
import RuinSystem from '../systems/RuinSystem.js';
import StarMap from '../systems/StarMap.js';
import ParticleFX from '../systems/ParticleFX.js';
import DirectionArrows from '../systems/DirectionArrows.js';
import SpaceStationSystem from '../systems/SpaceStationSystem.js';
import TabHintSystem from '../systems/TabHintSystem.js';
import RetrofitSystem from '../systems/RetrofitSystem.js';
import SignalSourceSystem from '../systems/SignalSourceSystem.js';
import WormholeSystem from '../systems/WormholeSystem.js';
import CargoOrderSystem from '../systems/CargoOrderSystem.js';

/**
 * GameScene — main gameplay scene for Orbit Archaeologist.
 * Vertical slice: physics + contours + orbits + anomaly + probes + ruins.
 */
export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: SCENE_GAME });
  }

  create(data) {
    // 检查是否从虫洞空间返回
    const returnFromWormhole = data && data.returnFromWormhole;
    const edgeHit = data && data.edgeHit;
    const lastDockedStation = data && data.lastDockedStation;
    const entryPos = data && data.entryPos;
    const entryRetrofit = data && data.entryRetrofit;

    // 保存虫洞中的金币（GameState.reset() 会清空）
    const savedCredits = GameState.credits;

    GameState.reset();

    // 如果从虫洞返回，恢复金币（进入前的金额 + 虫洞获取的金币）
    if (returnFromWormhole) {
      GameState.credits = savedCredits;
    }

    // 如果从虫洞边缘弹回，恢复 lastDockedStation
    if (returnFromWormhole && edgeHit && lastDockedStation) {
      GameState.lastDockedStation = lastDockedStation;
    }

    // 从虫洞星门退出时，恢复改装件（GameState.reset() 会清空改装件）
    if (returnFromWormhole && entryRetrofit) {
      GameState.equippedRetrofit = entryRetrofit;
    }

    // Init audio on first interaction, then start gentle ambient
    const initAudio = () => {
      AudioManager.init();
      const ctx = AudioManager.context;
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        this._createAmbient(ctx);
      }
    };
    this.input.once('pointerdown', initAudio);
    this.input.keyboard.once('keydown', initAudio);

    // Initialize physics engine
    this.physics_engine = new GravityPhysics();
    this._loadRegion(0);

    // Core systems
    this.contourRenderer = new ContourRenderer(this, this.physics_engine);
    this.orbitalSwitch = new OrbitalSwitch(this, this.physics_engine);

    // Vertical slice systems
    this.anomalySignal = new AnomalySignal(this, this.physics_engine);
    this.probeSystem = new ProbeSystem(this, this.physics_engine);
    this.ruinSystem = new RuinSystem(this, this.physics_engine, this.anomalySignal);

    // Map and particles
    this.starMap = new StarMap(this, this.physics_engine);
    this.particleFX = new ParticleFX(this, this.physics_engine);
    this.directionArrows = new DirectionArrows(this, this.physics_engine);

    // === 新增系统（本轮） ===

    // 改装系统
    this.retrofitSystem = new RetrofitSystem();

    // 货物订单系统
    this.cargoOrderSystem = new CargoOrderSystem();

    // 通知 OrbitalSwitch 货物订单系统
    this.orbitalSwitch.setCargoOrderSystem(this.cargoOrderSystem);

    // 空间站系统（传入改装和订单系统）
    this.spaceStationSystem = new SpaceStationSystem(
      this, this.physics_engine, this.retrofitSystem, this.cargoOrderSystem
    );

    // ESC 键由 GameScene 统一监听
    this.input.keyboard.on('keydown-ESC', () => {
      if (this.spaceStationSystem && this.spaceStationSystem.isOpen()) {
        this.spaceStationSystem.handleEsc();
        // 只在真正退出空间站时才取消暂停（menuLevel 回到 0 但菜单仍开着不算退出）
        if (!this.spaceStationSystem.isOpen()) {
          GameState.isPaused = false;
        }
      }
    });

    // TAB 提示系统
    this.tabHintSystem = new TabHintSystem(this);

    // 信号源系统（探针）
    this.signalSourceSystem = new SignalSourceSystem(this, this.physics_engine);

    // 虫洞系统
    this.wormholeSystem = new WormholeSystem(this, this.physics_engine);

    // 连接方向箭头与信号源/虫洞系统
    this.directionArrows.setSignalSourceSystem(this.signalSourceSystem);
    this.directionArrows.setWormholeSystem(this.wormholeSystem);
    this.directionArrows.setCargoOrderSystem(this.cargoOrderSystem);

    // 探测器连接信号源系统（用于画探针上的方向箭头）
    this.probeSystem.setSignalSourceSystem(this.signalSourceSystem);

    // OrbitalSwitch 连接信号源系统（用于 SPACE 锁定信号源入轨）
    this.orbitalSwitch._signalSourceSystem = this.signalSourceSystem;

    // === 虫洞进入/退出事件 ===
    this._unsubWormholeEnter = EventBus.on('wormhole:enter', (data) => {
      AudioManager.play('wormhole_enter');
      // 记录进入虫洞时的飞船位置和改装件
      const ship = this.physics_engine.ship;
      this.scene.start(SCENE_WORMHOLE, {
        lastDockedStation: data.lastDockedStation || GameState.lastDockedStation,
        entryPos: { x: ship.x, y: ship.y },
        entryRetrofit: GameState.equippedRetrofit,
      });
    });

    this._unsubWormholeExit = EventBus.on('wormhole:exit', () => {
      AudioManager.play('wormhole_exit');
    });

    this._unsubWormholeEdgeHit = EventBus.on('wormhole:edgeHit', () => {
      AudioManager.play('wormhole_edge_hit');
    });

    // 信号源探测音效
    this._unsubSignalDetect = EventBus.on('signal:detect', () => {
      AudioManager.play('signal_detect');
    });

    // 信号源扫描完成音效 + 通知
    this._unsubSignalComplete = EventBus.on('signal:scanComplete', (data) => {
      AudioManager.play('signal_scan_complete');
      this._showNotification(`古代信号已解析！+${data.reward}金币`);
    });

    // 虫洞探测音效
    this._unsubWormholeDetect = EventBus.on('wormhole:detect', () => {
      AudioManager.play('wormhole_detect');
    });

    // 货物接受音效
    this._unsubCargoAccept = EventBus.on('cargo:accepted', (order) => {
      AudioManager.play('cargo_accept');
      this._showNotification(`已接受订单: ${order.targetName}`);
    });

    // 货物交付音效
    this._unsubCargoDeliver = EventBus.on('cargo:delivered', (data) => {
      AudioManager.play('cargo_deliver');
      this._showNotification(`订单完成！+${data.reward}金币`);
    });

    // 改装件购买音效
    this._unsubRetrofitBuy = EventBus.on('retrofit:unlocked', () => {
      AudioManager.play('retrofit_buy');
    });

    // 宝藏收集音效
    this._unsubTreasureCollect = EventBus.on('treasure:collected', (data) => {
      AudioManager.play('treasure_collect');
      if (this.physics_engine) this._showNotification(`宝藏发现！+${data.reward}金币`);
    });

    // HUD — 1080x800 layout
    this.hudText = this.add.text(14, 36, '', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#00ffcc',
      backgroundColor: '#0a0e1acc',
      padding: { x: 5, y: 2 },
    });
    this.hudText.setScrollFactor(0).setDepth(100);

    this.add.text(
      this.cameras.main.width / 2, 10,
      '轨道考古学家',
      { fontFamily: 'monospace', fontSize: '15px', color: '#00ffcc88' }
    ).setOrigin(0.5, 0).setScrollFactor(0).setDepth(100);

    this.add.text(
      this.cameras.main.width / 2, this.cameras.main.height - 10,
      'WASD 移动  SPACE 入轨  Z/X 轨道层  TAB 导航  E 探测器  M 地图  F 跳跃',
      { fontFamily: 'monospace', fontSize: '11px', color: '#ccddee' }
    ).setOrigin(0.5, 1).setScrollFactor(0).setDepth(100);

    this.notificationText = this.add.text(
      this.cameras.main.width / 2, 65, '',
      { fontFamily: 'monospace', fontSize: '16px', color: '#ffcc33' }
    ).setOrigin(0.5).setScrollFactor(0).setDepth(100).setAlpha(0);

    // 货物动画专用图层（屏幕坐标）
    this._cargoGfx = this.add.graphics().setScrollFactor(0).setDepth(99);

    this.ruinCounter = this.add.text(
      this.cameras.main.width - 14, 10, '',
      { fontFamily: 'monospace', fontSize: '13px', color: '#ff8844' }
    ).setOrigin(1, 0).setScrollFactor(0).setDepth(100);

    // 改装件状态 HUD
    this._retrofitHudText = this.add.text(14, 96, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#aa88ff',
    }).setScrollFactor(0).setDepth(100).setAlpha(0);

    // 订单信息 HUD
    this._orderHudText = this.add.text(14, 112, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#ccaa44',
    }).setScrollFactor(0).setDepth(100).setAlpha(0);

    // Camera
    this.cameras.main.setBackgroundColor(0x0a0e1a);

    // Event listeners — visuals + audio
    this._unsubOrbitStart = EventBus.on('ship:orbitStart', (idx) => {
      if (!this.physics_engine) return;
      const body = this.physics_engine.bodies[idx];
      if (body) this._showNotification(`进入轨道: ${body.type}`);
      AudioManager.play('orbit_start');
      this.particleFX?.emitOrbitBurst(this.physics_engine.ship.x, this.physics_engine.ship.y);
    });

    this._unsubLaunched = EventBus.on('ship:launched', () => {
      if (!this.physics_engine) return;
      this._showNotification('发射!');
      AudioManager.play('launch');
      AudioManager.setAmbientVolume(0.04, 1.0);
      this.particleFX?.emitLaunchBurst(this.physics_engine.ship.x, this.physics_engine.ship.y);
    });

    // 停靠星门/星轨时静音
    this._unsubDockingMute = EventBus.on('docking:mute', () => {
      AudioManager.setAmbientVolume(0, 0.8);
    });

    this._unsubOrbitSwitch = EventBus.on('orbit:levelSwitched', () => {
      AudioManager.play('orbit_switch');
    });

    this._unsubRuinScanned = EventBus.on('ruin:scanned', () => {
      if (!this.physics_engine) return;
      this._showNotification('遗迹已解析！');
      AudioManager.play('ruin_complete');
      const ship = this.physics_engine.ship;
      this.particleFX?.emitRuinSparkle(ship.x, ship.y);
    });

    this._unsubProbe = EventBus.on('probe:deployed', () => {
      AudioManager.play('probe_deploy');
    });

    // Star gate events
    this._gatePromptText = this.add.text(
      this.cameras.main.width / 2, this.cameras.main.height / 2 - 120, '',
      { fontFamily: 'monospace', fontSize: '18px', color: '#cc88ff', align: 'center' }
    ).setOrigin(0.5).setScrollFactor(0).setDepth(100).setAlpha(0);

    this._unsubGateEntered = EventBus.on('gate:entered', () => {
      AudioManager.play('orbit_start');
      AudioManager.setAmbientVolume(0, 1.0);
      this._showNotification('星门轨道锁定');
    });

    this._unsubTrailEntered = EventBus.on('trail:entered', () => {
      AudioManager.play('orbit_start');
      AudioManager.setAmbientVolume(0, 1.0);
      this._showNotification('星轨锁定');
    });

    this._unsubTrailWarp = EventBus.on('trail:warp', (targetRegion) => {
      this._startWarpAnimation(targetRegion);
    });

    // 空间站入轨 → 完全关闭背景音
    this._unsubStationEntering = EventBus.on('station:entering', () => {
      AudioManager.setAmbientVolume(0, 0.5);
    });

    // 空间站停靠动画完成 → 入轨音效 + 打开菜单
    this._unsubStationArrived = EventBus.on('station:arrived', () => {
      AudioManager.play('orbit_start');
      const ship = this.physics_engine.ship;
      if (ship.orbiting >= 0) {
        const body = this.physics_engine.bodies[ship.orbiting];
        if (body) this.spaceStationSystem.openMenu(body);
      }
    });

    // 急停音效
    this._unsubEmergStop = EventBus.on('ship:emergStop', () => {
      AudioManager.play('emerg_stop');
      this._showNotification('急停！');
    });

    // 遗迹扫描奖励金币
    this._unsubRuinScanned2 = EventBus.on('ruin:scanned', () => {
      const cargoLv = (GameState.upgrades && GameState.upgrades.cargo) || 0;
      const bonus = 20 * (1 + cargoLv * 0.5);
      GameState.addCredits(Math.round(bonus));
    });

    // 入轨时自动检测货船交付 → 等入轨稳定后再启动货物飞入动画
    this._unsubOrbitForDelivery = EventBus.on('ship:orbitStart', (idx) => {
      if (!this.physics_engine) return;
      const body = this.physics_engine.bodies[idx];
      if (!body || !body.id) return;
      const order = GameState.activeOrder;
      if (!order) return;
      if (GameState.currentRegion !== order.targetRegion || body.id !== order.targetBodyId) return;
      // 标记待交付，等入轨稳定后（ship.inserting === false）再启动动画
      const durationMap = { 1: 1.5, 2: 3.0, 3: 5.0 };
      this._deliveryState = {
        bodyIdx: idx,
        waitingForOrbit: true,
        phase: 'wait',        // wait → appear(1s) → fly → land(1s) → done(3s) → clear
        phaseTime: 0,
        duration: durationMap[order.cargoSize] || 6.0,
        cargoX: 0,
        cargoY: 0,
        flyStartX: 0,
        flyStartY: 0,
      };
    });

    // 如果从虫洞边缘弹回，回到空间站
    if (returnFromWormhole && edgeHit && lastDockedStation) {
      this._teleportToStation(lastDockedStation);
    }
    // 如果从虫洞星门退出，回到进入虫洞前的位置
    if (returnFromWormhole && !edgeHit && entryPos) {
      const ship = this.physics_engine.ship;
      ship.x = entryPos.x;
      ship.y = entryPos.y;
      ship.vx = 0;
      ship.vy = 0;
    }
    // 从虫洞返回时淡入
    if (returnFromWormhole) {
      this.cameras.main.fadeIn(800, 0, 0, 0);
    }
  }

  /**
   * 传送到空间站位置并入轨
   */
  _teleportToStation(station) {
    if (!station) return;
    // 查找当前区域中是否有该空间站
    for (let i = 0; i < this.physics_engine.bodies.length; i++) {
      const body = this.physics_engine.bodies[i];
      if (body.type === BODY_TYPES.SPACE_STATION && body.id === station.id) {
        const ship = this.physics_engine.ship;
        ship.x = body.x;
        ship.y = body.y;
        ship.vx = 0;
        ship.vy = 0;
        this.physics_engine.startOrbit(i);
        GameState.setOrbitingBody(i);
        // 触发停靠事件（会打开空间站菜单）
        EventBus.emit('station:arrived');
        return;
      }
    }
    // 如果当前区域没有该空间站，放到区域中心
    this._showNotification('虫洞出口 → 传送回空间站');
  }

  _loadRegion(regionIndex) {
    const W = WORLD_SIZE;
    const regions = [
      {
        bodies: [
          // === Central system ===
          { x: 0, y: 0, mass: MASS_STAR * 1.5, type: BODY_TYPES.STAR, radius: 35,
            orbitRadii: [65, 100, 145], id: 'star_main' },

          // Inner planet
          { x: 200, y: 50, mass: MASS_PLANET, type: BODY_TYPES.PLANET, radius: 14,
            orbitRadii: [28, 48], id: 'planet_1' },
          { x: 220, y: 55, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [15, 25], id: 'moon_1a', orbitParentId: 'planet_1', orbitDist: 30, orbitAngle: 0.5 },

          // Large planet with 1 moon
          { x: -180, y: -120, mass: MASS_PLANET * 1.5, type: BODY_TYPES.PLANET, radius: 16,
            orbitRadii: [32, 55, 80], id: 'planet_2' },
          { x: -150, y: -80, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 6,
            orbitRadii: [18, 30], id: 'moon_2a', orbitParentId: 'planet_2', orbitDist: 38, orbitAngle: 1.0 },

          // Far planet (no moon)
          { x: 450, y: 300, mass: MASS_PLANET * 0.8, type: BODY_TYPES.PLANET, radius: 12,
            orbitRadii: [25, 45], id: 'planet_3' },

          // Asteroid (1 scattered)
          { x: 350, y: -280, mass: MASS_MOON * 0.8, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 28], id: 'asteroid_1' },

          // === Ruins ===
          { x: -600, y: -300, mass: MASS_RUIN, type: BODY_TYPES.RUIN, radius: 10,
            orbitRadii: [22, 38, 58], id: 'ruin_1' },

          { x: 700, y: -100, mass: MASS_RUIN * 0.8, type: BODY_TYPES.RUIN, radius: 9,
            orbitRadii: [20, 35, 52], id: 'ruin_2' },

          { x: -200, y: 600, mass: MASS_RUIN * 1.2, type: BODY_TYPES.RUIN, radius: 12,
            orbitRadii: [25, 42, 65], id: 'ruin_3' },

          // === Star Trail ===
          { x: -1300, y: 500, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_TRAIL, radius: 15,
            orbitRadii: [30], id: 'trail_1', targetRegion: 1, gateId: 'gate_1' },

          // === Star Gate ===
          { x: 500, y: -400, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_GATE, radius: 0,
            orbitRadii: [25], id: 'gate_back' },

          // === Space Station ===
          { x: 130, y: 80, mass: 80, type: BODY_TYPES.SPACE_STATION, radius: 12,
            orbitRadii: [20, 35], id: 'station_1' },

          // === Star satellites — 不同高度 ===
          { x: 400, y: 0, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [14, 24], id: 'moon_sat1', orbitParentId: 'star_main', orbitDist: 280, orbitAngle: 0 },
          { x: -200, y: -346, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [14, 22], id: 'moon_sat3', orbitParentId: 'star_main', orbitDist: 420, orbitAngle: Math.PI * 1.0 },

          // === 边缘星球 ===
          { x: -1200, y: 800, mass: MASS_PLANET * 0.7, type: BODY_TYPES.PLANET, radius: 11,
            orbitRadii: [22, 38], id: 'edge_p1' },
          { x: -1180, y: 820, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'edge_m1', orbitParentId: 'edge_p1', orbitDist: 26, orbitAngle: 1.0 },
          { x: 1100, y: -900, mass: MASS_PLANET * 0.6, type: BODY_TYPES.PLANET, radius: 10,
            orbitRadii: [20, 34], id: 'edge_p2' },
          { x: -800, y: -1100, mass: MASS_PLANET * 0.5, type: BODY_TYPES.PLANET, radius: 9,
            orbitRadii: [18, 30], id: 'edge_p3' },
          { x: 1200, y: 600, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 28], id: 'edge_a1' },
        ],
        shipStart: { x: 120, y: 120, vx: 0, vy: 0 },
      },

      // Region 1: Red star system — fire/heat theme
      {
        bodies: [
          { x: 0, y: 0, mass: MASS_STAR * 2, type: BODY_TYPES.STAR, radius: 40,
            orbitRadii: [80, 120, 170], id: 'star_red' },

          // Hot inner planets
          { x: 280, y: -80, mass: MASS_PLANET * 1.8, type: BODY_TYPES.PLANET, radius: 18,
            orbitRadii: [35, 60], id: 'red_planet_1' },
          { x: 310, y: -70, mass: MASS_MOON, type: BODY_TYPES.MOON, radius: 6,
            orbitRadii: [16, 26], id: 'red_moon_1a', orbitParentId: 'red_planet_1', orbitDist: 40, orbitAngle: 0.7 },
          { x: 260, y: -90, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_moon_1b', orbitParentId: 'red_planet_1', orbitDist: 58, orbitAngle: 3.8 },

          { x: -350, y: 200, mass: MASS_PLANET * 1.2, type: BODY_TYPES.PLANET, radius: 14,
            orbitRadii: [28, 48], id: 'red_planet_2' },
          { x: -330, y: 210, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'red_moon_2a', orbitParentId: 'red_planet_2', orbitDist: 32, orbitAngle: 1.5 },
          { x: -370, y: 190, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_moon_2b', orbitParentId: 'red_planet_2', orbitDist: 48, orbitAngle: 4.8 },

          // Distant cold body
          { x: 600, y: 400, mass: MASS_PLANET * 0.5, type: BODY_TYPES.PLANET, radius: 9,
            orbitRadii: [20, 35], id: 'red_planet_3' },
          { x: 620, y: 420, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'red_moon_3a', orbitParentId: 'red_planet_3', orbitDist: 24, orbitAngle: 2.3 },

          // Asteroids
          { x: -500, y: -400, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 6,
            orbitRadii: [14, 24], id: 'red_asteroid_1' },
          { x: -530, y: -380, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
            orbitRadii: [12, 20], id: 'red_asteroid_2' },

          // Ruins
          { x: 400, y: -500, mass: MASS_RUIN, type: BODY_TYPES.RUIN, radius: 10,
            orbitRadii: [22, 38, 56], id: 'red_ruin_1' },
          { x: 420, y: -490, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_moon_ruin1', orbitParentId: 'red_ruin_1', orbitDist: 28, orbitAngle: 1.0 },

          { x: -700, y: -100, mass: MASS_RUIN * 0.8, type: BODY_TYPES.RUIN, radius: 9,
            orbitRadii: [20, 34, 50], id: 'red_ruin_2' },
          { x: -670, y: -80, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_moon_ruin2', orbitParentId: 'red_ruin_2', orbitDist: 22, orbitAngle: 3.0 },

          // More planets
          { x: -200, y: -600, mass: MASS_PLANET, type: BODY_TYPES.PLANET, radius: 12,
            orbitRadii: [26, 44], id: 'red_planet_4' },
          { x: -180, y: -610, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'red_moon_4a', orbitParentId: 'red_planet_4', orbitDist: 28, orbitAngle: 0.6 },

          { x: 700, y: -300, mass: MASS_PLANET * 0.7, type: BODY_TYPES.PLANET, radius: 10,
            orbitRadii: [22, 38], id: 'red_planet_5' },
          { x: 720, y: -290, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_moon_5a', orbitParentId: 'red_planet_5', orbitDist: 22, orbitAngle: 4.0 },

          // Star Gate (arrival destination from region 0)
          { x: 200, y: 200, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_GATE, radius: 0,
            orbitRadii: [25], id: 'gate_arrive_1' },

          // Star Trail (warp launch point back to region 0)
          { x: 1200, y: -300, mass: MASS_STAR_GATE, type: BODY_TYPES.STAR_TRAIL, radius: 15,
            orbitRadii: [30], id: 'trail_2', targetRegion: 0, gateId: 'gate_back' },

          // === Space Station ===
          { x: 350, y: 250, mass: 80, type: BODY_TYPES.SPACE_STATION, radius: 14,
            orbitRadii: [22, 40], id: 'red_station_1' },

          // === Additional planets (3 more) ===
          { x: -800, y: 500, mass: MASS_PLANET * 0.9, type: BODY_TYPES.PLANET, radius: 13,
            orbitRadii: [26, 44], id: 'red_planet_6' },
          { x: -780, y: 510, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'red_moon_6a', orbitParentId: 'red_planet_6', orbitDist: 30, orbitAngle: 1.3 },

          { x: 900, y: 600, mass: MASS_PLANET * 1.1, type: BODY_TYPES.PLANET, radius: 15,
            orbitRadii: [30, 50], id: 'red_planet_7' },
          { x: 920, y: 590, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'red_moon_7a', orbitParentId: 'red_planet_7', orbitDist: 34, orbitAngle: 2.8 },
          { x: 880, y: 620, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_moon_7b', orbitParentId: 'red_planet_7', orbitDist: 52, orbitAngle: 5.1 },

          { x: -1000, y: -400, mass: MASS_PLANET * 0.6, type: BODY_TYPES.PLANET, radius: 10,
            orbitRadii: [22, 36], id: 'red_planet_8' },
          { x: -980, y: -410, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_moon_8a', orbitParentId: 'red_planet_8', orbitDist: 24, orbitAngle: 3.5 },

          // === Inner asteroid ring at ~300 from star ===
          { x: 300, y: 0, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
            orbitRadii: [12, 20], id: 'red_ibelt_1', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: 0 },
          { x: 212, y: 212, mass: MASS_MOON * 0.3, type: BODY_TYPES.ASTEROID, radius: 5,
            orbitRadii: [12, 20], id: 'red_ibelt_2', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 0.25 },
          { x: 0, y: 300, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
            orbitRadii: [12, 20], id: 'red_ibelt_3', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 0.5 },
          { x: -212, y: 212, mass: MASS_MOON * 0.3, type: BODY_TYPES.ASTEROID, radius: 5,
            orbitRadii: [12, 20], id: 'red_ibelt_4', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 0.75 },
          { x: -300, y: 0, mass: MASS_MOON * 0.4, type: BODY_TYPES.ASTEROID, radius: 5,
            orbitRadii: [12, 20], id: 'red_ibelt_5', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI },
          { x: -212, y: -212, mass: MASS_MOON * 0.3, type: BODY_TYPES.ASTEROID, radius: 5,
            orbitRadii: [12, 20], id: 'red_ibelt_6', orbitParentId: 'star_red', orbitDist: 300, orbitAngle: Math.PI * 1.25 },

          // === Star satellites — 不同高度 ===
          { x: 400, y: 0, mass: MASS_MOON * 0.7, type: BODY_TYPES.MOON, radius: 6,
            orbitRadii: [14, 24], id: 'red_moon_s1', orbitParentId: 'star_red', orbitDist: 420, orbitAngle: 0 },
          { x: 283, y: 283, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [12, 22], id: 'red_moon_s2', orbitParentId: 'star_red', orbitDist: 360, orbitAngle: Math.PI * 0.25 },
          { x: 0, y: 400, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [12, 22], id: 'red_moon_s3', orbitParentId: 'star_red', orbitDist: 480, orbitAngle: Math.PI * 0.5 },
          { x: -283, y: 283, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [12, 20], id: 'red_moon_s4', orbitParentId: 'star_red', orbitDist: 340, orbitAngle: Math.PI * 0.75 },
          { x: -400, y: 0, mass: MASS_MOON * 0.7, type: BODY_TYPES.MOON, radius: 6,
            orbitRadii: [14, 24], id: 'red_moon_s5', orbitParentId: 'star_red', orbitDist: 500, orbitAngle: Math.PI },
          { x: -283, y: -283, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [12, 20], id: 'red_moon_s6', orbitParentId: 'star_red', orbitDist: 380, orbitAngle: Math.PI * 1.25 },
          { x: 0, y: -400, mass: MASS_MOON * 0.6, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [12, 22], id: 'red_moon_s7', orbitParentId: 'star_red', orbitDist: 450, orbitAngle: Math.PI * 1.5 },
          { x: 283, y: -283, mass: MASS_MOON * 0.5, type: BODY_TYPES.MOON, radius: 5,
            orbitRadii: [12, 20], id: 'red_moon_s8', orbitParentId: 'star_red', orbitDist: 330, orbitAngle: Math.PI * 1.75 },

          // === Outer asteroid belt — ring at ~650 ===
          { x: 650, y: 0, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 26], id: 'red_abelt_1', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: 0 },
          { x: 460, y: 460, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 24], id: 'red_abelt_2', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 0.25 },
          { x: 0, y: 650, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
            orbitRadii: [14, 22], id: 'red_abelt_3', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 0.5 },
          { x: -460, y: 460, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 26], id: 'red_abelt_4', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 0.75 },
          { x: -650, y: 0, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 26], id: 'red_abelt_5', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI },
          { x: -460, y: -460, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
            orbitRadii: [14, 22], id: 'red_abelt_6', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 1.25 },
          { x: 0, y: -650, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
            orbitRadii: [14, 22], id: 'red_abelt_7', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 1.5 },
          { x: 460, y: -460, mass: MASS_MOON * 0.6, type: BODY_TYPES.ASTEROID, radius: 7,
            orbitRadii: [16, 26], id: 'red_abelt_8', orbitParentId: 'star_red', orbitDist: 650, orbitAngle: Math.PI * 1.75 },

          // === Meteors (受引力影响的陨石 — 小质量，快轨道) ===
          { x: 250, y: 350, mass: MASS_METEOR, type: BODY_TYPES.METEOR, radius: 3,
            orbitRadii: [8, 14], id: 'red_meteor_1' },
          { x: -400, y: 350, mass: MASS_METEOR * 0.8, type: BODY_TYPES.METEOR, radius: 2,
            orbitRadii: [7, 12], id: 'red_meteor_2' },
          { x: 500, y: -200, mass: MASS_METEOR, type: BODY_TYPES.METEOR, radius: 3,
            orbitRadii: [8, 14], id: 'red_meteor_3' },
          { x: -250, y: -350, mass: MASS_METEOR * 0.7, type: BODY_TYPES.METEOR, radius: 2,
            orbitRadii: [6, 10], id: 'red_meteor_4' },
          { x: 650, y: -500, mass: MASS_METEOR, type: BODY_TYPES.METEOR, radius: 3,
            orbitRadii: [8, 14], id: 'red_meteor_5' },
          { x: -700, y: 400, mass: MASS_METEOR * 0.6, type: BODY_TYPES.METEOR, radius: 2,
            orbitRadii: [6, 10], id: 'red_meteor_6' },

          // === 边缘星球 ===
          { x: 1200, y: 900, mass: MASS_PLANET * 0.8, type: BODY_TYPES.PLANET, radius: 12,
            orbitRadii: [24, 40], id: 'red_edge_p1' },
          { x: 1230, y: 920, mass: MASS_MOON * 0.4, type: BODY_TYPES.MOON, radius: 4,
            orbitRadii: [12, 20], id: 'red_edge_m1', orbitParentId: 'red_edge_p1', orbitDist: 28, orbitAngle: 2.0 },
          { x: -1100, y: -900, mass: MASS_PLANET * 0.6, type: BODY_TYPES.PLANET, radius: 10,
            orbitRadii: [20, 34], id: 'red_edge_p2' },
          { x: -1080, y: -880, mass: MASS_MOON * 0.3, type: BODY_TYPES.MOON, radius: 3,
            orbitRadii: [10, 16], id: 'red_edge_m2', orbitParentId: 'red_edge_p2', orbitDist: 22, orbitAngle: 4.0 },
          { x: 900, y: -1100, mass: MASS_PLANET * 0.5, type: BODY_TYPES.PLANET, radius: 9,
            orbitRadii: [18, 30], id: 'red_edge_p3' },
          { x: -1200, y: 700, mass: MASS_MOON * 0.5, type: BODY_TYPES.ASTEROID, radius: 6,
            orbitRadii: [14, 22], id: 'red_edge_a1' },
        ],
        shipStart: { x: 150, y: 150, vx: 0, vy: 0 },
        bgTint: 0x1a0505, // Red tint for this region
      },
    ];

    const region = regions[regionIndex] || regions[0];
    this.physics_engine.init(region.bodies, region.shipStart);
    GameState.setRegion(regionIndex);
    GameState.totalRuins = region.bodies.filter(b => b.type === BODY_TYPES.RUIN).length;
    this._currentBgTint = region.bgTint || 0x0a0e1a;
  }

  update(time, delta) {
    // 空间站菜单需要在暂停时也能响应 ESC
    this.spaceStationSystem.update();

    if (GameState.isPaused) return;

    const dt = delta / 1000;

    // Warp/arrival 时跳过物理（避免引力干扰到达动画）
    if (!this._warping && !this._arriving) {
      this.physics_engine.update(dt);
    }

    this.contourRenderer.update(time);
    this.orbitalSwitch.update(time, dt);
    this.anomalySignal.update(time);
    this.probeSystem.update(dt, time);
    this.ruinSystem.update(dt, time);

    // === 新系统 update ===
    this.tabHintSystem.update(dt);
    this.signalSourceSystem.update(dt, time);
    this.wormholeSystem.update(dt, time);

    // 卸货动画
    this._updateDelivery(dt);

    // Warp animation (frame-by-frame)
    this._updateWarpAnimation(dt);
    this._updateArrivalAnimation(dt);

    // Particles
    this.particleFX.update(dt);
    if (this._warping) {
      // warp trail handled inside _updateWarpAnimation
    } else if (this.physics_engine.getShipSpeed() > 20) {
      this.particleFX.emitEngineTrail(1);
    }

    // Direction arrows (TAB held + E held)
    this.directionArrows.update(dt);
    this.starMap.update();

    // Star gate/trail prompt — show immediately when orbiting (even during insertion)
    const ship = this.physics_engine.ship;
    if (ship.orbiting >= 0) {
      const body = this.physics_engine.bodies[ship.orbiting];
      if (body && body.type === BODY_TYPES.STAR_TRAIL) {
        const pulse = 0.5 + Math.sin(time * 0.002) * 0.3;
        this._gatePromptText.setText('{ SPACE 离开  |  F 跳跃 }');
        this._gatePromptText.setAlpha(pulse);
      } else if (body && body.type === BODY_TYPES.STAR_GATE) {
        const pulse = 0.5 + Math.sin(time * 0.002) * 0.3;
        this._gatePromptText.setText('{ SPACE 离开 }');
        this._gatePromptText.setAlpha(pulse);
      } else {
        this._gatePromptText.setAlpha(0);
      }
    } else {
      this._gatePromptText.setAlpha(0);
    }

    // Anomaly pulse sound (throttled)
    const strength = this.anomalySignal.getStrength();
    if (strength > 0.1) {
      if (!this._lastAnomalySound || time - this._lastAnomalySound > 2000 / (1 + strength * 3)) {
        AudioManager.play('anomaly_pulse');
        this._lastAnomalySound = time;
      }
    }

    // Ruin scan sound (throttled)
    if (this.ruinSystem.isScanning && (!this._lastScanSound || time - this._lastScanSound > 1500)) {
      AudioManager.play('ruin_scan');
      this._lastScanSound = time;
    }

    // Camera
    this._updateCamera();

    // HUD
    this.hudText.setText(this.orbitalSwitch.getStatusText());
    const scanned = this.ruinSystem.getScannedCount();
    const total = this.ruinSystem.getTotalCount();
    const credits = GameState.credits || 0;
    let hudExtra = `遗迹: ${scanned}/${total}  金币: ${credits}`;

    // 急停冷却显示
    const emergRatio = this.orbitalSwitch.getEmergStopCooldownRatio();
    if (emergRatio >= 0) {
      if (emergRatio === 0) {
        hudExtra += '  急停[Ctrl]: 就绪';
      } else {
        const sec = Math.ceil(emergRatio * 10);
        hudExtra += `  急停[Ctrl]: ${sec}s`;
      }
    }
    this.ruinCounter.setText(hudExtra);

    // === HUD: 改装件状态 ===
    const equipped = GameState.equippedRetrofit;
    if (equipped) {
      const names = { probe: '探针', wormhole: '探索器', cargo: '货船' };
      this._retrofitHudText.setText(`改装: ${names[equipped] || equipped}`);
      this._retrofitHudText.setAlpha(1);
    } else {
      this._retrofitHudText.setAlpha(0);
    }

    // === HUD: 订单信息 ===
    const activeOrder = GameState.activeOrder;
    if (activeOrder && equipped === 'cargo') {
      const elapsed = Math.round((Date.now() - activeOrder.startTime) / 1000);
      this._orderHudText.setText(`订单: ${activeOrder.targetName} | ${activeOrder.cargoSizeName} | ${elapsed}s`);
      this._orderHudText.setAlpha(1);
    } else if (equipped === 'wormhole') {
      const countdown = Math.ceil(this.wormholeSystem.getRefreshCountdown());
      this._orderHudText.setText(`虫洞 刷新 ${countdown}s | E指引 | F进入`);
      this._orderHudText.setAlpha(1);
    } else {
      this._orderHudText.setAlpha(0);
    }
  }

  /**
   * 卸货动画 — 4阶段:
   *   appear: 货物出现在飞船上(1s)
   *   fly:    货物缓慢飞向星球中心
   *   land:   货物到达星球中心停稳(1s)
   *   done:   订单完成通知(3s淡去)
   */
  _updateDelivery(dt) {
    const ds = this._deliveryState;
    if (!ds || ds.phase === 'clear') return;

    const body = this.physics_engine.bodies[ds.bodyIdx];
    if (!body) { this._deliveryState = null; this._cargoGfx.clear(); return; }
    const ship = this.physics_engine.ship;

    // —— 等待入轨稳定 ——
    if (ds.waitingForOrbit) {
      if (ship.inserting || ship.orbiting < 0) return;
      ds.waitingForOrbit = false;
      ds.phase = 'appear';
      ds.phaseTime = 0;
    }

    ds.phaseTime += dt;

    // 阶段转换
    if (ds.phase === 'appear' && ds.phaseTime >= 1.0) {
      ds.phase = 'fly';
      ds.phaseTime = 0;
      ds.flyStartX = ds.cargoX;
      ds.flyStartY = ds.cargoY;
    }
    if (ds.phase === 'fly') {
      const t = Math.min(ds.phaseTime / ds.duration, 1.0);
      if (t >= 1.0) {
        ds.phase = 'land';
        ds.phaseTime = 0;
      }
    }
    if (ds.phase === 'land' && ds.phaseTime >= 1.0) {
      ds.phase = 'done';
      ds.phaseTime = 0;
      const result = this.cargoOrderSystem.checkDelivery(GameState.currentRegion, body.id);
      this._showNotification(`订单完成！+${result ? result.reward : 0}金币`, 3.0);
    }
    if (ds.phase === 'done' && ds.phaseTime >= 3.5) {
      this._cargoGfx.clear();
      this._deliveryState = null;
      return;
    }

    // —— 更新货物世界坐标 ——
    if (ds.phase === 'appear') {
      // 跟随飞船
      ds.cargoX = ship.x;
      ds.cargoY = ship.y;
    } else if (ds.phase === 'fly') {
      const t = Math.min(ds.phaseTime / ds.duration, 1.0);
      const ease = 1 - Math.pow(1 - t, 3);
      ds.cargoX = ds.flyStartX + (body.x - ds.flyStartX) * ease;
      ds.cargoY = ds.flyStartY + (body.y - ds.flyStartY) * ease;
    } else {
      ds.cargoX = body.x;
      ds.cargoY = body.y;
    }

    // —— 绘制货物方块 ——
    const cam = this.cameras.main;
    const cx = (ds.cargoX - ship.x) / cam.zoom + cam.width / 2;
    const cy = (ds.cargoY - ship.y) / cam.zoom + cam.height / 2;

    this._cargoGfx.clear();

    // 货物主体
    const pulse = 1 + Math.sin(ds.phaseTime * 12) * 0.15;
    const s = 7 * pulse;
    this._cargoGfx.fillStyle(0xcc8844, 1);
    this._cargoGfx.fillRect(cx - s, cy - s, s * 2, s * 2);
    this._cargoGfx.lineStyle(1.5, 0xffcc33, 0.9);
    this._cargoGfx.strokeRect(cx - s, cy - s, s * 2, s * 2);

    // 飞行中拖尾
    if (ds.phase === 'fly') {
      this._cargoGfx.fillStyle(0xffcc33, 0.2);
      this._cargoGfx.fillRect(cx - 4, cy - 4, 8, 8);
    }

    // 到达后闪烁
    if (ds.phase === 'land' || ds.phase === 'done') {
      const blink = 0.5 + Math.sin(ds.phaseTime * 6) * 0.4;
      this._cargoGfx.fillStyle(0x00ffaa, blink * 0.4);
      this._cargoGfx.fillCircle(cx, cy, s + 6);
    }
  }

  _updateCamera() {
    if (this._cameraFrozen) return;
    const ship = this.physics_engine.ship;
    if (!ship) return;
    const cam = this.cameras.main;
    const W = WORLD_SIZE;

    // Target camera position (centered on ship)
    let tx = ship.x - cam.width / (2 * cam.zoom);
    let ty = ship.y - cam.height / (2 * cam.zoom);

    // Use wrapped delta for smooth lerp across world boundaries
    const dx = ((tx - cam.scrollX + W / 2) % W + W) % W - W / 2;
    const dy = ((ty - cam.scrollY + W / 2) % W + W) % W - W / 2;

    cam.scrollX += dx * 0.08;
    cam.scrollY += dy * 0.08;
  }

  _showNotification(text, durationSec = 2, y, fontSize) {
    if (y !== undefined) this.notificationText.setY(y);
    else this.notificationText.setY(65);
    if (fontSize !== undefined) this.notificationText.setFontSize(fontSize);
    else this.notificationText.setFontSize('16px');
    this.notificationText.setText(text);
    this.notificationText.setAlpha(1);
    this.tweens.add({
      targets: this.notificationText,
      alpha: 0,
      duration: durationSec * 1000,
      ease: 'Power2',
    });
  }

  /**
   * AI女电子音语音播报（Web Speech API）
   */
  _speakAI(text) {
    if (!window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 0.9;     // 语速适中
      utter.pitch = 1.6;    // 高音调 → 女声电子感
      utter.volume = 0.9;
      // 优先选择中文女声
      const voices = window.speechSynthesis.getVoices();
      const zhFemale = voices.find(v =>
        v.lang.startsWith('zh') && /female|xiaoxiao|yaoyao|huihui/i.test(v.name)
      );
      const zhVoice = zhFemale || voices.find(v => v.lang.startsWith('zh'));
      if (zhVoice) utter.voice = zhVoice;
      window.speechSynthesis.speak(utter);
    } catch (e) {
      // 语音合成不可用时静默失败
    }
  }

  _startWarpAnimation(targetRegion) {
    if (this._warping) return;
    this._warping = true;
    this._warpTarget = targetRegion;
    this._warpElapsed = 0;
    this._warpDuration = 2.0;
    this._cameraFrozen = true;

    const ship = this.physics_engine.ship;
    ship.orbiting = -1;
    ship.inserting = false;
    ship.vx = 0;
    ship.vy = -30;

    this._showNotification('正在跳跃...');
  }

  _updateWarpAnimation(dt) {
    if (!this._warping) return;

    this._warpElapsed += dt;
    const progress = Math.min(this._warpElapsed / this._warpDuration, 1.0);
    const ship = this.physics_engine.ship;

    if (progress < 0.6) {
      // Phase 1: Slow acceleration, vy from -30 to -230 (quadratic ease-in)
      const t = progress / 0.6;
      ship.vy = -30 + (-200) * (t * t);
      this.particleFX.emitWarpTrail(1);
    } else if (progress < 0.85) {
      // Phase 2: Fast acceleration, vy from -230 to -730, emit warp particles
      const t = (progress - 0.6) / 0.25;
      ship.vy = -230 + (-500) * (t * t);
      this.particleFX.emitWarpTrail(4);
    } else {
      // Phase 3: Flash out, vy to -2000+, heavy particle burst
      const t = (progress - 0.85) / 0.15;
      ship.vy = -730 + (-1270) * t;
      this.particleFX.emitWarpTrail(8);
    }

    ship.vx = 0;

    // 手动更新位置（物理引擎在跃迁期间被跳过）
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    if (progress >= 1.0) {
      this._loadRegion(this._warpTarget);

      // Recreate systems (except OrbitalSwitch)
      this.contourRenderer = new ContourRenderer(this, this.physics_engine);
      this.anomalySignal = new AnomalySignal(this, this.physics_engine);
      this.probeSystem = new ProbeSystem(this, this.physics_engine);
      this.ruinSystem = new RuinSystem(this, this.physics_engine, this.anomalySignal);

      // 重新创建新系统
      this.signalSourceSystem = new SignalSourceSystem(this, this.physics_engine);
      this.wormholeSystem = new WormholeSystem(this, this.physics_engine);

      // 重新连接信号源系统
      this.orbitalSwitch._signalSourceSystem = this.signalSourceSystem;
      this.probeSystem.setSignalSourceSystem(this.signalSourceSystem);
      this.directionArrows.setSignalSourceSystem(this.signalSourceSystem);
      this.directionArrows.setWormholeSystem(this.wormholeSystem);

      // 跳转后主动初始化信号源（region:changed 在 _loadRegion 中已触发，此时系统还未创建）
      if (GameState.equippedRetrofit === 'probe') {
        this.signalSourceSystem._initSources();
      }
      this.directionArrows.setSignalSourceSystem(this.signalSourceSystem);
      this.directionArrows.setWormholeSystem(this.wormholeSystem);

      this.orbitalSwitch.physics = this.physics_engine;
      this.orbitalSwitch.selectedIndex = 0;
      this.orbitalSwitch._spaceWasDown = true;

      this.cameras.main.setBackgroundColor(this._currentBgTint);

      // 找到星门索引（存索引不存对象引用，避免旧引用失效）
      let gateIdx = -1;
      for (let idx = 0; idx < this.physics_engine.bodies.length; idx++) {
        if (this.physics_engine.bodies[idx].type === BODY_TYPES.STAR_GATE) {
          gateIdx = idx;
          break;
        }
      }

      const ship = this.physics_engine.ship;
      if (gateIdx >= 0) {
        const gate = this.physics_engine.bodies[gateIdx];
        // 飞船出现在星门上方，朝星门飞去
        ship.x = gate.x;
        ship.y = gate.y - 250;
        ship.vx = 0;
        ship.vy = 0;
        ship.orbiting = -1;
        ship.inserting = false;

        // 启动到达动画（镜头固定在星门）
        this._arriving = true;
        this._arrivalGateIndex = gateIdx;
        this._arrivalElapsed = 0;
        this._cameraFrozen = true;

        // 镜头先对准星门
        this.cameras.main.scrollX = gate.x - this.cameras.main.width / 2;
        this.cameras.main.scrollY = gate.y - this.cameras.main.height / 2;
      } else {
        // 没找到星门，直接解锁
        this.cameras.main.scrollX = ship.x - this.cameras.main.width / 2;
        this.cameras.main.scrollY = ship.y - this.cameras.main.height / 2;
        this._cameraFrozen = false;
      }

      this._showNotification('到达新星域！');

      // Reset warp state
      this._warping = false;
      this._warpElapsed = 0;
      this._warpTarget = null;
    }
  }

  /**
   * 到达动画：镜头固定在星门，飞船从上方飞向星门，入轨后镜头回飞船
   */
  _updateArrivalAnimation(dt) {
    if (!this._arriving) return;

    const ship = this.physics_engine.ship;
    const gateIdx = this._arrivalGateIndex;

    // 安全超时 6 秒
    this._arrivalElapsed = (this._arrivalElapsed || 0) + dt;

    // 用索引取当前 gate 对象（永远是最新引用）
    const gate = (gateIdx >= 0 && gateIdx < this.physics_engine.bodies.length)
      ? this.physics_engine.bodies[gateIdx] : null;

    if (!gate || this._arrivalElapsed > 6) {
      // 强制完成
      if (gate && gateIdx >= 0) {
        ship.x = gate.x;
        ship.y = gate.y;
        this.physics_engine.startOrbit(gateIdx);
        GameState.setOrbitingBody(gateIdx);
        EventBus.emit('gate:entered');
      }
      this._arriving = false;
      this._cameraFrozen = false;
      this._arrivalGateIndex = -1;
      return;
    }

    // 飞船朝星门移动（减速靠近）
    const dx = gate.x - ship.x;
    const dy = gate.y - ship.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 8) {
      // 到达！入轨星门
      ship.x = gate.x;
      ship.y = gate.y;
      this.physics_engine.startOrbit(gateIdx);
      GameState.setOrbitingBody(gateIdx);
      EventBus.emit('gate:entered');

      this._arriving = false;
      this._cameraFrozen = false; // 镜头回飞船
      this._arrivalGateIndex = -1;

      this.particleFX.emitOrbitBurst(ship.x, ship.y);
      return;
    }

    // 减速运动：越近越慢
    const speed = Math.min(dist * 2.0, 200);
    const nx = dx / dist;
    const ny = dy / dist;
    ship.vx = nx * speed;
    ship.vy = ny * speed;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // 尾迹粒子
    if (dist > 40) this.particleFX.emitWarpTrail(1);

    // 镜头：固定在星门位置，但跟随飞船微微偏移
    const cam = this.cameras.main;
    const targetCamX = (ship.x + gate.x) / 2 - cam.width / 2;
    const targetCamY = (ship.y + gate.y) / 2 - cam.height / 2;
    cam.scrollX += (targetCamX - cam.scrollX) * 0.06;
    cam.scrollY += (targetCamY - cam.scrollY) * 0.06;
  }

  /**
   * 极缓太空环境音：极低频暖垫 + 极慢呼吸
   */
  _createAmbient(ctx) {
    const master = ctx.createGain();
    const masterFilter = ctx.createBiquadFilter();
    master.gain.setValueAtTime(0.04, ctx.currentTime);
    masterFilter.type = 'lowpass';
    masterFilter.frequency.setValueAtTime(200, ctx.currentTime);
    master.connect(masterFilter);
    masterFilter.connect(ctx.destination);
    this._ambientMaster = master;
    AudioManager.setSceneAmbientMaster(master);

    // 暖垫和弦：D2(73.4) + A2(110) + F3(174.6)，极轻柔
    const padHz = [73.4, 110, 174.6];
    padHz.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, ctx.currentTime);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(120 + i * 30, ctx.currentTime);
      g.gain.setValueAtTime(0.015, ctx.currentTime);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start();

      // 极慢 LFO 呼吸
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.005 + i * 0.001, ctx.currentTime);
      lfoG.gain.setValueAtTime(0.008, ctx.currentTime);
      lfo.connect(lfoG);
      lfoG.connect(g.gain);
      lfo.start();
    });
  }

  shutdown() {
    if (this._unsubOrbitStart) this._unsubOrbitStart();
    if (this._unsubLaunched) this._unsubLaunched();
    if (this._unsubOrbitSwitch) this._unsubOrbitSwitch();
    if (this._unsubRuinScanned) this._unsubRuinScanned();
    if (this._unsubProbe) this._unsubProbe();
    if (this._unsubWormholeEnter) this._unsubWormholeEnter();
    if (this._unsubWormholeExit) this._unsubWormholeExit();
    if (this._unsubWormholeEdgeHit) this._unsubWormholeEdgeHit();
    if (this._unsubSignalDetect) this._unsubSignalDetect();
    if (this._unsubSignalComplete) this._unsubSignalComplete();
    if (this._unsubWormholeDetect) this._unsubWormholeDetect();
    if (this._unsubCargoAccept) this._unsubCargoAccept();
    if (this._unsubCargoDeliver) this._unsubCargoDeliver();
    if (this._unsubRetrofitBuy) this._unsubRetrofitBuy();
    if (this._unsubTreasureCollect) this._unsubTreasureCollect();
    if (this._unsubOrbitForDelivery) this._unsubOrbitForDelivery();
    if (this._twinkleTimer) clearTimeout(this._twinkleTimer);
    if (this._ambientMaster) {
      try {
        this._ambientMaster.gain.exponentialRampToValueAtTime(0.001, AudioManager.context.currentTime + 1);
      } catch (e) {}
    }
  }
}
