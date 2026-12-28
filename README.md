<picture>
  <source media="(prefers-color-scheme: dark)" srcset="client/public/assets/logo/nuvoai-horizontal-dark.svg" />
  <img src="client/public/assets/logo/nuvoai-horizontal-light.svg" alt="NuvoAI" width="222" />
</picture>

**New role. Same you.**

NuvoAI is a personal job search workspace. It gathers jobs, explains how well each one fits, and helps tailor a resume without inventing anything. It is built for one person, runs entirely on free service plans, and works as an installable web app on desktop and phone.

This README describes the complete product. Features are added in stages, so some may not be in the code yet.

## What it does

- **Today:** shows what needs attention, such as new matches, upcoming interviews and follow-ups.
- **Resume:** scores a resume and points to the exact lines that could be stronger.
- **Find Jobs:** searches recent developer and design jobs by location, and lists startup founders who are hiring, with contact details they or their company published.
- **Tracker:** logs who you have contacted, with a status and notes for each person.
- **Match:** scores each job against the resume and gives the reasons.
- **Tailor:** suggests one resume change at a time, each to accept or reject.
- **Letters:** drafts cover letters and application emails to review, edit and send.
- **Pipeline:** tracks every application from saved to offer.
- **Prep:** builds interview plans, keeps a bank of real stories to draw on, and holds your own notes as cards.

## How it works

Four rules shape the design:

1. **AI suggests, code scores.** A model may label text, but ordinary code calculates every score, so the same input always gives the same result.
2. **Nothing is invented.** Every suggestion is checked against facts the user has confirmed.
3. **Unknown stays unknown.** Missing details are shown as missing. They never count as zero or as a match.
4. **The user decides.** The app never changes a resume or sends an application by itself.

```mermaid
flowchart LR
  Client[Web app] --> Supabase[(Supabase<br/>login, data, files)]
  Client --> Server[API server]
  Server --> AI[AI models]
  Collector[Job collector] --> Supabase
```

| Part | Technology |
| --- | --- |
| Web app | Angular, TypeScript |
| API server | Node.js, TypeScript |
| Data, login and files | Supabase (Postgres) |
| Job collector | TypeScript on GitHub Actions |
| Hosting | Vercel for the web app, Render for the API server |

## Project structure

```text
client/       Web app
  public/     Logos, icons and images
  src/        Features, shared components, navigation and styles
backend/      Everything that runs outside the browser
  server/     API server
  supabase/   Database migrations and security tests
```

## Installation

### You need

- [Node.js](https://nodejs.org): the version in [`.node-version`](.node-version), or a later 24.x release
- A free [Supabase](https://supabase.com) project
- An authenticator app, such as Google Authenticator

### 1. Get the code

```bash
git clone https://github.com/PraneethDoesDesignz/nuvo-ai.git
cd nuvo-ai
npm ci --prefix client
npm ci --prefix backend
```

### 2. Set up Supabase

In the Supabase dashboard:

1. When creating the project, keep the **Data API** on, turn **off** automatic access for new tables, and turn **on** automatic row-level security.
2. Under **Authentication**, add one user with an email and password.
3. Turn off new sign-ups.

### 3. Add your settings

Copy `.env.example` to `.env` in the main folder and fill it in.

| Variable | Where to find it | Secret |
| --- | --- | --- |
| `SUPABASE_URL` | **Connect** in the Supabase dashboard | No |
| `SUPABASE_PUBLISHABLE_KEY` | **Project Settings → API Keys** | No |
| `SUPABASE_DB_URL` | **Connect → Direct → Session pooler** | **Yes** |
| `GROQ_API_KEY` | A free key from [console.groq.com](https://console.groq.com). Turn on zero data retention in its data controls first. | **Yes** |
| `GEMINI_API_KEY` | Optional. A free key from [aistudio.google.com](https://aistudio.google.com/apikey), used to rewrite the resume and for the chat. On the free plan, Google may use what you send to improve its products. Without this key, Groq does both. | **Yes** |

Git ignores `.env`. Only the first two values are copied into the web app.

### 4. Create the database tables

```bash
cd backend
npx supabase@3 login
npx supabase@3 link --project-ref YOUR_PROJECT_REF
npx supabase@3 db push --remote
```

`YOUR_PROJECT_REF` is the first part of your project URL: `https://YOUR_PROJECT_REF.supabase.co`.

### 5. Start the app

From the main folder, start the web app and the API server in two terminals:

```bash
npm start --prefix client
```

```bash
npm start --prefix backend
```

Only resume scoring needs the API server.

Open [http://localhost:4200](http://localhost:4200), sign in, and scan the QR code with your authenticator app.

## Commands

Run these inside the folder shown.

| Folder | Command | What it does |
| --- | --- | --- |
| `client` | `npm start` | Starts the web app on port 4200 |
| `client` | `npm run build` | Builds the web app for release |
| `client` | `npm test` | Runs the web app tests |
| `backend` | `npm start` | Starts the API server on port 3000 |
| `backend` | `npm run test:server` | Runs the API server tests |
| `backend` | `npm run test:db` | Checks the database access rules on a temporary local database |
| `backend` | `npm run typecheck` | Checks the backend's types |

## Deployment

- **Web app:** import the repository into Vercel, set the root directory to `client`, and add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `API_URL` (the address of the API server) as environment variables.
- **API server:** create a Blueprint in Render from this repository. It reads [`render.yaml`](render.yaml) and asks for the secret values. Set `APP_ORIGIN` to the address of the web app.

## Security

- One account, with sign-ups turned off and an authenticator code required.
- Every table uses row-level security, and personal data can only be read after the authenticator step.
- Background jobs use restricted database roles that cannot read a resume.
- No secrets are stored in this repository.

## Credits

Designed and built by [PraneethDoesDesignz](https://github.com/PraneethDoesDesignz) in an AI-assisted workflow with [Claude](https://claude.com/claude-code) by Anthropic.

- Icons: [Lucide](https://lucide.dev), ISC License
- Fonts: Manrope, Inter and Figtree, SIL Open Font License
