# 架构说明 · Architecture

一页读懂《晴雨之间》的运行方式。这里只描述已经实现的代码，目标读者是第一次打开这个仓库的开发者。

## 全貌

纯静态、零构建的 WebGL 游戏：浏览器加载 `index.html` → `js/main.js` 启动 → 一个 `Game` 实例负责游戏规则与帧循环，`SkySystem`、`world`、`AudioEngine`、`GameUI` 分担天空、场景、声音和界面。所有可读内容（角色、待办、台词、地点、公告、更新日志）集中在 `js/content.js`，规则代码不内置文案。

```
index.html
  └─ js/main.js                     启动：audio.init → 字体 → new Game → new GameUI → landing → run()
       ├─ js/game.js                Game：状态机、时钟、移动、交互、存档、昼夜
       │    ├─ js/world.js          buildWorld(scene)：3D 小镇、碰撞、海面/雨湿
       │    ├─ js/sky.js            SkySystem：天光关键帧、天气混合、云雨星月
       │    ├─ js/characters.js     createHuman / updateHumanRig：2D 立绘纸片人 Sprite rig
       │    ├─ js/character-art.js  全身立绘 SVG：睁眼/眨眼/步态 A/B 四帧贴图缓存
       │    ├─ js/content.js        纯数据与查表函数（被几乎所有模块引用）
       │    └─ js/audio.js          AudioEngine：BGM / 环境声 / 音效
       ├─ js/ui.js                  GameUI：HUD、对话、活动卡、手账、弹窗、小地图
       │    └─ js/art.js            内联 SVG 立绘与图标
       └─ js/audio-gallery.js       audio.html 专用：试听室（读 audio manifest、画进度条）
```

## 模块职责

| 文件 | 职责 | 关键导出 / 入口 |
|---|---|---|
| `index.html` | 页面骨架：加载屏、标题屏、HUD、对话/活动/结算/弹窗层；import map 把 `three` 指向 `vendor/three.module.min.js` | DOM id、`<script type="module" src="js/main.js">` |
| `js/main.js` | 启动顺序：音频初始化 → 等字体 → 构造 `Game` 与 `GameUI` → 进入标题屏 → 隐藏加载屏；解析可选的 `?autostart=…` 调试参数 | `boot()`；设置 `window.__qingyuReady` 与失败时的 `window.__qingyuBootError` |
| `js/content.js` | 唯一的内容源：`CHARACTERS`、`TASKS`、`STATIONS`、`ZONES` / `LANE_ZONE`、`NPCS`、`COMPANION_SPOTS` / `DIALOGUE`、`ANNOUNCEMENTS`、`CHANGELOG`；以及 `locateZone()`、`getCompanionMoment()`、`getDayPhase()`、`getSkyDescriptor()` 等查表函数 | 无副作用，可直接在 Node 或测试中导入 |
| `js/game.js` | 游戏规则：每位主角的 `state`、时钟（2.4 游戏分钟 / 秒）、天气轮换、输入与位移、碰撞、精力、交互查找、待办/休息/对话、每日结算 → 次日、自动存档 | `class Game`；`window.__qingyu` 调试句柄 |
| `js/world.js` | 用代码搭出整座小镇（建筑、道路、植被、角色站台、灯、水塘、海、灯塔……）；导出碰撞查询与场景更新 | `buildWorld(scene)` → `{ canStand, groundHeightAt, onPierDeck, update, seaUniforms, … }` |
| `js/sky.js` | 天光/天气数据与渲染：11 个时间关键帧插值、`mix.{clear,cloudy,rain}` 权重、夜空穹顶着色器、3D 云、InstancedMesh 雨条与涟漪、星空月亮；驱动海面 uniform | `class SkySystem`：`setWeather(type, instant)`、`update(dt, elapsed, hours, focus)` → `env` |
| `js/audio.js` | 读取 `assets/audio/manifest.json`；维护 BGM / 环境声 / 音效的 HTMLAudio 池；按地点、时间、天气计算目标音量并逐帧平滑；试听时 duck；静音与音量 | `class AudioEngine`：`init()`、`start(zone)`、`setScene()`、`updateEnvironment()`、`update(dt)`、`playSfx()` |
| `js/ui.js` | 所有 DOM 交互：标题屏角色卡、HUD 缓存刷新、任务列表、对话打字机、活动卡进度、结算、手账/公告/更新/设置/气象/原声带弹窗、Canvas 小地图 | `class GameUI`，由 `Game.attachUI(ui)` 注入 |
| `js/art.js` | 内联 SVG：图标表（`icon()`）、两位主角与 NPC 的立绘（`portraitSVG()`）；不加载位图 | 被 `ui.js`、`audio-gallery.js` 引用 |
| `js/characters.js` | 把 `character-art.js` 生成的透明底全身立绘放进始终面向镜头的 Sprite（2.5D billboard）；脚下椭圆投影，`updateHumanRig()` 驱动呼吸、眨眼、两帧步态与纸片轻摆 | `createHuman(id)`、`updateHumanRig(rig, opts)`、`attachNameTag()` |
| `js/character-art.js` | 按角色配色分层绘制 SVG 全身立绘，光栅化成睁眼 / 闭眼 / 步态 A / 步态 B 四帧 CanvasTexture 并按角色缓存，无外部图片素材 | `fullBodySVG()`、`getCharacterArt()` |
| `js/audio-gallery.js` | `audio.html` 的试听室：从 manifest 渲染卡片与播放器，管理播放互斥、进度拖动与小音效试听 | 设置 `window.__soundtrackReady` |
| `css/*.css` | `main.css` 标题屏、`game.css` HUD 与弹窗、`audio.css` 试听室、`fonts.css` 由构建脚本生成的 `@font-face` 子集 | — |
| `tools/*` | `serve.mjs` 零依赖静态服务器（Range）；`generate_audio.py` 合成声音并写 manifest；`build_fonts.py` 生成字体子集与 `css/fonts.css`；`smoke-test.mjs` 冒烟测试 | 见 README 的「开发脚本」 |
| `vendor/` | Three.js 0.170.0 的 `three.module.min.js` 与 `addons/geometries/RoundedBoxGeometry.js` | 无 CDN、无打包 |

## 启动与标题屏

`main.js` 先 `await audio.init()`（只读 manifest、创建静音 Audio 池，不播放），然后等文楷字体就绪（带超时），再 `new Game({ canvas, audio })`：构造 `WebGLRenderer`、`buildWorld(scene)`、`SkySystem`，为每个 NPC 创建 2D 立绘 Sprite；接着 `new GameUI(game)` 并 `game.attachUI(ui)`，进入 `mode = 'menu'`。此时每一帧都是“标题屏镜头”：`sky.update()` 与 `world.update()` 仍会运行，但 `state` 为 `null`。`game.getSaveSummaries()` 读两位主角的存档，`ui.enterLanding()` 画出角色卡与“继续 / 开始”按钮。

点击「开始 / 继续」→ `startCharacter(id, { fresh })`：若 `fresh` 或无存档则 `_createState(id)`，否则 `_loadSave(id)`；在点击手势内调用 `audio.start()` 以符合浏览器自动播放策略；淡出后 `_applyState()`，然后淡入。

## 每一帧（game.js → frame）

1. `dt = min(实际间隔, 0.05)`；标题屏分支只更新天空、世界、菜单镜头并渲染。
2. 游玩分支：`blocked = ui.isBlocking() || _busy || _dayEnding`。对话框、活动卡、手账/设置弹窗、结算层、场景转场期间，**小镇时钟与精力消耗冻结**。
3. `_advanceClock(dt)`：`hours += dt × 2.4 / 60`，`weatherRemaining -= dt × 2.4`；归零时 `_changeWeather()`：取 `nextWeather`、重新抽取再下一场、重置剩余时长、`sky.setWeather(next)`（非瞬时，由 `SkySystem` 平滑过渡）、提示并保存。`_updatePlayerEnergy(dt)`：移动时按主角消耗，静止时缓慢恢复（知夏恢复得更少）。
4. `_updatePlayer(dt)`：把键盘（`WASD` / 方向键 / Shift）与轮盘向量合并、归一化；按 `CHARACTERS` 的步行/小跑速度计算目标速度（知夏低精力 ×0.84，栈道甲板 ×0.95）；X、Z 分轴尝试移动，只有 `world.canStand(nx, nz, 0.32)` 通过才落位；更新朝向与 `updateHumanRig()`。
5. `_syncZone()`：`locateZone(x, z)` → 更新 `audio.setScene(zone.bgm)`、HUD 地名与进入区域横幅。
6. `_updateCompanionTransform()`：用 `getCompanionMoment(roleId, hours)` 把她放到当前时段的 `COMPANION_SPOTS`，用插值平滑移动。
7. `sky.update(dt, elapsed, hours, focus)` → `env`；`world.update(dt, elapsed, { hours, night: env.lampOn, rainAmount: env.rainAmount })`；`audio.updateEnvironment(...)` 与 `audio.update(dt)`。
8. `_updateCamera()`、`_updateWaypoint()`、`_findInteraction()`（每帧重算最近互动对象）→ 刷新交互提示；约每 0.115 秒刷新 HUD 与小地图；未阻塞时约每 8 秒 `saveGame()`；最后 `renderer.render()`。

## 天空、天气与场景的耦合

- `sky.js` 的 `KEY_DEFS` 在 0:00、4:48、6:09、7:48、10:30、14:30、16:12、18:00、19:12、21:00、24:00 给出整套色彩/光照关键帧；`sampleTime(hours)` 在相邻关键帧之间做 smoothstep 插值。
- 天气是一个 3 元权重 `mix = { clear, cloudy, rain }`，`setWeather()` 只改 `target`；`update()` 以 `k = 1 − exp(−dt / 5.2)` 逐帧逼近并归一化（约几秒完成换天）。`_computeEnv(hours)` 再把时间基准与天气混合为 `env`：天空色、日光、雾、曝光、星月、云因子、雨量、`nightness`、`lampOn` 等。
- `SkySystem` 自己绘制天空穹顶（GLSL：渐变、太阳、月牙、星星、高空云）、3D 云、雨条与涟漪；把海面的四个颜色、夜色与雨量写入 `world.seaUniforms`。`world.update()` 用 `night` 点亮窗、灯与灯塔光束，用 `rainAmount` 调湿地面材质、水洼透明度与花瓣；`game.js` 把 `rainAmount` 与 `nightness` 交给 `AudioEngine`，决定雨声、鸟鸣、虫鸣与环境声的相对音量。

进入游戏时天气按 `_pickNextWeather()` 在晴/阴/雨之间加权抽取，且新天气不会与上一场相同；`_weatherDuration()` 给雨天 30–58、阴天 38–72、晴天 48–86 游戏分钟。HUD 上显示的“下一场天气”即 `state.nextWeather` 与 `weatherRemaining`。

## 交互与一天

- **查找**：`_findInteraction()` 扫描所有 `STATIONS`（跳过 NPC 占位站）、六位 NPC 和 `getCompanionMoment()` 给出的另一女主。距离 ≤ `reach` 才算候选；若是当前主角未完成的待办站点则优先标为 `task`；否则 `REST_ACTIONS` 里的站点为 `rest`（门廊为 `home`）。候选按 `dist / reach` 归一化后取最近的一个。
- **派发**：`performInteraction()`（`E`、`Enter` 或移动端互动按钮）→ 待办打开活动卡（`ui.openActivity`，进度结束后 `_completeTask`）→ NPC 对话（当天第一次带选项与效果，之后是重复台词）→ 另一女主（`s.companionDay !== s.day` 时播放时段专属对话，选择后 `companionDay = s.day`、加默契/精力、写入 `memories`）→ 休息点（加精力并推进若干分钟）→ 门廊（`_homeDoor`：看手账 / 结束今天 / 再等等）。
- **结果**：`_completeTask()` 标记 `tasks[id]`、应用 `effect`（精力、默契、物品）、在全部完成时一次性加默契并写一条记忆；`saveGame()` + HUD 刷新。`REST_ACTIONS` 与任务都来自 `content.js`。
- **结束一天**：`endDay()` 计算完成数、抽取 `_pendingNextWeather`，`ui.showSummary()` → 点击按钮 → `beginNextDay()`：`day+1`、`hours=7.4`、精力回到起点、`tasks/talkedToday` 清空、`companionDay=0`、应用新天气并回到出发位置。`memories`、`bond`、`items` 累计保留。`_relationLabel()` 用 `bond` 计算手账关系称谓（1 + floor(bond/6)，上限 5 级；6 心显示按 `round(bond/2)`）。

## 音频路径

`manifest.json` 的 `tracks`（7）、`ambience`（9）、`sfx`（6）在 `AudioEngine.init()` 时被建为三个 `Map` 的音频元素（BGM 与环境声 `loop = true`，初始音量为 0）。

- `setScene(zoneId)` 只改 `zone`；区域的 `bgm` 取自 `ZONES`（`lane` 为 `plaza`）。
- `_targets()` 每帧计算：BGM 目标 = `0.6 × master × music × (duck?0.24:1) × (1 − rain×0.12)`；环境声按 `AMB_BASE[zone]` 的基准系数乘以时段/天气系数（`birds × day × (1−rain)`，夜晚户外且少雨时加 `night` 虫鸣，`rain` 随雨量线性加入）；`update(dt)` 用 `1 − exp(−dt×1.8)` 平滑到目标音量，淡到接近零才 `pause()`，避免爆音。
- `playSfx(name)` 克隆模板播放，不走循环；`setMuted()` / `toggleMute()` 通过目标音量归零实现静音；`setDucked(true)` 用于打开游戏内试听面板时让游戏声退到 24%。音量值来自 `Game.settings`（`master / music / ambient / sfx`）。
- `audio.start()` 必须在用户手势里调用一次（`startCharacter()` 已处理）。标题屏不主动播放 BGM。

## 存档与设置

| `localStorage` 键 | 内容 | 写入时机 |
|---|---|---|
| `qingyu-save-v1:zhixia`、`qingyu-save-v1:wanqing` | `version:1` 的整份主角 `state`（天数、时刻、天气与下一场、精力、待办、默契、记忆、物品、对话记录、位置、天气混合 `weatherMix`、`savedAt`） | 约每 8 秒；任务完成、天气变化、每日切换、跳过时间、切后台、`beforeunload`、对话选择等 |
| `qingyu-settings-v1` | `master / music / ambient / sfx / reduceMotion / showHints` | 每次调整设置 |
| `qingyu-last-character` | 上次选择的主角 id | 选择角色 / 进入游戏 |

`_loadSave(id)` 先要求 `characterId` 一致且有 `day`，再与新生成的默认状态合并（数组字段兜底），若存档位置已被阻挡则回到起始点，若 `nextWeather` 缺失或等于当前天气则重抽。`getSaveSummaries()` 只取标题屏需要的 day / hours / energy / bond / memories 数量。没有后端，也没有导入/导出。

## 自动化与测试入口

- `window.__qingyu`（由 `Game._installDebug()` 注册）：`state`、`start(id)`、`teleport(x,z)`、`placeNear(targetId)`、`setTime(hours)`、`setWeather(weather, {instant})`、`skipMinutes(n)`、`nearest()`、`interact()`、`completeTask(taskId)`、`finishAllTasks()`、`endDay()`、`nextDay()`、`menu()`、`snapshot()`。
- 启动参数：`?autostart=zhixia|wanqing&hour=17.8&weather=rain&x=…&z=…&skip=…&fresh=0`；`fresh` 不为 `0` 时忽略存档从第 1 天开始。
- 就绪标记：`window.__qingyuReady`（游戏启动完毕）、`window.__qingyuBootError`（启动失败的堆栈）、`window.__soundtrackReady`（试听室渲染完毕）。
- `tools/smoke-test.mjs` 用 Playwright Core 驱动本机 Edge / Chromium 做冒烟检查（`npm test`）；浏览器路径可由 `EDGE_PATH` 覆盖。调试对象与 URL 参数还可用来直接跳到某个天气/时刻复现问题。

## 改内容时先看哪里

- 改台词、待办、地点、公告、版本日志 → `js/content.js`。待办还要能对应 `STATIONS` 的一个站点并在 3D 世界里存在；新任务 id 需要补 `game.js` 的 `TASK_ICON` 映射。
- 改文案/文档后重建字体 → `python tools/build_fonts.py`（需先 `npm install`）；它会扫描 HTML、JS、CSS、工具与 README / CHANGELOG / ANNOUNCEMENTS 的用字。
- 改 MP3 → `python tools/generate_audio.py`（可只传要重建的音轨名）；改动曲目元数据时同时维护 `BGM_META` / `AMB_META` / `SFX_META`，manifest 会自动重写。
- 改布局与样式 → `css/main.css`（标题屏）、`css/game.css`（HUD、弹窗、触屏）、`css/audio.css`（试听室）；不要直接改 `css/fonts.css`，它由字体脚本生成。
- 发布 → 纯静态文件即可（`.nojekyll` 用于 GitHub Pages）；不需要服务端。
