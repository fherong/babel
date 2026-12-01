"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, initAnalytics } from "@/lib/firebase";
import {
  loadOrInitProfile,
  loadAllLanguageStats,
  loadSavedVocab,
  calcLevelFromXp,
  UserProfile,
  LanguageStats,
  SavedVocab,
} from "@/lib/stats";
import Navbar from "@/components/Navbar";
import BabelGifLoader from "@/components/BabelGifLoader";
import { ArrowUpRight, Flame, Zap, BookOpen, Sparkles, Mic, Gamepad2 } from "lucide-react";

const LANGUAGE_CARDS = [
  {
    name: "Spanish",
    slug: "spanish",
    flag: "🇪🇸",
    tagline: "Vibrant greetings, travel & café chat",
    cardBg: "bg-[#FBD5E5]",
    pillBg: "bg-[#EAE4FF] text-[#6C47FF]",
    barBg: "bg-[#F299B8]",
  },
  {
    name: "Japanese",
    slug: "japanese",
    flag: "🇯🇵",
    tagline: "Polite phrasing, anime & street food",
    cardBg: "bg-[#E4F5A6]",
    pillBg: "bg-[#EAE4FF] text-[#6C47FF]",
    barBg: "bg-[#B8DA54]",
  },
  {
    name: "Korean",
    slug: "korean",
    flag: "🇰🇷",
    tagline: "Everyday expressions, K-culture & hangouts",
    cardBg: "bg-[#D3F3EE]",
    pillBg: "bg-[#EAE4FF] text-[#6C47FF]",
    barBg: "bg-[#7FD3C6]",
  },
  {
    name: "French",
    slug: "french",
    flag: "🇫🇷",
    tagline: "Bistro ordering, intros & smooth banter",
    cardBg: "bg-[#EAE4FF]",
    pillBg: "bg-white/85 text-[#6C47FF]",
    barBg: "bg-[#A896FF]",
  },
  {
    name: "German",
    slug: "german",
    flag: "🇩🇪",
    tagline: "Clear structure, city trips & daily habits",
    cardBg: "bg-[#FFE5C4]",
    pillBg: "bg-[#EAE4FF] text-[#6C47FF]",
    barBg: "bg-[#F5BA72]",
  },
  {
    name: "Italian",
    slug: "italian",
    flag: "🇮🇹",
    tagline: "Expressive chats, gelato & coastal trips",
    cardBg: "bg-[#DCEBFF]",
    pillBg: "bg-[#EAE4FF] text-[#6C47FF]",
    barBg: "bg-[#88BCFF]",
  },
];

export default function MainDashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [langMap, setLangMap] = useState<Record<string, LanguageStats>>({});
  const [vocab, setVocab] = useState<SavedVocab[]>([]);

  useEffect(() => {
    initAnalytics();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      const [prof, statsByLang, saved] = await Promise.all([
        loadOrInitProfile(user.uid, user.email || "", user.displayName || "Learner"),
        loadAllLanguageStats(user.uid, LANGUAGE_CARDS.map((l) => l.name)),
        loadSavedVocab(user.uid),
      ]);
      setProfile(prof);
      setLangMap(statsByLang);
      setVocab(saved);
    });
    return () => unsub();
  }, [router]);

  if (!profile) {
    return (
      <BabelGifLoader
        fullScreen
        label="Warming up Babel..."
        sublabel="Pulling in your streaks, language levels, and saved words."
      />
    );
  }

  const dailyPct = Math.min(
    100,
    Math.round((profile.dailyXp / Math.max(1, profile.dailyGoal)) * 100)
  );

  return (
    <div className="min-h-screen bg-[#F7F7FA] text-[#111111]">
      <Navbar profile={profile} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-8">
        {/* Hero Card matching image_9c20c8.jpg */}
        <section className="animate-pop-in bg-white rounded-[32px] p-6 sm:p-8 shadow-[0_12px_36px_rgba(15,23,42,0.04)] border border-black/[0.04] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="animate-float w-16 h-16 rounded-[24px] bg-[#FFE5C4] flex items-center justify-center text-4xl shrink-0">
              {profile.avatar}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#6C47FF]" />
                <span>Pick a language world</span>
              </div>
              <h3>Hey {profile.username}, ready to play?</h3>
              <p className="text-xs sm:text-sm text-zinc-500 mt-1">
                Each language has its own level, voice tutor, and bite-sized quizzes.
              </p>
            </div>
          </div>

          <div className="bg-[#F7F7FA] rounded-3xl p-4 sm:min-w-[270px] space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1 text-orange-500">
                <Flame className="w-4 h-4 fill-orange-500" />
                {profile.streakDays}d Streak
              </span>
              <span className="flex items-center gap-1 text-[#6C47FF]">
                <Zap className="w-4 h-4 fill-[#6C47FF]" />
                {profile.dailyXp}/{profile.dailyGoal} XP
              </span>
            </div>
            <div className="h-2.5 w-full bg-white rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6C47FF] transition-all duration-500"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Languages Grid */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h4>Your Languages</h4>
            <small className="font-medium text-zinc-400">
              Tap any card to enter its dashboard
            </small>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {LANGUAGE_CARDS.map((lang, index) => {
              const lStats = langMap[lang.name] || {
                language: lang.name,
                xp: 0,
                level: 1,
                turnsCompleted: 0,
                quizzesCompleted: 0,
                mistakesCorrected: 0,
              };
              const progress = calcLevelFromXp(lStats.xp);

              return (
                <div
                  key={lang.slug}
                  style={{ animationDelay: `${index * 50}ms` }}
                  className={`animate-pop-in ${lang.cardBg} rounded-[30px] p-6 flex flex-col justify-between min-h-[225px] shadow-[0_10px_28px_rgba(15,23,42,0.04)] border border-black/[0.04]`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-11 h-11 rounded-2xl bg-white/90 flex items-center justify-center text-2xl shadow-2xs">
                        {lang.flag}
                      </span>
                      <div>
                        <h5>{lang.name}</h5>
                        <span
                          className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${lang.pillBg}`}
                        >
                          Level {progress.level} • {lStats.xp} XP
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/dashboard/${lang.slug}`}
                      aria-label={`Open ${lang.name}`}
                      className="glass-btn w-9 h-9 rounded-full flex items-center justify-center text-[#111111]"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-800/85 my-3 leading-relaxed">
                    {lang.tagline}
                  </p>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-zinc-800/75">
                        <span>Level {progress.level} Progress</span>
                        <span>
                          {progress.intoLevel} / {progress.needed} XP
                        </span>
                      </div>
                      <div className="h-2 w-full bg-white/75 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${lang.barBg} rounded-full transition-all duration-500`}
                          style={{ width: `${Math.max(6, progress.pct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <Link
                        href={`/dashboard/${lang.slug}?mode=speak`}
                        className="glass-btn py-2 px-3 rounded-full text-[#111111] text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Mic className="w-3.5 h-3.5 text-[#6C47FF]" />
                        <span>Speak</span>
                      </Link>
                      <Link
                        href={`/dashboard/${lang.slug}?mode=quiz`}
                        className="glass-btn-violet py-2 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>Quiz</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pocket Vocabulary */}
        <section className="bg-white rounded-[30px] p-6 shadow-[0_10px_30px_rgba(15,23,42,0.04)] border border-black/[0.04] space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#6C47FF]" />
              <span>Pocket Vocabulary</span>
            </h5>
            <small className="font-semibold text-zinc-400">{vocab.length} saved</small>
          </div>

          {vocab.length === 0 ? (
            <p className="text-xs text-zinc-400">
              Open any language dashboard and tap vocabulary chips during chat to collect words here.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {vocab.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2 rounded-full bg-[#F7F7FA] text-xs flex items-center gap-2"
                >
                  <span className="font-bold text-[#111111]">{item.word}</span>
                  <span className="text-zinc-500">{item.meaning}</span>
                  <small className="px-2 py-0.5 rounded-full bg-white font-semibold text-zinc-600">
                    {item.language}
                  </small>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}