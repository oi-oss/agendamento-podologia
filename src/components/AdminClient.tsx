"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createClientAdmin,
  deleteClient,
  resetClientPin,
  reviewAnamnese,
  saveAnamneseAdmin,
  saveAppointmentNotes,
  updateClientAdmin,
} from "@/app/actions/admin";
import { AnamneseForm } from "./AnamneseForm";
import { levelLabel, type AnamneseData, type Level } from "@/content/anamnese";
import { TERM_CHECKBOX } from "@/content/termo";
import { btn, input, label, ErrorBox } from "./ui";

const mask = (v: string) => {
  const d = v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export function NewClientForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createClientAdmin({ name, phone });
          if (!r.ok) return setError(r.error);
          router.push(`/admin/clientes/${r.id}`);
        });
      }}
    >
      <div>
        <label className={label} htmlFor="n">
          Nome completo
        </label>
        <input id="n" className={input} value={name} onChange={(e) => setName(e.target.value)} autoCapitalize="words" required />
      </div>
      <div>
        <label className={label} htmlFor="p">
          WhatsApp com DDD
        </label>
        <input id="p" className={input} inputMode="tel" value={phone} onChange={(e) => setPhone(mask(e.target.value))} placeholder="(11) 99999-9999" required />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <button className={`${btn.primary} w-full`} disabled={pending}>
        {pending ? "Salvando…" : "Cadastrar cliente"}
      </button>
      <p className="text-sm text-muted">Depois do cadastro você pode preencher a ficha com ela e agendar.</p>
    </form>
  );
}

export function EditClient({ id, name: n0, phone: p0, notes: o0 }: { id: string; name: string; phone: string; notes: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(n0);
  const [phone, setPhone] = useState(mask(p0));
  const [notes, setNotes] = useState(o0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!open)
    return (
      <button type="button" className={btn.small} onClick={() => setOpen(true)}>
        Editar dados
      </button>
    );
  return (
    <form
      className="mt-3 w-full space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateClientAdmin(id, { name, phone, admin_notes: notes });
          if (!r.ok) return setError(r.error);
          setOpen(false);
          router.refresh();
        });
      }}
    >
      <div>
        <label className={label} htmlFor="en">
          Nome
        </label>
        <input id="en" className={input} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className={label} htmlFor="ep">
          WhatsApp
        </label>
        <input id="ep" className={input} inputMode="tel" value={phone} onChange={(e) => setPhone(mask(e.target.value))} />
      </div>
      <div>
        <label className={label} htmlFor="eo">
          Observações internas (preferências, como chegou ao estúdio…)
        </label>
        <textarea id="eo" className={input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex gap-2">
        <button className={btn.primary} disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className={btn.ghost} onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function ResetPin({ id, phone, name }: { id: string; phone: string; name: string }) {
  const [pin, setPin] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (pin)
    return (
      <div className="w-full rounded-lg border border-line bg-brand-soft p-3">
        <p>
          Código novo: <strong className="text-xl tracking-widest">{pin}</strong>
        </p>
        <a
          className={`${btn.small} mt-2`}
          target="_blank"
          rel="noreferrer"
          href={`https://wa.me/${phone}?text=${encodeURIComponent(`Olá, ${name.split(" ")[0]}! Seu novo código para o app de agendamento é ${pin}.`)}`}
        >
          Enviar pelo WhatsApp
        </a>
      </div>
    );
  return (
    <button
      type="button"
      className={btn.small}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await resetClientPin(id);
          if (r.ok) setPin(r.pin);
        })
      }
    >
      {pending ? "Gerando…" : "Gerar código de acesso"}
    </button>
  );
}

export function ReviewForm({ anamneseId }: { anamneseId: string }) {
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="mt-4 space-y-2 rounded-lg border border-warn/30 bg-warn-soft p-4">
      <label className="block font-medium" htmlFor="rv">
        Notas da revisão (opcional, só você vê)
      </label>
      <textarea id="rv" className={input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: confirmar glicemia no dia; evitar desbaste profundo" />
      <ErrorBox>{error}</ErrorBox>
      <button
        type="button"
        className={`${btn.primary} w-full`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await reviewAnamnese(anamneseId, notes);
            if (!r.ok) return setError(r.error);
            router.refresh();
          })
        }
      >
        {pending ? "Salvando…" : "Marcar ficha como revisada"}
      </button>
    </div>
  );
}

export function VisitNotes({ id, notes: n0 }: { id: string; notes: string }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(n0);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!open)
    return (
      <div className="mt-1">
        {n0 ? <p className="whitespace-pre-wrap text-[0.95rem]">{n0}</p> : null}
        <button type="button" className="mt-1 text-sm text-accent underline decoration-1 underline-offset-4" onClick={() => setOpen(true)}>
          {n0 ? "Editar anotação" : "+ Anotar atendimento"}
        </button>
      </div>
    );
  return (
    <div className="mt-2 space-y-2">
      <textarea className={input} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="O que foi feito, orientações, próximo retorno…" aria-label="Anotação do atendimento" />
      <div className="flex gap-2">
        <button
          type="button"
          className={btn.small}
          disabled={pending}
          onClick={() =>
            start(async () => {
              await saveAppointmentNotes(id, notes);
              setOpen(false);
              router.refresh();
            })
          }
        >
          {pending ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className="text-sm font-medium text-muted" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

export function AdminAnamneseForm({
  clientId,
  initial,
  needsConsent,
  level: level0,
}: {
  clientId: string;
  initial: AnamneseData | null;
  needsConsent: boolean;
  level: Level;
}) {
  const [consent, setConsent] = useState(false);
  const [level, setLevel] = useState<Level>(level0);
  const router = useRouter();
  return (
    <>
    <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Tipo de ficha">
      {(["manicure", "podologia"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={level === l}
          onClick={() => setLevel(l)}
          className={`min-h-12 rounded-full border px-3 text-[0.95rem] ${level === l ? "border-ink bg-ink text-white" : "border-line bg-surface"}`}
        >
          {levelLabel[l]}
        </button>
      ))}
    </div>
    <AnamneseForm
      key={level}
      level={level}
      initial={initial}
      submitLabel="Salvar ficha"
      footer={
        needsConsent ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-warn/30 bg-warn-soft p-4">
            <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--color-brand)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span className="leading-snug">
              <strong>A cliente leu o termo e aceitou presencialmente.</strong> Texto: “{TERM_CHECKBOX}” O aceite fica registrado com data, hora e seu e-mail.
            </span>
          </label>
        ) : null
      }
      onSubmit={async (d) => {
        const r = await saveAnamneseAdmin(clientId, d, consent, level);
        if (r.ok) router.push(`/admin/clientes/${clientId}`);
        return r;
      }}
    />
    </>
  );
}

export function DeleteClient({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (!open)
    return (
      <button type="button" className={btn.danger} onClick={() => setOpen(true)}>
        Excluir cliente e todos os dados
      </button>
    );
  return (
    <div className="space-y-2 rounded-lg border border-alert/30 bg-alert-soft p-4">
      <p className="font-medium">Isso apaga cadastro, ficha, aceite e histórico de {name}. Não dá para desfazer.</p>
      <label className="block text-sm" htmlFor="dc">
        Para confirmar, digite o nome: <strong>{name}</strong>
      </label>
      <input id="dc" className={input} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      <ErrorBox>{error}</ErrorBox>
      <div className="flex gap-2">
        <button
          type="button"
          className={btn.danger}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await deleteClient(id, typed);
              if (r && !r.ok) setError(r.error);
            })
          }
        >
          {pending ? "Excluindo…" : "Excluir definitivamente"}
        </button>
        <button type="button" className={btn.ghost} onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
