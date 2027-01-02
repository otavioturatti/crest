import { test } from "node:test";
import assert from "node:assert/strict";
import { chatName, isWeChat, reconcileChatNotice } from "./chat.model.ts";
import { normalizeNotices } from "./rules.ts";

test("legacy notice settings keep shell flash listening off", () => {
  assert.equal(normalizeNotices({ enabled: true }).chatBubbles, false);
  assert.equal(normalizeNotices({ enabled: true, chatBubbles: true }).chatBubbles, true);
});

test("only WeChat gets a bubble and the name follows Crest's language", () => {
  assert.ok(isWeChat("Tencent.Weixin", ""));
  assert.ok(isWeChat("WeChat.exe", ""));
  assert.ok(isWeChat("other", "微信"));
  assert.ok(!isWeChat("QQ.exe", "QQ"));
  assert.ok(!isWeChat("WeCom.exe", "WeCom"));
  assert.ok(!isWeChat("WeChatInput.exe", "微信输入法"));
  assert.equal(chatName("zh-CN"), "微信");
  assert.equal(chatName("zh-TW"), "微信");
  assert.equal(chatName("en"), "WeChat");
  assert.equal(chatName("de"), "WeChat");
});

test("repeated flashes and a matching toast show once, two real toasts still count", () => {
  const flash = { source: "chat", at: 10 } as const;
  const toast = { source: "windows", at: 15 } as const;
  assert.equal(reconcileChatNotice(flash, "chat", 100), "ignore");
  assert.equal(reconcileChatNotice(flash, "windows", 100), "upgrade");
  assert.equal(reconcileChatNotice(toast, "chat", 100), "ignore");
  assert.equal(reconcileChatNotice(toast, "windows", 100), "new");
  assert.equal(reconcileChatNotice(flash, "chat", 3000), "new");
});
