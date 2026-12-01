"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { UserProfile } from "@/lib/stats";
import { Flame, Zap, LayoutGrid, Settings, LogOut } from "lucide-react";

interface NavbarProps {
  profile: UserProfile | null;
}

export default function Navbar({ profile }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut(auth);
    router.replace("/login");
  };

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-black/[0.05]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 group shrink-0">
          <img
            src="/babel.png"
            alt="Babel logo"
            className="w-9 h-9 rounded-xl object-contain transition-transform group-hover:scale-105"
          />
          <span
            style={{ fontFamily: "'Reem Kufi Fun', sans-serif" }}
            className="text-2xl font-bold tracking-tight text-[#111111]"
          >
            Babel
          </span>
        </Link>

        {profile && (
          <>
            <nav className="hidden sm:flex items-center gap-2">
              <Link
                href="/dashboard"
                className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                  pathname === "/dashboard"
                    ? "glass-btn text-[#111111] font-bold"
                    : "bg-[#F7F7FA] text-zinc-600 hover:text-[#111111]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </Link>

              <Link
                href="/settings"
                className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                  pathname === "/settings"
                    ? "glass-btn text-[#111111] font-bold"
                    : "bg-[#F7F7FA] text-zinc-600 hover:text-[#111111]"
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </Link>
            </nav>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F7FA] text-xs font-semibold text-[#111111]">
                <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
                <span>{profile.streakDays}d</span>
                <span className="text-zinc-300 mx-1">|</span>
                <Zap className="w-3.5 h-3.5 text-[#6C47FF] fill-[#6C47FF]" />
                <span>{profile.dailyXp} XP</span>
              </div>

              <div className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#F7F7FA]">
                <span className="w-7 h-7 rounded-full bg-[#E4F5A6] flex items-center justify-center text-sm">
                  {profile.avatar}
                </span>
                <span className="text-xs font-semibold text-[#111111]">
                  {profile.username}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                className="glass-btn w-9 h-9 rounded-full flex items-center justify-center text-zinc-700 hover:text-rose-600"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}