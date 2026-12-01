"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import {
  claimUsername,
  resolveLoginEmail,
  loadOrInitProfile,
} from "@/lib/stats";
import { ArrowRight, Loader2, Mic, Gamepad2, Sparkles } from "lucide-react";

const AVATAR_EMOJIS = ["🦊", "🦉", "🐉", "🐼", "🦁", "🐙", "🦄", "🐧", "🚀", "🎧", "🧠", "⚡"];

function GoogleLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.275c0-.85-.075-1.675-.215-2.475H12v4.685h6.445c-.28 1.495-1.125 2.765-2.395 3.615v3.005h3.875c2.265-2.085 3.565-5.155 3.565-8.83z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.955-1.075 7.94-2.91l-3.875-3.005c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.77-2.11-6.715-4.945H1.28v3.1C3.255 21.31 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.285 14.29A7.19 7.19 0 0 1 4.91 12c0-.795.14-1.565.375-2.29v-3.1H1.28A11.99 11.99 0 0 0 0 12c0 1.935.465 3.765 1.28 5.39l4.005-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.19 15.235 0 12 0 7.31 0 3.255 2.69 1.28 6.61l4.005 3.1c.945-2.835 3.59-4.96 6.715-4.96z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedAvatar, setSelectedAvatar] = useState("🦊");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      if (mode === "login") {
        const loginEmail = await resolveLoginEmail(identifier);
        await signInWithEmailAndPassword(auth, loginEmail, password);
        router.replace("/dashboard");
      } else {
        if (username.trim().length < 3) {
          throw new Error("Username must be at least 3 characters.");
        }
        const trimmedEmail = email.trim();
        const trimmedUser = username.trim();

        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        const claimed = await claimUsername(trimmedUser, trimmedEmail, cred.user.uid);
        if (!claimed) {
          throw new Error("That username is already taken. Try another one.");
        }

        await Promise.all([
          updateProfile(cred.user, { displayName: trimmedUser }),
          loadOrInitProfile(cred.user.uid, trimmedEmail, trimmedUser, selectedAvatar),
        ]);

        router.replace("/dashboard");
      }
    } catch (err: any) {
      setError(err.message?.replace("Firebase:", "").trim() || "Authentication failed.");
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const defaultHandle =
        cred.user.displayName?.split(" ")[0] ||
        cred.user.email?.split("@")[0] ||
        "Learner";
      await loadOrInitProfile(
        cred.user.uid,
        cred.user.email || "",
        defaultHandle,
        selectedAvatar
      );
      router.replace("/dashboard");
    } catch (err: any) {
      setError(err.message || "Google sign-in failed.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#F7F7FA] text-[#111111]">
      <section className="flex flex-col justify-between px-6 sm:px-12 lg:px-14 py-8 bg-white border-r border-black/[0.04]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/babel.png"
              alt="Babel logo"
              className="w-9 h-9 rounded-xl object-contain"
            />
            <span
              style={{ fontFamily: "'Reem Kufi Fun', sans-serif" }}
              className="text-2xl font-bold tracking-tight"
            >
              Babel
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-[#F7F7FA] p-1 rounded-full">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                mode === "login"
                  ? "glass-btn-violet"
                  : "text-zinc-600 hover:text-[#111111]"
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setMode("signup");
                setError("");
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
                mode === "signup"
                  ? "glass-btn-violet"
                  : "text-zinc-600 hover:text-[#111111]"
              }`}
            >
              Sign Up
            </button>
          </div>
        </div>

        <div className="w-full max-w-[400px] mx-auto my-auto py-8 space-y-6">
          <div className="space-y-1">
            <h2>{mode === "login" ? "Welcome back" : "Join Babel"}</h2>
            <p className="text-xs sm:text-sm text-zinc-500">
              {mode === "login"
                ? "Sign in with your username or email."
                : "Pick an avatar and start stacking XP across languages."}
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="glass-btn w-full py-3 px-4 rounded-full text-[#111111] font-bold text-xs sm:text-sm disabled:opacity-60 flex items-center justify-center gap-2.5"
          >
            <GoogleLogo />
            <span>Continue with Google</span>
          </button>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-zinc-200" />
            <small className="mx-3 text-zinc-400 font-semibold uppercase tracking-wider">
              or
            </small>
            <div className="flex-grow border-t border-zinc-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <>
                <div className="space-y-1.5">
                  <small className="block font-bold text-zinc-700">Pick your avatar</small>
                  <div className="grid grid-cols-6 gap-1.5">
                    {AVATAR_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setSelectedAvatar(emoji)}
                        className={`h-9 rounded-xl text-base flex items-center justify-center transition ${
                          selectedAvatar === emoji
                            ? "glass-btn-lime ring-2 ring-[#6C47FF]"
                            : "bg-[#F7F7FA] hover:bg-zinc-200/70"
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <small className="block font-bold text-zinc-700 mb-1">Username</small>
                  <input
                    type="text"
                    required
                    placeholder="e.g. fher_dev"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-[#F7F7FA] border border-transparent focus:border-[#6C47FF] focus:bg-white text-sm outline-none transition"
                  />
                </div>

                <div>
                  <small className="block font-bold text-zinc-700 mb-1">Email</small>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-[#F7F7FA] border border-transparent focus:border-[#6C47FF] focus:bg-white text-sm outline-none transition"
                  />
                </div>
              </>
            )}

            {mode === "login" && (
              <div>
                <small className="block font-bold text-zinc-700 mb-1">
                  Username or Email
                </small>
                <input
                  type="text"
                  required
                  placeholder="username or email@example.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-[#F7F7FA] border border-transparent focus:border-[#6C47FF] focus:bg-white text-sm outline-none transition"
                />
              </div>
            )}

            <div>
              <small className="block font-bold text-zinc-700 mb-1">Password</small>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-[#F7F7FA] border border-transparent focus:border-[#6C47FF] focus:bg-white text-sm outline-none transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="glass-btn-violet w-full py-3.5 rounded-full font-bold text-sm disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === "login" ? "Log In" : "Create Account"}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>

        <small className="text-zinc-400">
          Babel Language Studio • Voice Chat &amp; Quizzes
        </small>
      </section>

      {/* Desktop-only right showcase half */}
      <aside className="hidden lg:flex flex-col justify-between p-12 bg-[#F7F7FA]">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#EAE4FF] text-[#6C47FF] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            Adaptive AI Tutor
          </span>
          <span className="px-4 py-1.5 rounded-full bg-[#E4F5A6] text-[#111111] text-xs font-bold">
            6 Languages
          </span>
        </div>

        <div className="my-auto space-y-5 max-w-lg">
          <div className="bg-white rounded-[32px] p-8 shadow-[0_16px_40px_rgba(108,71,255,0.08)] border border-black/[0.04] space-y-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D3F3EE] text-[#111111] text-xs font-bold">
                <Mic className="w-3.5 h-3.5" /> Speak Mode
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBD5E5] text-[#111111] text-xs font-bold">
                <Gamepad2 className="w-3.5 h-3.5" /> Quiz Mode
              </span>
            </div>

            <h3>Learn by talking and playing.</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Switch between centered voice practice and Duolingo-style quizzes anytime, with separate streaks and XP for every language.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {["🇪🇸 Spanish", "🇯🇵 Japanese", "🇰🇷 Korean", "🇫🇷 French", "🇩🇪 German", "🇮🇹 Italian"].map(
              (lang) => (
                <span
                  key={lang}
                  className="px-3.5 py-2 rounded-full bg-white border border-black/[0.05] text-xs font-bold text-[#111111]"
                >
                  {lang}
                </span>
              )
            )}
          </div>
        </div>

        <small className="text-zinc-500 font-medium">
          Separate levels, pocket vocabulary, and instant feedback in every language.
        </small>
      </aside>
    </div>
  );
}