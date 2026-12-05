# PenangLang: Fair Refund

A damage claim goes through three stages: a 3D scan of the item, AI validation of the evidence, and a human jury that makes the final call.

| Stage | Folder | What it does |
|---|---|---|
| 1. Scan | `evidence-poc/` | Camera capture, a solid 3D model of the item, and the damage found on it. |
| 2. AI validation | `jury/` | Checks the chat, the complaint against the scan, the cause of damage, the timeline and the history. Weighs each finding for the buyer or the seller and writes a neutral brief. |
| 3. Human jury | `jury/` | People vote on their phones as buyers and sellers. The AI's own recommendation stays sealed until voting closes. |

## Run both together

Needs Node 20.12 or newer.

```bash
npm run setup
```

```bash
npm start
```

- Scanner: http://127.0.0.1:4173
- Fair Refund: http://localhost:3000

On the Fair Refund home page, **Import scan from scanner** pulls the scan, photos, defects and 3D model from the scanner, runs the AI validation, and opens the case for the jury.

## Settings

Copy `jury/.env.example` to `jury/.env` and fill in:

- `OPENAI_API_KEY` and `OPENAI_MODEL` (a model that accepts images) for live AI validation. Without them the app still runs, on saved sample output labelled "Sample data".
- `PUBLIC_URL`: the address phones use to reach Fair Refund (a tunnel to port 3000). The QR code points here.

`SCANNER_PORT` and `JURY_PORT` change the ports used by `npm start`.

## Deploy

The demo runs as one always-on web service: one start launches the scanner in the background and Fair Refund on the public port. `render.yaml` describes it for [Render](https://render.com):

1. In Render choose **New > Blueprint** and pick this repository.
2. Enter `OPENAI_API_KEY` when asked.
3. Open the address Render gives you.

Things to know about a public deployment:

- `AI_DAILY_LIMIT` (60 in `render.yaml`) caps how many new claims are accepted per day, because anyone with the link can start a paid AI run.
- Cases and votes live in memory, so they reset when the service restarts or sleeps. Keep it to one instance.
- The scanner's demo photos show the event room with people in the background.
- It is not suited to serverless hosts such as Vercel, which do not keep one server running.

## What is live and what is prepared

- The scanner shows a prepared phone result; new camera captures are not analysed (see `evidence-poc/README.md`).
- The AI validation and the neutral brief are live model calls.
- Orders, chats and claim history are sample records in `jury/data/orders/`.
- The photo in the earbuds sample claim is AI-generated, not a real scan.
- Votes and cases are kept in memory and reset when the server restarts.

## Tests

```bash
npm test
```
