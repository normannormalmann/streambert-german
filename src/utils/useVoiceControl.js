import { useState, useRef, useCallback, useEffect } from "react";

// Recognised phrases mapped to internal command names.
// Both German and English entries are included.
const COMMANDS = [
  { cmd: "play",      phrases: ["play", "abspielen", "wiedergabe", "starten", "start"] },
  { cmd: "pause",     phrases: ["pause", "anhalten", "stopp", "stop"] },
  { cmd: "forward",   phrases: ["vor", "vorwärts", "forward", "skip", "weiter"] },
  { cmd: "rewind",    phrases: ["rewind", "zurückspulen"] },
  { cmd: "home",      phrases: ["home", "startseite", "anfang"] },
  { cmd: "library",   phrases: ["bibliothek", "verlauf", "library", "history"] },
  { cmd: "settings",  phrases: ["einstellungen", "settings"] },
  { cmd: "downloads", phrases: ["downloads"] },
  { cmd: "back",      phrases: ["rückgängig", "zurückgehen", "go back"] },
  { cmd: "random",    phrases: ["zufällig", "random", "zufälliger film", "überraschung", "surprise"] },
  { cmd: "search",    phrases: ["suche", "search", "suchen", "finde", "find"] },
];

function matchCommand(transcript) {
  const text = transcript.toLowerCase().trim();
  for (const { cmd, phrases } of COMMANDS) {
    for (const phrase of phrases) {
      if (text === phrase || text.startsWith(phrase + " ")) {
        const query = text.slice(phrase.length).trim() || undefined;
        return { cmd, query };
      }
    }
  }
  return null;
}

export function useVoiceControl({ enabled }) {
  const [listening, setListening] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const recRef = useRef(null);
  const activeRef = useRef(false);

  const supported =
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const dispatch = useCallback((match) => {
    if (!match) return;
    setLastResult(match.cmd);
    window.dispatchEvent(
      new CustomEvent("streambert:voice-command", { detail: match }),
    );
  }, []);

  const stop = useCallback(() => {
    activeRef.current = false;
    setListening(false);
    try {
      recRef.current?.stop();
    } catch {}
  }, []);

  const start = useCallback(() => {
    if (!enabled || !supported || activeRef.current) return;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = "de-DE";
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 5;

    rec.onresult = (e) => {
      for (let i = 0; i < e.results.length; i++) {
        for (let j = 0; j < e.results[i].length; j++) {
          const match = matchCommand(e.results[i][j].transcript);
          if (match) { dispatch(match); return; }
        }
      }
    };

    rec.onerror = () => { activeRef.current = false; setListening(false); };
    rec.onend   = () => { activeRef.current = false; setListening(false); };

    recRef.current = rec;
    activeRef.current = true;
    setListening(true);

    try {
      rec.start();
    } catch {
      activeRef.current = false;
      setListening(false);
    }
  }, [enabled, supported, dispatch]);

  // Cleanup on unmount
  useEffect(() => () => { try { recRef.current?.abort(); } catch {} }, []);

  return { listening, lastResult, supported, start, stop };
}
