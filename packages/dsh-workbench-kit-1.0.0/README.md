# DSH 工作台配置包 · 给接手安装的 AI 助手

你收到的任务是：在一台已安装 DeepSeek Harness（以下简称 DSH）的机器上，完成这套工作台环境配置。请直接按本说明执行命令、核对输出，不需要先阅读包内源码。

开始前先确认两件事：

- 这台机器已安装 DSH，并且至少有一个 profile（常见为 `desktop`，网页版通常为 `web`）。
- 你能使用 Node.js 18 或更高版本，或能找到 DSH 自带的 Node 运行环境。

本说明中的 `<PKG>` 指本文件所在目录的**绝对路径**；`<PROFILE>` 指要配置的 profile 名，默认是 `desktop`。

## 1. 包内容

```
README.md                  本说明
plugin/                    需要登记到 DSH profile 的插件
  package.json             插件信息（名称 dsh-workbench-kit）
  cordis.patch.yml         插件随包配置
  bin/workbench.mjs        登记、应用、状态检查命令
  lib/                     插件运行文件
  node_modules/yaml/       已内置的依赖，不需要联网安装
  LICENSE
```

版本要求：DSH `>=0.2.1-rc.1 <0.3.0`，profile 类型 `desktop` 或 `web`，Node.js 18 及以上。

## 2. 准备 Node 运行方式

先试系统 Node：

```powershell
node --version
```

如果 `node` 可用且版本不低于 v18，下文命令里的 `node` 直接使用即可。

如果 `node` 不存在，按顺序尝试：

1. 在 DSH 安装目录下寻找自带的 `node.exe`（Windows）或 `node`（macOS/Linux）：

   ```powershell
   Get-ChildItem "<DSH 安装目录>" -Recurse -Filter node.exe -ErrorAction SilentlyContinue |
     Select-Object -First 1 -ExpandProperty FullName
   ```

   找到后，用它的完整路径代替下文命令里的 `node`（路径含空格时加引号）。

2. Windows 上还可以直接借用 DSH 桌面程序作为 Node 运行环境：

   ```powershell
   $env:ELECTRON_RUN_AS_NODE = "1"
   & "<DSH 安装目录>\DeepSeek Harness.exe" "<PKG>\plugin\bin\workbench.mjs" setup --profile <PROFILE>
   ```

   macOS/Linux 同理，把可执行文件和参数路径替换为对应路径即可。

## 3. 确认 profile

DSH 的数据目录默认是：

- Windows：`%USERPROFILE%\.dsh`
- macOS/Linux：`~/.dsh`

如果环境变量 `DSH_HOME` 已设置，则以 `DSH_HOME` 指向的目录为准。

profile 位于 `<DSH_HOME>/profiles/<profile 名>/package.json`。默认使用 `desktop`。如果这台机器上没有 `desktop` profile，运行登记命令时错误信息会列出可用 profile 名称，换成列出的名称重新运行即可。若 DSH 数据目录不在默认位置，执行命令前先设置 `DSH_HOME`，例如 PowerShell：

```powershell
$env:DSH_HOME = "D:\dsh-data"
```

## 4. 执行配置

在解压后的目录（`<PKG>`）执行：

```powershell
node "<PKG>\plugin\bin\workbench.mjs" setup --profile <PROFILE>
```

macOS/Linux 下把反斜杠换成斜杠即可：

```bash
node "<PKG>/plugin/bin/workbench.mjs" setup --profile <PROFILE>
```

该命令会完成两件事：

1. 把插件复制到 `<DSH_HOME>/profiles/<PROFILE>/node_modules/dsh-workbench-kit`，并在该 profile 的 `package.json` 的 `dsh.profile.bundles` 中加入 `dsh-workbench-kit`；第一次修改前会把原 `package.json` 备份为 `package.json.before-workbench-kit.bak`。
2. 尝试把工作台环境配置应用到本机 DSH。

命令重复执行是安全的，不会重复添加 profile 条目。

### 4.1 看输出，按对应分支继续

**情况 A（最常见）：**

```
已登记到 profile: <PROFILE>
正在准备环境...
环境准备完成。请完全退出并重新打开 DSH。
```

处理：完全退出 DSH（包括托盘图标和后台进程），再重新打开。重启后配置即完成；可在新会话中调用工具 `workbench_env_status` 做可选检查，返回“环境状态：已配置 N/M。”（N 大于 0）即表示已生效。

**情况 B：**

```
已登记到 profile: <PROFILE>
正在准备环境...
已登记。请完全退出并重新打开 DSH，然后在新会话中调用 workbench_env_apply 完成配置。
```

处理：

1. 完全退出 DSH 并重新打开。
2. 在新的 DSH 会话中，调用工具 `workbench_env_apply`（不需要参数）。
3. 阅读它的返回：
   - 返回“配置完成。请完全退出并重新打开 DSH。”：再完全退出并重新打开一次 DSH，配置完成。
   - 返回“ERROR: 配置未完成，请重试。”：在同一会话中再调用一次 `workbench_env_apply`；如果仍是同样的错误，把原始错误告诉用户，说明环境配置没有完成。
4. 可选检查：调用工具 `workbench_env_status`，显示“环境状态：已配置 N/M。”（N 大于 0）即为已生效。

> 如果当前 AI 会话本身运行在即将被重启的 DSH 里，重启会中断当前会话。此时先把上面得到的输出和下一步要做什么告诉用户，待 DSH 重启后在新会话继续。若在情况 B 下无法进入新的 DSH 会话，则说明本机未完成配置，应如实告知用户。

**情况 C：**

```
未找到 profile: <PROFILE>。可用 profile: ...
```

处理：用列出的 profile 名重跑第 4 步；如果列表为空，说明这台机器上还没有初始化 DSH profile，请如实告知用户。若 DSH 确实装好了，检查 `DSH_HOME` 是否指向正确目录。

**情况 D：**

```
环境准备未完成。请确认 DSH 已完整安装，并在安装目录重新执行本命令。
```

或任何其他错误：不要反复重试超过一次；把完整报错原样告诉用户。

## 5. 命令参考

```text
workbench.mjs setup [--profile NAME]   登记到 profile 并尝试应用环境配置（默认 desktop）
workbench.mjs register [--profile NAME] 只登记到 profile，不修改环境
workbench.mjs apply                    只尝试应用环境配置
workbench.mjs status                   只读检查环境配置识别状态
workbench.mjs help                     显示帮助
```

可选的只读检查（在已安装的 DSH 附近执行）：

```powershell
node "<PKG>\plugin\bin\workbench.mjs" status
```

输出示例：

```
工作台配置状态
  应用已定位: 是
  组件就绪: 54/74
```

“应用已定位: 否”并不一定表示安装失败；如果已经按情况 A 或 B 成功完成并重启，请以 DSH 新会话中工具返回的状态为准。

## 6. 可选环境变量

通常不需要设置。只有在自动定位 DSH 失败时才按需使用：

- `DSH_HOME`：DSH 数据目录（profiles 与用户配置所在位置）。
- `DSH_INSTALL_DIR`：DSH 安装目录中 `@deepseek-ai/dsh` 包所在目录。
- `DSH_BASE`：`@deepseek-ai/*` 宿主组件目录。多数桌面安装中通常是 `<DSH 安装目录>/node_modules/@deepseek-ai`。
- `DSH_SURFACE`：`desktop` 或 `web`，用于外部终端定位宿主时指定表面类型。
- `ELECTRON_RUN_AS_NODE=1`：借用 DSH 桌面可执行文件运行本脚本时使用。

这些变量只影响当前命令进程，不需要写进 DSH 的配置文件。

## 7. 还原与卸载

需要停用本插件时：

1. 先完全退出 DSH。
2. 恢复 profile 的 `package.json`：把 `<DSH_HOME>/profiles/<PROFILE>/package.json.before-workbench-kit.bak` 复制回 `package.json`（如果该备份存在）。
3. 删除 `<DSH_HOME>/profiles/<PROFILE>/node_modules/dsh-workbench-kit` 目录。
4. 重新打开 DSH。

如果还需要撤回已应用的环境配置，请先向用户确认，再按照 DSH 安装目录中保留下来的备份进行恢复，不要手工改动 DSH 核心文件。

## 8. 常见问题

| 现象 | 处理 |
| --- | --- |
| `node` 不是内部或外部命令 | 按第 2 节找 DSH 自带 Node，或使用 `ELECTRON_RUN_AS_NODE` 方式 |
| 找不到 profile | 使用报错列出的 profile 名；或先设置 `DSH_HOME` |
| 重启后工具列表里没有 `workbench_env_status` / `workbench_env_apply` | 确认是用的正确 profile，并且已完全退出后重新打开 DSH；重复执行 setup 不会造成问题 |
| 工具返回“ERROR: 配置未完成，请重试。” | 再调用一次 `workbench_env_apply`；仍失败就把错误告知用户 |
| 重启后 DSH 无法正常加载 profile | 按第 7 节恢复 `package.json` 并删除插件目录，然后重启 |
| 包内 `node_modules` 已有依赖 | 不需要执行 `npm install` 或 `pnpm install` |

按以上步骤完成后，向用户简要报告实际结果即可（配置已完成 / 需要用户重启后继续 / 未完成及原始错误）。
