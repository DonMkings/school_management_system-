# School Management System

A clear, modular school management app for Nigerian schools. The first build focuses on the question bank and exam preparation workflow, then grows into student, class, and staff management.

## Current stage

This repository was empty at the start of implementation. The initial app is a front-end prototype. It keeps question data in the current browser so the main workflow can be shaped before connecting a shared database.

## Run locally

1. Install Node.js (LTS).
2. Clone this repository and open its folder.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open the local address printed by Vite.

## Project structure

- `src/App.tsx`: page layout and app navigation.
- `src/features/question-bank/`: question-bank screens and reusable pieces.
- `src/types/`: shared data shapes.
- `src/styles.css`: global styles and responsive layout.

Keep components small and name them after what they do. Add a short comment when a decision is not obvious.

## Planned stages

1. Build the question bank workflow: organize questions by subject, class, term, and topic; add, edit, search, and remove questions.
2. Add printable objective and theory exam papers with answer keys.
3. Add secure sign-in and shared storage, with two administrator accounts supported.
4. Add teacher and student records, classes, attendance, and results.
5. Add note uploads and AI question generation. AI requests must run on a server, and the OpenAI API key must be stored as a server-side secret, never in browser code.

## Data and security

The prototype stores its questions in browser storage. It is not yet shared across users and should not be used for sensitive school records. A later database migration will add authentication and role-based access before student or staff data is introduced.

AI generation is not connected yet. The server endpoint and secret configuration will be added when the backend stage begins.
