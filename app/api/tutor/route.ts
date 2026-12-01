import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      mode = "chat",
      message,
      history = [],
      language,
      topic = "Greetings & Basics",
      level = 1,
      persona = "Friendly Partner",
      professionalism = 45,
    } = body;

    if (mode === "quiz") {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Create 4 fun, beginner-friendly Duolingo-style multiple-choice language questions in ${language} about "${topic}" for a Level ${level} learner. Include dialogue completion ("What word is missing in the chat?") and meaning/phrase questions.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    contextSnippet: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    tip: { type: Type.STRING },
                  },
                  required: ["prompt", "contextSnippet", "options", "correctIndex", "tip"],
                },
              },
            },
            required: ["questions"],
          },
        },
      });
      return NextResponse.json(JSON.parse(response.text || '{"questions":[]}'));
    }

    const toneGuide =
      professionalism < 35
        ? "Playful, warm, casual friend vibe with natural everyday phrasing."
        : professionalism > 70
        ? "Polite, articulate professor vibe with crisp grammar guidance."
        : "Upbeat, encouraging mentor vibe—clear and natural.";

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [...history, { role: "user", parts: [{ text: message }] }],
      config: {
        systemInstruction: `
          You are Babel, a ${persona} teaching ${language} (User Level ${level}, Topic: ${topic}).
          Style (${professionalism}/100 professionalism): ${toneGuide}
          Keep spoken replies lively and concise (2-3 sentences max) and end with an easy follow-up question in ${language}.
          Check the user's message for grammar or phrasing mistakes.
        `,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            englishTranslation: { type: Type.STRING },
            hasMistake: { type: Type.BOOLEAN },
            correctedSentence: { type: Type.STRING },
            explanation: { type: Type.STRING },
            vocabulary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  meaning: { type: Type.STRING },
                },
                required: ["word", "meaning"],
              },
            },
          },
          required: [
            "reply",
            "englishTranslation",
            "hasMistake",
            "correctedSentence",
            "explanation",
            "vocabulary",
          ],
        },
      },
    });

    return NextResponse.json(JSON.parse(response.text || "{}"));
  } catch (error) {
    console.error("Babel API Error:", error);
    return NextResponse.json({ error: "Failed to process Babel request" }, { status: 500 });
  }
}