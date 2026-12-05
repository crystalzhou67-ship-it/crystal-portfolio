const navLinks = document.querySelectorAll(".nav-link");
const startButton = document.querySelector(".start-button");
const body = document.body;
const hero = document.querySelector(".hero");
const siteHeader = document.querySelector(".site-header");

const steps = ["情绪状态", "睡眠质量", "饮食情况", "身体感受", "日常状态", "压力来源"];
const colors = {
  green: { type: "青木型", organ: "肝", element: "木", color: "#47ba57" },
  red: { type: "赤火型", organ: "心", element: "火", color: "#cf432f" },
  yellow: { type: "黄壤型", organ: "脾", element: "土", color: "#f5a949" },
  blue: { type: "白钰型", organ: "肺", element: "金", color: "#57b4fb" },
  black: { type: "玄渊型", organ: "肾", element: "水", color: "#24427e" },
};

const optionLetters = ["a", "b", "c", "d", "e"];

const questions = [
  {
    category: "情绪状态",
    title: "最近一段时间，你的情绪状态？",
    options: [
      ["green", "A. 容易烦躁", "可能表现为急躁、易怒、口苦、面部潮红等", 3],
      ["red", "B. 容易兴奋", "可能表现为话多、心悸、失眠、多梦等", 3],
      ["yellow", "C. 思虑过多", "可能表现为心悸健忘、食欲不振、腹胀等", 2],
      ["blue", "D. 情绪低落", "可能表现为乏力、懒言、食欲减退等", 1],
      ["black", "E. 容易紧张", "可能表现为手心出汗、心跳快、消化不良等", 1],
    ],
  },
  {
    category: "睡眠质量",
    title: "最近一段时间，你的睡眠状态？",
    options: [
      ["green", "A. 入睡困难", "可能表现为脑子转个不停，像“关不了机”等", 5],
      ["red", "B. 多梦易醒", "可能表现为睡不踏实，半夜容易醒等", 4],
      ["yellow", "C. 倦醒乏力", "可能表现为睡得很沉但醒来还是很累，像没睡一样等", 3],
      ["blue", "D. 早醒难眠", "可能表现为凌晨容易惊醒、醒后难以再次入睡、清晨疲惫等", 2],
      ["black", "E. 昏沉困倦", "可能表现为总想睡觉、白天精神不足、注意力难集中等", 1],
    ],
  },
  {
    category: "饮食情况",
    title: "最近一段时间，你的饮食偏好？",
    options: [
      ["green", "A. 爱吃酸味的食物", "如柠檬、醋、酸菜等", 3],
      ["red", "B. 爱吃苦味的食物", "如苦瓜、黑咖啡、黑巧克力等", 3],
      ["yellow", "C. 爱吃甜味的食物", "如蛋糕、奶茶、甜点等", 2],
      ["blue", "D. 爱吃辛辣的食物", "如辣椒、姜、蒜、火锅等", 1],
      ["black", "E. 爱吃咸味的食物", "如咸菜、海鲜、重口味", 1],
    ],
  },
  {
    category: "身体感受",
    title: "最近一段时间，你的身体感受？",
    options: [
      ["green", "A. 双目干涩", "可能表现为眼睛干涩、容易眼疲劳、视力模糊等", 5],
      ["red", "B. 内热燥渴", "可能表现为容易出汗、口干舌燥、手心发热等", 4],
      ["yellow", "C. 脾胃不和", "可能表现为饭后容易胀气、消化不良、没胃口等", 3],
      ["blue", "D. 肤燥易感", "可能表现为容易感冒、鼻子不舒服、皮肤干燥等", 2],
      ["black", "E. 腰膝酸软", "可能表现为腰酸背痛、膝盖没力、怕冷等", 1],
    ],
  },
  {
    category: "日常状态",
    title: "你觉得自己更像哪种类型的人？",
    options: [
      ["green", "A. 雷厉风行", "表现为目标明确、行动力强，但性格容易急躁", 2],
      ["red", "B. 热忱开朗", "表现为热情大方、喜欢社交，但处事容易冲动", 2],
      ["yellow", "C. 慎思稳重", "表现为做事踏实、考虑周全，但决策容易纠结", 2],
      ["blue", "D. 理性严谨", "表现为逻辑冷静、追求完美，但心态容易挑剔", 1],
      ["black", "E. 内敛敏锐", "表现为沉稳安静、直觉敏锐，但情绪容易悲观", 1],
    ],
  },
  {
    category: "压力来源",
    title: "什么事情最容易让你感到压力？",
    options: [
      ["green", "A. 计划脱轨", "可能表现为计划被打乱、事情没有按预期发展", 2],
      ["red", "B. 社交受挫", "可能表现为被忽视、不被理解、人际关系紧张", 2],
      ["yellow", "C. 负担过重", "可能表现为事情太多做不完、承担的责任太重", 2],
      ["blue", "D. 环境凌乱", "可能表现为环境太乱、不整洁、缺乏秩序感", 1],
      ["black", "E. 前路迷茫", "可能表现为未来不确定、面对未知不知该怎么办", 1],
    ],
  },
];

const reportData = {
  green: {
    bg: "./assets/report-bg-green.png",
    icon: "./assets/map-element-wood.png",
    foodImage: "./assets/report-green-food.png",
    doImage: "./assets/report-green-do.png",
    avoidImage: "./assets/report-green-avoid.png",
    actionImage: "./assets/report-green-action.png",
    characterImage: "./assets/report-green-character.png",
    accent: "#47ba57",
    theme: "#0B3126",
    intro: "青色是春天的颜色，代表生长与舒展。但木太旺会易折。你不是太弱，你是太紧了。试着每天给自己10分钟“什么都不做”的时间，让肝气自然放松下来。",
    reading: "你像春天一样充满生机，行动力强、目标明确，喜欢干脆利落地解决问题。但你也容易因为事情没按预期发展而烦躁、上火，或者因为别人跟不上你的节奏而着急。这种状态久了，身体会给你信号：眼睛容易疲劳、睡眠变浅、脾气比平时大。你不是故意要发火，你是肝气太紧绷了，需要舒展。",
    foodTitle: "多吃青色:",
    food: "绿叶蔬菜、绿豆、奇异果、青提、芹菜。绿色食物入肝，疏肝理气。",
    doMore: "散步、拉伸、深呼吸、听舒缓音乐、看绿色植物。舒展身体，帮助肝气顺畅流动。",
    avoid: "熬夜、过度用眼、生闷气、喝酒。避免耗伤肝血，加重气滞。",
    action: "每天双手叉腰，深呼吸5次，想象肝气像柳枝一样慢慢舒展开。",
    reminder: "“舒展如柳，柔软才有力量。慢一点，春天会等你。”",
  },
  red: {
    bg: "./assets/report-bg-red.png",
    icon: "./assets/map-element-fire.png",
    foodImage: "./assets/report-red-food.png",
    doImage: "./assets/report-red-do.png",
    avoidImage: "./assets/report-red-avoid.png",
    actionImage: "./assets/report-red-action.png",
    characterImage: "./assets/report-red-character.png",
    accent: "#cf432f",
    theme: "#4F1A19",
    intro: "赤色是夏天的颜色，代表热情与活力。但火太旺会干自己。你不是太弱，你是太热了。试着每天睡前做5次深呼吸，给心脏一个“降温”的机会。",
    reading: "你像夏天一样有感染力，喜欢热闹、喜欢被关注、喜欢把快乐带给别人。但你的情绪也像夏天的天气一样来得快、去得也快，容易兴奋过头，也容易因为一点小事就低落。这种状态久了，身体会给你信号：手心发烫、口干舌燥、心慌、睡觉不踏实、多梦。你不是情绪化，你是心火太旺了，需要降温。",
    foodTitle: "多吃赤色:",
    food: "红枣、红豆、番茄、枸杞、草莓、山楂。红色食物入心，补血养神。",
    doMore: "静坐、冥想、少说话多休息、睡前泡脚。心静则神安，减少耗散。",
    avoid: "咖啡因、辛辣食物、过度兴奋、熬夜。避免火上浇油。",
    action: "每天午休时闭眼静坐5分钟，手心朝上，想象心火慢慢降下来。",
    reminder: "“心静自然凉，慢下来，你会遇见更舒缓的自己。”",
  },
  yellow: {
    bg: "./assets/report-bg-yellow.png",
    icon: "./assets/map-element-earth.png",
    foodImage: "./assets/report-yellow-food.png",
    doImage: "./assets/report-yellow-do.png",
    avoidImage: "./assets/report-yellow-avoid.png",
    actionImage: "./assets/report-yellow-action.png",
    characterImage: "./assets/report-yellow-character.png",
    accent: "#f5a949",
    theme: "#4A3911",
    intro: "黄色是长夏的颜色，代表滋养与承载。但土太厚会滞重。你不是太弱，你是太沉了。试着把大问题拆成小步骤，一步一步想，而不是一步十想。",
    reading: "你像大地一样踏实稳重，做事有耐心、考虑周全，喜欢把问题想透了再行动。但也正因为这样，你容易思虑过度、操心太多，一件事翻来覆去想很久。这种状态久了，身体会给你信号：饭后胀气、消化不良、没胃口、总觉得累、睡很沉但醒来还是累。你不是想太多，你是脾的运化功能被思虑拖住了，需要减负。",
    foodTitle: "多吃黄色:",
    food: "小米、南瓜、玉米、红薯、黄豆、香蕉。黄色食物入脾，健脾益气。",
    doMore: "饭后散步、规律吃饭、少想多做、晒太阳。帮助脾胃运化，减少思虑消耗。",
    avoid: "生冷食物、甜食过量、思虑过度、吃饭时看手机。避免损伤脾阳，加重湿滞。",
    action: "每顿饭吃完后，用手掌顺时针揉肚子36圈，帮助脾胃运化。",
    reminder: "“心安则脾安。放下想太多的脑子，你会轻松很多。”",
  },
  blue: {
    bg: "./assets/report-bg-blue.png",
    icon: "./assets/map-element-metal.png",
    foodImage: "./assets/report-blue-food.png",
    doImage: "./assets/report-blue-do.png",
    avoidImage: "./assets/report-blue-avoid.png",
    actionImage: "./assets/report-blue-action.png",
    characterImage: "./assets/report-blue-character.png",
    accent: "#57b4fb",
    theme: "#0A3C39",
    intro: "白色是秋天的颜色，代表收敛与净化。但金太锐会易碎。你不是太弱，你是太清了。试着每天喝一杯温水，给身体和心情都留一点“湿润”的空间。",
    reading: "你像秋天一样冷静理性，做事有条理、追求完美，喜欢把事情安排得清清楚楚。但也正因为这样，你容易挑剔、较真，对环境要求高，一点乱就让你不舒服。这种状态久了，身体会给你信号：皮肤干燥、容易感冒、鼻子敏感、凌晨三四点容易醒、容易咳嗽。你不是挑剔，你是肺气太清了，需要润一润。",
    foodTitle: "多吃白色:",
    food: "白萝卜、梨、银耳、山药、百合、莲藕。白色食物入肺，润肺生津。",
    doMore: "深呼吸练习、整理房间、少较真、多喝水。保持空气湿润，减少肺的负担。",
    avoid: "干燥环境、辛辣刺激、完美主义、吸烟。避免耗伤肺阴，加重干燥。",
    action: "每天早晚深呼吸5次，吸气时想象清新的空气充满肺部，呼气时把烦恼呼出去。",
    reminder: "“润一点，柔一点。不是所有事都需要完美。”",
  },
  black: {
    bg: "./assets/report-bg-black.png",
    icon: "./assets/map-element-water.png",
    foodImage: "./assets/report-black-food.png",
    doImage: "./assets/report-black-do.png",
    avoidImage: "./assets/report-black-avoid.png",
    actionImage: "./assets/report-black-action.png",
    characterImage: "./assets/report-black-character.png",
    accent: "#24427e",
    theme: "#0B1A2B",
    intro: "黑色是冬天的颜色，代表收藏与积蓄。但水太寒会凝滞。你不是太弱，你是太藏了。试着每天晚上10点前放下手机，让身体像大地一样安静收藏。",
    reading: "你像冬天一样内敛沉稳，观察力强、直觉准、不轻易表露情绪，有自己的节奏。但也正因为这样，你容易想太多、容易悲观、对变化敏感、害怕不确定的事情。这种状态久了，身体会给你信号：腰酸背痛、膝盖没力、怕冷、没精神、记性变差、掉头发。你不是悲观，你是肾气需要收藏和保暖了。",
    foodTitle: "多吃黑色:",
    food: "黑芝麻、黑豆、黑米、黑木耳、桑葚、海带。黑色食物入肾，补肾固精。",
    doMore: "泡脚、早睡、晒太阳、少熬夜、按揉腰部。温补肾阳，收藏精气。",
    avoid: "过度劳累、受凉、长期压抑情绪、久坐不动。避免耗伤肾气，加重虚寒。",
    action: "每天早晚用双手搓热后捂在后腰上，反复几次，给肾“加温”。",
    reminder: "“藏而不露，静水流深。好好休息，是最好的补肾。”",
  },
};

const mapData = {
  liver: {
    theme: "#0B3126",
    accent: "#34f49a",
    title: "养肝三要",
    rules: "顺时辰，丑安眠\n调情绪，少怒气\n节饮食，少油腻",
    copy: "「青色入肝」，并非颜色本身直接补肝，而是因为绿色食物多含叶绿素、维生素等成分，能疏肝、解毒，对应肝主疏泄的功能。同时青色在视觉上让人平静、舒缓，与肝属木、主怒的特性相合。",
    image: "./assets/map-detail-liver.png",
    foodTitle: "青色入肝",
    food: "多吃绿叶蔬菜、绿豆、奇异果、青提、芹菜，有助于疏肝理气。",
    energy: "肝·木能量\n五行属木 | 当令季节:春季",
    classic: "「肝者，将军之官，谋虑出焉。」肝主疏泄，调畅气机，又主藏血，与情绪、睡眠密切相关。",
  },
  heart: {
    theme: "#4F1A19",
    accent: "#fe6d6f",
    title: "养心三要",
    rules: "顺时辰，午小憩\n调情绪，勿大喜\n节饮食，少辛辣",
    copy: "「赤色入心」，并非颜色本身直接补心，而是因为红色食物多含铁、番茄红素等成分，能补血、活血，对应心主血脉的功能。同时红色在视觉上让人兴奋、温暖，与心属火、主喜的特性相合。",
    image: "./assets/map-detail-heart.png",
    foodTitle: "赤色入心",
    food: "多吃红枣、红豆、番茄、枸杞、草莓、山楂，有助于养心血、安心神。",
    energy: "心·火能量\n五行属火 | 当令季节:夏季",
    classic: "「心者，君主之官，神明出焉。」心统领全身，既推动血液运行，又主宰精神意识。",
  },
  spleen: {
    theme: "#4A3911",
    accent: "#fff704",
    title: "养脾三要",
    rules: "顺时辰，巳进食\n调情绪，少思虑\n节饮食，少生冷",
    copy: "「黄色入脾」，并非颜色本身直接补脾，而是因为黄色食物多含胡萝卜素、膳食纤维等成分，能健脾、助运，对应脾主运化的功能。同时黄色在视觉上让人温和、踏实，与脾属土、主思的特性相合。",
    image: "./assets/map-detail-spleen.png",
    foodTitle: "黄色入脾",
    food: "多吃小米、南瓜、玉米、红薯、黄豆、香蕉，有助于健脾益气。",
    energy: "脾·土能量\n五行属土 | 当令季节:长夏",
    classic: "「脾者，仓廪之官，五味出焉。」脾主运化水谷精微，为气血生化之源，是后天之本。",
  },
  lung: {
    theme: "#0A3C39",
    accent: "#a6fffe",
    title: "养肺三要",
    rules: "顺时辰，寅深眠\n调情绪，少悲伤\n节饮食，少燥辣",
    copy: "「白色入肺」，并非颜色本身直接补肺，而是因为白色食物多含水分、多糖等成分，能润肺、生津，对应肺主宣发肃降的功能。同时白色在视觉上让人清净、通透，与肺属金、主悲的特性相合。",
    image: "./assets/map-detail-lung.png",
    foodTitle: "白色入肺",
    food: "多吃白萝卜、梨、银耳、山药、百合、莲藕，有助于润肺生津。",
    energy: "肺·金能量\n五行属金 | 当令季节:秋季",
    classic: "「肺者，相傅之官，治节出焉。」肺主气司呼吸，朝百脉而主治节，又主皮毛，与外界直接相通。",
  },
  kidney: {
    theme: "#0B1A2B",
    accent: "#accaff",
    title: "养肾三要",
    rules: "顺时辰，酉藏精\n调情绪，少恐惧\n节饮食，少过咸",
    copy: "「黑色入肾」，并非颜色本身直接补肾，而是因为黑色食物多含花青素、微量元素等成分，能补肾、固精，对应肾主藏精的功能。同时黑色在视觉上让人沉稳、内敛，与肾属水、主恐的特性相合。",
    image: "./assets/map-detail-kidney.png",
    foodTitle: "黑色入肾",
    food: "多吃黑芝麻、黑豆、黑米、黑木耳、桑葚、海带，有助于补肾养精。",
    energy: "肾·水能量\n五行属水 | 当令季节:冬季",
    classic: "「肾者，作强之官，伎巧出焉。」肾主藏精，主水液代谢，主骨生髓，为先天之本。",
  },
};

const mapBubbleDetails = {
  liver: {
    food: "多吃绿叶蔬菜、绿豆、奇异果、青提、芹菜，有助于疏肝理气。",
    avoid: "肝怕“堵”。少生气、少熬夜、少喝酒、少吃油腻，避免给肝脏增加负担。",
    emotion: "肝在志为怒。长期压抑或突然暴怒都会伤肝。学会用深呼吸、散步等方式释放情绪。",
    routine: "丑时（凌晨1-3点）是肝经当令，此时熟睡有助于肝血回流、肝脏修复。熬夜最伤肝。",
  },
  heart: {
    food: "多吃红枣、红豆、番茄、枸杞、草莓、山楂，有助于养心血、安心神。",
    avoid: "心怕“累”。少碰咖啡因、辛辣食物、过度兴奋、熬夜，避免给心脏增加负担。",
    emotion: "心在志为喜。适度喜悦有益身心，但过喜会耗散心气，导致心神不宁。学会用静坐、冥想等方式平复情绪。",
    routine: "午时（11-13点）是心经当令，此时午间小憩15-30分钟，是养心的最佳方式。",
  },
  spleen: {
    food: "多吃小米、南瓜、玉米、红薯、黄豆、香蕉，有助于健脾益气。",
    avoid: "脾怕“湿”。少碰生冷食物、甜食过量、思虑过度、吃饭时看手机，避免给脾增加负担。",
    emotion: "脾在志为思。思虑过度、长期精神紧张都会伤脾。学会用饭后散步、少想多做、规律作息等方式放松心神。",
    routine: "巳时（上午9-11点）是脾经当令，此时是脾胃运化能力最强的时候，宜按时吃早餐、避免久坐不动。",
  },
  lung: {
    food: "多吃白萝卜、梨、银耳、山药、百合、莲藕，有助于润肺生津。",
    avoid: "肺怕“燥”。少碰干燥环境、辛辣刺激、完美主义、吸烟，避免给肺增加负担。",
    emotion: "肺在志为悲。长期压抑悲伤或过度思虑都会伤肺。学会用深呼吸、与人倾诉等方式释放情绪。",
    routine: "寅时（凌晨3-5点）是肺经当令，此时熟睡有助于肺气宣发、气血输布。熬夜最伤肺气。",
  },
  kidney: {
    food: "多吃黑芝麻、黑豆、黑米、黑木耳、桑葚、海带，有助于补肾养精。",
    avoid: "肾怕“耗”。少过度劳累、受凉、长期压抑情绪、久坐不动，避免耗伤肾气。",
    emotion: "肾在志为恐。长期恐惧或突然受惊都会伤肾。学会用静坐、按揉腰部、保持安全感等方式稳定情绪。",
    routine: "酉时（17-19点）是肾经当令，此时宜安静休息、适量饮水，为肾气的收藏做准备。熬夜最伤肾精。",
  },
};

const bubbleLabels = {
  food: "食物泡泡",
  avoid: "禁忌泡泡",
  emotion: "情绪泡泡",
  routine: "作息泡泡",
};

const mapGlassColors = {
  liver: { card: "rgba(214, 238, 232, 0.78)", strip: "#60b98b", border: "rgba(214, 238, 232, 0.82)" },
  heart: { card: "rgba(231, 210, 209, 0.76)", strip: "#ef6071", border: "rgba(231, 210, 209, 0.82)" },
  spleen: { card: "rgba(232, 223, 201, 0.78)", strip: "#edc84e", border: "rgba(232, 223, 201, 0.84)" },
  lung: { card: "rgba(211, 236, 239, 0.78)", strip: "#57c9d1", border: "rgba(211, 236, 239, 0.84)" },
  kidney: { card: "rgba(196, 204, 221, 0.78)", strip: "#284c83", border: "rgba(196, 204, 221, 0.84)" },
};

let currentQuestion = 0;
const answers = new Array(questions.length).fill(null);
let currentMapKey = "heart";
let activeBubbleKey = "food";

const els = {
  current: document.querySelector("[data-current-question]"),
  index: document.querySelector("[data-question-index]"),
  category: document.querySelector("[data-question-category]"),
  title: document.querySelector("[data-question-title]"),
  options: document.querySelector("[data-options]"),
  steps: document.querySelector("[data-step-list]"),
  progress: document.querySelector("[data-progress-bar]"),
  prev: document.querySelector("[data-prev-question]"),
  next: document.querySelector("[data-next-question]"),
};

function resetQuiz() {
  currentQuestion = 0;
  answers.fill(null);
}

function resetHeaderTheme() {
  if (!siteHeader) return;
  siteHeader.style.backgroundColor = "";
}

function setMode(mode) {
  body.classList.remove("home-intro-mode", "home-detail-mode");
  if (mode !== "map-heart") resetHeaderTheme();
  body.classList.toggle("mode-experience", mode === "experience");
  body.classList.toggle("mode-report", mode === "report");
  body.classList.toggle("mode-map", mode === "map");
  body.classList.toggle("mode-map-heart", mode === "map-heart");
  navLinks.forEach((item) => item.classList.remove("active"));
  if (mode === "experience" || mode === "report") navLinks[1]?.classList.add("active");
  if (mode === "map" || mode === "map-heart") navLinks[2]?.classList.add("active");
  if (!mode) navLinks[0]?.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function enterHomeDetail() {
  resetHeaderTheme();
  hero?.classList.remove("hero-exiting");
  body.classList.remove("home-intro-mode", "mode-experience", "mode-report", "mode-map", "mode-map-heart");
  body.classList.add("home-detail-mode");
  navLinks.forEach((item) => item.classList.remove("active"));
  navLinks[0]?.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function playHeroExit() {
  if (!hero || hero.classList.contains("hero-exiting")) return;
  hero.classList.add("hero-exiting");
  window.setTimeout(enterHomeDetail, 980);
}

function renderSteps() {
  if (!els.steps) return;
  els.steps.innerHTML = steps
    .map((step, index) => {
      const state = index === currentQuestion ? "active" : answers[index] ? "done" : "";
      return `<li class="${state}" data-step="${index + 1}">${step}</li>`;
    })
    .join("");
}

function renderQuestion() {
  const question = questions[currentQuestion];
  els.current.textContent = String(currentQuestion + 1);
  els.index.textContent = `第${currentQuestion + 1}题`;
  els.category.textContent = question.category;
  els.title.textContent = question.title;
  els.progress.style.width = `${((currentQuestion + 1) / questions.length) * 100}%`;
  els.prev.disabled = currentQuestion === 0;
  els.next.disabled = !answers[currentQuestion];
  els.next.textContent = currentQuestion === questions.length - 1 ? "生成报告 →" : "下一题 →";
  els.options.innerHTML = question.options
    .map(([color, title, desc, score], index) => {
      const selected = answers[currentQuestion]?.color === color;
      const image = `./assets/quiz-emotions/q${currentQuestion + 1}-${optionLetters[index]}.png`;
      return `
        <button class="quiz-option ${selected ? "selected" : ""}" type="button" data-answer="${color}" data-score="${score}">
          <span class="option-face ${color}"><img src="${image}" alt="" /></span>
          <span class="option-text"><b>${title}</b><small>${desc}</small></span>
          <span class="option-radio"></span>
        </button>
      `;
    })
    .join("");
  renderSteps();
}

function getResultColor() {
  const total = answers.reduce((sum, answer) => sum + (answer?.score || 0), 0);
  if (total >= 21) return "green";
  if (total >= 16) return "red";
  if (total >= 11) return "yellow";
  if (total >= 6) return "blue";
  return "black";
}

function renderReport() {
  const key = getResultColor();
  const result = colors[key];
  const report = reportData[key];
  const reportPage = document.querySelector(".report-page");
  const reportBg = document.querySelector(".report-bg");
  const reportIcon = document.querySelector("[data-report-icon]");
  if (reportPage) {
    reportPage.style.setProperty("--report-accent", report.accent);
    reportPage.style.setProperty("--report-theme", report.theme);
  }
  if (reportBg) reportBg.src = report.bg;
  if (reportIcon) reportIcon.src = report.icon;
  document.querySelector("[data-report-type]").textContent = result.type;
  document.querySelector("[data-report-type]").style.color = report.accent;
  document.querySelector("[data-report-organ]").textContent = result.organ;
  document.querySelector("[data-report-element]").textContent = result.element;
  document.querySelector("[data-report-intro]").innerHTML = report.intro.replaceAll("。", "。<br />");
  document.querySelector("[data-report-reading]").textContent = report.reading;
  document.querySelector("[data-food-title]").textContent = report.foodTitle;
  document.querySelector("[data-food-copy]").textContent = report.food;
  document.querySelector(".prescription-card.cream p").textContent = report.doMore;
  document.querySelector(".prescription-card.blue p").textContent = report.avoid;
  document.querySelector(".prescription-card.mint p").textContent = report.action;
  document.querySelector("[data-report-food-image]").src = report.foodImage;
  document.querySelector("[data-report-do-image]").src = report.doImage;
  document.querySelector("[data-report-avoid-image]").src = report.avoidImage;
  document.querySelector("[data-report-action-image]").src = report.actionImage;
  document.querySelector("[data-report-reminder-image]").src = report.actionImage;
  document.querySelector("[data-report-character-image]").src = report.characterImage;
  document.querySelector("[data-report-reminder]").textContent = report.reminder;
}

function renderBubbleDetail(key = currentMapKey, bubble = activeBubbleKey, animate = true) {
  const detail = mapData[key] || mapData.heart;
  const title = document.querySelector("[data-map-detail-food-title]");
  const copyNode = document.querySelector("[data-map-detail-food]");
  const energyNode = document.querySelector("[data-map-detail-energy]");
  const copy = mapBubbleDetails[key]?.[bubble] || detail.food;
  const energy = `${bubbleLabels[bubble] || bubbleLabels.food}<br />${detail.energy.replaceAll("\n", "<br />")}`;
  const copyChanged = copyNode?.textContent !== copy;
  const energyChanged = energyNode?.textContent.replace(/\s+/g, "") !== energy.replace(/<br \/>|\s+/g, "");
  if (title) title.textContent = detail.foodTitle;
  if (copyNode) copyNode.textContent = copy;
  if (energyNode) energyNode.innerHTML = `<span class="energy-copy">${energy}</span>`;
  document.querySelectorAll("[data-detail-bubble]").forEach((button) => {
    button.classList.toggle("active", button.dataset.detailBubble === bubble);
  });
  const energyCopy = energyNode?.querySelector(".energy-copy");
  [copyNode, energyCopy].forEach((node) => node?.classList.remove("is-refreshing"));
  if (!animate) return;
  void copyNode?.offsetWidth;
  if (copyChanged) copyNode?.classList.add("is-refreshing");
  if (energyChanged) energyCopy?.classList.add("is-refreshing");
}

function renderMapDetail(key = "heart") {
  const detail = mapData[key] || mapData.heart;
  currentMapKey = mapData[key] ? key : "heart";
  activeBubbleKey = "food";
  const page = document.querySelector(".map-heart-page");
  const glass = mapGlassColors[currentMapKey] || mapGlassColors.heart;
  page.style.background = detail.theme;
  page.style.setProperty("--map-accent", detail.accent);
  page.style.setProperty("--map-glass-card", glass.card);
  page.style.setProperty("--map-glass-strip", glass.strip);
  page.style.setProperty("--map-glass-border", glass.border);
  if (siteHeader) siteHeader.style.backgroundColor = detail.theme;
  document.querySelector("[data-map-detail-title]").textContent = detail.title;
  document.querySelector("[data-map-detail-title]").style.color = detail.accent;
  document.querySelector("[data-map-detail-rules]").innerHTML = detail.rules.replaceAll("\n", "<br />");
  document.querySelector("[data-map-detail-copy]").textContent = detail.copy;
  document.querySelector("[data-map-detail-image]").src = detail.image;
  document.querySelector("[data-map-detail-classic]").textContent = detail.classic;
  renderBubbleDetail(currentMapKey, activeBubbleKey, false);
  document.querySelectorAll(".organ-switcher button").forEach((button) => button.classList.remove("active"));
  const order = ["liver", "heart", "spleen", "lung", "kidney"];
  document.querySelectorAll(".organ-switcher button")[order.indexOf(key)]?.classList.add("active");
  document.querySelectorAll(".organ-switcher span").forEach((span) => (span.style.backgroundColor = ""));
  document.querySelector(".organ-switcher .active span")?.style.setProperty("background-color", detail.accent);
}

navLinks.forEach((link, index) => {
  link.addEventListener("click", (event) => {
    if (index === 1) {
      event.preventDefault();
      resetQuiz();
      setMode("experience");
      renderQuestion();
      return;
    }
    if (index === 2) {
      event.preventDefault();
      setMode("map");
      return;
    }
    resetHeaderTheme();
    body.classList.remove("home-detail-mode", "mode-experience", "mode-report", "mode-map", "mode-map-heart");
    body.classList.add("home-intro-mode");
    navLinks.forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

startButton?.addEventListener("click", (event) => {
  event.preventDefault();
  resetQuiz();
  setMode("experience");
  renderQuestion();
});

hero?.addEventListener("click", playHeroExit);

els.options?.addEventListener("click", (event) => {
  const option = event.target.closest("[data-answer]");
  if (!option) return;
  answers[currentQuestion] = {
    color: option.dataset.answer,
    score: Number(option.dataset.score) || 0,
  };
  renderQuestion();
});

els.prev?.addEventListener("click", () => {
  if (currentQuestion > 0) {
    currentQuestion -= 1;
    renderQuestion();
  }
});

els.next?.addEventListener("click", () => {
  if (!answers[currentQuestion]) return;
  if (currentQuestion < questions.length - 1) {
    currentQuestion += 1;
    renderQuestion();
    return;
  }
  renderReport();
  setMode("report");
});

document.querySelector("[data-back-to-quiz]")?.addEventListener("click", () => {
  resetQuiz();
  setMode("experience");
  renderQuestion();
});

document.querySelector(".report-map-cta a")?.addEventListener("click", (event) => {
  event.preventDefault();
  setMode("map");
});

document.querySelectorAll("[data-map-card]").forEach((card) => {
  card.addEventListener("click", () => {
    renderMapDetail(card.dataset.mapCard);
    setMode("map-heart");
  });
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    card.click();
  });
});

document.querySelectorAll(".organ-switcher button").forEach((button, index) => {
  const order = ["liver", "heart", "spleen", "lung", "kidney"];
  button.addEventListener("click", () => renderMapDetail(order[index]));
});

document.querySelectorAll("[data-detail-bubble]").forEach((button) => {
  button.addEventListener("click", () => {
    activeBubbleKey = button.dataset.detailBubble || "food";
    renderBubbleDetail(currentMapKey, activeBubbleKey, true);
  });
});

document.querySelector("[data-map-back]")?.addEventListener("click", () => {
  setMode("map");
});

renderQuestion();
