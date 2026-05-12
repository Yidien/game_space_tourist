# Dev Plan

> iteration: 1
> goal: 新增 8 个系统（TAB 提示、初始资金、空间站菜单改造、改装系统、遗迹探针、虫洞探索器、虫洞空间、货船物流）
> out_of_scope: 平衡性调优、存档/读档、成就系统、多语言支持
> affected_files: `src/core/Constants.js`, `src/core/GameState.js`, `src/core/GameConfig.js`, `src/scenes/GameScene.js`, `src/systems/SpaceStationSystem.js`, `src/systems/OrbitalSwitch.js`, `src/systems/DirectionArrows.js`, `src/systems/StarMap.js`, `src/audio/sfx.js`, `src/systems/TabHintSystem.js`, `src/systems/RetrofitSystem.js`, `src/systems/SignalSourceSystem.js`, `src/systems/WormholeSystem.js`, `src/scenes/WormholeSpaceScene.js`, `src/systems/CargoOrderSystem.js`

## Steps

- [ ] 1. 扩展 Constants.js 和 GameState.js
  - files: `src/core/Constants.js`, `src/core/GameState.js`
  - objective: 添加所有新增常量和 GameState 字段，为后续系统提供数据基础
  - edits:
    1. Constants.js 末尾追加：SCENE_WORMHOLE、INITIAL_CREDITS、RETROFIT_*、SIGNAL_SOURCE_*、WORMHOLE_*、CARGO_*、TAB_HINT_* 等全部新增常量
    2. GameState.js 添加新字段：equippedRetrofit(null)、retrofitUnlocked({probe:false,wormhole:false,cargo:false})、activeOrder(null)、completedOrders(0)、inWormholeSpace(false)
    3. GameState.js 的 reset() 方法重置所有新增字段，credits 初始值改为 INITIAL_CREDITS
  - done_when:
    1. Constants.js 导出所有新增常量且无语法错误
    2. GameState.reset() 后 credits === 100，所有新增字段为默认值

- [ ] 2. 创建 TabHintSystem
  - files: `src/systems/TabHintSystem.js`
  - objective: 实现游戏开始时的 TAB 键导航提示（3 秒显示后淡出）
  - edits:
    1. 创建 TabHintSystem 类，构造函数创建背景条 + 主文字 + 副文字（均 scrollFactor=0, depth=250）
    2. update(dt) 方法实现 fadeIn(0.5s) → hold(2s) → fadeOut(0.5s) → done 状态机
    3. done 阶段销毁所有对象，释放引用
  - done_when:
    1. 文件创建且导出 TabHintSystem 类
    2. 无语法错误，可被 GameScene import

- [ ] 3. 创建 RetrofitSystem
  - files: `src/systems/RetrofitSystem.js`
  - objective: 实现改装件管理（解锁/切换/效果判定）
  - edits:
    1. 创建 RetrofitSystem 类，提供 unlock(id)、equip(id)、getEquipped()、isUnlocked(id) 方法
    2. unlock() 检查金币并扣款，equip() 切换装备并 emit 'retrofit:changed' 事件
    3. 提供 getOptions() 返回改装件列表（含状态、价格、描述），供 SpaceStationSystem 调用
  - done_when:
    1. 文件创建且导出 RetrofitSystem 类
    2. unlock/equip 方法正确操作 GameState 字段并 emit 事件

- [ ] 4. 创建 SignalSourceSystem
  - files: `src/systems/SignalSourceSystem.js`
  - objective: 实现遗迹探针的信号源生成、E 键探测、入轨扫描、金币奖励
  - edits:
    1. 创建 SignalSourceSystem 类，管理信号源数组和刷新计时器
    2. update(dt, time) 中：刷新计时、检测入轨信号源、更新扫描进度、绘制扫描动画
    3. E 键按下时：在屏幕边缘绘制橙色方向箭头（复用 DirectionArrows 模式），显示 3 秒
  - done_when:
    1. 文件创建且导出 SignalSourceSystem 类
    2. 装备探针时信号源自动刷新，E 键显示方向，入轨完成给金币

- [ ] 5. 创建 WormholeSystem
  - files: `src/systems/WormholeSystem.js`
  - objective: 实现虫洞生成/消失、E 键探测、波纹提示、进入触发
  - edits:
    1. 创建 WormholeSystem 类，管理虫洞生命周期（随机时间生成、随机时间消失）
    2. update(dt, time) 中：更新生成/消失计时器、检测飞船距离、绘制波纹动画
    3. 按 F 进入虫洞时 emit 'wormhole:enter' 事件，携带 lastDockedStation 信息
  - done_when:
    1. 文件创建且导出 WormholeSystem 类
    2. 虫洞在随机时间生成/消失，靠近显示波纹，F 键触发进入事件

- [ ] 6. 创建 WormholeSpaceScene
  - files: `src/scenes/WormholeSpaceScene.js`
  - objective: 实现虫洞空间场景（暗背景、宝藏、边缘收缩、出口虫洞、探测、碰边缘弹回）
  - edits:
    1. 创建 WormholeSpaceScene 类（extends Phaser.Scene），key 使用 SCENE_WORMHOLE
    2. create() 中初始化：暗背景、随机星球、5 个宝藏点、1 个出口虫洞、边缘半径
    3. update() 中：自由飞行物理、边缘收缩（速率随机变化）、E 键双色探针（绿=出口、金=宝藏）、F 键探宝/退出、碰撞边缘检测+闪烁弹回
  - done_when:
    1. 文件创建且导出 WormholeSpaceScene 类
    2. 场景可独立运行，宝藏可收集，出口可退出，碰边缘触发弹回

- [ ] 7. 创建 CargoOrderSystem
  - files: `src/systems/CargoOrderSystem.js`
  - objective: 实现货船订单生成、接受、速度惩罚、交付判定、奖金计算
  - edits:
    1. 创建 CargoOrderSystem 类，提供 refreshOrders() 生成 3 个随机订单、acceptOrder(id)、cancelOrder()、checkDelivery(region, bodyId) 方法
    2. checkDelivery() 检测玩家是否入轨目标星球且在目标星域，完成时计算奖金并 addCredits
    3. 提供 getSpeedPenalty() 返回当前货物速度惩罚系数，供 OrbitalSwitch 调用
  - done_when:
    1. 文件创建且导出 CargoOrderSystem 类
    2. 订单可生成/接受/取消，入轨目标完成交付并获得奖金

- [ ] 8. 注册新场景 + 扩展 sfx.js
  - files: `src/core/GameConfig.js`, `src/audio/sfx.js`
  - objective: 在 GameConfig 注册 WormholeSpaceScene，在 sfx.js 添加所有新增音效
  - edits:
    1. GameConfig.js 的 scene 数组追加 WormholeSpaceScene（在 GameScene 之后）
    2. sfx.js 末尾追加：signal_detect、signal_scan_complete、wormhole_detect、wormhole_enter、wormhole_exit、wormhole_edge_hit、treasure_collect、cargo_accept、cargo_deliver、retrofit_buy、retrofit_equip 共 11 个音效
  - done_when:
    1. GameConfig.scene 包含 WormholeSpaceScene
    2. 所有新增音效已注册且使用正确的振荡器类型

- [ ] 9. 改造 SpaceStationSystem 为两级菜单
  - files: `src/systems/SpaceStationSystem.js`
  - objective: 将空间站菜单改为一级菜单（改装/接受订单/升级）+ 二级子菜单
  - edits:
    1. 添加 _menuLevel 和 _menuStack 字段，_buildOptions() 根据 _menuLevel 构建不同选项列表
    2. 一级菜单：改装（→ 调用 RetrofitSystem.getOptions）、接受订单（→ 调用 CargoOrderSystem）、升级（→ 现有升级逻辑）
    3. ESC 键：非一级菜单时返回上级（_menuStack.pop），一级菜单时离开空间站
  - done_when:
    1. 空间站菜单显示三个一级选项
    2. 每个选项可进入对应子菜单，ESC 可返回上级
    3. 改装子菜单可解锁/切换改装件，订单子菜单可接受订单

- [ ] 10. 扩展 OrbitalSwitch（改装外观 + 速度惩罚）
  - files: `src/systems/OrbitalSwitch.js`
  - objective: 根据装备的改装件绘制不同飞船外观，读取货船速度惩罚
  - edits:
    1. _drawShip() 中根据 GameState.equippedRetrofit 绘制不同形状：probe=探针延伸、wormhole=能量环绕环、cargo=加宽货舱
    2. _handleMovement() 中读取 CargoOrderSystem.getSpeedPenalty() 应用到 maxSpeed
    3. 监听 'retrofit:changed' 事件触发动画切换
  - done_when:
    1. 三种改装件对应不同飞船外观
    2. 货船装备时速度惩罚生效

- [ ] 11. 扩展 DirectionArrows（信号源/虫洞方向）
  - files: `src/systems/DirectionArrows.js`
  - objective: 在 TAB/E 键按住时显示信号源和虫洞的方向箭头
  - edits:
    1. 添加 E 键监听，按住时显示方向箭头（与 TAB 独立）
    2. 装备探针时：E 键显示橙色箭头指向信号源
    3. 装备探索器时：E 键显示紫色箭头指向虫洞
  - done_when:
    1. E 键按住时显示对应改装件的目标方向
    2. 颜色区分清晰（橙=信号源，紫=虫洞）

- [ ] 12. 集成 GameScene（连接所有新系统）
  - files: `src/scenes/GameScene.js`
  - objective: 在 GameScene 中初始化所有新系统，连接事件，更新 HUD
  - edits:
    1. create() 中初始化 TabHintSystem、RetrofitSystem、SignalSourceSystem、WormholeSystem、CargoOrderSystem，传入 physics_engine
    2. create() 中监听 'wormhole:enter' 事件切换到 WormholeSpaceScene，监听 'wormhole:exit' / 'wormhole:edgeHit' 事件返回
    3. update() 中调用各新系统 update，HUD 追加改装件状态、订单信息、探针倒计时
  - done_when:
    1. 游戏开始显示 TAB 提示
    2. 空间站菜单显示三个一级选项
    3. 装备不同改装件后对应系统正常工作
    4. HUD 显示改装件/订单/探针状态信息

- [ ] 13. 清理模板残留 + 最终验证
  - files: `src/sprites/GameSprites.js`
  - objective: 清理不再需要的模板文件或占位内容
  - edits:
    1. GameSprites.js 中保留 PLACEHOLDER_SPRITE（可能被 PixelArtRenderer 引用），但添加注释说明本游戏使用 Graphics API 程序化渲染
  - done_when:
    1. 无残留的未使用模板文件引用
    2. 构建通过无错误

## Verify

- [ ] 构建通过（vite build 无错误）
- [ ] 无新增语法错误
- [ ] 游戏开始显示 TAB 提示（3 秒后消失）
- [ ] 初始金币为 100
- [ ] 空间站菜单显示"改装/接受订单/升级"三个选项
- [ ] 改装子菜单可解锁/切换三种改装件（各 30 金币）
- [ ] 飞船外观随改装件切换变化
- [ ] 遗迹探针：信号源刷新、E 键探测方向、入轨扫描给金币
- [ ] 虫洞探索器：虫洞随机生成/消失、靠近波纹、F 键进入虫洞空间
- [ ] 虫洞空间：宝藏可收集、出口可退出、碰边缘弹回空间站
- [ ] 货船：接受订单、速度惩罚、跨星域交付、奖金计算
