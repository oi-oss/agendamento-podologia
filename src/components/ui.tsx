import type { ReactNode } from "react";

export const btn = {
  primary:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-base font-medium text-white transition hover:bg-brand-dark active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-35",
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

/** Ícone de atenção em traço, no mesmo peso dos ícones de linha da marca. */
export function WarnIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M10.3 4 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

/** Alertas de saúde como texto: o nome da condição em vermelho e o detalhe em cinza, um por linha. */
export function HealthAlerts({ alerts, className = "" }: { alerts: { label: string; detail?: string }[]; className?: string }) {
  if (!alerts.length) return null;
  return (
    <div className={`flex gap-2 text-[0.95rem] leading-snug ${className}`}>
      <WarnIcon className="mt-[2px] h-[18px] w-[18px] shrink-0 text-alert" />
      <ul className="min-w-0 space-y-0.5" aria-label="Atenção na saúde">
        {alerts.map((a) => (
          <li key={a.label}>
            <span className="font-medium text-alert">{a.label}</span>
            {a.detail ? <span className="text-muted"> · {a.detail}</span> : null}
          </li>
        ))}
      </ul>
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
      <h1 className="text-[1.65rem] font-semibold leading-tight">{children}</h1>
      {sub ? <p className="mt-1 text-muted">{sub}</p> : null}
    </div>
  );
}
