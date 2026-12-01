"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import BabelGifLoader from "@/components/BabelGifLoader";

export default function HomeRedirect() {
  const router = useRouter();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      router.replace(user ? "/dashboard" : "/login");
    });
    return () => unsub();
  }, [router]);

  return (
    <BabelGifLoader
      fullScreen
      label="Opening Babel..."
      sublabel="Checking your session and loading your language worlds."
    />
  );
}