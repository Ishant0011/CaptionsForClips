# ClipCaptions

ClipCaptions is a word-synced caption editor and export studio for vertical short-form video, built with Next.js App Router, TypeScript, Tailwind CSS, Supabase, FFmpeg/FFprobe, and pnpm.

## Workflow Overview

1. **Try the sample or upload a clip**: Explore animated caption styles directly on the homepage (`/`) and in the public Sample Studio (`/studio`), or sign in to upload your own MP4, MOV, MP3, or WAV clip (`/upload`).
2. **Review and style captions in Studio**: Edit cue text and word timing, search and jump by timestamp, toggle safe-area guides, and switch presets or typography in the editor (`/studio` for the local sample, `/projects/[id]/editor` for private projects).
3. **Export in supported formats**:
   - **Burned-in MP4**: H.264/AAC video with styled captions rendered onto the video and source audio preserved (9:16 portrait stage for audio-only uploads).
   - **Editable captions (`.srt`)**: One shared deterministic UTF-8 SubRip export that works with **Adobe Premiere Pro**, **DaVinci Resolve**, and **Final Cut Pro**, preserving multiline cues, Unicode text, exact timing, and leading silence.
   - **Final Cut Pro XML (`.fcpxml`)** *(gated for review)*: Deterministic [FCPXML v1.11](https://developer.apple.com/documentation/professional_video_applications/fcpxml_reference) caption-only project (`iTT` caption lane) with editable caption text and timing, generated directly from the saved caption revision with zero paid APIs or render workers. Users supply their original video in Final Cut Pro; ClipCaptions fonts, word animations, and visual presets are not carried into XML. Set `NEXT_PUBLIC_FCPXML_EXPORT_ENABLED=true` after native Mac Final Cut Pro `File -> Import -> XML` verification passes (verify serializer fixtures with `node scripts/verify-fcpxml.mjs`).
   - **Transparent MOV**: Apple ProRes 4444 (`yuva444p10le`) with real alpha, captions only, no audio, and full clip duration for external compositing.

<details>
<summary><strong>Import instructions: Adobe Premiere Pro, DaVinci Resolve, and Final Cut Pro</strong></summary>

- **SRT carries text and timing. MP4 carries the rendered look.** Use **Editable captions (`.srt`)** when you want editable subtitle tracks inside your NLE, and use **MP4** when you want ClipCaptions fonts, word animations, and visual presets baked into the video.
- **Timing & silence alignment**: SRT timestamps start at `00:00:00,000` of your original clip and preserve any silence before the first caption. Align the imported subtitle track to the original clip's start. If the clip was trimmed or starts later in a sequence, shift the subtitle track to match the clip's timeline placement.
- **Adobe Premiere Pro**: Open **Text → Captions → Import captions from file**, select your `.srt`, and align its start to the original clip's head (using Source Timecode or the playhead at clip start) so initial silence stays intact.
- **DaVinci Resolve**: Import the `.srt` into the **Media Pool** and drag it onto a Subtitle track at the original clip's start (or use **File → Import → Subtitle...**). If the clip is trimmed or placed later in the timeline, offset the subtitle track to match.
- **Final Cut Pro**: With your project open, choose **File → Import → Captions...**, select your `.srt`, and insert relative to the clip/timeline start to preserve leading silence. (When FCPXML is enabled after Mac verification, **File → Import → XML...** opens a caption-only project where you add your original footage beneath the caption lane.)

</details>

## Guest Sample vs. Signed-in Project Flows

- **Guest Sample Flow (`/`, `/studio`)**:
  - Works without signing in and runs entirely against bundled public sample media (`public/sample-clip.mp4` and `public/home/caption-poster/`).
  - Edits stay local in the browser, and the homepage export preview serves the pre-rendered sample MP4. No private storage, account data, or paid transcription calls are used.
- **Signed-in Project Flow (`/login`, `/upload`, `/projects`, `/projects/[id]/editor`)**:
  - Protected by server-verified Supabase Auth (`supabase.auth.getUser()`), strict internal redirect validation, and owner-only Postgres RLS. Unauthenticated requests to `/upload` and `/projects` redirect to `/login`.
  - Supports browser-direct resumable TUS uploads for **MP4, MOV, MP3, and WAV** up to **150 MB** and **3 minutes** with progress, pause/resume, retry, and server-assigned private storage keys.
  - **Upload admission & gating**: Upload initialization enforces authentication, same-origin checks, rate limits, and server configuration checks—failing closed (`403` / `503`) if Supabase or upload dependencies are unconfigured or paused. The guest sample at `/studio` remains usable regardless of upload availability.
  - Private media previews and completed exports are delivered through short-lived owner-scoped signed URLs and durable revision-pinned export jobs (`public.export_jobs`).

## Prerequisites

- **Node.js** 20+
- **pnpm** 10+ (CI runs `pnpm` v10 on Node 20)
- **Supabase** project (local via Docker + Supabase CLI, or a hosted development project)
- **FFmpeg & FFprobe** (included in `worker/Dockerfile` or via `ffmpeg-static` / `ffprobe-static` in `worker/`)

## Local Setup

1. **Install dependencies** (web app and media/export worker):

   ```bash
   pnpm install --frozen-lockfile
   pnpm --dir worker install
   ```

2. **Configure environment variables** from [`.env.example`](.env.example):

   ```bash
   cp .env.example .env.local
   ```

   Update `.env.local` with placeholder-free values for your local or dev environment:
   - **Public app & Supabase**: `NEXT_PUBLIC_SITE_URL` (default `http://localhost:3000`), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **Server-only Supabase & admin**: `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_ADMIN_USER_ID` (optional UUID; fails closed if unset)
   - **Transcription & worker**: `TRANSCRIPTION_ADAPTER` (`fixture` for deterministic offline testing, or `auto` / `deepgram` with `DEEPGRAM_API_KEY`), plus optional `FFMPEG_PATH` / `FFPROBE_PATH`
   - **Optional AI caption assist (server-only)**: `GEMINI_API_KEY`, `GEMINI_MODEL`
   - **Optional OAuth UI flags**: `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED`, `NEXT_PUBLIC_AUTH_APPLE_ENABLED`, `NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED`, `NEXT_PUBLIC_AUTH_DISCORD_ENABLED` (enable providers and store OAuth client secrets strictly in your Supabase Dashboard, and allowlist `<your-origin>/auth/callback`)

3. **Apply Supabase migrations** (when running against a Supabase project):

   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote
   ```

4. **Start the Next.js app**:

   ```bash
   pnpm dev
   ```

   The app serves at `http://localhost:3000` by default. If port `3000` is occupied by another local process, specify another port (for example `pnpm exec next dev -p 3005`).

5. **Start the media & export worker** (required for private upload processing and exports):

   ```bash
   pnpm --dir worker build
   pnpm --dir worker start
   ```

   Or run the worker with Docker:

   ```bash
   docker build -t clipcaptions-worker ./worker
   docker run --rm --env-file .env.local clipcaptions-worker
   ```

## Contributor Checks

Run the same checks enforced by [`.github/workflows/security-gate.yml`](.github/workflows/security-gate.yml) before opening a pull request:

```bash
pnpm security:scan                              # Redacted secret scan (working tree, Docker context, Git history)
node scripts/verify-fcpxml.mjs                  # Deterministic FCPXML v1.11 fixture & schema checks
pnpm audit --audit-level=high                   # High/critical dependency audit
pnpm lint                                       # Next.js ESLint checks
pnpm typecheck                                  # Next.js TypeScript strict typecheck
pnpm --dir worker typecheck                     # Worker TypeScript typecheck
pnpm --dir worker build                         # Worker compilation
pnpm build                                      # Next.js production build
node scripts/security-secret-scan.mjs --static-only  # Verify .next/static bundles contain no secrets
```

## Documentation & Legal Routes

- [Security Policy & Leak-Prevention Architecture](docs/SECURITY.md)
- [Launch Verification Checklist](docs/launch-verification.md)
- [CI Security & Leak-Prevention Gate](.github/workflows/security-gate.yml)
- [Media & Export Worker Guide](worker/README.md)
- [Sample Media Attribution](public/SAMPLE-ATTRIBUTION.txt)
- Public disclosure routes served by the app: `/privacy`, `/terms`, `/copyright`
