/**
 * Device read-aloud for explicit Play actions only. Returns false when the
 * device cannot speak the requested language, so callers show a text fallback.
 */
export function canSpeak(lang: "ar" | "en") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const voices = window.speechSynthesis.getVoices();
  return voices.some((v) => v.lang.toLowerCase().startsWith(lang));
}

export function speak(text: string, lang: "ar" | "en", opts?: { onEnd?: () => void; rate?: number }) {
  if (!canSpeak(lang)) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "ar" ? "ar-SA" : "en-US";
  u.rate = opts?.rate ?? (lang === "ar" ? 0.8 : 0.95);
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
  if (voice) u.voice = voice;
  if (opts?.onEnd) u.onend = opts.onEnd;
  synth.speak(u);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
