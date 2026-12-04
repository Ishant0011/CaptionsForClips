import assert from "node:assert/strict";
import crypto from "node:crypto";

// Pure fixture verification of the server-owned billing catalog, Razorpay HMAC-SHA256 webhook
// verification, state transitions, entitlement caps, and concurrency/idempotency invariants.

const PLANS = {
  first_cut: { paise: 0, minutes: 5, maxShortEdge: 720, presets: false, mov: false },
  jump_cut: { paise: 49900, minutes: 60, maxShortEdge: 1080, presets: false, mov: false },
  match_cut: { paise: 79900, minutes: 120, maxShortEdge: 1080, presets: true, mov: false },
  master_cut: { paise: 119900, minutes: 180, maxShortEdge: 2160, presets: true, mov: true },
};

// 1. Catalog invariants (integer INR minor units, Match Cut = 2x Jump Cut minutes)
assert.equal(PLANS.match_cut.minutes, PLANS.jump_cut.minutes * 2);
for (const [id, p] of Object.entries(PLANS)) {
  assert.ok(Number.isInteger(p.paise) && p.paise >= 0, `Plan ${id} paise must be integer`);
}

// 2. Raw-body HMAC-SHA256 webhook signature check
const secret = "whsec_test_fixture_secret_only";
const rawBody = JSON.stringify({
  event: "subscription.charged",
  created_at: 1764800000,
  payload: {
    subscription: {
      entity: {
        id: "sub_test_123",
        status: "active",
        current_start: 1764800000,
        current_end: 1767478400,
      },
    },
  },
});
const goodSig = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
const verifySig = (body, sig) => {
  const expected = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
assert.equal(verifySig(rawBody, goodSig), true, "Valid raw-body signature must verify");
assert.equal(verifySig(rawBody + " ", goodSig), false, "Modified raw body must fail signature");
assert.equal(verifySig(rawBody, "0".repeat(64)), false, "Wrong signature must fail");

// 3. Subscription lifecycle & out-of-order / duplicate event state machine
function resolvePlan(sub, nowMs) {
  if (!sub) return "first_cut";
  if (sub.status === "active") return sub.planId;
  if ((sub.status === "cancelled" || sub.status === "completed") && sub.paidThroughMs > nowMs) {
    return sub.planId;
  }
  return "first_cut";
}

const nowMs = 1765000000 * 1000;
const futureEndMs = 1767478400 * 1000;
const pastEndMs = 1764000000 * 1000;

// Mandate approval (`authenticated`) MUST NOT activate paid plan
assert.equal(resolvePlan({ planId: "match_cut", status: "authenticated", paidThroughMs: null }, nowMs), "first_cut");
// Successful first charge (`active`) activates paid plan
assert.equal(resolvePlan({ planId: "match_cut", status: "active", paidThroughMs: futureEndMs }, nowMs), "match_cut");
// Failed renewal (`halted`) drops paid access
assert.equal(resolvePlan({ planId: "match_cut", status: "halted", paidThroughMs: null }, nowMs), "first_cut");
// Cancelled at cycle end preserves paid access through verified future paidThroughMs
assert.equal(resolvePlan({ planId: "match_cut", status: "cancelled", paidThroughMs: futureEndMs }, nowMs), "match_cut");
// Cancelled past paidThroughMs reverts to First Cut
assert.equal(resolvePlan({ planId: "match_cut", status: "cancelled", paidThroughMs: pastEndMs }, nowMs), "first_cut");
// Expired reverts to First Cut
assert.equal(resolvePlan({ planId: "match_cut", status: "expired", paidThroughMs: null }, nowMs), "first_cut");

// 4. Deduplication & out-of-order timestamp guard
const seenEvents = new Set();
let lastEventTs = 0;
function applyEvent(eventId, createdAt) {
  if (seenEvents.has(eventId)) return "duplicate_event";
  seenEvents.add(eventId);
  if (createdAt < lastEventTs) return "stale_out_of_order";
  lastEventTs = createdAt;
  return "applied";
}
assert.equal(applyEvent("evt_1", 200), "applied");
assert.equal(applyEvent("evt_1", 200), "duplicate_event");
assert.equal(applyEvent("evt_0", 150), "stale_out_of_order");
assert.equal(applyEvent("evt_2", 300), "applied");

// 5. Concurrent reservation & retry idempotency & release simulation
const allowanceSec = PLANS.first_cut.minutes * 60; // 300s
const ledger = new Map();
function reserve(jobKey, sec) {
  if (ledger.has(jobKey)) return { ok: true, idempotent: true };
  let used = 0;
  for (const row of ledger.values()) {
    if (row.status !== "released") used += row.sec;
  }
  if (used + sec > allowanceSec) return { ok: false, reason: "allowance_exceeded" };
  ledger.set(jobKey, { status: "reserved", sec });
  return { ok: true, idempotent: false };
}
function release(jobKey) {
  const row = ledger.get(jobKey);
  if (row && row.status === "reserved") row.status = "released";
}
assert.deepEqual(reserve("job_a", 180), { ok: true, idempotent: false });
// Retry of job_a does NOT double-consume
assert.deepEqual(reserve("job_a", 180), { ok: true, idempotent: true });
// Overlapping job_b of 180s would exceed 300s allowance -> rejected
assert.deepEqual(reserve("job_b", 180), { ok: false, reason: "allowance_exceeded" });
// Failed job_a releases reservation -> job_b now succeeds
release("job_a");
assert.deepEqual(reserve("job_b", 180), { ok: true, idempotent: false });

// 6. Export resolution, MOV, and saved preset enforcement matrix
function canExport(planId, format, shortEdge) {
  const p = PLANS[planId];
  if (format === "mov_alpha") return p.mov;
  return shortEdge <= p.maxShortEdge;
}
assert.equal(canExport("first_cut", "mp4", 720), true);
assert.equal(canExport("first_cut", "mp4", 1080), false);
assert.equal(canExport("jump_cut", "mp4", 1080), true);
assert.equal(canExport("jump_cut", "mp4", 2160), false);
assert.equal(canExport("match_cut", "mov_alpha", 1080), false);
assert.equal(canExport("master_cut", "mp4", 2160), true);
assert.equal(canExport("master_cut", "mov_alpha", 1080), true);
assert.equal(PLANS.jump_cut.presets, false);
assert.equal(PLANS.match_cut.presets, true);

console.log(
  JSON.stringify({
    ok: true,
    fixtureChecksPassed: 6,
    note: "Local fixture checks passed; live Razorpay Test Mode sandbox transaction requires RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET/PLAN_* env vars.",
  })
);
