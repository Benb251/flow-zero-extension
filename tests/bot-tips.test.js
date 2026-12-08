import test from "node:test";
import assert from "node:assert/strict";
import "../lib/bot-tips.js";

const T = globalThis.FlowZeroBotTips;

test("TIPS catalog has valid sections, anchors, titles, and non-empty copy", () => {
  const sectionIds = new Set(T.SECTIONS.map(s => s.id));
  const ids = new Set();
  assert.ok(T.TIPS.length >= 7);
  for (const tip of T.TIPS) {
    assert.ok(tip.id && !ids.has(tip.id), `duplicate or empty id: ${tip.id}`);
    ids.add(tip.id);
    assert.ok(sectionIds.has(tip.section), `unknown section: ${tip.section}`);
    assert.ok(tip.label && tip.title && tip.body && tip.actionLabel);
    assert.ok(Array.isArray(tip.anchors) && tip.anchors.length > 0);
    assert.equal(typeof tip.inUse, "function");
  }
});

test("normalizeState provides safe defaults and filters invalid tip ids", () => {
  const fresh = T.normalizeState(null);
  assert.deepEqual(fresh, {
    autoShow: true,
    seen: [],
    used: [],
    onboarded: false,
    lastAutoAt: 0,
    pinnedTip: null
  });
  const dirty = T.normalizeState({
    autoShow: false,
    seen: ["edgeHandle", "unknownTip", "edgeHandle"],
    used: ["bad", "folderSave"],
    onboarded: true,
    lastAutoAt: 12345,
    pinnedTip: "notReal"
  });
  assert.equal(dirty.autoShow, false);
  assert.deepEqual(dirty.seen, ["edgeHandle"]);
  assert.deepEqual(dirty.used, ["folderSave"]);
  assert.equal(dirty.onboarded, true);
  assert.equal(dirty.lastAutoAt, 12345);
  assert.equal(dirty.pinnedTip, null);
});

test("unseenTips excludes both seen tips and features already in use", () => {
  const base = T.normalizeState({ seen: ["edgeHandle"] });
  const list = T.unseenTips(base, { pinned: true, folderName: "MyFlow", mode: true });
  const ids = list.map(t => t.id);
  assert.equal(ids.includes("edgeHandle"), false);
  assert.equal(ids.includes("pinResize"), false);
  assert.equal(ids.includes("folderSave"), false);
  assert.equal(ids.includes("pageSelect"), false);
  assert.equal(ids.includes("quickDownload"), true);
});

test("pickDailyTip enforces onboarding, autoShow, 24h cadence, and pinned persistence", () => {
  const base = T.normalizeState({ onboarded: false });
  assert.equal(T.pickDailyTip(base, {}, 100_000), null);

  const onboarded = T.markOnboarded(base);
  const first = T.pickDailyTip(onboarded, {}, 100_000, () => 0);
  assert.ok(first);
  assert.equal(first.id, "edgeHandle");

  const pinnedState = T.pinDailyTip(onboarded, first.id, 100_000);
  assert.equal(T.pickDailyTip(pinnedState, {}, 101_000)?.id, "edgeHandle");

  // Once marked seen (dismissed), cooldown blocks another tip within 24h.
  const seenState = T.markSeen(pinnedState, first.id);
  assert.equal(seenState.pinnedTip, null);
  assert.equal(T.pickDailyTip(seenState, {}, 100_000 + T.DAY_MS - 1000, () => 0), null);

  // After 24h, next unseen tip is offered.
  const nextDay = T.pickDailyTip(seenState, {}, 100_000 + T.DAY_MS + 1, () => 0);
  assert.ok(nextDay);
  assert.notEqual(nextDay.id, "edgeHandle");

  // Disabled autoShow stops picking even if pinned.
  assert.equal(T.pickDailyTip(T.setAutoShow(pinnedState, false), {}, 101_000), null);
});

test("state transitions are immutable and unreadCount stays accurate", () => {
  const s0 = T.normalizeState(null);
  assert.equal(T.unreadCount(s0), T.TIPS.length);
  const s1 = T.markSeen(s0, "cleanLocal");
  const s2 = T.markUsed(s1, "quickDownload");
  assert.equal(s0.seen.length, 0);
  assert.equal(s0.used.length, 0);
  assert.equal(T.unreadCount(s2), T.TIPS.length - 1);
});
