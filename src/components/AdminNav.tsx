"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Agenda", icon: "📅" },
  { href: "/admin/clientes", label: "Clientes", icon: "👤" },
  { href: "/admin/configuracoes", label: "Ajustes", icon: "⚙" },
];

export function AdminNav({ pending }: { pending: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <nav
      aria-label="Painel"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-3xl md:gap-1">
        {items.map((it) => (
          <li key={it.href} className="flex-1 md:flex-none">
            <Link
              href={it.href}
              aria-current={active(it.href) ? "page" : undefined}
              className={`relative flex flex-col items-center gap-0.5 py-2 text-xs font-semibold md:flex-row md:gap-2 md:rounded-lg md:px-3 md:text-[0.95rem] ${
                active(it.href) ? "text-brand md:bg-brand-soft" : "text-muted hover:text-ink"
              }`}
            >
              <span aria-hidden className="text-lg md:text-base">
                {it.icon}
              </span>
              {it.label}
              {it.href === "/admin/clientes" && pending > 0 ? (
                <span className="absolute top-1 right-[30%] min-w-5 rounded-full bg-warn px-1.5 text-center text-[0.7rem] leading-5 text-white md:static">
                  {pending}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
