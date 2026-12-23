# 更新日志 · CHANGELOG

《晴雨之间 · Between Sun & Rain》的版本记录。游戏内「更新 → 更新日志」读取的是 [`js/content.js`](js/content.js) 中的 `CHANGELOG`；本页与之同步，并补充一部分工程与发布信息。

## v1.0.0 · 晴雨开镇 · 2026-12-23

**首个正式版本**

> 一座会呼吸、会变天、会下雨的小镇，和两个认真生活的人。

### 世界与画面

- 7 种天空景象：晴天、阴天、雨天、黎明、夕阳、黄昏、黑夜
- 6 个时段 × 3 种天气的实时组合与平滑过渡，天气每约 30–86 游戏分钟随机更替
- 3D 小镇：晴雨小筑、风铃公园、晨星创意、朝露菜场、晴日超市、听海栈道、晴雨广场（花钟）与梧桐小路
- InstancedMesh 立体雨滴、溅水涟漪、湿润地面和动态积水；3D 云层、星空、月亮、海面波浪与海上灯塔

### 玩法与角色

- 两位可选主角：公司上班族林知夏、家庭主妇苏晚晴；各 5 项专属今日待办
- 知夏会疲惫：低精力时动作更慢、姿态更放松；喝茶、海边与晚晴的陪伴都能充电
- 6 位可互动 NPC + 另一位女主角的时段日程、每日专属心动对话和“心动手账”
- WASD / 方向键移动、Shift 小跑、E 互动；手机端方向轮盘 + 互动按钮
- 自动存档（每位主角独立档位）、回家结束今天、今日结算与次日清晨、完整手账

### 声音与界面

- 7 首原创舒缓配乐：七处场景各有主题曲（晴雨广场、风铃公园、晨星创意、朝露菜场、晴日超市、听海栈道、晴雨小筑；梧桐小路沿用广场主题曲）
- 9 条原创环境声轨：雨声、鸟鸣、海浪、菜场、办公室、超市、家、夜晚虫鸣等，随地点、时间与天气实时混合
- 6 个原创界面 / 任务音效；独立「原声带试听室」页面，支持逐曲试听与进度拖动；游戏内也提供同源的原声带面板
- 响应式 HUD、天气卡、待办手账、小地图、公告栏、更新日志、设置与无障碍选项（减少动态效果、显示提示）

### 工程与发布（本页补充）

- **零构建的静态站点**：原生 ES modules 与 import map；Three.js 0.170.0 及 `RoundedBoxGeometry` 本地化在 `vendor/`，运行时不依赖 CDN；没有打包步骤。
- **程序化美术**：3D 小镇、角色、CanvasTexture 招牌、海面与天空着色器均由代码生成；人物立绘与图标是内联 SVG，没有位图角色素材。
- **原创声音管线**：`tools/generate_audio.py` 用 numpy 合成 7 首 BGM、9 条环境声、6 个音效，经 lameenc 编码为 MP3，并写出 `assets/audio/manifest.json`；没有采样，没有第三方录音。
- **自托管字体**：`tools/build_fonts.py` 按项目实际用字从 LXGW WenKai 与 Cormorant Garamond 复制 woff2 子集并重写 `css/fonts.css`；许可原文保存在 `assets/fonts/`。
- **存档与设置**：`localStorage` 约每 8 秒自动保存，并在任务完成、天气变化、结束一天、切到后台与离开页面时补充保存；键为 `qingyu-save-v1:zhixia` / `qingyu-save-v1:wanqing`，设置为 `qingyu-settings-v1`，上次选择为 `qingyu-last-character`。
- **本地启动**：`tools/serve.mjs` 是零第三方依赖的静态服务器（支持 HEAD / Range）；新增 `start-game.bat`（Windows，Node 优先、Python 备选）与 `start-game.sh`（macOS / Linux）。
- **调试与自动化接口**：`window.__qingyu` 调试对象（传送、设时间、设天气、完成任务、快进等）与 URL 参数（`?autostart=zhixia&hour=17.8&weather=rain`）可用于预览和自动化；`window.__qingyuReady` 表示启动完成。
- **质量保障**：新增 `tools/smoke-test.mjs`（Playwright Core + 本机 Edge / Chromium，`npm test`，可用 `EDGE_PATH` 覆盖浏览器路径），并配套说明测试运行方式。
- **发布与文档**：新增中文 README、开镇公告、架构说明（`docs/ARCHITECTURE.md`）、MIT 许可与第三方许可声明；`.nojekyll` 便于 GitHub Pages 原样发布静态文件。

### 说明

- v1.0.0 是纯前端、单机的第一版：无服务器后端，存档只保存在当前浏览器，仅提供中文界面，不含多语言、剧情分支或多结局；触屏端提供方向轮盘与互动按钮，没有键盘快捷键。
- 试听室提供在线试听与进度拖动，不提供音频下载；全部音频文件位于 `assets/audio/`。

---

更早的版本：无。v1.0.0 是首个公开版本。
