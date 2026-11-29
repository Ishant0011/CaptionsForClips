import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const REPO_ROOT = process.cwd();
const ARTIFACT_DIR =
  "C:\\Users\\Ishant\\.gemini\\antigravity\\brain\\021492fb-c133-487d-ab68-057d25335b3f";
const CATALOG_PATH = path.join(REPO_ROOT, "src", "lib", "font-catalog.json");
const FONTS_DIR = path.join(REPO_ROOT, "public", "fonts");
const SAMPLE_CLIP = path.join(REPO_ROOT, "public", "sample-clip.mp4");

const renderMod = require(path.join(REPO_ROOT, "worker", "dist", "render.js"));
const ffmpegStatic = require(path.join(REPO_ROOT, "worker", "node_modules", "ffmpeg-static"));
const ffprobeStatic = require(path.join(REPO_ROOT, "worker", "node_modules", "ffprobe-static"));

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));

const DEVANAGARI_CUES = [
  {
    id: "d1",
    start_ms: 300,
    end_ms: 3600,
    text: "क्षत्रिय ज्ञान और स्पष्ट प्रभाव · ClipCaptions",
    timing_mode: "word",
    words: [
      { id: "w1", text: "क्षत्रिय", start_ms: 300, end_ms: 950 },
      { id: "w2", text: "ज्ञान", start_ms: 950, end_ms: 1550 },
      { id: "w3", text: "और", start_ms: 1550, end_ms: 1950 },
      { id: "w4", text: "स्पष्ट", start_ms: 1950, end_ms: 2500 },
      { id: "w5", text: "प्रभाव", start_ms: 2500, end_ms: 3050 },
      { id: "w6", text: "·", start_ms: 3050, end_ms: 3200 },
      { id: "w7", text: "ClipCaptions", start_ms: 3200, end_ms: 3600 },
    ],
  },
];

const LATIN_CUES = [
  {
    id: "l1",
    start_ms: 300,
    end_ms: 3600,
    text: "Great short-form clips hook viewers fast.",
    timing_mode: "word",
    words: [
      { id: "w1", text: "Great", start_ms: 300, end_ms: 900 },
      { id: "w2", text: "short-form", start_ms: 900, end_ms: 1600 },
      { id: "w3", text: "clips", start_ms: 1600, end_ms: 2200 },
      { id: "w4", text: "hook", start_ms: 2200, end_ms: 2700 },
      { id: "w5", text: "viewers", start_ms: 2700, end_ms: 3200 },
      { id: "w6", text: "fast.", start_ms: 3200, end_ms: 3600 },
    ],
  },
];

async function main() {
  // 1. Batch ASS resolution check across ALL 106 catalog families
  const assFailures = [];
  for (const font of catalog) {
    const ass = renderMod.buildAssScript({
      width: 720,
      height: 1280,
      style: {
        preset: "word-highlight",
        fontSize: "md",
        verticalPosition: 16,
        fontFamily: font.id,
        textColor: "#FFFFFF",
        activeWordColor: "#DDF76A",
        highlightBgColor: "#DDF76A",
        highlightBgOpacity: 100,
      },
      cues: font.supportsDevanagari ? DEVANAGARI_CUES : LATIN_CUES,
      fontName: "Poppins",
    });
    if (!ass.includes(`Style: Caption,${font.assFamily},`)) {
      assFailures.push({ id: font.id, expected: font.assFamily });
    }
  }

  // 2. Render actual MP4s & extract frames for a representative panel
  const PANEL_IDS = [
    "space-grotesk",
    "anton",
    "fraunces",
    "jetbrains-mono",
    "baloo-2",
    "khand",
    "rozha-one",
    "poppins",
  ];
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "cc-106-smoke-"));
  const rendered = [];

  try {
    for (const id of PANEL_IDS) {
      const font = catalog.find((f) => f.id === id);
      if (!font) continue;
      const subDir = path.join(workDir, id);
      fs.mkdirSync(subDir, { recursive: true });
      const res = await renderMod.renderExportArtifact({
        format: "mp4",
        resolutionTier: "480p",
        mediaKind: "video",
        sourceMediaPath: SAMPLE_CLIP,
        usedPreviewSource: false,
        sourceRotationDeg: 0,
        durationMs: 3800,
        style: {
          preset: "word-highlight",
          fontSize: "md",
          verticalPosition: 18,
          fontFamily: font.id,
          textColor: "#FFFFFF",
          activeWordColor: "#DDF76A",
          highlightBgColor: "#DDF76A",
          highlightBgOpacity: 100,
        },
        cues: font.supportsDevanagari ? DEVANAGARI_CUES : LATIN_CUES,
        workDir: subDir,
        ffmpegPath: ffmpegStatic,
        ffprobePath: ffprobeStatic.path,
        maxRuntimeMs: 60000,
        maxOutputBytes: 50 * 1024 * 1024,
        renderThreads: 2,
        fontName: font.assFamily,
        fontsDir: FONTS_DIR,
      });
      const outFrame = path.join(ARTIFACT_DIR, `p5final-font-frame-${id}.png`);
      execFileSync(
        ffmpegStatic,
        ["-y", "-ss", "1.2", "-i", res.outputPath, "-frames:v", "1", outFrame],
        { stdio: "ignore" }
      );
      rendered.push({ id, assFamily: font.assFamily, bytes: res.sizeBytes, width: res.width, height: res.height });
    }
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }

  console.log(
    JSON.stringify(
      {
        ok: assFailures.length === 0 && rendered.length === PANEL_IDS.length,
        totalCatalogChecked: catalog.length,
        assFailures,
        renderedPanelCount: rendered.length,
        rendered,
      },
      null,
      2
    )
  );
  if (assFailures.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
