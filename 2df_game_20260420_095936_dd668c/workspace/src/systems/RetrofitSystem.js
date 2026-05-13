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
        description: '探测古代信号源，扫描获取金币',
        cost: RETROFIT_COST,
      },
      {
        id: RETROFIT_TYPES.WORMHOLE,
        name: '虫洞探索器',
        description: '探测随机虫洞，探索宝藏空间',
        cost: RETROFIT_COST,
      },
      {
        id: RETROFIT_TYPES.CARGO,
        name: '货船',
        description: '接货运订单，跨星域配送赚金币',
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
