"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelMyAppointment, saveAnamnese } from "@/app/actions/cliente";
import { AnamneseForm } from "./AnamneseForm";
import type { AnamneseData, Level } from "@/content/anamnese";
import { btn, ErrorBox, textAction } from "./ui";

export function CancelMine({ id, label }: { id: string; label: string }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!confirm)
    return (
      <button type="button" className={`${textAction} text-alert`} onClick={() => setConfirm(true)}>
        Cancelar
      </button>
    );
  return (
    <div className="mb-2 mt-1 w-full space-y-2 rounded-[10px] bg-alert-soft p-3">
      <p className="text-[0.95rem] font-medium">Cancelar {label}?</p>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex gap-2">
        <button
          type="button"
          className={btn.danger}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await cancelMyAppointment(id);
              if (!r.ok) return setError(r.error);
              router.refresh();
            })
          }
        >
          {pending ? "Cancelando…" : "Sim, cancelar"}
        </button>
        <button type="button" className={btn.ghost} onClick={() => setConfirm(false)}>
          Manter
        </button>
      </div>
    </div>
  );
}

export function MyAnamneseForm({ initial, level }: { initial: AnamneseData | null; level: Level }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  if (saved)
    return (
      <div className="rounded-[var(--radius-card)] bg-brand-soft p-5">
        <p className="font-medium">Ficha atualizada. Ela será revisada antes do seu próximo horário.</p>
        <button type="button" className={`${btn.primary} mt-4 w-full`} onClick={() => router.push("/minha-conta")}>
          Voltar para meus horários
        </button>
      </div>
    );
  return (
    <AnamneseForm
      level={level}
      initial={initial}
      submitLabel="Salvar ficha"
      onSubmit={async (d) => {
        const r = await saveAnamnese(d, level);
        if (r.ok) setSaved(true);
        return r;
      }}
    />
  );
}
