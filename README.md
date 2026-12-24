# Lǎoshī: personal Mandarin coach

A web app for a daily 30-minute routine:

1. **Flashcards (10 min).** FSRS spaced repetition (the same algorithm as modern Anki), starting from 150 HSK 1 words plus family terms. Each word has a reading card and a listening card. Tap "Say it" on any card to get a tone check.
2. **Tone drills (5 min).** Record yourself. Your pitch curve is drawn over the ideal tone shape for each syllable, and wrong tones are flagged.
3. **Tutor conversation (15 min).** Talk out loud with Lǎoshī (powered by Gemini). Each reply comes with feedback on your tones, grammar and word choice. Words you miss are added to your flashcards automatically.

Live at **https://mandarin-coach-ebon.vercel.app**. Enter the tutor passcode once in **Settings**.

## Game layer

Feedback-style mechanics that point at the real goal (talking with family in China), not prizes:

- **XP and levels.** XP pays most for right tones and sentences Lǎoshī had nothing to improve. New level bands offer (never force) a harder tutor level.
- **Daily goal ring** for flashcards, tones and conversation, with an optional bonus round.
- **Streak with freezes.** Every 7 practice days earns a freeze (max 2) that covers a missed day. Total days practiced is always shown.
- **Road to China scenes.** Each tutor topic is mastered with 10 replies that needed at most one correction.
- **Seals.** 11 milestone badges plus 3 hidden ones. The Today page always shows the next milestone.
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

- Your recording is pitch-tracked in the browser with the YIN algorithm, split into syllables and compared with the expected tone of each character. Expected tones include tone changes (你好 → ní hǎo, 不对 → bú duì, 一个 → yí gè).
- In the tutor, Chrome's speech recognition finds out which words you said. The pitch tracker then checks whether your tones matched those words. Speech recognition alone can't do this, because it auto-corrects wrong tones into the word you meant.
- It's about 93% accurate on clean test audio. Expect less on real voices, especially in fast connected speech. Pausing briefly between syllables helps. "?" marks mean it isn't sure.
- After a few drills it learns your normal speaking pitch, so it can judge high versus low on single words.

## Your data

Progress is saved in your browser's local storage. Use **Settings → Copy backup** now and then.

## Run tests

```bash
npm test
```

## Next steps (v3)

- Azure Speech pronunciation scoring for vowels and consonants, not just tones

- A native-speaker reference recording for each drill
