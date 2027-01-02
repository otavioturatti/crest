import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { invoke } from "@tauri-apps/api/core";
import { animate, cancelFrame, frame, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { chatName } from "../features/notices/chat.model";
import { openChatBubble } from "../features/notices/store";
import { lang, t } from "../i18n";
import { isNative } from "../platform/native";
import { WechatLogo } from "../ui/iconset";
import { chatBubbleFrame, chatBubbleSize } from "./chatBubbleGeometry";
import { uprightCss, type Edge } from "./edge";

type ChatNotice = { id: string };
const CLICK_AT = 0.74;
const FAILURE_MS = 2200;

export function ChatBubble({ notice, width, height, room, edge, top, glass }: {
  notice: ChatNotice | null;
  width: MotionValue<number>;
  height: MotionValue<number>;
  room: number;
  edge: Edge;
  top: MotionValue<number>;
  glass: boolean;
}) {
  const reduced = useReducedMotion() === true;
  const [last, setLast] = useState<ChatNotice | null>(null);
  const [failed, setFailed] = useState<ChatNotice | null>(null);
  const shown = notice ?? last;
  const name = chatName(lang());
  const failure = failed && (!notice || notice.id === failed.id) ? failed : null;
  const active = notice !== null;
  const phase = useMotionValue(0);
  const button = useRef<HTMLButtonElement>(null);
  const latest = useRef<string | null>(null);
  const pending = useRef<ChatNotice | null>(null);

  useLayoutEffect(() => {
    if (notice) {
      latest.current = notice.id;
      setLast(notice);
      setFailed((old) => old?.id === notice.id ? old : null);
    }
  }, [notice]);
  useEffect(() => () => { pending.current = null; }, []);
  useEffect(() => {
    if (!failed) return;
    const timer = window.setTimeout(() => setFailed(null), FAILURE_MS);
    return () => window.clearTimeout(timer);
  }, [failed]);
  useLayoutEffect(() => {
    if (reduced || (!active && phase.get() === 0)) {
      phase.set(active ? 1 : 0);
      if (!active) setLast(null);
      return;
    }
    const controls = animate(phase, active ? 1 : 0, {
      duration: active ? 0.48 : 0.42,
      ease: active ? [0.18, 0.62, 0.25, 1] : [0.44, 0.05, 0.65, 1],
      onComplete: () => { if (!active) setLast(null); },
    });
    return () => controls.stop();
  }, [active, phase, reduced]);

  const shape = useTransform([width, height, phase], ([w, h, p]: number[]) => {
    const size = chatBubbleSize(h, room - w / 2);
    return size ? chatBubbleFrame(size, p) : { x: 0, radius: 0, bridgeOpacity: 0, bridge: "" };
  });
  const centre = useTransform(shape, (f) => f.x);
  const radius = useTransform(shape, (f) => f.radius);
  const bridge = useTransform(shape, (f) => f.bridge);
  const bridgeOpacity = useTransform(shape, (f) => f.bridgeOpacity);
  const x = useTransform(shape, (f) => f.x - f.radius);
  const y = useTransform(shape, (f) => -f.radius);
  const diameter = useTransform(shape, (f) => 2 * f.radius);
  const iconOpacity = useTransform(phase, [0.34, 0.72], [0, 1]);
  const pointerEvents = useTransform(phase, (p) => p >= CLICK_AT ? "auto" as const : "none" as const);
  const failureTop = useTransform(height, (h) => h / 2 + 6);
  useChatHitRect(button, active, radius, x, top, phase, edge, room);

  async function open(clicked: ChatNotice) {
    if (pending.current?.id === clicked.id) return;
    pending.current = clicked;
    setFailed(null);
    const opened = await openChatBubble(clicked.id).catch(() => false);
    if (pending.current !== clicked) return;
    pending.current = null;
    if (!opened && latest.current === clicked.id) setFailed(clicked);
  }

  if (!shown && !failure) return null;
  return (
    <div data-chat-bubble className="pointer-events-none absolute left-full top-1/2">
      {shown && (
        <>
          <svg aria-hidden width="1" height="1" className="absolute top-0 left-0 overflow-visible" fill={glass ? "var(--glass-tint)" : "var(--notch-closed)"}>
            <motion.path d={bridge} opacity={bridgeOpacity} />
            <motion.circle cx={centre} cy={0} r={radius} />
          </svg>
          <motion.button
            ref={button}
            type="button"
            disabled={!active}
            aria-label={name}
            title={name}
            className="absolute top-0 left-0 grid place-items-center rounded-full outline-none focus-visible:shadow-[inset_0_0_0_1px_var(--accent)]"
            style={{ x, y, width: diameter, height: diameter, clipPath: "circle(50%)", pointerEvents: active ? pointerEvents : "none" }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              if (notice) void open(notice);
            }}
          >
            <motion.span className="grid size-[70%] place-items-center" style={{ opacity: iconOpacity, transform: uprightCss(edge) }}>
              <WechatLogo aria-hidden className="size-full" color="#09B95D" weight="fill" />
            </motion.span>
          </motion.button>
        </>
      )}
      {failure && (
        <motion.span
          role="status"
          dir="auto"
          className="absolute right-0 z-10 w-max rounded-md bg-elevated px-2 py-1 text-footnote text-label ring-1 ring-separator shadow-sm"
          style={{ top: failureTop, maxWidth: width, transform: uprightCss(edge) }}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.12 }}
        >
          {t("Zu {name} konnte nicht gewechselt werden", { name })}
        </motion.span>
      )}
    </div>
  );
}

/** An independent hit zone makes the round button clickable without letting the rest of the transparent window take the pointer. */
function useChatHitRect(button: RefObject<HTMLButtonElement | null>, active: boolean, radius: MotionValue<number>, x: MotionValue<number>, top: MotionValue<number>, phase: MotionValue<number>, edge: Edge, room: number) {
  useLayoutEffect(() => {
    const el = button.current;
    if (!isNative || !active || !el) return;
    let sent = "";
    const report = () => {
      const { x, y, width: w, height: h } = el.getBoundingClientRect();
      const rect = phase.get() >= CLICK_AT && w > 0 && h > 0 ? { x, y, w, h, radius: w / 2 } : null;
      const key = rect ? `${x.toFixed(2)},${y.toFixed(2)},${w.toFixed(2)},${h.toFixed(2)}` : "";
      if (key === sent) return;
      sent = key;
      void invoke("set_overlay_rect", { id: "wechat", rect }).catch(() => {});
    };
    const queue = () => frame.postRender(report);
    const ro = new ResizeObserver(queue);
    const off = [radius, x, top, phase].map((value) => value.on("change", queue));
    ro.observe(el);
    window.addEventListener("resize", queue);
    queue();
    return () => {
      cancelFrame(report);
      ro.disconnect();
      off.forEach((stop) => stop());
      window.removeEventListener("resize", queue);
      if (sent) void invoke("set_overlay_rect", { id: "wechat", rect: null }).catch(() => {});
    };
  }, [button, active, radius, x, top, phase, edge, room]);
}
