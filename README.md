# School Management System

A clear, modular school management app for Nigerian schools. The current build has a question-bank prototype plus Supabase sign-in and first-school setup.

## Current stage

The app connects to Supabase Auth. A signed-in user can create a school; the first user becomes its owner. The secure database schema and onboarding function are in `supabase/migrations/`. Question-bank entries are still saved in the current browser only; shared question storage is the next implementation step.

## Run locally

1. Install Node.js (LTS).
2. Clone this repository and open its folder.
3. Run `npm install`.
4. Copy `.env.example` to `.env.local`.
5. In Supabase, open **Project Settings → API Keys** and copy the project URL and **publishable key** into `.env.local`.
6. Run `npm run dev` and open the local address printed by Vite.

Use these variable names in `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

The Supabase dashboard account and the school app account are separate. Create an app account through the sign-up screen. If email confirmation is enabled in Supabase, confirm the message sent to your email before signing in.

## Project structure

- `src/App.tsx`: app state, navigation, and workspace layout.
- `src/features/auth/`: sign-in and sign-up screen.
- `src/features/schools/`: school onboarding and membership lookup.
- `src/features/question-bank/`: question-bank screens and reusable pieces.
- `src/types/`: shared data shapes.
- `src/styles.css`: global styles and responsive layout.
- `supabase/migrations/`: database setup in versioned SQL files.

Keep components small and name them after what they do. Add a short comment when a decision is not obvious.

## Data and security

Use only the Supabase publishable key in browser configuration. Never put a secret or service-role key in `.env.local` or frontend code. Database access is protected by Row Level Security (RLS); do not disable those policies. Supabase Auth users are distinct from dashboard users.

The first account for a school becomes its owner. The database supports multiple administrators, but this version does not yet include an in-app invitation or second-admin management screen. Until sign-up is restricted to invitations, keep the app private during setup.

The question bank is still a local prototype: questions are saved in the browser and are not yet shared across accounts. Do not use it for sensitive student records.

AI generation is not connected yet. AI requests must run on a server, and any OpenAI API key must be stored as a server-side secret, never in browser code.

## Planned stages

1. Connect question-bank records to the school database so multiple authorized users share them.
2. Add printable objective and theory exam papers with answer keys.
3. Add owner/admin invitations and membership management.
4. Add teacher and student records, classes, attendance, and results.
5. Add note uploads and AI question generation through a protected server endpoint.
