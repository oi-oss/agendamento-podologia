"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin", label: "Agenda" },
  { href: "/admin/clientes", label: "Clientes" },
  { href: "/admin/resumo", label: "Resumo" },
  { href: "/admin/configuracoes", label: "Ajustes" },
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
              className={`relative flex items-center justify-center gap-2 py-4 text-[0.95rem] md:rounded-full md:px-4 md:py-2 ${
                active(it.href) ? "text-ink underline decoration-1 underline-offset-[6px] md:no-underline md:bg-brand-soft" : "text-muted hover:text-ink"
              }`}
            >
              {it.label}
              {it.href === "/admin/clientes" && pending > 0 ? (
                <span className="absolute top-2.5 right-[22%] min-w-5 rounded-full bg-accent px-1.5 text-center text-[0.7rem] leading-5 text-white md:static">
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
