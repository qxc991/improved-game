// 《晴雨之间》 — story, characters and world data.
// Everything the player reads lives here so the world can stay a little magical.

export const GAME_META = {
  title: '晴雨之间',
  english: 'BETWEEN SUN & RAIN',
  version: '1.2.0',
  tagline: '把平凡的一天，过成想珍藏的天气。',
  subtitle: '一场关于两个人、六处烟火与七种天空的慢生活纯爱物语。',
  savedAt: '2026.12.23',
};

export const CHARACTERS = {
  zhixia: {
    id: 'zhixia',
    name: '林知夏',
    english: 'LIN ZHIXIA',
    role: '公司上班族',
    roleLong: '创意文案 · 晨星创意',
    badge: '她',
    tagline: '把温柔写进每一页文档。',
    intro: '在晨星创意写文案的姑娘。认真、慢热，常常把“没关系”挂在嘴边，却总忘记给自己留一点休息的时间。',
    quote: '“等这场雨停了，我们一起去看海吧。”',
    traits: ['温柔慢热', '容易疲惫', '认真生活'],
    energyMax: 78,
    energyStart: 63,
    walkSpeed: 4.45,
    runSpeed: 5.9,
    drain: 0.15,
    idleRecover: 0.006,
    start: { x: -24, z: 39.65, facing: 'north' },
    palette: {
      hair: '#3f3049', hairLight: '#5d486a', skin: '#ffe0cd', skinShade: '#f3b8a1',
      top: '#607dac', topLight: '#7793bf', bottom: '#d8c5aa', blouse: '#fff2e1',
      ribbon: '#d99391', shoes: '#493e59', accessory: '#f4c97a', bag: '#a77659',
    },
    dialogueStyle: 'soft',
  },
  wanqing: {
    id: 'wanqing',
    name: '苏晚晴',
    english: 'SU WANQING',
    role: '家庭主妇',
    roleLong: '生活主理人 · 晴雨小筑',
    badge: '她',
    tagline: '把一日三餐，过成闪闪发光的诗。',
    intro: '把小日子打理得热气腾腾的姑娘。爱笑、爱花、爱逛菜场，总能在最平常的事情里，找到一点点甜。',
    quote: '“饭要趁热吃，话要慢慢说。”',
    traits: ['元气满满', '热爱烟火气', '家务小能手'],
    energyMax: 100,
    energyStart: 96,
    walkSpeed: 4.7,
    runSpeed: 6.3,
    drain: 0.055,
    idleRecover: 0.02,
    start: { x: -24, z: 39.65, facing: 'north' },
    palette: {
      hair: '#9c5d3d', hairLight: '#c48658', skin: '#ffe3cf', skinShade: '#f4ae96',
      top: '#ee947b', topLight: '#f6b297', bottom: '#f5cd9a', blouse: '#fff0d5',
      ribbon: '#8cba8d', shoes: '#925e50', accessory: '#ffd36f', bag: '#c58d61',
    },
    dialogueStyle: 'bright',
  },
};

// x / z are world coordinates. `reach` is used for naming the place on the HUD.
export const ZONES = [
  { id: 'home', name: '晴雨小筑', kind: '家', x: -23.5, z: 31, radius: 15.5, bgm: 'home', map: [-23.5, 30.5], accent: '#ef9c84' },
  { id: 'park', name: '风铃公园', kind: '公园', x: -25, z: -24, radius: 21.5, bgm: 'park', map: [-25, -25], accent: '#7fba8d' },
  { id: 'company', name: '晨星创意', kind: '公司', x: 30, z: -27, radius: 21.2, bgm: 'company', map: [30, -28], accent: '#6f8cbd' },
  { id: 'market', name: '朝露菜场', kind: '菜市场', x: -36, z: 11.5, radius: 12.3, bgm: 'market', map: [-36, 10], accent: '#df8e6d' },
  { id: 'supermarket', name: '晴日超市', kind: '超市', x: 36.5, z: 12.5, radius: 13.2, bgm: 'supermarket', map: [36, 10], accent: '#66b1aa' },
  { id: 'seaside', name: '听海栈道', kind: '海边', x: 0, z: 62, radius: 29, bgm: 'seaside', map: [0, 58], accent: '#6ca8d8' },
  { id: 'plaza', name: '晴雨广场', kind: '小镇中心', x: 0, z: 5.5, radius: 11, bgm: 'plaza', map: [0, 5.5], accent: '#e7ad5e' },
];

export const LANE_ZONE = { id: 'lane', name: '梧桐小路', kind: '晴雨小镇', bgm: 'plaza', accent: '#b9a88c' };

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

export function locateZone(x, z) {
  // Ocean & pier belong to the seaside soundscape.
  if (z > 42.5) return ZONE_BY_ID.seaside;
  let best = null;
  let bestScore = Infinity;
  for (const zone of ZONES) {
    const d = Math.hypot(x - zone.x, z - zone.z) / zone.radius;
    if (d <= 1 && d < bestScore) { best = zone; bestScore = d; }
  }
  return best || LANE_ZONE;
}

const zhiPalette = CHARACTERS.zhixia.palette;
const wanPalette = CHARACTERS.wanqing.palette;

export const NPCS = [
  {
    id: 'xiaoman', name: '小满', role: '追风的小孩', zone: 'park', x: -14.6, z: -28.9, facing: 0.22, reach: 3.1,
    palette: { hair: '#5a3b2d', hairLight: '#80583d', skin: '#ffe0c4', top: '#f4d46b', bottom: '#ec947a', blouse: '#fff4dd', ribbon: '#78b6c9', shoes: '#c76f61', accessory: '#fff3ce', bag: '#9bc7b0' },
    look: { scale: 0.72, hair: 'bob', hat: 'sunhat', child: true, freckles: true },
    greeting: '小满正踮着脚，数树梢上晃来晃去的风铃。',
    lines: [
      { who: '小满', text: '姐姐！你听，风铃在给云朵伴奏呢。' },
      { who: '小满', text: '我在等那只白鸽子回来。它昨天答应过我，要带一朵最软的云给我。' },
      { who: '你', text: '那它今天也许在排队买糖炒栗子。' },
    ],
    choices: [
      { label: '把口袋里的饼干分她一块', reply: '小满笑得眼睛弯成了月牙：“谢谢姐姐！分你一半好运气！”', effect: { energy: 4, bond: 0 } },
      { label: '挥挥手，继续慢慢走', reply: '小满认真地朝你挥手：“要开心呀——”' },
    ],
    repeat: [
      { who: '小满', text: '风又吹过来啦，姐姐你今天有没有笑？' },
      { who: '你', text: '笑了。现在也笑着呢。' },
    ],
  },
  {
    id: 'chenbo', name: '陈伯', role: '公园的老朋友', zone: 'park', x: -20.2, z: -18.9, facing: 0.32, reach: 2.8,
    palette: { hair: '#d8d5cf', hairLight: '#f3f0e8', skin: '#f2c6a5', top: '#9db493', bottom: '#7b7d8e', blouse: '#e8e2d0', ribbon: '#c49c6a', shoes: '#5e514c', accessory: '#fff2ce', bag: '#bf9c73' },
    look: { scale: 0.93, hair: 'short', hat: null, grandpa: true, glasses: true, beard: true },
    greeting: '陈伯把一小把面包屑放进掌心，长椅边的鸽子都探过头来。',
    lines: [
      { who: '陈伯', text: '小姑娘，走累了吧？这公园的椅子啊，不催人。' },
      { who: '陈伯', text: '心上下雨的时候，就来坐一会儿。你看，云再厚，也总有漏光的地方。' },
      { who: '你', text: '陈伯今天喂的是哪几只鸽子？' },
    ],
    choices: [
      { label: '在长椅上坐一会儿', reply: '陈伯把报纸分给你一半。风从水面上吹来，你忽然觉得，肩膀轻了一点。', effect: { energy: 12, minutes: 15 }, rest: true },
      { label: '道声谢，继续去忙', reply: '陈伯笑眯眯地摆摆手：“去吧去吧，记得慢慢走。”' },
    ],
    repeat: [
      { who: '陈伯', text: '今天的云长得真好看。像我家老婆子蒸的棉花糖。' },
      { who: '你', text: '那一定很甜。' },
    ],
  },
  {
    id: 'linshen', name: '林婶', role: '朝露菜场的蔬果摊主', zone: 'market', x: -29.2, z: 13.8, facing: -0.35, reach: 2.6,
    palette: { hair: '#4e3a39', hairLight: '#70534d', skin: '#ffd8b5', top: '#8ab08e', bottom: '#cc8065', blouse: '#f6ecd3', ribbon: '#e9c37d', shoes: '#6c5147', accessory: '#fff2c6', bag: '#b27b55' },
    look: { scale: 0.97, hair: 'bun', apron: '#f1c770', round: true },
    greeting: '林婶一边把番茄码成小山，一边朝你招了招手。',
    lines: [
      { who: '林婶', text: '来啦？今天的青菜是清早从地里摘的，叶子上还挂着露水呢。' },
      { who: '林婶', text: '挑菜和过日子一个道理，别光看漂不漂亮，得看看根扎得稳不稳。' },
      { who: '你', text: '林婶，给我来一把最新鲜的。' },
    ],
    linesByCharacter: {
      wanqing: [
        { who: '林婶', text: '晚晴来啦！今天的番茄沙瓤的，炖汤最甜。给你留了一小篮。' },
        { who: '苏晚晴', text: '林婶最懂我。再要一把带露水的小青菜，晚上给知夏煮面。' },
        { who: '林婶', text: '哎哟，你们俩啊，把日子过得比这摊子上的颜色还好看。' },
      ],
      zhixia: [
        { who: '林婶', text: '知夏下班啦？瞧你累的，带把青菜回去，让晚晴给你煮碗热汤面。' },
        { who: '林知夏', text: '谢谢林婶……那我再挑两个番茄。她喜欢。' },
        { who: '林婶', text: '会惦记人，是好福气。快回去吧，别让家里人等急了。' },
      ],
    },
    choices: [
      { label: '接过林婶塞来的小番茄', reply: '番茄在掌心圆滚滚的，带着太阳的温度。林婶笑呵呵地又塞了一个给你路上吃。', effect: { energy: 6 } },
      { label: '笑着道别，去别处逛逛', reply: '“慢走啊——想吃啥再回来！”林婶的声音追着你跑了好远。' },
    ],
    repeat: [
      { who: '林婶', text: '今天的风是甜的，你闻见没有？' },
      { who: '你', text: '闻见了，是番茄味的。' },
    ],
  },
  {
    id: 'aze', name: '阿泽', role: '晴日超市的理货员', zone: 'supermarket', x: 39.8, z: 20.3, facing: 0.12, reach: 2.6,
    palette: { hair: '#333b4b', hairLight: '#526176', skin: '#fbd9bd', top: '#67b4ac', bottom: '#4e627b', blouse: '#f5f0de', ribbon: '#f0bd64', shoes: '#414653', accessory: '#ffd56b', bag: '#b7a385' },
    look: { scale: 1.0, hair: 'short', hat: 'cap', apron: '#78bbae', boyish: true },
    greeting: '阿泽推着一摞刚拆箱的牛奶，朝你露出一个爽朗的笑。',
    lines: [
      { who: '阿泽', text: '欢迎光临晴日超市！牛奶在靠窗的乳品货架，今天刚到，日期可新鲜了。' },
      { who: '阿泽', text: '要是拿不定主意，就想想今天想和谁一起吃早饭。挑给她的，准没错。' },
      { who: '你', text: '那我得挑一瓶最甜的。' },
    ],
    choices: [
      { label: '请他帮忙拿最上面那瓶', reply: '阿泽踮脚把牛奶递给你：“这瓶是今天的幸运款，瓶盖上的小花最圆！”', effect: { energy: 3 } },
      { label: '自己踮脚去拿', reply: '你够到了！阿泽在旁边鼓掌：“漂亮！这瓶一定特别好喝。”' },
    ],
    repeat: [
      { who: '阿泽', text: '今天也元气满满吗？我们超市的苹果在打折，要不要来两个？' },
      { who: '你', text: '下次一定。' },
    ],
  },
  {
    id: 'qiaoqiao', name: '乔乔', role: '晨星创意的设计搭档', zone: 'company', x: 21.0, z: -14.2, facing: 0.2, reach: 2.6,
    palette: { hair: '#4f3343', hairLight: '#7d4e61', skin: '#ffdcc4', top: '#d7879e', bottom: '#4c5273', blouse: '#fff0e1', ribbon: '#f4c25e', shoes: '#4b3f52', accessory: '#ffe18a', bag: '#a77984' },
    look: { scale: 0.96, hair: 'bob', hat: null, glasses: true, bag: 'tote' },
    greeting: '乔乔端着一杯冰美式，靠在露台的栏杆上晒太阳。',
    lines: [
      { who: '乔乔', text: '哟，这不是我们的大文案吗？我刚刚又看见你对着屏幕叹气了。' },
      { who: '乔乔', text: '文档是写不完的，但晚霞不等人。写完这页就出去走走吧。' },
      { who: '林知夏', text: '……你每次都说得很有道理。' },
    ],
    linesByCharacter: {
      wanqing: [
        { who: '乔乔', text: '你来找知夏呀？她刚刚还在念叨，说今天想早点下班陪你看海。' },
        { who: '苏晚晴', text: '那我就不催她啦。替我把这杯热牛奶放在她桌上好不好？' },
        { who: '乔乔', text: '包在我身上。你们俩真是……甜得我咖啡都不用加糖了。' },
      ],
      zhixia: [
        { who: '乔乔', text: '哟，这不是我们的大文案吗？我刚刚又看见你对着屏幕叹气了。' },
        { who: '乔乔', text: '文档是写不完的，但晚霞不等人。写完这页就出去走走吧。' },
        { who: '林知夏', text: '……你每次都说得很有道理。' },
      ],
    },
    choices: [
      { label: '接过她递来的薄荷糖', reply: '清凉的气息在舌尖化开。乔乔眨眨眼：“提神吧？记得欠我一杯奶茶。”', effect: { energy: 5 } },
      { label: '和她碰一下手里的杯子', reply: '“叮”的一声，像今天一个小小的高光时刻。', effect: { energy: 3 } },
    ],
    repeat: [
      { who: '乔乔', text: '去吧去吧，别让等你的人等太久。' },
      { who: '你', text: '知道啦，乔管家。' },
    ],
  },
  {
    id: 'azhan', name: '阿湛', role: '在海边等光的人', zone: 'seaside', x: -20.5, z: 50.2, facing: 0.15, reach: 2.9,
    palette: { hair: '#3b414f', hairLight: '#5c667e', skin: '#f2c7a7', top: '#7ba4ba', bottom: '#d5bf9e', blouse: '#fbf2df', ribbon: '#e88372', shoes: '#6e5c50', accessory: '#f6d074', bag: '#56667c' },
    look: { scale: 1.0, hair: 'short', hat: 'beret', camera: true },
    greeting: '阿湛举起相机，又放下。他望着海面，像在等一封很慢的信。',
    lines: [
      { who: '阿湛', text: '我在这儿等了很多天，想拍一张“刚好有人一起看海”的照片。' },
      { who: '阿湛', text: '光啊，不是越多越好。有时候，刚好照亮身边那个人，就够了。' },
      { who: '你', text: '那你今天等到了吗？' },
    ],
    choices: [
      { label: '请他帮忙拍一张背影', reply: '快门轻轻响了一声。阿湛笑眯眯地把取景框给你看：“你看，今天的海风都偏爱你。”', effect: { energy: 5, bond: 1 } },
      { label: '不打扰他等光', reply: '阿湛点点头：“慢走。愿你也等到自己的好天气。”' },
    ],
    repeat: [
      { who: '阿湛', text: '今天的云层厚度刚刚好，会有一场很漂亮的晚霞。' },
      { who: '你', text: '那我可要好好看看。' },
    ],
  },
];

export const NPC_BY_ID = Object.fromEntries(NPCS.map((n) => [n.id, n]));

// A physical station is a place in the world that can be used with E / the touch button.
export const STATIONS = {
  'company-clock': {
    id: 'company-clock', zone: 'company', x: 31.0, z: -24.35, reach: 2.8, label: '前台打卡机', verb: '打上班卡',
    look: { y: 1.5, accent: '#ffd274' },
  },
  'company-desk': {
    id: 'company-desk', zone: 'company', x: 9.4, z: -19.9, reach: 2.85, label: '木桌上的电脑', verb: '整理文档',
    look: { y: 1.8, accent: '#ffd274' },
  },
  'company-meeting': {
    id: 'company-meeting', zone: 'company', x: 15.6, z: -19.5, reach: 3.1, label: '露台圆桌', verb: '参加例会',
    look: { y: 1.7, accent: '#ffd274' },
  },
  'company-tea': {
    id: 'company-tea', zone: 'company', x: 37.4, z: -20.3, reach: 2.95, label: '小茶车', verb: '泡一杯热茶',
    look: { y: 1.8, accent: '#ffd274' },
  },
  'sea-letter': {
    id: 'sea-letter', zone: 'seaside', x: -2.6, z: 82.0, reach: 2.85, label: '潮声邮筒', verb: '记下今天',
    look: { y: 1.7, accent: '#ffd274' },
  },
  'home-kitchen': {
    id: 'home-kitchen', zone: 'home', x: -29.15, z: 34.2, reach: 2.85, label: '奶油色小灶台', verb: '下厨',
    look: { y: 1.9, accent: '#ffd274' },
  },
  'home-tidy': {
    id: 'home-tidy', zone: 'home', x: -19.35, z: 34.05, reach: 2.8, label: '客厅边柜和扫帚', verb: '收拾客厅',
    look: { y: 1.9, accent: '#ffd274' },
  },
  'home-flowers': {
    id: 'home-flowers', zone: 'home', x: -11.5, z: 32.0, reach: 2.85, label: '阳台花园', verb: '给花浇水',
    look: { y: 1.7, accent: '#ffd274' },
  },
  'home-rest': {
    id: 'home-rest', zone: 'home', x: -24.0, z: 35.0, reach: 2.35, label: '晴雨小筑的门廊', verb: '回家看看', restOnly: true,
    look: { y: 2.5, accent: '#ffd274' },
  },
  'market-veg': {
    id: 'market-veg', zone: 'market', x: -36.0, z: 6.9, reach: 2.95, label: '林婶的蔬果摊', verb: '挑一把青菜',
    look: { y: 1.6, accent: '#ffd274' },
  },
  'super-milk': {
    id: 'super-milk', zone: 'supermarket', x: 28.7, z: 19.85, reach: 2.95, label: '乳品货架', verb: '拿一瓶牛奶',
    look: { y: 1.8, accent: '#ffd274' },
  },
  'park-rest': {
    id: 'park-rest', zone: 'park', x: -32.3, z: -16.8, reach: 2.85, label: '公园长椅', verb: '坐一会儿', restOnly: true,
    look: { y: 1.4, accent: '#ffd274' },
  },
  'plaza-rest': {
    id: 'plaza-rest', zone: 'plaza', x: -8.4, z: 3.1, reach: 2.5, label: '广场长椅', verb: '歇歇脚', restOnly: true,
    look: { y: 1.4, accent: '#ffd274' },
  },
};

for (const npc of NPCS) {
  STATIONS[`npc-${npc.id}`] = { id: `npc-${npc.id}`, zone: npc.zone, x: npc.x, z: npc.z, reach: npc.reach, label: npc.name, verb: '聊聊天', npcId: npc.id, dynamic: true, look: { y: 2.25, accent: '#ffd7a1' } };
}

// Tasks per playable character. They physically point at a station in the town.
export const TASKS = {
  zhixia: [
    {
      id: 'clock-in', title: '到晨星创意打上班卡', short: '打上班卡', station: 'company-clock', zone: 'company',
      hint: '公司正门 · 把“迟到”关在门外', icon: 'fingerprint',
      kicker: '08:30 · 晨星创意',
      activity: '把工牌轻轻贴在打卡机上。“滴”的一声，今天也请多多指教。',
      action: '滴，打卡成功', duration: 1300, effect: { energy: -3 },
    },
    {
      id: 'document', title: '整理今天的项目文档', short: '整理项目文档', station: 'company-desk', zone: 'company',
      hint: '公司露台 · 木桌上的电脑', icon: 'document',
      kicker: '灵感露台 · 专注模式',
      activity: '把散落的灵感，一字一句排成漂亮的样子。屏幕的光照在脸上，有点累，也有点满足。',
      action: '认真写完这一页', duration: 1900, effect: { energy: -7 },
    },
    {
      id: 'meeting', title: '参加创意例会', short: '参加创意例会', station: 'company-meeting', zone: 'company',
      hint: '公司露台 · 薄荷色圆桌', icon: 'meeting',
      kicker: '灵感露台 · 圆桌时间',
      activity: '乔乔把咖啡往前推了推：“这次的主题是——把普通的一天，讲得让人心动。”你忽然想到了晚晴。',
      action: '分享我的创意', duration: 1700, effect: { energy: -5, bond: 1 },
    },
    {
      id: 'tea-break', title: '泡一杯热茶，歇五分钟', short: '泡杯热茶歇一歇', station: 'company-tea', zone: 'company',
      hint: '公司露台 · 小茶车', icon: 'tea',
      kicker: '露台茶车 · 休息一下',
      activity: '热水漫过茶包，洋甘菊的香气慢慢升起来。先不急着想下一件事，就歇五分钟。',
      action: '捧起热茶，呼——', duration: 1400, effect: { energy: 19 },
    },
    {
      id: 'sea-note', title: '去听海栈道，把今天写成一句话', short: '去听海栈道写一句话', station: 'sea-letter', zone: 'seaside',
      hint: '海边 · 栈道尽头的潮声邮筒', icon: 'letter',
      kicker: '听海栈道 · 下班以后',
      activity: '海风把纸角吹得微微翘起。你写下：“今天有点累，但想到晚晴，心里就亮了一盏灯。”',
      action: '把信投进潮声邮筒', duration: 1600, effect: { energy: 7, bond: 1 },
    },
  ],
  wanqing: [
    {
      id: 'breakfast', title: '做一份元气早餐', short: '做元气早餐', station: 'home-kitchen', zone: 'home',
      hint: '家 · 门廊上的奶油色小灶台', icon: 'breakfast',
      kicker: '晴雨小筑 · 清晨厨房',
      activity: '煎一颗边缘焦脆的太阳蛋，烤两片吐司，再温一杯牛奶。香味把屋顶的云都叫醒了。',
      action: '开火，做早饭！', duration: 1700, effect: { energy: 9 },
    },
    {
      id: 'veg-shopping', title: '去朝露菜场买新鲜蔬菜', short: '去菜场买新鲜蔬菜', station: 'market-veg', zone: 'market',
      hint: '菜市场 · 林婶的蔬果摊', icon: 'vegetable',
      kicker: '朝露菜场 · 带着露水',
      activity: '小青菜、红番茄、胖乎乎的香菇，一样一样装进藤篮。林婶还偷偷多塞了一把小葱。',
      action: '把新鲜装进菜篮', duration: 1600, effect: { energy: -2, item: '带着露水的青菜' },
    },
    {
      id: 'milk-shopping', title: '到晴日超市补一瓶牛奶', short: '去超市买牛奶', station: 'super-milk', zone: 'supermarket',
      hint: '超市 · 门边窗台的乳品货架', icon: 'milk',
      kicker: '晴日超市 · 补货时间',
      activity: '玻璃瓶里的牛奶白得像一朵云。你轻轻晃了晃，听见清晨叮当响的声音。',
      action: '把牛奶放进篮子', duration: 1300, effect: { item: '一瓶晴日鲜牛奶' },
    },
    {
      id: 'tidy-up', title: '把客厅收拾得亮晶晶', short: '收拾亮晶晶的客厅', station: 'home-tidy', zone: 'home',
      hint: '家 · 门廊右侧的小柜子与扫帚', icon: 'broom',
      kicker: '晴雨小筑 · 家务进行时',
      activity: '把靠垫拍蓬松，把书叠整齐，再给窗台擦掉最后一粒灰。阳光落在地板上，像新的一样。',
      action: '让小家闪闪发光', duration: 1700, effect: { energy: -4 },
    },
    {
      id: 'water-flowers', title: '给阳台的花草浇水', short: '给花草浇水', station: 'home-flowers', zone: 'home',
      hint: '家 · 东侧的阳台小花园', icon: 'flower',
      kicker: '晴雨小筑 · 花园一刻',
      activity: '薄荷、雏菊和一小盆迷迭香都仰起脸。水珠滚过叶尖，阳光把它们照成了碎钻。',
      action: '咕嘟咕嘟，喝饱水', duration: 1500, effect: { energy: 4, bond: 1 },
    },
  ],
};

// Results for the optional rest spots (not main tasks).
export const REST_ACTIONS = {
  'park-rest': {
    title: '在公园长椅上坐一会儿',
    text: '风从水面上吹来，风铃叮叮当当。你什么也没想，只是看一朵云慢慢从头顶路过。',
    action: '把时间浪费在风里', duration: 1500, effect: { energy: 12, minutes: 18 },
    quote: '“偶尔停下来，也是在往前走。”',
  },
  'plaza-rest': {
    title: '在广场边歇歇脚',
    text: '花钟的指针轻轻走，远处传来谁家的饭菜香。小镇的日子，就是这样不紧不慢。',
    action: '发一会儿呆', duration: 1200, effect: { energy: 9, minutes: 15 },
    quote: '“慢一点，才看得见生活本来的样子。”',
  },
  'home-rest': {
    title: '回到晴雨小筑',
    text: '门廊上挂着一串小小的风铃，窗里透出暖融融的光。这里永远为你留着一盏灯。',
    action: '看看今天的手账', duration: 0, effect: {}, openJournal: true,
  },
};

export const COMPANION_SPOTS = {
  home: { x: -17.4, z: 39.45, facing: -0.5 },
  market: { x: -34.2, z: 12.9, facing: 2.4 },
  supermarket: { x: 32.3, z: 20.55, facing: 0.8 },
  park: { x: -29.4, z: -19.1, facing: 0.2 },
  seaside: { x: 2.7, z: 81.25, facing: -0.4 },
  company: { x: 41.4, z: -15.0, facing: 0.1 },
};

// Where the other heroine is right now.
export function getCompanionMoment(roleId, hours) {
  const who = roleId === 'zhixia' ? 'wanqing' : 'zhixia';
  if (roleId === 'zhixia') {
    // Wanqing has a homemaker's rhythm: market in the morning, a walk in the park, the pier at dusk.
    if (hours >= 6 && hours < 9.6) return { who, key: 'homeMorning', zone: 'home', title: '晨光里的早餐', ...COMPANION_SPOTS.home };
    if (hours >= 9.6 && hours < 11.8) return { who, key: 'market', zone: 'market', title: '菜场里的相遇', ...COMPANION_SPOTS.market };
    if (hours >= 11.8 && hours < 14.3) return { who, key: 'supermarket', zone: 'supermarket', title: '超市里的小默契', ...COMPANION_SPOTS.supermarket };
    if (hours >= 14.3 && hours < 16.2) return { who, key: 'park', zone: 'park', title: '公园里的风', ...COMPANION_SPOTS.park };
    if (hours >= 16.2 && hours < 20.6) return { who, key: 'seaside', zone: 'seaside', title: '夕阳下的听海栈道', ...COMPANION_SPOTS.seaside };
    return { who, key: 'homeNight', zone: 'home', title: '灯亮起来的时候', ...COMPANION_SPOTS.home };
  }
  // Zhixia commutes to the office; after work she belongs to the sea breeze.
  if (hours >= 6 && hours < 8.5) return { who, key: 'homeMorning', zone: 'home', title: '出门前的三分钟', ...COMPANION_SPOTS.home };
  if (hours >= 8.5 && hours < 17.6) return { who, key: 'company', zone: 'company', title: '玻璃窗后的那个人', ...COMPANION_SPOTS.company };
  if (hours >= 17.6 && hours < 20.6) return { who, key: 'seaside', zone: 'seaside', title: '夕阳下的听海栈道', ...COMPANION_SPOTS.seaside };
  return { who, key: 'homeNight', zone: 'home', title: '灯亮起来的时候', ...COMPANION_SPOTS.home };
}

// The heart-to-heart lines for the other heroine. One precious moment per day.
export const COMPANION_DIALOGUE = {
  wanqing: {
    homeMorning: {
      lines: [
        { who: '苏晚晴', text: '醒啦？粥在灶上温着。你昨天又对着电脑睡着了，我听见你梦里还在改标题呢。' },
        { who: '林知夏', text: '……那你有听见我梦里的最后一句是什么吗？' },
        { who: '苏晚晴', text: '你说：“晚晴，明天也一起吃饭吧。”所以我就把早饭做得特别香。' },
      ],
      choices: [
        { label: '从背后轻轻抱她一下', reply: '晚晴的头发上有淡淡的橙花香。她笑着拍拍你的手背：“好啦好啦，先吃饭，抱抱留到晚上。”', effect: { energy: 10, bond: 1 } },
        { label: '乖乖坐到餐桌旁', reply: '她哼着歌把煎蛋推到你面前：“今天也要好好照顾自己，知道吗？”', effect: { energy: 6, bond: 1 } },
      ],
      memory: '清晨的粥，和一句“明天也一起吃饭吧”。',
    },
    market: {
      lines: [
        { who: '苏晚晴', text: '知夏？你怎么来菜场啦。是不是没睡够，连路都走反了？' },
        { who: '林知夏', text: '不是……午休的时候，突然很想看看你。' },
        { who: '苏晚晴', text: '那正好，帮我拎这袋番茄。今晚给你做番茄牛腩，多放一点你喜欢的玉米。' },
      ],
      choices: [
        { label: '接过沉甸甸的菜篮', reply: '番茄的香气混着菜叶上的水汽，格外踏实。她弯起眼睛：“走，带你去看看那边的花。”', effect: { energy: 8, bond: 1 } },
        { label: '把一朵小花别在她耳边', reply: '晚晴愣了一下，随即笑得比摊上的雏菊还亮：“林知夏，你今天很会嘛。”', effect: { energy: 9, bond: 1 } },
      ],
      memory: '菜市场的番茄香，和耳边的雏菊。',
    },
    supermarket: {
      lines: [
        { who: '苏晚晴', text: '被我抓到了吧？你每次来超市，都只会站在零食货架前面发呆。' },
        { who: '林知夏', text: '我在想……哪一包是你喜欢的口味。' },
        { who: '苏晚晴', text: '都买！不过先挑一瓶牛奶。早上的粥，要配热牛奶才好喝。' },
      ],
      choices: [
        { label: '把牛奶放进同一个篮子', reply: '两个人的手在篮把上碰到一起。晚晴没躲，只是低头笑了一下，耳朵尖红红的。', effect: { energy: 8, bond: 1 } },
        { label: '偷偷拿一盒草莓布丁', reply: '“呀，草莓布丁！”她眼睛一亮。你决定不告诉她，这其实是专门给她拿的。', effect: { energy: 6, bond: 1 } },
      ],
      memory: '同一个购物篮里，并排放着两瓶热牛奶。',
    },
    park: {
      lines: [
        { who: '苏晚晴', text: '你来了。我刚刚还跟小满说，风会把想见的人吹过来。' },
        { who: '林知夏', text: '那这阵风，还挺听话的。' },
        { who: '苏晚晴', text: '知夏，你最近总皱着眉。工作是做不完的，可我会心疼呀。' },
      ],
      choices: [
        { label: '在她的肩上靠一会儿', reply: '她的肩膀很暖。风铃响了三声，你数着自己的呼吸，终于慢了下来。', effect: { energy: 16, bond: 1 } },
        { label: '把她的手牵紧一点', reply: '晚晴轻轻回握。她的掌心有阳光和草木的味道，像一个小小的避风港。', effect: { energy: 12, bond: 1 } },
      ],
      memory: '风铃响了三声，你在她肩上靠了一会儿。',
    },
    seaside: {
      lines: [
        { who: '苏晚晴', text: '看，太阳要掉进海里了。知夏，你今天的晚霞，拍下来了吗？' },
        { who: '林知夏', text: '没有。我想把眼睛留给你，把这一刻留给我们。' },
        { who: '苏晚晴', text: '那就不拍。以后每一个傍晚，我们都来把它重新看一遍。' },
      ],
      choices: [
        { label: '和她并肩看太阳落下', reply: '海面被晚霞染成蜜糖色。她的手悄悄伸过来，十指相扣，比夕阳还要暖。', effect: { energy: 12, bond: 2 } },
        { label: '把今天的句子念给她听', reply: '“今天有点累，但你在身边，我就觉得明天也值得期待。”晚晴听完，眼睛亮晶晶的。', effect: { energy: 10, bond: 2 } },
      ],
      memory: '夕阳掉进海里的时候，我们十指相扣。',
    },
    homeNight: {
      lines: [
        { who: '苏晚晴', text: '回来啦。外面的灯都亮了，我就知道该给你留门了。' },
        { who: '林知夏', text: '晚晴，今天也辛苦了。' },
        { who: '苏晚晴', text: '不辛苦。把家收拾好，等你回来，就是我最喜欢的事。' },
      ],
      choices: [
        { label: '给她带回来的小夜灯插上电', reply: '暖黄色的光在墙上晕开一朵小小的云。她靠过来：“真好看。明天也要平平安安地回来。”', effect: { energy: 10, bond: 1 } },
        { label: '轻声说一句“明天见”', reply: '“明天见。”晚晴朝你挥挥手，像每一次告别都预示着下一次见面。', effect: { energy: 7, bond: 1 } },
      ],
      memory: '窗外万家灯火，有一盏是专门等我的。',
    },
    repeat: [
      { who: '苏晚晴', text: '今天也别忘了休息呀。我就在这儿，哪儿也不去。' },
      { who: '林知夏', text: '嗯。看见你，就不累了。' },
    ],
    anywhere: {
      lines: [
        { who: '苏晚晴', text: '好巧呀，在这儿遇见你。今天的云，像不像刚打发的奶油？' },
        { who: '林知夏', text: '像。不过没有你笑起来甜。' },
        { who: '苏晚晴', text: '林知夏，你什么时候学会说这种话的？……再说一句，我听听。' },
      ],
      choices: [
        { label: '认认真真再说一遍', reply: '晚晴捂着耳朵笑出了声，发梢上的阳光跟着一跳一跳。', effect: { energy: 8, bond: 1 } },
        { label: '假装看风景', reply: '“喂，别逃呀！”她在你身后笑着喊。你的嘴角怎么也压不下去。', effect: { energy: 6, bond: 1 } },
      ],
      memory: '她笑起来的时候，路边的花都亮了一点。',
    },
  },
  zhixia: {
    homeMorning: {
      lines: [
        { who: '林知夏', text: '早……围巾是不是系歪了？' },
        { who: '苏晚晴', text: '没有，很精神。就是眼睛还有点困。昨晚又很晚睡？' },
        { who: '林知夏', text: '嗯……不过想到今天你会做好吃的，就爬起来了。' },
      ],
      choices: [
        { label: '帮她理一理衣领', reply: '知夏乖乖低下头，耳根有一点红。“谢谢……那我出门了。晚上见。”', effect: { energy: 6, bond: 1 } },
        { label: '往她包里塞一颗水果糖', reply: '“困的时候就吃一颗。”她点点头，把糖放进了最顺手的口袋。', effect: { energy: 8, bond: 1 } },
      ],
      memory: '出门前，她低头让我理了理衣领。',
    },
    company: {
      lines: [
        { who: '林知夏', text: '你怎么来啦？我还在改最后一段文案……再给我十分钟。' },
        { who: '苏晚晴', text: '不急，我带了便当。你忙你的，我把汤放在旁边温着。' },
        { who: '林知夏', text: '晚晴……其实你一来，我就想下班了。' },
      ],
      choices: [
        { label: '把便当摆在她桌上', reply: '饭香飘出来，隔壁桌的乔乔羡慕得直叹气。知夏低头扒了一口饭，眼睛终于弯了起来。', effect: { energy: 12, bond: 1 } },
        { label: '替她揉揉僵硬的肩膀', reply: '“唔……轻一点，有点痒。”她笑出声来，整个人都松了下来。', effect: { energy: 10, bond: 1 } },
      ],
      memory: '玻璃窗后的她，看见我便弯起了眼睛。',
    },
    seaside: {
      lines: [
        { who: '林知夏', text: '你来了。我刚下班，还怕赶不上今天的晚霞。' },
        { who: '苏晚晴', text: '赶得上。你看，太阳还给我们留了一小块。' },
        { who: '林知夏', text: '晚晴，今天的文案我写完了。最后一句是——“想把每一个明天，都写成有你的样子。”' },
      ],
      choices: [
        { label: '和她并肩看太阳落下', reply: '她把头轻轻靠过来。晚霞落在两个人的肩上，温柔得像一封没写完的情书。', effect: { energy: 10, bond: 2 } },
        { label: '把她的手放进自己的口袋', reply: '海风有点凉，口袋却暖烘烘的。知夏小声说：“这样正好。”', effect: { energy: 12, bond: 2 } },
      ],
      memory: '晚霞把我们的影子，拉得很长很长。',
    },
    homeNight: {
      lines: [
        { who: '林知夏', text: '我回来了。今天也……麻烦你等门了。' },
        { who: '苏晚晴', text: '欢迎回家。快坐，今天有你最喜欢的番茄汤。' },
        { who: '林知夏', text: '晚晴，有你在的家，连灯都比别处暖。' },
      ],
      choices: [
        { label: '把今天的小花送给她', reply: '知夏从包里拿出一朵有点被压扁的小雏菊：“路上看到的，觉得很像你。”', effect: { energy: 8, bond: 1 } },
        { label: '陪她一起洗碗', reply: '水声哗哗的，两个人把碗擦得亮亮的。小小的厨房里，装下了整天的好心情。', effect: { energy: 7, bond: 1 } },
      ],
      memory: '“有你在的家，连灯都比别处暖。”',
    },
    repeat: [
      { who: '林知夏', text: '我没事的，真的。……不过，你要是有空，就来陪我说说话吧。' },
      { who: '苏晚晴', text: '好呀，永远有空。' },
    ],
    anywhere: {
      lines: [
        { who: '林知夏', text: '晚晴？你走慢一点，我差点没追上。' },
        { who: '苏晚晴', text: '是你走路太专心啦。看，今天的风把树叶吹得亮晶晶的。' },
        { who: '林知夏', text: '嗯……和你一起走，连路都变短了。' },
      ],
      choices: [
        { label: '牵着她慢慢走一段', reply: '两个人的步子在某个瞬间踩成了同一个节拍。你希望这条路再长一点。', effect: { energy: 8, bond: 1 } },
        { label: '和她拍一张影子合影', reply: '地上两个影子靠得很近。知夏看着照片，嘴角悄悄翘了起来。', effect: { energy: 6, bond: 1 } },
      ],
      memory: '和她一起走的路，好像总是特别短。',
    },
  },
};

// Short things to say when one returns to someone already spoken with today.
export const COMPANION_REPEATS = {
  wanqing: [
    '晚晴朝你弯了弯眼睛，像把一小块晴天递到你手里。',
    '“忙完啦？我就在这儿。”她的声音轻轻的，像风铃碰了一下。',
    '她低头看看你，笑意藏也藏不住：“再看我，我可要脸红了哦。”',
  ],
  zhixia: [
    '知夏看见你，原本有点疲惫的眼睛亮了一下。',
    '“等我一会儿……只要一会儿。”她小声说，嘴角已经翘起来了。',
    '她把手里的东西往旁边挪了挪，给你留出身边的位置。',
  ],
};

export const WEATHER_META = {
  clear: { name: '晴天', short: '晴', icon: 'sun', color: '#f6c96a' },
  cloudy: { name: '阴天', short: '阴', icon: 'cloud', color: '#a8b7c9' },
  rain: { name: '雨天', short: '雨', icon: 'rain', color: '#79a4cc' },
};

export const PHASE_META = {
  night: { name: '夜晚', icon: 'moon' },
  dawn: { name: '黎明', icon: 'sunrise' },
  day: { name: '白日', icon: 'sun' },
  sunset: { name: '夕阳', icon: 'sunset' },
  dusk: { name: '黄昏', icon: 'sunset' },
};

export function getDayPhase(hours) {
  if (hours < 4.8) return { id: 'night', name: '深夜', icon: 'moon', greeting: '星星还醒着' };
  if (hours < 7.2) return { id: 'dawn', name: '黎明', icon: 'sunrise', greeting: '天光刚刚醒来' };
  if (hours < 11.2) return { id: 'day', name: '上午', icon: 'sun', greeting: '日光清澈' };
  if (hours < 16.35) return { id: 'day', name: '午后', icon: 'sun', greeting: '日光温柔' };
  if (hours < 19.15) return { id: 'sunset', name: '夕阳', icon: 'sunset', greeting: '晚霞正好' };
  if (hours < 20.6) return { id: 'dusk', name: '黄昏', icon: 'sunset', greeting: '灯火初上' };
  return { id: 'night', name: '夜晚', icon: 'moon', greeting: '夜色温柔' };
}

export function getSkyDescriptor(hours, weather) {
  const phase = getDayPhase(hours);
  const w = WEATHER_META[weather] || WEATHER_META.clear;
  let title;
  if (weather === 'rain') title = (phase.id === 'night' || phase.id === 'dusk') ? '雨夜' : '雨天';
  else if (weather === 'cloudy') title = '阴天';
  else if (phase.id === 'dawn') title = '黎明';
  else if (phase.id === 'sunset') title = '夕阳';
  else if (phase.id === 'night') title = '黑夜';
  else title = '晴天';
  return {
    title,
    caption: `${phase.name} · ${phase.greeting}`,
    icon: weather === 'clear' ? (phase.icon === 'sunrise' || phase.icon === 'sunset' || phase.icon === 'moon' ? phase.icon : 'sun') : w.icon,
    phaseId: phase.id,
    phaseName: phase.name,
  };
}

export function getWeekday(day) {
  return ['周六', '周日', '周一', '周二', '周三', '周四', '周五'][(Math.max(1, day) - 1) % 7];
}

export function formatClock(hours) {
  const h = Math.floor(((hours % 24) + 24) % 24);
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const ANNOUNCEMENTS = [
  {
    id: 'v120-art', date: '2026.12.24', tag: '今日更新 · 立绘小镇', tone: 'sky',
    title: '大家都换上了手绘立绘',
    lead: '小镇里的人，变成了绘本里走出来的样子。',
    body: [
      '这一次，知夏、晚晴和公园里的街坊邻居们，都换成了柔和绘本风的 2D 全身立绘。你转头时，他们会一直面向你站着，像站在明信片里的小人。',
      '第一人称还是默认视角，按 V 或在设置里可以切回第三人称，看看自己的立绘和身旁的晚晴。移动、互动、待办与手账都和以前一样，只是人物更像插画了。',
    ],
    signature: '—— 晴雨小镇 · 手账小助手',
  },
  {
    id: 'opening', date: '2026.12.23', tag: '置顶 · 开镇公告', tone: 'coral',
    title: '欢迎来到晴雨小镇',
    lead: '亲爱的你，欢迎回家。',
    body: [
      '《晴雨之间》在今天正式开镇了。这里没有需要追赶的进度条，也没有必须完美的答案。你只需要推开一扇门，沿着有光的地方慢慢走。',
      '你可以成为认真又容易疲惫的知夏，在晨星创意写文档、开会，下班后去海边把今天写成一句话；也可以成为元气满满的晚晴，做早餐、逛菜场、给花浇水，把普通的日子过得热气腾腾。',
      '天气会随机变化，雨会真的落下来，风会真的吹过树梢。愿你在这里，允许自己慢一点。',
    ],
    signature: '—— 晴雨小镇 · 全体住户',
  },
  {
    id: 'note', date: '2026.12.23', tag: '今日小贴士', tone: 'sky',
    title: '这里的一天，可以这样度过',
    lead: '不必着急，小镇的钟走得很慢。',
    body: [
      '电脑使用 WASD 移动、E 互动、Shift 慢慢跑，按 V 切换第一 / 第三人称，点击场景后用鼠标转头，也可以按住拖动环顾；手机端左下角是方向轮盘，右下角是互动按钮，拖动屏幕可以看风景。',
      '左上角的天气卡和待办手账会一直陪着你。点击右上角的“手账”可以查看人物关系与今日进度；右上角的“声音”会打开原声带试听室。想调音量或静音，请到“设置”里调整（电脑上按 M 也可以快捷静音）。',
      '走到亮着金色小星星的地方，用 E 完成今日待办。任务全部完成后，回家点击门廊休息，就会翻到新的一天。每天的天气、任务和对话都会重新开始。',
      '如果外面下雨了，不妨在长椅上坐一会儿。雨声也是原声带的一部分。',
    ],
    signature: '—— 你的小镇手账',
  },
];

export const CHANGELOG = [
  {
    version: '1.2.0',
    date: '2026.12.24',
    name: '立绘小镇',
    tag: '人物改为 2D 纸片人',
    summary: '两位主角与 6 位 NPC 全部换成柔和绘本风的 2D 全身立绘，在小镇里以始终面向镜头的纸片人呈现。',
    groups: [
      { label: '2D 立绘', items: ['8 位可见人物（林知夏、苏晚晴与 6 位 NPC）由代码绘制全身立绘：SVG 分层构图后光栅化为透明底贴图，保持原创绘本配色与各自辨识度', '立绘以始终面向镜头的 Sprite（2.5D billboard）站在地面，保留正确身高、碰撞、任务站位与头顶名牌；脚下加柔和椭圆投影', '待机有呼吸起伏、周期眨眼与轻微摆动；走路在左右腿/手臂交替的两帧步态间切换，配合上下起伏与左右轻摆；知夏的疲惫节奏、晚晴的元气姿态保留', '第一人称隐藏自身立绘，只显示同伴与 NPC；第三人称可以看到自己的 2D 立绘、同伴与周围人物；对话里的头像不受影响'] },
      { label: '保留与兼容', items: ['默认第一人称、V 键 / 设置切换第三人称、鼠标与拖动 / 触屏转头、视线方向移动、俯仰限幅、E 互动、存档位置与朝向、手账与小地图等功能全部不变', 'createHuman / updateHumanRig / createNPC / createCompanion / attachNameTag 等接口与 rig.root / nameTag 契约保留，旧 3D 身体不再残留；场景、天空、建筑与天气系统沿用未改'] },
    ],
  },
  {
    version: '1.1.0',
    date: '2026.12.23',
    name: '第一人称与新衣裳',
    tag: '视角与人物升级',
    summary: '默认以第一人称走进小镇，人物的五官、发式与衣着也更精致了。',
    groups: [
      { label: '视角与操作', items: ['默认第一人称游玩：视线高度约 1.75、垂直 FOV 约 68，自身模型不再遮挡视线', '按 V 键或在设置里切换第一 / 第三人称；第三人称沿用原有跟随镜头，视角选择会自动保存', '点击场景锁定指针后用鼠标转头，也可按住拖动或在触屏上拖动屏幕环顾；俯仰角度有限幅，对话 / 弹窗 / 活动期间不转视角、不移动', 'WASD / 方向键与手机轮盘按当前视线方向前后左右移动；开始与读档初始面朝北方，存档位置与朝向继续保留'] },
      { label: '人物建模', items: ['两位主角与 6 位 NPC 重制比例：更自然的绘本风头身比，四肢、手掌、鞋底与衣边细节更完整', '五官更精致：立体大眼配虹膜、瞳孔与高光，柔和眉形、鼻子、唇形与自然腮红，眨眼 / 疲惫 / 微笑表情保留', '头发分层制作：刘海、侧发、发尾与马尾发束更自然；布料、皮肤与发丝材质更柔和，眼镜带透明反光镜片', '知夏的西装领、衬衫、蝴蝶结、腰带与斜挎包，晚晴的围裙、花边、裙摆、蝴蝶结与花饰都保留并更合身；NPC 各自的帽子、围裙、贝雷帽、相机与胡须等特征不变'] },
    ],
  },
  {
    version: '1.0.0',
    date: '2026.12.23',
    name: '晴雨开镇',
    tag: '首个正式版本',
    summary: '一座会呼吸、会变天、会下雨的小镇，和两个认真生活的人。',
    groups: [
      { label: '世界与画面', items: ['7 种天空景象：晴天、阴天、雨天、黎明、夕阳、黄昏、黑夜', '6 个时段 × 3 种天气的实时组合与平滑过渡，天气每约 30–86 游戏分钟随机更替', '3D 小镇：晴雨小筑、风铃公园、晨星创意、朝露菜场、晴日超市、听海栈道与晴雨花钟广场', 'InstancedMesh 立体雨滴、溅水涟漪、湿润地面和动态积水；3D 云层、星空、月亮、海面波浪与海上灯塔'] },
      { label: '玩法与角色', items: ['两位可选主角：公司上班族林知夏、家庭主妇苏晚晴；各 5 项专属今日待办', '知夏会疲惫：低精力时动作更慢、姿态更放松；喝茶、海边与晚晴的陪伴都能充电', '6 位可互动 NPC + 另一位女主角的时段日程、每日专属心动对话和“心动手账”', 'WASD / 方向键移动、Shift 小跑、E 互动；手机端方向轮盘 + 互动按钮', '自动存档（每位主角独立档位）、休息至次日、今日结算与完整手账'] },
      { label: '声音与界面', items: ['7 首原创舒缓配乐：七处场景各有主题曲，梧桐小路沿用广场主题曲', '9 条原创环境声轨：雨声、鸟鸣、海浪、菜场、办公室、超市、家、夜晚虫鸣等，随地点与天气实时混合', '6 个原创界面 / 任务音效；独立「原声带试听室」页面，支持逐曲试听与进度拖动', '响应式 HUD、天气卡、待办手账、小地图、公告栏、更新日志、设置与无障碍选项'] },
    ],
  },
];

export const LOADING_TIPS = [
  '正在把云一朵一朵摆上天空…',
  '正在给风铃调一个刚刚好的音高…',
  '正在把夕阳调成三分糖…',
  '快好了，再等一小朵云的时间。',
];
