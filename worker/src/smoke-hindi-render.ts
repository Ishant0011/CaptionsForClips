import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import assert from "assert/strict";
import { resolveMediaBinaries } from "./config";
import {
  buildAssScript,
  renderExportArtifact,
  verifyFfmpegComplexShaping,
} from "./render";

async function main() {
  const { ffmpegPath, ffprobePath } = resolveMediaBinaries();
  const fontsDir = path.resolve(
    __dirname, process.env.NODE_ENV === "production" ? "../public/fonts" : "../../public/fonts"
  );
  for (const font of ["NotoSansDevanagari-Bold.ttf", "PlayfairDisplay-Bold.ttf"]) {
    fs.accessSync(path.join(fontsDir, font), fs.constants.R_OK);
  }

  const workDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "clipcaptions-hindi-smoke-")
  );
  try {
    const hasShaping = await verifyFfmpegComplexShaping(ffmpegPath, workDir);
    if (!hasShaping) {
      throw new Error(`FFmpeg at ${ffmpegPath} did not activate libass complex shaping.`);
    }
    const sampleClip = path.join(workDir, "synthetic.mp4");
    execFileSync(ffmpegPath, [
      "-v", "error", "-f", "lavfi", "-i", "color=c=black:s=720x1280:r=24:d=7",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", sampleClip,
    ], { timeout: 10_000, stdio: "ignore" });

    const hindiCues = [
      {
        id: "h-1",
        start_ms: 400,
        end_ms: 3600,
        text: "बेहतरीन शॉर्ट-फॉर्म क्लिप्स दर्शकों को जोड़ते हैं · Pro",
        timing_mode: "word" as const,
        words: [
          { id: "w1", text: "बेहतरीन", start_ms: 400, end_ms: 1000 },
          { id: "w2", text: "शॉर्ट-फॉर्म", start_ms: 1000, end_ms: 1600 },
          { id: "w3", text: "क्लिप्स", start_ms: 1600, end_ms: 2100 },
          { id: "w4", text: "दर्शकों", start_ms: 2100, end_ms: 2600 },
          { id: "w5", text: "को", start_ms: 2600, end_ms: 2900 },
          { id: "w6", text: "जोड़ते", start_ms: 2900, end_ms: 3200 },
          { id: "w7", text: "हैं", start_ms: 3200, end_ms: 3400 },
          { id: "w8", text: "·", start_ms: 3400, end_ms: 3500 },
          { id: "w9", text: "Pro", start_ms: 3500, end_ms: 3600 },
        ],
      },
      {
        id: "h-2",
        start_ms: 3800,
        end_ms: 6800,
        text: "क्षत्रिय ज्ञान और स्पष्ट प्रभाव के साथ ClipCaptions",
        timing_mode: "cue" as const,
        words: [],
      },
    ];

    const ass = buildAssScript({
      width: 720,
      height: 1280,
      style: {
        preset: "word-highlight",
        fontSize: "md",
        verticalPosition: 16,
        fontFamily: "noto-devanagari",
        textColor: "#FFFFFF",
        activeWordColor: "#A99AF2",
        highlightBgColor: "#34304A",
        highlightBgOpacity: 95,
        letterSpacing: "wide",
      },
      cues: hindiCues,
      fontName: "Noto Sans Devanagari",
    });

    if (!ass.includes(",100,100,0,0,")) {
      throw new Error("Expected ASS Spacing=0 for Devanagari script.");
    }
    if (!ass.includes("शॉर्ट-फॉर्म") || !ass.includes("क्षत्रिय")) {
      throw new Error("Devanagari word clusters were altered in ASS output.");
    }

    const hindiRes = await renderExportArtifact({
      format: "mp4",
      resolutionTier: "720p",
      mediaKind: "video",
      sourceMediaPath: sampleClip,
      usedPreviewSource: false,
      sourceRotationDeg: 0,
      durationMs: 7000,
      style: {
        preset: "word-highlight",
        fontSize: "md",
        verticalPosition: 16,
        fontFamily: "noto-devanagari",
        textColor: "#FFFFFF",
        activeWordColor: "#A99AF2",
        highlightBgColor: "#34304A",
        highlightBgOpacity: 95,
      },
      cues: hindiCues,
      workDir,
      ffmpegPath,
      ffprobePath,
      maxRuntimeMs: 60_000,
      maxOutputBytes: 100 * 1024 * 1024,
      renderThreads: 2,
      fontName: "Noto Sans Devanagari",
      fontsDir,
    });

    const engDir = path.join(workDir, "eng");
    fs.mkdirSync(engDir, { recursive: true });
    const engRes = await renderExportArtifact({
      format: "mp4",
      resolutionTier: "480p",
      mediaKind: "video",
      sourceMediaPath: sampleClip,
      usedPreviewSource: false,
      sourceRotationDeg: 0,
      durationMs: 4000,
      style: {
        preset: "clean",
        fontSize: "md",
        verticalPosition: 14,
        fontFamily: "playfair-display",
        textColor: "#F2F1F6",
        activeWordColor: "#A99AF2",
      },
      cues: [
        {
          id: "e-1",
          start_ms: 400,
          end_ms: 3200,
          text: "Make every word land in Playfair Display.",
          timing_mode: "word",
          words: [
            { id: "ew1", text: "Make", start_ms: 400, end_ms: 900 },
            { id: "ew2", text: "every", start_ms: 900, end_ms: 1400 },
            { id: "ew3", text: "word", start_ms: 1400, end_ms: 1900 },
            { id: "ew4", text: "land", start_ms: 1900, end_ms: 2300 },
            { id: "ew5", text: "in", start_ms: 2300, end_ms: 2500 },
            { id: "ew6", text: "Playfair", start_ms: 2500, end_ms: 2900 },
            { id: "ew7", text: "Display.", start_ms: 2900, end_ms: 3200 },
          ],
        },
      ],
      workDir: engDir,
      ffmpegPath,
      ffprobePath,
      maxRuntimeMs: 60_000,
      maxOutputBytes: 100 * 1024 * 1024,
      renderThreads: 2,
      fontName: "Playfair Display",
      fontsDir,
    });

    for (const result of [hindiRes, engRes]) {
      const readFrame = (time: string) => execFileSync(ffmpegPath, [
        "-v", "error", "-ss", time, "-i", result.outputPath,
        "-frames:v", "1", "-pix_fmt", "gray", "-f", "rawvideo", "-",
      ], { timeout: 10_000, maxBuffer: 2 * 1024 * 1024 });
      const before = readFrame("0");
      const during = readFrame("1.2");
      assert.equal(before.length, result.width * result.height);
      assert.equal(during.length, before.length);
      assert.ok(before.every((pixel) => pixel < 32), "Expected a blank frame before captions.");
      assert.ok(during.some((pixel) => pixel > 180), "Expected visible captions on the black frame.");
    }

    const outFrame = process.env.SMOKE_OUT_FRAME?.trim();
    if (outFrame) {
      execFileSync(
        ffmpegPath,
        [
          "-y",
          "-ss",
          "1.2",
          "-i",
          hindiRes.outputPath,
          "-frames:v",
          "1",
          "-q:v",
          "2",
          outFrame,
        ],
        { stdio: "ignore" }
      );
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          ffmpegPath,
          ffprobePath,
          hasHarfBuzzComplexShaping: hasShaping,
          hindiMp4: {
            width: hindiRes.width,
            height: hindiRes.height,
            bytes: hindiRes.sizeBytes,
          },
          englishPlayfairMp4: {
            width: engRes.width,
            height: engRes.height,
            bytes: engRes.sizeBytes,
          },
        },
        null,
        2
      )
    );
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("HINDI_SMOKE_FAILED:", err);
  process.exit(1);
});
