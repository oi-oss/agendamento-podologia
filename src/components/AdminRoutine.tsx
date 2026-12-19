"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { markSent, waitlistAction } from "@/app/actions/admin";
import { textAction } from "./ui";

/** Abre o WhatsApp com a mensagem pronta e marca como enviado. */
export function SendReminder({ id, href, sent }: { id: string; href: string; sent: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-disabled={pending}
      className={`${textAction} shrink-0 ${sent ? "text-muted" : "text-accent"}`}
      onClick={() =>
        start(async () => {
          await markSent(id, "lembrete");
          router.refresh();
        })
      }
    >
      {sent ? "Lembrar de novo" : "Lembrar"}
    </a>
  );
}

export function WaitActions({ id, href, contacted }: { id: string; href: string; contacted: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const act = (a: "chamada" | "remover") =>
    start(async () => {
      await waitlistAction(id, a);
      router.refresh();
    });
  return (
    <div className="flex shrink-0 gap-3">
      <a href={href} target="_blank" rel="noreferrer" className={`${textAction} text-accent`} onClick={() => act("chamada")}>
        {contacted ? "Chamar de novo" : "Chamar"}
      </a>
      <button type="button" className={`${textAction} text-muted`} disabled={pending} onClick={() => act("remover")}>
        Remover
      </button>
    </div>
  );
}
