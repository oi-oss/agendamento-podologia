"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminBook,
  adminReschedule,
  cancelAppointment,
  markSent,
  createBlock,
  deleteBlock,
  findClients,
  setAppointmentStatus,
} from "@/app/actions/admin";
import { btn, input, label, ErrorBox } from "./ui";

const PAY: { v: "pix" | "dinheiro" | "cartao" | "outro"; l: string }[] = [
  { v: "pix", l: "Pix" },
  { v: "dinheiro", l: "Dinheiro" },
  { v: "cartao", l: "Cartão" },
  { v: "outro", l: "Outro" },
];

export function AppointmentActions({
  id,
  status,
  name,
  date,
  time,
  review,
}: {
  id: string;
  status: string;
  name: string;
  date: string;
  time: string;
  /** link do WhatsApp para pedir avaliação (só quando há link do Google e ainda não pediu) */
  review?: string | null;
}) {
  const [mode, setMode] = useState<"idle" | "cancel" | "pay" | "move">("idle");
  const [reason, setReason] = useState("");
  const [d, setD] = useState(date);
  const [t, setT] = useState(time);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError("");
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Erro");
      else {
        setMode("idle");
        router.refresh();
      }
    });

  if (status === "cancelado") return null;

  if (mode === "cancel")
    return (
      <div className="mt-3 space-y-2 rounded-lg bg-alert-soft p-3">
        <label className="block text-sm font-medium" htmlFor={`r-${id}`}>
          Cancelar horário de {name}? Motivo (opcional)
        </label>
        <input id={`r-${id}`} className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: cliente pediu para cancelar" />
        <ErrorBox>{error}</ErrorBox>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.danger} disabled={pending} onClick={() => run(() => cancelAppointment(id, reason))}>
            {pending ? "Cancelando…" : "Confirmar cancelamento"}
          </button>
          <button type="button" className={btn.ghost} onClick={() => setMode("idle")}>
            Voltar
          </button>
        </div>
      </div>
    );

  if (mode === "pay")
    return (
      <div className="mt-3 space-y-2 border-t border-line pt-3">
        <p className="text-sm font-medium">Como {name} pagou?</p>
        <div className="grid grid-cols-4 gap-2">
          {PAY.map((p) => (
            <button key={p.v} type="button" className={btn.small} disabled={pending} onClick={() => run(() => setAppointmentStatus(id, "concluido", p.v))}>
              {p.l}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" className={btn.ghost} disabled={pending} onClick={() => run(() => setAppointmentStatus(id, "concluido", null))}>
            Marcar sem registrar pagamento
          </button>
          <button type="button" className={btn.ghost} onClick={() => setMode("idle")}>
            Voltar
          </button>
        </div>
        <ErrorBox>{error}</ErrorBox>
      </div>
    );

  if (mode === "move")
    return (
      <div className="mt-3 space-y-2 border-t border-line pt-3">
        <p className="text-sm font-medium">Remarcar {name} para</p>
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="Novo dia" type="date" className={input} value={d} onChange={(e) => setD(e.target.value)} />
          <input aria-label="Novo horário" type="time" step={300} className={input} value={t} onChange={(e) => setT(e.target.value)} />
        </div>
        <ErrorBox>{error}</ErrorBox>
        <div className="flex gap-2">
          <button type="button" className={btn.primary} disabled={pending} onClick={() => run(() => adminReschedule(id, d, t))}>
            {pending ? "Salvando…" : "Salvar novo horário"}
          </button>
          <button type="button" className={btn.ghost} onClick={() => setMode("idle")}>
            Voltar
          </button>
        </div>
      </div>
    );

  return (
    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 sm:grid-cols-4">
      {status === "confirmado" ? (
        <>
          <button type="button" className={btn.small} disabled={pending} onClick={() => setMode("pay")}>
            ✓ Atendida
          </button>
          <button type="button" className={btn.small} disabled={pending} onClick={() => run(() => setAppointmentStatus(id, "faltou"))}>
            Faltou
          </button>
          <button type="button" className={btn.small} onClick={() => setMode("move")}>
            Remarcar
          </button>
          <button type="button" className={`${btn.small} text-alert`} onClick={() => setMode("cancel")}>
            Cancelar
          </button>
        </>
      ) : (
        <>
          {review ? (
            <a
              href={review}
              target="_blank"
              rel="noreferrer"
              className={`${btn.small} col-span-2 sm:col-span-2`}
              onClick={() =>
                start(async () => {
                  await markSent(id, "avaliacao");
                  router.refresh();
                })
              }
            >
              Pedir avaliação
            </a>
          ) : null}
          <button
            type="button"
            className={`${btn.small} ${review ? "col-span-2 sm:col-span-2" : "col-span-2 sm:col-span-4"}`}
            disabled={pending}
            onClick={() => run(() => setAppointmentStatus(id, "confirmado"))}
          >
            Desfazer ({status === "concluido" ? "atendida" : "faltou"})
          </button>
        </>
      )}
      {error ? (
        <div className="col-span-2 sm:col-span-4">
          <ErrorBox>{error}</ErrorBox>
        </div>
      ) : null}
    </div>
  );
}

export function RemoveBlock({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      className={btn.small}
      disabled={pending}
      onClick={() =>
        start(async () => {
          await deleteBlock(id);
          router.refresh();
        })
      }
    >
      {pending ? "Removendo…" : "Desbloquear"}
    </button>
  );
}

type Svc = { id: string; name: string; duration_min: number; is_addon: boolean };

export function DayTools({ date, services }: { date: string; services: Svc[] }) {
  const [open, setOpen] = useState<"none" | "book" | "block">("none");
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={open === "book" ? btn.primary : btn.secondary} onClick={() => setOpen(open === "book" ? "none" : "book")}>
          + Agendar
        </button>
        <button type="button" className={open === "block" ? btn.primary : btn.secondary} onClick={() => setOpen(open === "block" ? "none" : "block")}>
          Bloquear horário
        </button>
      </div>
      {open === "book" ? <BookForm date={date} services={services} onDone={() => setOpen("none")} /> : null}
      {open === "block" ? <BlockForm date={date} onDone={() => setOpen("none")} /> : null}
    </div>
  );
}

function BlockForm({ date, onDone }: { date: string; onDone: () => void }) {
  const [d, setD] = useState(date);
  const [allDay, setAllDay] = useState(false);
  const [until, setUntil] = useState("");
  const [startT, setStartT] = useState("12:00");
  const [endT, setEndT] = useState("13:00");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className="mt-3 space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError("");
          const r = await createBlock({ date: d, start: startT, end: endT, reason, allDay, until: until || undefined });
          router.refresh();
          if (!r.ok) return setError(r.error);
          onDone();
        });
      }}
    >
      <p className="font-medium">Bloquear horário</p>
      <p className="text-sm text-muted">As clientes deixam de ver esse período como livre.</p>
      <div>
        <label className={label} htmlFor="b-date">
          Dia
        </label>
        <input id="b-date" type="date" className={input} value={d} onChange={(e) => setD(e.target.value)} required />
      </div>
      <label className="flex items-center gap-3 font-medium">
        <input type="checkbox" className="h-5 w-5 accent-[var(--color-ink)]" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
        Dia inteiro (folga, feriado, férias)
      </label>
      {allDay ? (
        <div>
          <label className={label} htmlFor="b-until">
            Até o dia (opcional, para vários dias)
          </label>
          <input id="b-until" type="date" className={input} value={until} min={d} onChange={(e) => setUntil(e.target.value)} />
        </div>
      ) : null}
      {!allDay ? (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={label} htmlFor="b-s">
              Das
            </label>
            <input id="b-s" type="time" className={input} value={startT} onChange={(e) => setStartT(e.target.value)} step={300} required />
          </div>
          <div>
            <label className={label} htmlFor="b-e">
              Até
            </label>
            <input id="b-e" type="time" className={input} value={endT} onChange={(e) => setEndT(e.target.value)} step={300} required />
          </div>
        </div>
      ) : null}
      <div>
        <label className={label} htmlFor="b-r">
          Motivo (só você vê)
        </label>
        <input id="b-r" className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: médico, folga" maxLength={120} />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <button className={`${btn.primary} w-full`} disabled={pending}>
        {pending ? "Salvando…" : "Bloquear"}
      </button>
    </form>
  );
}

function BookForm({ date, services: all, onDone }: { date: string; services: Svc[]; onDone: () => void }) {
  const services = all.filter((s) => !s.is_addon);
  const extras = all.filter((s) => s.is_addon);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; name: string; phone: string }[]>([]);
  const [client, setClient] = useState<{ id: string; name: string } | null>(null);
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [d, setD] = useState(date);
  const [t, setT] = useState("09:00");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const search = (value: string) => {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    if (value.trim().length < 2) return setResults([]);
    timer.current = setTimeout(() => findClients(value).then(setResults), 250);
  };

  return (
    <form
      className="mt-3 space-y-3 rounded-[var(--radius-card)] border border-line bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!client) return setError("Escolha a cliente.");
        start(async () => {
          setError("");
          const r = await adminBook({ clientId: client.id, serviceId, addonIds, date: d, time: t });
          if (!r.ok) return setError(r.error);
          router.refresh();
          onDone();
        });
      }}
    >
      <p className="font-medium">Novo agendamento</p>
      <div className="relative">
        <label className={label} htmlFor="c-q">
          Cliente
        </label>
        {client ? (
          <div className="flex items-center justify-between rounded-lg border border-brand bg-brand-soft px-4 py-3">
            <span className="font-medium">{client.name}</span>
            <button type="button" className="text-sm text-accent underline decoration-1 underline-offset-4" onClick={() => setClient(null)}>
              Trocar
            </button>
          </div>
        ) : (
          <>
            <input id="c-q" className={input} value={q} onChange={(e) => search(e.target.value)} placeholder="Nome ou WhatsApp" autoComplete="off" />
            {results.length ? (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
                {results.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="w-full px-4 py-3 text-left hover:bg-brand-soft" onClick={() => {
                        setClient(r);
                        setResults([]);
                      }}>
                      <span className="font-medium">{r.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-1 text-sm text-muted">
              Cliente nova? Cadastre em{" "}
              <Link href="/admin/clientes/novo" className="text-accent underline decoration-1 underline-offset-4">
                Clientes › Nova
              </Link>
              .
            </p>
          </>
        )}
      </div>
      <div>
        <label className={label} htmlFor="s">
          Serviço
        </label>
        <select id="s" className={input} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.duration_min} min)
            </option>
          ))}
        </select>
      </div>
      {extras.length ? (
        <fieldset>
          <legend className={label}>Adicionais</legend>
          <div className="flex flex-wrap gap-2">
            {extras.map((x) => {
              const on = addonIds.includes(x.id);
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setAddonIds(on ? addonIds.filter((i) => i !== x.id) : [...addonIds, x.id])}
                  className={`min-h-10 rounded-full border px-3 text-sm ${on ? "border-ink bg-ink text-white" : "border-line bg-surface"}`}
                >
                  {x.name} (+{x.duration_min} min)
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={label} htmlFor="bd">
            Dia
          </label>
          <input id="bd" type="date" className={input} value={d} onChange={(e) => setD(e.target.value)} required />
        </div>
        <div>
          <label className={label} htmlFor="bt">
            Horário
          </label>
          <input id="bt" type="time" className={input} value={t} onChange={(e) => setT(e.target.value)} step={300} required />
        </div>
      </div>
      <p className="text-sm text-muted">Aqui você pode encaixar fora do horário padrão. Só não deixa sobrepor outro atendimento.</p>
      <ErrorBox>{error}</ErrorBox>
      <button className={`${btn.primary} w-full`} disabled={pending}>
        {pending ? "Agendando…" : "Agendar"}
      </button>
    </form>
  );
}
