"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Ícones de traço no peso dos ícones da marca. No celular, ícone + nome; no computador, só o nome.
const ICONS: Record<string, React.ReactNode> = {
  agenda: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  clientes: (
    <>
      <circle cx="12" cy="8" r="3.8" />
      <path d="M4.5 20.5c0-3.9 3.4-6.2 7.5-6.2s7.5 2.3 7.5 6.2" />
    </>
  ),
  resumo: <path d="M6 20v-6M12 20V5M18 20v-9" />,
  ajustes: (
    <>
      <path d="M4 7h9M18.5 7H20M4 17h3M11.5 17H20" />
      <circle cx="15.8" cy="7" r="2.3" />
      <circle cx="9.2" cy="17" r="2.3" />
    </>
  ),
};

const items = [
  { href: "/admin", label: "Agenda", icon: "agenda" },
  { href: "/admin/clientes", label: "Clientes", icon: "clientes" },
  { href: "/admin/resumo", label: "Resumo", icon: "resumo" },
  { href: "/admin/configuracoes", label: "Ajustes", icon: "ajustes" },
];

export function AdminNav({ pending }: { pending: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <nav
      aria-label="Painel"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:static md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-3xl md:gap-1">
        {items.map((it) => {
          const on = active(it.href);
          const count = it.href === "/admin/clientes" && pending > 0 ? pending : 0;
          return (
            <li key={it.href} className="flex-1 md:flex-none">
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-1 pt-2 pb-1.5 text-[0.72rem] md:flex-row md:gap-1.5 md:rounded-[10px] md:px-3.5 md:py-2 md:text-[0.95rem] ${
                  on ? "font-medium text-ink md:bg-ink/[0.06]" : "text-muted hover:text-ink"
                }`}
              >
                <span className="relative md:hidden">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden>
                    {ICONS[it.icon]}
                  </svg>
                  {count ? (
                    <span className="absolute -top-1 -right-2.5 min-w-[18px] rounded-full bg-alert px-1 text-center text-[0.65rem] leading-[18px] font-medium text-white">
                      {count}
                    </span>
                  ) : null}
                </span>
                {it.label}
                {count ? (
                  <span className="hidden text-[0.85rem] font-medium text-alert md:inline" aria-label={`${count} fichas para revisar`}>
                    {count}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
