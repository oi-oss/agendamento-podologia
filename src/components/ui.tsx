import type { ReactNode } from "react";

// Botões com canto de 12px (não pílula) e secundários preenchidos de leve, sem contorno.
export const btn = {
  primary:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-base font-medium text-white transition hover:bg-brand-dark active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-35",
  primarySmall:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-ink px-4 py-2 text-[0.95rem] font-medium text-white transition hover:bg-brand-dark disabled:opacity-35",
  secondary:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ink/[0.06] px-5 py-3 text-base font-medium text-ink transition hover:bg-ink/10 disabled:opacity-40",
  ghost:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-base text-ink hover:bg-ink/5 disabled:opacity-40",
  danger:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-alert/[0.08] px-4 py-2 text-base font-medium text-alert hover:bg-alert/[0.14] disabled:opacity-40",
  small:
    "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] bg-ink/[0.06] px-3.5 py-1.5 text-sm font-medium text-ink transition hover:bg-ink/10 disabled:opacity-40",
};

/** Ação só em texto, para listas e barras de ação (sem caixa em volta). */
export const textAction = "inline-flex min-h-11 items-center px-1 text-[0.95rem] font-medium transition hover:opacity-70 disabled:opacity-40";

export const input =
  "block w-full min-h-12 rounded-[10px] border border-line bg-surface px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink/30";

export const label = "mb-1.5 block text-[0.95rem] font-medium text-ink";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[var(--radius-card)] bg-surface p-5 ${className}`}>{children}</div>;
}

/** Situação em texto colorido, sem pílula. */
export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "alert" | "warn" | "ok"; children: ReactNode }) {
  const tones = { neutral: "text-muted", alert: "text-alert", warn: "text-warn", ok: "text-accent" };
  return <span className={`shrink-0 text-[0.85rem] font-medium ${tones[tone]}`}>{children}</span>;
}

/** Seta de navegação em traço. */
export function Chevron({ dir = "right", className = "h-5 w-5" }: { dir?: "left" | "right"; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={dir === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

/** Controle segmentado no padrão do iPhone: trilho cinza e a opção ativa em branco. */
export const seg = {
  track: "grid rounded-[10px] bg-ink/[0.07] p-[3px]",
  item: "rounded-[8px] py-1.5 text-center text-[0.95rem] transition",
  on: "bg-surface font-medium text-ink shadow-[0_1px_3px_rgba(48,41,83,.12)]",
  off: "text-muted hover:text-ink",
};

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
    <p role="alert" className="rounded-[10px] bg-alert-soft px-4 py-3 text-[0.95rem] text-alert">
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
