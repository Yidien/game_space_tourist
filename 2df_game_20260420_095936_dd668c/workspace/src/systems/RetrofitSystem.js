import EventBus from '../core/EventBus.js';
import GameState from '../core/GameState.js';
import { RETROFIT_COST, RETROFIT_TYPES } from '../core/Constants.js';

/**
 * RetrofitSystem — 管理改装件的解锁、切换和状态查询
 * 三种改装件：遗迹探针(probe)、虫洞探索器(wormhole)、货船(cargo)
 */
export default class RetrofitSystem {
  constructor() {
    // 改装件定义
    this._definitions = [
      {
        id: RETROFIT_TYPES.PROBE,
        name: '遗迹探针',
        description: '安装古代信号探测器。可在星域中定位隐藏的古代信号源，入轨扫描获取金币奖励。信号源每 60 秒刷新。',
        cost: RETROFIT_COST,
      },
      {
        id: RETROFIT_TYPES.WORMHOLE,
        name: '虫洞探索器',
        description: '安装空间波动探测器。可探测星域中随机出现的虫洞，进入虫洞空间探索宝藏。注意虫洞边缘的危险区域。',
        cost: RETROFIT_COST,
      },
      {
        id: RETROFIT_TYPES.CARGO,
        name: '货船',
        description: '改装货舱系统。可在空间站接收跨星域货运订单，货物越大速度越慢但奖金越高。完成速度越快奖金越多。',
        cost: RETROFIT_COST,
      },
    ];
  }

  /**
   * 解锁改装件
   * @param {string} id - 改装件 ID ('probe' / 'wormhole' / 'cargo')
   * @returns {boolean} 是否成功解锁
   */
  unlock(id) {
    const def = this._getDefinition(id);
    if (!def) return false;

    // 已解锁
    if (GameState.retrofitUnlocked[id]) return false;

    // 金币不足
    if (GameState.credits < def.cost) return false;

    // 扣款并解锁
    GameState.credits -= def.cost;
    GameState.retrofitUnlocked[id] = true;

    EventBus.emit('retrofit:unlocked', id);
    EventBus.emit('credits:changed', GameState.credits);

    return true;
  }

  /**
   * 装备改装件
   * @param {string} id - 改装件 ID ('probe' / 'wormhole' / 'cargo')
   * @returns {boolean} 是否成功装备
   */
  equip(id) {
    // 检查是否已解锁
    if (!GameState.retrofitUnlocked[id]) return false;

    // 已经是当前装备
    if (GameState.equippedRetrofit === id) return false;

    // 切换装备
    GameState.equippedRetrofit = id;

    EventBus.emit('retrofit:changed', id);

    return true;
  }

  /**
   * 卸下当前改装件
   * @returns {boolean} 是否成功卸下
   */
  unequip() {
    if (!GameState.equippedRetrofit) return false;

    GameState.equippedRetrofit = null;

    EventBus.emit('retrofit:changed', null);

    return true;
  }

  /**
   * 获取当前装备的改装件 ID
   * @returns {string|null}
   */
  getEquipped() {
    return GameState.equippedRetrofit;
  }

  /**
   * 检查改装件是否已解锁
   * @param {string} id
   * @returns {boolean}
   */
  isUnlocked(id) {
    return GameState.retrofitUnlocked[id] === true;
  }

  /**
   * 获取改装件选项列表（供 SpaceStationSystem 调用）
   * @returns {Array<{id, name, description, cost, unlocked, equipped}>}
   */
  getOptions() {
    return this._definitions.map(def => ({
      id: def.id,
      name: def.name,
      description: def.description,
      cost: def.cost,
      unlocked: GameState.retrofitUnlocked[def.id] === true,
      equipped: GameState.equippedRetrofit === def.id,
    }));
  }

  /**
   * 获取改装件定义
   * @param {string} id
   * @returns {object|null}
   * @private
   */
  _getDefinition(id) {
    return this._definitions.find(d => d.id === id) || null;
  }
}
