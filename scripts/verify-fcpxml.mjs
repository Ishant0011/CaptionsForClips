/**
 * Deterministic FCPXML v1.11 validation & edge-case fixture runner.
 * Verifies:
 *  - Unicode (Hindi/Devanagari + emoji) & XML punctuation escaping (& < > " ')
 *  - Multiline captions (\n preserved)
 *  - Silence gaps & cue near the end
 *  - Fractional frame rates (29.97 = 1001/30000s, 23.976 = 1001/24000s)
 *  - Actionable errors for empty captions & overlapping cues (zero silent drops)
 *  - Exact determinism & zero leakage of URLs/storage keys/credentials
 *  - Apple FCPXML v1.11 structural & attribute conformance
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const srcPath = path.resolve("src/lib/fcpxml.ts");
const source = fs.readFileSync(srcPath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

const mod = { exports: {} };
const fn = new Function("exports", "require", "module", transpiled.outputText);
fn(mod.exports, () => ({}), mod);
const { generateFcpxmlFromCues, FCPXML_SCHEMA_VERSION } = mod.exports;

function assertFcpxmlStructure(xml, expectedCount, expectedFrameDuration) {
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE fcpxml>\n<fcpxml version="1.11">'));
  assert.ok(xml.includes(`frameDuration="${expectedFrameDuration}"`), `Expected frameDuration ${expectedFrameDuration}`);
  assert.ok(xml.includes("<spine>"), "Missing <spine>");
  assert.ok(xml.includes('<gap name="Gap" offset="0s" start="0s"'), "Missing primary storyline <gap>");
  const captions = xml.match(/<caption lane="1" /g) ?? [];
  assert.equal(captions.length, expectedCount, `Expected ${expectedCount} caption elements`);
  // Zero leaks of URLs or storage keys
  assert.ok(!/https?:\/\/|supabase|signed|Bearer|service_role/i.test(xml), "Unexpected URL or secret pattern in FCPXML");
  // Balanced tags sanity
  assert.equal((xml.match(/<caption /g) ?? []).length, (xml.match(/<\/caption>/g) ?? []).length);
  assert.equal((xml.match(/<text /g) ?? []).length, (xml.match(/<\/text>/g) ?? []).length);
}

// 1. Unicode, XML punctuation, multiline, silence gaps, cue near end, 29.97 fps
const richCues = [
  { id: "c1", start_ms: 500, end_ms: 2100, text: 'Watch & learn: <"fast">\nLine two\'s ready!' },
  { id: "c2", start_ms: 5200, end_ms: 7800, text: "नमस्ते दुनिया 🎬\nSecond line" },
  { id: "c3", start_ms: 14500, end_ms: 14980, text: "Final cue near end." },
];
const res2997 = generateFcpxmlFromCues({
  projectTitle: "Creator / Demo & Reel #1",
  revisionNumber: 3,
  cues: richCues,
  clipDurationMs: 15000,
  frameRate: "29.97",
  width: 1080,
  height: 1920,
  language: "en",
});
assert.equal(res2997.ok, true);
assert.equal(res2997.schemaVersion, FCPXML_SCHEMA_VERSION);
assert.equal(res2997.filename, "creator-demo-reel-1-rev3.fcpxml");
assertFcpxmlStructure(res2997.xml, 3, "1001/30000s");
assert.ok(res2997.xml.includes("Watch &amp; learn: &lt;&quot;fast&quot;&gt;\nLine two&apos;s ready!"));
assert.ok(res2997.xml.includes("नमस्ते दुनिया 🎬\nSecond line"));

// 2. Determinism check
const res2997Again = generateFcpxmlFromCues({
  projectTitle: "Creator / Demo & Reel #1",
  revisionNumber: 3,
  cues: richCues,
  clipDurationMs: 15000,
  frameRate: "29.97",
  width: 1080,
  height: 1920,
  language: "en",
});
assert.equal(res2997.xml, res2997Again.xml, "FCPXML output must be deterministic");

// 3. Fractional 23.976 fps
const res23976 = generateFcpxmlFromCues({
  projectTitle: "Film Cut",
  revisionNumber: 1,
  cues: [{ id: "f1", start_ms: 1001, end_ms: 3003, text: "Cinema rate test." }],
  clipDurationMs: 5005,
  frameRate: "23.976",
});
assert.equal(res23976.ok, true);
assertFcpxmlStructure(res23976.xml, 1, "1001/24000s");

// 4. Empty caption list -> actionable error
const resEmpty = generateFcpxmlFromCues({
  projectTitle: "Empty",
  revisionNumber: 1,
  cues: [],
});
assert.equal(resEmpty.ok, false);
assert.ok(resEmpty.error.includes("no captions"));

// 5. Overlapping cues -> actionable error (never silently drop)
const resOverlap = generateFcpxmlFromCues({
  projectTitle: "Overlap",
  revisionNumber: 2,
  cues: [
    { id: "o1", start_ms: 1000, end_ms: 3000, text: "First line" },
    { id: "o2", start_ms: 2500, end_ms: 4000, text: "Overlapping line" },
  ],
});
assert.equal(resOverlap.ok, false);
assert.ok(resOverlap.error.includes("overlaps"));

// 6. Sub-frame cue snaps safely to 1 frame when space exists
const resSubframe = generateFcpxmlFromCues({
  projectTitle: "Subframe",
  revisionNumber: 1,
  cues: [{ id: "s1", start_ms: 1000, end_ms: 1005, text: "Brief flash" }],
  frameRate: "29.97",
});
assert.equal(resSubframe.ok, true);
assert.ok(resSubframe.xml.includes('duration="1001/30000s"'));

console.log(
  JSON.stringify({
    ok: true,
    schemaVersion: FCPXML_SCHEMA_VERSION,
    fixturesPassed: 6,
    frameRatesTested: ["29.97 (1001/30000s)", "23.976 (1001/24000s)"],
  })
);
