# Campus Events, ClassWork & Got It Portal

Full-stack TypeScript web application featuring **Overview**, **ClassWork**, **EveCall**, and **Got It** (Lost & Found verification), plus a floating **Buddy** AI assistant.

## Key Features

- **Authentication & Role Separation**: Student and Staff accounts with `scrypt` password hashing, HMAC-signed HTTP-only session cookies, and staff-only verification endpoints.
- **Overview & Attendance Calculator**: Live attendance progress ring and exact 75% threshold math (e.g., `8/16` computes `16` consecutive classes needed to reach `75%`, plus safe-to-skip buffer once above `75%`).
- **ClassWork**: Track real courses, log attended/missed classes, and manage deliverables.
- **EveCall**: Campus events and notices with high-contrast color-coded categories (`State Level Events`, `Official Holidays`, `Extra Classes & Workshops`, `Club Events`), Schedule Radar pinning, and `.ics` iCalendar export.
- **Got It (Lost & Found)**: Private trait storage (stripped from non-staff API responses), anti-vague claim verification engine, and a Staff Verification Panel for approving/resolving claims.
- **Buddy AI Assistant**: Floating drawer powered server-side by `@google/genai` (`gemini-4-hydrogen`) grounded in your real courses, attendance, and events.
- **Editable Branding**: Defaults to `Site Name (TBD)` and `Tagline to be decided`, editable directly from the header or footer.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Create a Student or Staff account directly on the sign-in gate (no seeded fake users).

## Testing & Pre-Deploy Checks

```bash
npm test          # Run unit tests + end-to-end HTTP & RBAC security tests
npm run lint      # Run TypeScript compiler check
npm run build     # Build production frontend bundle
npm run check:safety # Scan src/ and server/ for leaked secrets
```

## Database & Deployment

- **Supabase / PostgreSQL**: Run `supabase/schema.sql` in your Supabase SQL Editor to create tables and Row Level Security policies.
- **Environment Variables**: See `.env.example` (`GEMINI_API_KEY`, optional `STAFF_PASSCODE`, optional `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).
- **Vercel**: Configured via `vercel.json`.
