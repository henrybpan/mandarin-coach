// Picks a Mandarin (mainland) voice. Voices installed on the device (a Mac's Premium or
// Enhanced downloads) beat Chrome's built-in "Google 普通话", which is a network voice.

export const VOICE_KEY = "mandarin-coach-voice"; // per device, never synced

/** @param {{lang: string}} v */
export const isMainlandChinese = (v) => /^zh([-_](CN|Hans))?/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang);

/** @param {{name: string, localService?: boolean}} v @returns {number} higher is better */
export function voiceScore(v) {
  let score = 0;
  if (v.localService) score += 10;
  if (/Premium/i.test(v.name)) score += 30;
  else if (/Enhanced/i.test(v.name)) score += 20;
  if (/Natural|Neural|Xiaoxiao/i.test(v.name)) score += 25; // Edge's natural voices
  if (/Google/i.test(v.name)) score -= 5;
  if (/Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley/i.test(v.name)) score -= 40; // novelty voices
  return score;
}

/** Mandarin voices, best first. */
export function rankVoices(voices) {
  return voices.filter(isMainlandChinese).sort((a, b) => voiceScore(b) - voiceScore(a));
}

/** The saved choice if this device still has it, else the best ranked voice. */
export function chooseVoice(voices, savedName) {
  const ranked = rankVoices(voices);
  return ranked.find((v) => v.name === savedName) || ranked[0] || null;
}
