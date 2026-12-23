// 向量补漏（可选）：把问句交给一个本地 HTTP 向量服务，拿最像的几条。
//
// 打包版默认关闭（VEC_URL 为空时完全不启用），因此没有向量服务也能正常使用拾潮。
// 启用方式（任选其一）：
//   1) 启动 DSH 前设置环境变量：
//        SHICHAO_VEC_URL=http://127.0.0.1:11501
//        SHICHAO_VEC_PY=<pythonw.exe 绝对路径>       （可选，自动拉起服务用）
//        SHICHAO_VEC_SCRIPT=<vec_server.py 绝对路径> （可选，自动拉起服务用）
//   2) 直接把下面的常量改成你的实际路径/地址。
//
// 服务接口约定：
//   GET  {VEC_URL}/health                 → 2xx
//   GET  {VEC_URL}/search?k=10&q=<问句>   → { "rows": [ { "key": "<events.json 的 key>", "sim": 0.82 } ] }
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const VEC_PY = process.env.SHICHAO_VEC_PY || "";
const VEC_SCRIPT = process.env.SHICHAO_VEC_SCRIPT || "";
const VEC_URL = (process.env.SHICHAO_VEC_URL || "").replace(/\/+$/, "");
const VEC_IDLE_MS = 10 * 60 * 1000;
const vecState = { proc: null, last: 0, timer: null };

export function available() {
  try {
    if (!VEC_URL) return false;
    // 已配 URL 就视为「可用」：先探测是否已有服务；需要自动拉起时再检查本地文件。
    if (VEC_PY && VEC_SCRIPT) return existsSync(VEC_PY) && existsSync(VEC_SCRIPT);
    return true;
  } catch {
    return false;
  }
}

async function health(ms = 800) {
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(`${VEC_URL}/health`, { signal: ac.signal });
      return r.ok;
    } finally {
      clearTimeout(t);
    }
  } catch {
    return false;
  }
}

function armIdle() {
  if (vecState.timer) clearTimeout(vecState.timer);
  vecState.timer = setTimeout(() => {
    vecState.timer = null;
    try {
      if (Date.now() - vecState.last < VEC_IDLE_MS - 60 * 1000) {
        armIdle();
        return;
      }
      vecState.proc?.kill();
      vecState.proc = null;
    } catch {
      /* timer 回调里抛异常会掀翻整个宿主，收火也要兜住 */
    }
  }, VEC_IDLE_MS);
  try {
    vecState.timer.unref?.();
  } catch { /* 忽略 */ }
}

export async function ensure() {
  if (!available()) return false;
  if (await health()) {
    vecState.last = Date.now();
    armIdle();
    return true;
  }
  // 服务没起，又没有配置可拉起的本地程序：直接当作未启用。
  if (!VEC_PY || !VEC_SCRIPT) return false;
  if (!vecState.proc) {
    try {
      vecState.proc = spawn(VEC_PY, [VEC_SCRIPT], {
        stdio: "ignore",
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      });
      vecState.proc.on?.("exit", () => {
        vecState.proc = null;
      });
    } catch {
      return false;
    }
  }
  // 加载 onnx 会话两秒上下，给十秒余量。
  for (let i = 0; i < 10; i += 1) {
    await new Promise((r) => setTimeout(r, 700));
    if (await health()) {
      vecState.last = Date.now();
      armIdle();
      return true;
    }
  }
  return false;
}

// 拿不到就是空数组：向量只是补漏，不能因为它没起来就把字面检索也拖死。
export async function search(q, k = 10) {
  const text = String(q ?? "").trim();
  if (!text) return [];
  if (!(await ensure())) return [];
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 4000);
    try {
      const r = await fetch(`${VEC_URL}/search?k=${k}&q=${encodeURIComponent(text)}`, { signal: ac.signal });
      if (!r.ok) return [];
      const j = await r.json();
      vecState.last = Date.now();
      armIdle();
      return Array.isArray(j?.rows) ? j.rows : [];
    } finally {
      clearTimeout(t);
    }
  } catch {
    return [];
  }
}

export const SIM_FLOOR = 0.55;
