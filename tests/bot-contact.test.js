import test from "node:test";
import assert from "node:assert/strict";
import "../lib/bot-contact.js";

const C = globalThis.FlowZeroBotContact;

test("featureRequestUrl pre-fills enhancement issue and respects topic and diagnostics", () => {
  const plain = new URL(C.featureRequestUrl("", { version: "1.4.1", userAgent: "Chrome/132.0.0.0" }));
  assert.equal(plain.origin + plain.pathname, `${C.CONFIG.repoUrl}/issues/new`);
  assert.equal(plain.searchParams.get("labels"), "enhancement");
  assert.match(plain.searchParams.get("title") || "", /Đề xuất tính năng mới/);
  assert.match(plain.searchParams.get("body") || "", /FlowZero v1\.4\.1 · Chrome 132\.0\.0\.0/);

  const withTopic = new URL(C.featureRequestUrl("Thư viện prompt", { version: "1.4.1", userAgent: "Edg/131.0" }));
  assert.equal(withTopic.searchParams.get("title"), "[Tính năng] Thư viện prompt");
  assert.match(withTopic.searchParams.get("body") || "", /Thư viện prompt/);
});

test("bugReportUrl pre-fills bug issue with diagnostic string", () => {
  const url = new URL(C.bugReportUrl({ version: "1.4.1", userAgent: "Chrome/130.1.0" }));
  assert.equal(url.searchParams.get("labels"), "bug");
  assert.match(url.searchParams.get("body") || "", /FlowZero v1\.4\.1 · Chrome 130\.1\.0/);
});

test("activeDirectChannels filters blank/unsafe entries and derives mailto for email handle", () => {
  const list = C.activeDirectChannels([
    { id: "telegram", label: "Telegram", handle: "", url: "" },
    { id: "facebook", label: "Facebook", handle: "@flowzero", url: "javascript:alert(1)" },
    { id: "zalo", label: "Zalo", handle: "0900000000", url: "https://zalo.me/0900000000" },
    { id: "email", label: "Email", handle: "support@example.com", url: "" }
  ]);
  assert.equal(list.length, 2);
  assert.deepEqual(list[0], { id: "zalo", label: "Zalo", handle: "0900000000", url: "https://zalo.me/0900000000" });
  assert.deepEqual(list[1], { id: "email", label: "Email", handle: "support@example.com", url: "mailto:support@example.com" });
});

test("isSafeExternalUrl allows only https and mailto schemes", () => {
  assert.equal(C.isSafeExternalUrl("https://github.com/Benb251/flow-zero-extension"), true);
  assert.equal(C.isSafeExternalUrl("mailto:hi@example.com"), true);
  assert.equal(C.isSafeExternalUrl("http://insecure.example.com"), false);
  assert.equal(C.isSafeExternalUrl("javascript:alert(1)"), false);
  assert.equal(C.isSafeExternalUrl(""), false);
});

test("default CONFIG.direct exposes verified Discord invite URL", () => {
  const active = C.activeDirectChannels();
  const discord = active.find((ch) => ch.id === "discord");
  assert.ok(discord, "expected discord channel in activeDirectChannels()");
  assert.equal(discord.label, "Discord");
  assert.equal(discord.url, "https://discord.gg/zXqfbaHUfN");
  assert.equal(C.isSafeExternalUrl(discord.url), true);
});
