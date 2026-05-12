# 游戏策划文档 — 轨道考古学家 (Orbit Archaeologist)

## 概述
- 游戏类型：太空探索 / 轨道物理 / 资源经营
- 参考游戏：Angry Birds Space（引力轨道）、FTL（太空经营）、No Man's Sky（探索扫描）
- 核心体验：在引力场中驾驶飞船，穿梭于多星域之间，扫描遗迹、运送货物、探索虫洞，感受太空的广阔与未知
- 目标玩家：喜欢太空题材、物理模拟、轻度经营的休闲核心玩家

## 核心玩法
- 核心循环：选择目标天体 → 入轨 → 执行交互（扫描/停靠/跳跃） → 获取奖励 → 自由飞行 → 选择下一个目标
- 主要机制：
  1. 引力轨道切换：利用 TAB 键在天体间切换目标，SPACE 入轨/发射，Z/X 切换轨道层级
  2. 遗迹探索与信号探测：安装遗迹探针后，E 键探测信号源方向，入轨完成扫描获取金币
  3. 虫洞探索与货船物流：安装虫洞探索器后探测虫洞入口，进入虫洞空间探宝；安装货船后接取跨星域订单赚取金币
- 操作方式：

| 按键/手势 | 功能 |
|---|---|
| WASD / 方向键 | 自由飞行推进 |
| SPACE | 入轨 / 发射离开轨道 |
| TAB | 切换导航目标（按住显示方向箭头） |
| Z / X | 切换轨道层级（内/外圈） |
| E | 探测信号源/虫洞位置（需安装对应改装件） |
| M | 打开/关闭星域地图 |
| F | 星轨跳跃 / 进入虫洞 / 虫洞内探宝 / 退出虫洞 |
| Ctrl | 急停（需解锁，10s 冷却） |
| ESC | 关闭空间站菜单 / 离开空间站 |
| 鼠标滚轮 | 镜头缩放 |

## 游戏流程

1. **BootScene** → 立即跳转 GameScene
2. **GameScene 初始化**：
   - 重置 GameState（分数、金币、升级等）
   - 加载当前星域的天体数据
   - 初始化所有系统（引力物理、等势线渲染、轨道切换、异常信号、探针、遗迹、星图、粒子、方向箭头、空间站）
   - 显示 HUD（顶部标题、左上状态信息、右上遗迹/金币计数、底部操作提示）
   - **屏幕中央显示 TAB 键导航提示**（3 秒后淡出消失）
3. **游戏主循环**：
   - 物理引擎更新引力 → 轨道切换更新 → 异常信号检测 → 探针/遗迹系统更新 → 粒子更新 → 方向箭头更新 → 星图更新 → HUD 更新
4. **空间站停靠**：
   - 入轨空间站 → 停靠动画 → 打开空间站菜单
   - 菜单显示三个选项：**①改装 ②接受订单 ③升级**
   - 选择"改装" → 进入改装子菜单（遗迹探针/虫洞探索器/货船）
   - 选择"接受订单" → 进入订单子菜单（仅货船改装时可用）
   - 选择"升级" → 进入升级子菜单（引擎/油箱/货仓/急停）
   - ESC 离开空间站
5. **星轨跳跃**：入轨星轨 → 按 F → 跳跃动画 → 到达新星域 → 到达动画
6. **虫洞探索流程**：安装虫洞探索器 → E 键探测 → 靠近虫洞出现波纹 → 按 F 进入虫洞空间 → 探宝/找出口 → 按 F 退出或碰边缘被弹回
7. **货船物流流程**：安装货船 → 空间站接订单 → 飞往目标星球 → 入轨完成交付 → 获取奖金

## 场景与 UI

### BootScene
- 纯逻辑场景，无可见 UI，立即跳转 GameScene

### GameScene
- **顶部中央**：游戏标题 "轨道考古学家"（半透明，scrollFactor=0）
- **左上角**：状态文本（轨道状态、速度、目标信息）
- **右上角**：遗迹计数 + 金币数量
- **底部中央**：操作提示文字（WASD/SPACE/TAB/E/M/F 等）
- **燃料条**：左上角 (14, 68)，宽 80px，绿色→黄色→红色渐变
- **信号强度条**：左上角 (14, 84)，橙色，遗迹探针激活时显示
- **通知文本**：屏幕中央偏上 (540, 65)，黄色，2 秒淡出
- **TAB 导航提示**：屏幕中央，游戏开始时显示 3 秒后消失
- **星域地图**：右下角 160x160 小地图，M 键切换
- **方向箭头**：TAB 持按时显示，指向星门/星轨/空间站/信号源/虫洞
- **空间站菜单**：屏幕中央 400x320 面板，半透明黑色遮罩

## 实体与系统

| 名称 | 所在文件 | 职责 |
|---|---|---|
| GravityPhysics | `src/systems/GravityPhysics.js` | N 引力模拟、轨道运动、入轨/发射、环面坐标 |
| ContourRenderer | `src/systems/ContourRenderer.js` | 等势线可视化渲染 |
| OrbitalSwitch | `src/systems/OrbitalSwitch.js` | 轨道切换核心逻辑、燃料系统、飞船渲染、天体渲染、WASD 推进、急停 |
| AnomalySignal | `src/systems/AnomalySignal.js` | 遗迹信号强度检测与可视化（信号环+信号条） |
| ProbeSystem | `src/systems/ProbeSystem.js` | 探针部署与引力场可视化 |
| RuinSystem | `src/systems/RuinSystem.js` | 遗迹交互、扫描进度、扫描奖励 |
| StarMap | `src/systems/StarMap.js` | 右下角小地图 |
| ParticleFX | `src/systems/ParticleFX.js` | 粒子特效（入轨、发射、尾迹、跃迁等） |
| DirectionArrows | `src/systems/DirectionArrows.js` | TAB 导航方向箭头指示 |
| SpaceStationSystem | `src/systems/SpaceStationSystem.js` | 空间站停靠、菜单系统（改装/订单/升级） |
| AudioManager | `src/audio/AudioManager.js` | Web Audio API 音效管理 |
| AudioBridge | `src/audio/AudioBridge.js` | EventBus → 音效桥接 |

### 新增实体与系统（本轮新增）

| 名称 | 所在文件 | 职责 |
|---|---|---|
| RetrofitSystem | `src/systems/RetrofitSystem.js` | 改装系统：管理三种改装件（遗迹探针/虫洞探索器/货船）的解锁、切换、外观变化 |
| SignalSourceSystem | `src/systems/SignalSourceSystem.js` | 遗迹探针系统：信号源生成、刷新、E 键探测、方向指示、入轨扫描奖励 |
| WormholeSystem | `src/systems/WormholeSystem.js` | 虫洞系统：虫洞生成/消失、探测、进入/退出虫洞空间 |
| WormholeSpaceScene | `src/scenes/WormholeSpaceScene.js` | 虫洞空间场景：暗背景、宝藏、边缘收缩、出口虫洞 |
| CargoOrderSystem | `src/systems/CargoOrderSystem.js` | 货船物流系统：订单生成、货物影响速度、交付判定、奖金计算 |
| TabHintSystem | `src/systems/TabHintSystem.js` | UI 优化：TAB 键导航提示显示/淡出 |

## 状态设计

| GameState 字段 | 类型 | 含义 |
|---|---|---|
| score | number | 总分 |
| isGameOver | boolean | 游戏结束标志 |
| isPaused | boolean | 暂停标志（空间站菜单/虫洞空间时为 true） |
| currentRegion | number | 当前星域索引（0=起始星域，1=红色星域） |
| discoveredRuins | number | 已扫描遗迹数 |
| totalRuins | number | 当前星域遗迹总数 |
| orbitTargetIndex | number | 当前选中的目标天体索引 |
| orbitingBodyIndex | number | 当前入轨的天体索引 |
| credits | number | 金币数量（初始 100） |
| upgrades | object | 升级等级 { engine, fuel, cargo, emergStop } |
| equippedRetrofit | string | 当前装备的改装件 ID（null / 'probe' / 'wormhole' / 'cargo'） |
| retrofitUnlocked | object | 改装件解锁状态 { probe: bool, wormhole: bool, cargo: bool } |
| activeOrder | object | 当前激活的订单（null 或 { targetBodyId, targetRegion, cargoSize, startTime, reward }） |
| completedOrders | number | 已完成订单数 |
| inWormholeSpace | boolean | 是否在虫洞空间中 |

## 常量清单

| 常量名 | 值 | 用途 |
|---|---|---|
| CANVAS_WIDTH | 1080 | 画布宽度 |
| CANVAS_HEIGHT | 800 | 画布高度 |
| WORLD_SIZE | 3000 | 世界尺寸（环面） |
| GRAVITY_G | 600 | 引力常数 |
| GRAVITY_MIN_DIST | 30 | 引力最小距离 |
| MAX_BODIES | 20 | 每区域最大天体数 |
| SCENE_BOOT | 'BootScene' | 启动场景 key |
| SCENE_GAME | 'GameScene' | 游戏场景 key |
| SCENE_WORMHOLE | 'WormholeSpaceScene' | 虫洞空间场景 key |
| COLOR_SHIP | 0x00ffaa | 飞船颜色 |
| COLOR_UI_TEXT | 0xffffff | UI 文字颜色 |
| KEY_ORBIT_NEXT | 'TAB' | 轨道切换键 |
| KEY_ORBIT_PREV | 'SHIFT' | 轨道反向切换键 |

### 新增常量（本轮新增）

| 常量名 | 值 | 用途 |
|---|---|---|
| RETROFIT_COST | 30 | 每种改装件解锁价格（金币） |
| RETROFIT_PROBE | 'probe' | 遗迹探针改装 ID |
| RETROFIT_WORMHOLE | 'wormhole' | 虫洞探索器改装 ID |
| RETROFIT_CARGO | 'cargo' | 货船改装 ID |
| SIGNAL_SOURCE_REFRESH_INTERVAL | 60 | 信号源刷新间隔（秒） |
| SIGNAL_SOURCE_SCAN_TIME | 4 | 信号源入轨扫描耗时（秒） |
| SIGNAL_SOURCE_REWARD_BASE | 25 | 信号源扫描基础奖励（金币） |
| SIGNAL_SOURCE_DETECT_RANGE | 800 | E 键探测信号源最大范围 |
| WORMHOLE_SPAWN_MIN_INTERVAL | 90 | 虫洞随机生成最小间隔（秒） |
| WORMHOLE_SPAWN_MAX_INTERVAL | 180 | 虫洞随机生成最大间隔（秒） |
| WORMHOLE_LIFETIME_MIN | 45 | 虫洞存在最短时间（秒） |
| WORMHOLE_LIFETIME_MAX | 120 | 虫洞存在最长时间（秒） |
| WORMHOLE_DETECT_RANGE | 600 | E 键探测虫洞最大范围 |
| WORMHOLE_APPEAR_RANGE | 150 | 飞船靠近后虫洞波纹出现距离 |
| WORMHOLE_SPACE_SIZE | 1200 | 虫洞空间世界尺寸 |
| WORMHOLE_EDGE_SHRINK_RATE_MIN | 0.3 | 虫洞边缘收缩最小速率（像素/秒） |
| WORMHOLE_EDGE_SHRINK_RATE_MAX | 1.2 | 虫洞边缘收缩最大速率（像素/秒） |
| WORMHOLE_TREASURE_COUNT | 5 | 虫洞空间宝藏数量 |
| WORMHOLE_TREASURE_REWARD_MIN | 15 | 虫洞宝藏最小奖励 |
| WORMHOLE_TREASURE_REWARD_MAX | 50 | 虫洞宝藏最大奖励 |
| WORMHOLE_TREASURE_COLLECT_TIME | 3 | 虫洞宝藏收集耗时（秒） |
| CARGO_SIZE_SMALL | 1 | 小货物尺寸 |
| CARGO_SIZE_MEDIUM | 2 | 中货物尺寸 |
| CARGO_SIZE_LARGE | 3 | 大货物尺寸 |
| CARGO_SPEED_PENALTY_SMALL | 0.95 | 小货物速度惩罚（乘数） |
| CARGO_SPEED_PENALTY_MEDIUM | 0.80 | 中货物速度惩罚 |
| CARGO_SPEED_PENALTY_LARGE | 0.60 | 大货物速度惩罚 |
| CARGO_REWARD_BASE_SMALL | 30 | 小货物基础奖金 |
| CARGO_REWARD_BASE_MEDIUM | 60 | 中货物基础奖金 |
| CARGO_REWARD_BASE_LARGE | 100 | 大货物基础奖金 |
| CARGO_TIME_BONUS_MAX | 2.0 | 完成耗时奖金最大倍率 |
| CARGO_TIME_BONUS_DECAY | 120 | 奖金倍率衰减到 1.0 的时间（秒） |
| TAB_HINT_DURATION | 3 | TAB 键提示显示时长（秒） |
| INITIAL_CREDITS | 100 | 玩家初始金币 |

## 美术资源

| 元素名 | 渲染方式 | 颜色/描述 | 尺寸 | 所在文件 |
|---|---|---|---|---|
| 恒星 | Graphics.fillCircle | 0xffcc33 金黄色 + 外发光 | radius 35-40 | OrbitalSwitch |
| 行星 | Graphics.fillCircle | 0x3388ff 蓝色 + 轮廓 | radius 9-18 | OrbitalSwitch |
| 卫星 | Graphics.fillCircle | 0x888899 灰色 + 外发光 | radius 3-6 | OrbitalSwitch |
| 小行星 | Graphics.fillCircle | 0x666655 暗灰色 | radius 5-7 | OrbitalSwitch |
| 陨石 | Graphics.fillCircle + 拖尾线 | 0xcc8844 橙棕色 | radius 2-3 | OrbitalSwitch |
| 遗迹 | Graphics.fillCircle + 旋转图案 | 0xff8844 橙色 + 外发光 | radius 9-12 | OrbitalSwitch |
| 空间站 | Graphics 菱形 + 太阳能板 + 天线 | 0x00ccaa 青绿色 | radius 12-14 | OrbitalSwitch |
| 星门 | Graphics 双弧形 | 0xffffff 白色 | 弧 r=18 | OrbitalSwitch |
| 星轨 | Graphics 双旋转环 + 能量辐条 | 0xaa44ff 紫色 | 外环 r=28 | OrbitalSwitch |
| 飞船（自由飞行） | Graphics 三角形箭头 | 0x00ffaa 青绿色 | size=8 | OrbitalSwitch |
| 飞船（轨道中） | Graphics 菱形 + 发光 | 0x00ffaa 青绿色 | size=5-6 | OrbitalSwitch |
| 飞船（探针改装） | Graphics 菱形 + 前端探针延伸 | 0x00ffaa 青绿 + 0xff8844 橙色探针头 | size=6 | OrbitalSwitch |
| 飞船（虫洞改装） | Graphics 菱形 + 环绕能量环 | 0x00ffaa 青绿 + 0xaa44ff 紫色环 | size=6 | OrbitalSwitch |
| 飞船（货船改装） | Graphics 加宽菱形 + 货舱矩形 | 0x00ffaa 青绿 + 0xccaa44 金色货舱 | size=7 | OrbitalSwitch |
| 信号源 | Graphics 脉冲圆环 + 中心亮点 | 0xff8844 橙色 | 动态 | SignalSourceSystem |
| 信号源方向指示 | Graphics 箭头 | 0xff8844 橙色 | 屏幕边缘 | SignalSourceSystem |
| 虫洞（不可见/波纹） | Graphics 扩散环 | 0xaa44ff 紫色波纹 | r=150 范围 | WormholeSystem |
| 虫洞空间背景 | Graphics 矩形填充 | 0x050510 深暗色 | 全屏 | WormholeSpaceScene |
| 虫洞空间星球 | Graphics 小圆点 | 暗淡蓝/灰色 | radius 3-8 | WormholeSpaceScene |
| 虫洞空间宝藏 | Graphics 闪光点 | 0xffcc33 金色 | radius 4 | WormholeSpaceScene |
| 虫洞边缘 | Graphics 虚线圆环 | 0xff4444 红色渐变 | 动态收缩 | WormholeSpaceScene |
| 出口虫洞 | Graphics 双弧形（亮色） | 0x44ffaa 亮绿色 | 弧 r=20 | WormholeSpaceScene |
| 探针（E 键）- 信号源方向 | Graphics 箭头线 | 0xff8844 橙色 | 屏幕边缘 | SignalSourceSystem |
| 探针（E 键）- 虫洞方向 | Graphics 箭头线 | 0xaa44ff 紫色 | 屏幕边缘 | WormholeSystem |
| 探针（E 键）- 宝藏方向 | Graphics 箭头线 | 0xffcc33 金色 | 屏幕边缘 | WormholeSpaceScene |
| 探针（E 键）- 出口方向 | Graphics 箭头线 | 0x44ffaa 绿色 | 屏幕边缘 | WormholeSpaceScene |
| 等势线 | Graphics.strokeCircle 网格 | 0x00ffcc 青色 0.35 透明度 | 动态 | ContourRenderer |
| 粒子（入轨爆发） | Graphics 小圆点扩散 | 青绿色 | 动态 | ParticleFX |
| 粒子（跃迁尾迹） | Graphics 小圆点 | 紫色/白色 | 动态 | ParticleFX |
| HUD 文字 | Phaser.Text | monospace 字体 | 11-16px | GameScene |
| 菜单面板 | Graphics 圆角矩形 | 0x0a1020 深蓝 + 0x00ccaa 边框 | 400x320 | SpaceStationSystem |

## 音效设计

| 音效名 | 触发事件 | 振荡器类型 | 描述 |
|---|---|---|---|
| orbit_start | 入轨完成 | sine（暖和弦 E4/A3/E3/A2） | 温暖低沉的入轨音 |
| launch | 发射离开轨道 | sine（上升音阶 E3→A4） | 轻柔上升音 |
| orbit_switch | 切换轨道层级 | sine 600Hz/900Hz | 细微点击声 |
| probe_deploy | 部署探针 | square 1500→800Hz + sine 2000Hz | 机械声 + 声纳 |
| anomaly_pulse | 接近遗迹 | sine 80→120Hz + triangle 160→240Hz | 低沉脉冲 |
| ruin_scan | 遗迹扫描中 | sine 100→300Hz + triangle 200→600Hz | 深沉共鸣扫描 |
| ruin_complete | 遗迹扫描完成 | sine 和弦 A4/C#5/E5/A5 | 胜利和弦 |
| emerg_stop | 急停 | sawtooth 900→200Hz + square 200→80Hz | 尖锐刹车声 |
| airlock | 空间站气密对接 | 白噪 bandpass + square + sine 和弦 | 气密嘶声 + 锁扣 + 增压 |
| click | UI 点击 | sine 800Hz | 短促点击 |
| signal_detect | E 键探测信号源 | triangle 440→660Hz | 上升探测音 |
| signal_scan_complete | 信号源扫描完成 | sine 和弦 C5/E5/G5 | 明亮完成音 |
| wormhole_detect | E 键探测到虫洞 | sawtooth 200→400Hz（低通滤波） | 空间扭曲低频 |
| wormhole_enter | 进入虫洞 | sine 800→100Hz（快速下降） | 下沉穿越音 |
| wormhole_exit | 退出虫洞 | sine 100→800Hz（快速上升） | 上浮穿出音 |
| wormhole_edge_hit | 碰到虫洞边缘 | square 300→100Hz + noise burst | 冲击损坏音 |
| treasure_collect | 虫洞宝藏收集 | triangle + sine 上升和弦 | 宝藏获取音 |
| cargo_accept | 接受订单 | sine 短促上升 | 确认音 |
| cargo_deliver | 完成订单交付 | sine 三连和弦上升 | 胜利完成音 |
| retrofit_buy | 购买改装件 | square 低频 + sine 上升 | 购买确认音 |
| retrofit_equip | 切换改装件 | sine 双音切换 | 装备切换音 |

## 胜负与难度
- 胜利条件：无明确胜利条件（开放式探索经营，目标是积累金币、解锁改装件、完成订单、探索虫洞）
- 失败条件：无明确失败条件（飞船不会被摧毁，碰虫洞边缘会被弹回空间站）
- 难度曲线：
  - **初始阶段**：玩家在起始星域自由飞行，学习基本操作（TAB 切换目标、SPACE 入轨、WASD 推进），初始 100 金币可购买第一件改装件
  - **中期阶段**：解锁遗迹探针后开始扫描信号源获取金币，积累资金解锁虫洞探索器或货船
  - **后期阶段**：利用货船跨星域运货赚取高额奖金，探索虫洞空间获取宝藏，解锁全部改装件并满级升级

---

## 系统详细设计

### 1. UI 优化 — TAB 导航提示

#### 功能描述
游戏开始时在屏幕中央显示 TAB 键导航提示，引导新玩家了解核心操作。提示持续 3 秒后自动淡出消失。

#### UI/UX 设计
- **位置**：屏幕正中央 (CANVAS_WIDTH/2, CANVAS_HEIGHT/2)
- **内容**："[ TAB ] 切换导航目标" + 副文字 "按住 TAB 查看方向指引"
- **样式**：monospace 字体，主文字 20px 0x00ffcc 青绿色，副文字 14px 0x88aaaa 灰青色
- **动画**：
  - 出现：从 alpha=0 淡入到 alpha=1（0.5 秒）
  - 保持：alpha=1 持续 2 秒
  - 消失：从 alpha=1 淡出到 alpha=0（0.5 秒）
  - 淡出完成后销毁文本对象
- **叠加层**：半透明深色背景条 (0x000000, alpha=0.4)，宽 320px，高 60px，圆角

#### 数据模型
- `TabHintSystem._hintText`：主文字 Phaser.Text 对象
- `TabHintSystem._hintSubText`：副文字 Phaser.Text 对象
- `TabHintSystem._hintBg`：背景条 Graphics 对象
- `TabHintSystem._hintPhase`：当前阶段 ('fadeIn' / 'hold' / 'fadeOut' / 'done')
- `TabHintSystem._hintTimer`：当前阶段累计时间

#### 状态流转
```
init → fadeIn (0.5s) → hold (2.0s) → fadeOut (0.5s) → done (销毁对象)
```

#### 与其他系统的交互关系
- 无直接交互，纯 UI 层
- 在 GameScene.create() 末尾初始化
- 在 GameScene.update() 中调用 TabHintSystem.update(dt)

#### 关键常量
| 常量名 | 值 | 用途 |
|---|---|---|
| TAB_HINT_FADE_IN | 0.5 | 淡入时长（秒） |
| TAB_HINT_HOLD | 2.0 | 保持时长（秒） |
| TAB_HINT_FADE_OUT | 0.5 | 淡出时长（秒） |

---

### 2. 初始资金

#### 功能描述
玩家游戏开始时拥有 100 金币初始资金，可用于购买第一件改装件（30 金币）或攒钱购买更贵的升级。

#### 数据模型
- `GameState.credits`：初始值改为 `INITIAL_CREDITS`（100），在 `GameState.reset()` 中设置

#### 状态流转
```
GameState.reset() → credits = 100
```

#### 与其他系统的交互关系
- 改装系统读取 `GameState.credits` 判断是否可购买
- 空间站菜单显示当前金币
- 遗迹扫描、信号源扫描、虫洞宝藏、货船交付都会通过 `GameState.addCredits()` 增加金币

#### 关键常量
| 常量名 | 值 | 用途 |
|---|---|---|
| INITIAL_CREDITS | 100 | 初始金币 |

---

### 3. 空间站菜单改造

#### 功能描述
空间站菜单从当前的"直接显示升级列表"改为两级菜单结构：
- **一级菜单**：三个选项 — ①改装 ②接受订单 ③升级
- **二级菜单**：根据选择进入对应的子菜单

#### UI/UX 设计
- **一级菜单面板**：400x320 面板，标题显示空间站名称
- **三个选项**：
  - ① 改装 — "调整飞船配置，安装专业设备"
  - ② 接受订单 — "查看可用货运订单"（仅货船改装时高亮可选，否则灰色提示"需要货船改装"）
  - ③ 升级 — "提升飞船基础性能"
- **底部提示**：当前选项的描述文字
- **导航**：↑↓ 选择，Enter 确认进入子菜单，ESC 返回上级/离开

#### 数据模型
- `SpaceStationSystem._menuLevel`：当前菜单层级 (0=一级, 1=改装子菜单, 2=订单子菜单, 3=升级子菜单)
- `SpaceStationSystem._menuStack`：菜单历史栈（用于 ESC 返回上级）

#### 状态流转
```
入轨空间站 → 打开一级菜单
  → 选择"改装" → 打开改装子菜单 → ESC 返回一级
  → 选择"接受订单" → 打开订单子菜单 → ESC 返回一级
  → 选择"升级" → 打开升级子菜单 → ESC 返回一级
  → ESC（一级菜单） → 离开空间站
```

#### 与其他系统的交互关系
- 一级菜单"改装"调用 RetrofitSystem 获取改装件列表
- 一级菜单"接受订单"调用 CargoOrderSystem 获取可用订单
- 一级菜单"升级"使用现有的升级逻辑

#### 关键常量
无新增常量（复用现有菜单 UI 尺寸）

---

### 4. 改装系统 (RetrofitSystem)

#### 功能描述
管理三种改装件的解锁、切换和效果应用。每种改装件 30 金币解锁，解锁后可自由切换。不同改装件改变飞船外观并激活不同子系统。

#### 三种改装件

| 改装件 | ID | 解锁价 | 外观 | 功能 |
|---|---|---|---|---|
| 遗迹探针 | 'probe' | 30 金币 | 菱形 + 前端橙色探针延伸 | 激活信号源探测系统 |
| 虫洞探索器 | 'wormhole' | 30 金币 | 菱形 + 环绕紫色能量环 | 激活虫洞探测/进入系统 |
| 货船 | 'cargo' | 30 金币 | 加宽菱形 + 金色货舱 | 激活订单系统，速度受货物大小影响 |

#### UI/UX 设计（改装子菜单）
- 标题："飞船改装"
- 三个选项，每行显示：
  - 名称 + 状态（已解锁/未解锁） + 价格
  - 选中时下方显示详细说明文字
- **遗迹探针说明**："安装古代信号探测器。可在星域中定位隐藏的古代信号源，入轨扫描获取金币奖励。信号源每 60 秒刷新。"
- **虫洞探索器说明**："安装空间波动探测器。可探测星域中随机出现的虫洞，进入虫洞空间探索宝藏。注意虫洞边缘的危险区域。"
- **货船说明**："改装货舱系统。可在空间站接收跨星域货运订单，货物越大速度越慢但奖金越高。完成速度越快奖金越多。"
- 已解锁的改装件显示"已装备"或"装备"
- 未解锁的改装件显示价格和"解锁"

#### 数据模型
- `GameState.equippedRetrofit`：当前装备的改装件 ID（null / 'probe' / 'wormhole' / 'cargo'）
- `GameState.retrofitUnlocked`：`{ probe: false, wormhole: false, cargo: false }`

#### 状态流转
```
未解锁 → 支付 30 金币 → 已解锁（未装备）
已解锁 → 选择"装备" → 已装备（激活对应系统）
已装备 → 选择其他改装件 → 切换装备（旧系统停用，新系统激活）
```

#### 与其他系统的交互关系
- 装备'probe' → 激活 SignalSourceSystem
- 装备'wormhole' → 激活 WormholeSystem
- 装备'cargo' → 激活 CargoOrderSystem
- OrbitalSwitch 根据 equippedRetrofit 绘制不同飞船外观
- GameState.reset() 重置 retrofitUnlocked 和 equippedRetrofit

#### 关键常量
| 常量名 | 值 | 用途 |
|---|---|---|
| RETROFIT_COST | 30 | 每种改装件解锁价格 |
| RETROFIT_PROBE | 'probe' | 遗迹探针 ID |
| RETROFIT_WORMHOLE | 'wormhole' | 虫洞探索器 ID |
| RETROFIT_CARGO | 'cargo' | 货船 ID |

---

### 5. 遗迹探针系统 (SignalSourceSystem)

#### 功能描述
装备遗迹探针后，在当前星域中生成古代信号源。信号源不可见，需要按 E 键探测方向，入轨信号源后数秒完成扫描获取金币。信号源每 60 秒刷新一个新位置。

#### UI/UX 设计
- **HUD 倒计时**：左上角燃料条下方显示 "探针: XXs" 倒计时（距离下一个信号源刷新）
- **HUD 提示**：显示 "E 探测器" 提示文字
- **E 键探测**：按下 E 键后，在屏幕边缘显示一个橙色箭头指向最近信号源方向，持续 3 秒
- **信号源视觉**：信号源本身不可见，但入轨后显示扫描进度环
- **扫描完成**：通知 "古代信号已解析！" + 金币奖励数字弹出

#### 数据模型
- `SignalSourceSystem.signalSources`：`[{ x, y, bodyIndex, active, scanned, scanProgress }]`
- `SignalSourceSystem.refreshTimer`：距离下次刷新的倒计时（秒）
- `SignalSourceSystem.detectCooldown`：E 键探测冷却（秒）
- `SignalSourceSystem._detectArrow`：方向指示箭头 Graphics
- `SignalSourceSystem._hudText`：HUD 倒计时文本

#### 状态流转
```
装备探针 → 生成初始信号源(s)
  → 信号源激活（不可见）
    → 玩家按 E → 显示方向箭头（3s）
    → 玩家飞近并入轨信号源 → 开始扫描（4s）
    → 扫描完成 → 奖励金币 → 信号源标记已扫描
  → 60s 刷新新信号源位置
取消装备 → 停止生成/刷新信号源
```

#### 与其他系统的交互关系
- 读取 `GameState.equippedRetrofit === 'probe'` 决定是否激活
- 信号源作为虚拟天体加入 GravityPhysics（仅用于入轨判定，不渲染可见形状）
- 扫描完成时调用 `GameState.addCredits(SIGNAL_SOURCE_REWARD_BASE)`
- DirectionArrows 需要扩展：装备探针时 E 键显示信号源方向箭头（橙色）
- RuinSystem 的遗迹扫描逻辑不受影响（独立系统）

#### 关键常量
| 常量名 | 值 | 用途 |
|---|---|---|
| SIGNAL_SOURCE_REFRESH_INTERVAL | 60 | 信号源刷新间隔（秒） |
| SIGNAL_SOURCE_SCAN_TIME | 4 | 扫描耗时（秒） |
| SIGNAL_SOURCE_REWARD_BASE | 25 | 基础扫描奖励（金币） |
| SIGNAL_SOURCE_DETECT_RANGE | 800 | E 键探测范围 |
| SIGNAL_SOURCE_DETECT_DURATION | 3 | 方向箭头显示时长（秒） |

---

### 6. 虫洞探索器系统 (WormholeSystem)

#### 功能描述
装备虫洞探索器后，星域中会随机生成虫洞。虫洞不可见，飞船靠近后出现波纹提示。按 E 键可探测虫洞方向，按 F 键进入虫洞空间。

#### UI/UX 设计
- **虫洞生成**：随机时间（90-180 秒）后在随机位置生成一个虫洞
- **虫洞不可见**：正常情况下完全不可见
- **波纹提示**：飞船进入虫洞 150 范围内时，虫洞位置出现紫色扩散波纹动画
- **屏幕提示**：靠近后屏幕中央显示 "F 进入虫洞"
- **E 键探测**：按下 E 键后显示紫色箭头指向虫洞方向（与信号源箭头颜色区分）
- **虫洞消失**：随机时间（45-120 秒）后虫洞自动消失，之后重新计时生成

#### 数据模型
- `WormholeSystem.wormhole`：当前虫洞对象 `{ x, y, active, visible, spawnTime, lifetime, ripples: [] }`
- `WormholeSystem.spawnTimer`：距离下次生成的计时器
- `WormholeSystem.detectCooldown`：E 键冷却

#### 状态流转
```
装备探索器 → 开始生成计时（90-180s）
  → 生成虫洞（不可见）
    → 玩家靠近 → 显示波纹 + "F 进入虫洞" 提示
    → 按 F → 进入 WormholeSpaceScene
  → 超时消失 → 重新开始生成计时
取消装备 → 虫洞消失，停止生成
```

#### 与其他系统的交互关系
- 读取 `GameState.equippedRetrofit === 'wormhole'` 决定是否激活
- 按 F 进入时切换到 WormholeSpaceScene（或使用 GameScene 内嵌模式）
- DirectionArrows 扩展：装备探索器时 E 键显示虫洞方向箭头（紫色）
- 虫洞空间内的退出/碰边缘事件回到主 GameScene

#### 关键常量
| 常量名 | 值 | 用途 |
|---|---|---|
| WORMHOLE_SPAWN_MIN_INTERVAL | 90 | 最小生成间隔（秒） |
| WORMHOLE_SPAWN_MAX_INTERVAL | 180 | 最大生成间隔（秒） |
| WORMHOLE_LIFETIME_MIN | 45 | 最短存在时间（秒） |
| WORMHOLE_LIFETIME_MAX | 120 | 最长存在时间（秒） |
| WORMHOLE_DETECT_RANGE | 600 | E 键探测范围 |
| WORMHOLE_APPEAR_RANGE | 150 | 波纹出现距离 |

---

### 7. 虫洞空间 (WormholeSpaceScene)

#### 功能描述
进入虫洞后的独立空间场景。背景变暗，散布少量星球和不可见宝藏。虫洞边缘会随机收缩，碰到边缘会被弹回上次停靠的空间站。E 键探测器显示两根不同颜色探针：一根指向出口虫洞（绿色），一根指向最近宝藏（金色）。按 F 键在宝藏附近耗时探宝，或在出口虫洞处按 F 退出。

#### UI/UX 设计
- **背景**：极深暗色 (0x050510)，少量暗淡星球散布
- **进入提示**：屏幕中央 "M 打开地图"，3 秒后消失
- **虫洞边缘**：红色虚线圆环，半径逐渐收缩（速率随机变化）
- **地图**：M 键打开地图，显示虫洞边缘（红色圆环）、出口虫洞（绿色点）、宝藏位置（金色点，仅靠近后可见）
- **E 键探测**：
  - 绿色箭头指向出口虫洞
  - 金色箭头指向最近未收集宝藏
  - 两根箭头同时显示，颜色区分清晰
- **宝藏交互**：靠近宝藏（50 范围内）显示 "F 探宝"，按 F 开始 3 秒收集进度条，完成后获得金币
- **出口虫洞**：绿色双弧形（类似星门但更亮），靠近显示 "F 退出虫洞"
- **碰边缘**：飞船变淡闪烁 → 2 秒后传送回上次停靠的空间站位置

#### 数据模型
- 虫洞空间使用独立的简化物理（无引力，纯自由飞行）
- `WormholeSpaceScene.treasures`：`[{ x, y, collected, collectProgress }]`
- `WormholeSpaceScene.exitWormhole`：`{ x, y }` 出口虫洞位置
- `WormholeSpaceScene.edgeRadius`：当前边缘半径（持续收缩）
- `WormholeSpaceScene.edgeShrinkRate`：当前收缩速率（随机变化）
- `WormholeSpaceScene.edgeShrinkTimer`：速率变化计时器
- `WormholeSpaceScene.lastDockedStation`：上次停靠的空间站 ID（用于碰边缘传送）

#### 状态流转
```
进入虫洞空间 → 初始化场景
  → 玩家自由飞行探索
    → 按 E → 显示出口方向（绿）+ 宝藏方向（金）
    → 靠近宝藏 → 按 F → 3 秒收集 → 获得金币
    → 靠近出口 → 按 F → 退出虫洞 → 返回主场景
    → 碰到边缘 → 飞船闪烁 → 传送回空间站
所有宝藏收集完或时间耗尽 → 边缘加速收缩
```

#### 与其他系统的交互关系
- 从 WormholeSystem 进入
- 碰边缘退出时回到 `lastDockedStation` 对应的空间站位置
- 退出虫洞时返回 GameScene，恢复之前的星域状态
- 宝藏奖励通过 `GameState.addCredits()` 增加金币
- StarMap 需要适配虫洞空间模式（显示边缘、出口、宝藏）

#### 关键常量
| 常量名 | 值 | 用途 |
|---|---|---|
| WORMHOLE_SPACE_SIZE | 1200 | 虫洞空间世界尺寸 |
| WORMHOLE_EDGE_SHRINK_RATE_MIN | 0.3 | 边缘最小收缩速率（像素/秒） |
| WORMHOLE_EDGE_SHRINK_RATE_MAX | 1.2 | 边缘最大收缩速率（像素/秒） |
| WORMHOLE_TREASURE_COUNT | 5 | 宝藏数量 |
| WORMHOLE_TREASURE_REWARD_MIN | 15 | 宝藏最小奖励 |
| WORMHOLE_TREASURE_REWARD_MAX | 50 | 宝藏最大奖励 |
| WORMHOLE_TREASURE_COLLECT_TIME | 3 | 宝藏收集耗时（秒） |
| WORMHOLE_TREASURE_DETECT_RANGE | 50 | 宝藏可交互距离 |

---

### 8. 货船物流系统 (CargoOrderSystem)

#### 功能描述
装备货船改装件后，可在空间站接受货运订单。订单指定一个目标星球（可跨星域），玩家需要将货物运送到目标星球并入轨完成交付。货物越大速度越慢但奖金越高，完成耗时越短奖金越多。

#### UI/UX 设计（订单子菜单）
- **标题**："货运订单"
- **当前订单**：如果已有激活订单，显示订单详情（目标、货物大小、已用时间、预计奖金）
- **可用订单列表**：3 个随机生成的订单供选择
  - 每行显示：目标名称 + 星域 + 货物大小 + 基础奖金
  - 选中时显示详细说明："目标: [星球名] | 货物: [大/中/小] | 基础奖金: [X] 金币 | 预计速度惩罚: -XX%"
- **无订单时**：显示 "暂无可用订单" 或 "需要货船改装"
- **HUD 显示**：接受订单后，右上角显示 "订单: [目标名] | 货物: [大小] | [计时器]"

#### 数据模型
- `CargoOrderSystem.availableOrders`：可用订单列表 `[{ id, targetBodyId, targetRegion, cargoSize, baseReward, targetName }]`
- `CargoOrderSystem.activeOrder`：当前激活订单（null 或订单对象 + startTime）
- `CargoOrderSystem.orderRefreshTimer`：订单列表刷新计时器
- `GameState.activeOrder`：当前订单数据
- `GameState.completedOrders`：已完成订单数

#### 订单生成规则
- 每次打开空间站时刷新 3 个可用订单
- 目标星球从所有星域的行星/遗迹中随机选取（排除当前星域的空间站）
- 货物大小随机：小（40%）、中（35%）、大（25%）
- 基础奖金：小=30、中=60、大=100

#### 速度惩罚
- 装备货船且有激活订单时，飞船最大速度乘以货物对应惩罚系数
- 小货物：0.95（几乎无影响）
- 中货物：0.80（明显减速）
- 大货物：0.60（大幅减速）

#### 奖金计算
```
最终奖金 = baseReward * timeBonus
timeBonus = min(CARGO_TIME_BONUS_MAX, 1 + (CARGO_TIME_BONUS_DECAY - elapsedSeconds) / CARGO_TIME_BONUS_DECAY)
如果 elapsedSeconds > CARGO_TIME_BONUS_DECAY，则 timeBonus = 1.0
```
即：120 秒内完成有额外奖金，越快越多，最高 2 倍。

#### 状态流转
```
装备货船 → 空间站打开订单菜单
  → 选择订单 → 确认接受
    → HUD 显示订单信息
    → 飞往目标星域
    → 入轨目标星球 → 自动检测完成
    → 奖金结算 → 计入金币
  → 取消订单（空间站内可取消）
```

#### 与其他系统的交互关系
- 读取 `GameState.equippedRetrofit === 'cargo'` 决定是否激活
- OrbitalSwitch 读取 `GameState.activeOrder` 应用速度惩罚
- 交付判定：当玩家入轨目标星球且 `currentRegion === targetRegion` 时自动完成
- 完成后调用 `GameState.addCredits(finalReward)`
- 跨星域订单需要玩家通过星轨跳跃到目标星域

#### 关键常量
| 常量名 | 值 | 用途 |
|---|---|---|
| CARGO_SIZE_SMALL | 1 | 小货物 ID |
| CARGO_SIZE_MEDIUM | 2 | 中货物 ID |
| CARGO_SIZE_LARGE | 3 | 大货物 ID |
| CARGO_SPEED_PENALTY_SMALL | 0.95 | 小货物速度惩罚 |
| CARGO_SPEED_PENALTY_MEDIUM | 0.80 | 中货物速度惩罚 |
| CARGO_SPEED_PENALTY_LARGE | 0.60 | 大货物速度惩罚 |
| CARGO_REWARD_BASE_SMALL | 30 | 小货物基础奖金 |
| CARGO_REWARD_BASE_MEDIUM | 60 | 中货物基础奖金 |
| CARGO_REWARD_BASE_LARGE | 100 | 大货物基础奖金 |
| CARGO_TIME_BONUS_MAX | 2.0 | 最大时间奖金倍率 |
| CARGO_TIME_BONUS_DECAY | 120 | 奖金衰减时间（秒） |
