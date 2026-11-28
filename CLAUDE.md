# Project Handoff & Context (`CLAUDE.md`)

Use this file directly in **Claude** or **Claude Code** to understand the codebase, design system, rules, and architecture before making any changes.

---

## 1. Project Overview & Non-Negotiable Rules

This is a **full-stack React + TypeScript + Express** web application for campus events, official notices, coursework tracking, and schedule management (**EveCall**).

### Product Rules Established by the Owner
1. **Zero Fake / Placeholder Data**: Do **not** seed fabricated student names, professor names, attendance percentages, prize pools, fake phone extensions, or mock events. All views start clean with actionable empty states and persist real user-entered records.
2. **Website Name & Tagline Are TBD (Editable)**: The header and footer default to `"Site Name (TBD)"` and `"Tagline to be decided"`, editable at runtime via the Brand Editor modal and persisted in `localStorage`. Do not hardcode a permanent brand name unless explicitly instructed.
3. **Clean, Uncluttered Layout**: Centered `1280px` max-width container, generous spacing, single-level frosted glass cards (`.mirror-card`), clean 3-zone top bar, and zero noisy floating badges or nested card clutter.
4. **Visible, High-Contrast Category Colors**: Event categories must remain immediately distinguishable on both the filter bar and event cards:
   - **State Level Events (`state`)**: Blue (`bg-blue-100 text-blue-800 border-blue-300`, active `bg-blue-700 text-white`, dot `bg-blue-600`)
   - **Official Holidays (`holiday`)**: Amber (`bg-amber-100 text-amber-900 border-amber-300`, active `bg-amber-600 text-white`, dot `bg-amber-600`)
   - **Extra Classes & Workshops (`classes`)**: Emerald (`bg-emerald-100 text-emerald-900 border-emerald-300`, active `bg-emerald-700 text-white`, dot `bg-emerald-600`)
   - **Club Events (`club`)**: Violet (`bg-violet-100 text-violet-900 border-violet-300`, active `bg-violet-700 text-white`, dot `bg-violet-600`)

---

## 2. Tech Stack & Scripts

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Backend**: Express (`server.ts`) serving Vite middleware in dev and `dist/` in production
- **AI SDK**: `@google/genai` (server-side only, using `gemini-4-hydrogen`)
- **Icons & Fonts**: Google Fonts `Plus Jakarta Sans` + `Material Symbols Outlined` (loaded in `index.html`)

### Commands
```bash
npm install          # Install dependencies
npm run dev          # Start Express + Vite dev server on port 3000 (tsx server.ts)
npm run build        # Build production frontend bundle to dist/
npm run lint         # Run TypeScript check (tsc --noEmit)
npm start            # Run production server (node server.ts)
```

### Environment Variables (`.env.example`)
- `GEMINI_API_KEY`: Used **only** server-side in `server.ts` for `/api/bud`. Never expose in client code or `VITE_*` vars.
- `PORT`: Optional (defaults to `3000`).

---

## 3. File Structure

```text
/
├── index.html                        # Loads Plus Jakarta Sans & Material Symbols Outlined
├── metadata.json                     # App metadata
├── package.json                      # Scripts & dependencies
├── server.ts                         # Express server (/api/bud, /api/ical, Vite middleware)
├── vite.config.ts                    # Vite + Tailwind v4 config
├── design/                           # Original Stitch HTML reference & prompt
└── src/
    ├── main.tsx                      # React root mount
    ├── index.css                     # Tailwind v4 @theme palette tokens & .mirror-card styles
    ├── types.ts                      # Core TypeScript interfaces
    ├── App.tsx                       # Main state, filtering/sorting, persistence, layout
    ├── data/
    │   └── categories.ts             # Default TBD branding & high-contrast category color config
    └── components/
        ├── Header.tsx                # 3-zone top bar (TBD brand editor trigger, 4 tabs, + Add Event)
        ├── AlertCard.tsx             # Clean event/alert card with category badge, bookmark, radar pin, edit/delete
        ├── SidebarRail.tsx           # Schedule Radar (.ics export) + Event Assistant (/api/bud chat)
        ├── Modals.tsx                # BrandEditorModal & EventFormModal (add/edit events)
        └── CompanionViews.tsx        # OverviewView, ClassWorkView, and GotItView
```

---

## 4. Visual Design Tokens (`src/index.css`)

- **Surface & Background**: `#f8f9ff` (`--color-surface`, `--color-background`) with subtle fixed radial ambient glows (top-right warm amber, bottom-left blue, bottom emerald wash).
- **Primary / Secondary / Tertiary**:
  - Primary: `#00288e`, Primary Container: `#1e40af`
  - Secondary: `#006a61`, Secondary Fixed: `#89f5e7`
  - Tertiary: `#4c2e00`, Tertiary Fixed: `#ffddb8`
  - Text: `#0d1c2e` (`on-surface`), `#444653` (`on-surface-variant`), `#757684` (`outline`)
- **Frosted Glass Card (`.mirror-card`)**:
  - `background: rgba(255, 255, 255, 0.72)`
  - `backdrop-filter: blur(24px)`
  - `border: 1px solid rgba(255, 255, 255, 0.85)`
  - `box-shadow: rgba(31, 38, 135, 0.08) 0px 8px 32px 0px, rgba(255, 255, 255, 0.95) 0px 1px 1px 0px inset`

---

## 5. Data Models & Client Persistence

All user data currently persists locally in `localStorage`:
- `ec_branding`: `SiteBranding` (`{ name, tagline }`)
- `ec_events`: `CampusEvent[]` (`id, title, category, date, time?, location?, description, organizer?, linkUrl?, bookmarked, onRadar, createdAt`)
- `ec_courses`: `CourseRecord[]` (`id, code, title, instructor?, schedule?, room?`)
- `ec_tasks`: `TaskRecord[]` (`id, courseCode, title, dueDate?, completed`)
- `ec_notes`: `NoteRecord[]` (`id, title, body, updatedAt`)

---

## 6. Backend API Endpoints (`server.ts`)

### `POST /api/bud`
- **Purpose**: Answers user questions grounded strictly in the real events currently stored in the app.
- **Request Body**: `{ message: string, history?: Array<{ role, text }>, context?: { siteName, events, radarTitles } }`
- **Response**: `{ reply: string }` (or `{ error: string }` on missing key/upstream error).

### `POST /api/ical`
- **Purpose**: Generates a downloadable `.ics` iCalendar file from pinned Schedule Radar events.
- **Request Body**: `{ events: Array<{ id, title, description, location, startIso, endIso }> }`
- **Response**: `text/calendar` attachment (`evecall-events.ics`).

---

## 7. Notes for Next Steps in Claude

When continuing development (e.g., adding a real database, authentication, or admin publishing):
- Replace `localStorage` reads/writes in `src/App.tsx` with backend API calls or a database client while keeping the exact TypeScript interfaces in `src/types.ts`.
- Keep all AI calls server-side in `server.ts` and preserve the clean empty-state-first behavior (no mock records).
- Keep category colors distinct and high-contrast across any new views (calendar grid, analytics, or admin form).
