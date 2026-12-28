# Dating game design

Status: the main game is now real conversation, starting from zero (see "Nights"). The scripted dates below came first and live on as **Tone traps**. Vivian's first three nights are built. Everyone else waits until they have been played.

## Nights: talking to her for real

The scripted dates taught a few tones but not how to talk. The ask was: start from zero, less scripted, real conversation, a storyline.

### One night, about ten minutes

1. **Listen.** Seven words or chunks, by ear and picture first, then "what did she say?" You can copy each one and see your tones.
2. **From memory.** "Ask what her name is." You make the sentence yourself. First miss: what went wrong and half the sentence. Second miss: the answer, and you say it.
3. **The date.** She improvises. You talk hands-free and have three things to find out. Nobody has lines.
4. **Again, faster.** Same goals, no text on screen, 90 seconds.

The story decides what she knows, wants and hides that night (`lib/nights/story.js`). The AI decides what she says.

| Night | You learn to |
|---|---|
| The boba line | say your name, ask hers, say what you want to drink |
| She's hungry | talk about food, say no, agree |
| Who's Kevin? | ask who someone is, say what you have and like. Win this one and you've pulled her |

### Where the method comes from

- **Four equal parts** (Paul Nation's four strands): understanding, speaking, studying the language, and getting faster at what you already know. Most apps only do the third. The four steps above are those four parts.
- **You fix it yourself first.** Being pushed to correct yourself helps more than being handed the right version (Lyster and Saito, 2010). So the first time she doesn't get you, she only says so.
- **Almost every word is one you know.** She may use tonight's words, earlier ones, and one new one per reply. The rest is English, and there is less English each night.
- **Words come back** after 1, 3, 7, 16 and 35 days. A word counts only if you said it without help, and only once a day.
- **Speed is the score.** The game shows how many seconds you take to start answering.

### Rules that keep it honest

- A goal needs you to have said the Chinese for it in a line she understood, and her to have answered. The AI's opinion alone isn't enough.
- She never hears tones on a date. She understands beginners even with wrong tones, so tones are checked on single words in step 1 only.
- Kevin moves when she can't follow you twice in a row. Asking in English is free, and she teaches you the words.
- Lose her and it's the Cluely table (one shot), then soondubu, where you fix the lines that went wrong.

### Her voice

`gemini-3.8-flash-tts` with a native Mandarin voice, 23, from Shanghai. The server tries Vercel AI Gateway, then the Gemini key (10 lines a day on the free tier), and otherwise the browser's voice takes over. Lines are saved on the device, so a repeat costs nothing.

### Costs and limits

- Needs the passcode and a connection. Recordings go to Google. On Gemini's free tier Google may use them to improve its products.
- The free tier allows about 15 replies a minute.

---

The rest of this page is the first design: the joke, the cast, and the scripted dates that are now **Tone traps**.

## Why

The old app graded tones: a colored curve and a score. Nothing happened when a tone was wrong, so nothing stuck. Here a wrong tone is a different real word, and she reacts to that word. You remember offering to *sell* someone their boba.

## The joke

In the videos the dumpling is the girl, and the joke is how you lose her. You're 5'9", it's going great, then a 6'3" guy with a trading offer turns up and she's gone without a bye. You go and get soondubu with your friends. So losing is the funny part, and the one edge you have over him is that you speak Chinese.

## Goals

- A wrong tone has a consequence you'd retell to a friend.
- After a miss you know the one thing to change, and you try again right away.
- What you miss comes back on later days until it's fixed.
- A session is about three minutes.

Not goals: a visual novel with branching plots, real money. (Chatting freely with the cast was on this list. Nights changed that.)

It has failed if: it blames you for a tone you got right, or you can win without speaking well.

## Approaches considered

| | Trade-off |
|---|---|
| **Scripted dates with tone traps (picked first, now Tone traps)** | Every trap is a real word pair, so reactions are exact and it works offline. Lines have to be written by hand. |
| AI-improvised dates (now the main game) | Endless variety and real conversation, but needs the passcode, and can't promise a real word for each wrong tone. Replies take one to two seconds, sometimes up to five. |
| Points and portraits on top of the old drills | Quickest. A wrong tone would still just be a red mark. |

## A tone-trap date

1. She texts something. You pick a **safe** or a **bold** line. Bold is worth about twice as much and always hides a trap.
2. You say it. One tap to start, it stops when you do. Your pitch is drawn over the target while you talk.
3. She answers what you actually said. Wrong tone: her reaction, the word she heard, one physical cue, and your recording played next to the right version. Three tries, each worth less. **Every wrong word brings Kevin a step closer**; a clean bold line backs him off one. At four steps she says 等一下，我朋友叫我 and leaves mid-date.
4. After six lines, 60 interest pulls her (他不会说中文。加我微信吧). Less, and she goes to his table. Playing only safe lines tops out at 54.
5. Lose her and she's at the Cluely table. You get **one shot to crash it**: three lines, all traps, and every wrong word is another pour of Grey Goose. Three pours and she stays. Nothing refills the bottle.
6. Then it's soondubu with the boys. They roast exactly what you said, then you practice those lines with no rival and no score.
7. Missed lines come back after 1, 3 and 7 days. Miss one again and it starts over.

If the trap word was too close to call, she asks which one you meant ("糖还是汤？") and the retry is free.

| Bold line | Wrong tone turns it into |
|---|---|
| 我可以**问**你吗, can I ask you | 吻, kiss |
| 我要多一点**糖**, more sugar | 汤, soup |
| 我给你**买**, I'll buy it for you | 卖, sell |
| 我想吃**水饺**, I want dumplings | 睡觉, sleep |
| 你**教**我吧, teach me | 叫, call |
| 我还想**见**你, I want to see you again | 剪, cut, or 煎, pan-fry |
| At the table: 你**饿**了吗, are you hungry | 鹅, goose |
| At the table: 我不喝**酒**, I don't drink | 舅, uncle |
| At the table: 跟我**走**吧, leave with me | 揍, punch |

## Score

Dumplings pulled, out of 6. Nothing to buy. XP and streaks run underneath as before.

## Cast

Fictional adults, 23 to 52, drawn as anime and not based on real people. Flirty but PG.

Each date follows one of the jokes:

- **Vivian:** boba (built)
- **Mei:** hot pot, she orders the whole menu
- **Jiahui**, alpha Kappa Dumpling (a made-up sorority): the club, eye tag, his table
- **Xinyi**, chapter president: moving to SF, one last milk tea
- **Ms. Zhao, Chairwoman Lin:** the sugar mommies, the bosses
- **Finale:** dinner with the family, all in Chinese. Kevin can't follow a word.

Kevin and the boys (Danny, Wes, Eric, Jason) are in every date. Clubs, sororities and Kevin's employer are parodies. The Cluely table and Grey Goose keep their real names because they are the joke; no logos.

## The rest of the app

Home is your texts. Flashcards, tone drills and the tutor moved under **Prep**, and the old dashboard under **Stats**. Cards, XP and streaks carry over, and dates count toward XP, streaks and the daily tone goal.

## Next, after you've played Vivian

1. Tune the difficulty on your voice: how fast she speaks, how much English, how patient Kevin is.
2. More nights with Vivian, then Mei and the rest, each opening a new part of everyday talk.
