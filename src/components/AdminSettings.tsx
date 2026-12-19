"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changeAdminPassword, googleTest, pushSubscribe, pushTest, pushUnsubscribe, saveService, saveSettings, saveWorkingHours } from "@/app/actions/admin";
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
  buffer_min: number;
  google_review_url: string;
};
type Service = { id: string; name: string; description: string; duration_min: number; price_cents: number; active: boolean; sort: number; kind: "manicure" | "podologia"; is_addon: boolean; return_days: number | null };

function Saved({ show }: { show: boolean }) {
  return show ? <span className="text-[0.95rem] text-ink">✓ Salvo</span> : null;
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
        <div className="col-span-2">
          <label className={label} htmlFor="bf">
            Pausa entre uma cliente e outra (min)
          </label>
          <input id="bf" type="number" min={0} max={60} step={5} className={`${input} max-w-40`} {...f("buffer_min")} />
          <p className="mt-1 text-sm text-muted">Tempo livre para higienizar o material. As clientes não conseguem marcar colado.</p>
        </div>
      </div>
      <div>
        <label className={label} htmlFor="gr">
          Link de avaliação do Google (opcional)
        </label>
        <input id="gr" className={input} inputMode="url" placeholder="https://g.page/r/…/review" {...f("google_review_url")} />
        <p className="mt-1 text-sm text-muted">
          Pegue no Perfil da Empresa no Google, em “Pedir avaliações”. Com o link, aparece o botão “Pedir avaliação” depois de cada atendimento.
        </p>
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
    <div className="divide-y divide-line">
      {services.map((s) =>
        editing === s.id ? (
          <ServiceForm key={s.id} service={s} onClose={() => setEditing(null)} />
        ) : (
          <div key={s.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
            <div className="min-w-0">
              <p className={`font-medium ${s.active ? "" : "text-muted line-through"}`}>{s.name}</p>
              <p className="text-sm text-muted">
                {s.duration_min} min · {s.price_cents === 0 ? "Sem custo" : (s.price_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                {" · "}
                {s.kind === "manicure" ? "manicure" : "podologia"}
                {s.is_addon ? " · adicional" : ""}
                {s.return_days ? ` · retorno em ${s.return_days} dias` : ""}
                {!s.active ? " · oculto" : ""}
              </p>
            </div>
            <button type="button" className="min-h-11 shrink-0 px-1 text-[0.95rem] font-medium text-accent hover:opacity-70" onClick={() => setEditing(s.id)}>
              Editar
            </button>
          </div>
        ),
      )}
      {editing === "new" ? (
        <div className="pt-3">
          <ServiceForm onClose={() => setEditing(null)} nextSort={services.length + 1} />
        </div>
      ) : (
        <button type="button" className="flex min-h-12 w-full items-center pt-1 text-[0.95rem] font-medium text-accent hover:opacity-70" onClick={() => setEditing("new")}>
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
    return_days: service?.return_days ?? null,
  });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className="space-y-3 rounded-[10px] bg-brand-soft/60 p-4"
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
      {!v.is_addon ? (
        <div>
          <label className={label} htmlFor="svr">
            Retorno sugerido (dias, opcional)
          </label>
          <input
            id="svr"
            type="number"
            min={1}
            max={365}
            className={`${input} max-w-40`}
            value={v.return_days ?? ""}
            onChange={(e) => setV({ ...v, return_days: e.target.value ? Number(e.target.value) : null })}
          />
          <p className="mt-1 text-sm text-muted">Depois desse prazo sem voltar, a cliente aparece em Resumo › Chamar de volta.</p>
        </div>
      ) : null}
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
    <div className="divide-y divide-line">
      {WEEKDAYS.map((name, wd) => {
        const idx = rows.map((r, i) => ({ r, i })).filter((x) => x.r.weekday === wd);
        return (
          <div key={wd} className="py-3.5 first:pt-0">
            <div className="flex items-center justify-between">
              <p className="font-medium">{name}</p>
              {idx.length === 0 ? <span className="text-[0.95rem] text-muted">Fechado</span> : null}
            </div>
            {idx.map(({ r, i }) => (
              <div key={i} className="mt-2 flex items-center gap-2">
                <input type="time" step={300} aria-label={`${name}: início`} className={`${input} min-h-11 min-w-0 flex-1 px-3 py-2`} value={r.start} onChange={(e) => update(i, { start: e.target.value })} />
                <span className="text-muted">–</span>
                <input type="time" step={300} aria-label={`${name}: fim`} className={`${input} min-h-11 min-w-0 flex-1 px-3 py-2`} value={r.end} onChange={(e) => update(i, { end: e.target.value })} />
                <button
                  type="button"
                  aria-label="Remover intervalo"
                  className="flex h-11 w-7 shrink-0 items-center justify-center text-muted hover:text-alert"
                  onClick={() => {
                    setSaved(false);
                    setRows(rows.filter((_, j) => j !== i));
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            ))}
            <button
              type="button"
              className="mt-2 text-sm font-medium text-accent hover:opacity-70"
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
      {msg ? <p className={`text-[0.95rem] ${msg.ok ? "text-ink" : "text-alert"}`}>{msg.text}</p> : null}
    </div>
  );
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Liga os avisos de agendamento neste aparelho (Web Push). */
const noop = () => () => {};

export function PushBox({ publicKey }: { publicKey: string }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return <p className="text-[0.95rem] text-muted">Carregando…</p>;
  return <PushBoxInner publicKey={publicKey} />;
}

function PushBoxInner({ publicKey }: { publicKey: string }) {
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const [state, setState] = useState<"idle" | "on" | "denied">(
    supported && typeof Notification !== "undefined" && Notification.permission === "denied" ? "denied" : "idle",
  );
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const standalone =
    typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone);
  const isIOS = typeof navigator !== "undefined" && /iPhone|iPad/.test(navigator.userAgent);

  if (!publicKey) return <p className="text-[0.95rem] text-muted">Avisos ainda não configurados no servidor (chaves VAPID).</p>;

  const enable = () =>
    start(async () => {
      setMsg(null);
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setState(perm === "denied" ? "denied" : "idle");
          return setMsg({ ok: false, text: "Sem permissão para avisos. Libere nas configurações do navegador." });
        }
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const old = await reg.pushManager.getSubscription();
        const sub = old ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
        const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
        const r = await pushSubscribe(json);
        if (!r.ok) return setMsg({ ok: false, text: r.error });
        setState("on");
        const t = await pushTest();
        setMsg(t.ok ? { ok: true, text: "Pronto. Mandamos um aviso de teste." } : { ok: false, text: t.error });
      } catch (err) {
        setMsg({ ok: false, text: `Não deu para ligar os avisos neste aparelho. ${err instanceof Error ? err.message : ""}` });
      }
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await pushUnsubscribe(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("idle");
      setMsg({ ok: true, text: "Avisos desligados neste aparelho." });
    });

  return (
    <div className="space-y-3">
      <p className="text-[0.95rem] text-muted">
        Receba no celular um aviso quando uma cliente marcar, trocar ou cancelar horário, ou entrar na lista de espera. Grátis. Ligue em cada
        aparelho que você usa.
      </p>
      {isIOS && !standalone ? (
        <p className="rounded-[10px] bg-warn-soft px-4 py-3 text-[0.95rem] text-warn">
          No iPhone, primeiro adicione o painel à tela de início: toque em Compartilhar › Adicionar à Tela de Início. Depois abra pelo ícone e
          volte aqui.
        </p>
      ) : null}
      {!supported ? (
        <p className="text-[0.95rem] text-muted">Este navegador não aceita avisos.</p>
      ) : state === "on" ? (
        <button type="button" className={btn.secondary} disabled={pending} onClick={disable}>
          Desligar avisos neste aparelho
        </button>
      ) : (
        <button type="button" className={btn.primary} disabled={pending || state === "denied"} onClick={enable}>
          {pending ? "Ligando…" : "Ligar avisos neste aparelho"}
        </button>
      )}
      {msg ? <p className={`text-[0.95rem] ${msg.ok ? "text-ink" : "text-alert"}`}>{msg.text}</p> : null}
    </div>
  );
}

export function AccountBox({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setDone(false);
        start(async () => {
          const r = await changeAdminPassword(current, next);
          if (!r.ok) {
            setError(r.error);
            setFields(r.fields ?? {});
            return;
          }
          setError("");
          setFields({});
          setCurrent("");
          setNext("");
          setDone(true);
        });
      }}
    >
      <p className="text-[0.95rem] text-muted">
        Você entra no painel com <span className="font-medium text-ink">{email}</span>. Para trocar o e-mail de acesso, fale com o Bruno.
      </p>
      <div>
        <label className={label} htmlFor="pw-cur">
          Senha atual
        </label>
        <input id="pw-cur" type="password" autoComplete="current-password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} />
        {fields.current ? <p className="mt-1 text-sm font-medium text-alert">{fields.current}</p> : null}
      </div>
      <div>
        <label className={label} htmlFor="pw-new">
          Senha nova
        </label>
        <input id="pw-new" type="password" autoComplete="new-password" minLength={8} className={input} value={next} onChange={(e) => setNext(e.target.value)} />
        <p className={`mt-1 text-sm ${fields.next ? "font-medium text-alert" : "text-muted"}`}>{fields.next ?? "Pelo menos 8 caracteres."}</p>
      </div>
      {error && !Object.keys(fields).length ? <ErrorBox>{error}</ErrorBox> : null}
      <div className="flex items-center gap-3">
        <button className={btn.primary} disabled={pending || !current || !next}>
          {pending ? "Trocando…" : "Trocar senha"}
        </button>
        {done ? <span className="text-[0.95rem] text-ink">✓ Senha trocada</span> : null}
      </div>
    </form>
  );
}
