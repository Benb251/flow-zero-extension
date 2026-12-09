import test from "node:test";
import assert from "node:assert/strict";

// The remover is an IIFE that publishes the class on globalThis (CJS guard
// is skipped because package.json sets "type": "module").
await import("../lib/LocalGeminiWatermarkRemover.js");
const Remover = globalThis.LocalGeminiWatermarkRemover;
assert.ok(Remover, "LocalGeminiWatermarkRemover must publish on globalThis");

// Silence the detector's per-locate debug logging (test output readability).
const origLog = console.log;
console.log = () => {};
process.on("exit", () => { console.log = origLog; });

// ── Synthetic fixture helpers ──────────────────────────────────────────────────
const W = 1024, H = 1024;
const MARGIN = 78;                     // WATERMARK_PROFILES.image["1024x1024"].margin
const ANCHOR = { x: W - 48 - MARGIN, y: H - 48 - MARGIN }; // (898, 898)
const NCC_THRESHOLD = 0.40;            // strict gate (V8)
const ROBUST_NCC_THRESHOLD = 0.58;    // robust gate (V8)
const EXACT_PROFILE_NCC_THRESHOLD = 0.45;
const EXACT_PROFILE_FALLBACK_THRESHOLD = 0.68;
const EXACT_PROFILE_TRUST_FLOOR = 0.12;

// Deterministic seeded PRNG (mulberry32).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeImage() {
  return { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
}

function fill(img, value) {
  for (let p = 0; p < img.data.length; p += 4) {
    img.data[p] = value; img.data[p + 1] = value; img.data[p + 2] = value; img.data[p + 3] = 255;
  }
}

// Compose the watermark exactly like Flow does: out = bg*(1-a) + star*a.
function stampStar(img, mask, x, y, opacity = 1.0, starLum = 255) {
  for (let j = 0; j < mask.h; j++) {
    for (let i = 0; i < mask.w; i++) {
      const a = mask.data[j * mask.w + i] * opacity;
      if (a <= 0) continue;
      const p = ((y + j) * W + (x + i)) * 4;
      for (let c = 0; c < 3; c++) {
        img.data[p + c] = img.data[p + c] * (1 - a) + starLum * a;
      }
    }
  }
}

function addNoise(img, amp, rand) {
  for (let p = 0; p < img.data.length; p += 4) {
    for (let c = 0; c < 3; c++) {
      img.data[p + c] += (rand() * 2 - 1) * amp;
    }
  }
}

const mask48 = Remover.getVideoMask(48, 48);

// ── Tests ─────────────────────────────────────────────────────────────────────

test("V8 detector — full-strength star on flat background is detected via the strict anchor", async () => {
  const img = makeImage();
  fill(img, 100);
  stampStar(img, mask48, ANCHOR.x, ANCHOR.y, 1.0);

  const result = await Remover.process(img);

  assert.equal(result.applied, true);
  assert.equal(result.clean, true);
  assert.equal(result.variantId, "v8-detector-v7-restore");
  assert.equal(result.mode, "strict");
  assert.ok(Math.abs(result.threshold - EXACT_PROFILE_NCC_THRESHOLD) < 1e-9,
    `strict path must report the strict threshold, got ${result.threshold}`);
  assert.ok(Math.abs(result.pos.x - ANCHOR.x) <= 3, `pos.x ${result.pos.x} should be ~${ANCHOR.x}`);
  assert.ok(Math.abs(result.pos.y - ANCHOR.y) <= 3, `pos.y ${result.pos.y} should be ~${ANCHOR.y}`);
  assert.ok(result.touched > 0, "restoration must touch pixels");
});

test("V8 detector — flat background without a star is rejected (no false positive)", async () => {
  const img = makeImage();
  fill(img, 100);

  const result = await Remover.process(img);

  assert.equal(result.applied, false);
  assert.equal(result.reason, "watermark_not_found");
});

test("V8 detector — F1 regression: strict hit in the 0.45–0.58 band must be accepted (gate = NCC_THRESHOLD, not 0.58)", async () => {
  // Self-calibrate the noise amplitude (deterministic PRNG) until the strict
  // anchor NCC lands in [0.46, 0.55]: above NCC_THRESHOLD (0.40), below the
  // old hardcoded 0.58 seed gate, and at/above 0.45 so the robust branch is
  // not entered (that branch legitimately requires 0.58).
  let calibrated = null;
  for (let amp = 10; amp <= 220; amp += 2) {
    const img = makeImage();
    fill(img, 100);
    stampStar(img, mask48, ANCHOR.x, ANCHOR.y, 0.8);
    addNoise(img, amp, mulberry32(20260903));

    const hit = Remover.locate(img, mask48);
    if (hit && hit.ncc >= 0.46 && hit.ncc <= 0.55) {
      calibrated = { amp, ncc: hit.ncc, img };
      break;
    }
  }
  assert.ok(calibrated, "calibration must find a low-contrast strict case in [0.46, 0.55]");

  const result = await Remover.process(calibrated.img);

  // A known export size still accepts a moderate but valid deterministic hit;
  // it just uses the safer exact-profile floor instead of roaming elsewhere.
  assert.equal(result.applied, true,
    `low-contrast strict detection (NCC=${calibrated.ncc.toFixed(3)}) must be accepted`);
  assert.ok(Math.abs(result.threshold - EXACT_PROFILE_NCC_THRESHOLD) < 1e-9);
  assert.ok(Math.abs(result.pos.x - ANCHOR.x) <= 3);
  assert.ok(Math.abs(result.pos.y - ANCHOR.y) <= 3);
});

test("V8 detector — exact profile must not jump to a distant sparkle-like region", async () => {
  const img = makeImage();
  fill(img, 100);

  // Simulate grass/flower texture producing a very strong sparkle correlation
  // inside the broad lower-right scan, but far from the deterministic anchor.
  const falsePos = { x: 760, y: 760 };
  stampStar(img, mask48, falsePos.x, falsePos.y, 1.0);

  const result = await Remover.process(img);

  assert.equal(result.applied, false,
    "known 1024x1024 profile must reject a strong off-anchor false positive");
  assert.equal(result.reason, "watermark_not_found");
  assert.equal(result.mode, "exact-bounded");
  assert.ok(Math.abs(result.threshold - EXACT_PROFILE_FALLBACK_THRESHOLD) < 1e-9);
});

test("V8 detector — exact profile bounded fallback still recovers small anchor drift", async () => {
  const img = makeImage();
  fill(img, 100);
  const drifted = { x: ANCHOR.x + 8, y: ANCHOR.y - 6 };
  stampStar(img, mask48, drifted.x, drifted.y, 1.0);

  const result = await Remover.process(img);

  assert.equal(result.applied, true, "bounded fallback must recover a nearby real watermark");
  assert.ok(Math.abs(result.pos.x - drifted.x) <= 3);
  assert.ok(Math.abs(result.pos.y - drifted.y) <= 3);
});

test("V8 detector — exact profile weak fixed-anchor hit must not block the download path", async () => {
  let calibrated = null;
  for (let amp = 40; amp <= 255; amp += 4) {
    const img = makeImage();
    fill(img, 100);
    stampStar(img, mask48, ANCHOR.x, ANCHOR.y, 0.30);
    addNoise(img, amp, mulberry32(20260911));
    const hit = Remover.locate(img, mask48);
    if (hit && hit.ncc >= 0.14 && hit.ncc <= 0.38) {
      calibrated = { img, ncc: hit.ncc };
      break;
    }
  }

  assert.ok(calibrated, "must construct a weak but plausible exact-anchor case");
  const result = await Remover.process(calibrated.img);

  assert.equal(result.applied, true,
    `known Flow profile with weak anchor NCC=${calibrated.ncc.toFixed(3)} must still be processed`);
  assert.equal(result.mode, "exact-anchor-trusted");
  assert.ok(Math.abs(result.threshold - EXACT_PROFILE_TRUST_FLOOR) < 1e-9);
  assert.equal(result.pos.x, ANCHOR.x);
  assert.equal(result.pos.y, ANCHOR.y);
  assert.ok(result.touched > 0);
});

test("V8 detector — diagnostics contract (typed result fields)", async () => {
  const clean = makeImage();
  fill(clean, 100);
  stampStar(clean, mask48, ANCHOR.x, ANCHOR.y, 1.0);
  const applied = await Remover.process(clean);

  assert.equal(typeof applied.ncc, "number");
  assert.ok(applied.ncc >= NCC_THRESHOLD);
  assert.equal(typeof applied.threshold, "number");
  assert.equal(typeof applied.gain, "number");
  for (const key of ["x", "y", "w", "h"]) {
    assert.equal(typeof applied.pos[key], "number", `pos.${key} must be a number`);
  }
  assert.ok(Array.isArray(applied.detections) && applied.detections.length >= 1);
  for (const d of applied.detections) {
    for (const key of ["x", "y", "w", "h", "ncc"]) {
      assert.equal(typeof d[key], "number", `detection.${key} must be a number`);
    }
  }

  const blank = makeImage();
  fill(blank, 100);
  const rejected = await Remover.process(blank);

  assert.equal(rejected.applied, false);
  assert.equal(typeof rejected.reason, "string");
  assert.equal(typeof rejected.mode, "string");
  assert.equal(typeof rejected.threshold, "number");
  assert.ok([
    NCC_THRESHOLD,
    ROBUST_NCC_THRESHOLD,
    EXACT_PROFILE_NCC_THRESHOLD,
    EXACT_PROFILE_FALLBACK_THRESHOLD,
    EXACT_PROFILE_TRUST_FLOOR,
  ].includes(rejected.threshold));
});

test("V8 detector — 2026 proportional 1K anchor with diagonal shadow is detected and removed", async () => {
  const img = makeImage();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = Math.min(1, Math.max(0, (x + y - 1665) / 30));
      const shade = Math.round(175 - 130 * t);
      const p = (y * W + x) * 4;
      img.data[p] = shade;
      img.data[p + 1] = shade;
      img.data[p + 2] = shade;
      img.data[p + 3] = 255;
    }
  }
  const mask68 = Remover.getVideoMask(68, 68);
  stampStar(img, mask68, 819, 819, 1.0);

  const result = await Remover.process(img);

  assert.equal(result.applied, true);
  assert.equal(result.mode, "proportional-anchor");
  assert.ok(Math.abs(result.pos.x - 819) <= 2, `pos.x ${result.pos.x} should be ~819`);
  assert.ok(Math.abs(result.pos.y - 819) <= 2, `pos.y ${result.pos.y} should be ~819`);
  assert.ok(Math.abs(result.pos.w - 68) <= 2, `pos.w ${result.pos.w} should be ~68`);
  assert.ok(result.touched > 0);

  let maxErr = 0, lapSqSum = 0, lapCount = 0;
  for (let y = 819; y < 819 + 68; y++) {
    for (let x = 819; x < 819 + 68; x++) {
      const t = Math.min(1, Math.max(0, (x + y - 1665) / 30));
      const expected = Math.round(175 - 130 * t);
      const p = (y * W + x) * 4;
      maxErr = Math.max(maxErr, Math.abs(img.data[p] - expected));
      const lap = 4 * img.data[p] - img.data[p - 4] - img.data[p + 4] - img.data[p - W * 4] - img.data[p + W * 4];
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapRms = Math.sqrt(lapSqSum / lapCount);
  assert.ok(maxErr <= 12, `max rim deviation ${maxErr} must stay small`);
  assert.ok(lapRms < 3.0, `rim Laplacian RMS ${lapRms.toFixed(2)} must stay < 3.0`);
});

test("V8 detector — 2026 proportional 2K anchor with diagonal shadow and 132px scale is detected and removed", async () => {
  const W2 = 2048, H2 = 2048;
  const img = { width: W2, height: H2, data: new Uint8ClampedArray(W2 * H2 * 4) };
  for (let y = 0; y < H2; y++) {
    for (let x = 0; x < W2; x++) {
      const t = Math.min(1, Math.max(0, (x + y - 3330) / 60));
      const shade = Math.round(175 - 130 * t);
      const p = (y * W2 + x) * 4;
      img.data[p] = shade;
      img.data[p + 1] = shade;
      img.data[p + 2] = shade;
      img.data[p + 3] = 255;
    }
  }
  const mask132 = Remover.getVideoMask(132, 132);
  for (let j = 0; j < mask132.h; j++) {
    for (let i = 0; i < mask132.w; i++) {
      const a = mask132.data[j * mask132.w + i];
      if (a <= 0) continue;
      const p = ((1640 + j) * W2 + (1640 + i)) * 4;
      for (let c = 0; c < 3; c++) {
        img.data[p + c] = img.data[p + c] * (1 - a) + 255 * a;
      }
    }
  }

  const result = await Remover.process(img);

  assert.equal(result.applied, true);
  assert.equal(result.mode, "proportional-anchor");
  assert.ok(Math.abs(result.pos.x - 1640) <= 3, `pos.x ${result.pos.x} should be ~1640`);
  assert.ok(Math.abs(result.pos.y - 1640) <= 3, `pos.y ${result.pos.y} should be ~1640`);
  assert.ok(Math.abs(result.pos.w - 132) <= 4, `pos.w ${result.pos.w} should be ~132`);
  assert.ok(result.touched > 0);
});

test("V8 detector — non-table 2K dimension with diagonal shadow falls back to proportional anchor", async () => {
  const W2 = 2000, H2 = 2000;
  const img = { width: W2, height: H2, data: new Uint8ClampedArray(W2 * H2 * 4) };
  for (let y = 0; y < H2; y++) {
    for (let x = 0; x < W2; x++) {
      const t = Math.min(1, Math.max(0, (x + y - 3260) / 60));
      const shade = Math.round(175 - 130 * t);
      const p = (y * W2 + x) * 4;
      img.data[p] = shade;
      img.data[p + 1] = shade;
      img.data[p + 2] = shade;
      img.data[p + 3] = 255;
    }
  }
  const mask133 = Remover.getVideoMask(133, 133);
  for (let j = 0; j < mask133.h; j++) {
    for (let i = 0; i < mask133.w; i++) {
      const a = mask133.data[j * mask133.w + i];
      if (a <= 0) continue;
      const p = ((1600 + j) * W2 + (1600 + i)) * 4;
      for (let c = 0; c < 3; c++) {
        img.data[p + c] = img.data[p + c] * (1 - a) + 255 * a;
      }
    }
  }

  const result = await Remover.process(img);

  assert.equal(result.applied, true);
  assert.equal(result.mode, "proportional-anchor");
  assert.ok(Math.abs(result.pos.x - 1600) <= 3, `pos.x ${result.pos.x} should be ~1600`);
  assert.ok(Math.abs(result.pos.y - 1600) <= 3, `pos.y ${result.pos.y} should be ~1600`);
  assert.ok(result.touched > 0);
});

test("V8 detector — busy fur-like background with diagonal shadow detects 2026 proportional 1K star", async () => {
  const img = makeImage();
  const rand = mulberry32(20261207);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = Math.min(1, Math.max(0, (x + y - 1665) / 20));
      const base = 170 - 110 * t;
      const furStreak = Math.sin(x * 0.45 + y * 0.35) * 45;
      const noise = (rand() * 2 - 1) * 28;
      const v = Math.max(0, Math.min(255, Math.round(base + furStreak + noise)));
      const p = (y * W + x) * 4;
      img.data[p] = v;
      img.data[p + 1] = v;
      img.data[p + 2] = v;
      img.data[p + 3] = 255;
    }
  }
  const mask68 = Remover.getVideoMask(68, 68);
  stampStar(img, mask68, 819, 819, 1.0);

  const result = await Remover.process(img);

  assert.equal(result.applied, true);
  assert.equal(result.mode, "proportional-anchor");
  assert.ok(Math.abs(result.pos.x - 819) <= 2, `pos.x ${result.pos.x} should be ~819`);
  assert.ok(Math.abs(result.pos.y - 819) <= 2, `pos.y ${result.pos.y} should be ~819`);
  assert.ok(result.touched > 0);
});

function makeImageSized(w, h) {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
}

function stampStarAt(img, mask, x, y, opacity = 1.0, starLum = 255) {
  for (let j = 0; j < mask.h; j++) {
    for (let i = 0; i < mask.w; i++) {
      const a = mask.data[j * mask.w + i] * opacity;
      if (a <= 0) continue;
      const p = ((y + j) * img.width + (x + i)) * 4;
      for (let c = 0; c < 3; c++) {
        img.data[p + c] = img.data[p + c] * (1 - a) + starLum * a;
      }
    }
  }
}

test("V8 detector — 2:3 proportional star beats small 16px corner distractor", async () => {
  const w = 682, h = 1024;
  const img = makeImageSized(w, h);
  fill(img, 95);

  const mask16 = Remover.getVideoMask(16, 16);
  stampStarAt(img, mask16, 526, 667, 0.9, 255);

  // Real 2:3 proportional Flow watermark: round(682*48/720)=45, margin=91 -> (546, 888)
  const mask45 = Remover.getVideoMask(45, 45);
  stampStarAt(img, mask45, 546, 888, 0.9, 255);

  const result = await Remover.process(img);

  assert.equal(result.applied, true);
  assert.equal(result.mode, "proportional-anchor");
  assert.ok(Math.abs(result.pos.x - 546) <= 3, `pos.x ${result.pos.x} should be ~546`);
  assert.ok(Math.abs(result.pos.y - 888) <= 3, `pos.y ${result.pos.y} should be ~888`);
  assert.ok(result.pos.w >= 42 && result.pos.w <= 48, `pos.w ${result.pos.w} should be ~45`);
});

test("V8 detector — extreme 1:4 and 4:1 aspect ratios detect proportional watermark", async () => {
  for (const [w, h] of [[256, 1024], [1024, 256]]) {
    const img = makeImageSized(w, h);
    fill(img, 90);
    const sz = Math.round(256 * 48 / 720); // 17
    const margin = Math.round(256 * 96 / 720); // 34
    const x = w - sz - margin;
    const y = h - sz - margin;
    const mask = Remover.getVideoMask(sz, sz);
    stampStarAt(img, mask, x, y, 1.0, 255);

    const result = await Remover.process(img);

    assert.equal(result.applied, true, `expected detection for ${w}x${h}`);
    assert.equal(result.mode, "proportional-anchor", `expected proportional-anchor for ${w}x${h}`);
    assert.ok(Math.abs(result.pos.x - x) <= 2, `${w}x${h} pos.x ${result.pos.x} should be ~${x}`);
    assert.ok(Math.abs(result.pos.y - y) <= 2, `${w}x${h} pos.y ${result.pos.y} should be ~${y}`);
  }
});

test("V8 detector — clean 3:2 image with soft 18px patch in corner is not false-positived", async () => {
  const w = 1024, h = 682;
  const img = makeImageSized(w, h);
  fill(img, 110);
  const cx = 860, cy = 650, r = 9;
  for (let y = cy - 12; y <= cy + 12; y++) {
    for (let x = cx - 12; x <= cx + 12; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > r) continue;
      const boost = Math.round(35 * Math.cos((dist / r) * (Math.PI / 2)));
      const p = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) img.data[p + c] = Math.min(255, img.data[p + c] + boost);
    }
  }

  const result = await Remover.process(img);

  assert.equal(result.applied, false);
  assert.equal(result.reason, "watermark_not_found");
});

test("V8 detector — 2K 3:2 image with sharp horizon transition restores 91px star without dark V rim", async () => {
  const w = 2048, h = 1365;
  const img = makeImageSized(w, h);
  for (let y = 0; y < h; y++) {
    const shade = y < 1138 ? 35 : 135;
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      img.data[p] = shade;
      img.data[p + 1] = shade;
      img.data[p + 2] = shade;
      img.data[p + 3] = 255;
    }
  }

  // Real 3:2 2K proportional watermark: round(1365*48/720)=91, margin=round(1365*96/720)=182
  // x = 2048 - 91 - 182 = 1775, y = 1365 - 91 - 182 = 1092
  const mask91 = Remover.getVideoMask(91, 91);
  stampStarAt(img, mask91, 1775, 1092, 1.0, 255);

  const result = await Remover.process(img);

  assert.equal(result.applied, true);
  assert.equal(result.mode, "proportional-anchor");
  assert.ok(Math.abs(result.pos.x - 1775) <= 2, `pos.x ${result.pos.x} should be ~1775`);
  assert.ok(Math.abs(result.pos.y - 1092) <= 2, `pos.y ${result.pos.y} should be ~1092`);
  assert.ok(Math.abs(result.pos.w - 91) <= 2, `pos.w ${result.pos.w} should be ~91`);

  let maxLowerErr = 0;
  for (let y = 1144; y < 1092 + 91; y++) {
    for (let x = 1775; x < 1775 + 91; x++) {
      const p = (y * w + x) * 4;
      maxLowerErr = Math.max(maxLowerErr, Math.abs(img.data[p] - 135));
    }
  }
  assert.ok(maxLowerErr <= 12, `lower-half max deviation ${maxLowerErr} must stay <= 12`);
});
