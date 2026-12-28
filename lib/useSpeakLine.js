"use client";
// Say one known line and get its tones checked.
import { useCallback } from "react";
import { analyzeTones } from "./pitch";
import { syllables } from "./pinyin";
import { useMic } from "./useMic";

const maxSpeechMs = (count) => 2500 + count * 700;

export function useSpeakLine({ text, onResult }) {
  const onAudio = useCallback(({ samples, sampleRate, url }) => {
    onResult({ analysis: analyzeTones(samples, sampleRate, syllables(text)), url });
  }, [text, onResult]);
  return useMic({ maxMs: maxSpeechMs(syllables(text).length), onAudio });
}
