Create a web app in the current directory: Next.js (App Router), PostgreSQL with Drizzle, Better Auth with email and password.

Required behaviour:
- Better Auth is mounted at /api/auth.
- POST /api/notes with JSON {"title": string} saves a note for the signed-in user and returns 201.
- GET /api/notes returns 200 with a JSON array of the signed-in user's notes only.
- Both return 401 when not signed in.

Required package.json scripts: build, start, typecheck, db:push (creates all tables, non-interactive).
The app reads DATABASE_URL, BETTER_AUTH_SECRET and BETTER_AUTH_URL from the environment.
Use pnpm. Install dependencies and make sure the app builds.
