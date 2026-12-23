# 第三方组件与许可声明 · Third-Party Notices

《晴雨之间 · Between Sun & Rain》的源代码与原创内容以 [MIT License](LICENSE) 发布。本文件列出随仓库分发或仅用于开发的第三方组件、相应许可与署名。各组件仍归其作者所有并遵循各自许可；本项目不对其重新授权。

## 一、随站点分发

### Three.js 0.170.0 — MIT

- **版权**：Copyright © 2010-2024 three.js authors（three.js authors）
- **许可**：MIT
- **仓库内文件**：`vendor/three.module.min.js`、`vendor/addons/geometries/RoundedBoxGeometry.js`
- **用途**：WebGL 渲染器、场景图、几何体、灯光与材质；`RoundedBoxGeometry` 来自 Three.js 的 addons，用于圆角几何体。
- **来源**：<https://threejs.org/> · <https://github.com/mrdoob/three.js>

仓库内 `vendor/three.module.min.js` 的开头保留了 `Copyright 2010-2024 Three.js Authors` 与 `SPDX-License-Identifier: MIT` 声明，`vendor/addons/geometries/RoundedBoxGeometry.js` 随附于 Three.js 示例目录。以下为 Three.js 的 MIT 许可原文：

```text
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### LXGW WenKai（霞鹜文楷）— SIL Open Font License 1.1

- **版权**：© LXGW
- **许可**：SIL Open Font License, Version 1.1（SIL OFL 1.1）
- **仓库内文件**：`assets/fonts/lxgw-wenkai/lxgw-wenkai-regular.woff2`、`lxgw-wenkai-bold.woff2`（按项目用字裁出的 400 / 700 两档 woff2 子集），以及 `assets/fonts/LICENSE-lxgw-wenkai.txt`
- **用途**：中文正文、标题与界面字；`world.js` 的 CanvasTexture 招牌文字也使用该字体。
- **来源**：LXGW WenKai（霞鹜文楷）项目；完整字体文件来自 npm 包 `@fontsource/lxgw-wenkai`（5.3.1，取其 500 / 700 外观字重），OFL 原文来自 `lxgw-wenkai-webfont`（1.7.0）。
- **许可原文**：[`assets/fonts/LICENSE-lxgw-wenkai.txt`](assets/fonts/LICENSE-lxgw-wenkai.txt)

字体文件由 `tools/build_fonts.py` 按项目实际用字，使用 fontTools 对完整字体做子集化（不改字形轮廓；未修改保留名称声明），把 500 字重用作正文、700 字重用作粗体，再写入 `css/fonts.css`。按 OFL 1.1，字体可随软件一起分发，但不得单独出售字体本身，且须保留版权与许可声明。

### Cormorant Garamond — SIL Open Font License 1.1

- **版权**：© Christian Thalmann / Catharsis Fonts（许可原文署名：Copyright 2015 The Cormorant Project Authors）
- **许可**：SIL Open Font License, Version 1.1（SIL OFL 1.1）
- **仓库内文件**：`assets/fonts/cormorant-garamond/cormorant-garamond-latin-wght-normal.woff2`、`cormorant-garamond-latin-wght-italic.woff2`，以及 `assets/fonts/LICENSE-cormorant-garamond.txt`
- **用途**：英文标题与装饰性拉丁字母。
- **来源**：Cormorant Garamond；字体文件与许可原文来自 npm 包 `@fontsource-variable/cormorant-garamond`（5.3.1）。
- **许可原文**：[`assets/fonts/LICENSE-cormorant-garamond.txt`](assets/fonts/LICENSE-cormorant-garamond.txt)

> 开发依赖中列出的 `lxgw-wenkai-webfont`、`@fontsource/lxgw-wenkai` 与 `@fontsource-variable/cormorant-garamond` 仅作为字体子集的构建来源，不参与运行时加载；这些字体同样遵循上游的 SIL OFL 1.1。

## 二、仅用于开发与构建的依赖

以下依赖不参与网页运行，也不会被 `start-game` 脚本加载；仅在测试或重新生成资源时需要。

| 组件 | 许可 | 用途与说明 |
|---|---|---|
| **playwright-core** 1.66.1 | Apache-2.0 | 列于 `package.json` 的 devDependencies；仅用于通过本机 Edge / Chromium 运行 `tools/smoke-test.mjs` 冒烟测试（可由 `EDGE_PATH` 指定浏览器）。许可证字段见该包的 `package.json`。 |
| **lameenc** 1.9.0 | LGPL-3.0-or-later | Python 包，仅由 `tools/generate_audio.py` 在生成 MP3 时导入；不随站点运行分发。使用者通过 pip 在本地安装（`.local/` 与 `node_modules/` 均被 `.gitignore` 忽略，不随仓库分发）。 |
| **numpy** | BSD-3-Clause | Python 包，仅由 `tools/generate_audio.py` 用于音频合成与数组处理；使用者通过 pip 在本地安装。 |
| **fonttools** 4.69.1 | MIT | Python 包，仅由 `tools/build_fonts.py` 在生成 woff2 子集时使用；不随站点运行分发。 |
| **brotli** 1.2.1（Python 包） | MIT | Python 包，fontTools 写出 woff2 压缩需要的 Brotli 绑定；仅构建时使用。 |
| **three**（npm 包）0.170.0 | MIT | 开发依赖，对应 `vendor/` 中的本地运行时副本；亦供测试与工具使用。 |
| **lxgw-wenkai-webfont** 1.7.0、**@fontsource-variable/cormorant-garamond** 5.3.1、**@fontsource/lxgw-wenkai** 5.3.1 | SIL OFL 1.1 | 字体来源包，仅 `tools/build_fonts.py` 使用；最终加载的是 `assets/fonts/` 下的 woff2 子集，许可原文见上一节。 |

> 许可证名称按本仓库 `package.json` / `pnpm-lock.yaml` 与实际安装包的元数据（package.json 的 `license` 字段、Python 分发包的 `METADATA` 及其 LICENSE 文件）核对。lameenc 1.9.0 的元数据为 `License-Expression: LGPL-3.0-or-later`，并非 LGPL-2.1。

## 三、本项目原创内容

除上述第三方组件外，本仓库的其余内容均为本项目原创，并同样按 MIT License 发布（见 [LICENSE](LICENSE)）：

- **声音**：`assets/audio/` 下的 7 首背景音乐、9 条环境声与 6 个小音效全部由 `tools/generate_audio.py` 使用 numpy 合成的波形生成，经 lameenc 编码；**没有采样，没有第三方录音或版权曲库**。曲目清单见 `assets/audio/manifest.json`。
- **3D 与美术**：晴雨小镇的全部 3D 建筑、道路、植被、家具、角色模型与动作、天空与海面着色器、雨滴与涟漪、粒子与灯光均为仓库内代码程序化生成。
- **UI 与图形**：界面、CSS、内联 SVG 人物立绘、图标、CanvasTexture 招牌与画稿，以及 `docs/screenshots/` 的小镇截图均为本项目原创产出。
- **文字**：人物、地点、待办、对白、公告、更新日志与文档均为本项目原创文本。

如你发现署名或来源有遗漏，欢迎在仓库中提出。
