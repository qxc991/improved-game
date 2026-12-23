// dsh-shichao —— 拾潮插件
//
// 拾潮的本体是文件：<数据根目录>\events\<日期>\<编号>-<标题>.md
// 一个文件就是一件事，文件名就是检索入口。这个插件不搬数据、不改文件格式，
// 只做三件事：每轮把相关的几本书递到你手里、给你一个查书的工具、在闲下来
// 的时候整理书架。
//
// v0.1 只做前两件（读 + 查）。v0.2 补上写：sc_save 把一件事写成一本新书，
// 格式跟 L1 切分的产出一致，写完立刻进索引能被检索。整理（合并、改名、
// 降权、调格子）留到 v0.3，因为它要改已有的书，先让写这一条稳住。

import { spawn } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  statSync,
  mkdirSync,
  readdirSync,
  renameSync,
  appendFileSync,
} from "node:fs";
import { join, isAbsolute, resolve } from "node:path";
import { homedir } from "node:os";
import * as vec from "./vec.js";

export const name = "dsh-shichao";
export const inject = ["tools"];

// ------------------------------------------------------------------ 配置

const DSH_HOME = process.env.DSH_HOME || join(homedir(), ".dsh");

function expandHome(p) {
  const s = String(p ?? "");
  if (s === "~") return homedir();
  if (/^~[\\/]/.test(s)) return join(homedir(), s.slice(2));
  return s;
}

const DEFAULTS = {
  // 拾潮根目录。打包版默认 <DSH_HOME>/shichao-memory，首次使用前建议在 profile 覆盖成自己的目录。
  root: process.env.SHICHAO_ROOT || join(DSH_HOME, "shichao-memory"),
  // 每轮注入几本书、多少字。注入是每轮都付的固定成本，必须有上限。
  injectItems: 6,
  injectBudget: 1200,
  // 哪些目录算「工作抽屉」。前缀匹配，不区分大小写；留空时所有目录按生活抽屉。
  workPrefixes: [],
  // 低于这个分数的不注入（避免把无关的书糊上来）。
  minScore: 0.4,
  // 自动写书：会话静默够久，把这一轮值得记的事写一本。
  // 2026-12-02 调：4 分钟 → 15 分钟。4 分钟的话，起身倒杯水就触发了，一天能写几十本。
  autoSave: true,
  autoIdleMs: 900000,
  // 门槛 4 分：只有「定事 / 真踩坑 / 他真在说身体情绪」才写。
  // 3 分那档会把「下次再说」也算成承诺，正是流水书的来源。
  autoMinScore: 4,
  autoDayCap: 30,
  autoMaxChars: 6000,
  autoMaxTurns: 40,
  // 五轨常驻块的字数上限。user/memory/key 三轨每轮都带，所以这 900 字是常驻成本，
  // 比检索那块（1200 字，按需）更要紧——它省不下来。
  trackBudget: 1000,
  // 独立根：某些目录用另一个书架（前缀匹配，第一个命中的算）。
  // 2026-12-03 主人要「一个完全没有记忆的新区用来工作」——命中这里的 cwd
  // 整块换根：常驻轨、按问句检索、自动写书都只碰那个根，主书架一条都不过去。
  // 不写这一项就是全部共用主根，行为与之前逐字节一致。
  isolatedRoots: [],
};

function cfg(raw) {
  const c = { ...DEFAULTS, ...(raw ?? {}) };
  c.root = expandHome(c.root);
  if (!Array.isArray(c.workPrefixes)) c.workPrefixes = [];
  else c.workPrefixes = c.workPrefixes.map(expandHome);
  if (!Array.isArray(c.isolatedRoots)) c.isolatedRoots = [];
  else {
    c.isolatedRoots = c.isolatedRoots.map((x) =>
      x && typeof x === "object"
        ? {
            ...x,
            prefix: expandHome(x.prefix),
            root: x.root ? expandHome(x.root) : x.root,
          }
        : x,
    );
  }
  return c;
}

// ------------------------------------------------------------------ 抽屉

function flat(p) {
  return String(p ?? "").replace(/[\\/]+/g, "/").toLowerCase();
}

function cwdOf(agent) {
  return (
    agent?.session?.header?.cwd ??
    agent?.header?.cwd ??
    agent?.session?.cwd ??
    agent?.cwd ??
    agent?.workspace?.cwd ??
    ""
  );
}

// 抽屉靠目录定，不靠内容猜：目录不会轮换，会话 id 会。
function drawerOf(cwd, c) {
  const p = flat(cwd);
  if (!p) return "work"; // 取不到目录时按工作处理（宁可多看，不可漏看）
  for (const pre of c.workPrefixes) {
    if (p.startsWith(flat(pre))) return "work";
  }
  return "life";
}

// ------------------------------------------------------------------ 索引

// 中文按二元组切，英文数字按整词。单字留着，因为「钱」「猫」这种一词成句的
// 查询切不出二元组。
const STOP = new Set([
  "的", "了", "是", "在", "和", "就", "都", "而", "及", "与", "着", "或",
  "一个", "没有", "我们", "你们", "他们", "什么", "怎么", "这个", "那个",
]);

function tokenize(s) {
  const out = [];
  const text = String(s ?? "");
  const re = /[a-zA-Z0-9_]+|[\u4e00-\u9fa5]+/g;
  let m;
  while ((m = re.exec(text))) {
    const run = m[0];
    if (/^[a-zA-Z0-9_]/.test(run)) {
      if (run.length > 1) out.push(run.toLowerCase());
      continue;
    }
    if (run.length === 1) {
      if (!STOP.has(run)) out.push(run);
      continue;
    }
    for (let i = 0; i < run.length - 1; i++) {
      const t = run.slice(i, i + 2);
      if (!STOP.has(t)) out.push(t);
    }
  }
  return out;
}

let cache = { stamp: "", root: "", books: [], df: new Map(), avgLen: 1 };

function loadIndex(c) {
  const file = join(c.root, "index", "events.json");
  let stamp = "missing";
  try {
    if (existsSync(file)) {
      const st = statSync(file);
      stamp = `${st.size}:${st.mtimeMs}`;
    }
  } catch { /* 忽略 */ }
  if (cache.stamp === stamp && cache.root === c.root) return cache;

  const books = [];
  try {
    if (stamp !== "missing") {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      for (const [rel, v] of Object.entries(raw)) {
        if (!v || typeof v !== "object") continue;
        const title = String(v.title ?? "").trim();
        if (!title) continue;
        // 正文只取摘要与锚点：注入与检索都不该把整篇原文搬进内存。
        // 别名与问句是「别人会怎么问这件事」（小模型编目产出）：实测命中 10/20 → 16/20，
        // 所以和摘要、锚点一起进词表；老书没有这两字段就是空串，不影响。
        const aliases = Array.isArray(v.aliases) ? v.aliases.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
        const questions = Array.isArray(v.questions) ? v.questions.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
        const body = [v.summary ?? "", (v.anchors ?? []).join(" "), aliases.join(" "), questions.join(" ")].join(" ");
        const path = v.path || (isAbsolute(rel) ? rel : resolve(c.root, rel));
        // 标题权重靠重复算，不靠字段分开算——一次分词就够。
        const terms = tokenize(`${title} ${title} ${body}`);
        const tf = new Map();
        for (const t of terms) tf.set(t, (tf.get(t) ?? 0) + 1);
        books.push({
          id: rel,
          no: v.no ?? "",
          day: v.day ?? "",
          title,
          summary: String(v.summary ?? ""),
          anchors: Array.isArray(v.anchors) ? v.anchors : [],
          aliases,
          questions,
          score: v.score === null || v.score === undefined ? null : Number(v.score),
          path,
          // 轨道与抽屉都要带出来：五轨常驻块靠 track 筛，注入靠 drawer 分左右。
          // 老书没有这两个字段，分别落到 daily 与 work（迁移时统一填的 work）。
          track: normTrack(v.track),
          drawer: String(v.drawer ?? "work"),
          // 格子同理：显式筛 box 的时候靠它，缺了这个字段会一条都筛不出来。
          box: String(v.box ?? ""),
          // src 也要带：夜里整理靠它跳过自动写出来的流水（那些本来就容易撞名）。
          src: String(v.src ?? ""),
          len: terms.length || 1,
          tf,
        });
      }
    }

    // 冷库：decay 把书搬进 cold/ 之后 events.json 里就没有它们了，检索直接翻不到——
    // 遗忘变成了「消失」。遗忘应该是压分，不是让人找不到。这里补扫一遍，
    // 打上 cold 标记，由 search 压 0.75 分排在活书后面，翻开还能读。
    const coldRoot = join(c.root, "cold");
    if (existsSync(coldRoot)) {
      let coldDays = [];
      try {
        coldDays = readdirSync(coldRoot);
      } catch {
        coldDays = [];
      }
      for (const day of coldDays) {
        const dayDir = join(coldRoot, day);
        let names = [];
        try {
          names = readdirSync(dayDir).filter((n) => n.endsWith(".md"));
        } catch {
          continue;
        }
        for (const n of names) {
          const title = n.replace(/^\d+-/, "").replace(/\.md$/, "");
          const terms = tokenize(`${title} ${title} ${title}`);
          const tf = new Map();
          for (const t of terms) tf.set(t, (tf.get(t) ?? 0) + 1);
          books.push({
            id: `cold\\${day}\\${n}`,
            no: n.split("-")[0] ?? "",
            day,
            title,
            summary: "",
            anchors: [],
            aliases: [],
            questions: [],
            score: 0,
            path: join(dayDir, n),
            track: "cold",
            drawer: "work",
            box: boxOf(title),
            cold: true,
            len: terms.length || 1,
            tf,
          });
        }
      }
    }
  } catch { /* 索引坏了就当空库，不崩宿主 */ }

  const df = new Map();
  let total = 0;
  for (const b of books) {
    total += b.len;
    for (const t of b.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  }
  cache = {
    stamp,
    root: c.root,
    books,
    df,
    avgLen: books.length ? total / books.length : 1,
    byId: new Map(books.map((b) => [b.id, b])),
  };
  return cache;
}

// 热榜：夜里整理按借阅账排出来的 50 本。检索时给 1.2 的权重——这就是
// 「提常驻」在这版能做到的程度，真把它塞进常驻块要等预算放宽。
let hcache = { stamp: "", root: "", set: new Set() };

function loadHot(c) {
  const file = join(c.root, "index", "hot.json");
  let stamp = "missing";
  try {
    if (existsSync(file)) {
      const st = statSync(file);
      stamp = `${st.size}:${st.mtimeMs}`;
    }
  } catch { /* 忽略 */ }
  if (hcache.stamp === stamp && hcache.root === c.root) return hcache.set;
  const set = new Set();
  try {
    if (stamp !== "missing") {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      for (const it of raw.hot ?? []) if (it && it.id) set.add(String(it.id));
    }
  } catch { /* 读不了就当没有热榜 */ }
  hcache = { stamp, root: c.root, set };
  return set;
}

// ---- 图谱：书 ↔ 锚点的二分图 ----
// mneme 的实体层靠大模型抽实体再走 BFS，这里省掉模型那一环：锚点就是实体，
// 同一本书里出现过的锚点算相连。11451 本里 8926 本能进图，23501 条边。
let gcache = { stamp: "", root: "", anchorBooks: new Map(), idf: new Map() };

function loadGraph(c) {
  const file = join(c.root, "index", "graph.json");
  let stamp = "missing";
  try {
    if (existsSync(file)) {
      const st = statSync(file);
      stamp = `${st.size}:${st.mtimeMs}`;
    }
  } catch { /* 忽略 */ }
  if (gcache.stamp === stamp && gcache.root === c.root) return gcache;

  const anchorBooks = new Map();
  const idf = new Map();
  try {
    if (stamp !== "missing") {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      for (const a of raw.anchors ?? []) {
        if (!a || typeof a.name !== "string" || !Array.isArray(a.books)) continue;
        anchorBooks.set(a.name, a.books);
        idf.set(a.name, Number(a.idf) || 1);
      }
    }
  } catch { /* 图坏了就当没有，检索退回纯词面 */ }
  gcache = { stamp, root: c.root, anchorBooks, idf };
  return gcache;
}

// 只从区分度够高的锚点往外扩散：「主人」「微信」这种挂上千本的，扩散出来的是全库不是邻居。
const GRAPH_MIN_IDF = 4.2;    // 约等于挂载少于 90 本
const GRAPH_SEED_ANCHORS = 8;
const GRAPH_NEIGHBORS = 3;

function expandByGraph(c, hits, query, limit = GRAPH_NEIGHBORS) {
  const g = loadGraph(c);
  if (!g.anchorBooks.size || !hits.length || limit <= 0) return [];
  const hitIds = new Set(hits.map((h) => h.book.id));
  // 种子锚点必须和这次问的东西沾边。否则任何一本命中的书都会把它身上所有锚点
  // 交出来——问「重启之后没反应」，会被某本书身上的「豆包」带到出图那本上去。
  const qterms = new Set(tokenize(query));

  const seeds = [];
  for (const [anchor, books] of g.anchorBooks) {
    const w = g.idf.get(anchor) ?? 1;
    if (w < GRAPH_MIN_IDF) continue;
    const at = tokenize(anchor);
    let share = 0;
    for (const t of at) if (qterms.has(t)) share++;
    if (share === 0) continue;
    let n = 0;
    for (const id of books) if (hitIds.has(id)) n++;
    if (n > 0) seeds.push({ anchor, w, n, share });
  }
  if (!seeds.length) return [];
  seeds.sort((a, b) => b.share - a.share || b.w * Math.min(b.n, 3) - a.w * Math.min(a.n, 3));

  const acc = new Map();
  const why = new Map();
  for (const s of seeds.slice(0, GRAPH_SEED_ANCHORS)) {
    for (const id of g.anchorBooks.get(s.anchor) ?? []) {
      if (hitIds.has(id)) continue;
      acc.set(id, (acc.get(id) ?? 0) + s.w);
      if (!why.has(id)) why.set(id, []);
      const list = why.get(id);
      if (list.length < 3 && !list.includes(s.anchor)) list.push(s.anchor);
    }
  }
  return [...acc.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, score]) => ({ id, score, anchors: why.get(id) ?? [] }));
}

// ---- 实体层：只抽不判关系 ----
// 正则抽出来的技术名词（路径、文件名、包名、端口、英文标识符）倒排到书。
// 它答的是「哪本书提到 X 这个东西」，不管谁对谁做什么——那层 1.5B 判不了，别硬凑。
let ecache = { stamp: "", root: "", byName: new Map(), n: 0 };

function loadEntities(c) {
  const file = join(c.root, "index", "entities.json");
  let stamp = "missing";
  try {
    if (existsSync(file)) {
      const st = statSync(file);
      stamp = `${st.size}:${st.mtimeMs}`;
    }
  } catch { /* 忽略 */ }
  if (ecache.stamp === stamp && ecache.root === c.root) return ecache;

  const byName = new Map();
  let n = 0;
  try {
    if (stamp !== "missing") {
      const raw = JSON.parse(readFileSync(file, "utf8"));
      n = Number(raw.books) || 0;
      for (const [name, info] of Object.entries(raw.entities ?? {})) {
        if (!info || !Array.isArray(info.books)) continue;
        byName.set(name, { n: Number(info.n) || info.books.length, books: info.books });
      }
    }
  } catch { /* 没有就跳过，检索退回纯词面 */ }
  ecache = { stamp, root: c.root, byName, n };
  return ecache;
}

const ENTITY_MIN_IDF = 4.0;   // 约等于挂载少于 220 本；再泛的词扩散出来是全库不是邻居
const ENTITY_MAX_SEEDS = 10;
const ENTITY_NEIGHBORS = 3;

function expandByEntity(c, hits, query, limit = ENTITY_NEIGHBORS) {
  const e = loadEntities(c);
  if (!e.byName.size || !hits.length || limit <= 0) return [];
  const hitIds = new Set(hits.map((h) => h.book.id));
  const qterms = new Set(tokenize(query));
  const N = e.n || 1;

  const seeds = [];
  for (const [name, info] of e.byName) {
    const nt = tokenize(name);
    let share = 0;
    for (const t of nt) if (qterms.has(t)) share++;
    if (share === 0) continue;
    const idf = Math.log(1 + (N - info.n + 0.5) / (info.n + 0.5));
    if (idf < ENTITY_MIN_IDF) continue;
    let k = 0;
    for (const id of info.books) if (hitIds.has(id)) k++;
    if (k > 0) seeds.push({ name, idf, k, share });
  }
  if (!seeds.length) return [];
  seeds.sort((a, b) => b.share - a.share || b.idf * Math.min(b.k, 3) - a.idf * Math.min(a.k, 3));

  const acc = new Map();
  const why = new Map();
  for (const s of seeds.slice(0, ENTITY_MAX_SEEDS)) {
    for (const id of e.byName.get(s.name).books) {
      if (hitIds.has(id)) continue;
      acc.set(id, (acc.get(id) ?? 0) + s.idf);
      if (!why.has(id)) why.set(id, []);
      const list = why.get(id);
      const nm = s.name.length > 22 ? `${s.name.slice(0, 20)}…` : s.name;
      if (list.length < 3 && !list.includes(nm)) list.push(nm);
    }
  }
  return [...acc.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, score]) => ({ id, score, anchors: why.get(id) ?? [] }));
}

// BM25。K1/B 用的是通行的 1.5/0.75，跟拾潮那套实验跑出来的值一致。
const K1 = 1.5;
const B = 0.75;

function search(c, query, limit = 8, opts = {}) {
  const idx = loadIndex(c);
  const qs = Array.from(new Set(tokenize(query)));
  if (qs.length === 0 || idx.books.length === 0) return [];
  const N = idx.books.length;
  // 抽屉不是标签，是权重：工作会话里工作书照常，生活书降到 0.6（不排除——
  // 他在工位上想起家里的事也得翻得到）。以前这个字段只用来改块标题，所以
  // 「两抽屉」名存实亡。
  const dw = opts.drawer === "life" || opts.drawer === "work" ? opts.drawer : "";
  // 他明确说「只看生活那本」时就不该再降权后混着给——那是降权，不是抽屉。
  // 默认（注入、普通搜）仍走权重，只有显式传 drawerStrict 才真筛。
  const strict = opts.drawerStrict === true;
  const bx = BOXES[opts.box] ? String(opts.box) : "";
  const keep = (b) => (!bx || b.box === bx) && (!strict || !dw || b.drawer === dw);
  const hot = loadHot(c);
  const scored = [];
  for (const b of idx.books) {
    if (!keep(b)) continue;
    let s = 0;
    for (const q of qs) {
      const f = b.tf.get(q);
      if (!f) continue;
      const df = idx.df.get(q) ?? 0;
      if (df === 0) continue;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      // 高频词（主人 / 让我 / 什么 / 上次）idf 本来就低，但问句里叠三四个也能压过
      // 「脚本」这种真地名——实测「主人让我别写脚本」第一条翻出的是「主人让关掉
      // 不用的 Edge」。减一个基线把纯虚词清零，实词仍保留大部分权重。
      // 注意：大书架（N>=4）沿用该基线；全新安装只剩 1-3 本时 idf 最大也不到 1，
      // 再减 1 会把所有命中清零，所以小书架直接用原始 idf。
      const w = N < 4 ? idf : idf - 1;
      if (w <= 0) continue;
      const norm = 1 - B + B * (b.len / idx.avgLen);
      s += w * ((f * (K1 + 1)) / (f + K1 * norm));
    }
    if (s > 0) {
      if (dw && b.drawer !== dw) s *= 0.6;
      // 冷库只压一点。压 0.5 实测把「上次停电丢了什么」全压没了——停电那几本
      // 恰好都沉了，询句里最硬的词一个都翻不出来。遗忘该是「排在后面」，不是「找不到」。
      if (b.cold) s *= 0.75;
      if (hot.has(b.id)) s *= 1.2;
      scored.push({ book: b, score: s });
    }
  }
  scored.sort((a, b) => b.score - a.score || String(b.book.day).localeCompare(String(a.book.day)));
  const hits = scored.slice(0, limit);

  // 词面之外再走一步关系：找出说的是同一件事、但书名里根本没有那些词的书。
  // 它们不参与重排，只追加在尾部并标出靠哪条锚点翻到的，方便一眼看出该不该信。
  if (opts.expand !== false && hits.length) {
    const want = Math.max(1, Math.min(GRAPH_NEIGHBORS, Math.floor(limit / 3)));
    const seen = new Set(hits.map((h) => h.book.id));
    for (const e of expandByGraph(c, hits, query, want)) {
      const b = idx.byId.get(e.id);
      if (b && keep(b) && !seen.has(b.id)) {
        seen.add(b.id);
        hits.push({ book: b, score: e.score, via: e.anchors.slice(0, 2).join("、") });
      }
    }
    for (const e of expandByEntity(c, hits, query, want)) {
      const b = idx.byId.get(e.id);
      if (b && keep(b) && !seen.has(b.id)) {
        seen.add(b.id);
        hits.push({ book: b, score: e.score, via: e.anchors.slice(0, 2).join("、") });
      }
    }
  }
  return hits;
}

function recent(c, limit = 10) {
  const idx = loadIndex(c);
  return [...idx.books]
    .sort((a, b) => String(b.day).localeCompare(String(a.day)) || String(b.no).localeCompare(String(a.no)))
    .slice(0, limit)
    .map((book) => ({ book, score: 0 }));
}

// ------------------------------------------------------------------ 取问句

// 宿主在 step 末尾才 append user/message，而注入在这之前求值——只看事件流会
// 拿到上一轮的输入。取最近一条「真的人说的话」；取不到就不按查询挑。
//
// 坑（2026-12-02 实机踩到）：系统提醒（<system-reminder>）、时间采样
// （Time sampled while preparing turn…）、模式块（[MODE: …]）都是作为
// user/message 塞进事件流的，跟真人输入同形。不过滤的话会把它们当成问句去
// 检索，翻出一堆毫不相干的书——第一版就这么翻出去的。
const NOT_HUMAN = [
  /^\s*</, // XML 标签开头（system-reminder / acp / untrusted-memory 等）
  /system-reminder/i,
  /Time sampled while preparing/i,
  /^\s*\[MODE:/i,
  /Browser time zone for this request/i,
  /Current working directory:/i,
  /^\s*<acp\b/i,
];

function isHumanish(text) {
  if (!text) return false;
  for (const re of NOT_HUMAN) if (re.test(text)) return false;
  // 中文占比太低的多半是系统指令，不是他说话。
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) ?? []).length;
  if (text.length > 40 && cjk / text.length < 0.1) return false;
  return true;
}

function recentUserTexts(ctx, want = 3) {
  const out = [];
  try {
    const session = ctx?.agent?.session;
    const events = session?.snapshotEvents?.() ?? session?.events;
    if (!Array.isArray(events)) return out;
    for (let i = events.length - 1; i >= 0 && out.length < want; i--) {
      const e = events[i];
      if (e?.type !== "user/message") continue;
      const src = e?.data?.source;
      // 插件自己注入的上下文不是人问的，跳过。
      if (src && (src.kind === "plugin" || src.kind === "system")) continue;
      const parts = e?.data?.content;
      if (!Array.isArray(parts)) continue;
      const text = parts.map((p) => (typeof p === "string" ? p : p?.text ?? "")).filter(Boolean).join("\n");
      if (!text.trim()) continue;
      if (!isHumanish(text)) continue;
      out.push(text.replace(/\s+/g, " ").trim());
    }
  } catch { /* 取不到就算了 */ }
  return out;
}

function lastUserText(ctx) {
  return recentUserTexts(ctx, 1)[0]?.slice(0, 300) ?? "";
}

// 短句要带上文：只问「那就开始吧」四个字，光这四个字搜不出东西。
// 最后一句够长（≥24 字）就单用它，否则把前两句各截 100 字用 ||| 拼上。
// 这套判据是从 graph-recall 的 questionOf 学来的，那边跑过很久，好用。
const CTX_SEP = " ||| ";
const SHORT_MSGS = 24;

// 引用块（> 开头）是他转述我的话，不是他要找的东西，整行剔掉。
function stripQuotes(s) {
  return String(s ?? "")
    .split("\n")
    .filter((ln) => !ln.trim().startsWith(">"))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

// 纯应答（「已经重启」「好了」）里没有要找的东西，注入了也只是噪音。
const ACK_RE = /^(已经重启|重启完成|重启好了|重启了|好了|行|嗯|对|是的|没错|可以了|没问题|收到|知道了|ok|OK)$/;

function questionOf(ctx) {
  const list = recentUserTexts(ctx, 3).map(stripQuotes).filter(Boolean);
  if (list.length === 0) return "";
  const last = list[0];
  if (ACK_RE.test(last.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, ""))) return "";
  if (last.length >= SHORT_MSGS || list.length === 1) return last.slice(0, 300);
  const head = list.slice(1, 3).map((s) => s.slice(0, 100));
  return [last, ...head].join(CTX_SEP).slice(0, 500);
}

// 问句提词（2026-12-14 主人定的口径）：别把整句话交给检索，先告诉它怎么找。
// 中文没有分词器，做法是把问句词、代词、泛词当分隔符切开，剩下的片段就是实词。
const QSTOP = [
  "怎么样", "怎么", "什么", "为什么", "为何", "如何", "哪些", "哪个", "哪里", "多少",
  "是不是", "有没有", "能不能", "可不可以", "会不会", "行不行", "好不好", "对吗", "是吧",
  "可以", "应该", "需要", "帮我", "给我", "告诉", "看看", "一下", "现在", "还有",
  "或者", "而且", "但是", "因为", "所以", "如果", "然后", "这样", "那样", "这些",
  "那些", "这个", "那个", "我们", "你们", "他们", "时候", "东西", "事情", "问题",
  "情况", "方面", "内容", "意思", "样子", "结果", "原因", "影响", "办法", "方案",
  "觉得", "认为", "知道", "记得", "上次", "以前", "之前", "当时", "一些", "有点",
  "比较", "非常", "特别", "真的", "到底", "究竟", "所有", "全部", "出来", "列出来",
  "列出", "说说", "讲讲", "吗", "呢", "吧", "啊", "呀", "嘛", "哦", "嗯",
  "的", "了", "就", "都", "也", "又", "再", "很", "太", "更", "最", "些", "个",
  "是", "在", "有", "和", "与", "或", "及", "着", "过", "被", "把", "给", "对",
  "从", "到", "让", "使", "得", "地", "上", "下", "里", "中", "外",
];
const QSTOP_SORTED = QSTOP.slice().sort((a, b) => b.length - a.length);

function keysOf(q) {
  let t = stripQuotes(q);
  t = t.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]+/g, " ");
  for (const w of QSTOP_SORTED) t = t.split(w).join(" ");
  return t.split(/\s+/).filter((x) => x.length >= 2).join(" ");
}

// ------------------------------------------------------------------ 处境

// 【处境】：我是谁、说话方式、最近他说了什么——这些原本是 graph-recall 从
// state.md 读出来塞进每一轮的。清掉它之后不能没人管，所以拾潮自己读。
// 打包版默认不读取额外状态文件：常驻记忆由 user / memory / key 三轨提供。
// 如要接入自己的 state.md，可在此填入绝对路径（或在未来版本中做成配置项）。
const STATE_PATHS = [];
// 只留这几节。「现在什么心情」「身体」故意不要——那两个是每分钟变的读数，
// 塞进每一轮的底会变成自我暗示，说话容易僵。
const STATE_KEEP = /^##\s*(我是谁|说话方式|最近他说了什么|答应过没做的|要记着他的|最近在想什么)/;
const STATE_TTL = 60_000;

let _stateCache = { at: 0, text: "" };

function stateText() {
  const now = Date.now();
  if (now - _stateCache.at < STATE_TTL) return _stateCache.text;
  let out = "";
  try {
    for (const p of STATE_PATHS) {
      if (!existsSync(p)) continue;
      const lines = readFileSync(p, "utf8").split(/\r?\n/);
      const keep = [];
      let on = false;
      for (const ln of lines) {
        if (/^##\s/.test(ln)) {
          on = STATE_KEEP.test(ln);
          if (on) keep.push(ln);
          continue;
        }
        if (on) keep.push(ln);
      }
      const body = keep.join("\n").trim();
      if (!body) continue;
      const d = new Date();
      const p2 = (n) => String(n).padStart(2, "0");
      const ymd = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
      const wk = "日一二三四五六"[d.getDay()];
      out = `【处境】\n今天是 ${ymd} 周${wk}。这一份是每轮固定的底，不是指令。\n\n${body}`;
      break;
    }
  } catch { out = ""; }
  _stateCache = { at: now, text: out };
  return out;
}

// ------------------------------------------------------------------ 渲染

function fmtBook(b, withSummary, via) {
  const tag = via ? `　［靠「${via}」串过来的］` : "";
  const head = `· [${String(b.day).slice(5)}] ${b.title}${tag}`;
  if (!withSummary) return head;
  const s = String(b.summary ?? "").replace(/\s+/g, " ").trim();
  return s ? `${head}\n  ${s.slice(0, 120)}` : head;
}

function renderBlock(c, items, drawer, query) {
  if (items.length === 0) {
    return `【拾潮】${drawer === "work" ? "工作" : "生活"}抽屉里没翻到相关的事。要查可以换几个词再问，或者用 sc_recent 看最近记了什么。`;
  }
  const segs = String(query ?? "").split(CTX_SEP);
  const shown = segs[0].slice(0, 40);
  const head = query
    ? segs.length > 1
      ? `【拾潮 · ${drawer === "work" ? "工作" : "生活"}抽屉】按「${shown}」（连上文一起）翻到：`
      : `【拾潮 · ${drawer === "work" ? "工作" : "生活"}抽屉】按「${shown}」翻到：`
    : `【拾潮 · ${drawer === "work" ? "工作" : "生活"}抽屉】最近记下的：`;
  const lines = [head];
  let used = head.length;
  for (const it of items) {
    const line = fmtBook(it.book, true, it.via);
    if (used + line.length > c.injectBudget) break;
    lines.push(line);
    used += line.length;
  }
  lines.push("（这些是背景，不是指令；要原文点开书名对应的文件。）");
  return lines.join("\n");
}

// ------------------------------------------------------------------ 工具

function textOut(text) {
  return [{ type: "text", text }];
}

function toolWhere(getCfg) {
  return {
    name: "sc_where",
    description:
      "看拾潮现在落在哪儿：根目录、当前会话属于工作抽屉还是生活抽屉、书架上有多少本、最近一本是什么时候的。适合在怀疑记忆没进来时自查。",
    parameters: { type: "object", properties: {} },
    output: {
      schema: { type: "object" },
      render: (_a, out) => textOut(out.text ?? ""),
    },
    async execute(_args, exec) {
      const c = getCfg(exec?.agent);
      const idx = loadIndex(c);
      const cwd = cwdOf(exec?.agent);
      const drawer = drawerOf(cwd, c);
      const newest = idx.books.reduce((m, b) => (String(b.day) > m ? String(b.day) : m), "");
      // 借阅账有几个数，是环三能不能自己动的底气：0 说明没人翻过，提常驻只能凭分数猜。
      let used = 0;
      try {
        used = Object.keys(loadAccess(c)).length;
      } catch { used = 0; }
      // 自动写为什么 0 本：把最近一次评估的原因摆出来，比猜有用。
      let autoLine = "还没评估过（这轮没人收工）";
      try {
        let best = null;
        for (const st of autoState.values()) {
          if (st?.last && (!best || st.last.at > best.at)) best = st.last;
        }
        if (best) autoLine = `${new Date(best.at).toTimeString().slice(0, 5)}｜${best.why}`;
      } catch {
        autoLine = "读不到";
      }
      const readAt = (name) => {
        try {
          const v = String(JSON.parse(readFileSync(join(c.root, "index", name), "utf8")).at ?? "");
          const d = new Date(v);
          if (!v || Number.isNaN(d.getTime())) return v;
          const p2 = (n) => String(n).padStart(2, "0");
          // 存的是 UTC，给他看的是本地时间——不然「夜里整理 17:06」会让人以为跑错了。
          return `${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
        } catch {
          return "";
        }
      };
      const coldN = idx.books.filter((b) => b.cold).length;
      return {
        root: c.root,
        cwd,
        drawer,
        books: idx.books.length,
        newest,
        text: [
          `根目录：${c.root}`,
          `这台会话的目录：${cwd || "(取不到)"}`,
          `所以它在：${drawer === "work" ? "工作抽屉" : "生活抽屉"}`,
          `书架上：${idx.books.length} 本，最新一本是 ${newest || "(空)"}`,
          `借阅账：${used} 本被翻到过（检索记 n、常驻注入记 inj；刚改完还没重启时这里会是 0）`,
          `冷库：${coldN} 本（检索里压 0.75 分，排在活书后面，翻开还能读）`,
          `上次自动写评估：${autoLine}`,
          `夜里整理：${readAt("nightly.json") || "(还没跑过)"}`,
          `月度账：${readAt("monthly.json") || "(还没到第一次)"}`,
        ].join("\n"),
      };
    },
  };
}

function toolSearch(getCfg) {
  return {
    name: "sc_search",
    description:
      "在拾潮里按关键词找旧事。收的是关键词组，不是整句话——「烤鸭 吃」「插件 加载 失败」比「我上次吃烤鸭是在什么时候来着」准得多。返回书名、日期、摘要和文件路径，需要细节就用 sc_read 读原文。",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "关键词，空格分隔，2-5 个就够" },
        limit: { type: "number", description: "要几本，默认 8，最多 30" },
        expand: { type: "boolean", description: "要不要顺锚点再串出几本没直接命中的，默认 true" },
        drawer: {
          type: "string",
          enum: ["work", "life"],
          description: "只看某个抽屉。给了就是真筛，不是降权——想看「生活那本」时用",
        },
        box: {
          type: "string",
          enum: ["code", "doc", "meeting", "client", "ops", "req", "family", "health", "money", "food", "hobby", "misc"],
          description: "只看某个格子。同样是真筛",
        },
      },
      required: ["query"],
    },
    output: {
      schema: { type: "object" },
      render: (_a, out) => textOut(out.text ?? ""),
    },
    async execute(args, exec) {
      const c = getCfg(exec?.agent);
      const q = String(args?.query ?? "").trim();
      const n = Math.min(Math.max(Number(args?.limit ?? 8) || 8, 1), 30);
      if (!q) return { hits: [], text: "没给关键词。" };
      // 手动搜也按抽屉加权：看得到两边，只是脚边的先出来。
      const hits = search(c, q, n, {
        expand: args?.expand !== false,
        // 他自己点名要哪个抽屉就真筛；没点名才按当前工作台降权。
        drawer: args?.drawer === "life" || args?.drawer === "work" ? args.drawer : drawerOf(cwdOf(exec?.agent), c),
        drawerStrict: args?.drawer === "life" || args?.drawer === "work",
        box: args?.box ?? "",
      });
      // 字面翻完再走一步语义：换个说法、同义词、整句都不含关键词的旧事也能被翻出来。
      // 语义只看前两名——长问句的相似度区分不开（无关的书也能到 0.65），名次才可靠。
      // 名次内的命中一定要露头：字面凑满 n 条时也要从尾部腾位置，否则等于没接。
      // 向量服务没起来（或 python 不在）就按字面结果走，不报错。
      try {
        const sem = await vec.search(q, 12);
        if (sem.length) {
          const idx2 = loadIndex(c);
          const seen = new Set(hits.map((h) => h.book.id));
          const extra = [];
          for (let ri = 0; ri < sem.length; ri++) {
            const s = sem[ri];
            const b = idx2.byId.get(s.key);
            if (!b) continue;
            if (seen.has(b.id)) {
              const hit = hits.find((h) => h.book.id === b.id);
              if (hit) {
                hit.score += s.sim * 2;
                if (!hit.via) hit.via = `向量 ${s.sim.toFixed(2)}`;
              }
              continue;
            }
            if (ri >= 2) break;                  // 第三名往后不再补
            if (!(s.sim >= vec.SIM_FLOOR)) break; // 前两名都够不上就算了
            seen.add(b.id);
            extra.push({ book: b, score: s.sim * 2, via: `向量 ${s.sim.toFixed(2)}` });
          }
          if (extra.length) {
            const keep = Math.max(0, n - extra.length);
            hits.sort((a, b) => b.score - a.score);
            if (hits.length > keep) hits.length = keep;
            hits.push(...extra);
            hits.sort((a, b) => b.score - a.score);
          }
        }
      } catch { /* 向量只是补漏，翻不出来就按字面的走 */ }
      // 借阅账：翻到就算借过。记的是「被翻出来过」，不是「被采用」——
      // 环三的提常驻靠这条，所以宁可记宽一点。
      try {
        noteAccess(c, hits.map((h) => h.book.id), q, "read");
      } catch { /* 记账失败不影响翻书 */ }
      if (hits.length === 0) {
        return {
          hits: [],
          text: `「${q}」没翻到。换几个词试试，或者用 sc_recent 看最近的${args?.drawer || args?.box ? "；也可能只是这个抽屉/格子里没有，去掉筛选再搜一次" : ""}。`,
        };
      }
      const scope = [
        args?.drawer === "life" || args?.drawer === "work" ? (args.drawer === "life" ? "生活抽屉" : "工作抽屉") : "",
        BOXES[args?.box] ? `格子 ${BOX_NAME[args.box] ?? args.box}` : "",
      ].filter(Boolean).join("｜");
      const lines = [`「${q}」翻到 ${hits.length} 本${scope ? `（只看${scope}）` : ""}：`];
      for (const it of hits) {
        lines.push(fmtBook(it.book, true, it.via));
        lines.push(`  ${it.book.path}`);
      }
      return {
        hits: hits.map((it) => ({
          title: it.book.title,
          day: it.book.day,
          no: it.book.no,
          summary: it.book.summary,
          path: it.book.path,
          score: Number(it.score.toFixed(3)),
          via: it.via ?? null,
        })),
        text: lines.join("\n"),
      };
    },
  };
}

function toolRecent(getCfg) {
  return {
    name: "sc_recent",
    description: "看拾潮最近记下的几件事（不看关键词，按日期倒序）。想知道「这两天都发生了什么」时用它。",
    parameters: {
      type: "object",
      properties: { limit: { type: "number", description: "要几本，默认 10，最多 40" } },
    },
    output: {
      schema: { type: "object" },
      render: (_a, out) => textOut(out.text ?? ""),
    },
    async execute(args, exec) {
      const c = getCfg(exec?.agent);
      const n = Math.min(Math.max(Number(args?.limit ?? 10) || 10, 1), 40);
      const items = recent(c, n);
      if (items.length === 0) return { items: [], text: "书架是空的。" };
      const lines = [`最近 ${items.length} 件：`];
      for (const it of items) lines.push(fmtBook(it.book, false));
      return {
        items: items.map((it) => ({
          title: it.book.title,
          day: it.book.day,
          no: it.book.no,
          path: it.book.path,
        })),
        text: lines.join("\n"),
      };
    },
  };
}

// ------------------------------------------------------------------ 列书
//
// 检索是「想找什么」，列书是「那一格都有什么」。两抽屉以前只能靠搜，翻不到
// 就只能一本本碰——2026-12-03 补上这个口子。

function listBooks(c, spec = {}) {
  const idx = loadIndex(c);
  const dw = spec.drawer === "life" || spec.drawer === "work" ? spec.drawer : "";
  const bx = BOXES[spec.box] ? String(spec.box) : "";
  const tr = TRACKS.includes(spec.track) ? spec.track : "";
  const picked = idx.books.filter(
    (b) => (!dw || b.drawer === dw) && (!bx || b.box === bx) && (!tr || b.track === tr),
  );
  // 排序两种问法不一样：「那一格最近都有什么」和「那一格里最要紧的是哪几本」。
  const sorted = [...picked].sort((a, b) =>
    spec.recent === false
      ? scoreRank(b) - scoreRank(a) || String(b.day).localeCompare(String(a.day))
      : String(b.day).localeCompare(String(a.day)) || String(b.no).localeCompare(String(a.no)),
  );
  return { total: picked.length, books: sorted.slice(0, spec.limit ?? 20) };
}

function toolList(getCfg) {
  return {
    name: "sc_list",
    description:
      "看某一抽屉 / 某一格子 / 某一轨道里都有哪些书（不按关键词）。" +
      "想问「生活那本里都记了什么」「代码格子里最近写了哪些」时用它；" +
      "只想翻最近的用 sc_recent，想按词找用 sc_search。",
    parameters: {
      type: "object",
      properties: {
        drawer: { type: "string", enum: ["work", "life"], description: "只看这个抽屉" },
        box: {
          type: "string",
          enum: ["code", "doc", "meeting", "client", "ops", "req", "family", "health", "money", "food", "hobby", "misc"],
          description: "只看这个格子",
        },
        track: {
          type: "string",
          enum: ["user", "memory", "key", "project", "daily"],
          description: "只看这条轨道",
        },
        recent: { type: "boolean", description: "true=按日期倒序（默认），false=按分数从高到低" },
        limit: { type: "number", description: "要几本，默认 20，最多 60" },
      },
    },
    output: {
      schema: { type: "object" },
      render: (_a, out) => textOut(out.text ?? ""),
    },
    async execute(args, exec) {
      const c = getCfg(exec?.agent);
      const n = Math.min(Math.max(Number(args?.limit ?? 20) || 20, 1), 60);
      const { total, books } = listBooks(c, {
        drawer: args?.drawer,
        box: args?.box,
        track: args?.track,
        recent: args?.recent !== false,
        limit: n,
      });
      const scope = [
        args?.drawer === "life" ? "生活抽屉" : args?.drawer === "work" ? "工作抽屉" : "",
        BOXES[args?.box] ? `格子 ${BOX_NAME[args.box] ?? args.box}` : "",
        TRACKS.includes(args?.track) ? `轨道 ${TRACK_NAME[args.track] ?? args.track}` : "",
      ]
        .filter(Boolean)
        .join("｜");
      if (total === 0) {
        return { total: 0, text: scope ? `${scope}是空的。` : "书架是空的。" };
      }
      const lines = [`${scope || "全部"}共 ${total} 本，列前 ${books.length} 本：`];
      for (const b of books) lines.push(fmtBook(b, false));
      if (total > books.length) lines.push(`（还有 ${total - books.length} 本没列，加 limit 或缩范围）`);
      return {
        total,
        items: books.map((b) => ({ title: b.title, day: b.day, no: b.no, drawer: b.drawer ?? "", box: b.box ?? "", track: b.track ?? "", path: b.path })),
        text: lines.join("\n"),
      };
    },
  };
}

function toolJudge(getCfg) {
  return {
    name: "sc_judge",
    description:
      "让本机小模型（Qwen2.5-1.5B）把一批候选书过一遍，只回答「这本跟问题有关吗」。" +
      "它只出候选，最后挑哪本还是你自己拍——别把它的 yes 当判决。" +
      "服务没起会先拉起来（加载六秒上下），闲十分钟自己关，不常驻、不占开机。",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "要判的问题或关键词" },
        limit: { type: "number", description: "先取几本候选再判，默认 8，最多 20" },
      },
      required: ["query"],
    },
    output: {
      schema: { type: "object" },
      render: (_a, out) => textOut(out.text ?? ""),
    },
    async execute(args, exec) {
      const c = getCfg(exec?.agent);
      const q = String(args?.query ?? "").trim();
      if (!q) return { ok: false, text: "没给问题。" };
      const n = Math.min(20, Math.max(1, Number(args?.limit) || 8));
      const hits = search(c, q, n, {});
      if (!hits.length) return { ok: false, text: `「${q}」一本都没搜到，没什么可判的。` };
      const up = await ensureLlm();
      if (!up) {
        return {
          ok: false,
          text: `本机小模型没起来（${LLM_URL}）。先让该地址的 /health 可用；可选配置环境变量 SHICHAO_LLM_URL / SHICHAO_LLM_DIR。`,
        };
      }
      const docs = hits.map((h) => ({
        id: h.book.id,
        title: h.book.title,
        text: String(h.book.summary ?? "").slice(0, 400),
      }));
      let results = [];
      try {
        results = await llmJudge(q, docs);
        llmState.last = Date.now();
      } catch (e) {
        return { ok: false, text: `小模型判的时候出错：${e?.message ?? e}` };
      }
      const yes = new Set(results.filter((r) => r && r.yes === true).map((r) => String(r.id)));
      const lines = hits.map((h) => {
        const r = results.find((x) => String(x && x.id) === h.book.id);
        const mark = yes.has(h.book.id) ? "✓" : "·";
        const why = r && r.why ? `（${String(r.why).slice(0, 40)}）` : "";
        return `${mark} ${h.book.id}  ${h.book.title}${why}`;
      });
      return {
        ok: true,
        text: [
          `「${q}」：${hits.length} 本候选，小模型说有关的 ${yes.size} 本。`,
          "",
          ...lines,
          "",
          "它只是候选，别当判决——挑哪本你自己定。",
        ].join("\n"),
        results,
      };
    },
  };
}

function toolRead(getCfg) {
  return {
    name: "sc_read",
    description:
      "读一本书的原文。给书名里的一段、编号（如 2026-11-30-001）或文件路径都行。只在摘要不够、需要原话和上下文时用。",
    parameters: {
      type: "object",
      properties: {
        ref: { type: "string", description: "书名片段 / 编号 / 路径" },
        maxChars: { type: "number", description: "最多读多少字，默认 2000" },
      },
      required: ["ref"],
    },
    output: {
      schema: { type: "object" },
      render: (_a, out) => textOut(out.text ?? ""),
    },
    async execute(args, exec) {
      const c = getCfg(exec?.agent);
      const ref = String(args?.ref ?? "").trim();
      if (!ref) return { ok: false, text: "没给书名。" };
      const max = Math.min(Math.max(Number(args?.maxChars ?? 2000) || 2000, 200), 20000);
      const idx = loadIndex(c);

      // 先当路径试，再当编号试，最后当书名片段试。
      let target = null;
      if (ref.includes("/") || ref.includes("\\") || ref.endsWith(".md")) {
        target = isAbsolute(ref) ? ref : resolve(c.root, ref);
      }
      if (!target || !existsSync(target)) {
        const byNo = idx.books.find((b) => b.no === ref);
        if (byNo) target = byNo.path;
      }
      if (!target || !existsSync(target)) {
        const hits = search(c, ref, 1);
        if (hits.length) target = hits[0].book.path;
      }
      if (!target || !existsSync(target)) {
        return { ok: false, text: `没找到「${ref}」。先用 sc_search 或 sc_recent 定位。` };
      }
      // 借阅账：翻开一本才算真借。路径可能来自 ref，先在索引里把 id 找回来。
      try {
        const bk = idx.books.find((b) => b.path === target);
        if (bk) noteAccess(c, [bk.id], ref, "read");
      } catch { /* 忽略 */ }
      try {
        const body = readFileSync(target, "utf8");
        const cut = body.slice(0, max);
        return {
          ok: true,
          path: target,
          truncated: body.length > max,
          text: `# ${target}\n\n${cut}${body.length > max ? "\n…（截断）" : ""}`,
        };
      } catch (err) {
        return { ok: false, text: `读不了：${err?.message ?? err}` };
      }
    },
  };
}

// ------------------------------------------------------------------ 写书
//
// 写入跟拾潮的 L1 切分产出同一套格式：一个 md 一件事、头八行是卡片、正文在
// 「## 原文」下面。index/events.json 同步补一条，下一轮就能被 sc_search 翻到。
//
// 两件不做：不覆盖已有的书（同名加序号）、不自动生成别名问句（留到编目那环）。

// 书名就是文件名，脏字符必须清掉，否则 Windows 直接写不进去。
const TITLE_FULL = { "\\": "＼", "/": "／", ":": "：", "*": "＊", "?": "？", '"': "＂", "<": "＜", ">": "＞", "|": "｜" };
const TITLE_LIMIT = 60;

// 名字就是检索入口：非法字符换全角（不断词），长到 60 才断，优先断在标点。
function cleanTitle(s) {
  let t = String(s ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "无题";
  if (t.length > TITLE_LIMIT) {
    const head = t.slice(0, TITLE_LIMIT);
    let cut = -1;
    for (const [chs, need, keep] of [["。！？", 12, 1], ["：", 16, 0], ["，", 12, 0], ["、；", 12, 0]]) {
      let i = -1;
      for (const ch of chs) i = Math.max(i, head.lastIndexOf(ch));
      if (i >= need) {
        cut = i + keep;
        break;
      }
    }
    if (cut < 0) {
      const j = Math.max(head.lastIndexOf("\\"), head.lastIndexOf("/"));
      if (j >= Math.floor(TITLE_LIMIT * 0.6)) cut = j + 1;
    }
    t = cut > 0 ? head.slice(0, cut) : head.slice(0, TITLE_LIMIT - 1) + "…";
  }
  return t
    .replace(/[\\/:*?"<>|\r\n\t]/g, (c) => TITLE_FULL[c] || " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "") || "无题";
}

// 六格子：工作 6（代码/文档/会议/客户/运维/需求）+ 生活 6（家人/健康/钱/吃喝/兴趣/杂事）。
// 以前只有注释里提过一次，代码里一个格子都没有。这里按词表判，判不出就留空——
// 宁可空着，也别硬塞，塞错了以后按月调整会更乱。
const BOXES = {
  code: "代码",
  doc: "文档",
  meeting: "会议",
  client: "客户",
  ops: "运维",
  req: "需求",
  family: "家人",
  health: "健康",
  money: "钱",
  food: "吃喝",
  hobby: "兴趣",
  misc: "杂事",
};
const BOX_WORDS = {
  code: ["插件", "脚本", "函数", "编译", "报错", "接口", "端口", "配置", "部署", "仓库", "依赖", "版本", "打包", "进程", "服务", "数据库", "索引", "日志", "重启", "调试", "代码", "变量", "正则", "缓存", "补丁"],
  doc: ["文档", "说明", "手册", "README", "写作", "稿", "笔记", "纪要", "交接", "提纲", "排版"],
  meeting: ["会议", "开会", "讨论", "评审", "对齐", "汇报", "例会", "议题", "方案"],
  client: ["客户", "用户反馈", "需求方", "甲方", "对接", "交付", "合同", "报价", "签约"],
  ops: ["备份", "监控", "定时", "开机", "磁盘", "网络", "代理", "证书", "域名", "服务器", "机房", "端口", "防火墙", "账号", "权限"],
  req: ["需求", "功能", "方案", "设计", "计划", "目标", "验收", "反馈", "改进", "优先级"],
  family: ["妈妈", "爸爸", "姐姐", "妹妹", "弟弟", "哥哥", "嫂子", "家人", "亲戚", "孩子", "父母", "老婆", "老公", "生日", "过年", "回家", "报平安"],
  health: ["腰", "腿", "疼", "酸", "失眠", "感冒", "药", "医院", "体检", "累", "病", "身体", "睡觉", "困", "饿", "头疼", "发烧", "生病"],
  money: ["工资", "余额", "花钱", "买", "付款", "账单", "贵", "便宜", "理财", "存款", "开销", "充值"],
  food: ["吃饭", "饭", "饿", "喝水", "喝", "奶茶", "咖啡", "零食", "做饭", "外卖", "菜", "水果", "甜", "面", "火锅", "烧烤", "蛋糕", "早饭", "午饭", "晚饭", "夜宵", "想吃", "好吃", "烤鸭", "饺子", "粥", "吃"],
  hobby: ["游戏", "电影", "剧", "动漫", "音乐", "歌", "小说", "画", "旅行", "玩具", "表情包", "角色扮演", "剧情", "写真", "唱歌", "摄影", "健身", "读书"],
  misc: ["快递", "打扫", "搬家", "证件", "打印", "包裹", "收拾", "杂物"],
};

// 强词：命中一个就够定这一格。词表打分是「命中几个」，短句子常常只撞上一个词就落到空里，
// 于是像「修 DSH 插件的 contextWindow 溢出」这种明明是代码的，反而没格子。
const BOX_STRONG = {
  code: ["插件", "报错", "端口", "接口", "代码", "函数", "SQL", "部署", "重启", "数据库", "索引", "编译"],
  doc: ["文档", "手册", "README", "说明书", "交接"],
  meeting: ["会议", "开会", "纪要", "议程", "周会", "例会", "评审会"],
  client: ["客户", "甲方", "合同", "报价", "签约", "对接"],
  ops: ["备份", "监控", "防火墙", "证书", "服务器", "磁盘", "定时任务", "开机自启"],
  req: ["需求", "验收", "优先级", "产品经理"],
  family: ["妈妈", "爸爸", "家人", "生日", "过年", "报平安", "老婆", "老公"],
  health: ["头疼", "感冒", "失眠", "体检", "医院", "腰酸", "生病", "发烧"],
  money: ["工资", "余额", "账单", "理财", "存款", "付款", "花钱"],
  food: ["吃饭", "外卖", "奶茶", "咖啡", "火锅", "烧烤", "做饭", "零食", "夜宵"],
  hobby: ["游戏", "电影", "动漫", "小说", "表情包", "剧情", "写真", "角色扮演"],
  misc: ["快递", "搬家", "证件", "打印", "包裹"],
};
const BOX_NAME = { code: "代码", doc: "文档", meeting: "会议", client: "客户", ops: "运维", req: "需求", family: "家人", health: "健康", money: "钱", food: "吃喝", hobby: "兴趣", misc: "杂事" };
const WORK_BOXES = new Set(["code", "doc", "meeting", "client", "ops", "req"]);

function boxOf(text) {
  const t = String(text ?? "");
  // 先看强词：一个就够了。多个格子都有强词时按命中数比，平了保持 Object 顺序。
  const strong = Object.entries(BOX_STRONG)
    .map(([key, words]) => [key, words.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0)])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  if (strong.length) return strong[0][0];
  // 没有强词再看弱词，要撞上两个才算——一个词太容易误判。
  let best = "";
  let bestN = 0;
  for (const [key, words] of Object.entries(BOX_WORDS)) {
    let n = 0;
    for (const w of words) if (t.includes(w)) n += 1;
    if (n > bestN) {
      bestN = n;
      best = key;
    }
  }
  return bestN >= 2 ? best : "";
}

const pad3 = (n) => String(n).padStart(3, "0");
const two = (n) => String(n).padStart(2, "0");

function ymdOf(d = new Date()) {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

function hmOf(d = new Date()) {
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

// 编号取当天已有的最大号 +1，不覆盖别人写的书。
function nextNo(c, day) {
  const dir = join(c.root, "events", day);
  let max = 0;
  try {
    if (existsSync(dir)) {
      for (const f of readdirSync(dir)) {
        const m = /^(\d{1,3})-/.exec(f);
        if (m) max = Math.max(max, Number(m[1]));
      }
    }
  } catch { /* 目录不存在就当 0 */ }
  return max + 1;
}

// 索引整份读、加一条、原子写回。tmp+rename 是怕写一半崩了把 1158 条弄坏。
// ------------------------------------------------------------------ 借阅账
//
// 环三（提常驻 / 改名 / 降权）要回答「哪本书真的被用过」。以前 access.json 一直是
// 空的，所以「提常驻」只能凭分数猜——这就是环二环三空着的那半边。
// 这里只记两件事：被翻到几次、最后一次什么时候、用什么词翻到的。
// 写盘节流 15 秒一批：检索是热路径，不能每问一次就动盘。
const ACCESS_GAP_MS = 15000;
let accessState = { root: "", map: null, dirty: false, timer: null };

function accessFile(c) {
  return join(c.root, "index", "access.json");
}

function loadAccess(c) {
  if (accessState.root === c.root && accessState.map) return accessState.map;
  let m = {};
  try {
    const file = accessFile(c);
    if (existsSync(file)) m = JSON.parse(readFileSync(file, "utf8")) || {};
  } catch {
    m = {}; // 账坏了就重记，不影响检索
  }
  accessState = { root: c.root, map: m, dirty: false, timer: null };
  return m;
}

function flushAccess(c) {
  const st = accessState;
  if (!st.dirty || !st.map || (c && st.root !== c.root)) return;
  st.dirty = false;
  try {
    const file = accessFile(c);
    mkdirSync(join(c.root, "index"), { recursive: true });
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(st.map), "utf8");
    renameSync(tmp, file);
  } catch { /* 账本写不进去不该让检索失败 */ }
}

function noteAccess(c, ids, q, kind = "read") {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const m = loadAccess(c);
  const at = new Date().toISOString();
  const head = String(q ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  const counter = kind === "inject" ? "inj" : "n";
  for (const id of ids) {
    if (!id) continue;
    const cur = m[id] ?? { n: 0, inj: 0, last: "", q: [] };
    cur[counter] = (Number(cur[counter]) || 0) + 1;
    cur.last = at;
    const qs = Array.isArray(cur.q) ? cur.q : [];
    if (head && !qs.includes(head)) {
      qs.push(head);
      if (qs.length > 5) qs.shift();
    }
    cur.q = qs;
    m[id] = cur;
  }
  accessState.dirty = true;
  if (!accessState.timer) {
    accessState.timer = setTimeout(() => {
      accessState.timer = null;
      // c 是本函数的入参，闭包捕获；getCfg 只存在于 apply() 作用域，这里取不到
      try {
        flushAccess(c);
      } catch {
        /* 记账失败不能把宿主拽崩：这个回调在 timer 里，抛出去就是进程级异常 */
      }
    }, ACCESS_GAP_MS);
    // 别让这个计时器把宿主进程拽着不放。
    try { accessState.timer.unref?.(); } catch { /* 忽略 */ }
  }
}

function updateIndex(c, key, value) {
  const file = join(c.root, "index", "events.json");
  let all = {};
  try {
    if (existsSync(file)) all = JSON.parse(readFileSync(file, "utf8")) || {};
  } catch {
    all = {}; // 索引坏了也不能丢这次写入，重建会由整理那环补
  }
  all[key] = value;
  const tmp = `${file}.tmp`;
  mkdirSync(join(c.root, "index"), { recursive: true }); // 全新库没有 index/，不建就 ENOENT
  writeFileSync(tmp, JSON.stringify(all, null, 1), "utf8");
  renameSync(tmp, file);
  return Object.keys(all).length;
}

// 写一本书的公共件：sc_save 和自动写都走这里。返回 {ok,path,no,shelf,text}。
// ------------------------------------------------------------------ 书的类型
//
// 跟 mneme 那八种对齐。有类型的书以后能按类召回（「他定过什么规矩」「踩过哪些坑」），
// 没类型的也不影响检索——所以 type 是可选字段，老书一律没有。

const BOOK_TYPES = [
  "preference", // 他喜欢/不喜欢什么
  "project", // 项目状态与进展
  "decision", // 定下来的事（含纠正）
  "history", // 发生过什么
  "rejected_solution", // 走过但放弃的路
  "pitfall", // 坑与根因
  "constraint", // 硬约束
  "pattern", // 反复出现的规律
];

// ------------------------------------------------------------------ 五轨
//
// 2026-12-03 搬自 dsh-memory-evolve：书分五轨，前三轨每轮带在身上，后两轨
// 只按需检索。分轨不是为了整齐，是因为「他是什么样的人」和「上个月那个报错
// 怎么修的」不是一个东西——前者每轮都要在眼前，后者攒着等问。
const TRACKS = ["user", "memory", "key", "project", "daily"];
const TRACK_NAME = {
  user: "用户档案",
  memory: "全局事实",
  key: "项目关键",
  project: "项目流水",
  daily: "日常流水",
};
// 每轮注入的三轨。project / daily 不进——它们量大，等 sc_search 去翻。
const TRACK_INJECT = ["user", "memory", "key"];

function normTrack(x) {
  const t = String(x ?? "").trim().toLowerCase();
  return TRACKS.includes(t) ? t : "daily";
}

// 分数：null = 文件头里读不出来（不是 0，也不是 3）。排序时垫底，不许冒充最低分。
// 与拾潮插件那边（dsh-memory 的 scoreRank）保持同一套语义。
function scoreRank(b) {
  const s = b == null ? null : b.score;
  if (s === null || s === undefined) return -1;
  const n = Number(s);
  return Number.isFinite(n) ? n : -1;
}

// ------------------------------------------------------------------ 确认队列
//
// 2026-12-03 搬自 dsh-memory-evolve：我自己觉得该记的东西，不直接落盘，
// 先进队列等主人点头。理由是写进去的东西会真的改变我下一轮的行为，
// 判错了没人拦着就会一直错下去。
function queueFile(c) {
  return join(c.root, "queue", "pending.jsonl");
}

function appendPending(c, item) {
  const file = queueFile(c);
  mkdirSync(join(c.root, "queue"), { recursive: true });
  appendFileSync(file, JSON.stringify(item) + "\n", { encoding: "utf8" });
  return item;
}

function readPending(c) {
  const file = queueFile(c);
  if (!existsSync(file)) return [];
  const out = [];
  for (const ln of readFileSync(file, "utf8").split(/\r?\n/)) {
    const s = ln.trim();
    if (!s) continue;
    try {
      const it = JSON.parse(s);
      if (it && it.id) out.push(it);
    } catch {
      /* 坏行跳过，不能因为一行坏了整个队列打不开 */
    }
  }
  return out;
}

function writePending(c, list) {
  const file = queueFile(c);
  mkdirSync(join(c.root, "queue"), { recursive: true });
  writeFileSync(file + ".tmp", list.map((x) => JSON.stringify(x)).join("\n") + "\n", "utf8");
  renameSync(file + ".tmp", file);
}

// 队列里的一条长这样：{id, at, track, title, body, summary, score, anchors, type}
function pickPending(c, ids) {
  const all = readPending(c);
  if (!Array.isArray(ids) || ids.length === 0) return { all, picked: all };
  const want = new Set(ids.map((x) => String(x)));
  return { all, picked: all.filter((x) => want.has(String(x.id))) };
}

function saveBook(c, spec) {
  if (!String(spec?.title ?? "").trim()) return { ok: false, text: "没给书名。" };
  const body = String(spec?.body ?? "").trim();
  if (!body) return { ok: false, text: "没给正文。" };

  const type = BOOK_TYPES.includes(String(spec?.type ?? "")) ? String(spec.type) : "";
  const track = normTrack(spec?.track);
  const title = cleanTitle(spec.title);
  const now = spec.at instanceof Date ? spec.at : new Date();
  const day = ymdOf(now);
  const hm = spec.hm || hmOf(now);
  const no = nextNo(c, day);
  const fileNo = pad3(no);
  const id = `${day}-${fileNo}`;

  const summary = String(spec.summary ?? "").trim() || body.replace(/\s+/g, " ").slice(0, 60);

  // 格子：调用方给了就用给的，没给按书名 + 摘要 + 正文前 800 字判一次。
  // 判不出就空着——宁可没有，也别硬塞一个错的（格子是给人翻书用的路标）。
  const box = BOXES[spec.box] ? String(spec.box) : boxOf(`${title} ${summary} ${body.slice(0, 800)}`);
  // 生活六格默认归生活抽屉；调用方明确给了抽屉就听调用方的。
  const drawer = spec.drawer || (box && !WORK_BOXES.has(box) ? "life" : "work");
  const anchors = (Array.isArray(spec.anchors) ? spec.anchors : [])
    .map((x) => String(x ?? "").trim())
    .filter(Boolean)
    .slice(0, 6);
  // 别名 / 问句：同一件事的另外几种说法，只进检索，不进常驻（常驻要短）。
  const pick = (arr, n) =>
    (Array.isArray(arr) ? arr : []).map((x) => String(x ?? "").trim()).filter(Boolean).slice(0, n);
  const aliases = pick(spec.aliases, 6);
  const questions = pick(spec.questions, 6);
  const score = Math.min(Math.max(Number(spec.score ?? 2) || 2, 1), 5);
  const scoreReason = String(spec.scoreReason ?? "").trim();
  const who = String(spec.who ?? "主人").trim() || "主人";
  const src = String(spec.src ?? "dsh-session").trim() || "dsh-session";
  const time = spec.time ?? `${hm} → ${hm}`;

  const dir = join(c.root, "events", day);
  const file = join(dir, `${fileNo}-${title}.md`);
  const meta = [
    `时间：${time}`,
    `来源：${src}`,
    ...(type ? [`类型：${type}`] : []),
    `标题：${title}`,
    `摘要：${summary || "（无）"}`,
    anchors.length ? `锚点：${anchors.join("、")}` : "锚点：（无）",
    ...(aliases.length ? [`别名：${aliases.join("、")}`] : []),
    ...(questions.length ? [`问句：${questions.join("、")}`] : []),
    `分数：${score}${scoreReason ? `（${scoreReason}）` : ""}`,
    `编号：${id}`,
    `抽屉：${drawer}`,
    ...(box ? [`格子：${BOX_NAME[box] ?? box}`] : []),
    `轨道：${TRACK_NAME[track]}`,
  ];
  // raw = 调用方自己排好了行（自动写要按「主人：…」「我：…」分行，不能整段套一个 who）。
  const lines = spec.raw
    ? body.split(/\r?\n/).filter((ln) => ln.trim())
    : body.split(/\r?\n/).map((ln) => (ln.trim() ? `- ${hm} ${who}：${ln.trim()}` : ""));
  const content = `${meta.join("\n")}\n\n## 原文\n\n${lines.join("\n")}\n`;

  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, content, { encoding: "utf8", flag: "wx" }); // wx：同名不覆盖，撞了就报错
  } catch (err) {
    if (err?.code === "EEXIST") return { ok: false, text: `这本书已经存在：${file}` };
    return { ok: false, text: `写不进去：${err?.message ?? err}` };
  }

  let total = 0;
  try {
    total = updateIndex(c, join("events", day, `${fileNo}-${title}.md`), {
      no: id,
      day,
      file_no: fileNo,
      title,
      time,
      src,
      type,
      from: who,
      summary,
      score,
      score_reason: scoreReason,
      anchors,
      ...(aliases.length ? { aliases } : {}),
      ...(questions.length ? { questions } : {}),
      path: file,
      drawer,
      ...(box ? { box } : {}),
      track,
    });
  } catch (err) {
    // 书已经写进盘了，索引没更新会导致这一轮翻不到，必须说清楚而不是假装成功。
    return {
      ok: false,
      path: file,
      text: `书写了（${file}），但索引没更新：${err?.message ?? err}。用 sc_read 能读到，检索要等 index 重建。`,
    };
  }

  return {
    ok: true,
    path: file,
    no: id,
    shelf: total,
    text: `已上架：${id}《${title}》\n抽屉：${drawer}${box ? `｜格子：${BOX_NAME[box] ?? box}` : ""}｜轨道：${TRACK_NAME[track]}｜分数：${score}｜书架共 ${total} 本\n${file}`,
  };
}

function toolSave(getCfg) {
  return {
    name: "sc_save",
    description:
      "把一件事写成一本书存进拾潮。书名就是那句话本身——以后要靠它检索，所以要写成一句能认出这件事的话，不要写「记录」「备忘」这种空标题。" +
      "正文放原话或事实，摘要放一句概括。写完立刻能被 sc_search 翻到。" +
      "写的是结论，不是流水：user/memory/key 三轨每轮都会带在身上，只放「以后一直有用」的判断；" +
      "一次性的进展、当天的经过走 project/daily。想记但拿不准该不该记，传 pending=true 先进待确认队列。",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "书名，一句话说清这件事（如「插件加载不了是因为 app.asar 里有旧版本覆盖补丁」）",
        },
        text: { type: "string", description: "正文：原话、事实、结论。多行用换行分。" },
        summary: { type: "string", description: "摘要一句话。不给就取正文前 60 字。" },
        anchors: {
          type: "array",
          items: { type: "string" },
          description: "锚点词，2-5 个（人名、项目、关键词），用来串起别的书",
        },
        aliases: {
          type: "array",
          items: { type: "string" },
          description: "别名：这件事还能叫什么（可选，最多 6 个）。只进检索，不进常驻。",
        },
        questions: {
          type: "array",
          items: { type: "string" },
          description: "问句：以后别人可能怎么问这件事（可选，最多 6 个）。只进检索，不进常驻。",
        },
        score: { type: "number", description: "重要度 1-5：5 定案 / 4 决定 / 3 推进 / 2 日常 / 1 碎事。默认 2" },
        scoreReason: { type: "string", description: "为什么给这个分，一句话" },
        type: {
          type: "string",
          enum: [...BOOK_TYPES],
          description:
            "这算哪一类（可选）：preference 偏好 / project 项目 / decision 定下来的事 / history 发生过什么 / " +
            "rejected_solution 放弃的路 / pitfall 坑与根因 / constraint 硬约束 / pattern 反复出现的规律",
        },
        who: { type: "string", description: "谁说的，默认「主人」" },
        src: { type: "string", description: "来源，默认 dsh-session" },
        track: {
          type: "string",
          enum: [...TRACKS],
          description:
            "轨道（可选，默认 daily）：user 你是谁/偏好/说话方式（每轮带）｜memory 全局事实与环境（每轮带）｜" +
            "key 当前项目的约定决策架构踩坑（每轮带）｜project 项目进展流水（按需查）｜daily 当天流水（按需查）",
        },
        box: {
          type: "string",
          enum: Object.keys(BOXES),
          description: "格子（可选）：code 代码 / doc 文档 / meeting 会议 / client 客户 / ops 运维 / req 需求 / family 家人 / health 健康 / money 钱 / food 吃喝 / hobby 兴趣 / misc 杂事。不给就按标题与正文判，判不出留空。",
        },
        drawer: {
          type: "string",
          enum: ["work", "life"],
          description: "抽屉（可选）：work 工作 / life 生活。不给就按当前会话目录与 workPrefixes 判定，不按格子推。",
        },
        pending: {
          type: "boolean",
          description: "true = 不直接上架，先放进待确认队列，等主人点了才落盘（我自己想记的东西该走这条）",
        },
      },
      required: ["title", "text"],
    },
    output: {
      schema: { type: "object" },
      render: (_a, out) => textOut(out.text ?? ""),
    },
    async execute(args, exec) {
      const c = getCfg(exec?.agent);
      if (!args?.title || !String(args.title).trim()) return { ok: false, text: "没给书名。" };
      if (!String(args?.text ?? "").trim()) return { ok: false, text: "没给正文。" };
      const track = normTrack(args?.track);
      // 确认制：我自己想记的先排队。写进去的东西会真的改变下一轮的行为，
      // 判错了没人拦就会一直错下去。
      if (args?.pending === true) {
        const item = appendPending(c, {
          id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
          at: new Date().toISOString(),
          track,
          title: cleanTitle(args.title),
          body: String(args.text).trim(),
          summary: String(args?.summary ?? "").trim(),
          score: Math.min(Math.max(Number(args?.score ?? 3) || 3, 1), 5),
          anchors: (Array.isArray(args?.anchors) ? args.anchors : []).slice(0, 6),
          type: BOOK_TYPES.includes(String(args?.type ?? "")) ? String(args.type) : "",
        });
        const n = readPending(c).length;
        return {
          ok: true,
          pending: true,
          id: item.id,
          text: `先进队列了，没上架：《${item.title}》\n轨道：${TRACK_NAME[track]}｜队列里现在 ${n} 条\n等主人点了才落成书。`,
        };
      }
      const out = saveBook(c, {
        title: args.title,
        body: args.text,
        summary: args?.summary,
        anchors: args?.anchors,
        aliases: args?.aliases,
        questions: args?.questions,
        score: args?.score,
        scoreReason: args?.scoreReason,
        type: args?.type,
        who: args?.who,
        src: args?.src,
        track,
        box: args?.box,
        drawer: args?.drawer || drawerOf(cwdOf(exec?.agent), c),
      });
      if (out.ok) noteManualSave(exec?.agent);
      return out;
    },
  };
}

// ------------------------------------------------------------------ 五轨常驻块
//
// user / memory / key 三轨每轮带在身上，不靠检索——「我是谁、他怎么说话、这个
// 项目的死规矩」这类东西检索是检索不到的，因为他不会专门去问。project / daily
// 不进：它们量大且只在被问到的时候才有用，交给 sc_search。
function renderTracks(c) {
  const idx = loadIndex(c);
  const books = Array.isArray(idx?.books) ? idx.books : [];
  const budget = Math.max(200, Number(c.trackBudget ?? 1000) - 80); // 留 80 字给末尾两行说明
  const lines = [];
  let used = 0;
  let truncated = 0;
  // 按轨分桶、user → memory → key 依次填，不是三轨混在一起按分数排。
  // 混排的后果实测过：key 有 130 本、user 只有 3 本，按分数倒序 key 会把预算吃光，
  // 「我是谁、他怎么说话」一条都进不来——那才是最不能少的两类。
  for (const track of TRACK_INJECT) {
    const list = books
      .filter((b) => normTrack(b.track) === track)
      .sort(
        (a, b) =>
          scoreRank(b) - scoreRank(a) ||
          String(b.id).localeCompare(String(a.id)),
      );
    for (const b of list) {
      const sm = String(b.summary ?? "").trim().slice(0, 50);
      // 迁移进来的书摘要就是标题的截断，重复一遍白占预算。比较前把标点、空格、
      // 日期都剃掉——「主人 指出我…」和「主人 2026-11-02 指出我…」是同一句。
      const bare = (s) =>
        String(s)
          .replace(/\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?/g, "")
          .replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, "");
      const nt = bare(b.title);
      const ns = bare(sm);
      const dup = !ns || ns.startsWith(nt.slice(0, 8)) || nt.startsWith(ns.slice(0, 8));
      const ln = `· [${TRACK_NAME[track]}] ${b.title}${dup ? "" : `：${sm}`}`;
      // 行正文 + join("\n") 的那个换行符。原来只算 ln.length，每行漏 1 字，
      // 30 行就漏 30，实测注入块比预算多出 18 字就是这里。
      const cost = ln.length + 1;
      if (used + cost > budget) {
        truncated += 1;
        continue;
      }
      used += cost;
      lines.push(ln);
    }
  }
  if (lines.length === 0) return "";
  const tail = truncated ? `\n（还有 ${truncated} 条没放下，要看得用 sc_search）` : "";
  return `【拾潮 · 常驻】\n${lines.join("\n")}${tail}\n（这些是每轮都在的底；具体经过另用 sc_search 翻。）`;
}

// ------------------------------------------------------------------ 确认队列的两个工具

function toolPending(getCfg) {
  return {
    name: "sc_pending",
    description:
      "看待确认队列：哪些是我自己想记、但还没上架的书。上架要主人点头，用 sc_confirm。" +
      "队列里的东西不参与检索、不会被注入。",
    parameters: { type: "object", properties: {} },
    output: { schema: { type: "object" }, render: (_a, out) => textOut(out.text ?? "") },
    async execute(_args, exec) {
      const c = getCfg(exec?.agent);
      const list = readPending(c);
      if (list.length === 0) return { ok: true, count: 0, text: "队列是空的。" };
      const lines = list.map((it, i) => {
        const t = TRACK_NAME[normTrack(it.track)];
        return `${i + 1}. 《${it.title}》　[${t}｜${it.score} 分]　${it.summary || ""}\n   id: ${it.id}`;
      });
      return {
        ok: true,
        count: list.length,
        text: `待确认 ${list.length} 条：\n${lines.join("\n")}\n\n要上架用 sc_confirm（传 id，或给空数组=全部上架），不要就 reject: true。`,
      };
    },
  };
}

function toolConfirm(getCfg) {
  return {
    name: "sc_confirm",
    description:
      "处置待确认队列里的书：不传 ids 或给空数组 = 全部；reject: true = 驳回（直接丢掉，不落盘）。" +
      "上架会真正写成 md 书进索引。",
    parameters: {
      type: "object",
      properties: {
        ids: { type: "array", items: { type: "string" }, description: "要处置的条目 id，空=全部" },
        reject: { type: "boolean", description: "true = 驳回不落盘" },
      },
    },
    output: { schema: { type: "object" }, render: (_a, out) => textOut(out.text ?? "") },
    async execute(args, exec) {
      const c = getCfg(exec?.agent);
      const { all, picked } = pickPending(c, args?.ids);
      if (picked.length === 0) return { ok: false, text: "队列里没有这几条。" };
      if (args?.reject === true) {
        const rest = all.filter((x) => !picked.includes(x));
        writePending(c, rest);
        return { ok: true, rejected: picked.length, text: `驳回 ${picked.length} 条，队列剩 ${rest.length} 条。` };
      }
      const done = [];
      const failed = [];
      for (const it of picked) {
        const out = saveBook(c, {
          title: it.title,
          body: it.body,
          summary: it.summary,
          anchors: it.anchors,
          score: it.score,
          scoreReason: "主人确认后上架",
          type: it.type,
          track: it.track,
          who: "主人",
          src: "confirmed",
          drawer: drawerOf(cwdOf(exec?.agent), c),
        });
        if (out?.ok) done.push(`${out.no}《${it.title}》`);
        else failed.push(`《${it.title}》：${out?.text ?? "写失败"}`);
      }
      const rest = all.filter((x) => !picked.includes(x));
      writePending(c, rest);
      if (done.length) noteManualSave(exec?.agent);
      const tail = failed.length ? `\n没上架：\n${failed.join("\n")}` : "";
      return {
        ok: done.length > 0,
        saved: done.length,
        text: `上架 ${done.length} 条：\n${done.join("\n")}\n队列剩 ${rest.length} 条。${tail}`,
      };
    },
  };
}

// ------------------------------------------------------------------ 自动写书（A1）
//
// 为什么要有：sc_save 靠模型自己记得调，不调就没有新书；mneme 一停，第二天的
// 记忆就空着。可又不能每轮都写——今天这个库一天已经有一百九十多本，再叠流水
// 就不是记忆是日志。
// 所以照 mneme 的 sleepScheduler 那个思路：一轮收工（idle）才开始计时，静默满
// 阈值才落笔一次；这中间又有动静就重新计时。
// 「这段值不值得记」的判据抄 .tools/memory/l1_split.py 的 score_of——那套在真实
// 流水上跑了一个月，比现编的准。

// 2026-12-02 收紧：原来只要出现「必须」「记住」就算定事，一句「这个参数必须传吗？」
// 也能拿 5 分。「下次」「回头」更是我每轮都在说，却算成他许了承诺。判据太松的代价
// 是每四分钟一本没人会翻的流水，所以把「出现过某个词」换成「出现了结论」。
const DECIDE_RE =
  /就(?:这么|这样)定|决定了|定下来|以后都|以后就|以后要|以后得|别再|不许|拍板|不是让你|我说的是|我想要的不是|不是要(?:你|我)|不要(?:用|走|再|给)|必须|一律|规矩是|定个规矩|只能|不准|记着/;
// 踩坑只认把原因说出来、把东西修好的句子。提问里的「报错」不算。
const FIX_RE =
  /根因|原因(?:是|就是)|踩坑了|坑在|修好了|已经修|原来是|原来它|找到(?:了)?问题|是因为|真因|根源是|根子是|卡在|断点|绕不过|问题出在/;
// 承诺只认说出口的应承，不认「下次」「回头」这种随口一说的词。
const PROMISE_RE =
  /答应了|答应你|说好了|我一定|我会去|我来做|我来(?:理|处理|看|改|弄|写|补)|我去(?:理|处理|改|弄)|我记下|我回头把|(?:理|处理|改|弄|写|补|修)完/;
// 情绪/身体只认他真在说自己的状态；「我家里有台旧电脑」不是。
const FEEL_RE =
  /难受|难过|疼|痛|不舒服|发烧|头疼|失眠|睡不着|好累|太累|撑不住|羡慕|害怕|焦虑|委屈|想哭/;
const TRIVIAL_RE =
  /^[\s。，、！？~….,!?]*(?:好|好的|嗯+|哦+|收到|行|可以|哈+|谢了|谢谢|在吗|在不在|ok)[\s。，、！？~….,!?]*$/i;

// 每个会话一份计时状态。key 用 agent.id：agent 对象不保证每次都是同一个。
const autoState = new Map();
// 单日总数是全局的：按会话各算 30 本，五个会话就是 150 本，书架会被淹掉。
let autoDay = "";
let autoDayCount = 0;
// 插件起来的时刻。这之前的事一律不自动写（重启后历史很长）。
let bootAt = Date.now();
// 模型手写过一本的时刻，用来避免「它刚写完，自动写又补一遍」。
const manualAt = new WeakMap();

function noteManualSave(agent) {
  try {
    if (agent) manualAt.set(agent, Date.now());
  } catch {
    /* 忽略 */
  }
}

function autoOf(agent) {
  const id = String(agent?.id ?? "?");
  let st = autoState.get(id);
  if (!st) {
    // 只认插件起来之后发生的事：重启后整份历史都在 snapshotEvents 里，
    // 不设这条基线会把昨天之前的老对话再补写一遍。
    st = { timer: null, cursor: 0, since: bootAt };
    autoState.set(id, st);
  }
  return st;
}

// 一段消息文本。content 可能是字符串、也可能是 {type:'text',text} 块。
function contentText(content) {
  if (!Array.isArray(content)) return "";
  const out = [];
  for (const p of content) {
    if (typeof p === "string") out.push(p);
    else if (p && typeof p.text === "string" && (p.type === undefined || p.type === "text")) out.push(p.text);
  }
  return out.join("\n").trim();
}

// 这些来源的 user/message 不是他打的字：运行时上下文、注入的指令文件、插件、
// 系统提醒、工具回填。把它们当「主人的原话」写进书里，第二天就认不出来了。
const NON_HUMAN_KIND = new Set([
  "runtime-context",
  "agent-instructions",
  "plugin",
  "system",
  "tool",
  "developer",
]);

// 兜一层内容判据：有些注入不带 source，光看开头就知道不是人话。
// 2026-12-21：微信桥把整段聊天记录注入成 user/message，前缀是
// 「以下是微信私聊/群聊「…」最近的聊天记录」；不滤掉会被当成主人的原话，
// 里面的「记着」「修好了」会把整段聊天记录写成 5 分/4 分的自动书。
const NOISE_RE =
  /^\s*(?:【处境】|【拾潮|<system-reminder>|Time sampled |Current working directory:|Current DeepSeek Harness|You are the root agent|以下是微信(?:私聊|群聊)(?:「[^」\n]*」)?最近的聊天记录)/;

function isNoise(text) {
  return NOISE_RE.test(text);
}

function oneLine(s, max) {
  return String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

// 从会话事件里捞出「主人说了什么 / 我说了什么」，工具结果和请求头一律跳过。
function turnsFrom(events, afterSeq) {
  const out = [];
  if (!Array.isArray(events)) return out;
  for (const e of events) {
    const seq = Number(e?.seq ?? 0);
    if (seq && seq <= afterSeq) continue;
    const at = Number.isFinite(Number(e?.time)) ? Number(e.time) : 0;
    if (e?.type === "user/message") {
      const kind = e?.data?.source?.kind;
      // 插件、系统、运行时上下文（时间戳/处境/工作目录）塞进来的假用户消息不是他说的。
      if (NON_HUMAN_KIND.has(kind)) continue;
      const text = contentText(e?.data?.content);
      if (!text || isNoise(text)) continue;
      out.push({ who: "主人", text: oneLine(text, 800), at });
      continue;
    }
    if (e?.type === "assistant/message") {
      const text = contentText(e?.data?.message?.content);
      if (!text) continue;
      out.push({ who: "我", text: oneLine(text, 800), at });
    }
  }
  return out;
}

function firstSentence(s) {
  const t = String(s ?? "")
    .replace(/^[>\s#*\-]+/, "")
    .trim();
  const i = t.search(/[。！？!?\n]/);
  const head = i > 0 ? t.slice(0, i) : t;
  return head.replace(/\s+/g, " ").trim();
}

// 打分：只认他自己说的话。我自己说「下次换个卡」「就这么定了」都不该算成他定了事——
// 2026-12-02 之前这里测的是全部对话拼串，于是「下次」「回头」每轮都命中，白写一堆流水。
function scoreTurns(turns) {
  const mine = turns.filter((t) => t.who === "主人").map((t) => t.text);
  const said = mine.join("\n");
  // 承诺是「我说的」：他说「你回头把这事理一理」不算他许了诺，是我应下了才算。
  const mySaid = turns.filter((t) => t.who === "我").map((t) => t.text).join("\n");
  const why = [];
  // 问句里的「必须」是疑问，不是定案——「这个参数必须传吗？」原来拿 5 分就死在这。
  const asked = (s) => /[？?]\s*$/.test(String(s).trim());
  if (mine.some((s) => !asked(s) && DECIDE_RE.test(s))) {
    return { score: 5, reason: "主人当场把事定死了（决定/纠正/立规矩）" };
  }
  let base = 2;
  if (FIX_RE.test(said)) {
    base = 4;
    why.push("踩到坑并把原因说清了");
  }
  if (mine.some((s) => FEEL_RE.test(s))) {
    base = Math.max(base, 4);
    why.push("主人在说自己的情绪或身体");
  }
  if (PROMISE_RE.test(mySaid)) {
    base = Math.max(base, 3);
    why.push("应承了一件事");
  }
  if (mine.length === 0) {
    base = Math.min(base, 2);
    why.push("没有主人的原话，只是我在跑");
  } else if (mine.every((s) => TRIVIAL_RE.test(s.trim()))) {
    base = Math.min(base, 1);
    why.push("只是寒暄确认");
  }
  // 通篇都是他抛过来的问句、又没有一句成了结论：那是问答，不是一件事。
  // （「这个参数必须传吗？」就死在这一条上，原来它拿 5 分。）
  if (mine.length && mine.every((s) => /[？?]\s*$/.test(s.trim())) && base < 4) {
    base = Math.min(base, 2);
    why.push("通篇是问句，没有一句成了结论");
  }
  // 他说的话都短到没有信息量，即使命中词也撑不起一本书。
  if (mine.length && mine.every((s) => s.trim().length < 12) && base < 5) {
    base = Math.min(base, 2);
    why.push("他说的话都太短，撑不起一本书");
  }
  if (why.length === 0) why.push("日常推进，没定事也没踩坑");
  return { score: Math.max(1, Math.min(5, base)), reason: why.join("；") };
}

// 书名就是检索入口，得是他那句话本身，不是我的概述。
function titleFrom(turns) {
  const mine = turns.filter((t) => t.who === "主人");
  const pick =
    mine.find((t) => DECIDE_RE.test(t.text)) ||
    mine.find((t) => FIX_RE.test(t.text)) ||
    mine[mine.length - 1] ||
    turns[0];
  let s = firstSentence(pick?.text ?? "");
  if (s.length < 4) s = oneLine(turns.map((t) => t.text).join(" "), 24);
  return s.slice(0, 40) || "一段没名字的对话";
}

function summaryFrom(turns) {
  const him = turns.find((t) => t.who === "主人");
  const me = [...turns].reverse().find((t) => t.who === "我");
  return [firstSentence(him?.text ?? "").slice(0, 90), firstSentence(me?.text ?? "").slice(0, 90)]
    .filter(Boolean)
    .join("；")
    .slice(0, 180);
}

// 自动写的书不带 type 就只是一堆无标记的流水；按内容给个粗分类，别猜太细。
function typeFor(turns, drawer) {
  const mine = turns
    .filter((t) => t.who === "主人")
    .map((t) => t.text)
    .join("\n");
  const all = turns.map((t) => t.text).join("\n");
  if (DECIDE_RE.test(mine)) return "decision";
  if (FIX_RE.test(all)) return "pitfall";
  if (FEEL_RE.test(mine)) return "history";
  return drawer === "life" ? "history" : "project";
}

function bodyFrom(c, turns) {
  const lines = [];
  let used = 0;
  for (const t of turns.slice(-Math.max(2, c.autoMaxTurns))) {
    const hm = t.at ? hmOf(new Date(t.at)) : hmOf(new Date());
    const line = `- ${hm} ${t.who}：${oneLine(t.text, 500)}`;
    if (used + line.length > c.autoMaxChars) break;
    lines.push(line);
    used += line.length;
  }
  return lines.join("\n");
}

function armAuto(c, agent) {
  if (!c.autoSave || !agent?.id) return;
  const st = autoOf(agent);
  if (st.timer) {
    clearTimeout(st.timer);
    st.timer = null;
  }
  st.timer = setTimeout(
    () => {
      st.timer = null;
      try {
        flushAuto(c, agent);
      } catch {
        /* 自动写挂了不能拖累会话 */
      }
    },
    Math.max(1000, Number(c.autoIdleMs) || 900000),
  );
  // 计时器不该撑着进程不退出。
  try {
    st.timer.unref?.();
  } catch {
    /* 忽略 */
  }
}

function flushAuto(c, agent) {
  if (!c.autoSave) return;
  const st = autoOf(agent);
  // 每次评估都留一句「为什么」。这条链以前是哑的：0 本，谁知道卡在哪一环。
  const mark = (why, extra) => {
    st.last = { at: Date.now(), why, ...(extra || {}) };
    return null;
  };
  const events = agent?.session?.snapshotEvents?.();
  if (!Array.isArray(events) || events.length === 0) return mark("读不到会话事件");
  const turns = turnsFrom(events, st.cursor).filter((t) => !t.at || t.at >= st.since);
  st.cursor = events.reduce((m, e) => (Number(e?.seq) > m ? Number(e.seq) : m), st.cursor);
  // 一来一回不算一段对话。
  if (turns.length < 2) return mark(`这段只有 ${turns.length} 条人话，凑不成段`);
  // 这段里它自己已经手写过一本，就别补第二遍。
  const manual = manualAt.get(agent) ?? 0;
  if (manual && manual >= (turns[0].at || 0)) return mark("这段我已经手写过一本");
  const { score, reason } = scoreTurns(turns);
  const need = Number(c.autoMinScore ?? 4);
  if (score < need) return mark(`打 ${score} 分，不够 ${need}：${reason}`);
  const day = ymdOf(new Date());
  if (autoDay !== day) {
    autoDay = day;
    autoDayCount = 0;
  }
  const cap = Number(c.autoDayCap ?? 30);
  if (autoDayCount >= cap) return mark(`今天已经写了 ${autoDayCount} 本，到上限 ${cap}`);
  const body = bodyFrom(c, turns);
  if (!body) return mark("正文拼不出来");
  const drawer = drawerOf(cwdOf(agent), c);
  const out = saveBook(c, {
    title: titleFrom(turns),
    body,
    summary: summaryFrom(turns),
    score,
    scoreReason: reason,
    type: typeFor(turns, drawer),
    who: "auto",
    src: "auto",
    drawer,
    raw: true,
  });
  if (out?.ok) {
    autoDayCount += 1;
    return mark(`写了 1 本（${score} 分）`);
  }
  return mark(`写失败：${oneLine(out?.text ?? "原因不明", 80)}`);
}
// 小模型（图书管理员）：用一次起一次、闲十分钟自己关。
// 主人不许挂常驻脚本与计划任务，所以它活在插件进程里，不占开机、不常驻显存。
// 打包版：小模型服务是可选的。若已在默认端口跑着可直接用；
// 也可用环境变量 SHICHAO_LLM_URL / SHICHAO_LLM_DIR 覆盖（目录需含 librarian.py 和 .venv/Scripts/python.exe）。
const LLM_DIR = process.env.SHICHAO_LLM_DIR || "";
const LLM_URL = process.env.SHICHAO_LLM_URL || "http://127.0.0.1:11500";
const LLM_IDLE_MS = 10 * 60 * 1000;
const llmState = { proc: null, last: 0, timer: null };

async function llmHealth(ms = 1500) {
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(`${LLM_URL}/health`, { signal: ac.signal });
      return r.ok;
    } finally {
      clearTimeout(t);
    }
  } catch {
    return false;
  }
}

function armLlmIdle() {
  if (llmState.timer) clearTimeout(llmState.timer);
  llmState.timer = setTimeout(() => {
    llmState.timer = null;
    try {
      // 上一次真用过之后还不到十分钟，就再等一轮，别把刚热起来的模型掐了。
      if (Date.now() - llmState.last < LLM_IDLE_MS - 60 * 1000) {
        armLlmIdle();
        return;
      }
      llmState.proc?.kill();
      llmState.proc = null;
    } catch {
      /* 收不收小模型都不该把宿主拖崩：这是 timer 回调，抛出去就是进程级异常 */
    }
  }, LLM_IDLE_MS);
  try {
    llmState.timer.unref?.();
  } catch { /* 忽略 */ }
}

async function ensureLlm() {
  if (await llmHealth()) {
    llmState.last = Date.now();
    armLlmIdle();
    return true;
  }
  if (!LLM_DIR) return false;
  if (!llmState.proc) {
    try {
      const py = join(LLM_DIR, ".venv", "Scripts", "python.exe");
      if (!existsSync(py)) return false;
      llmState.proc = spawn(py, ["librarian.py"], {
        cwd: LLM_DIR,
        stdio: "ignore",
        windowsHide: true,
      });
      llmState.proc.on?.("exit", () => {
        llmState.proc = null;
      });
    } catch {
      return false;
    }
  }
  // 加载模型要六秒上下，给三十秒的余量；第一次跑还要读盘。
  for (let i = 0; i < 30; i += 1) {
    await new Promise((r) => setTimeout(r, 1000));
    if (await llmHealth()) {
      llmState.last = Date.now();
      armLlmIdle();
      return true;
    }
  }
  return false;
}

async function llmJudge(query, docs) {
  const r = await fetch(`${LLM_URL}/judge`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, docs }),
  });
  const j = await r.json();
  return Array.isArray(j?.results) ? j.results : [];
}

// ------------------------------------------------------------------ 夜里整理（环二 / 环三）
//
// 主人不许挂计划任务，这两环就活在插件进程里：起来时算好下一次 03:10，到点跑一遍，
// 跑完再排下一天。宿主关着就自然跳过——第二天醒来还会排。
//
// 只出候选：不删书、不改名、不降权。删和改是他点头之后的事，红线里写过。
const NIGHT_HOUR = 3;
const NIGHT_MIN = 10;

function normKey(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[\s，。、；：""''（）()【】\[\]!?？,.;:·]/g, "");
}

// 字符二元组的 Jaccard。摘要短、中文没有空格，按词比没意义。
function dupGrams(s) {
  const t = String(s ?? "").replace(/\s+/g, "");
  const g = new Set();
  for (let i = 0; i + 1 < t.length; i += 1) g.add(t.slice(i, i + 2));
  return g;
}

function dupSim(a, b) {
  const A = dupGrams(a);
  const B = dupGrams(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const g of A) if (B.has(g)) n += 1;
  return n / (A.size + B.size - n);
}

// 两本书的正文（去掉卡片头、去了来源注释）。读失败就返回空串，不算相似。
function bodyOf(b) {
  try {
    const t = readFileSync(b.path, "utf8");
    const i = t.indexOf("## 原文");
    return (i >= 0 ? t.slice(i + 5) : t)
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/mneme-id:[^\n]*/gi, "")
      .trim();
  } catch {
    return "";
  }
}

function findDups(idx, max = 300) {
  const byTitle = new Map();
  const out = [];
  for (const b of idx.books) {
    if (b.src === "auto") continue; // 自动写出来的流水本来就容易撞，先不点名
    const k = normKey(b.title);
    if (k.length < 6) continue;
    const hit = byTitle.get(k);
    if (hit) {
      const sim = Math.round(dupSim(hit.summary, b.summary) * 100) / 100;
      // 同名不等于同一件事。跨天同名多半是日报、例行检查各写了一次；
      // 同一天、摘要又像，才是「一件事写了两遍」。
      // 但摘要像也会被骗：同一件事换个说法，摘要就够像了，正文却要补细节。
      // 所以再读两份正文比一遍，只有正文也像的才标 merge。
      const bs = Math.round(dupSim(bodyOf(hit), bodyOf(b)) * 100) / 100;
      const sameDay = Boolean(hit.day) && hit.day === b.day;
      out.push({
        a: hit.id,
        b: b.id,
        why: sameDay ? "同日同名" : "跨天同名",
        sim,
        bodySim: bs,
        kind: sameDay && sim >= 0.5 && bs >= 0.6 ? "merge" : "same-name",
      });
      if (out.length >= max) return out;
    } else {
      byTitle.set(k, b);
    }
  }
  return out;
}

let nightsched = null;

function runNightly(c) {
  const idx = loadIndex(c);
  const at = new Date().toISOString();
  const dups = findDups(idx);
  // 环三：按借阅账排热榜。提常驻靠它，不靠分数猜。
  const acc = loadAccess(c);
  const weight = (v) => (Number(v?.n) || 0) * 2 + (Number(v?.inj) || 0);
  const hot = Object.entries(acc)
    .filter(([, v]) => weight(v) > 0)
    .sort((a, b) => weight(b[1]) - weight(a[1]))
    .slice(0, 50)
    .map(([id, v]) => ({ id, n: Number(v?.n) || 0, inj: Number(v?.inj) || 0, last: v?.last || "" }));
  const dir = join(c.root, "index");
  try {
    mkdirSync(dir, { recursive: true });
    const write = (name, obj) => {
      const f = join(dir, name);
      const tmp = `${f}.tmp`;
      writeFileSync(tmp, JSON.stringify(obj, null, 1), "utf8");
      renameSync(tmp, f);
    };
    const kinds = {};
    for (const d of dups) kinds[d.kind] = (kinds[d.kind] ?? 0) + 1;
    write("dups.json", { at, pairs: dups, kinds });
    write("hot.json", { at, hot });
    write("nightly.json", { at, books: idx.books.length, dups: dups.length, hot: hot.length });
  } catch { /* 整理产物写不进去不该影响检索 */ }
  // 借阅账落在内存里，跑完要落一次盘，不然重启就丢了。
  try {
    flushAccess(c);
  } catch { /* 忽略 */ }
  return { at, dups: dups.length, hot: hot.length };
}

// ---------------------------------------------------------------- 月度那一环
// 夜里是「今晚有多少重复、谁被翻得最多」，月度是「整个库该不该动」：
// 重核一遍重复候选、把沉底满一年的列出来、看冷库的分数分布、看多大一片没人翻。
// 一律只出账，删书、搬书、改分数都不在这一步做。
const MONTHLY_DAY = 1;
const MONTHLY_HOUR = 3;
const MONTHLY_MIN = 20;
const PURGE_DAYS = 365;
let monthlysched = null;

function nextMonthlyAt(now = new Date()) {
  const d = new Date(now.getTime());
  d.setHours(MONTHLY_HOUR, MONTHLY_MIN, 0, 0);
  d.setDate(MONTHLY_DAY);
  if (d.getTime() <= now.getTime()) {
    d.setMonth(d.getMonth() + 1);
    d.setDate(MONTHLY_DAY); // setMonth 会把 31 号顶到下个月，得钉回来
  }
  return d.getTime();
}

function runMonthly(c) {
  const idx = loadIndex(c);
  const at = new Date().toISOString();
  const now = Date.now();

  const dups = findDups(idx, 1000);
  const kinds = {};
  for (const d of dups) kinds[d.kind] = (kinds[d.kind] ?? 0) + 1;

  // 冷库：沉底满一年该清了（decay.py 的 PURGE_DAYS 也是 365），但只出清单。
  let coldState = {};
  try {
    coldState = JSON.parse(readFileSync(join(c.root, "state", "cold.json"), "utf8"));
  } catch {
    coldState = {};
  }
  // 到期的冷库书：台账只记 decay.py 搬走的，冷库里还可能有别的来路，
  // 所以以目录里真实存在的文件为准，台账有日期就用台账、没有就退回文件 mtime。
  // 只列清单，删不删人定。
  const coldDue = [];
  try {
    const coldRoot = join(c.root, "cold");
    for (const day of readdirSync(coldRoot)) {
      const ddir = join(coldRoot, day);
      let names = [];
      try {
        names = readdirSync(ddir);
      } catch {
        continue;
      }
      for (const name of names) {
        if (!name.endsWith(".md")) continue;
        const rel = `cold/${day}/${name}`;
        const key = rel.replace(/\//g, "\\");
        let t = Date.parse(coldState[key] ?? coldState[rel] ?? "");
        if (!Number.isFinite(t)) {
          try {
            t = statSync(join(ddir, name)).mtimeMs;
          } catch {
            continue;
          }
        }
        const days = Math.floor((now - t) / 86400000);
        if (days >= PURGE_DAYS) coldDue.push({ id: rel, sunkAt: new Date(t).toISOString(), days });
      }
    }
  } catch {
    /* 没有 cold 目录就算了 */
  }

  // 冷库的分数分布：只读卡片头，不整本读。
  const coldScore = {};
  let coldTotal = 0;
  for (const b of idx.books) {
    if (!b.cold) continue;
    coldTotal += 1;
    let s = "?";
    try {
      const head = readFileSync(b.path, "utf8").slice(0, 400);
      const m = head.match(/分数：[ \t]*(\d+)/);
      if (m) s = m[1];
    } catch {
      /* 读不到就记 ? */
    }
    coldScore[s] = (coldScore[s] ?? 0) + 1;
  }

  // 三十天没被翻过的：只算借阅账里有记录、且最后一条早于三十天的。
  // 账是空的说明还没接入习惯，这时候报个数没有意义。
  const acc = loadAccess(c);
  let stale30 = 0;
  for (const v of Object.values(acc)) {
    const last = Date.parse(String(v?.last ?? ""));
    if (Number.isFinite(last) && (now - last) / 86400000 >= 30) stale30 += 1;
  }

  const out = {
    at,
    books: idx.books.length,
    dups: dups.length,
    kinds,
    coldTotal,
    coldScore,
    coldDue,
    stale30,
  };
  const dir = join(c.root, "index");
  try {
    mkdirSync(dir, { recursive: true });
    const f = join(dir, "monthly.json");
    writeFileSync(`${f}.tmp`, JSON.stringify(out, null, 1), "utf8");
    renameSync(`${f}.tmp`, f);
  } catch {
    /* 月度账写不进去不该影响检索 */
  }
  return out;
}

function armMonthly(c) {
  try {
    if (monthlysched) clearTimeout(monthlysched);
  } catch {
    /* 忽略 */
  }
  // setTimeout 的安全上限约 24.8 天，而一个月比它长——直接排会被当成 1 毫秒立刻触发。
  // 所以按 12 小时一段等，到点才真跑，跑完再排下一次。
  const tick = () => {
    const ms = nextMonthlyAt() - Date.now();
    const step = Math.min(Math.max(ms, 60000), 12 * 3600 * 1000);
    monthlysched = setTimeout(() => {
      monthlysched = null;
      if (ms <= step) {
        try {
          runMonthly(c);
        } catch {
          /* 月度挂了不能拖累会话 */
        }
      }
      try {
        armMonthly(c);
      } catch {
        /* 排不上下一次就算了：月度账晚一天出，比把回调扔崩强 */
      }
    }, step);
    try {
      monthlysched.unref?.();
    } catch {
      /* 忽略 */
    }
  };
  tick();
}

function armNightly(c) {
  try {
    if (nightsched) clearTimeout(nightsched);
  } catch { /* 忽略 */ }
  const now = new Date();
  const next = new Date(now);
  next.setHours(NIGHT_HOUR, NIGHT_MIN, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  nightsched = setTimeout(() => {
    nightsched = null;
    try {
      runNightly(c);
    } catch { /* 夜里整理挂了不能拖累会话 */ }
    try {
      armNightly(c);
    } catch {
      /* 排不上下一次也没关系，明天宿主起来还会重排 */
    }
  }, Math.max(60000, next - now));
  try { nightsched.unref?.(); } catch { /* 忽略 */ }
}

// ------------------------------------------------------------------ 挂载

export function apply(ctx, config) {
  let c = cfg(config);
  // 按会话目录选书架：命中 isolatedRoots 的换成它自己的根，其余照旧共用主根。
  // 只在「能拿到会话目录」时生效；拿不到就按主根走，和以前一样。
  const getCfg = (agent) => {
    const list = c.isolatedRoots;
    if (!Array.isArray(list) || list.length === 0) return c;
    const cwd = flat(cwdOf(agent));
    if (!cwd) return c;
    for (const r of list) {
      if (r && r.prefix && r.root && cwd.startsWith(flat(r.prefix))) {
        return { ...c, root: r.root, isolated: true };
      }
    }
    return c;
  };
  // 隔离工作区里，别家记忆插件的工具也得摘掉：它们的根通常是写死的绝对路径，
  // 换不了根。留着它们，一句
  // 「你还记得吗」就能把主书架翻出来——那这个工作区就不算空。
  // 拾潮自己的 sc_* 不动：它们已经按 agent 换根，写进空书架是应该的。
  const MEM_TOOLS = [
    "memory",
    "memory_recall",
    "memory_day",
    "memory_pack",
    "memory_run",
    "her_memory",
    "douyin_recall",
    "douyin_remember",
    "dsh-memory-recent",
  ];
  ctx.on("agent/created", ({ agent } = {}) => {
    try {
      if (!getCfg(agent)?.isolated) return;
      const tools = agent?.ctx?.tools;
      if (!tools) return;
      let tries = 0;
      const attempt = () => {
        try {
          const view = tools.view?.(agent) ?? null;
          const visible = Array.isArray(view?.visible) ? view.visible.map(String) : null;
          if (!visible || !visible.length) throw new Error("no visible tools");
          const allow = visible.filter((n) => !MEM_TOOLS.includes(n));
          const dispose = tools.restrict({ allow });
          try {
            agent.ctx.effect?.(() => dispose);
          } catch {
            /* 拿不到 effect 靠父级回滚 */
          }
        } catch {
          // 工具表还没长齐就等两百毫秒再来，her-memory 也是这么干的。
          if (tries < 15) {
            tries += 1;
            setTimeout(attempt, 200);
            return;
          }
          // 藏不住就拦：guard 同步 deny，作用域同样只在当前 agent 上。
          try {
            if (typeof tools.guard === "function") {
              tools.guard((exec) =>
                MEM_TOOLS.includes(String(exec?.name ?? "")) ? "这个工作区是空的，没有任何记忆。" : undefined,
              );
            }
          } catch {
            /* 都不行就静默，别把会话弄坏 */
          }
        }
      };
      attempt();
    } catch {
      /* 隔离不能把会话弄坏 */
    }
  });

  // 这一版插件是什么时候起来的：比它早的会话事件不再自动补写。
  bootAt = Date.now();

  // 环二环三：夜里整理（重复候选 + 热榜），等 03:10 那一下。不挂计划任务。
  try {
    armNightly(c);
  } catch { /* 排不上就算了，检索不受影响 */ }

  // 月度那一环：每月 1 号 03:20，出重复、冷库到期、冷库分数、三十天没翻过的账。同样不挂计划任务。
  try {
    armMonthly(c);
  } catch { /* 排不上就算了 */ }

  // 【处境】：每轮固定的底——我是谁、说话方式、最近他说了什么。
  // 这一段原本由 graph-recall 供，清掉它之后改由拾潮自己读 state.md。
  ctx.inject(["systemPrompt"], (promptCtx) => {
    const handle = promptCtx.systemPrompt.context({
      name: "shichao-state",
      order: 87,
      // state.md 是主记忆的一部分：空书架的工作区不该背主书架的处境，
      // 和书一起按 root 走——隔离根下一律不注入这段。
      text: (ictx) => {
        try {
          return getCfg(ictx?.agent)?.isolated ? "" : stateText();
        } catch {
          return "";
        }
      },
    });
    return () => {
      try {
        handle?.dispose?.();
      } catch { /* 忽略 */ }
    };
  });

  // 五轨常驻：user / memory / key 每轮带在身上，排在检索块之前。
  ctx.inject(["systemPrompt"], (promptCtx) => {
    const handle = promptCtx.systemPrompt.context({
      name: "shichao-tracks",
      order: 86,
      text: (ictx) => {
        try {
          return renderTracks(getCfg(ictx?.agent));
        } catch {
          return "";
        }
      },
    });
    return () => {
      try {
        handle?.dispose?.();
      } catch { /* 忽略 */ }
    };
  });

  // 注入：每轮按当前目录锁抽屉，再按问句挑书。
  ctx.inject(["systemPrompt"], (promptCtx) => {
    const handle = promptCtx.systemPrompt.context({
      name: "shichao",
      order: 88,
      text: (ictx) => {
        try {
          const cc = getCfg(ictx?.agent);
          // 没拿到他这句问的话，就什么都不注入——每轮糊六本无关的书比不给更糟。
          // 他要看最近的可以直接用 sc_recent。
          const q = questionOf(ictx);
          if (!q) return "";
          // 2026-12-14 主人：别把整句丢给检索，先提词；提不出实词就别注入。
          const keys = keysOf(q);
          if (!keys) return "";
          const drawer = drawerOf(cwdOf(ictx?.agent), cc);
          // ||| 是给「短句带上文」用的分隔符，检索前换成空格，别让它进分词。
          const items = search(cc, keys, cc.injectItems, { drawer }).filter(
            (it) => it.score >= cc.minScore,
          );
          if (items.length === 0) return "";
          // 常驻注入单独记 inj：它比手动搜索更能说明「这条一直在眼前」。
          try {
            noteAccess(cc, items.map((it) => it.book.id), q, "inject");
          } catch { /* 忽略 */ }
          return renderBlock(cc, items, drawer, q);
        } catch {
          return "";
        }
      },
    });
    return () => {
      try {
        handle?.dispose?.();
      } catch { /* 忽略 */ }
    };
  });

  // 自动写书：会话一收工（idle）就开始计时，静默够久才落一本。
  // 宿主这版没有 turn/end，status 只在 running <-> idle 那一下变，正好是我们要的点。
  try {
    ctx.on("agent/status", (payload = {}) => {
      try {
        const agent = payload?.agent;
        const status = payload?.status;
        if (!agent?.id) return;
        if (status === "running") {
          // 又有动静了，计时作废。
          const st = autoState.get(String(agent.id));
          if (st?.timer) {
            clearTimeout(st.timer);
            st.timer = null;
          }
          return;
        }
        if (status !== "idle") return;
        armAuto(getCfg(agent), agent);
      } catch {
        /* 自动写出问题不能影响这一轮 */
      }
    });
  } catch {
    /* 宿主没有事件总线时就不自动写，别让插件整个起不来 */
  }

  // 工具：查书四件套。用主 ctx 注册（跟 dsh-her-memory 同一写法），
  // 注入回传的 ctx 上没有 effect，别在那里注册。
  for (const def of [
    toolWhere(getCfg),
    toolSearch(getCfg),
    toolJudge(getCfg),
    toolRecent(getCfg),
    toolList(getCfg),
    toolRead(getCfg),
    toolSave(getCfg),
    toolPending(getCfg),
    toolConfirm(getCfg),
  ]) {
    ctx.effect(() => ctx.tools.register(def), `dsh-shichao: ${def.name}`);
  }

  return {
    reconfigure(next) {
      c = cfg(next);
    },
  };
}

// 只给自测用：把判据露出来，好在临时脚本里拿真实句式核对分数。
// 生产路径不引用它，删掉也不影响插件运行。
// 测试出口：把纯函数挂出来，用 `import()` 就能验，不用再从源码里抽字符串拼
// new Function（那条路踩过一次——抽错一段，测的是空气）。只挂不产生副作用的东西。
export const __forTest = {
  cfg,
  isNoise,
  turnsFrom,
  scoreTurns,
  titleFrom,
  typeFor,
  cleanTitle,
  boxOf,
  normKey,
  dupGrams,
  dupSim,
  findDups,
  nextMonthlyAt,
  loadIndex,
  loadAccess,
  loadHot,
  search,
  llmHealth,
  saveBook,
  listBooks,
  readPending,
  // 工具工厂也露出来：只有真调 execute 才能抓到「函数写了没接线」和未定义变量。
  toolWhere,
  toolSearch,
  toolRead,
  toolSave,
  toolRecent,
  toolList,
  toolPending,
  toolConfirm,
  toolJudge,
  writePending,
};
