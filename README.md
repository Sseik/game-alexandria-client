# Game Alexandria Client

Web client for launching games remotely on desktop via Supabase Realtime.

## Setup

1. Copy `.env.example` to `.env.local`
2. Fill Supabase URL and anon key
3. Install and run:

```bash
npm install
npm run dev
```

Runs on `http://localhost:5174`.

## Notes

- Login with the same account as desktop app.
- If launch channel does not react, set your desktop numeric user ID in the UI.
- Keep `.env.local` private.
