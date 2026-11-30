import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(new URL("../worker/package.json", import.meta.url));
const { buildMinimalToolEnv } = require("./dist/security");
const { probeMedia } = require("./dist/media");
const { transcribeAudio } = require("./dist/transcribe");
const probe = process.env.FFPROBE_PATH || require("ffprobe-static").path;
const ffmpeg = process.env.FFMPEG_PATH || require("ffmpeg-static");
const dir = mkdtempSync(path.join(tmpdir(), "cc-security-"));
const realFetch = globalThis.fetch;
try {
  const wav = path.join(dir, "synthetic.wav");
  const invalid = path.join(dir, "invalid.wav");
  const generated = spawnSync(ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "sine=440:duration=1", wav], { timeout: 10000 });
  assert.equal(generated.status, 0, String(generated.stderr ?? generated.error));
  writeFileSync(invalid, "this is not audio");
  assert.equal((await probeMedia(wav, probe)).mediaKind, "audio");
  await assert.rejects(probeMedia(invalid, probe));
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(probeMedia(wav, probe, abort.signal), /aborted/i);
  const childEnv = buildMinimalToolEnv();
  for (const key of ["SUPABASE_SERVICE_ROLE_KEY", "DEEPGRAM_API_KEY", "GEMINI_API_KEY"]) {
    assert.equal(Object.hasOwn(childEnv, key), false);
  }

  let requests = 0;
  globalThis.fetch = async (url, options) => {
    requests++;
    const endpoint = new URL(url);
    assert.equal(endpoint.origin, "https://api.deepgram.com");
    assert.equal(endpoint.searchParams.get("mip_opt_out"), "true");
    assert.equal(options.redirect, "error");
    return new Response(JSON.stringify({ results: { channels: [] } }));
  };
  await transcribeAudio({ wavPath: wav, mode: "deepgram", deepgramApiKey: "placeholder", originalFilename: "synthetic.wav" });
  assert.equal(requests, 1);
  console.log("Synthetic media, invalid container, and mocked Deepgram request passed.");
} finally {
  globalThis.fetch = realFetch;
  rmSync(path.join(dir, "synthetic.wav"), { force: true });
  rmSync(path.join(dir, "invalid.wav"), { force: true });
  rmdirSync(dir);
}
