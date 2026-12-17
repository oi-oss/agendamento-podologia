import type { ReactNode } from "react";

export const btn = {
  primary:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-base font-medium tracking-wide text-white transition hover:bg-black active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-35",
  secondary:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-ink/25 bg-transparent px-6 py-3 text-base font-medium text-ink transition hover:border-ink disabled:opacity-40",
  ghost:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 py-2 text-base text-ink hover:bg-brand-soft disabled:opacity-40",
  danger:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-alert/40 bg-transparent px-4 py-2 text-base font-medium text-alert hover:bg-alert-soft disabled:opacity-40",
  small:
    "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-ink/20 bg-transparent px-3.5 py-1.5 text-sm font-medium text-ink hover:border-ink disabled:opacity-40",
};

export const input =
  "block w-full min-h-12 rounded-lg border border-line bg-surface px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink/30";

export const label = "mb-1.5 block text-[0.95rem] font-medium text-ink";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[var(--radius-card)] border border-line bg-surface p-5 ${className}`}>{children}</div>;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "alert" | "warn" | "ok"; children: ReactNode }) {
  const tones = {
    neutral: "bg-bg text-muted border-line",
    alert: "bg-alert-soft text-alert border-alert/20",
    warn: "bg-warn-soft text-warn border-warn/20",
    ok: "bg-brand-soft text-brand-dark border-brand/20",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[0.78rem] font-medium leading-5 ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function AlertChips({ alerts }: { alerts: { label: string; detail?: string }[] }) {
  if (!alerts.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Alertas de saúde">
      {alerts.map((a) => (
        <Badge key={a.label} tone="alert">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-alert" />
          <span>
            {a.label}
            {a.detail ? <span className="font-normal">: {a.detail}</span> : null}
          </span>
        </Badge>
      ))}
    </div>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg border border-alert/20 bg-alert-soft px-4 py-3 text-[0.95rem] text-alert">
      {children}
    </p>
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="font-serif text-[2.3rem] leading-[1.05]">{children}</h1>
      {sub ? <p className="mt-1 text-muted">{sub}</p> : null}
    </div>
  );
}
