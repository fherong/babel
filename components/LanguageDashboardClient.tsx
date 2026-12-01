"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, initAnalytics } from "@/lib/firebase";
import {
  loadOrInitProfile,
  loadOrInitLanguageStats,
  recordActivityXp,
  saveVocabWord,
  loadSavedVocab,
  updateProfileSettings,
  calcLevelFromXp,
  UserProfile,
  LanguageStats,
  SavedVocab,
} from "@/lib/stats";
import { useSpeechVoices } from "@/hooks/useSpeechVoices";
import Navbar from "@/components/Navbar";
import BabelGifLoader from "@/components/BabelGifLoader";
import {
  Mic,
  MicOff,
  X,
  SlidersHorizontal,
  Volume2,
  AlertCircle,
  Plus,
  Gamepad2,
  MessageCircle,
  ArrowLeft,
} from "lucide-react";

const LANG_META: Record<
  string,
  { name: string; code: string; flag: string; pill: string; sampleGreeting: string }
> = {
  spanish: {
    name: "Spanish",
    code: "es-ES",
    flag: "🇪🇸",
    pill: "bg-[#FBD5E5]",
    sampleGreeting: "¡Hola! ¿Listo para practicar español?",
  },
  japanese: {
    name: "Japanese",
    code: "ja-JP",
    flag: "🇯🇵",
    pill: "bg-[#E4F5A6]",
    sampleGreeting: "こんにちは！一緒に練習しましょう。",
  },
  korean: {
    name: "Korean",
    code: "ko-KR",
    flag: "🇰🇷",
    pill: "bg-[#D3F3EE]",
    sampleGreeting: "안녕하세요! 오늘 같이 연습할까요?",
  },
  french: {
    name: "French",
    code: "fr-FR",
    flag: "🇫🇷",
    pill: "bg-[#EAE4FF]",
    sampleGreeting: "Bonjour ! Prêt à pratiquer le français ?",
  },
  german: {
    name: "German",
    code: "de-DE",
    flag: "🇩🇪",
    pill: "bg-[#FFE5C4]",
    sampleGreeting: "Hallo! Bereit, Deutsch zu üben?",
  },
  italian: {
    name: "Italian",
    code: "it-IT",
    flag: "🇮🇹",
    pill: "bg-[#DCEBFF]",
    sampleGreeting: "Ciao! Pronto a praticare l'italiano?",
  },
};

const TOPICS = [
  { title: "Greet & Intro", pastel: "bg-[#FBD5E5]", emoji: "👋" },
  { title: "Food & Café", pastel: "bg-[#E4F5A6]", emoji: "🥐" },
  { title: "Travel & Streets", pastel: "bg-[#D3F3EE]", emoji: "✈️" },
  { title: "Daily Hangout", pastel: "bg-[#EAE4FF]", emoji: "🎮" },
];

const PERSONAS = [
  { id: "Friendly Partner", label: "Friend", emoji: "😄", prof: 25 },
  { id: "Supportive Coach", label: "Coach", emoji: "⚡", prof: 55 },
  { id: "Strict Professor", label: "Professor", emoji: "🎓", prof: 85 },
];

type VoicePhase = "idle" | "listening" | "thinking" | "speaking";

interface Message {
  role: "user" | "model";
  text: string;
  translation?: string;
  hasMistake?: boolean;
  correctedSentence?: string;
  explanation?: string;
  vocabulary?: { word: string; meaning: string }[];
}

interface QuizQuestion {
  prompt: string;
  contextSnippet: string;
  options: string[];
  correctIndex: number;
  tip: string;
}

const SILENCE_DELAY_MS = 1500;

export default function LanguageDashboardClient({
  lang,
  siriGifSrc = "/siri.gif",
}: {
  lang: string;
  siriGifSrc?: string;
}) {
  const meta = LANG_META[lang.toLowerCase()] || LANG_META.spanish;
  const availableVoices = useSpeechVoices(meta.code);
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "quiz" ? "quiz" : "speak";

  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [langStats, setLangStats] = useState<LanguageStats | null>(null);
  const [savedVocab, setSavedVocab] = useState<SavedVocab[]>([]);

  const [mode, setMode] = useState<"speak" | "quiz">(initialMode);
  const [topic, setTopic] = useState(TOPICS[0].title);
  const [showVoiceControls, setShowVoiceControls] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [liveTranscript, setLiveTranscript] = useState("");

  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const transcriptRef = useRef("");
  const hasSentCurrentTurnRef = useRef(false);
  const latestSendRef = useRef<(spokenText: string) => Promise<void>>(async () => {});

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);

  const voicePhase: VoicePhase = isAiSpeaking
    ? "speaking"
    : isLoading
    ? "thinking"
    : isListening
    ? "listening"
    : "idle";

  const clearSilenceTimer = () => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  useEffect(() => {
    const queryMode = searchParams.get("mode");
    if (queryMode === "quiz" || queryMode === "speak") {
      setMode(queryMode);
    }
  }, [searchParams]);

  useEffect(() => {
    initAnalytics();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.replace("/login");
        return;
      }
      setUser(currentUser);
      const [prof, lStats, vocab] = await Promise.all([
        loadOrInitProfile(
          currentUser.uid,
          currentUser.email || "",
          currentUser.displayName || "Learner"
        ),
        loadOrInitLanguageStats(currentUser.uid, meta.name),
        loadSavedVocab(currentUser.uid),
      ]);
      setProfile(prof);
      setLangStats(lStats);
      setSavedVocab(vocab);
    });
    return () => unsub();
  }, [router, meta.name]);

  const speakText = (text: string, overrideVoiceURI?: string) => {
    if (!text?.trim() || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();
    if (synth.paused) {
      synth.resume();
    }

    const voices = synth.getVoices();
    const targetURI =
      overrideVoiceURI !== undefined ? overrideVoiceURI : profile?.voiceURI;

    let chosenVoice: SpeechSynthesisVoice | undefined;
    if (targetURI) {
      chosenVoice = voices.find((v) => v.voiceURI === targetURI);
    }
    if (!chosenVoice && voices.length > 0) {
      const prefix = meta.code.slice(0, 2).toLowerCase();
      chosenVoice =
        voices.find((v) => v.lang.toLowerCase() === meta.code.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    }

    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.rate = profile?.voiceRate ?? 1.0;

    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    } else {
      utterance.lang = meta.code;
    }

    let started = false;
    const startFallback = window.setTimeout(() => {
      if (!started && synth.speaking) {
        setIsAiSpeaking(true);
      }
    }, 150);

    utterance.onstart = () => {
      started = true;
      window.clearTimeout(startFallback);
      setIsAiSpeaking(true);
    };

    utterance.onend = () => {
      window.clearTimeout(startFallback);
      setIsAiSpeaking(false);
    };

    utterance.onerror = (e) => {
      window.clearTimeout(startFallback);
      console.warn("Speech synthesis error:", e);
      setIsAiSpeaking(false);
    };

    synth.speak(utterance);
  };

  const handleSendMessage = async (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean || !profile || !langStats || hasSentCurrentTurnRef.current) return;

    hasSentCurrentTurnRef.current = true;
    clearSilenceTimer();
    transcriptRef.current = "";
    setLiveTranscript("");
    setIsListening(false);
    setMessages((prev) => [...prev, { role: "user", text: clean }]);
    setIsLoading(true);

    const apiHistory = messages.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat",
          message: clean,
          history: apiHistory,
          language: meta.name,
          topic,
          level: langStats.level,
          persona: profile.persona,
          professionalism: profile.professionalism,
        }),
      });
      const data = await res.json();

      if (data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            text: data.reply,
            translation: data.englishTranslation,
            hasMistake: data.hasMistake,
            correctedSentence: data.correctedSentence,
            explanation: data.explanation,
            vocabulary: data.vocabulary,
          },
        ]);

        setIsLoading(false);

        if (profile.autoSpeak !== false) {
          speakText(data.reply);
        }

        if (user) {
          const xpGain = data.hasMistake ? 15 : 25;
          const resStats = await recordActivityXp(
            user.uid,
            meta.name,
            xpGain,
            { turn: true, mistake: Boolean(data.hasMistake) },
            profile
          );
          setProfile(resStats.profile);
          setLangStats(resStats.langStats);
        }
      } else {
        setIsLoading(false);
      }
    } catch (err) {
      console.error(err);
      setIsLoading(false);
    }
  };

  latestSendRef.current = handleSendMessage;

  const flushAfterSilence = () => {
    clearSilenceTimer();
    const pending = transcriptRef.current.trim();
    if (pending && !hasSentCurrentTurnRef.current) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore if already stopped
      }
      latestSendRef.current(pending);
    }
  };

  const scheduleSilenceSend = () => {
    clearSilenceTimer();
    if (!transcriptRef.current.trim() || hasSentCurrentTurnRef.current) return;
    silenceTimerRef.current = window.setTimeout(() => {
      flushAfterSilence();
    }, SILENCE_DELAY_MS);
  };

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = meta.code;

    recognition.onstart = () => {
      hasSentCurrentTurnRef.current = false;
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript;
      }
      transcriptRef.current = combined;
      setLiveTranscript(combined);

      if (combined.trim()) {
        scheduleSilenceSend();
      }
    };

    recognition.onerror = () => {
      clearSilenceTimer();
      setIsListening(false);
    };

    recognition.onend = () => {
      clearSilenceTimer();
      setIsListening(false);
      const pending = transcriptRef.current.trim();
      if (pending && !hasSentCurrentTurnRef.current) {
        latestSendRef.current(pending);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      clearSilenceTimer();
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    };
  }, [meta.code]);

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsAiSpeaking(false);
    };
  }, []);

  const stopVoiceSession = () => {
    clearSilenceTimer();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    transcriptRef.current = "";
    setLiveTranscript("");
    setIsListening(false);
    setIsAiSpeaking(false);
  };

  const toggleMic = () => {
    if (!recognitionRef.current) {
      alert("Speech Recognition works best in Chrome, Edge, or Safari.");
      return;
    }

    if (isAiSpeaking && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsAiSpeaking(false);
    }

    if (isListening) {
      clearSilenceTimer();
      const pending = transcriptRef.current.trim();
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      if (pending && !hasSentCurrentTurnRef.current) {
        latestSendRef.current(pending);
      }
    } else {
      hasSentCurrentTurnRef.current = false;
      transcriptRef.current = "";
      setLiveTranscript("");
      recognitionRef.current.lang = meta.code;
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  };

  const loadQuizBatch = async () => {
    if (!langStats) return;
    setQuizLoading(true);
    setSelectedOption(null);
    setQIndex(0);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "quiz",
          language: meta.name,
          topic,
          level: langStats.level,
        }),
      });
      const data = await res.json();
      setQuestions(data.questions || []);
    } catch (err) {
      console.error(err);
    } finally {
      setQuizLoading(false);
    }
  };

  useEffect(() => {
    if (mode === "quiz" && questions.length === 0 && langStats) {
      loadQuizBatch();
    }
  }, [mode, topic, langStats]);

  const handleAnswerQuiz = async (idx: number) => {
    if (selectedOption !== null || !user || !profile || !langStats) return;
    setSelectedOption(idx);
    const q = questions[qIndex];
    const isCorrect = idx === q.correctIndex;

    if (isCorrect) {
      const resStats = await recordActivityXp(
        user.uid,
        meta.name,
        20,
        { quiz: true },
        profile
      );
      setProfile(resStats.profile);
      setLangStats(resStats.langStats);
    }
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    if (qIndex + 1 < questions.length) {
      setQIndex(qIndex + 1);
    } else {
      loadQuizBatch();
    }
  };

  const handlePersonaPick = async (personaId: string, prof: number) => {
    if (!user || !profile) return;
    const updated = await updateProfileSettings(user.uid, {
      persona: personaId,
      professionalism: prof,
    });
    setProfile(updated);
  };

  const handleProfSlider = async (val: number) => {
    if (!user || !profile) return;
    setProfile({ ...profile, professionalism: val });
    await updateProfileSettings(user.uid, { professionalism: val });
  };

  const handleVoiceChange = async (nextURI: string) => {
    if (!user || !profile) return;
    const updated = await updateProfileSettings(user.uid, { voiceURI: nextURI });
    setProfile(updated);
    speakText(meta.sampleGreeting, nextURI);
  };

  const handleSaveWord = async (word: string, meaning: string) => {
    if (!user) return;
    await saveVocabWord(user.uid, word, meaning, meta.name);
    const updated = await loadSavedVocab(user.uid);
    setSavedVocab(updated);
  };

  if (!profile || !langStats) {
    return (
      <BabelGifLoader
        fullScreen
        label={`Entering ${meta.name}...`}
        sublabel="Setting up your voice stage and quiz deck."
      />
    );
  }

  const progress = calcLevelFromXp(langStats.xp);
  const latestAi = [...messages].reverse().find((m) => m.role === "model");
  const currentQ = questions[qIndex];

  const phaseConfig: Record<
    VoicePhase,
    {
      badge: string;
      dotClass: string;
      ringClass: string;
      helper: string;
      micCaption: string;
    }
  > = {
    listening: {
      badge: "Your turn — speak now",
      dotClass: "bg-emerald-400 animate-ping",
      ringClass: "ring-4 ring-emerald-400/70 scale-105",
      helper: "Pause briefly when done and I'll reply automatically.",
      micCaption: "Listening • Tap to send now",
    },
    thinking: {
      badge: "AI is thinking...",
      dotClass: "bg-[#EAE4FF] animate-pulse",
      ringClass: "ring-4 ring-[#6C47FF]/70 scale-105",
      helper: "Preparing your reply in " + meta.name + "...",
      micCaption: "Processing...",
    },
    speaking: {
      badge: "AI is responding",
      dotClass: "bg-[#E4F5A6] animate-pulse",
      ringClass: "ring-4 ring-[#E4F5A6]/80 scale-105",
      helper: "AI is speaking — tap mic anytime to jump back in.",
      micCaption: "Speaking • Tap to talk",
    },
    idle: {
      badge: "Ready when you are",
      dotClass: "bg-zinc-400",
      ringClass: "ring-1 ring-white/15 scale-100",
      helper: "Tap the mic button below to start speaking.",
      micCaption: "Tap to speak",
    },
  };

  const currentPhase = phaseConfig[voicePhase];

  return (
    <div className="min-h-screen bg-[#F7F7FA] text-[#111111] flex flex-col">
      {mode === "quiz" && <Navbar profile={profile} />}

      {mode === "speak" ? (
        <div className="min-h-screen w-full bg-[#060608] text-white flex flex-col justify-between px-5 sm:px-8 py-6 relative">
          <div className="w-full max-w-4xl mx-auto flex items-center justify-between gap-3 z-10">
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                onClick={stopVoiceSession}
                aria-label="Back to languages"
                className="w-10 h-10 rounded-full bg-[#18181C] hover:bg-zinc-800 flex items-center justify-center text-white/85 transition"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>

              <div className="flex items-center bg-[#141418] p-1 rounded-full border border-white/10">
                <button
                  type="button"
                  onClick={() => setMode("speak")}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white text-[#111111]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Speak</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopVoiceSession();
                    setMode("quiz");
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-zinc-300 hover:text-white transition"
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>Quiz</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowVoiceControls((prev) => !prev)}
              aria-label="Voice topic, tutor vibe, and voice settings"
              className="w-10 h-10 rounded-full bg-[#18181C] hover:bg-zinc-800 flex items-center justify-center text-white/85 transition"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          {showVoiceControls && (
            <div className="w-full max-w-md mx-auto mt-3 bg-[#141418] border border-white/10 rounded-3xl p-4 space-y-4 z-20">
              <div className="space-y-2">
                <small className="text-zinc-400 font-semibold uppercase tracking-wider">
                  Topic ({meta.name})
                </small>
                <div className="grid grid-cols-2 gap-2">
                  {TOPICS.map((t) => (
                    <button
                      key={t.title}
                      type="button"
                      onClick={() => {
                        setTopic(t.title);
                        setQuestions([]);
                      }}
                      className={`px-3 py-2 rounded-2xl text-xs font-semibold text-left transition ${
                        topic === t.title
                          ? "bg-[#E4F5A6] text-[#111111]"
                          : "bg-[#1F1F26] text-zinc-300 hover:bg-zinc-800"
                      }`}
                    >
                      {t.emoji} {t.title}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <small className="text-zinc-400 font-semibold uppercase tracking-wider">
                  Tutor Vibe
                </small>
                <div className="grid grid-cols-3 gap-2">
                  {PERSONAS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handlePersonaPick(p.id, p.prof)}
                      className={`py-2 px-2 rounded-2xl text-xs font-semibold transition ${
                        profile.persona === p.id
                          ? "bg-[#6C47FF] text-white"
                          : "bg-[#1F1F26] text-zinc-300 hover:bg-zinc-800"
                      }`}
                    >
                      {p.emoji} {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
                  <span>Professionalism</span>
                  <span>{profile.professionalism}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={profile.professionalism}
                  onChange={(e) => handleProfSlider(Number(e.target.value))}
                  className="w-full accent-[#6C47FF] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <small className="text-zinc-400 font-semibold uppercase tracking-wider">
                    Tutor Voice
                  </small>
                  <button
                    type="button"
                    onClick={() => speakText(meta.sampleGreeting)}
                    className="text-[11px] font-semibold text-[#E4F5A6] hover:underline"
                  >
                    Test voice
                  </button>
                </div>

                <select
                  value={profile.voiceURI || ""}
                  onChange={(e) => handleVoiceChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-[#1F1F26] border border-white/10 text-xs text-white outline-none focus:border-[#E4F5A6]"
                >
                  <option value="">Browser Default ({meta.code})</option>
                  {availableVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 my-auto py-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#141418] border border-white/10 text-xs font-semibold text-white">
              <span className={`w-2 h-2 rounded-full ${currentPhase.dotClass}`} />
              <span>{currentPhase.badge}</span>
            </div>

            <div
              className={`w-48 h-48 sm:w-56 sm:h-56 rounded-full overflow-hidden flex items-center justify-center transition-all duration-300 ${currentPhase.ringClass}`}
            >
              <img
                src={siriGifSrc}
                alt="AI voice animation"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="max-w-md space-y-2 px-2">
              {voicePhase === "listening" && liveTranscript ? (
                <p className="text-base sm:text-lg text-emerald-300 font-medium">
                  &ldquo;{liveTranscript}&rdquo;
                </p>
              ) : latestAi ? (
                <div className="space-y-2">
                  <div className="inline-flex items-center justify-center gap-2">
                    <p className="text-base sm:text-lg text-white font-medium">
                      {latestAi.text}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakText(latestAi.text)}
                      aria-label="Replay voice"
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  {latestAi.translation && profile.showTranslations && (
                    <p className="text-xs text-zinc-400">{latestAi.translation}</p>
                  )}

                  {latestAi.hasMistake && latestAi.correctedSentence && (
                    <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFE5C4]/15 text-xs text-[#FFE5C4]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Try: {latestAi.correctedSentence}</span>
                    </div>
                  )}

                  {latestAi.vocabulary && latestAi.vocabulary.length > 0 && (
                    <div className="pt-1 flex flex-wrap justify-center gap-1.5">
                      {latestAi.vocabulary.map((v, idx) => {
                        const already = savedVocab.some((s) => s.word === v.word);
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={already}
                            onClick={() => handleSaveWord(v.word, v.meaning)}
                            className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white disabled:opacity-50 inline-flex items-center gap-1 transition"
                          >
                            <span>{v.word}</span>
                            <span className="text-zinc-400">• {v.meaning}</span>
                            {!already && <Plus className="w-3 h-3" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              <p className="text-xs text-zinc-400 pt-1">{currentPhase.helper}</p>
            </div>
          </div>

          <div className="w-full max-w-4xl mx-auto flex items-end justify-between pt-2 z-10">
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMic}
                disabled={voicePhase === "thinking"}
                aria-label={isListening ? "Stop microphone" : "Start microphone"}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition active:scale-95 ${
                  voicePhase === "listening"
                    ? "bg-emerald-500 text-white ring-4 ring-emerald-400/30"
                    : voicePhase === "thinking"
                    ? "bg-[#1C1C20] text-zinc-500 cursor-not-allowed"
                    : "bg-[#1C1C20] hover:bg-[#26262C] text-white"
                }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
              <small className="text-zinc-400 font-medium">{currentPhase.micCaption}</small>
            </div>

            <button
              type="button"
              onClick={() => {
                stopVoiceSession();
                setMode("quiz");
              }}
              aria-label="Exit voice to quiz"
              className="w-14 h-14 rounded-full bg-[#1C1C20] hover:bg-[#26262C] text-white flex items-center justify-center transition active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : (
        <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1">
          <section className="animate-pop-in bg-white rounded-[30px] p-5 sm:p-6 shadow-[0_10px_30px_rgba(15,23,42,0.04)] border border-black/[0.04] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Link
                href="/dashboard"
                className="glass-btn w-10 h-10 rounded-full flex items-center justify-center"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <span className="text-4xl">{meta.flag}</span>
              <div>
                <div className="flex items-center gap-2">
                  <h3>{meta.name}</h3>
                  <span className={`px-3 py-0.5 rounded-full ${meta.pill} text-xs font-bold`}>
                    Level {progress.level}
                  </span>
                </div>
                <small className="text-zinc-500 font-medium">
                  {langStats.xp} XP • {langStats.quizzesCompleted} quiz wins
                </small>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-[#F7F7FA] p-1.5 rounded-full self-start md:self-auto">
              <button
                type="button"
                onClick={() => setMode("speak")}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-zinc-600 hover:text-[#111111]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Speak</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("quiz")}
                className="glass-btn-lime flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Quiz</span>
              </button>
            </div>
          </section>

          <div className="flex flex-wrap gap-2">
            {TOPICS.map((t) => (
              <button
                key={t.title}
                type="button"
                onClick={() => {
                  setTopic(t.title);
                  setQuestions([]);
                }}
                className={`${t.pastel} px-3.5 py-2 rounded-full text-xs font-bold text-[#111111] transition ${
                  topic === t.title ? "ring-2 ring-[#6C47FF]" : "opacity-80 hover:opacity-100"
                }`}
              >
                {t.emoji} {t.title}
              </button>
            ))}
          </div>

          <section className="bg-white rounded-[32px] p-6 sm:p-10 shadow-[0_12px_36px_rgba(15,23,42,0.05)] border border-black/[0.04] min-h-[520px] flex flex-col justify-between gap-6">
            {quizLoading || !currentQ ? (
              <BabelGifLoader
                label={`Building your ${meta.name} quiz...`}
                sublabel={`Crafting ${topic.toLowerCase()} questions for Level ${progress.level}.`}
              />
            ) : (
              <>
                <div className="max-w-2xl w-full mx-auto space-y-5">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-3 rounded-full bg-[#F7F7FA] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#E4F5A6] transition-all duration-300"
                        style={{
                          width: `${
                            ((qIndex + (selectedOption !== null ? 1 : 0)) / questions.length) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                    <small className="font-bold text-zinc-500 shrink-0">
                      {qIndex + 1} / {questions.length}
                    </small>
                    <span className="px-3 py-1 rounded-full bg-[#EAE4FF] text-[#6C47FF] text-xs font-bold shrink-0">
                      +20 XP
                    </span>
                  </div>

                  <h3>{currentQ.prompt}</h3>

                  {currentQ.contextSnippet && (
                    <div className="animate-pop-in rounded-[24px] bg-[#FBD5E5]/70 p-4 sm:p-5 text-sm sm:text-base font-medium text-[#111111]">
                      {currentQ.contextSnippet}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {currentQ.options.map((opt, idx) => {
                      const isPicked = selectedOption === idx;
                      const isRight = idx === currentQ.correctIndex;
                      let style = "glass-btn text-[#111111]";

                      if (selectedOption !== null) {
                        if (isRight) {
                          style = "glass-btn-lime ring-2 ring-lime-600";
                        } else if (isPicked) {
                          style = "bg-rose-100/90 text-rose-900 border border-rose-400";
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAnswerQuiz(idx)}
                          disabled={selectedOption !== null}
                          className={`p-4 rounded-2xl text-left text-sm font-bold ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedOption !== null && (
                  <div className="max-w-2xl w-full mx-auto animate-pop-in rounded-2xl bg-[#F7F7FA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <p className="font-bold text-[#111111]">
                        {selectedOption === currentQ.correctIndex
                          ? `Nice! +20 XP added to your ${meta.name} level.`
                          : "Good try! Quick tip:"}
                      </p>
                      <p className="text-zinc-600 mt-0.5">{currentQ.tip}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="glass-btn-violet px-5 py-2.5 rounded-full text-xs font-bold shrink-0"
                    >
                      {qIndex + 1 < questions.length ? "Next Question" : "New Quiz Set"}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </main>
      )}
    </div>
  );
}