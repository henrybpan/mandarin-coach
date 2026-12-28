# How the tone checker works

The tone check runs in the browser and sends no audio anywhere. (The tutor also uses Chrome's speech recognition to get the words, and Chrome does send that audio to Google. Dates with Vivian send the recording to Gemini, but not for tones.)

1. **Pitch** (`lib/tone/track.js`): several pitch candidates per frame (YIN), then the smoothest path through them.
2. **Syllables** (`lib/tone/align.js`): splits the recording using the sounds the line should contain. *ch*, *sh*, *t* and so on leave a gap in the voice; *m*, *n*, *w* only leave a dip in loudness.
3. **Tone** (`lib/tone/classify.js`): 21 numbers per syllable (shape, height, length, jump from its neighbors) go through three small neural nets, which vote on tones 1 to 4.
4. **Verdict** (`lib/pitch.js`): "wrong" needs strong evidence, under 5% for the right tone and over 60% for another one. In between it says "couldn't tell", which never costs the player anything. On a date, if she isn't sure about the trap word she asks which one you meant, once per line, and the retry is free.

## How good it is

Share of syllables where the top guess was the right tone. Each voice was left out of training when it was tested, except Yue Tan's words, where the word was left out instead.

| Tested on | Right |
|---|---|
| Chen Wang, single syllables | 92% |
| Yue Tan, words of 1 to 4 syllables | 83 to 93% |
| Mac voices, full sentences | 71% |

With the verdict rule above, 1 to 4% of correct native syllables are wrongly marked "wrong" (4.5% on the Mac sentences). It catches about 70 to 82% of wrong tones in words, but only 46% in the Mac sentences.

The checker it replaced got about 63% of Yue Tan's syllables right and marked 19% of them wrong.

Known limits:

- **Natural speech gets blamed too often.** On sentences from two natural-sounding Google voices, it marked 5 to 10 of about 27 correct tones "wrong". That is why Vivian's nights only check tones on single new words, never in conversation.
- Connected speech has only been measured on Mac voices, and low male ones scored worst (47 to 63%). There is no learner speech in the training data.
- In Vivian's date, ten Mac voices said each trap word on purpose. She reacted, or asked which word it was, this many times out of 10: cut 10, pan-fry 9, soup 8, sleep 8, kiss 6, call 5, sell 4. When they said the bold lines correctly, she blamed them 2 times in 60 and asked once.
- At the Cluely table, same test: punch 6, uncle 6, goose 5. The correct lines were never blamed (0 in 30), and 3 in 30 weren't heard, which is free.

## Retraining

    node tools/tone-model/dump-features.mjs manifest.json features.json
    python3 tools/tone-model/train.py features.json lib/tone/weights.js
    npm test

The current weights were trained on [audio-cmn](https://github.com/hugolpz/audio-cmn) (CC BY-SA 4.0; syllables by Chen Wang, words by Yue Tan) and on sentences spoken by the Chinese voices built into macOS. The recordings themselves are not in this repo, apart from the few in `tests/fixtures`. The most useful thing to add next is real learner recordings, yours first.
