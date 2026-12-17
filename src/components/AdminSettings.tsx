"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { googleTest, saveService, saveSettings, saveWorkingHours } from "@/app/actions/admin";
import { btn, input, label, ErrorBox, Badge } from "./ui";

type Settings = {
  studio_name: string;
  professional_name: string;
  address: string;
  whatsapp: string;
  slot_step_min: number;
  min_notice_hours: number;
  max_days_ahead: number;
  cancel_limit_hours: number;
};
type Service = { id: string; name: string; description: string; duration_min: number; price_cents: number; active: boolean; sort: number; kind: "manicure" | "podologia"; is_addon: boolean };

function Saved({ show }: { show: boolean }) {
  return show ? <span className="text-[0.95rem] text-accent underline decoration-1 underline-offset-4">✓ Salvo</span> : null;
}

export function SettingsForm({ initial }: { initial: Settings }) {
  const [s, setS] = useState({ ...initial, whatsapp: initial.whatsapp.replace(/^55/, "") });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const f = (k: keyof Settings) => ({
    value: String(s[k]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setSaved(false);
      setS({ ...s, [k]: typeof initial[k] === "number" ? Number(e.target.value) : e.target.value });
    },
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError("");
          const r = await saveSettings(s);
          if (!r.ok) return setError(r.error);
          setSaved(true);
          router.refresh();
        });
      }}
    >
      <div>
        <label className={label} htmlFor="sn">
          Nome do estúdio
        </label>
        <input id="sn" className={input} {...f("studio_name")} />
      </div>
      <div>
        <label className={label} htmlFor="pn">
          Nome da profissional (aparece no termo)
        </label>
        <input id="pn" className={input} {...f("professional_name")} />
      </div>
      <div>
        <label className={label} htmlFor="ad">
          Endereço
        </label>
        <input id="ad" className={input} {...f("address")} />
      </div>
      <div>
        <label className={label} htmlFor="wa">
          WhatsApp do estúdio (com DDD)
        </label>
        <input id="wa" className={input} inputMode="tel" {...f("whatsapp")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="st">
            Intervalo entre horários (min)
          </label>
          <input id="st" type="number" min={5} max={120} className={input} {...f("slot_step_min")} />
        </div>
        <div>
          <label className={label} htmlFor="mn">
            Antecedência mínima (horas)
          </label>
          <input id="mn" type="number" min={0} max={168} className={input} {...f("min_notice_hours")} />
        </div>
        <div>
          <label className={label} htmlFor="md">
            Agenda aberta por (dias)
          </label>
          <input id="md" type="number" min={1} max={365} className={input} {...f("max_days_ahead")} />
        </div>
        <div>
          <label className={label} htmlFor="cl">
            Cancelar pelo app até (horas antes)
          </label>
          <input id="cl" type="number" min={0} max={168} className={input} {...f("cancel_limit_hours")} />
        </div>
      </div>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex items-center gap-3">
        <button className={btn.primary} disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </button>
        <Saved show={saved} />
      </div>
    </form>
  );
}

export function ServicesEditor({ services }: { services: Service[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      {services.map((s) =>
        editing === s.id ? (
          <ServiceForm key={s.id} service={s} onClose={() => setEditing(null)} />
        ) : (
          <div key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-line px-4 py-3">
            <div className="min-w-0">
              <p className={`font-medium ${s.active ? "" : "text-muted line-through"}`}>{s.name}</p>
              <p className="text-sm text-muted">
                {s.duration_min} min · {s.price_cents === 0 ? "Sem custo" : (s.price_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                {" · "}
                {s.kind === "manicure" ? "manicure" : "podologia"}
                {s.is_addon ? " · adicional" : ""}
                {!s.active ? " · oculto" : ""}
              </p>
            </div>
            <button type="button" className={btn.small} onClick={() => setEditing(s.id)}>
              Editar
            </button>
          </div>
        ),
      )}
      {editing === "new" ? (
        <ServiceForm onClose={() => setEditing(null)} nextSort={services.length + 1} />
      ) : (
        <button type="button" className={`${btn.secondary} w-full`} onClick={() => setEditing("new")}>
          + Novo serviço
        </button>
      )}
    </div>
  );
}

function ServiceForm({ service, onClose, nextSort = 0 }: { service?: Service; onClose: () => void; nextSort?: number }) {
  const [v, setV] = useState({
    name: service?.name ?? "",
    description: service?.description ?? "",
    duration_min: service?.duration_min ?? 60,
    price: service ? (service.price_cents / 100).toFixed(2).replace(".", ",") : "",
    active: service?.active ?? true,
    sort: service?.sort ?? nextSort,
    kind: service?.kind ?? ("manicure" as "manicure" | "podologia"),
    is_addon: service?.is_addon ?? false,
  });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className="space-y-3 rounded-lg border border-line bg-brand-soft/50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveService({ id: service?.id, ...v });
          if (!r.ok) return setError(r.error);
          router.refresh();
          onClose();
        });
      }}
    >
      <div>
        <label className={label} htmlFor="svn">
          Nome
        </label>
        <input id="svn" className={input} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required />
      </div>
      <div>
        <label className={label} htmlFor="svd">
          Descrição curta
        </label>
        <input id="svd" className={input} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className={label} htmlFor="svt">
            Duração (min)
          </label>
          <input id="svt" type="number" min={1} max={480} step={5} className={input} value={v.duration_min} onChange={(e) => setV({ ...v, duration_min: Number(e.target.value) })} />
        </div>
        <div>
          <label className={label} htmlFor="svp">
            Preço (R$)
          </label>
          <input id="svp" inputMode="decimal" className={input} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} placeholder="150,00" />
        </div>
        <div>
          <label className={label} htmlFor="svo">
            Ordem
          </label>
          <input id="svo" type="number" className={input} value={v.sort} onChange={(e) => setV({ ...v, sort: Number(e.target.value) })} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="svk">
          Tipo
        </label>
        <select id="svk" className={input} value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as "manicure" | "podologia" })}>
          <option value="manicure">Manicure (pede só a ficha curta)</option>
          <option value="podologia">Podologia (pede a ficha completa)</option>
        </select>
      </div>
      <label className="flex items-center gap-3 font-medium">
        <input type="checkbox" className="h-5 w-5 accent-[var(--color-ink)]" checked={v.is_addon} onChange={(e) => setV({ ...v, is_addon: e.target.checked })} />
        É um adicional (escolhido junto com outro serviço, ex.: francesinha)
      </label>
      <label className="flex items-center gap-3 font-medium">
        <input type="checkbox" className="h-5 w-5 accent-[var(--color-ink)]" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />
        Aparece para as clientes
      </label>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex gap-2">
        <button className={btn.primary} disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className={btn.ghost} onClick={onClose}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function HoursEditor({ hours }: { hours: { weekday: number; start_time: string; end_time: string }[] }) {
  const [rows, setRows] = useState(hours.map((h) => ({ weekday: h.weekday, start: h.start_time, end: h.end_time })));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const update = (i: number, patch: Partial<(typeof rows)[number]>) => {
    setSaved(false);
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  };
  return (
    <div className="space-y-4">
      {WEEKDAYS.map((name, wd) => {
        const idx = rows.map((r, i) => ({ r, i })).filter((x) => x.r.weekday === wd);
        return (
          <div key={wd} className="rounded-lg border border-line p-3">
            <div className="flex items-center justify-between">
              <p className="font-medium">{name}</p>
              {idx.length === 0 ? <Badge>Fechado</Badge> : null}
            </div>
            {idx.map(({ r, i }) => (
              <div key={i} className="mt-2 flex items-center gap-2">
                <input type="time" step={300} aria-label={`${name}: início`} className={`${input} min-h-11 py-2`} value={r.start} onChange={(e) => update(i, { start: e.target.value })} />
                <span className="text-muted">até</span>
                <input type="time" step={300} aria-label={`${name}: fim`} className={`${input} min-h-11 py-2`} value={r.end} onChange={(e) => update(i, { end: e.target.value })} />
                <button
                  type="button"
                  aria-label="Remover intervalo"
                  className="h-11 w-11 shrink-0 rounded-lg border border-line text-lg text-muted hover:text-alert"
                  onClick={() => {
                    setSaved(false);
                    setRows(rows.filter((_, j) => j !== i));
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="mt-2 text-sm text-accent underline decoration-1 underline-offset-4"
              onClick={() => {
                setSaved(false);
                setRows([...rows, { weekday: wd, start: idx.length ? "13:00" : "09:00", end: idx.length ? "18:00" : "12:00" }]);
              }}
            >
              + {idx.length ? "Adicionar outro período" : "Abrir este dia"}
            </button>
          </div>
        );
      })}
      <ErrorBox>{error}</ErrorBox>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={btn.primary}
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError("");
              const r = await saveWorkingHours(rows);
              if (!r.ok) return setError(r.error);
              setSaved(true);
              router.refresh();
            })
          }
        >
          {pending ? "Salvando…" : "Salvar horários"}
        </button>
        <Saved show={saved} />
      </div>
    </div>
  );
}

export function GoogleBox({ configured }: { configured: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <p>
        Status: {configured ? <Badge tone="ok">Configurado</Badge> : <Badge tone="warn">Não configurado</Badge>}
      </p>
      <p className="text-[0.95rem] text-muted">
        Cada horário marcado no app aparece no seu Google Agenda (só nome e serviço). Compromissos que você marcar como “ocupado” no Google
        Agenda somem dos horários livres das clientes.
      </p>
      {configured ? (
        <button
          type="button"
          className={btn.secondary}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await googleTest();
              setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
            })
          }
        >
          {pending ? "Testando…" : "Testar e sincronizar agora"}
        </button>
      ) : null}
      {msg ? <p className={`text-[0.95rem] font-medium ${msg.ok ? "text-brand" : "text-alert"}`}>{msg.text}</p> : null}
    </div>
  );
}
