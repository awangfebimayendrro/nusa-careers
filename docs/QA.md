# Validation record

## Live workflow

A Chrome session used a fictional CV, synthetic audio and a virtual camera with Gemini Live on the hosted demo. The chosen role was Digital Marketing Specialist. The test deliberately used a background unrelated to the role. No actual applicant data was needed.

| Check | Observed outcome |
| --- | --- |
| PDF upload and AI screening | Successful, 0/100 |
| Interviewer captions | Opening, 10 questions and closing matched model output |
| Pauses during answers 3 and 8 | Both halves preserved after two seconds of silence |
| Interruptions and overlapping audio starts | Zero detected |
| Automatic finish | 10 answers submitted without clicking hang up |
| Result page | 80/100, transcript and playable WebM |
| Candidate captions | Late fragments were missing during the live test |

The final transcript matched all ten provider responses. The score illustrates feedback on a synthetic exercise and does not measure person-to-job suitability.

## Fix and regression tests

Late candidate captions previously depended on the listening state. A separate display now accepts late fragments. A local Chrome regression checked ten simulated delayed captions, transcript assembly and the visibility toggle. The panel change has not been reverified in a paid full call. No physical phone or real microphone was certified in this test.

| Command | Scope |
| --- | --- |
| `npm test` | Offline checks covering plan validation, scoring, contact masking, ticket integrity, passwords, turn boundaries and transcript ordering |
| `node tests/pdf.mjs` | Read the included synthetic PDF through the browser extraction code |
| `node tests/late-captions.mjs` | Verify late text in a narrow Chrome viewport |
| `npm run build` | Next.js production build |

The browser scripts require Chrome. They use local fixtures and do not consume AI quota.

## Manual acceptance checklist

- Open a role, review qualifications and upload a fictional document.
- Inspect the score and source excerpts. Decline camera permission once before starting, then retry with permission.
- Use a headset. Pause mid-answer and check the next question only starts once the answer ends.
- Verify the closing script plays automatically and both device indicators stop.
- Compare the transcript against spoken numbers. Play both sides of the conversation and download the recording before closing the tab.
- Confirm unauthenticated sessions cannot access admin settings.

## Offline regression coverage

The current tests include role-specific partial credit, empty evidence, invalid indices, out-of-order reviews, unsupported quotes and relevance caps. A response with a zero relevance label receives zero points even when all dimensions are high. These checks validate scoring arithmetic and data handling. They do not establish model accuracy.

Run the built application on 127.0.0.1 port 3292 and execute node tests/scan.mjs with Chrome installed. The test creates an image-only PDF and intercepts the screening request in the browser. No provider credentials are required.
