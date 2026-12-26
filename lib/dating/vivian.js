// Vivian's first date. Every bold line hides a tone trap: get that tone wrong and it is a
// different real word, which is what she reacts to.
// slip.roast is what the boys say about it afterwards.
// slip.at = syllable positions, slip.heard = tones that turn it into the other word.
// (吻你 and 剪你 are two 3rd tones in a row, so speakers say them with a 2nd tone: both count.)
export const VIVIAN_DATE = {
  person: "vivian",
  place: "Boba shop, 9pm",
  beats: [
    {
      she: { zh: "嗨。你是谁？", en: "Hey. Who are you?" },
      safe: { id: "v1s", zh: "你好", en: "Hi.", yes: { zh: "你好。然后呢？", en: "Hi. And?" } },
      bold: {
        id: "v1b", zh: "我可以问你吗", en: "Can I ask you something?", yes: { zh: "问吧。", en: "Go ahead." },
        slips: [{ at: [3], heard: [2, 3], want: "问", zh: "吻", pinyin: "wěn", en: "kiss", line: "Can I kiss you?", roast: "thirty seconds in and bro asked to KISS her", react: { zh: "吻我？我们才认识三十秒！", en: "Kiss me? We met thirty seconds ago!" } }],
      },
    },
    {
      she: { zh: "你的奶茶要糖吗？", en: "Want sugar in your milk tea?" },
      safe: { id: "v2s", zh: "不要", en: "No.", yes: { zh: "哦，很健康。", en: "Oh. Healthy." } },
      bold: {
        id: "v2b", zh: "我要多一点糖", en: "A little more sugar for me.", yes: { zh: "跟我一样。", en: "Same as me." },
        slips: [{ at: [5], heard: [1], want: "糖", zh: "汤", pinyin: "tāng", en: "soup", line: "A little more soup for me.", roast: "bro ordered SOUP at a boba shop", react: { zh: "汤？这里是奶茶店。", en: "Soup? This is a boba shop." } }],
      },
    },
    {
      she: { zh: "好。谁买？", en: "Okay. Who's buying?" },
      safe: { id: "v3s", zh: "我买", en: "I am.", yes: { zh: "行。", en: "Fine." } },
      bold: {
        id: "v3b", zh: "我给你买", en: "I'll buy it for you.", yes: { zh: "行吧。", en: "Fine, I guess." },
        slips: [{ at: [3], heard: [4], want: "买", zh: "卖", pinyin: "mài", en: "sell", line: "I'll sell it to you.", roast: "she asked who's buying and bro tried to SELL it to her", react: { zh: "卖给我？你是老板吗？", en: "Sell it to me? Do you own this place?" } }],
      },
    },
    {
      she: { zh: "我有点饿了。", en: "I'm kind of hungry." },
      safe: { id: "v4s", zh: "我也很饿", en: "I'm hungry too.", yes: { zh: "那怎么办？", en: "So what do we do?" } },
      bold: {
        id: "v4b", zh: "我想吃水饺", en: "I want dumplings.", yes: { zh: "我知道一个好地方。", en: "I know a good place." },
        slips: [{ at: [3, 4], heard: [4], want: "水饺", zh: "睡觉", pinyin: "shuìjiào", en: "sleep", line: "I want to sleep.", roast: "it's 9pm and bro told her he wants to go to sleep", react: { zh: "睡觉？才九点！你困了？", en: "Sleep? It's only nine! Are you tired?" } }],
      },
    },
    {
      she: { zh: "你的中文不错。谁教你的？", en: "Your Chinese isn't bad. Who teaches you?" },
      safe: { id: "v5s", zh: "我在学中文", en: "I'm still learning.", yes: { zh: "加油。", en: "Keep at it." } },
      bold: {
        id: "v5b", zh: "你教我吧", en: "You teach me.", yes: { zh: "我很贵哦。", en: "I'm expensive." },
        slips: [{ at: [1], heard: [4], want: "教", zh: "叫", pinyin: "jiào", en: "call", line: "Call me.", roast: "she asked who teaches you and bro said “call me”", react: { zh: "叫你？叫你什么？", en: "Call you? Call you what?" } }],
      },
    },
    {
      she: { zh: "很晚了，我要走了。", en: "It's late, I have to go." },
      safe: { id: "v6s", zh: "再见", en: "Bye.", yes: { zh: "再见。", en: "Bye." } },
      bold: {
        id: "v6b", zh: "我还想见你", en: "I want to see you again.", yes: { zh: "我周五有空。", en: "I'm free Friday." },
        slips: [
          { at: [3], heard: [2, 3], want: "见", zh: "剪", pinyin: "jiǎn", en: "cut", line: "I still want to cut you.", roast: "bro told her he still wants to CUT her", react: { zh: "剪我？我刚做的头发！", en: "Cut me? I just got my hair done!" } },
          { at: [3], heard: [1], want: "见", zh: "煎", pinyin: "jiān", en: "pan-fry", line: "I still want to pan-fry you.", roast: "bro said he wants to pan-fry her. like a potsticker", react: { zh: "煎我？我不是水饺！", en: "Pan-fry me? I'm not a dumpling!" } },
        ],
      },
    },
  ],
  // She's at the Cluely table. One shot: three traps, and every wrong word is another pour.
  table: {
    beats: [
      {
        she: { zh: "你怎么来了？", en: "What are you doing here?" },
        bold: {
          id: "t1b", zh: "你饿了吗", en: "Are you hungry?", yes: { zh: "饿死了。", en: "Starving." },
          slips: [{ at: [1], heard: [2], want: "饿", zh: "鹅", pinyin: "é", en: "goose", line: "Are you goosed?", roast: "she's surrounded by Grey Goose and bro called HER a goose", react: { zh: "鹅？对，桌上有灰鹅。", en: "Goose? Yeah, there's Grey Goose on the table." } }],
        },
      },
      {
        she: { zh: "他们给你倒了一杯酒。", en: "They poured you a drink." },
        bold: {
          id: "t2b", zh: "我不喝酒", en: "I don't drink.", yes: { zh: "我也不想喝了。", en: "I don't want any more either." },
          slips: [{ at: [3], heard: [4], want: "酒", zh: "舅", pinyin: "jiù", en: "uncle", line: "I don't drink uncles.", roast: "bro announced to the whole table that he doesn't drink his UNCLE", react: { zh: "喝舅舅？你舅舅还好吗？", en: "Drink your uncle? Is your uncle okay?" } }],
        },
      },
      {
        she: { zh: "这里好无聊。", en: "It's so boring here." },
        bold: {
          id: "t3b", zh: "跟我走吧", en: "Leave with me.", yes: { zh: "走。", en: "Let's go." },
          slips: [{ at: [2], heard: [4], want: "走", zh: "揍", pinyin: "zòu", en: "punch", line: "Throw punches with me.", roast: "bro asked her to leave with him and it came out as “let's go punch people”", react: { zh: "揍？你要揍谁？", en: "Punch? Who are you going to punch?" } }],
        },
      },
    ],
    win: { zh: "他一直在说融资。加我微信吧。", en: "All he talks about is fundraising. Add me on WeChat." },
  },
  win: { zh: "他不会说中文。加我微信吧。", en: "He can't speak Chinese. Add me on WeChat." },
};

export const DATES = { vivian: VIVIAN_DATE };

export function lineById(id) {
  for (const date of Object.values(DATES)) {
    for (const beat of [...date.beats, ...date.table.beats]) for (const k of ["safe", "bold"]) if (beat[k]?.id === id) return beat[k];
  }
  return null;
}
