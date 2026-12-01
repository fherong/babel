"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, initAnalytics } from "@/lib/firebase";
import {
  loadOrInitProfile,
  updateProfileSettings,
  UserProfile,
} from "@/lib/stats";
import { useSpeechVoices } from "@/hooks/useSpeechVoices";
import Navbar from "@/components/Navbar";
import BabelGifLoader from "@/components/BabelGifLoader";
import { Volume2, Check, Sparkles } from "lucide-react";

const AVATAR_EMOJIS = ["🦊", "🦉", "🐉", "🐼", "🦁", "🐙", "🦄", "🐧", "🚀", "🎧", "🧠", "⚡"];

const PERSONAS = [
  { id: "Friendly Partner", label: "Friendly Partner", prof: 25 },
  { id: "Supportive Coach", label: "Supportive Coach", prof: 55 },
  { id: "Strict Professor", label: "Strict Professor", prof: 85 },
];

export default function SettingsPage() {
  const router = useRouter();
  const allVoices = useSpeechVoices();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    initAnalytics();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.replace("/login");
        return;
      }
      setUser(currentUser);
      const prof = await loadOrInitProfile(
        currentUser.uid,
        currentUser.email || "",
        currentUser.displayName || "Learner"
      );
      setProfile(prof);
    });
    return () => unsub();
  }, [router]);

  const handlePreviewVoice = () => {
    if (!profile || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance("Welcome back to Babel! Ready to speak?");
    utterance.rate = profile.voiceRate ?? 1.0;

    if (profile.voiceURI) {
      const match = allVoices.find((v) => v.voiceURI === profile.voiceURI);
      if (match) {
        utterance.voice = match;
        utterance.lang = match.lang;
      }
    }

    window.speechSynthesis.speak(utterance);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || saving) return;
    setSaving(true);
    setSavedNotice(false);

    const updated = await updateProfileSettings(user.uid, {
      username: profile.username.trim() || "Learner",
      avatar: profile.avatar,
      dailyGoal: profile.dailyGoal,
      persona: profile.persona,
      professionalism: profile.professionalism,
      autoSpeak: profile.autoSpeak,
      showTranslations: profile.showTranslations,
      voiceRate: profile.voiceRate,
      voiceURI: profile.voiceURI || "",
    });

    setProfile(updated);
    setSaving(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  if (!profile) {
    return (
      <BabelGifLoader
        fullScreen
        label="Loading settings..."
        sublabel="Pulling in your voice and tutor preferences."
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7FA] text-[#111111]">
      <Navbar profile={profile} />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-1">
          <h3>Settings</h3>
          <p className="text-xs sm:text-sm text-zinc-500">
            Customize your avatar, tutor vibe, voice choice, and daily XP goal.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-[32px] p-6 sm:p-8 shadow-[0_12px_36px_rgba(15,23,42,0.04)] border border-black/[0.04] space-y-6"
        >
          {/* Avatar & Handle */}
          <div className="space-y-3">
            <small className="font-bold uppercase tracking-wider text-zinc-400">
              Profile
            </small>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
              {AVATAR_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setProfile({ ...profile, avatar: emoji })}
                  className={`h-10 rounded-xl text-lg flex items-center justify-center transition ${
                    profile.avatar === emoji
                      ? "glass-btn-lime ring-2 ring-[#6C47FF]"
                      : "bg-[#F7F7FA] hover:bg-zinc-200/70"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <small className="block font-bold text-zinc-700 mb-1">Display Name</small>
                <input
                  type="text"
                  value={profile.username}
                  onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F7FA] border border-transparent focus:border-[#6C47FF] focus:bg-white text-sm outline-none"
                />
              </div>

              <div>
                <small className="block font-bold text-zinc-700 mb-1">Daily XP Goal</small>
                <select
                  value={profile.dailyGoal}
                  onChange={(e) =>
                    setProfile({ ...profile, dailyGoal: Number(e.target.value) })
                  }
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F7F7FA] border border-transparent focus:border-[#6C47FF] focus:bg-white text-sm outline-none"
                >
                  <option value={50}>Casual • 50 XP / day</option>
                  <option value={100}>Regular • 100 XP / day</option>
                  <option value={200}>Serious • 200 XP / day</option>
                  <option value={300}>Intense • 300 XP / day</option>
                </select>
              </div>
            </div>
          </div>

          {/* Voice Selection & Speed */}
          <div className="space-y-3 pt-4 border-t border-zinc-100">
            <div className="flex items-center justify-between">
              <small className="font-bold uppercase tracking-wider text-zinc-400">
                Tutor Voice &amp; Audio
              </small>
              <button
                type="button"
                onClick={handlePreviewVoice}
                className="glass-btn px-3.5 py-1.5 rounded-full text-xs font-bold text-[#6C47FF] inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Preview Voice</span>
              </button>
            </div>

            <div>
              <small className="block font-bold text-zinc-700 mb-1">Voice Choice</small>
              <select
                value={profile.voiceURI || ""}
                onChange={(e) => setProfile({ ...profile, voiceURI: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-[#F7F7FA] border border-transparent focus:border-[#6C47FF] focus:bg-white text-sm outline-none"
              >
                <option value="">Auto-match language default</option>
                {allVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} — {v.lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-zinc-600">Speaking Speed</span>
                <span className="text-[#6C47FF]">{profile.voiceRate.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.65}
                max={1.35}
                step={0.05}
                value={profile.voiceRate}
                onChange={(e) =>
                  setProfile({ ...profile, voiceRate: Number(e.target.value) })
                }
                className="w-full accent-[#6C47FF] cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F7F7FA] cursor-pointer">
                <span className="text-xs font-bold">Auto-speak AI replies</span>
                <input
                  type="checkbox"
                  checked={profile.autoSpeak}
                  onChange={(e) =>
                    setProfile({ ...profile, autoSpeak: e.target.checked })
                  }
                  className="accent-[#6C47FF] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F7F7FA] cursor-pointer">
                <span className="text-xs font-bold">Show English translations</span>
                <input
                  type="checkbox"
                  checked={profile.showTranslations}
                  onChange={(e) =>
                    setProfile({ ...profile, showTranslations: e.target.checked })
                  }
                  className="accent-[#6C47FF] w-4 h-4"
                />
              </label>
            </div>
          </div>

          {/* Default Persona */}
          <div className="space-y-3 pt-4 border-t border-zinc-100">
            <small className="font-bold uppercase tracking-wider text-zinc-400">
              Default Tutor Vibe
            </small>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setProfile({
                      ...profile,
                      persona: p.id,
                      professionalism: p.prof,
                    })
                  }
                  className={`py-3 px-4 rounded-2xl text-xs font-bold ${
                    profile.persona === p.id
                      ? "glass-btn-violet"
                      : "glass-btn text-[#111111]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Save Button */}
          <div className="flex items-center justify-between pt-2">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                <Check className="w-4 h-4" />
                Saved to your profile
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                <Sparkles className="w-3.5 h-3.5 text-[#6C47FF]" />
                Synced across all 6 languages
              </span>
            )}

            <button
              type="submit"
              disabled={saving}
              className="glass-btn-violet px-6 py-3 rounded-full text-xs sm:text-sm font-bold disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}