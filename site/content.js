export const PROJECTS = [
  { id: 'nuoai', name: '诺爱', role: 'UI 设计、前端交互', summary: '围绕产后情绪记录、心理支持与家庭沟通展开的 APP 设计。', href: './projects/nuoai/index.html', state: '本地 HTML 演示', color: '#dbb582' },
  { id: 'five', name: '五色处方', role: '网页 UI 设计', summary: '通过问答获得专属五色能量型报告，将中医五色疗法转化为可视化、可交互的数字科普体验。', href: './five-color/五色处方压缩包/五色处方网页.html', state: '本地网页演示', color: '#8ea994' },
  { id: 'other', name: '其他设计作品', summary: '收录海报、视觉策划、书籍装帧、图标、手工与影视翻拍，以及在成都光子狐科技的游戏 UI 实习记录。', href: './projects/other-works/index.html' },
  { id: 'wayve', name: '试途 Wayve', role: 'UI 设计', summary: '通过短时长微任务和情境体验，帮助用户在投入前探索一个职业方向。', href: './projects/wayve/index.html', state: '本地网页演示', color: '#d2bc86' },
];
// Balloon labels follow the supplied artwork.
export const SKILLS = [
  { name: 'Figma', icon: 'figma', color: '#c093c2' },
  { name: 'C4D', icon: 'cinema-4d', color: '#80abc9' },
  { name: 'Photoshop', icon: 'photoshop', color: '#80b6dd' },
  { name: 'Illustrator', icon: 'illustrator', color: '#e5ab69' },
  { name: 'After Effects', icon: 'after-effects', color: '#9c99d6' },
  { name: 'Procreate', icon: 'procreate', color: '#d091a9' },
  { name: 'ChatGPT', icon: 'chatgpt', color: '#8abc9a' },
  { name: 'Claude', icon: 'claude', color: '#dfa280' },
  { name: 'Unity', icon: 'unity', color: '#a6adb9' },
  { name: 'SolidWorks', icon: 'solidworks', color: '#d68a8b' },
  { name: '剪映', icon: 'capcut', color: '#9eabd4' },
  { name: 'Nomad', icon: 'hills', color: '#a7be88' },
  { name: 'Workbuddy', icon: 'cat-mask', color: '#c791ad' },
  { name: 'Tripo', icon: 'vt', color: '#90bdbd' },
];
export const AWARDS = [
  {
    name: '专业奖项',
    folder: 'professional',
    files: [
      'NCDA未来设计师_01.jpg',
      '中国计算机设计大赛-省三.jpg',
      '北美应用设计大赛.jpg',
      '外研社短视频大赛.jpg',
      '大广赛.jpg',
      '成渝杯.jpg',
      '米兰设计周-国二.png',
      '米兰设计周-省三.png',
      '英国新概念艺术大赛.png',
      '蓝桥杯视觉艺术大赛-省二.jpg',
    ],
  },
  {
    name: '学业奖项',
    folder: 'academic',
    files: [
      '22-23国家励志奖学金.png',
      '23-24国家励志奖学金.png',
      '24-25国家励志奖学金.png',
      '优秀干部.jpg',
      '学位证书.jpg',
      '校一等奖.jpg',
      '校一等奖24-25.jpg',
      '校一等奖学金.jpg',
      '校级优秀毕业生.JPG',
      '毕业证书.jpg',
    ],
  },
  {
    name: '其他证书',
    folder: 'other',
    files: [
      '大运会志愿证.jpg',
      '测试赛志愿证书.jpg',
      '英语六级.jpg',
      '西山居入营录取通知书.jpg',
      '计算机二级证书.png',
      '教师资格证.jpg',
    ],
  },
];
export function aboutChapter(progress) { return progress < .22 || progress > .91 ? 'intro' : progress < .53 ? 'awards' : 'skills'; }
