import test from "node:test";
import assert from "node:assert/strict";
import "../lib/i18n.js";
import "../lib/bot-status.js";
import "../lib/bot-tips.js";
import "../lib/bot-contact.js";

const I18n = globalThis.FlowZeroI18n;
const Tips = globalThis.FlowZeroBotTips;
const Contact = globalThis.FlowZeroBotContact;
const Status = globalThis.FlowZeroBotStatus;

test("MESSAGES has exact key parity and non-empty strings across vi and en", () => {
  const viKeys = Object.keys(I18n.MESSAGES.vi).sort();
  const enKeys = Object.keys(I18n.MESSAGES.en).sort();
  assert.deepEqual(enKeys, viKeys);
  for (const key of viKeys) {
    assert.ok(String(I18n.MESSAGES.vi[key]).trim().length > 0, `empty vi value for ${key}`);
    assert.ok(String(I18n.MESSAGES.en[key]).trim().length > 0, `empty en value for ${key}`);
  }
});

test("detectLocale and resolveLocale handle vi, en, regional codes, and manual overrides", () => {
  assert.equal(I18n.detectLocale("vi"), "vi");
  assert.equal(I18n.detectLocale("vi-VN"), "vi");
  assert.equal(I18n.detectLocale("en-US"), "en");
  assert.equal(I18n.detectLocale("ja-JP"), "en");
  assert.equal(I18n.resolveLocale("auto", "en-GB"), "en");
  assert.equal(I18n.resolveLocale("auto", "vi-VN"), "vi");
  assert.equal(I18n.resolveLocale("en", "vi-VN"), "en");
  assert.equal(I18n.resolveLocale("vi", "en-US"), "vi");
});

test("t interpolates variables and notifies subscribers on preference change", () => {
  I18n.setPreference("en", false);
  assert.equal(I18n.getLocale(), "en");
  assert.equal(I18n.t("ui.saveWithCount", { count: 7 }), "Save 7 files");

  let observed = null;
  const unsub = I18n.onChange((lang, pref) => { observed = { lang, pref }; });
  I18n.setPreference("vi", false);
  assert.deepEqual(observed, { lang: "vi", pref: "vi" });
  assert.equal(I18n.t("ui.saveWithCount", { count: 7 }), "Lưu 7 file");
  unsub();

  I18n.setPreference("auto", false);
});

test("bot-tips, bot-contact, and bot-status produce localized English and Vietnamese outputs", () => {
  const enTips = Tips.getTips("en");
  const enSections = Tips.getSections("en");
  assert.equal(enSections[0].label, "Basics");
  assert.equal(enTips[0].title, "Floating edge handle & Alt+B shortcut");

  const enFeature = new URL(Contact.featureRequestUrl("Prompt library", { version: "1.5.0", userAgent: "Chrome/132.0", locale: "en" }));
  assert.equal(enFeature.searchParams.get("title"), "[Feature] Prompt library");
  const enBug = new URL(Contact.bugReportUrl({ version: "1.5.0", userAgent: "Chrome/132.0", locale: "en" }));
  assert.equal(enBug.searchParams.get("title"), "[Bug] Issue while using FlowZero");

  I18n.setPreference("en", false);
  const idleEn = Status.derive({});
  assert.equal(idleEn.text, "Ready");
  const doneEn = Status.derive({ folderNotice: "Saved all 4 files." });
  assert.equal(doneEn.phase, "completed");
  assert.equal(doneEn.mood, "done");
  I18n.setPreference("auto", false);
});
