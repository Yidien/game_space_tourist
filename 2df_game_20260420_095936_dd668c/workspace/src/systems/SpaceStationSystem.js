import Phaser from 'phaser';
import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import { BODY_TYPES, RETROFIT_COST } from '../core/Constants.js';
import AudioManager from '../audio/AudioManager.js';

/**
 * SpaceStationSystem — 空间站停靠、两级菜单
 * 一级菜单：改装 / 接受订单 / 升级
 * 二级菜单：对应子菜单
 * ESC 返回上级，一级 ESC 离开空间站
 */
export default class SpaceStationSystem {
  constructor(scene, physics, retrofitSystem, cargoOrderSystem) {
    this.scene = scene;
    this.physics = physics;
    this._retrofitSystem = retrofitSystem;
    this._cargoOrderSystem = cargoOrderSystem;

    this._menuVisible = false;
    this._selectedIdx = 0;
    this._menuOptions = [];
    this._container = null;
    this._menuTexts = [];
    this._infoText = null;
    this._titleText = null;
    this._hintText = null;
    this._stationName = '';

    // 两级菜单状态
    this._menuLevel = 0;
    this._menuStack = [];
    this._escWasDown = false;

    this._buildMenuUI();
    this._setupInput();
  }

  _buildMenuUI() {
    const cam = this.scene.cameras.main;
    const cw = cam.width;
    const ch = cam.height;

    // 背景遮罩
    this._overlay = this.scene.add.graphics();
    this._overlay.fillStyle(0x000000, 0.6);
    this._overlay.fillRect(0, 0, cw, ch);
    this._overlay.setScrollFactor(0).setDepth(300).setVisible(false);

    // 面板背景
    const panelW = 450, panelH = 440;
    const px = (cw - panelW) / 2, py = (ch - panelH) / 2;
    this._panel = this.scene.add.graphics();
    this._panel.fillStyle(0x0a1020, 0.95);
    this._panel.fillRoundedRect(px, py, panelW, panelH, 8);
    this._panel.lineStyle(1, 0x00ccaa, 0.6);
    this._panel.strokeRoundedRect(px, py, panelW, panelH, 8);
    this._panel.setScrollFactor(0).setDepth(301).setVisible(false);

    // 标题
    this._titleText = this.scene.add.text(cw / 2, py + 20, '', {
      fontFamily: 'monospace', fontSize: '18px', color: '#00ccaa', align: 'center',
    }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(302).setVisible(false);

    // 金币信息
    this._infoText = this.scene.add.text(cw / 2, py + 48, '', {
      fontFamily: 'monospace', fontSize: '14px', color: '#ffcc33', align: 'center',
    }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(302).setVisible(false);

    // 菜单选项（最多 6 个）— 居中偏左
    const startY = py + 80;
    for (let i = 0; i < 6; i++) {
      const t = this.scene.add.text(px + 50, startY + i * 32, '', {
        fontFamily: 'monospace', fontSize: '15px', color: '#cccccc',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(302).setVisible(false);
      this._menuTexts.push(t);
    }

    // 底部提示（两行：选项说明 + 操作提示）— 上移一些
    this._hintText = this.scene.add.text(px + 20, py + panelH - 70, '', {
      fontFamily: 'monospace', fontSize: '13px', color: '#aaaaaa',
      wordWrap: { width: panelW - 40 },
      lineSpacing: 4,
    }).setOrigin(0, 0).setScrollFactor(0).setDepth(302).setVisible(false);

    this._opHintText = this.scene.add.text(px + 20, py + panelH - 30, '', {
      fontFamily: 'monospace', fontSize: '12px', color: '#777777',
    }).setOrigin(0, 0).setScrollFactor(0).setDepth(302).setVisible(false);
  }

  _setupInput() {
    this.scene.input.keyboard.on('keydown-UP', () => {
      if (!this._menuVisible) return;
      this._selectedIdx = Math.max(0, this._selectedIdx - 1);
      try { this._refreshMenu(); } catch (e) {}
    });
    this.scene.input.keyboard.on('keydown-DOWN', () => {
      if (!this._menuVisible) return;
      this._selectedIdx = Math.min(this._menuOptions.length - 1, this._selectedIdx + 1);
      try { this._refreshMenu(); } catch (e) {}
    });
    this.scene.input.keyboard.on('keydown-ENTER', () => {
      if (!this._menuVisible) return;
      try {
        this._executeOption();
      } catch (e) {
        // 操作失败兜底：强制回到主菜单
        this._menuLevel = 0;
        this._menuStack = [];
        this._selectedIdx = 0;
        try { this._buildMainMenu(); this._refreshMenu(); } catch (e2) {}
      }
    });
    // ESC 由 GameScene 通过 Phaser 事件统一监听，调用 handleEsc()
  }

  /**
   * ESC 键处理 — 由 GameScene 的 Phaser 键盘事件调用
   */
  handleEsc() {
    if (!this._menuVisible) return;

    if (this._menuLevel > 0) {
      // 子菜单：返回上级（防护：重建失败时强制回到主菜单）
      this._menuLevel = 0;
      this._selectedIdx = 0;
      this._menuStack = [];
      try {
        this._buildOptions();
        this._refreshMenu();
      } catch (e) {
        // 重建失败兜底：清空选项，强制回到主菜单
        this._menuLevel = 0;
        this._menuOptions = [];
        this._buildMainMenu();
        this._refreshMenu();
      }
    } else {
      // 主菜单：退出空间站
      this._exitStation();
    }
  }

  /**
   * 每帧安全检查 — 菜单关闭后确保游戏恢复运行
   */
  update() {
    if (!this._menuVisible && GameState.isPaused) {
      this._forceRelease();
    }
  }

  /**
   * 强制释放飞船并恢复游戏（无任何依赖）
   */
  _forceRelease() {
    GameState.isPaused = false;
    const ship = this.physics ? this.physics.ship : null;
    if (ship) {
      ship.orbiting = -1;
      ship.inserting = false;
      ship.vx = 0;
      ship.vy = 50;
    }
  }

  /**
   * 安全退出空间站
   */
  _exitStation() {
    this._menuVisible = false;
    this._showUI(false);
    this._forceRelease();
    try { EventBus.emit('ship:launched'); } catch (e) {}
    try { EventBus.emit('station:closed'); } catch (e) {}
    // 离开空间站时根据改装件给出操作提示
    try {
      const equipped = GameState.equippedRetrofit;
      if (equipped === 'cargo' && GameState.activeOrder) {
        this.scene._showNotification('TAB 导航目的星球', 10, 220, '22px');
      } else if (equipped === 'probe' || equipped === 'wormhole') {
        this.scene._showNotification('E 释放探测器', 10, 220, '22px');
      }
    } catch (e) {}
  }

  /**
   * 当飞船入轨空间站时调用
   */
  openMenu(stationBody) {
    this._menuVisible = true;
    this._stationName = stationBody.id || '空间站';
    this._selectedIdx = 0;
    this._menuLevel = 0;
    this._menuStack = [];
    this._escWasDown = false; // 重置 ESC 边沿状态

    // 记录最后停靠的空间站
    GameState.lastDockedStation = {
      id: stationBody.id,
      x: stationBody.x,
      y: stationBody.y,
    };

    this._buildOptions();
    this._showUI(true);
    this._refreshMenu();
    GameState.setPaused(true);
    EventBus.emit('station:opened', stationBody);
  }

  closeMenu() {
    this._menuVisible = false;
    this._showUI(false);
    GameState.setPaused(false);
    // 恢复背景音量
    AudioManager.setAmbientVolume(0.04, 1.5);
    EventBus.emit('station:closed');
  }

  _leaveStation() {
    const ship = this.physics.ship;
    ship.orbiting = -1;
    ship.inserting = false;
    ship.vx = 0;
    ship.vy = 50;
    EventBus.emit('ship:launched');
  }

  /**
   * 进入子菜单
   */
  _enterSubMenu(level) {
    this._menuStack.push({ level: this._menuLevel, selectedIdx: this._selectedIdx });
    this._menuLevel = level;
    this._selectedIdx = 0;
    this._buildOptions();
    this._refreshMenu();
  }

  /**
   * 返回上级菜单
   */
  _goBack() {
    if (this._menuStack.length > 0) {
      const prev = this._menuStack.pop();
      this._menuLevel = prev.level;
      this._selectedIdx = prev.selectedIdx;
    } else {
      this._menuLevel = 0;
      this._selectedIdx = 0;
    }
    this._buildOptions();
    this._refreshMenu();
  }

  _buildOptions() {
    switch (this._menuLevel) {
      case 0:
        this._buildMainMenu();
        break;
      case 1:
        this._buildRetrofitMenu();
        break;
      case 2:
        this._buildOrderMenu();
        break;
      case 3:
        this._buildUpgradeMenu();
        break;
    }
  }

  /**
   * 一级菜单：改装 / 接受订单 / 升级
   */
  _buildMainMenu() {
    const hasCargo = GameState.equippedRetrofit === 'cargo';
    this._menuOptions = [
      {
        label: '① 改装',
        key: 'retrofit',
        desc: '调整飞船配置，安装专业设备',
        enabled: true,
      },
      {
        label: '② 接受订单',
        key: 'orders',
        desc: hasCargo ? '查看可用货运订单' : '需要装备货船改装件',
        enabled: hasCargo,
      },
      {
        label: '③ 升级',
        key: 'upgrades',
        desc: '提升飞船基础性能',
        enabled: true,
      },
    ];
  }

  /**
   * 改装子菜单
   */
  _buildRetrofitMenu() {
    if (!this._retrofitSystem) {
      this._menuOptions = [{ label: '改装系统未加载', key: 'none', desc: '', enabled: false }];
      return;
    }
    const options = this._retrofitSystem.getOptions();
    this._menuOptions = options.map(opt => {
      let status;
      if (opt.equipped) {
        status = '[已装备]';
      } else if (opt.unlocked) {
        status = '[已解锁]';
      } else {
        status = `[${RETROFIT_COST}金币]`;
      }
      return {
        label: `${opt.name} ${status}`,
        key: opt.id,
        desc: opt.description,
        enabled: true,
        unlocked: opt.unlocked,
        equipped: opt.equipped,
      };
    });
  }

  /**
   * 订单子菜单
   */
  _buildOrderMenu() {
    if (!this._cargoOrderSystem) {
      this._menuOptions = [{ label: '订单系统未加载', key: 'none', desc: '', enabled: false }];
      return;
    }

    const active = this._cargoOrderSystem.getActiveOrder();
    if (active) {
      // 已有激活订单
      const elapsed = Math.round((Date.now() - active.startTime) / 1000);
      this._menuOptions = [
        {
          label: `当前: ${active.targetName} | ${active.cargoSizeName}`,
          key: 'active_order',
          desc: `奖金${active.baseReward}金币 惩罚-${Math.round((1 - active.speedPenalty) * 100)}%`,
          enabled: false,
        },
        {
          label: '取消订单',
          key: 'cancel_order',
          desc: '放弃当前订单',
          enabled: true,
        },
      ];
    } else {
      // 刷新可用订单
      this._refreshCargoOrders();
      const orders = this._cargoOrderSystem.getAvailableOrders();
      if (orders.length === 0) {
        this._menuOptions = [{ label: '暂无可用订单', key: 'none', desc: '稍后再来', enabled: false }];
      } else {
        this._menuOptions = orders.map(order => ({
          label: `${order.targetName} ${order.cargoSizeName} ${order.baseReward}金`,
          key: `order_${order.id}`,
          desc: `${order.crossRegion ? '跨星域' : '本星域'} 惩罚-${Math.round((1 - order.speedPenalty) * 100)}%`,
          enabled: true,
          orderId: order.id,
        }));
      }
    }
  }

  /**
   * 刷新货物订单列表
   */
  _refreshCargoOrders() {
    // 收集所有区域的所有天体（带 region 标记）
    const allBodies = [];
    const regions = [
      this._getRegionBodies(0),
      this._getRegionBodies(1),
    ];
    for (let r = 0; r < regions.length; r++) {
      for (const body of regions[r]) {
        allBodies.push({ ...body, region: r });
      }
    }
    this._cargoOrderSystem.refreshOrders(allBodies, GameState.currentRegion);
  }

  /**
   * 获取指定区域的天体数据（静态定义，用于订单生成）
   */
  _getRegionBodies(regionIndex) {
    // 简化版本：返回各区域的主要天体
    if (regionIndex === 0) {
      return [
        { id: 'planet_1', name: '内侧行星', type: 'planet' },
        { id: 'planet_2', name: '大型行星', type: 'planet' },
        { id: 'planet_3', name: '远距行星', type: 'planet' },
        { id: 'ruin_1', name: '遗迹α', type: 'ruin' },
        { id: 'ruin_2', name: '遗迹β', type: 'ruin' },
        { id: 'ruin_3', name: '遗迹γ', type: 'ruin' },
      ];
    } else {
      return [
        { id: 'red_planet_1', name: '热行星', type: 'planet' },
        { id: 'red_planet_2', name: '中侧行星', type: 'planet' },
        { id: 'red_planet_3', name: '冷行星', type: 'planet' },
        { id: 'red_ruin_1', name: '红遗迹α', type: 'ruin' },
        { id: 'red_ruin_2', name: '红遗迹β', type: 'ruin' },
      ];
    }
  }

  /**
   * 升级子菜单（原有逻辑）
   */
  _buildUpgradeMenu() {
    const upg = GameState.upgrades;
    const max = GameState.getUpgradeMaxLevel.bind(GameState);

    this._menuOptions = [
      {
        label: `引擎升级 Lv${upg.engine}/${max('engine')}`,
        key: 'engine',
        desc: '提升飞船速度上限',
        cost: GameState.getUpgradeCost('engine'),
        enabled: true,
      },
      {
        label: `油箱升级 Lv${upg.fuel}/${max('fuel')}`,
        key: 'fuel',
        desc: '增加燃料容量',
        cost: GameState.getUpgradeCost('fuel'),
        enabled: true,
      },
      {
        label: `货仓升级 Lv${upg.cargo}/${max('cargo')}`,
        key: 'cargo',
        desc: '遗迹扫描奖励 ×1.5',
        cost: GameState.getUpgradeCost('cargo'),
        enabled: true,
      },
      {
        label: `急停能力 ${upg.emergStop >= 1 ? '✓已解锁' : '未解锁'}`,
        key: 'emergStop',
        desc: 'Ctrl瞬间减速，10s冷却',
        cost: upg.emergStop >= 1 ? 0 : GameState.getUpgradeCost('emergStop'),
        enabled: true,
      },
    ];
  }

  _refreshMenu() {
    if (!this._menuVisible) return;
    const credits = GameState.credits;

    // 标题根据菜单层级
    let title;
    switch (this._menuLevel) {
      case 0: title = `◆ ${this._stationName} ◆`; break;
      case 1: title = '◆ 飞船改装 ◆'; break;
      case 2: title = '◆ 货运订单 ◆'; break;
      case 3: title = '◆ 飞船升级 ◆'; break;
      default: title = `◆ ${this._stationName} ◆`;
    }

    this._titleText.setText(title);
    this._infoText.setText(`金币: ${credits}`);

    for (let i = 0; i < this._menuTexts.length; i++) {
      const t = this._menuTexts[i];
      if (i >= this._menuOptions.length) {
        t.setVisible(false);
        continue;
      }
      const opt = this._menuOptions[i];
      const selected = (i === this._selectedIdx);

      // 箭头固定宽度，文字左对齐
      const arrow = selected ? '▶' : ' ';
      let color;
      if (!opt.enabled) {
        color = '#666666';
      } else if (selected) {
        color = '#00ffcc';
      } else {
        color = '#cccccc';
      }

      if (this._menuLevel === 1) {
        if (opt.equipped) color = selected ? '#00ffcc' : '#00ffaa';
        else if (opt.unlocked) color = selected ? '#00ffcc' : '#cccccc';
        else color = selected ? '#00ffcc' : '#888888';
      }

      if (this._menuLevel === 3 && opt.cost !== undefined) {
        const maxed = GameState.upgrades[opt.key] !== undefined &&
          GameState.upgrades[opt.key] >= GameState.getUpgradeMaxLevel(opt.key);
        if (!maxed && credits < opt.cost) {
          color = '#666666';
        }
      }

      const costStr = (this._menuLevel === 3 && opt.cost > 0) ? ` [${opt.cost}金币]` : '';
      t.setText(`${arrow}  ${opt.label}${costStr}`);
      t.setColor(color);
      t.setOrigin(0, 0.5);
      t.setVisible(true);
    }

    // 底部提示（两行）
    const sel = this._menuOptions[this._selectedIdx];
    if (sel && sel.desc) {
      this._hintText.setText(sel.desc);
    } else {
      this._hintText.setText('');
    }
    this._opHintText.setText(this._menuLevel > 0 ? '↑↓选择  Enter确认  ESC返回' : '↑↓选择  Enter确认  ESC离开');
    this._hintText.setVisible(true);
    this._opHintText.setVisible(true);
  }

  _executeOption() {
    const opt = this._menuOptions[this._selectedIdx];
    if (!opt || !opt.enabled) return;

    AudioManager.play('click');

    switch (this._menuLevel) {
      case 0:
        this._executeMainMenu(opt);
        break;
      case 1:
        this._executeRetrofitMenu(opt);
        break;
      case 2:
        this._executeOrderMenu(opt);
        break;
      case 3:
        this._executeUpgradeMenu(opt);
        break;
    }
  }

  _executeMainMenu(opt) {
    switch (opt.key) {
      case 'retrofit':
        this._enterSubMenu(1);
        break;
      case 'orders':
        this._enterSubMenu(2);
        break;
      case 'upgrades':
        this._enterSubMenu(3);
        break;
    }
  }

  _executeRetrofitMenu(opt) {
    if (!this._retrofitSystem) return;
    const id = opt.key;
    if (opt.equipped) return;

    // 操作 EventBus 完全隔离
    try {
      if (opt.unlocked) {
        this._retrofitSystem.equip(id);
      } else {
        if (this._retrofitSystem.unlock(id)) {
          this._retrofitSystem.equip(id);
        }
      }
    } catch (e) { /* EventBus 回调异常，已隔离 */ }

    // 重建菜单（独立于 EventBus）
    try {
      this._menuOptions = this._retrofitSystem.getOptions().map(o => ({
        label: `${o.name} ${o.equipped ? '[已装备]' : o.unlocked ? '[已解锁]' : `[${RETROFIT_COST}金币]`}`,
        key: o.id,
        desc: o.description,
        enabled: true,
        unlocked: o.unlocked,
        equipped: o.equipped,
      }));
    } catch (e) {
      this._menuOptions = [];
    }
    this._selectedIdx = 0;
    this._refreshMenu();
  }

  _executeOrderMenu(opt) {
    if (!this._cargoOrderSystem) return;

    if (opt.key === 'cancel_order') {
      this._cargoOrderSystem.cancelOrder();
      this._buildOptions();
      this._refreshMenu();
      return;
    }

    if (opt.key.startsWith('order_')) {
      const orderId = opt.orderId;
      if (this._cargoOrderSystem.acceptOrder(orderId)) {
        AudioManager.play('cargo_accept');
        this._goBack(); // 接受后返回一级菜单
      }
    }
  }

  _executeUpgradeMenu(opt) {
    if (opt.key === 'none') return;

    const max = GameState.getUpgradeMaxLevel(opt.key);
    if (GameState.upgrades[opt.key] >= max) return; // 已满级

    const success = GameState.buyUpgrade(opt.key);
    if (success) {
      this._applyUpgrade(opt.key);
      this._buildOptions();
      this._refreshMenu();
    }
  }

  _applyUpgrade(type) {
    switch (type) {
      case 'engine':
        this.physics.ship._upgradeEngine = (this.physics.ship._upgradeEngine || 0) + 1;
        break;
      case 'fuel':
        this.physics.ship._upgradeFuel = (this.physics.ship._upgradeFuel || 0) + 1;
        break;
      case 'cargo':
        break;
      case 'emergStop':
        break;
    }
  }

  _showUI(visible) {
    this._overlay.setVisible(visible);
    this._panel.setVisible(visible);
    this._titleText.setVisible(visible);
    this._infoText.setVisible(visible);
    this._hintText.setVisible(visible);
    this._opHintText.setVisible(visible);
    for (const t of this._menuTexts) t.setVisible(visible);
  }

  isOpen() {
    return this._menuVisible;
  }
}
