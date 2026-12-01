"use client";

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  increment,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

export interface UserProfile {
  username: string;
  email: string;
  avatar: string;
  xp: number;
  dailyXp: number;
  dailyGoal: number;
  turnsCompleted: number;
  mistakesCorrected: number;
  voiceURI?: string;
  streakDays: number;
  lastActiveDate?: string;
  persona: string;
  professionalism: number;
  voiceRate: number;
  autoSpeak: boolean;
  showTranslations: boolean;
}

export interface LanguageStats {
  language: string;
  xp: number;
  level: number;
  turnsCompleted: number;
  quizzesCompleted: number;
  mistakesCorrected: number;
}

export interface SavedVocab {
  id: string;
  word: string;
  meaning: string;
  language: string;
}

export const DEFAULT_PROFILE: Omit<UserProfile, "username" | "email"> = {
  avatar: "🦊",
  xp: 0,
  dailyXp: 0,
  dailyGoal: 100,
  turnsCompleted: 0,
  mistakesCorrected: 0,
  streakDays: 0,
  persona: "Friendly Partner",
  professionalism: 45,
  voiceRate: 1.0,
  autoSpeak: true,
  showTranslations: true,
};

export function calcLevelFromXp(xp: number) {
  const level = Math.floor(xp / 200) + 1;
  const intoLevel = xp % 200;
  const pct = Math.min(100, Math.round((intoLevel / 200) * 100));
  return { level, intoLevel, needed: 200, pct };
}

export async function claimUsername(
  username: string,
  email: string,
  uid: string
): Promise<boolean> {
  const clean = username.trim().toLowerCase();
  const ref = doc(db, "usernames", clean);
  const existing = await getDoc(ref);
  if (existing.exists() && existing.data().uid !== uid) {
    return false;
  }
  await setDoc(ref, { email, uid, username: username.trim() });
  return true;
}

export async function resolveLoginEmail(identifier: string): Promise<string> {
  const trimmed = identifier.trim();
  if (trimmed.includes("@")) return trimmed;
  const snap = await getDoc(doc(db, "usernames", trimmed.toLowerCase()));
  if (!snap.exists()) {
    throw new Error("Username not found. Check spelling or sign in with email.");
  }
  return snap.data().email;
}

export async function loadOrInitProfile(
  uid: string,
  fallbackEmail = "",
  fallbackName = "Learner",
  avatar = "🦊"
): Promise<UserProfile> {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  const today = new Date().toISOString().slice(0, 10);

  if (snap.exists()) {
    const d = snap.data();
    const isToday = d.lastActiveDate === today;
    return {
      username: d.username || fallbackName,
      email: d.email || fallbackEmail,
      avatar: d.avatar || "🦊",
      xp: d.xp ?? 0,
      dailyXp: isToday ? (d.dailyXp ?? 0) : 0,
      dailyGoal: d.dailyGoal ?? 100,
      turnsCompleted: d.turnsCompleted ?? 0,
      mistakesCorrected: d.mistakesCorrected ?? 0,
      streakDays: d.streakDays ?? 0,
      lastActiveDate: d.lastActiveDate,
      persona: d.persona || "Friendly Partner",
      professionalism: d.professionalism ?? 45,
      voiceRate: d.voiceRate ?? 1.0,
      autoSpeak: d.autoSpeak ?? true,
      showTranslations: d.showTranslations ?? true,
    };
  }

  const initial: UserProfile = {
    username: fallbackName,
    email: fallbackEmail,
    ...DEFAULT_PROFILE,
    avatar,
  };
  await setDoc(ref, { ...initial, createdAt: serverTimestamp() }, { merge: true });
  return initial;
}

export async function loadOrInitLanguageStats(
  uid: string,
  language: string
): Promise<LanguageStats> {
  const key = language.toLowerCase();
  const ref = doc(db, "users", uid, "languages", key);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const d = snap.data();
    const xp = d.xp ?? 0;
    return {
      language,
      xp,
      level: Math.floor(xp / 200) + 1,
      turnsCompleted: d.turnsCompleted ?? 0,
      quizzesCompleted: d.quizzesCompleted ?? 0,
      mistakesCorrected: d.mistakesCorrected ?? 0,
    };
  }

  const initial: LanguageStats = {
    language,
    xp: 0,
    level: 1,
    turnsCompleted: 0,
    quizzesCompleted: 0,
    mistakesCorrected: 0,
  };
  await setDoc(ref, initial, { merge: true });
  return initial;
}

export async function loadAllLanguageStats(
  uid: string,
  languages: string[]
): Promise<Record<string, LanguageStats>> {
  const entries = await Promise.all(
    languages.map(async (lang) => [lang, await loadOrInitLanguageStats(uid, lang)] as const)
  );
  return Object.fromEntries(entries);
}

export async function recordActivityXp(
  uid: string,
  language: string,
  xpGain: number,
  options: { turn?: boolean; quiz?: boolean; mistake?: boolean },
  profile: UserProfile
): Promise<{ profile: UserProfile; langStats: LanguageStats }> {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const isNewDay = profile.lastActiveDate !== today;
  const nextStreak = isNewDay
    ? profile.lastActiveDate === yesterday
      ? profile.streakDays + 1
      : 1
    : profile.streakDays;

  await updateDoc(doc(db, "users", uid), {
    xp: increment(xpGain),
    dailyXp: isNewDay ? xpGain : increment(xpGain),
    turnsCompleted: increment(options.turn ? 1 : 0),
    mistakesCorrected: increment(options.mistake ? 1 : 0),
    streakDays: nextStreak,
    lastActiveDate: today,
  });

  const langRef = doc(db, "users", uid, "languages", language.toLowerCase());
  await setDoc(
    langRef,
    {
      language,
      xp: increment(xpGain),
      turnsCompleted: increment(options.turn ? 1 : 0),
      quizzesCompleted: increment(options.quiz ? 1 : 0),
      mistakesCorrected: increment(options.mistake ? 1 : 0),
    },
    { merge: true }
  );

  const updatedProfile = await loadOrInitProfile(uid);
  const updatedLang = await loadOrInitLanguageStats(uid, language);
  return { profile: updatedProfile, langStats: updatedLang };
}

export async function updateProfileSettings(
  uid: string,
  updates: Partial<UserProfile>
): Promise<UserProfile> {
  await updateDoc(doc(db, "users", uid), updates);
  return loadOrInitProfile(uid);
}

export async function saveVocabWord(
  uid: string,
  word: string,
  meaning: string,
  language: string
) {
  await addDoc(collection(db, "users", uid, "vocab"), {
    word,
    meaning,
    language,
    savedAt: serverTimestamp(),
  });
}

export async function loadSavedVocab(uid: string): Promise<SavedVocab[]> {
  const q = query(collection(db, "users", uid, "vocab"), orderBy("savedAt", "desc"), limit(30));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    word: d.data().word,
    meaning: d.data().meaning,
    language: d.data().language,
  }));
}

export async function resetUserProgress(uid: string): Promise<UserProfile> {
  await updateDoc(doc(db, "users", uid), {
    xp: 0,
    dailyXp: 0,
    turnsCompleted: 0,
    mistakesCorrected: 0,
    streakDays: 0,
    lastActiveDate: "",
  });
  return loadOrInitProfile(uid);
}

export async function deleteUserData(uid: string, username?: string) {
  if (username) {
    await deleteDoc(doc(db, "usernames", username.toLowerCase()));
  }
  await deleteDoc(doc(db, "users", uid));
}
