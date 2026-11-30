# ClipCaptions Background Worker

Processes private media ingest (probe, preview transcode, Deepgram Nova-3 transcription) and revision-pinned H.264/AAC MP4 exports up to 4K (`2160p`).

## Verified HarfBuzz / Devanagari Renderer Selection

Hindi and other complex Indic scripts use FFmpeg with libass, FriBidi and HarfBuzz. The ASS filter requests complex shaping and the generated style uses zero letter spacing to preserve vowel signs and conjuncts.

- **Windows Development**:
  - The bundled `ffmpeg-static` (`v6.1.1-essentials_build-www.gyan.dev`) already includes `--enable-libass --enable-libfribidi --enable-libharfbuzz`.
  - To override with a system FFmpeg build (e.g. `winget install Gyan.FFmpeg`), set `FFMPEG_PATH` and `FFPROBE_PATH` in `.env.local`.
- **Production Linux / Docker Worker**:
  - The image uses the official Node.js 24 LTS Bookworm image and Debian's `ffmpeg` package. Production requires runnable executables at `/usr/bin/ffmpeg` and `/usr/bin/ffprobe`. Supply worker configuration through the runtime environment or secret store.
  - The build copies the repository's caption fonts, including `NotoSansDevanagari-Bold.ttf`, into `/app/public/fonts`.
  - The render preflight exercises the ASS filter and checks that libass activates the FriBidi and HarfBuzz complex shaper. Debian links these libraries through libass. FFmpeg's own HarfBuzz configure flag is for its drawtext filter.

## Smoke Test

Run the synthetic Hindi, mixed-script and English MP4 smoke with local development binaries:

```bash
pnpm --dir worker build
pnpm --dir worker test:hindi
```

From the repository root, build and test the final image without credentials:

```bash
docker build -f worker/Dockerfile -t clipcaptions-worker .
docker run --rm --network none --read-only --tmpfs /tmp:rw,noexec,nosuid,nodev,size=256m \
  --cap-drop ALL --security-opt no-new-privileges --cpus 2 --memory 1g --pids-limit 128 \
  clipcaptions-worker node dist/smoke-hindi-render.js
```

Use the [launch runbook](../docs/launch-verification.md#worker-image-and-runtime-acceptance) to record provenance and check deployment containment.
