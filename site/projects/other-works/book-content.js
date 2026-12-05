export const chapters = [
  { id: 'posters', title: '海报设计', card: '02-1', color: '#ffabc1', keywords: '静态 动态 傩面之下 共生之链 水溯生灵 心情游戏机 拾彩寻唐' },
  { id: 'icons', title: '图标设计', card: '02-2', color: '#b9e6fb', keywords: '中国茶文化与四季 传统制茶工艺步骤' },
  { id: 'visual-planning', title: '视觉策划', card: '02-3', color: '#fff298', keywords: '顺丰 春节 主视觉' },
  { id: 'book-design', title: '书籍装帧', card: '02-4', color: '#b6f1d8', keywords: '本草药集 本草纲目' },
  { id: 'film', title: '影视翻拍', card: '02-5', color: '#d3c9fb', keywords: '神秘事物探索部 天才枪手' },
  { id: 'handmade', title: '手工制作', card: '02-6', color: '#ffd196', keywords: '影灯承韵 非遗灯艺' },
];

export const pageOrder = ['contents', 'posters', 'icons', 'visual-planning', 'book-design', 'film', 'internship'];

export const dynamicPosters = [
  { title: '水溯生灵', image: '03-3', video: 'water', hasAudio: false, frame: [1.6, 2.85, 57.1, 92.3] },
  { title: '心情游戏机', image: '03-4', video: 'mood', hasAudio: true, frame: [2, 6.3, 55.9, 86.3] },
  { title: '拾彩寻唐', image: '03-5', video: 'tang', hasAudio: true, frame: [5.15, 2.65, 50.05, 92.7] },
];

export const wideSpreads = {
  'visual-planning': {
    title: '视觉策划',
    boards: [
      ['05-1', '顺丰春节主视觉设计全案 · 项目介绍'],
      ['05-2', '顺丰春节主视觉设计全案 · 活动分析与视觉设计'],
      ['05-3', '顺丰春节主视觉设计全案 · 交互场景和物料延展'],
    ],
  },
  'book-design': {
    title: '书籍装帧',
    boards: [
      ['06-1', '本草药集 · 书籍装帧设计项目介绍'],
      ['06-2', '本草药集 · 折叠结构、装帧效果与页内设计'],
    ],
  },
};
