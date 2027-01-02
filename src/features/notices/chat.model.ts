export const CHAT_ID = "chat:wechat";

export function chatName(language: string): string {
  return language.startsWith("zh") ? "微信" : "WeChat";
}

/** Match the client itself, excluding WeCom, the input method and unrelated apps. */
export function isWeChat(appId: string, name: string): boolean {
  const id = appId.trim().toLowerCase().split(/[\\/]/).at(-1) ?? "";
  const display = name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, "");
  return id === CHAT_ID || /^(?:tencent\.)?(?:wechat|weixin)(?:\.exe)?$/.test(id)
    || /^(?:微信|wechat|weixin)(?:\.exe)?$/.test(display);
}

export type ChatSource = "chat" | "windows";
const SAME_BURST_MS = 2500;

/** A toast is better evidence than a flash. Two real toasts, however, can be two messages. */
export function reconcileChatNotice(previous: { source: ChatSource; at: number } | undefined, source: ChatSource, now: number) {
  if (!previous || now < previous.at || now - previous.at >= SAME_BURST_MS) return "new";
  if (source === "chat") return "ignore";
  return previous.source === "chat" ? "upgrade" : "new";
}
