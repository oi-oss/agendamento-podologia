"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminBook,
  cancelAppointment,
  createBlock,
  deleteBlock,
  findClients,
  setAppointmentStatus,
} from "@/app/actions/admin";
import { btn, input, label, ErrorBox } from "./ui";

export function AppointmentActions({ id, status, name }: { id: string; status: string; name: string }) {
  const [mode, setMode] = useState<"idle" | "cancel">("idle");
  const [reason, setReason] = useState("");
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
      <div className="mt-3 space-y-2 rounded-xl bg-alert-soft p-3">
        <label className="block text-sm font-semibold" htmlFor={`r-${id}`}>
          Cancelar horário de {name}? Motivo (opcional)
        </label>
        <input id={`r-${id}`} className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: cliente pediu para remarcar" />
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

  return (
    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">
      {status === "confirmado" ? (
        <>
          <button type="button" className={btn.small} disabled={pending} onClick={() => run(() => setAppointmentStatus(id, "concluido"))}>
            ✓ Atendida
          </button>
          <button type="button" className={btn.small} disabled={pending} onClick={() => run(() => setAppointmentStatus(id, "faltou"))}>
            Faltou
          </button>
          <button type="button" className={`${btn.small} text-alert`} onClick={() => setMode("cancel")}>
            Cancelar
          </button>
        </>
      ) : (
        <button type="button" className={`${btn.small} col-span-3`} disabled={pending} onClick={() => run(() => setAppointmentStatus(id, "confirmado"))}>
          Desfazer ({status === "concluido" ? "atendida" : "faltou"})
        </button>
      )}
      {error ? (
        <div className="col-span-3">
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

export function DayTools({ date, services }: { date: string; services: { id: string; name: string; duration_min: number }[] }) {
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
          const r = await createBlock({ date: d, start: startT, end: endT, reason, allDay });
          router.refresh();
          if (!r.ok) return setError(r.error);
          onDone();
        });
      }}
    >
      <p className="font-bold">Bloquear horário</p>
      <p className="text-sm text-muted">As clientes deixam de ver esse período como livre.</p>
      <div>
        <label className={label} htmlFor="b-date">
          Dia
        </label>
        <input id="b-date" type="date" className={input} value={d} onChange={(e) => setD(e.target.value)} required />
      </div>
      <label className="flex items-center gap-3 font-semibold">
        <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
        Dia inteiro
      </label>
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

function BookForm({ date, services, onDone }: { date: string; services: { id: string; name: string; duration_min: number }[]; onDone: () => void }) {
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
          const r = await adminBook({ clientId: client.id, serviceId, date: d, time: t });
          if (!r.ok) return setError(r.error);
          router.refresh();
          onDone();
        });
      }}
    >
      <p className="font-bold">Novo agendamento</p>
      <div className="relative">
        <label className={label} htmlFor="c-q">
          Cliente
        </label>
        {client ? (
          <div className="flex items-center justify-between rounded-xl border border-brand bg-brand-soft px-4 py-3">
            <span className="font-semibold">{client.name}</span>
            <button type="button" className="text-sm font-semibold text-brand" onClick={() => setClient(null)}>
              Trocar
            </button>
          </div>
        ) : (
          <>
            <input id="c-q" className={input} value={q} onChange={(e) => search(e.target.value)} placeholder="Nome ou WhatsApp" autoComplete="off" />
            {results.length ? (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
                {results.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="w-full px-4 py-3 text-left hover:bg-brand-soft" onClick={() => {
                        setClient(r);
                        setResults([]);
                      }}>
                      <span className="font-semibold">{r.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-1 text-sm text-muted">
              Cliente nova? Cadastre em{" "}
              <Link href="/admin/clientes/novo" className="font-semibold text-brand">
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
