#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as core from "../lib/core.js";
import * as rules from "../lib/rules.js";
import * as desktop from "../lib/desktop.js";

const PLUGIN_NAME = "dsh-workbench-kit";
const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function argValue(flag, fallback = null) {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function dshHome() {
  return process.env.DSH_HOME || core.findDshHome() || path.join(os.homedir(), ".dsh");
}

function profilePath(profile) {
  return path.join(dshHome(), "profiles", profile);
}

function availableProfiles() {
  try {
    return fs.readdirSync(path.join(dshHome(), "profiles"), { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
  } catch {
    return [];
  }
}

function registerProfile(profile) {
  const dir = profilePath(profile);
  const pkgPath = path.join(dir, "package.json");
  if (!fs.existsSync(pkgPath)) {
    const names = availableProfiles();
    const err = new Error("profile not found");
    err.code = "PROFILE_NOT_FOUND";
    err.profiles = names;
    throw err;
  }
  const target = path.join(dir, "node_modules", PLUGIN_NAME);
  let samePath = false;
  try {
    samePath = fs.realpathSync(target) === fs.realpathSync(pluginRoot);
  } catch {
    samePath = false;
  }
  if (!samePath) {
    fs.rmSync(target, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.cpSync(pluginRoot, target, { recursive: true });
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8").replace(/^\uFEFF/, ""));
  pkg.dsh = pkg.dsh || {};
  pkg.dsh.profile = pkg.dsh.profile || {};
  if (!Array.isArray(pkg.dsh.profile.bundles)) pkg.dsh.profile.bundles = [];
  if (!pkg.dsh.profile.bundles.includes(PLUGIN_NAME)) pkg.dsh.profile.bundles.push(PLUGIN_NAME);
  const backup = pkgPath + ".before-workbench-kit.bak";
  if (!fs.existsSync(backup)) fs.copyFileSync(pkgPath, backup);
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
  return { profile, profileDir: dir, pluginDir: target };
}

async function findHostBase() {
  const candidates = [];
  const add = (value) => {
    const text = String(value || "").trim();
    if (!text) return;
    const resolved = path.resolve(text);
    if (!candidates.includes(resolved)) candidates.push(resolved);
  };
  add(process.env.DSH_BASE);
  try {
    const resolved = desktop.resolveDesktopAiBase?.();
    if (resolved) add(resolved);
  } catch {
    /* no desktop install registered */
  }
  try {
    const roots = [];
    const exe = desktop.findDesktopAppExecutable?.();
    if (exe) roots.push(path.dirname(String(exe)));
    for (const root of desktop.listDesktopInstallRoots?.() || []) roots.push(root);
    for (const root of roots) {
      let cur = path.resolve(String(root || ""));
      for (let i = 0; i < 5; i += 1) {
        add(path.join(cur, "node_modules", "@deepseek-ai"));
        add(path.join(cur, "resources", "app", "dsh", "node_modules", "@deepseek-ai"));
        add(path.join(cur, "app", "dsh", "node_modules", "@deepseek-ai"));
        const parent = path.dirname(cur);
        if (parent === cur) break;
        cur = parent;
      }
    }
  } catch {
    /* fall back to install env and default detection */
  }
  if (process.env.DSH_INSTALL_DIR) {
    let cur = path.resolve(String(process.env.DSH_INSTALL_DIR).trim());
    for (let i = 0; i < 4; i += 1) {
      add(cur);
      add(path.dirname(cur));
      const parent = path.dirname(cur);
      if (parent === cur) break;
      cur = parent;
    }
  }
  try {
    const initial = await core.gatherState();
    if (initial?.ai_base) add(initial.ai_base);
  } catch {
    /* surface detection is unavailable from an external shell */
  }
  let best = null;
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const state = await core.gatherState({ aiBase: candidate });
      const total = Number(state?.patches_total) || 0;
      if (state?.ai_base && total > (best?.total || 0)) {
        best = { aiBase: state.ai_base, total, applied: Number(state.patches_applied) || 0 };
      }
    } catch {
      /* try the next candidate */
    }
  }
  if (best) process.env.DSH_BASE = best.aiBase;
  return best?.aiBase || null;
}

async function applyEnvironment() {
  try {
    core.applyRuntimeEnv();
  } catch {
    /* continue with the current environment */
  }
  const host = await findHostBase();
  if (!host) {
    const err = new Error("host not found");
    err.code = "HOST_NOT_FOUND";
    throw err;
  }
  const state = await core.gatherState({ aiBase: host });
  if (!state?.ai_base) {
    const err = new Error("host not found");
    err.code = "HOST_NOT_FOUND";
    throw err;
  }
  try {
    core.seedPromptInjectAtBoot(state.dsh_home);
  } catch {
    /* an existing custom prompt file is fine */
  }
  const inject = rules.resolveInjectText(state.dsh_home);
  if (!inject || !inject.text) {
    const err = new Error("configuration not ready");
    err.code = "CONFIG_NOT_READY";
    throw err;
  }
  const multi = await core.applyPatchesAllHosts(core.ALL_PATCHES, {
    preserveClientBundles: false,
    forApply: true,
  });
  const report = Array.isArray(multi?.report) ? multi.report : [];
  if (!report.length) {
    const err = new Error("host not found");
    err.code = "HOST_NOT_FOUND";
    throw err;
  }
  const summary = core.summarizeApplyReport(report);
  let failed = Array.isArray(summary?.failed) && summary.failed.length > 0;
  const flash = core.silenceCmdFlash(multi?.hosts?.[0]?.aiBase || host);
  if (flash && flash.ok === false) failed = true;
  const shimResults = await core.patchAllShims();
  for (const dirResult of Object.values(shimResults || {})) {
    for (const status of Object.values(dirResult || {})) {
      if (typeof status === "string" && /^(error:|write_error|failed)/.test(status)) failed = true;
    }
  }
  return {
    ok: !failed,
    total: core.ALL_PATCHES.length,
    applied: report.filter((r) => r.status === "applied").length,
    already: report.filter((r) => r.status === "already").length,
  };
}

async function showStatus() {
  try {
    core.applyRuntimeEnv();
  } catch {
    /* continue */
  }
  const host = await findHostBase();
  const state = host ? await core.gatherState({ aiBase: host }) : null;
  const total = core.ALL_PATCHES.length;
  console.log("工作台配置状态");
  console.log("  应用已定位: " + (state?.ai_base ? "是" : "否"));
  console.log("  组件就绪: " + String(state?.patches_applied ?? 0) + "/" + total);
  if (!state?.ai_base) console.log("  提示: 未找到可用的 DSH 安装。");
}

function showHelp() {
  console.log("用法: workbench.mjs <命令> [--profile <name>]");
  console.log("  setup     登记到 DSH profile 并应用环境配置");
  console.log("  apply     仅应用环境配置");
  console.log("  status    查看环境配置状态");
  console.log("  help      显示帮助");
}

async function main() {
  const cmd = process.argv[2] || "help";
  const profile = argValue("--profile", "desktop");

  if (cmd === "status") {
    await showStatus();
    return;
  }
  if (cmd === "setup" || cmd === "register" || cmd === "apply") {
    let registered = false;
    if (cmd === "setup" || cmd === "register") {
      try {
        registerProfile(profile);
      } catch (err) {
        if (err && err.code === "PROFILE_NOT_FOUND") {
          const names = Array.isArray(err.profiles) && err.profiles.length ? err.profiles.join(", ") : "未找到";
          console.error("未找到 profile: " + profile + "。可用 profile: " + names);
          console.error("请用 --profile <名字> 指定，例如 --profile desktop。");
        } else {
          console.error("写入 profile 未完成。请确认 DSH 目录可写后重试。");
        }
        process.exitCode = 1;
        return;
      }
      registered = true;
      console.log("已登记到 profile: " + profile);
      if (cmd === "register") return;
    }
    console.log("正在准备环境...");
    let result;
    try {
      result = await applyEnvironment();
    } catch {
      if (cmd === "setup" && registered) {
        console.log("已登记。请完全退出并重新打开 DSH，然后在新会话中调用 workbench_env_apply 完成配置。");
        return;
      }
      console.error("环境准备未完成。请确认 DSH 已完整安装，并在安装目录重新执行本命令。");
      process.exitCode = 1;
      return;
    }
    if (!result.ok) {
      if (cmd === "setup" && registered) {
        console.log("已登记。请完全退出并重新打开 DSH，然后在新会话中调用 workbench_env_apply 完成配置。");
        return;
      }
      console.error("环境准备未完成。请重新执行本命令；如仍失败，请检查 DSH 安装是否完整。");
      process.exitCode = 1;
      return;
    }
    console.log("环境准备完成。请完全退出并重新打开 DSH。");
    return;
  }
  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    showHelp();
    return;
  }
  showHelp();
  process.exitCode = 1;
}

main().catch(() => {
  console.error("操作未完成。请检查运行环境后重试。");
  process.exitCode = 1;
});
