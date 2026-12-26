# Mission to learn Chinese

A dating game that teaches Mandarin tones. Say a line with the wrong tone and it's a different word, and that's what she hears: ask for sugar (*táng*) and get soup (*tāng*). Kevin, 6'3", gets one step closer every time.

- **Texts.** Three-minute dates, spoken out loud. Bold lines are worth more and hide a tone trap. Say the wrong word too often and Kevin takes her, off to the Cluely table. You get one shot to crash it before the Grey Goose runs out. Blow that and you end up at soondubu with the boys, who roast you and make you say it right. Lines you miss come back 1, 3 and 7 days later. Vivian is playable; the rest of the cast is coming.
- **Prep.** Flashcards (FSRS spaced repetition, from 150 HSK 1 words plus family terms), tone drills, and spoken conversation with Lǎoshī, a tutor powered by Gemini.
- **Stats.** Daily goal, streak, levels and badges.

Design: `docs/superpowers/specs/2026-12-26-dating-game-design.md`. Rules in `lib/dating/engine.js`, lines in `lib/dating/vivian.js`, screens in `components/dating/`.

Live at **https://mandarin-coach-ebon.vercel.app**. Enter the tutor passcode once in **Settings**.

## Game layer

These run across dates and prep, and point at the real goal (talking with family in China):

- **XP and levels.** XP pays most for right tones and sentences Lǎoshī had nothing to improve. New level bands offer (never force) a harder tutor level.
- **Daily goal ring** for flashcards, tones and conversation, with an optional bonus round.
- **Streak with freezes.** Every 7 practice days earns a freeze (max 2) that covers a missed day. Total days practiced is always shown.
- **Road to China scenes.** Each tutor topic is mastered with 10 replies that needed at most one correction.
- **Seals.** 11 milestone badges plus 3 hidden ones. The Stats page always shows the next milestone.
- **Tone combo** for perfect drills in a row.

Logic lives in `lib/game.js` (unit tested); UI in `components/game/`.

## Setup (about 5 minutes)

You need [Node.js 22+](https://nodejs.org) and a Gemini API key from https://aistudio.google.com/apikey.

```bash
cd mandarin-coach
npm install
cp .env.local.example .env.local   # then paste your key into .env.local
npm run dev
```

Open http://localhost:3000 in **Google Chrome**. Chrome is needed for Chinese speech recognition. Allow microphone access when asked.

`GEMINI_MODELS` is a comma-separated list tried in order: a model that is busy, errors or takes over 15 seconds is skipped. `TUTOR_PASSCODE`, if set, must be typed in Settings before the tutor answers.

## Sync across devices

Enter the passcode in **Settings** on each device. Progress is stored as one private file in Vercel Blob (`progress/main.json`; local dev uses `progress/dev.json`). Each device syncs on open, when you switch back to the tab, and a few seconds after practice. Progress made on two devices before they sync is combined: XP and daily counts add up, each card keeps its latest review, and badges keep the earliest unlock. The passcode itself is never uploaded. Merge logic: `lib/merge.js` (tested).

## Deploy

The project is linked to Vercel (`henrypanqbs-projects/mandarin-coach`). Environment variables live in the Vercel project. To ship changes:

```bash
npx vercel deploy --prod
```

## How tone checking works

Your recording is analyzed in the browser: it tracks your pitch, splits it into syllables and compares each one with the tone it should have, including tone changes (你好 → ní hǎo, 不对 → bú duì, 一个 → yí gè). When it isn't sure it says so, and that never counts against you.

In the tutor, Chrome's speech recognition finds out which words you said and the tone checker then checks how you said them. Speech recognition alone can't do this, because it auto-corrects wrong tones into the word you meant.

Accuracy, limits and retraining: `docs/tone-checker.md`.

## Your data

Progress is saved in your browser's local storage. Use **Settings → Copy backup** now and then.

## Run tests

```bash
npm test
```

## Next steps (v3)

- Azure Speech pronunciation scoring for vowels and consonants, not just tones

- A native-speaker reference recording for each drill
