"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  acceptTerm,
  availabilityAction,
  bookAppointment,
  checkPhone,
  joinWaitlist,
  loginClient,
  registerClient,
  rescheduleMyAppointment,
  saveAnamnese,
  whoAmI,
} from "@/app/actions/cliente";
import { AnamneseForm } from "./AnamneseForm";
import { InstalarApp } from "./InstalarApp";
import { TermText } from "./TermText";
import { btn, input, label, ErrorBox } from "./ui";
import { Footprints } from "./Brand";
import { TERM_CHECKBOX } from "@/content/termo";
import { levelCovers, type AnamneseData, type Level } from "@/content/anamnese";
import { isWeakPin, WEAK_PIN_MSG } from "@/lib/pin";

type Service = { id: string; name: string; description: string; duration_min: number; price_cents: number; kind?: Level; is_addon?: boolean };
type Me = { name: string; phone: string; consent: boolean; anamneseLevel: Level | null; anamnese: AnamneseData | null } | null;
type Studio = { studio: string; professional: string; whatsapp: string; whatsappFmt: string; address: string };
type Step = "servico" | "horario" | "voce" | "termo" | "ficha" | "confirmar" | "pronto";
type Reschedule = { id: string; serviceId: string; addonIds: string[]; when: string };

const brl = (c: number) => (c === 0 ? "Sem custo" : (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const dur = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`);
const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T12:00:00-03:00`);
  return {
    wd: d.toLocaleDateString("pt-BR", { weekday: "short", timeZone: "America/Sao_Paulo" }).replace(".", ""),
    day: d.toLocaleDateString("pt-BR", { day: "numeric", timeZone: "America/Sao_Paulo" }),
    month: d.toLocaleDateString("pt-BR", { month: "short", timeZone: "America/Sao_Paulo" }).replace(".", ""),
    long: d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }),
  };
};
const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export function BookingWizard({
  services,
  me: initialMe,
  studio,
  preselect,
  reschedule,
}: {
  services: Service[];
  me: Me;
  studio: Studio;
  preselect?: string;
  /** trocar o horário de um agendamento que já existe (mesmo serviço) */
  reschedule?: Reschedule;
}) {
  const [me, setMe] = useState<Me>(initialMe);
  const mains = services.filter((s) => !s.is_addon);
  const extras = services.filter((s) => s.is_addon);
  const [step, setStep] = useState<Step>(reschedule ? "horario" : "servico");
  const [serviceId, setServiceId] = useState<string | null>(
    reschedule ? reschedule.serviceId : mains.some((s) => s.id === preselect) ? preselect! : null,
  );
  const [addonIds, setAddonIds] = useState<string[]>(reschedule?.addonIds ?? []);
  const [bookedId, setBookedId] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const main = mains.find((s) => s.id === serviceId) ?? null;
  const picked = main ? [main, ...extras.filter((x) => addonIds.includes(x.id))] : [];
  // serviço composto: duração e preço somados; vira "podologia" se algum item for
  const service: Service | null = main
    ? {
        id: main.id,
        name: picked.map((x) => x.name).join(" + "),
        description: main.description,
        duration_min: picked.reduce((t, x) => t + x.duration_min, 0),
        price_cents: picked.reduce((t, x) => t + x.price_cents, 0),
        kind: picked.some((x) => x.kind === "podologia") ? "podologia" : "manicure",
      }
    : null;
  const need: Level = service?.kind ?? "manicure";

  // ordem dos passos mostrada no topo
  const visible: { id: Step; label: string }[] = [
    { id: "servico", label: "Serviço" },
    { id: "horario", label: "Dia e horário" },
    { id: "voce", label: "Seus dados" },
    { id: "confirmar", label: "Confirmar" },
  ];
  const progressIndex = { servico: 0, horario: 1, voce: 2, termo: 2, ficha: 2, confirmar: 3, pronto: 4 }[step];

  const refreshMe = async () => {
    const m = await whoAmI();
    setMe(m);
    return m;
  };

  /** Depois de identificar a cliente, decide o próximo passo. */
  const afterIdentity = (m: Me) => {
    if (!m) return setStep("voce");
    if (!m.consent) return setStep("termo");
    if (!levelCovers(m.anamneseLevel, need)) return setStep("ficha");
    setStep("confirmar");
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const back = () => {
    const prev: Partial<Record<Step, Step>> = { horario: "servico", voce: "horario", termo: "voce", ficha: "termo", confirmar: "horario" };
    const p = prev[step];
    if (p) setStep(p === "termo" && me?.consent ? "voce" : p);
  };

  return (
    <div>
      {reschedule && step !== "pronto" ? (
        <Link href="/minha-conta" className={`${btn.ghost} -ml-3 mb-2`}>
          ← Meus horários
        </Link>
      ) : null}

      {!reschedule && step !== "pronto" ? (
        <nav aria-label="Etapas" className="mb-5">
          <ol className="flex gap-1.5">
            {visible.map((v, i) => (
              <li key={v.id} className="flex-1">
                <div className={`h-[3px] rounded-[2px] ${i <= progressIndex ? "bg-brand" : "bg-ink/10"}`} />
                <span className={`mt-1.5 block text-xs font-medium ${i === progressIndex ? "text-ink" : "text-muted"}`}>
                  {v.label}
                </span>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      {!reschedule && step !== "servico" && step !== "pronto" ? (
        <button type="button" onClick={back} className={`${btn.ghost} -ml-3 mb-2`}>
          ← Voltar
        </button>
      ) : null}

      {step === "servico" && (
        <section>
          <h1 className="text-[1.65rem] font-semibold leading-tight">Escolha o serviço</h1>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {mains.map((s) => {
              const on = s.id === serviceId;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setServiceId(s.id);
                      setDate(null);
                      setTime(null);
                    }}
                    className="flex w-full items-start gap-3 py-4 text-left"
                  >
                    <span
                      aria-hidden
                      className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${on ? "border-ink" : "border-muted/50"}`}
                    >
                      {on ? <span className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-[1.1rem] font-medium">{s.name}</span>
                        <span className="shrink-0 text-accent">{brl(s.price_cents)}</span>
                      </span>
                      <span className="mt-0.5 block text-[0.92rem] text-muted">
                        {dur(s.duration_min)}
                        {s.description ? ` · ${s.description}` : ""}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {main && extras.length ? (
            <div className="mt-7">
              <h2 className="text-[1.15rem] font-semibold leading-snug">Quer adicionar algo?</h2>
              <p className="text-[0.95rem] text-muted">Opcional. É feito no mesmo horário.</p>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {extras.map((x) => {
                  const on = addonIds.includes(x.id);
                  return (
                    <li key={x.id}>
                      <label className="flex cursor-pointer items-start gap-3 py-3.5">
                        <input
                          type="checkbox"
                          className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-ink)]"
                          checked={on}
                          onChange={() => {
                            setAddonIds(on ? addonIds.filter((i) => i !== x.id) : [...addonIds, x.id]);
                            setDate(null);
                            setTime(null);
                          }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="font-medium">{x.name}</span>
                            <span className="shrink-0 text-accent">+ {brl(x.price_cents)}</span>
                          </span>
                          <span className="block text-[0.92rem] text-muted">
                            + {dur(x.duration_min)}
                            {x.description ? ` · ${x.description}` : ""}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div className="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur">
            {service ? (
              <p className="mb-2 flex justify-between text-[0.95rem]">
                <span className="text-muted">Total · {dur(service.duration_min)}</span>
                <span className="font-medium">{brl(service.price_cents)}</span>
              </p>
            ) : null}
            <button type="button" className={`${btn.primary} w-full`} disabled={!service} onClick={() => setStep("horario")}>
              {service ? "Escolher dia e horário" : "Escolha um serviço"}
            </button>
          </div>
        </section>
      )}

      {step === "horario" && service && (
        <SlotPicker
          key={`${service.id}|${addonIds.join(",")}`}
          service={service}
          addonIds={addonIds}
          date={date}
          time={time}
          onPick={(d, t) => {
            setDate(d);
            setTime(t);
          }}
          onNext={() => (reschedule ? setStep("confirmar") : me ? afterIdentity(me) : setStep("voce"))}
          studioWhatsapp={studio.whatsapp}
          rescheduleId={reschedule?.id}
          me={me}
        />
      )}

      {step === "voce" && (
        <IdentityStep
          onDone={async () => {
            const m = await refreshMe();
            afterIdentity(m);
          }}
        />
      )}

      {step === "termo" && (
        <TermStep
          studio={studio}
          onDone={async () => {
            const m = await refreshMe();
            afterIdentity(m);
          }}
        />
      )}

      {step === "ficha" && (
        <section>
          <h1 className="text-[1.65rem] font-semibold leading-tight">
            {me?.anamneseLevel ? "Complete sua ficha" : need === "podologia" ? "Ficha de saúde dos pés" : "Ficha rápida de saúde"}
          </h1>
          <p className="mt-2 mb-5 text-muted">
            {me?.anamneseLevel
              ? "Para serviços de podologia precisamos de mais algumas respostas. O que você já preencheu está aqui."
              : need === "podologia"
                ? "Preenchida só na primeira vez. Leva uns 3 minutos e é revisada antes do seu horário."
                : "Só na primeira vez, leva 1 minuto. Alergias e alguns cuidados de saúde importam até na manicure."}
          </p>
          <AnamneseForm
            level={need}
            initial={me?.anamnese ?? null}
            submitLabel="Salvar e continuar"
            onSubmit={async (data) => {
              const r = await saveAnamnese(data, need);
              if (r.ok) afterIdentity(await refreshMe());
              return r;
            }}
          />
        </section>
      )}

      {step === "confirmar" && service && date && time && me && (
        <ConfirmStep
          service={service}
          date={date}
          time={time}
          me={me}
          addonIds={addonIds}
          studio={studio}
          reschedule={reschedule}
          onBooked={(id) => {
            setBookedId(id);
            setStep("pronto");
          }}
          onSlotTaken={() => {
            setTime(null);
            setStep("horario");
          }}
        />
      )}

      {step === "pronto" && service && date && time && (
        <Done service={service} date={date} time={time} studio={studio} name={me?.name ?? ""} appointmentId={bookedId} moved={Boolean(reschedule)} />
      )}
    </div>
  );
}

function SlotPicker({
  service,
  addonIds,
  date,
  time,
  onPick,
  onNext,
  studioWhatsapp,
  rescheduleId,
  me,
}: {
  service: Service;
  addonIds: string[];
  date: string | null;
  time: string | null;
  onPick: (d: string | null, t: string | null) => void;
  onNext: () => void;
  studioWhatsapp: string;
  rescheduleId?: string;
  me: Me;
}) {
  const [days, setDays] = useState<{ date: string; times: string[]; open: boolean }[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    availabilityAction(service.id, addonIds, rescheduleId)
      .then((r) => {
        if (!alive) return;
        setDays(r.days);
        // seleciona o primeiro dia com horário, se nenhum escolhido
        if (!date) {
          const first = r.days.find((d) => d.times.length);
          if (first) onPick(first.date, null);
        }
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service.id]);

  const current = days?.find((d) => d.date === date);
  const periods = useMemo(() => {
    const t = current?.times ?? [];
    return [
      { label: "Manhã", times: t.filter((x) => x < "12:00") },
      { label: "Tarde", times: t.filter((x) => x >= "12:00" && x < "18:00") },
      { label: "Noite", times: t.filter((x) => x >= "18:00") },
    ].filter((p) => p.times.length);
  }, [current]);

  const anyFree = days?.some((d) => d.times.length);

  return (
    <section>
      <h1 className="text-[1.65rem] font-semibold leading-tight">{rescheduleId ? "Escolha o novo horário" : "Escolha dia e horário"}</h1>
      <p className="mt-1 text-muted">
        {service.name} · {dur(service.duration_min)} · {brl(service.price_cents)}
      </p>

      {failed ? <ErrorBox>Não foi possível carregar os horários. Confira sua internet e tente de novo.</ErrorBox> : null}

      {!days && !failed ? (
        <div className="mt-6 space-y-3" aria-busy="true" aria-live="polite">
          <div className="h-20 animate-pulse rounded-lg bg-line/60" />
          <div className="h-40 animate-pulse rounded-lg bg-line/60" />
          <span className="sr-only">Carregando horários…</span>
        </div>
      ) : null}

      {days && !anyFree ? (
        <div className="mt-6 rounded-[var(--radius-card)] bg-surface p-5">
          <p className="font-medium">Sem horários livres nos próximos dias.</p>
          <p className="mt-1 text-muted">Fale com o estúdio pelo WhatsApp que a gente encontra um encaixe.</p>
          <a className={`${btn.secondary} mt-4 w-full`} href={`https://wa.me/${studioWhatsapp}`} target="_blank" rel="noreferrer">
            Chamar no WhatsApp
          </a>
        </div>
      ) : null}

      {days && !anyFree && !rescheduleId ? (
        <Waitlist days={days.filter((d) => d.open).map((d) => d.date)} service={service.name} me={me} />
      ) : null}

      {days && anyFree ? (
        <>
          <div className="no-scrollbar -mx-4 mt-5 flex snap-x gap-2 overflow-x-auto px-4 pb-1" role="listbox" aria-label="Dias">
            {days.map((d) => {
              const l = dayLabel(d.date);
              const on = d.date === date;
              const free = d.times.length > 0;
              const full = !free && d.open;
              return (
                <button
                  key={d.date}
                  type="button"
                  role="option"
                  aria-selected={on}
                  aria-label={`${l.long}${free ? `, ${d.times.length} horários` : full ? ", lotado" : ", fechado"}`}
                  disabled={!free && !full}
                  onClick={() => onPick(d.date, null)}
                  className={`flex w-[4.25rem] shrink-0 snap-start flex-col items-center rounded-xl py-2.5 transition ${
                    on
                      ? "bg-brand text-white"
                      : free
                        ? "bg-surface hover:bg-brand-soft"
                        : full
                          ? "bg-ink/[0.05] text-muted"
                          : "bg-transparent text-muted/40"
                  }`}
                >
                  <span className="text-xs font-medium uppercase">{l.wd}</span>
                  <span className="text-xl font-medium leading-tight">{l.day}</span>
                  <span className="text-xs">{full ? "lotado" : l.month}</span>
                </button>
              );
            })}
          </div>

          {date ? (
            <div className="mt-5" aria-live="polite">
              <p className="font-medium first-letter:uppercase">{dayLabel(date).long}</p>
              {!current?.times.length ? <p className="mt-1 text-muted">Dia lotado. Entre na lista de espera e a gente te chama se abrir vaga.</p> : null}
              {periods.map((p) => (
                <div key={p.label} className="mt-3">
                  <p className="mb-2 text-sm font-medium text-muted">{p.label}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {p.times.map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={t === time}
                        onClick={() => onPick(date, t)}
                        className={`min-h-12 rounded-[10px] text-base font-medium transition ${
                          t === time ? "bg-brand text-white" : "bg-surface hover:bg-brand-soft"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {date && !rescheduleId ? <Waitlist key={date} days={[date]} service={service.name} me={me} highlight={!current?.times.length} /> : null}

          <div className="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur">
            <button type="button" className={`${btn.primary} w-full`} disabled={!date || !time} onClick={onNext}>
              {time ? `Continuar com ${time}` : "Escolha um horário"}
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}

function Waitlist({ days, service, me, highlight = false }: { days: string[]; service: string; me: Me; highlight?: boolean }) {
  const [open, setOpen] = useState(highlight);
  const [day, setDay] = useState(days[0] ?? "");
  const [name, setName] = useState(me?.name ?? "");
  const [phone, setPhone] = useState(me ? maskPhone(me.phone.slice(2)) : "");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  if (!days.length) return null;
  if (done)
    return (
      <p className="mt-5 rounded-[var(--radius-card)] bg-surface px-4 py-3 text-[0.95rem]">
        Pronto, você está na lista de espera de {dayLabel(day).long}. Se abrir vaga, a gente te chama no WhatsApp.
      </p>
    );
  if (!open)
    return (
      <p className="mt-5 text-center text-[0.95rem] text-muted">
        Nenhum horário serve?{" "}
        <button type="button" className="font-medium text-accent hover:opacity-70" onClick={() => setOpen(true)}>
          Entrar na lista de espera
        </button>
      </p>
    );
  return (
    <form
      className="mt-5 space-y-3 rounded-[var(--radius-card)] bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError("");
          const r = await joinWaitlist({ date: day, name, phone, serviceName: service });
          if (!r.ok) return setError(r.error);
          setDone(true);
        });
      }}
    >
      <p className="font-medium">Lista de espera</p>
      <p className="text-sm text-muted">Se alguém desmarcar, a gente te chama no WhatsApp. Não precisa de senha.</p>
      {days.length > 1 ? (
        <div>
          <label className={label} htmlFor="w-day">
            Dia
          </label>
          <select id="w-day" className={input} value={day} onChange={(e) => setDay(e.target.value)}>
            {days.map((d) => (
              <option key={d} value={d}>
                {dayLabel(d).long}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div>
        <label className={label} htmlFor="w-name">
          Seu nome
        </label>
        <input id="w-name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      </div>
      <div>
        <label className={label} htmlFor="w-phone">
          WhatsApp com DDD
        </label>
        <input id="w-phone" className={input} inputMode="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 99999-9999" />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <button className={`${btn.secondary} w-full`} disabled={pending}>
        {pending ? "Enviando…" : days.length > 1 ? "Entrar na lista de espera" : `Entrar na lista de ${dayLabel(day).wd} ${dayLabel(day).day}`}
      </button>
    </form>
  );
}

function IdentityStep({ onDone }: { onDone: () => Promise<void> }) {
  const [mode, setMode] = useState<"phone" | "login" | "register">("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFields({});
    start(async () => {
      if (mode === "phone") {
        const r = await checkPhone(phone);
        if (!r.ok) return setError(r.error);
        setMode(r.exists ? "login" : "register");
        return;
      }
      if (mode === "login") {
        const r = await loginClient(phone, pin);
        if (!r.ok) return setError(r.error);
        return onDone();
      }
      if (isWeakPin(pin)) return setFields({ pin: WEAK_PIN_MSG });
      const r = await registerClient({ name, phone, pin });
      if (!r.ok) {
        setError(r.error);
        setFields(r.fields ?? {});
        return;
      }
      return onDone();
    });
  };

  return (
    <section>
      <h1 className="text-[1.65rem] font-semibold leading-tight">
        {mode === "login" ? "Que bom te ver de novo" : mode === "register" ? "Primeira vez por aqui" : "Seus dados"}
      </h1>
      <p className="mt-1 mb-5 text-muted">
        {mode === "phone" && "Usamos seu WhatsApp para confirmar e lembrar do horário."}
        {mode === "login" && "Digite a senha de 4 números que você criou no primeiro agendamento."}
        {mode === "register" && "Só na primeira vez. Nas próximas, é só WhatsApp e senha."}
      </p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className={label} htmlFor="phone">
            WhatsApp com DDD
          </label>
          <div className="flex gap-2">
            <input
              id="phone"
              className={input}
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="(11) 99999-9999"
              value={phone}
              onChange={(e) => {
                setPhone(maskPhone(e.target.value));
                if (mode !== "phone") setMode("phone");
              }}
              aria-invalid={Boolean(fields.phone)}
            />
          </div>
          {fields.phone ? <p className="mt-1 text-sm font-medium text-alert">{fields.phone}</p> : null}
        </div>

        {mode === "register" ? (
          <div>
            <label className={label} htmlFor="name">
              Nome completo
            </label>
            <input
              id="name"
              className={input}
              autoComplete="name"
              autoCapitalize="words"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fields.name)}
            />
            {fields.name ? <p className="mt-1 text-sm font-medium text-alert">{fields.name}</p> : null}
          </div>
        ) : null}

        {mode !== "phone" ? (
          <div>
            <label className={label} htmlFor="pin">
              {mode === "login" ? "Sua senha de 4 números" : "Crie uma senha de 4 números"}
            </label>
            <input
              id="pin"
              className={`${input} max-w-40 text-center text-2xl tracking-[0.5em]`}
              inputMode="numeric"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              type="password"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              aria-invalid={Boolean(fields.pin)}
            />
            {fields.pin ? <p className="mt-1 text-sm font-medium text-alert">{fields.pin}</p> : null}
            {mode === "register" ? (
              <div className="mt-3 rounded-[10px] bg-brand-soft px-4 py-3 text-[0.95rem] leading-snug">
                <p className="font-medium">Para que serve a senha</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">
                  <li>Só você abre sua ficha de saúde, mesmo que alguém saiba seu WhatsApp.</li>
                  <li>Com ela você vê, marca e cancela seus horários.</li>
                  <li>Na próxima vez você agenda em segundos, sem preencher nada de novo.</li>
                </ul>
                <p className="mt-2 text-muted">Escolha 4 números fáceis de lembrar, sem repetir (1111) nem seguir em sequência (1234). Se esquecer, o estúdio manda uma nova pelo WhatsApp.</p>
              </div>
            ) : null}
          </div>
        ) : null}

        <ErrorBox>{error}</ErrorBox>
        <button className={`${btn.primary} w-full`} disabled={pending}>
          {pending ? "Aguarde…" : mode === "phone" ? "Continuar" : mode === "login" ? "Entrar" : "Criar cadastro"}
        </button>
      </form>
    </section>
  );
}

function TermStep({ studio, onDone }: { studio: Studio; onDone: () => Promise<void> }) {
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <section>
      <h1 className="text-[1.65rem] font-semibold leading-tight">Termo de consentimento</h1>
      <p className="mt-1 mb-4 text-muted">Leia com calma. Para seguir com o agendamento, é preciso aceitar.</p>
      <div className="max-h-[52vh] overflow-y-auto rounded-[var(--radius-card)] bg-surface p-5" tabIndex={0}>
        <TermText studio={studio.studio} professional={studio.professional} whatsapp={studio.whatsappFmt} />
      </div>
      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-[var(--radius-card)] bg-surface p-4">
        <input
          type="checkbox"
          className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--color-brand)]"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        <span className="font-medium leading-snug">{TERM_CHECKBOX}</span>
      </label>
      <div className="mt-4 space-y-3">
        <ErrorBox>{error}</ErrorBox>
        <button
          type="button"
          className={`${btn.primary} w-full`}
          disabled={!checked || pending}
          onClick={() =>
            start(async () => {
              const r = await acceptTerm(checked);
              if (!r.ok) return setError(r.error);
              await onDone();
            })
          }
        >
          {pending ? "Registrando…" : "Aceito e quero continuar"}
        </button>
        <p className="text-center text-sm text-muted">A data e a hora do seu aceite ficam registradas.</p>
      </div>
    </section>
  );
}

function ConfirmStep({
  service,
  date,
  time,
  me,
  addonIds,
  studio,
  reschedule,
  onBooked,
  onSlotTaken,
}: {
  service: Service;
  date: string;
  time: string;
  me: NonNullable<Me>;
  addonIds: string[];
  studio: Studio;
  reschedule?: Reschedule;
  onBooked: (appointmentId: string) => void;
  onSlotTaken: () => void;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const taken = error.includes("ocupado");
  return (
    <section>
      <h1 className="text-[1.65rem] font-semibold leading-tight">{reschedule ? "Confirme a troca" : "Confira e confirme"}</h1>
      <dl className="mt-5 divide-y divide-line rounded-[var(--radius-card)] bg-surface">
        {[
          ["Serviço", service.name],
          ...(reschedule ? [["Antes", reschedule.when]] : []),
          [reschedule ? "Novo horário" : "Quando", `${dayLabel(date).long}, às ${time}`],
          ["Duração", dur(service.duration_min)],
          ["Valor", brl(service.price_cents)],
          ["Nome", me.name],
          ["WhatsApp", maskPhone(me.phone.slice(2))],
          ...(studio.address ? [["Endereço", studio.address]] : []),
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">{k}</dt>
            <dd className={`text-right first-letter:uppercase ${k === "Antes" ? "text-muted line-through" : "font-medium"}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">Pagamento no estúdio, no dia do atendimento. Aceitamos Pix.</p>
      <div className="mt-5 space-y-3">
        <ErrorBox>{error}</ErrorBox>
        {taken ? (
          <button type="button" className={`${btn.secondary} w-full`} onClick={onSlotTaken}>
            Escolher outro horário
          </button>
        ) : (
          <button
            type="button"
            className={`${btn.primary} w-full`}
            disabled={pending}
            onClick={() =>
              start(async () => {
                if (reschedule) {
                  const r = await rescheduleMyAppointment({ appointmentId: reschedule.id, date, time });
                  if (!r.ok) return setError(r.error);
                  return onBooked(reschedule.id);
                }
                const r = await bookAppointment({ serviceId: service.id, addonIds, date, time });
                if (!r.ok) return setError(r.error);
                onBooked(r.appointmentId);
              })
            }
          >
            {pending ? "Confirmando…" : reschedule ? "Trocar horário" : "Confirmar agendamento"}
          </button>
        )}
      </div>
    </section>
  );
}

function Done({
  service,
  date,
  time,
  studio,
  name,
  appointmentId,
  moved,
}: {
  service: Service;
  date: string;
  time: string;
  studio: Studio;
  name: string;
  appointmentId: string | null;
  moved: boolean;
}) {
  const start = new Date(`${date}T${time}:00-03:00`);
  const end = new Date(start.getTime() + service.duration_min * 60000);
  const g = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `${service.name} · ${studio.studio}`,
  )}&dates=${g(start)}/${g(end)}&location=${encodeURIComponent(studio.address)}`;
  const msg = moved
    ? `oi! troquei meu horário de ${service.name.toLowerCase()} para ${dayLabel(date).long}, às ${time}. ${name}`
    : `oi! acabei de agendar ${service.name.toLowerCase()} para ${dayLabel(date).long}, às ${time}. ${name}`;
  return (
    <section className="text-center">
      <Footprints className="mx-auto mt-6 h-8" />
      <h1 className="mt-4 text-[1.65rem] font-semibold leading-tight">{moved ? "Horário trocado!" : "Horário confirmado!"}</h1>
      <p className="mt-2 text-lg">
        <span className="font-medium">{service.name}</span>
        <br />
        <span className="inline-block first-letter:uppercase">{dayLabel(date).long}, às {time}</span>
      </p>
      {studio.address ? <p className="mt-2 text-muted">{studio.address}</p> : null}
      <div className="mt-6 space-y-3 text-left">
        <p className="text-center text-sm text-muted">Salvar na agenda do celular</p>
        <div className="grid grid-cols-2 gap-2">
          {appointmentId ? (
            <a className={`${btn.secondary} w-full`} href={`/api/agenda/${appointmentId}`}>
              iPhone
            </a>
          ) : null}
          <a className={`${btn.secondary} w-full ${appointmentId ? "" : "col-span-2"}`} href={gcal} target="_blank" rel="noreferrer">
            Google Agenda
          </a>
        </div>
        <a className={`${btn.secondary} w-full`} href={`https://wa.me/${studio.whatsapp}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">
          Avisar o estúdio no WhatsApp
        </a>
        <Link className={`${btn.primary} w-full`} href="/minha-conta">
          Ver meus horários
        </Link>
      </div>
      <InstalarApp titulo="Marque mais rápido com o app" className="mt-8" />
    </section>
  );
}
