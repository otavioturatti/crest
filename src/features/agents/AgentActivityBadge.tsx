import { useEffect, useRef } from "react";
import { useIsPresent } from "motion/react";
import { noticeHover } from "../../notch/useNotchState";
import { t } from "../../i18n";
import { BrandLogo } from "../../ui/brands";
import { openAgentFromBadge, type ActivityBadge } from "./activity-store";
import { dismissAgentPreview, enterAgent, leaveAgent } from "./preview-hover";
import { agentLogo, AGENT_NAMES, type AgentSource } from "./sessions";

export const AGENT_ACTIVITY_SIZE = 24;

type MarkProps = ActivityBadge & { source: AgentSource };

export function AgentActivityBadge({ covered, ...mark }: MarkProps & { covered?: boolean }) {
  const { source, phase, runningCount } = mark;
  const ref = useRef<HTMLButtonElement>(null);
  const present = useIsPresent();
  const finished = phase === "finished";
  const interactive = present && !covered;
  useEffect(() => {
    const button = ref.current;
    return () => { if (button) leaveAgent(button); };
  }, [interactive]);
  const status = t(phase === "working" ? "Arbeitet" : phase === "waiting" ? "Braucht dich" : "Leerlauf");
  const agent = AGENT_NAMES[source];
  const label = runningCount > 0
    ? t("{agent} arbeitet, aktive Sitzungen: {count}", { agent, count: runningCount }) + (phase === "waiting" ? ` · ${status}` : "")
    : `${agent}: ${status}`;

  return (
    <button
      type="button"
      ref={ref}
      data-agent-activity-badge={interactive ? source : undefined}
      disabled={!interactive}
      aria-label={label}
      className={`relative before:absolute before:-inset-[3px] flex shrink-0 items-center justify-center rounded-full hover:bg-fill-2 focus-visible:ring-1 focus-visible:ring-accent ${finished ? "text-label-2" : "text-label"}`}
      style={{ width: AGENT_ACTIVITY_SIZE, height: AGENT_ACTIVITY_SIZE, pointerEvents: interactive ? "auto" : "none" }}
      onPointerEnter={(e) => enterAgent(e.currentTarget)}
      onPointerLeave={(e) => leaveAgent(e.currentTarget)}
      onClick={(event) => {
        event.stopPropagation();
        noticeHover.set(true);
        dismissAgentPreview();
        void openAgentFromBadge(source);
      }}
    >
      <AgentActivityMark {...mark} />
    </button>
  );
}

/** Share the same stationary mark between the collapsed row and its notices. */
export function AgentActivityMark({ source, phase, sessions }: MarkProps) {
  const dot = phase === "waiting" ? "bg-orange" : phase === "working" ? "bg-green"
    : sessions.some((s) => s.signal === "failed") ? "bg-red" : "bg-label-3";
  return (
    <span className="pointer-events-none relative flex size-6 shrink-0 items-center justify-center" aria-hidden="true">
      <BrandLogo id={agentLogo(source)} size={17} />
      <span className={`absolute top-0 right-0 size-1.5 rounded-full ring-1 ring-notch ${dot}`} />
    </span>
  );
}
