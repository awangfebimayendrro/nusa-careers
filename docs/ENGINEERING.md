# Engineering notes

Nusa is a self-service interview practice application. The portfolio focuses on the candidate experience and a separate AI configuration screen.

## Data flow

```mermaid
flowchart LR
  B[Browser] -->|CV excerpts and final transcript| N[Next.js API]
  N -->|Text feedback| T[Gemini or OpenAI]
  N -->|Encrypted settings and usage counters| S[(Supabase)]
  N -->|Short-lived session token| B
  B <-->|Audio and captions| G[Gemini Live]
  B -->|Local camera and mixed audio| R[WebM in browser memory]
```

The [action route](../app/api/action/route.js) verifies the request origin and checks session tickets before processing the interview. The API returns a short-lived Live token to the browser. Server keys stay out of the client bundle. Anonymous users can browse without creating an account.

### Turn handling

The microphone sends mono PCM at 16 kHz. A short pre-speech buffer preserves the start of an answer. The default 3.2 second pause extends to 5.5 seconds if a partial transcript ends on an unfinished connector. Without a live partial transcript the default applies. After sustained silence, the browser tells the model that the candidate has finished. The configured number of turns excludes the sound check. At the end the client suppresses a potential extra reply, requests the closing script and drains playback before stopping the recorder.

The two caption streams may arrive out of order. Candidate fragments are appended to the current answer independently of interviewer fragments. A dedicated display prevents a late fragment from replacing the next question.

### Scoring and limits

The text provider maps rubric criteria to evidence indices. CV ratings use 0–4 levels weighted by role. Each answer is rated against the question and the selected role. The server checks that the quote exists in that answer, caps all dimensions at its relevance level and averages the weighted points across submitted answers. Unverified quotes contribute zero. The arithmetic is deterministic for a given mapping. Evidence selection and speech recognition can vary. The client supplies the transcript. It is unsuitable as a tamper-proof assessment.

The attempt limit applies to normalized CV text and role. It cannot verify a person's identity. The user can lose access to the recording by closing the tab. The silence threshold may treat a long pause as an answer boundary. No audio is sent to a second provider for recording storage.

## Deployment

1. Create your own Supabase project. Apply [001_private.sql](../supabase/migrations/001_private.sql) once in the SQL editor. Review the permissions before opening access.
2. Import this repository in Vercel as a Next.js project with the repository root as the build directory. Keep the default install step so the PDF.js worker is copied.
3. Configure server variables using [.env.example](../.env.example). Set `NUSA_LOCAL=false`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, a unique `ADMIN_PASSWORD` of at least 12 characters and a persistent random `NUSA_SECRET`. Generate the latter privately with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
4. Configure Gemini in the admin panel or with `GEMINI_API_KEY`. Confirm text and Live model access. OpenAI can be selected separately for screening and feedback. Keep secrets out of variables prefixed NEXT_PUBLIC.
5. Set provider spending limits and the application's daily caps. For public traffic configure both Turnstile keys. Use different credentials and databases for staging and production. Redeploy after environment changes.
6. Verify the catalogue, admin authentication and a synthetic CV. Test microphone, camera, audio playback, transcript and download in HTTPS. Revert to the last working Vercel deployment if needed. Database migrations are separate from application rollback.

Local files are intended for a single development process. Keep the encryption secret stable to retain access to saved settings. Rotate any exposed provider key at its issuer and replace it in the dashboard. Never attach logs, CVs, tokens or recordings to public issues.
