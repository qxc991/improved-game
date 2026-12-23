// 拾潮打包版冒烟测试：只在系统临时目录建空书架，不碰真实数据。
// 用法（在解压后的包根目录）：
//   node tools/smoke-test.mjs
// 若 node 不在 PATH，可用任意 Node 18+ 运行；也可用 DSH 自带的
// ELECTRON_RUN_AS_NODE=1 方式运行。
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pluginPath = join(pkgRoot, "plugin", "index.js");
const mod = await import(pathToFileURL(pluginPath).href);
const T = mod.__forTest;

let passed = 0;
function ok(cond, name) {
  if (!cond) throw new Error(`FAIL: ${name}`);
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const tmp = mkdtempSync(join(tmpdir(), "shichao-smoke-"));
try {
  const c = T.cfg({ root: tmp, workPrefixes: [] });
  const exec = { agent: { cwd: tmp } };
  const save = T.toolSave(() => c);
  const search = T.toolSearch(() => c);
  const read = T.toolRead(() => c);
  const where = T.toolWhere(() => c);
  const list = T.toolList(() => c);
  const recent = T.toolRecent(() => c);
  const pending = T.toolPending(() => c);
  const confirm = T.toolConfirm(() => c);

  ok(c.root === tmp, "cfg 使用指定临时 root");
  ok(T.cfg({ root: "~/shichao-x" }).root === join(homedir(), "shichao-x"), "cfg 展开 ~ 路径");
  ok(T.cfg({ root: tmp, workPrefixes: [] }).workPrefixes.length === 0, "空 workPrefixes 保留为空");

  const out1 = await save.execute(
    {
      title: "蓝莓蛋糕测试配方",
      text: "低筋面粉 120g，蓝莓一盒，烤箱预热 170 度。",
      track: "daily",
      box: "food",
      score: 2,
    },
    exec,
  );
  ok(out1.ok, "sc_save 成功写书");
  ok(existsSync(out1.path), "书文件存在");
  ok(existsSync(join(tmp, "index", "events.json")), "索引 events.json 生成");

  const s1 = await search.execute({ query: "蓝莓 蛋糕", limit: 5 }, exec);
  ok((s1.hits ?? []).some((h) => String(h.title).includes("蓝莓")), "sc_search 找得到");
  const r1 = await read.execute({ ref: s1.hits[0].path, maxChars: 1000 }, exec);
  ok(String(r1.text ?? "").includes("蓝莓"), "sc_read 读得到原文");
  const w1 = await where.execute({}, exec);
  ok(w1.books === 1 && w1.root === tmp, "sc_where 根目录与书架数正确");

  const p = await save.execute(
    { title: "待确认测试一条", text: "这条先排队，等确认后上架。", pending: true },
    exec,
  );
  ok(p.ok && p.pending, "sc_save pending 进队列");
  const pl = await pending.execute({}, exec);
  ok(pl.count === 1 && String(pl.text).includes("待确认测试一条"), "sc_pending 列出待确认");
  const cf = await confirm.execute({ ids: [p.id] }, exec);
  ok(cf.ok && cf.saved === 1, "sc_confirm 上架");
  const pl2 = await pending.execute({}, exec);
  ok(pl2.count === 0, "队列清空");

  const p2 = await save.execute(
    { title: "待驳回测试一条", text: "这条会被驳回。", pending: true },
    exec,
  );
  const rj = await confirm.execute({ ids: [p2.id], reject: true }, exec);
  ok(rj.ok && rj.rejected === 1, "sc_confirm reject 生效");
  const pl3 = await pending.execute({}, exec);
  ok(pl3.count === 0, "驳回后队列为空");

  const l1 = await list.execute({ limit: 10 }, exec);
  ok(String(l1.text ?? "").includes("蓝莓"), "sc_list 正常返回");
  const rec = await recent.execute({ limit: 5 }, exec);
  ok(typeof rec.text === "string" && rec.text.length > 0, "sc_recent 正常返回");

  console.log(`PASS ${passed} 项（临时书架：${tmp}）`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
