import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Babel — Speak Every World",
  description: "Sleek AI voice conversations and bite-sized quizzes tailored to every language.",
  icons: {
    icon: "/babel.png",
    shortcut: "/babel.png",
    apple: "/babel.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAFAFA] text-[#111111] selection:bg-[#D8F878] selection:text-[#111111]">
        {children}
      </body>
    </html>
  );
}