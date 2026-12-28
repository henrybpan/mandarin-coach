// The story, one night at a time. Nothing here is a line she reads out: each night says what she knows,
// what she wants and what you need to find out. She improvises the rest (see prompt.js).
//
// words: chunks you learn that night, by ear first (said: what counts as using it, when that isn't just the chunk). parts: the pieces she may use in new sentences.
// goals: said is what has to come out of your mouth, hers what she has to have told you.
// The AI decides whether it happened, except when you said something that fits sure: that always counts.
// lines: sentences you should understand before the date. builds: things you say from memory.
export const NIGHTS = [
  {
    id: "boba", title: "The boba line", blurb: "She's ahead of you in line. You know zero Chinese. Say something.",
    can: "Say your name, ask hers, and talk about what you want to drink",
    words: [
      { zh: "你好", en: "hi", pic: "👋" },
      { zh: "我叫", en: "my name is…", pic: "📛" },
      { zh: "什么", en: "what", pic: "❓" },
      { zh: "我想喝", said: /想喝/, en: "I want to drink…", pic: "🥤" },
      { zh: "奶茶", en: "boba, milk tea", pic: "🧋" },
      { zh: "茶", said: /(^|[^奶])茶/, en: "tea", pic: "🍵" },
      { zh: "你呢", en: "and you?", pic: "👉" },
    ],
    parts: ["你", "我", "好", "叫", "想", "喝", "呢", "什么", "奶茶", "茶"],
    lines: [
      { zh: "你叫什么？", en: "What's your name?" },
      { zh: "你想喝什么？", en: "What do you want to drink?" },
      { zh: "我想喝茶。你呢？", en: "I want tea. And you?" },
    ],
    builds: [
      { ask: "Say hi and tell her your name.", say: "你好，我叫…", frame: "nǐ hǎo, wǒ jiào + your name" },
      { ask: "Ask what her name is.", say: "你叫什么？", frame: "nǐ jiào …?" },
      { ask: "Tell her you want boba.", say: "我想喝奶茶。", frame: "wǒ xiǎng hē …" },
      { ask: "Say you want tea, then throw it back to her.", say: "我想喝茶。你呢？", frame: "wǒ xiǎng hē … nǐ ne?" },
    ],
    goals: [
      { id: "you", text: "Tell her your name", said: /我(叫|是|的名字)/, sure: /我叫(?!什么|谁)./ },
      { id: "her", text: "Find out hers", said: /[你您][^我]*(叫|名字|是谁)|[你您]呢/, sure: /[你您]叫什么/, hers: /薇薇|Vivian/i },
      { id: "drink", text: "Find out what she wants to drink", said: /[你您].*喝|[你您]呢/, hers: /喝|茶/ },
    ],
    premise: "You are in line at a boba shop on St. Marks. The guy behind you, whom you have never met, is about to talk to you. You're a little bored and curious if he actually speaks Chinese.",
    facts: "Your Chinese name is 薇薇. You are at a boba shop but you want 茶, not 奶茶, and you'll defend that.",
    english: "Mostly English with Chinese mixed in, the way an ABG at NYU really talks. Every question you ask him is in Chinese.",
    sample: "“Okay Henry, bold. I'm 薇薇. 你想喝什么?”  “Wait, at a boba shop? 我想喝茶, don't judge me. 你呢?”",
    twists: ["You think he's faking and only knows one sentence.", "You mishear his name at first and tease him about it.", "You can't decide between two drinks and make it his problem.", "You've had a long day and he's the first funny thing in it."],
  },
  {
    id: "dumplings", title: "She's hungry", blurb: "The drinks are gone and she hasn't left. That's a good sign.",
    can: "Talk about food, say no, and agree with someone",
    words: [
      { zh: "饿", en: "hungry", pic: "😩" },
      { zh: "吗", en: "makes it a yes or no question", pic: "🙋" },
      { zh: "不", en: "not", pic: "🙅" },
      { zh: "我想吃", said: /想吃/, en: "I want to eat…", pic: "🥢" },
      { zh: "饺子", en: "dumplings", pic: "🥟" },
      { zh: "也", en: "too, also", pic: "➕" },
      { zh: "好吃", en: "tasty", pic: "😋" },
    ],
    parts: ["饿", "吗", "不", "吃", "饺子", "也", "好吃", "很"],
    lines: [
      { zh: "你饿吗？", en: "Are you hungry?" },
      { zh: "我不饿。", en: "I'm not hungry." },
      { zh: "我也想吃饺子。", en: "I want dumplings too." },
    ],
    builds: [
      { ask: "Ask if she's hungry.", say: "你饿吗？", frame: "nǐ … ma?" },
      { ask: "Say you want to eat dumplings.", say: "我想吃饺子。", frame: "wǒ xiǎng chī …" },
      { ask: "She wants dumplings. You do too.", say: "我也想吃饺子。", frame: "wǒ yě …" },
      { ask: "Tell her you don't want boba.", say: "我不想喝奶茶。", frame: "wǒ bù xiǎng …" },
    ],
    goals: [
      { id: "hungry", text: "Find out if she's hungry", said: /饿|[你您]呢/, hers: /饿/ },
      { id: "food", text: "Tell her what you want to eat", said: /吃|饺子/, sure: /我(也|很)*想吃(?!什么)./ },
      { id: "wont", text: "Find out something she won't eat or drink", said: /[你您].*(吃|喝)|吗|[你您]呢/, hers: /不/ },
    ],
    premise: "You finished your drinks and you're both still standing outside the shop. You like him a bit more than you let on.",
    facts: "You are starving but won't admit it until he asks. You want 饺子. You don't drink 奶茶.",
    english: "Half English, half Chinese. Every question and every answer to his questions is in Chinese.",
    sample: "“我不饿. Okay that's a lie. 你想吃什么?”  “饺子? 我也想吃, but not from that place.”",
    twists: ["You claim his dumpling place is bad without having tried it.", "You say you're not hungry, then look at his food.", "You want to know if he can cook.", "Your friend keeps texting you to leave."],
  },
  {
    id: "kevin", title: "Who's Kevin?", blurb: "A tall guy just waved at her. He has a watch.",
    can: "Ask who someone is, talk about what people have, and say what you like",
    words: [
      { zh: "他是", en: "he is…", pic: "👤" },
      { zh: "谁", en: "who", pic: "🕵️" },
      { zh: "朋友", en: "friend", pic: "🧑‍🤝‍🧑" },
      { zh: "有", said: /(^|[^没])有/, en: "have", pic: "✅" },
      { zh: "没有", en: "don't have", pic: "🚫" },
      { zh: "钱", en: "money", pic: "💵" },
      { zh: "喜欢", en: "like", pic: "❤️" },
    ],
    parts: ["他", "是", "谁", "朋友", "有", "没有", "没", "钱", "喜欢", "的"],
    lines: [
      { zh: "他是谁？", en: "Who is he?" },
      { zh: "他有钱，我没有钱。", en: "He has money. I don't." },
      { zh: "你喜欢他吗？", en: "Do you like him?" },
    ],
    builds: [
      { ask: "Ask who he is.", say: "他是谁？", frame: "tā shì …?" },
      { ask: "Ask if he's her friend.", say: "他是你朋友吗？", frame: "tā shì nǐ … ma?" },
      { ask: "Admit you have no money.", say: "我没有钱。", frame: "wǒ méi yǒu …" },
      { ask: "Ask if she likes him.", say: "你喜欢他吗？", frame: "nǐ xǐ huan … ma?" },
    ],
    goals: [
      { id: "who", text: "Find out who Kevin is", said: /谁|他.*(是|朋友)/, hers: /朋友|是/ },
      { id: "broke", text: "Tell her the truth about your money", said: /钱/, sure: /我(没有|没|不是很有|也没有)钱/ },
      { id: "like", text: "Find out if she likes him", said: /喜欢/, hers: /喜欢/ },
    ],
    premise: "You're eating dumplings together. Kevin, 6'3\", works in finance, just waved at you from across the street.",
    facts: "Kevin is a friend. He has money. You don't like him, but you'll only say so if he asks. You like 饺子 and people who make you laugh.",
    english: "Almost all Chinese. English only for a quick aside.",
    sample: "“他是我朋友. Relax. 你有朋友吗?”  “他有钱, 我不喜欢他.”",
    twists: ["You exaggerate how rich Kevin is to see how he takes it.", "Kevin waves again in the middle of your sentence.", "You ask him who his friends are.", "You steal his last dumpling."],
  },
];

/** She's been taken to the Cluely table. Same words as that night, one goal, three pours. */
export const TABLE = {
  title: "The Cluely table. One shot.",
  goals: [{ id: "leave", text: "Give her a reason to leave with you", said: /\p{Script=Han}/u }],
  premise: "Kevin brought you to the Cluely table at a club. They pour Grey Goose and talk about fundraising. You're bored. He just walked up to the table.",
  facts: "You will leave with him if he offers you something you'd rather have, such as tea or food, or says something that makes you laugh. Don't make it easy on the first try.",
  twists: ["Someone at the table is pitching you his startup.", "It's too loud, so you ask him to repeat himself once."],
};

export const nightById = (id) => NIGHTS.find((n) => n.id === id) || null;

/** Every night up to and including this one. */
const upTo = (id) => NIGHTS.slice(0, NIGHTS.findIndex((n) => n.id === id) + 1);
export const partsFor = (id) => upTo(id).flatMap((n) => n.parts);
export const wordsFor = (id) => upTo(id).flatMap((n) => n.words);
export const wordByZh = (zh) => NIGHTS.flatMap((n) => n.words).find((w) => w.zh === zh) || null;
