# Nusa Careers — AI CV Screening & Live Voice Interviews

Practice a job interview in Bahasa Indonesia, from the first CV check to feedback on each answer. Nusa compares your CV with the requirements of a sample role, then uses Gemini Live to ask follow-up questions based on what you say. Review your score alongside the supporting excerpts, transcript and recording.

[Try the live demo](https://nusa-careers.vercel.app/) · [Sample CV](docs/CV-Uji-HR.pdf) · [Engineering notes](docs/ENGINEERING.md) · [QA report](docs/QA.md)

![Nusa Careers job catalog](docs/images/jobs.png)

## Scope

Nusa is a self-service practice project. It covers CV extraction and evidence matching, an adaptive voice interview, and feedback on the recorded answers. The admin panel configures roles and interview settings. It has no candidate inbox, hiring pipeline, ranking or selection decision. No account is required for practice.

## What to try

1. Open **HR Recruitment & Administration Staff** and review the qualifications.
2. Upload the [fictional HR CV](docs/CV-Uji-HR.pdf) and select **Unggah**. Expand a criterion to inspect the source excerpts behind its score.
3. Select **Take interview**, check your camera and microphone, and consent to recording. Use Chrome and headphones. A voice check precedes the questions.
4. Leave a moment of background sound during the device check. Answer in Indonesian. The microphone normally detects pauses. If it keeps listening after you finish, press **Selesai menjawab** during an active answer. The default interview has ten questions and closes automatically. Review your feedback, transcript and recording before closing the tab.

The public demo has usage limits. Use synthetic data only. Starting an interview consumes the attempt for that CV and role for 30 days. These example roles are for practice. No job application is submitted.

## Feedback report

Review the competency bars, supporting quotes and improvement notes per question. Jump to the corresponding recording segment, or choose **Cetak / Simpan PDF** and save a local PDF from the browser print dialog. Feedback is generated in the existing screening and final assessment requests. Tests use fixtures and never require Gemini credits.

## Implementation highlights

| Problem | Implementation |
| --- | --- |
| Feedback should be traceable | CV criteria use role-specific weights and 0–4 evidence levels. Each interview answer is capped by relevance and validated against its quoted text. See [scoring](lib/ai.js). |
| A thinking pause can trigger an interruption | A [voice gate](lib/voiceGate.js) buffers the start of speech and waits for about 3.2 seconds of silence. The [call controller](lib/live.js) suppresses model playback during the candidate's turn. |
| Transcription fragments can arrive late | [Separate transcript buffers](lib/transcript.js) keep the next question independent of the last answer. [Candidate captions](lib/captions.js) have their own display. |
| Interview recordings are personal | MediaRecorder mixes microphone and interviewer audio with local video. The recording stays in the tab and can be downloaded as WebM. |
| Recruiters need configurable interviews | The admin panel controls provider, voice, scripts, question distribution and scoring rubrics per role. It does not list candidate sessions. |

<details>
<summary>Desktop and mobile job detail screens</summary>

![Desktop job detail](docs/images/detail.png)

<img src="docs/images/mobile.png" width="320" alt="Mobile job detail">

</details>

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
node scripts/setup.mjs
npm run dev
```

Open [localhost:3000](http://localhost:3000). The setup script creates a private local configuration with fresh random secrets. Existing `.env.local` files are preserved. No Supabase account is required for local file storage.

**Enable AI** by signing in at [/admin-ai](http://localhost:3000/admin-ai) with username `admin` and the generated `ADMIN_PASSWORD` in your own `.env.local`. Enter your Gemini API key, test the text model and save. An account with access to the configured Gemini Live model is required for interviews. OpenAI is optional for text feedback. Provider calls may incur charges. No keys or paid credits are included.

## Evaluation results and limits

These are functional checks, not estimates of model accuracy.

| Check | Observed result |
| --- | --- |
| Offline regression after the voice gate change | 22 tests passed. Production builds passed after the redaction, scoring and voice changes. |
| Early exit with 10 planned questions | One perfect response yields 10/100 overall, four yield 40/100. An individual response still displays its own score. |
| Synthetic microphone input | Constant noise at three amplitudes did not trigger an answer. Speech followed by the same noise ended automatically. Manual completion produced one end event. |
| Earlier hosted Data Analyst exercise | Synthetic CV 100/100 and interview 58/100. The two unrelated answers and one admission of no knowledge received zero. Some technical answers received high scores without addressing the question directly. |

The overall interview score divides the sum of unrounded weighted answer points by the configured question count. Missing responses contribute zero, including when the transcript is lost or the connection drops. The sound check is excluded. A session with no recorded answers has no assessment.

No human-labelled reference set or repeatability study was used. The earlier hosted exercise predates the current changes. Its scores cannot establish agreement with human reviewers, fairness or reliability. Evidence matching can miss context, and speech recognition can mishear numbers. Steady synthetic noise does not reproduce overlapping speakers, music or all physical microphones.

Phone masking is heuristic. It recognises Indonesian mobile and area codes, explicitly labelled contacts and international dialing prefixes. Unlabelled local numbers can be ambiguous. Never rely on it to anonymize real personal data.

## Verification

```sh
npm test
npm run build
node tests/pdf.mjs
node tests/late-captions.mjs
```

The browser tests use locally installed Google Chrome. The CI workflow is designed to run tests and builds for pushes and pull requests without provider credentials. See the [test report and limitations](docs/QA.md).

## Deployment and data handling

The application uses Next.js App Router, React, Supabase Postgres and Vercel. See [deployment instructions](docs/ENGINEERING.md#deployment) for required settings. Secrets belong only in server environment variables or the encrypted admin configuration.

The browser extracts text from PDF and DOCX files. Pages without text use local Indonesian OCR. Selected text, microphone audio and transcripts leave the browser for processing. Basic redaction cannot guarantee anonymity. The scores are coaching feedback, not validated employment assessments. Do not use this project to automate hiring decisions.
