# Babel

Babel is an AI-powered language-learning app for practicing conversations and building vocabulary across six languages: Spanish, Japanese, Korean, French, German, and Italian. Learners can chat with an AI tutor, get corrections and translations, take short quizzes, and track progress by language.

## Features

- Email/password and Google sign-in with Firebase Authentication
- AI conversation practice and generated quizzes powered by Google Gemini
- Browser-based speech and voice options
- Language-specific XP, levels, streaks, and saved vocabulary
- Responsive dashboard for desktop and mobile

## Getting started

### Requirements

- Node.js 20.9 or later
- npm
- A Firebase project with Authentication and Cloud Firestore enabled
- A Google AI Studio API key for Gemini

### Install

```bash
git clone https://github.com/fherong/babel.git
cd babel
npm install
cp .env.example .env.local
```

Add your Firebase web app configuration and Gemini API key to `.env.local`:

```dotenv
GEMINI_API_KEY=your_gemini_api_key
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

The Firebase values are from your Firebase project's web app configuration. Enable the sign-in providers used by the app (Email/Password and Google), configure Firestore for the profile and learning data, and add your local/deployed domains to Firebase Authentication's authorized domains. Keep `GEMINI_API_KEY` private; it is used by the server-side tutor API. Never commit `.env.local`.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Tech stack

- [Next.js](https://nextjs.org/) with the App Router
- [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Firebase Authentication](https://firebase.google.com/products/auth) and Cloud Firestore
- [Google Gemini API](https://ai.google.dev/)

## Deployment

Deploy to a Node.js host such as [Vercel](https://vercel.com/). Configure the same environment variables in the hosting provider, then run the production build. Add the deployed hostname to Firebase Authentication's authorized domains.
