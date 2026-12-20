// ============================================================
//  课程数据：字母 → 幼儿园 → 小学一~六年级
//  每个学段（stage）下有若干单元（unit），每个单元有若干单词（word）
//  单词结构：{ en, zh, emoji }
//  字母结构：{ en, zh, emoji, lower, sound, word, wordEmoji }（en 为大写字母）
// ============================================================

// ---------- 字母乐园：26 个字母 + 字母音 + 例词 ----------
const LETTERS = [
  { en: 'A', zh: '苹果', emoji: '🍎', lower: 'a', sound: 'æ',  word: 'apple',    wordEmoji: '🍎' },
  { en: 'B', zh: '球',   emoji: '⚽', lower: 'b', sound: 'b',  word: 'ball',     wordEmoji: '⚽' },
  { en: 'C', zh: '猫',   emoji: '🐱', lower: 'c', sound: 'k',  word: 'cat',      wordEmoji: '🐱' },
  { en: 'D', zh: '狗',   emoji: '🐶', lower: 'd', sound: 'd',  word: 'dog',      wordEmoji: '🐶' },
  { en: 'E', zh: '蛋',   emoji: '🥚', lower: 'e', sound: 'e',  word: 'egg',      wordEmoji: '🥚' },
  { en: 'F', zh: '鱼',   emoji: '🐟', lower: 'f', sound: 'f',  word: 'fish',     wordEmoji: '🐟' },
  { en: 'G', zh: '山羊', emoji: '🐐', lower: 'g', sound: 'g',  word: 'goat',     wordEmoji: '🐐' },
  { en: 'H', zh: '帽子', emoji: '🎩', lower: 'h', sound: 'h',  word: 'hat',      wordEmoji: '🎩' },
  { en: 'I', zh: '冰淇淋', emoji: '🍦', lower: 'i', sound: 'ɪ', word: 'ice cream', wordEmoji: '🍦' },
  { en: 'J', zh: '果汁', emoji: '🧃', lower: 'j', sound: 'dʒ', word: 'juice',    wordEmoji: '🧃' },
  { en: 'K', zh: '钥匙', emoji: '🔑', lower: 'k', sound: 'k',  word: 'key',      wordEmoji: '🔑' },
  { en: 'L', zh: '狮子', emoji: '🦁', lower: 'l', sound: 'l',  word: 'lion',     wordEmoji: '🦁' },
  { en: 'M', zh: '月亮', emoji: '🌙', lower: 'm', sound: 'm',  word: 'moon',     wordEmoji: '🌙' },
  { en: 'N', zh: '鼻子', emoji: '👃', lower: 'n', sound: 'n',  word: 'nose',     wordEmoji: '👃' },
  { en: 'O', zh: '橙子', emoji: '🍊', lower: 'o', sound: 'ɒ',  word: 'orange',   wordEmoji: '🍊' },
  { en: 'P', zh: '小猪', emoji: '🐷', lower: 'p', sound: 'p',  word: 'pig',      wordEmoji: '🐷' },
  { en: 'Q', zh: '女王', emoji: '👑', lower: 'q', sound: 'kw', word: 'queen',    wordEmoji: '👑' },
  { en: 'R', zh: '兔子', emoji: '🐰', lower: 'r', sound: 'r',  word: 'rabbit',   wordEmoji: '🐰' },
  { en: 'S', zh: '太阳', emoji: '☀️', lower: 's', sound: 's',  word: 'sun',      wordEmoji: '☀️' },
  { en: 'T', zh: '老虎', emoji: '🐯', lower: 't', sound: 't',  word: 'tiger',    wordEmoji: '🐯' },
  { en: 'U', zh: '雨伞', emoji: '☂️', lower: 'u', sound: 'ʌ',  word: 'umbrella', wordEmoji: '☂️' },
  { en: 'V', zh: '小提琴', emoji: '🎻', lower: 'v', sound: 'v', word: 'violin',  wordEmoji: '🎻' },
  { en: 'W', zh: '水',   emoji: '💧', lower: 'w', sound: 'w',  word: 'water',    wordEmoji: '💧' },
  { en: 'X', zh: '狐狸', emoji: '🦊', lower: 'x', sound: 'ks', word: 'fox',      wordEmoji: '🦊' },
  { en: 'Y', zh: '黄色', emoji: '🟡', lower: 'y', sound: 'j',  word: 'yellow',   wordEmoji: '🟡' },
  { en: 'Z', zh: '斑马', emoji: '🦓', lower: 'z', sound: 'z',  word: 'zebra',    wordEmoji: '🦓' },
];

function letterUnits() {
  const groups = [
    { title: 'A ~ E', zh: '第一组字母', icon: '🅰️' },
    { title: 'F ~ J', zh: '第二组字母', icon: '🅱️' },
    { title: 'K ~ O', zh: '第三组字母', icon: '㊗️' },
    { title: 'P ~ T', zh: '第四组字母', icon: '🅿️' },
    { title: 'U ~ Z', zh: '第五组字母', icon: '🆙' },
  ];
  return groups.map((g, gi) => ({
    id: 'abc' + (gi + 1),
    title: g.title,
    zh: g.zh,
    icon: g.icon,
    // A~E / F~J / K~O / P~T 各 5 个，最后一组 U~Z 是 6 个（总共 26 个，不重复）
    letters: LETTERS.slice(gi * 5, gi === groups.length - 1 ? LETTERS.length : gi * 5 + 5),
    words: [],
  }));
}

// ---------- 一年级 ----------
const G1 = [
  {
    id: 'g1u1', title: 'Hello!', zh: '问候与礼貌', icon: '👋',
    words: [
      { en: 'hello', zh: '你好', emoji: '👋' },
      { en: 'hi', zh: '嗨', emoji: '🙋' },
      { en: 'goodbye', zh: '再见', emoji: '🚪' },
      { en: 'bye', zh: '拜拜', emoji: '👋' },
      { en: 'good morning', zh: '早上好', emoji: '🌅' },
      { en: 'good night', zh: '晚安', emoji: '🌙' },
      { en: 'please', zh: '请', emoji: '🙏' },
      { en: 'thank you', zh: '谢谢', emoji: '💐' },
      { en: 'sorry', zh: '对不起', emoji: '😔' },
      { en: 'yes', zh: '是', emoji: '✅' },
      { en: 'no', zh: '不', emoji: '❌' },
      { en: 'welcome', zh: '欢迎', emoji: '🎉' },
    ],
  },
  {
    id: 'g1u2', title: 'My family', zh: '我的家人', icon: '👨‍👩‍👧',
    words: [
      { en: 'father', zh: '爸爸', emoji: '👨' },
      { en: 'mother', zh: '妈妈', emoji: '👩' },
      { en: 'brother', zh: '哥哥/弟弟', emoji: '👦' },
      { en: 'sister', zh: '姐姐/妹妹', emoji: '👧' },
      { en: 'grandpa', zh: '爷爷', emoji: '👴' },
      { en: 'grandma', zh: '奶奶', emoji: '👵' },
      { en: 'baby', zh: '宝宝', emoji: '👶' },
      { en: 'family', zh: '家庭', emoji: '🏠' },
      { en: 'friend', zh: '朋友', emoji: '🤝' },
    ],
  },
  {
    id: 'g1u3', title: 'Numbers', zh: '数字 1~10', icon: '🔢',
    words: [
      { en: 'one', zh: '一', emoji: '1️⃣' },
      { en: 'two', zh: '二', emoji: '2️⃣' },
      { en: 'three', zh: '三', emoji: '3️⃣' },
      { en: 'four', zh: '四', emoji: '4️⃣' },
      { en: 'five', zh: '五', emoji: '5️⃣' },
      { en: 'six', zh: '六', emoji: '6️⃣' },
      { en: 'seven', zh: '七', emoji: '7️⃣' },
      { en: 'eight', zh: '八', emoji: '8️⃣' },
      { en: 'nine', zh: '九', emoji: '9️⃣' },
      { en: 'ten', zh: '十', emoji: '🔟' },
    ],
  },
  {
    id: 'g1u4', title: 'Colours', zh: '颜色', icon: '🎨',
    words: [
      { en: 'red', zh: '红色', emoji: '🔴' },
      { en: 'blue', zh: '蓝色', emoji: '🔵' },
      { en: 'yellow', zh: '黄色', emoji: '🟡' },
      { en: 'green', zh: '绿色', emoji: '🟢' },
      { en: 'black', zh: '黑色', emoji: '⚫' },
      { en: 'white', zh: '白色', emoji: '⚪' },
      { en: 'pink', zh: '粉色', emoji: '🌸' },
      { en: 'orange', zh: '橙色', emoji: '🟠' },
      { en: 'purple', zh: '紫色', emoji: '🟣' },
      { en: 'brown', zh: '棕色', emoji: '🟤' },
    ],
  },
  {
    id: 'g1u5', title: 'My toys', zh: '我的玩具', icon: '🧸',
    words: [
      { en: 'ball', zh: '球', emoji: '⚽' },
      { en: 'doll', zh: '洋娃娃', emoji: '🪆' },
      { en: 'car', zh: '小汽车', emoji: '🚗' },
      { en: 'kite', zh: '风筝', emoji: '🪁' },
      { en: 'bike', zh: '自行车', emoji: '🚲' },
      { en: 'robot', zh: '机器人', emoji: '🤖' },
      { en: 'teddy bear', zh: '小熊玩偶', emoji: '🧸' },
      { en: 'balloon', zh: '气球', emoji: '🎈' },
      { en: 'blocks', zh: '积木', emoji: '🧱' },
      { en: 'train', zh: '火车', emoji: '🚂' },
    ],
  },
];

// ---------- 二年级 ----------
const G2 = [
  {
    id: 'g2u1', title: 'Fruit', zh: '水果', icon: '🍎',
    words: [
      { en: 'apple', zh: '苹果', emoji: '🍎' },
      { en: 'banana', zh: '香蕉', emoji: '🍌' },
      { en: 'pear', zh: '梨', emoji: '🍐' },
      { en: 'grape', zh: '葡萄', emoji: '🍇' },
      { en: 'peach', zh: '桃子', emoji: '🍑' },
      { en: 'watermelon', zh: '西瓜', emoji: '🍉' },
      { en: 'strawberry', zh: '草莓', emoji: '🍓' },
      { en: 'mango', zh: '芒果', emoji: '🥭' },
      { en: 'lemon', zh: '柠檬', emoji: '🍋' },
      { en: 'cherry', zh: '樱桃', emoji: '🍒' },
    ],
  },
  {
    id: 'g2u2', title: 'Animals', zh: '动物', icon: '🐼',
    words: [
      { en: 'cat', zh: '猫', emoji: '🐱' },
      { en: 'dog', zh: '狗', emoji: '🐶' },
      { en: 'bird', zh: '鸟', emoji: '🐦' },
      { en: 'fish', zh: '鱼', emoji: '🐟' },
      { en: 'rabbit', zh: '兔子', emoji: '🐰' },
      { en: 'duck', zh: '鸭子', emoji: '🦆' },
      { en: 'pig', zh: '猪', emoji: '🐷' },
      { en: 'cow', zh: '奶牛', emoji: '🐮' },
      { en: 'horse', zh: '马', emoji: '🐴' },
      { en: 'sheep', zh: '绵羊', emoji: '🐑' },
      { en: 'monkey', zh: '猴子', emoji: '🐵' },
      { en: 'panda', zh: '熊猫', emoji: '🐼' },
      { en: 'tiger', zh: '老虎', emoji: '🐯' },
      { en: 'elephant', zh: '大象', emoji: '🐘' },
    ],
  },
  {
    id: 'g2u3', title: 'My body', zh: '身体', icon: '🧑',
    words: [
      { en: 'head', zh: '头', emoji: '🧑' },
      { en: 'face', zh: '脸', emoji: '😊' },
      { en: 'eye', zh: '眼睛', emoji: '👁️' },
      { en: 'ear', zh: '耳朵', emoji: '👂' },
      { en: 'nose', zh: '鼻子', emoji: '👃' },
      { en: 'mouth', zh: '嘴巴', emoji: '👄' },
      { en: 'hand', zh: '手', emoji: '✋' },
      { en: 'arm', zh: '胳膊', emoji: '💪' },
      { en: 'leg', zh: '腿', emoji: '🦵' },
      { en: 'foot', zh: '脚', emoji: '🦶' },
      { en: 'hair', zh: '头发', emoji: '💇' },
      { en: 'tooth', zh: '牙齿', emoji: '🦷' },
    ],
  },
  {
    id: 'g2u4', title: 'Weather', zh: '天气', icon: '🌤️',
    words: [
      { en: 'sunny', zh: '晴朗的', emoji: '☀️' },
      { en: 'rainy', zh: '下雨的', emoji: '🌧️' },
      { en: 'cloudy', zh: '多云的', emoji: '☁️' },
      { en: 'windy', zh: '刮风的', emoji: '🌬️' },
      { en: 'snowy', zh: '下雪的', emoji: '❄️' },
      { en: 'hot', zh: '热的', emoji: '🥵' },
      { en: 'cold', zh: '冷的', emoji: '🥶' },
      { en: 'warm', zh: '暖和的', emoji: '🌡️' },
      { en: 'cool', zh: '凉爽的', emoji: '🍃' },
      { en: 'weather', zh: '天气', emoji: '🌈' },
    ],
  },
  {
    id: 'g2u5', title: 'Clothes', zh: '衣服', icon: '👕',
    words: [
      { en: 'shirt', zh: '衬衫', emoji: '👔' },
      { en: 'T-shirt', zh: 'T恤', emoji: '👕' },
      { en: 'dress', zh: '连衣裙', emoji: '👗' },
      { en: 'skirt', zh: '短裙', emoji: '🩱' },
      { en: 'pants', zh: '裤子', emoji: '👖' },
      { en: 'shorts', zh: '短裤', emoji: '🩳' },
      { en: 'shoes', zh: '鞋子', emoji: '👟' },
      { en: 'socks', zh: '袜子', emoji: '🧦' },
      { en: 'hat', zh: '帽子', emoji: '🎩' },
      { en: 'coat', zh: '外套', emoji: '🧥' },
      { en: 'jacket', zh: '夹克', emoji: '🧥' },
    ],
  },
  {
    id: 'g2u6', title: 'Actions', zh: '动作', icon: '🏃',
    words: [
      { en: 'run', zh: '跑', emoji: '🏃' },
      { en: 'jump', zh: '跳', emoji: '🤸' },
      { en: 'walk', zh: '走', emoji: '🚶' },
      { en: 'swim', zh: '游泳', emoji: '🏊' },
      { en: 'sing', zh: '唱歌', emoji: '🎤' },
      { en: 'dance', zh: '跳舞', emoji: '💃' },
      { en: 'draw', zh: '画画', emoji: '🎨' },
      { en: 'read', zh: '阅读', emoji: '📖' },
      { en: 'write', zh: '写字', emoji: '✍️' },
      { en: 'play', zh: '玩', emoji: '🎮' },
      { en: 'eat', zh: '吃', emoji: '🍚' },
      { en: 'sleep', zh: '睡觉', emoji: '😴' },
    ],
  },
];

// ---------- 三年级（人教版 PEP 三上） ----------
const G3 = [
  {
    id: 'g3u1', title: 'Unit 1  Hello!', zh: '你好！', icon: '✏️',
    words: [
      { en: 'ruler', zh: '尺子', emoji: '📏' },
      { en: 'pencil', zh: '铅笔', emoji: '✏️' },
      { en: 'eraser', zh: '橡皮', emoji: '🧽' },
      { en: 'crayon', zh: '蜡笔', emoji: '🖍️' },
      { en: 'bag', zh: '书包', emoji: '🎒' },
      { en: 'pen', zh: '钢笔', emoji: '🖊️' },
      { en: 'pencil box', zh: '铅笔盒', emoji: '🗃️' },
      { en: 'book', zh: '书', emoji: '📕' },
      { en: 'school', zh: '学校', emoji: '🏫' },
    ],
  },
  {
    id: 'g3u2', title: 'Unit 2  Colours', zh: '颜色（进阶）', icon: '🎨',
    words: [
      { en: 'colour', zh: '颜色', emoji: '🌈' },
      { en: 'paint', zh: '颜料', emoji: '🎨' },
      { en: 'gold', zh: '金色', emoji: '🥇' },
      { en: 'silver', zh: '银色', emoji: '🥈' },
      { en: 'grey', zh: '灰色', emoji: '🩶' },
      { en: 'dark', zh: '深色的', emoji: '🌑' },
      { en: 'light', zh: '浅色的', emoji: '🌕' },
    ],
  },
  {
    id: 'g3u3', title: 'Unit 3  Look at me!', zh: '看看我！', icon: '🙋',
    words: [
      { en: 'body', zh: '身体', emoji: '🧍' },
      { en: 'shoulder', zh: '肩膀', emoji: '🤷' },
      { en: 'knee', zh: '膝盖', emoji: '🦵' },
      { en: 'finger', zh: '手指', emoji: '👆' },
      { en: 'toe', zh: '脚趾', emoji: '🦶' },
      { en: 'clap', zh: '拍手', emoji: '👏' },
      { en: 'wave', zh: '挥手', emoji: '👋' },
      { en: 'shake', zh: '摇一摇', emoji: '🤝' },
    ],
  },
  {
    id: 'g3u4', title: 'Unit 4  We love animals', zh: '我们爱动物', icon: '🐼',
    words: [
      { en: 'bear', zh: '熊', emoji: '🐻' },
      { en: 'zoo', zh: '动物园', emoji: '🎡' },
      { en: 'lion', zh: '狮子', emoji: '🦁' },
      { en: 'giraffe', zh: '长颈鹿', emoji: '🦒' },
      { en: 'penguin', zh: '企鹅', emoji: '🐧' },
      { en: 'kangaroo', zh: '袋鼠', emoji: '🦘' },
      { en: 'snake', zh: '蛇', emoji: '🐍' },
      { en: 'frog', zh: '青蛙', emoji: '🐸' },
      { en: 'cage', zh: '笼子', emoji: '🗄️' },
    ],
  },
  {
    id: 'g3u5', title: "Unit 5  Let's eat!", zh: '吃点东西吧！', icon: '🍰',
    words: [
      { en: 'bread', zh: '面包', emoji: '🍞' },
      { en: 'juice', zh: '果汁', emoji: '🧃' },
      { en: 'egg', zh: '蛋', emoji: '🥚' },
      { en: 'milk', zh: '牛奶', emoji: '🥛' },
      { en: 'water', zh: '水', emoji: '💧' },
      { en: 'cake', zh: '蛋糕', emoji: '🍰' },
      { en: 'rice', zh: '米饭', emoji: '🍚' },
      { en: 'hamburger', zh: '汉堡', emoji: '🍔' },
      { en: 'hot dog', zh: '热狗', emoji: '🌭' },
      { en: 'French fries', zh: '薯条', emoji: '🍟' },
    ],
  },
  {
    id: 'g3u6', title: 'Unit 6  Happy birthday!', zh: '生日快乐！', icon: '🎂',
    words: [
      { en: 'birthday', zh: '生日', emoji: '🎂' },
      { en: 'party', zh: '派对', emoji: '🎉' },
      { en: 'gift', zh: '礼物', emoji: '🎁' },
      { en: 'candle', zh: '蜡烛', emoji: '🕯️' },
      { en: 'card', zh: '卡片', emoji: '💌' },
      { en: 'balloon', zh: '气球', emoji: '🎈' },
      { en: 'plane', zh: '飞机', emoji: '✈️' },
      { en: 'boat', zh: '小船', emoji: '⛵' },
      { en: 'happy', zh: '开心的', emoji: '😄' },
    ],
  },
];

// ---------- 四年级（人教版 PEP 四上） ----------
const G4 = [
  {
    id: 'g4u1', title: 'My classroom', zh: '我的教室', icon: '🏫',
    words: [
      { en: 'classroom', zh: '教室', emoji: '🏫' },
      { en: 'window', zh: '窗户', emoji: '🪟' },
      { en: 'door', zh: '门', emoji: '🚪' },
      { en: 'picture', zh: '图画', emoji: '🖼️' },
      { en: 'blackboard', zh: '黑板', emoji: '📋' },
      { en: 'light', zh: '电灯', emoji: '💡' },
      { en: 'computer', zh: '电脑', emoji: '💻' },
      { en: 'fan', zh: '风扇', emoji: '🌀' },
      { en: 'wall', zh: '墙', emoji: '🧱' },
      { en: 'floor', zh: '地板', emoji: '🟫' },
      { en: 'desk', zh: '书桌', emoji: '🪑' },
      { en: 'chair', zh: '椅子', emoji: '💺' },
    ],
  },
  {
    id: 'g4u2', title: 'My schoolbag', zh: '我的书包', icon: '🎒',
    words: [
      { en: 'schoolbag', zh: '书包', emoji: '🎒' },
      { en: 'maths book', zh: '数学书', emoji: '📐' },
      { en: 'English book', zh: '英语书', emoji: '📘' },
      { en: 'Chinese book', zh: '语文书', emoji: '📕' },
      { en: 'storybook', zh: '故事书', emoji: '📖' },
      { en: 'notebook', zh: '笔记本', emoji: '📓' },
      { en: 'candy', zh: '糖果', emoji: '🍬' },
      { en: 'toy', zh: '玩具', emoji: '🧸' },
      { en: 'key', zh: '钥匙', emoji: '🔑' },
    ],
  },
  {
    id: 'g4u3', title: 'My friends', zh: '我的朋友', icon: '🧑‍🤝‍🧑',
    words: [
      { en: 'long hair', zh: '长头发', emoji: '💇‍♀️' },
      { en: 'short hair', zh: '短头发', emoji: '💇‍♂️' },
      { en: 'thin', zh: '瘦的', emoji: '🧍' },
      { en: 'strong', zh: '强壮的', emoji: '💪' },
      { en: 'quiet', zh: '安静的', emoji: '🤫' },
      { en: 'friendly', zh: '友好的', emoji: '😊' },
      { en: 'glasses', zh: '眼镜', emoji: '👓' },
      { en: 'shoe', zh: '鞋子', emoji: '👟' },
      { en: 'music', zh: '音乐', emoji: '🎵' },
      { en: 'science', zh: '科学', emoji: '🔬' },
      { en: 'sports', zh: '运动', emoji: '🏅' },
      { en: 'painting', zh: '绘画', emoji: '🖌️' },
    ],
  },
  {
    id: 'g4u4', title: 'My home', zh: '我的家', icon: '🏠',
    words: [
      { en: 'bedroom', zh: '卧室', emoji: '🛏️' },
      { en: 'living room', zh: '客厅', emoji: '🛋️' },
      { en: 'study', zh: '书房', emoji: '🖥️' },
      { en: 'kitchen', zh: '厨房', emoji: '🍳' },
      { en: 'bathroom', zh: '浴室', emoji: '🛁' },
      { en: 'bed', zh: '床', emoji: '🛏️' },
      { en: 'sofa', zh: '沙发', emoji: '🛋️' },
      { en: 'fridge', zh: '冰箱', emoji: '🧊' },
      { en: 'phone', zh: '电话', emoji: '📞' },
      { en: 'table', zh: '桌子', emoji: '🪑' },
      { en: 'garden', zh: '花园', emoji: '🌷' },
      { en: 'garage', zh: '车库', emoji: '🚙' },
    ],
  },
  {
    id: 'g4u5', title: "Dinner's ready", zh: '晚饭好了', icon: '🍽️',
    words: [
      { en: 'beef', zh: '牛肉', emoji: '🥩' },
      { en: 'chicken', zh: '鸡肉', emoji: '🍗' },
      { en: 'noodles', zh: '面条', emoji: '🍜' },
      { en: 'soup', zh: '汤', emoji: '🍲' },
      { en: 'vegetable', zh: '蔬菜', emoji: '🥬' },
      { en: 'chopsticks', zh: '筷子', emoji: '🥢' },
      { en: 'spoon', zh: '勺子', emoji: '🥄' },
      { en: 'fork', zh: '叉子', emoji: '🍴' },
      { en: 'knife', zh: '刀', emoji: '🔪' },
      { en: 'bowl', zh: '碗', emoji: '🥣' },
      { en: 'plate', zh: '盘子', emoji: '🍽️' },
      { en: 'dinner', zh: '晚餐', emoji: '🌆' },
    ],
  },
  {
    id: 'g4u6', title: 'Meet my family', zh: '见见我的家人', icon: '👨‍👩‍👦',
    words: [
      { en: 'parents', zh: '父母', emoji: '👫' },
      { en: 'uncle', zh: '叔叔', emoji: '🧔' },
      { en: 'aunt', zh: '阿姨', emoji: '👩‍🦰' },
      { en: 'cousin', zh: '表兄妹', emoji: '🧒' },
      { en: 'doctor', zh: '医生', emoji: '👨‍⚕️' },
      { en: 'nurse', zh: '护士', emoji: '👩‍⚕️' },
      { en: 'cook', zh: '厨师', emoji: '👨‍🍳' },
      { en: 'driver', zh: '司机', emoji: '🚕' },
      { en: 'farmer', zh: '农民', emoji: '👨‍🌾' },
      { en: 'football player', zh: '足球运动员', emoji: '⚽' },
      { en: 'basketball player', zh: '篮球运动员', emoji: '🏀' },
      { en: 'job', zh: '工作', emoji: '💼' },
    ],
  },
];

// ---------- 五年级（人教版 PEP 五上） ----------
const G5 = [
  {
    id: 'g5u1', title: "What's he like?", zh: '他是什么样的人', icon: '🧑‍🏫',
    words: [
      { en: 'old', zh: '年老的', emoji: '👴' },
      { en: 'young', zh: '年轻的', emoji: '🧑' },
      { en: 'funny', zh: '滑稽的', emoji: '🤡' },
      { en: 'kind', zh: '和善的', emoji: '😇' },
      { en: 'strict', zh: '严格的', emoji: '😠' },
      { en: 'polite', zh: '有礼貌的', emoji: '🙇' },
      { en: 'hard-working', zh: '勤奋的', emoji: '💪' },
      { en: 'helpful', zh: '乐于助人的', emoji: '🤝' },
      { en: 'clever', zh: '聪明的', emoji: '🧠' },
      { en: 'shy', zh: '害羞的', emoji: '😳' },
      { en: 'tall', zh: '高的', emoji: '📏' },
      { en: 'short', zh: '矮的', emoji: '📐' },
    ],
  },
  {
    id: 'g5u2', title: 'My week', zh: '我的一周', icon: '📅',
    words: [
      { en: 'Monday', zh: '星期一', emoji: '1️⃣' },
      { en: 'Tuesday', zh: '星期二', emoji: '2️⃣' },
      { en: 'Wednesday', zh: '星期三', emoji: '3️⃣' },
      { en: 'Thursday', zh: '星期四', emoji: '4️⃣' },
      { en: 'Friday', zh: '星期五', emoji: '5️⃣' },
      { en: 'Saturday', zh: '星期六', emoji: '6️⃣' },
      { en: 'Sunday', zh: '星期日', emoji: '7️⃣' },
      { en: 'weekend', zh: '周末', emoji: '🏖️' },
      { en: 'week', zh: '一周', emoji: '🗓️' },
      { en: 'homework', zh: '作业', emoji: '📝' },
    ],
  },
  {
    id: 'g5u3', title: 'What would you like?', zh: '你想吃点什么呢', icon: '🥗',
    words: [
      { en: 'sandwich', zh: '三明治', emoji: '🥪' },
      { en: 'salad', zh: '沙拉', emoji: '🥗' },
      { en: 'ice cream', zh: '冰淇淋', emoji: '🍦' },
      { en: 'tea', zh: '茶', emoji: '🍵' },
      { en: 'fresh', zh: '新鲜的', emoji: '🌿' },
      { en: 'healthy', zh: '健康的', emoji: '💚' },
      { en: 'delicious', zh: '美味的', emoji: '😋' },
      { en: 'sweet', zh: '甜的', emoji: '🍭' },
      { en: 'sour', zh: '酸的', emoji: '🍋' },
      { en: 'drink', zh: '饮料', emoji: '🥤' },
    ],
  },
  {
    id: 'g5u4', title: 'What can you do?', zh: '你会做什么', icon: '🎹',
    words: [
      { en: 'sing English songs', zh: '唱英文歌', emoji: '🎤' },
      { en: 'do kung fu', zh: '练功夫', emoji: '🥋' },
      { en: 'play the pipa', zh: '弹琵琶', emoji: '🪕' },
      { en: 'draw cartoons', zh: '画卡通', emoji: '✏️' },
      { en: 'play basketball', zh: '打篮球', emoji: '🏀' },
      { en: 'play ping-pong', zh: '打乒乓球', emoji: '🏓' },
      { en: 'speak English', zh: '说英语', emoji: '🗣️' },
      { en: 'play the piano', zh: '弹钢琴', emoji: '🎹' },
      { en: 'cook', zh: '做饭', emoji: '🍳' },
      { en: 'swim', zh: '游泳', emoji: '🏊' },
    ],
  },
  {
    id: 'g5u5', title: 'There is a big bed', zh: '有一张大床', icon: '🛏️',
    words: [
      { en: 'clock', zh: '时钟', emoji: '🕰️' },
      { en: 'plant', zh: '植物', emoji: '🪴' },
      { en: 'bottle', zh: '瓶子', emoji: '🍶' },
      { en: 'photo', zh: '照片', emoji: '📷' },
      { en: 'in front of', zh: '在……前面', emoji: '⬆️' },
      { en: 'behind', zh: '在……后面', emoji: '⬇️' },
      { en: 'between', zh: '在……之间', emoji: '↔️' },
      { en: 'above', zh: '在……上方', emoji: '🔼' },
      { en: 'beside', zh: '在……旁边', emoji: '➡️' },
      { en: 'besides', zh: '此外', emoji: '➕' },
    ],
  },
  {
    id: 'g5u6', title: 'In a nature park', zh: '在自然公园', icon: '🏞️',
    words: [
      { en: 'forest', zh: '森林', emoji: '🌳' },
      { en: 'river', zh: '河流', emoji: '🏞️' },
      { en: 'lake', zh: '湖泊', emoji: '🌊' },
      { en: 'mountain', zh: '高山', emoji: '⛰️' },
      { en: 'hill', zh: '小山', emoji: '🌄' },
      { en: 'tree', zh: '树', emoji: '🌲' },
      { en: 'bridge', zh: '桥', emoji: '🌉' },
      { en: 'building', zh: '建筑物', emoji: '🏢' },
      { en: 'village', zh: '村庄', emoji: '🏘️' },
      { en: 'park', zh: '公园', emoji: '🎡' },
      { en: 'sky', zh: '天空', emoji: '🌤️' },
      { en: 'cloud', zh: '云', emoji: '☁️' },
    ],
  },
];

// ---------- 六年级（人教版 PEP 六上） ----------
const G6 = [
  {
    id: 'g6u1', title: 'How can I get there?', zh: '我怎样去那里', icon: '🗺️',
    words: [
      { en: 'science museum', zh: '科学博物馆', emoji: '🔭' },
      { en: 'post office', zh: '邮局', emoji: '📮' },
      { en: 'bookstore', zh: '书店', emoji: '📚' },
      { en: 'cinema', zh: '电影院', emoji: '🎬' },
      { en: 'hospital', zh: '医院', emoji: '🏥' },
      { en: 'restaurant', zh: '餐馆', emoji: '🍴' },
      { en: 'crossing', zh: '十字路口', emoji: '➕' },
      { en: 'turn left', zh: '向左转', emoji: '⬅️' },
      { en: 'turn right', zh: '向右转', emoji: '➡️' },
      { en: 'go straight', zh: '直走', emoji: '⬆️' },
      { en: 'map', zh: '地图', emoji: '🗺️' },
      { en: 'north', zh: '北', emoji: '🧭' },
    ],
  },
  {
    id: 'g6u2', title: 'Ways to go to school', zh: '上学的方式', icon: '🚌',
    words: [
      { en: 'on foot', zh: '步行', emoji: '🚶' },
      { en: 'by bus', zh: '坐公交', emoji: '🚌' },
      { en: 'by bike', zh: '骑自行车', emoji: '🚲' },
      { en: 'by car', zh: '坐汽车', emoji: '🚗' },
      { en: 'by train', zh: '坐火车', emoji: '🚆' },
      { en: 'by plane', zh: '坐飞机', emoji: '✈️' },
      { en: 'by ship', zh: '坐船', emoji: '🚢' },
      { en: 'by subway', zh: '坐地铁', emoji: '🚇' },
      { en: 'traffic', zh: '交通', emoji: '🚦' },
      { en: 'slow', zh: '慢的', emoji: '🐢' },
      { en: 'fast', zh: '快的', emoji: '🐇' },
    ],
  },
  {
    id: 'g6u3', title: 'My weekend plan', zh: '我的周末计划', icon: '📆',
    words: [
      { en: 'visit', zh: '拜访', emoji: '🚪' },
      { en: 'see a film', zh: '看电影', emoji: '🎞️' },
      { en: 'take a trip', zh: '去旅行', emoji: '🧳' },
      { en: 'go to the supermarket', zh: '去超市', emoji: '🛒' },
      { en: 'next week', zh: '下周', emoji: '⏭️' },
      { en: 'this morning', zh: '今天上午', emoji: '🌅' },
      { en: 'this evening', zh: '今天晚上', emoji: '🌆' },
      { en: 'tomorrow', zh: '明天', emoji: '📅' },
      { en: 'dictionary', zh: '字典', emoji: '📖' },
      { en: 'comic book', zh: '漫画书', emoji: '🦸' },
      { en: 'postcard', zh: '明信片', emoji: '📮' },
      { en: 'magazine', zh: '杂志', emoji: '📰' },
    ],
  },
  {
    id: 'g6u4', title: 'I have a pen pal', zh: '我有一个笔友', icon: '✉️',
    words: [
      { en: 'hobby', zh: '爱好', emoji: '🎯' },
      { en: 'dancing', zh: '跳舞', emoji: '💃' },
      { en: 'singing', zh: '唱歌', emoji: '🎤' },
      { en: 'reading stories', zh: '读故事', emoji: '📖' },
      { en: 'playing football', zh: '踢足球', emoji: '⚽' },
      { en: 'doing kung fu', zh: '练功夫', emoji: '🥋' },
      { en: 'riding a bike', zh: '骑自行车', emoji: '🚲' },
      { en: 'diving', zh: '跳水', emoji: '🤿' },
      { en: 'pen pal', zh: '笔友', emoji: '✉️' },
      { en: 'idea', zh: '主意', emoji: '💡' },
      { en: 'studies', zh: '学习', emoji: '📚' },
      { en: 'puzzle', zh: '拼图', emoji: '🧩' },
    ],
  },
  {
    id: 'g6u5', title: 'What does he do?', zh: '他做什么工作', icon: '👮',
    words: [
      { en: 'factory worker', zh: '工厂工人', emoji: '🏭' },
      { en: 'postman', zh: '邮递员', emoji: '📬' },
      { en: 'businessman', zh: '商人', emoji: '💼' },
      { en: 'police officer', zh: '警察', emoji: '👮' },
      { en: 'fisherman', zh: '渔民', emoji: '🎣' },
      { en: 'scientist', zh: '科学家', emoji: '🔬' },
      { en: 'pilot', zh: '飞行员', emoji: '👨‍✈️' },
      { en: 'coach', zh: '教练', emoji: '📣' },
      { en: 'head teacher', zh: '校长', emoji: '🏫' },
      { en: 'university', zh: '大学', emoji: '🎓' },
      { en: 'gym', zh: '体育馆', emoji: '🏋️' },
      { en: 'engineer', zh: '工程师', emoji: '🛠️' },
    ],
  },
  {
    id: 'g6u6', title: 'How do you feel?', zh: '你感觉怎么样', icon: '😊',
    words: [
      { en: 'angry', zh: '生气的', emoji: '😠' },
      { en: 'afraid', zh: '害怕的', emoji: '😨' },
      { en: 'sad', zh: '难过的', emoji: '😢' },
      { en: 'worried', zh: '担心的', emoji: '😟' },
      { en: 'happy', zh: '开心的', emoji: '😄' },
      { en: 'see a doctor', zh: '看医生', emoji: '🏥' },
      { en: 'take a deep breath', zh: '深呼吸', emoji: '😮‍💨' },
      { en: 'count to ten', zh: '数到十', emoji: '🔟' },
      { en: 'hurt', zh: '受伤', emoji: '🤕' },
      { en: 'ill', zh: '生病的', emoji: '🤒' },
      { en: 'wear', zh: '穿', emoji: '👕' },
      { en: 'deep', zh: '深的', emoji: '🌊' },
    ],
  },
];

// ============================================================
//  学段（岛屿上的 6 座石碑 = 6 个学段）
// ============================================================
export const STAGES = [
  {
    id: 'abc', name: '字母乐园', short: '字母', grade: '启蒙 · 3~6 岁', icon: '🔤', color: 0xff8a65,
    desc: '26 个字母的形状、读音和字母音', letters: true,
    units: letterUnits(),
  },
  {
    id: 'g1', name: '一年级', short: '一年级', grade: '小学一年级', icon: '🌱', color: 0x4dc98a,
    desc: '问候、家人、数字、颜色、玩具', units: G1,
  },
  {
    id: 'g2', name: '二年级', short: '二年级', grade: '小学二年级', icon: '🍀', color: 0x63b8ff,
    desc: '水果、动物、身体、天气、衣服、动作', units: G2,
  },
  {
    id: 'g3', name: '三年级', short: '三年级', grade: '人教版 PEP 三上', icon: '📘', color: 0x8e7bff,
    desc: '课本 6 个单元，文具 / 颜色 / 身体 / 动物 / 食物 / 生日', units: G3,
  },
  {
    id: 'g4', name: '四年级', short: '四年级', grade: '人教版 PEP 四上', icon: '📗', color: 0xffb020,
    desc: '教室、书包、朋友、家、晚餐、家人职业', units: G4,
  },
  {
    id: 'g5', name: '五年级', short: '五年级', grade: '人教版 PEP 五上', icon: '📙', color: 0xff7f9c,
    desc: '性格、一周、食物、能力、方位、自然公园', units: G5,
  },
  {
    id: 'g6', name: '六年级', short: '六年级', grade: '人教版 PEP 六上', icon: '📕', color: 0x3d8bfd,
    desc: '问路、交通、计划、爱好、职业、情绪', units: G6,
  },
];

// 岛屿上只放 6 座石碑，六年级并进五年级以后再单独开放地图入口；
// 这里取前 6 个学段（含六年级会挤掉几个），所以石碑只放 6 个 = 字母/1/2/3/4/5，
// 六年级从「学习地图」面板进入。
export const ISLAND_STAGES = ['abc', 'g1', 'g2', 'g3', 'g4', 'g5'];

export const UNITS = STAGES.flatMap(s => s.units.map(u => ({ ...u, stageId: s.id })));
export const UNIT_BY_ID = Object.fromEntries(UNITS.map(u => [u.id, u]));
export const STAGE_BY_ID = Object.fromEntries(STAGES.map(s => [s.id, s]));

// 所有可学的「词」（字母也算一项，便于统计与解锁）
export const ALL_WORDS = UNITS.flatMap(u =>
  (u.letters || u.words).map(w => ({ ...w, unit: u.id, stageId: u.stageId }))
);

export const TOTAL_COUNT = ALL_WORDS.length;

// ============================================================
//  宠物 5 个成长阶段
// ============================================================
export const PET_STAGES = [
  { lv: 1, name: '蛋仔',    emoji: '🥚', need: 0,   scale: 0.72, color: 0xFFF3C4, desc: '还在蛋里，快学单词孵出来！' },
  { lv: 2, name: '毛毛球',  emoji: '🐣', need: 30,  scale: 0.9,  color: 0xFFE082, desc: '刚出生的小家伙，毛茸茸的' },
  { lv: 3, name: '小勇士',  emoji: '🐱', need: 90,  scale: 1.05, color: 0xFFB74D, desc: '会陪你说话了，还戴上了围巾' },
  { lv: 4, name: '守护者',  emoji: '🐯', need: 180, scale: 1.22, color: 0xFFA726, desc: '长出了小皇冠，很威风' },
  { lv: 5, name: '星海神兽', emoji: '🦄', need: 320, scale: 1.42, color: 0x9C6BFF, desc: '进化成神兽，背上有光翼' },
];

export function petStageOf(frags) {
  let s = PET_STAGES[0];
  for (const p of PET_STAGES) if (frags >= p.need) s = p;
  return s;
}
export function nextPetStage(frags) {
  for (const p of PET_STAGES) if (frags < p.need) return p;
  return null;
}

// ============================================================
//  装扮商城（星星购买）
// ============================================================
export const SHOP = [
  { id: 'hat_yellow', slot: 'hat',   name: '小黄帽',    emoji: '🧢', price: 0,  desc: '默认装备' },
  { id: 'hat_wizard', slot: 'hat',   name: '魔法帽',    emoji: '🎩', price: 40, desc: '会学的孩子才有' },
  { id: 'hat_crown',  slot: 'hat',   name: '小皇冠',    emoji: '👑', price: 90, desc: '单词之王' },
  { id: 'hat_cap',    slot: 'hat',   name: '棒球帽',    emoji: '🧢', price: 60, desc: '运动风' },
  { id: 'glass_round',slot: 'glass', name: '圆眼镜',    emoji: '👓', price: 30, desc: '小小科学家' },
  { id: 'glass_sun',  slot: 'glass', name: '太阳镜',    emoji: '🕶️', price: 55, desc: '酷酷的' },
  { id: 'scarf_red',  slot: 'scarf', name: '红领巾',    emoji: '🧣', price: 0,  desc: '默认装备' },
  { id: 'scarf_blue', slot: 'scarf', name: '蓝围巾',    emoji: '🧣', price: 35, desc: '冬天也不怕' },
  { id: 'bag_star',   slot: 'bag',   name: '星星背包',  emoji: '🎒', price: 70, desc: '装满单词' },
];

// ============================================================
//  情景对话（按学段）
// ============================================================
export const DIALOGUES = {
  abc: [
    { ask: "Let's say the alphabet! A, B, C... what's next?", zh: '我们念字母吧！A、B、C…… 下一个是什么？', keys: ['d'], hint: 'D!' },
    { ask: 'Which letter starts the word "apple"?', zh: 'apple 这个词以哪个字母开头？', keys: ['a'], hint: 'A!' },
    { ask: 'Can you say "hello"?', zh: '你能说「你好」吗？', keys: ['hello'], hint: 'Hello!' },
  ],
  g1: [
    { ask: "Hello! What's your name?", zh: '你好！你叫什么名字？', keys: ['my name', 'name is', 'i am', 'im'], hint: 'My name is ...' },
    { ask: 'How are you today?', zh: '你今天怎么样？', keys: ['fine', 'good', 'happy', 'great'], hint: "I'm fine, thank you." },
    { ask: 'How many people are in your family?', zh: '你家有几口人？', keys: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], hint: 'Three.' },
    { ask: 'What colour do you like?', zh: '你喜欢什么颜色？', keys: ['red', 'blue', 'yellow', 'green', 'pink', 'black', 'white', 'orange', 'purple'], hint: 'I like blue.' },
  ],
  g2: [
    { ask: 'What fruit do you like?', zh: '你喜欢什么水果？', keys: ['apple', 'banana', 'pear', 'grape', 'peach', 'watermelon', 'strawberry', 'mango', 'lemon'], hint: 'I like apples.' },
    { ask: 'What animal do you like?', zh: '你喜欢什么动物？', keys: ['cat', 'dog', 'bird', 'fish', 'rabbit', 'duck', 'pig', 'cow', 'horse', 'monkey', 'panda', 'tiger'], hint: 'I like pandas.' },
    { ask: "What's the weather like today?", zh: '今天天气怎么样？', keys: ['sunny', 'rainy', 'cloudy', 'windy', 'snowy', 'hot', 'cold'], hint: "It's sunny." },
    { ask: 'Can you swim?', zh: '你会游泳吗？', keys: ['yes', 'no'], hint: 'Yes, I can.' },
  ],
  g3: [
    { ask: "Hello! I'm your pet. What's your name?", zh: '你好！我是你的宠物，你叫什么名字？', keys: ['my name', 'name is', 'i am', 'im'], hint: 'My name is ...' },
    { ask: 'What do you have in your pencil box?', zh: '你的铅笔盒里有什么？', keys: ['pencil', 'ruler', 'eraser', 'pen', 'crayon'], hint: 'I have a ruler.' },
    { ask: 'Which animal says "meow"?', zh: '哪种动物会「喵」？', keys: ['cat'], hint: 'The cat.' },
    { ask: 'What would you like to eat?', zh: '你想吃什么？', keys: ['bread', 'cake', 'fish', 'rice', 'egg', 'hamburger'], hint: "I'd like some bread." },
  ],
  g4: [
    { ask: 'What can you see in your classroom?', zh: '你的教室里能看见什么？', keys: ['window', 'door', 'blackboard', 'light', 'computer', 'desk', 'chair', 'picture'], hint: 'I can see a blackboard.' },
    { ask: 'What is in your schoolbag?', zh: '你的书包里有什么？', keys: ['book', 'notebook', 'candy', 'toy', 'key', 'pen', 'storybook'], hint: 'I have a Chinese book.' },
    { ask: 'How many rooms are in your home?', zh: '你家有几个房间？', keys: ['one', 'two', 'three', 'four', 'five', 'six'], hint: 'Four.' },
    { ask: 'What does your father do?', zh: '你爸爸做什么工作？', keys: ['doctor', 'cook', 'driver', 'farmer', 'nurse', 'teacher', 'worker'], hint: "He's a doctor." },
  ],
  g5: [
    { ask: "What's your English teacher like?", zh: '你的英语老师是什么样的人？', keys: ['kind', 'strict', 'funny', 'young', 'old', 'clever', 'tall', 'short'], hint: "She's kind." },
    { ask: 'What do you have on Monday?', zh: '你星期一有什么课？', keys: ['english', 'maths', 'chinese', 'music', 'art', 'pe', 'science'], hint: 'I have English and maths.' },
    { ask: 'What can you do for the party?', zh: '你能为派对做什么？', keys: ['sing', 'dance', 'draw', 'kung fu', 'pipa', 'piano', 'cook'], hint: 'I can sing English songs.' },
    { ask: "What's in the nature park?", zh: '自然公园里有什么？', keys: ['forest', 'river', 'lake', 'mountain', 'hill', 'tree', 'bridge', 'village'], hint: 'There is a river.' },
  ],
  g6: [
    { ask: 'How do you go to school?', zh: '你怎么去学校？', keys: ['on foot', 'by bus', 'by bike', 'by car', 'by subway', 'walk'], hint: 'I go to school on foot.' },
    { ask: "What are you going to do this weekend?", zh: '这个周末你打算做什么？', keys: ['visit', 'film', 'trip', 'supermarket', 'read', 'play', 'homework'], hint: "I'm going to see a film." },
    { ask: "What's your hobby?", zh: '你的爱好是什么？', keys: ['dancing', 'singing', 'reading', 'football', 'kung fu', 'bike', 'drawing'], hint: 'I like reading stories.' },
    { ask: 'How do you feel today?', zh: '你今天感觉怎么样？', keys: ['happy', 'sad', 'angry', 'worried', 'afraid', 'fine', 'good'], hint: "I'm happy." },
  ],
};

// ============================================================
//  鼓励语（中文） / 答错时的安慰语
// ============================================================
export const PRAISE = ['Great job!', 'Well done!', 'Perfect!', 'Awesome!', 'You are amazing!', 'Nice work!'];
export const PRAISE_ZH = ['太棒了！', '真厉害！', '好聪明！', '答对啦！', '你真行！', '这个也会！', '越来越棒！'];
export const WRONG_ZH = ['别急，再想一想～', '差一点点，加油！', '没关系，再听一次', '再试一次，你可以的！', '慢慢来，不着急'];

// ============================================================
//  工具
// ============================================================
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickN(arr, n) {
  return shuffle(arr).slice(0, n);
}
