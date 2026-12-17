"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  acceptTerm,
  availabilityAction,
  bookAppointment,
  checkPhone,
  loginClient,
  registerClient,
  saveAnamnese,
  whoAmI,
} from "@/app/actions/cliente";
import { AnamneseForm } from "./AnamneseForm";
import { TermText } from "./TermText";
import { btn, input, label, ErrorBox } from "./ui";
import { TERM_CHECKBOX } from "@/content/termo";

type Service = { id: string; name: string; description: string; duration_min: number; price_cents: number };
type Me = { name: string; phone: string; consent: boolean; hasAnamnese: boolean } | null;
type Studio = { studio: string; professional: string; whatsapp: string; whatsappFmt: string; address: string };
type Step = "servico" | "horario" | "voce" | "termo" | "ficha" | "confirmar" | "pronto";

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
}: {
  services: Service[];
  me: Me;
  studio: Studio;
  preselect?: string;
}) {
  const [me, setMe] = useState<Me>(initialMe);
  const [step, setStep] = useState<Step>(preselect && services.some((s) => s.id === preselect) ? "horario" : "servico");
  const [serviceId, setServiceId] = useState<string | null>(preselect ?? null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const service = services.find((s) => s.id === serviceId) ?? null;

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
    if (!m.hasAnamnese) return setStep("ficha");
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
      {step !== "pronto" ? (
        <nav aria-label="Etapas" className="mb-5">
          <ol className="flex gap-1.5">
            {visible.map((v, i) => (
              <li key={v.id} className="flex-1">
                <div className={`h-1.5 rounded-full ${i <= progressIndex ? "bg-brand" : "bg-line"}`} />
                <span className={`mt-1.5 block text-xs font-semibold ${i === progressIndex ? "text-ink" : "text-muted"}`}>
                  {v.label}
                </span>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      {step !== "servico" && step !== "pronto" ? (
        <button type="button" onClick={back} className={`${btn.ghost} -ml-3 mb-2`}>
          ← Voltar
        </button>
      ) : null}

      {step === "servico" && (
        <section>
          <h1 className="text-[1.6rem] font-bold leading-tight">Qual serviço você quer?</h1>
          <ul className="mt-5 space-y-3">
            {services.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    setServiceId(s.id);
                    setDate(null);
                    setTime(null);
                    setStep("horario");
                  }}
                  className={`w-full rounded-[var(--radius-card)] border bg-surface p-4 text-left transition hover:border-brand ${
                    s.id === serviceId ? "border-brand ring-2 ring-brand/20" : "border-line"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-lg font-bold leading-snug">{s.name}</span>
                    <span className="shrink-0 text-lg font-bold text-brand">{brl(s.price_cents)}</span>
                  </div>
                  {s.description ? <p className="mt-1 text-[0.95rem] text-muted">{s.description}</p> : null}
                  <p className="mt-2 text-sm font-semibold text-muted">⏱ {dur(s.duration_min)}</p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === "horario" && service && (
        <SlotPicker
          key={service.id}
          service={service}
          date={date}
          time={time}
          onPick={(d, t) => {
            setDate(d);
            setTime(t);
          }}
          onNext={() => (me ? afterIdentity(me) : setStep("voce"))}
          studioWhatsapp={studio.whatsapp}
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
          <h1 className="text-[1.6rem] font-bold leading-tight">Ficha de saúde dos pés</h1>
          <p className="mt-1 mb-5 text-muted">
            Preenchida só na primeira vez. Leva uns 3 minutos e a podóloga revisa antes do seu horário.
          </p>
          <AnamneseForm
            submitLabel="Salvar e continuar"
            onSubmit={async (data) => {
              const r = await saveAnamnese(data);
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
          studio={studio}
          onBooked={() => setStep("pronto")}
          onSlotTaken={() => {
            setTime(null);
            setStep("horario");
          }}
        />
      )}

      {step === "pronto" && service && date && time && (
        <Done service={service} date={date} time={time} studio={studio} name={me?.name ?? ""} />
      )}
    </div>
  );
}

function SlotPicker({
  service,
  date,
  time,
  onPick,
  onNext,
  studioWhatsapp,
}: {
  service: Service;
  date: string | null;
  time: string | null;
  onPick: (d: string | null, t: string | null) => void;
  onNext: () => void;
  studioWhatsapp: string;
}) {
  const [days, setDays] = useState<{ date: string; times: string[] }[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    availabilityAction(service.id)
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
      <h1 className="text-[1.6rem] font-bold leading-tight">Escolha dia e horário</h1>
      <p className="mt-1 text-muted">
        {service.name} · {dur(service.duration_min)} · {brl(service.price_cents)}
      </p>

      {failed ? <ErrorBox>Não foi possível carregar os horários. Confira sua internet e tente de novo.</ErrorBox> : null}

      {!days && !failed ? (
        <div className="mt-6 space-y-3" aria-busy="true" aria-live="polite">
          <div className="h-20 animate-pulse rounded-xl bg-line/60" />
          <div className="h-40 animate-pulse rounded-xl bg-line/60" />
          <span className="sr-only">Carregando horários…</span>
        </div>
      ) : null}

      {days && !anyFree ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <p className="font-semibold">Sem horários livres nos próximos dias.</p>
          <p className="mt-1 text-muted">Fale com o estúdio pelo WhatsApp que a gente encontra um encaixe.</p>
          <a className={`${btn.secondary} mt-4 w-full`} href={`https://wa.me/${studioWhatsapp}`} target="_blank" rel="noreferrer">
            Chamar no WhatsApp
          </a>
        </div>
      ) : null}

      {days && anyFree ? (
        <>
          <div className="no-scrollbar -mx-4 mt-5 flex snap-x gap-2 overflow-x-auto px-4 pb-1" role="listbox" aria-label="Dias">
            {days.map((d) => {
              const l = dayLabel(d.date);
              const on = d.date === date;
              const free = d.times.length > 0;
              return (
                <button
                  key={d.date}
                  type="button"
                  role="option"
                  aria-selected={on}
                  aria-label={`${l.long}${free ? `, ${d.times.length} horários` : ", sem horários"}`}
                  disabled={!free}
                  onClick={() => onPick(d.date, null)}
                  className={`flex w-[4.25rem] shrink-0 snap-start flex-col items-center rounded-xl border py-2.5 transition ${
                    on
                      ? "border-brand bg-brand text-white"
                      : free
                        ? "border-line bg-surface hover:border-brand"
                        : "border-transparent bg-transparent text-muted/50 line-through"
                  }`}
                >
                  <span className="text-xs font-semibold uppercase">{l.wd}</span>
                  <span className="text-xl font-bold leading-tight">{l.day}</span>
                  <span className="text-xs">{l.month}</span>
                </button>
              );
            })}
          </div>

          {date ? (
            <div className="mt-5" aria-live="polite">
              <p className="font-semibold first-letter:uppercase">{dayLabel(date).long}</p>
              {periods.map((p) => (
                <div key={p.label} className="mt-3">
                  <p className="mb-2 text-sm font-semibold text-muted">{p.label}</p>
                  <div className="grid grid-cols-4 gap-2">
                    {p.times.map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={t === time}
                        onClick={() => onPick(date, t)}
                        className={`min-h-12 rounded-xl border text-base font-semibold transition ${
                          t === time ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-brand"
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
      <h1 className="text-[1.6rem] font-bold leading-tight">
        {mode === "login" ? "Que bom te ver de novo" : mode === "register" ? "Primeira vez por aqui" : "Seus dados"}
      </h1>
      <p className="mt-1 mb-5 text-muted">
        {mode === "phone" && "Usamos seu WhatsApp para confirmar e lembrar do horário."}
        {mode === "login" && "Digite o código de 4 números que você criou no primeiro agendamento."}
        {mode === "register" && "Crie um código de 4 números. Ele protege sua ficha de saúde e serve para ver ou cancelar horários."}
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
          {fields.phone ? <p className="mt-1 text-sm font-semibold text-alert">{fields.phone}</p> : null}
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
            {fields.name ? <p className="mt-1 text-sm font-semibold text-alert">{fields.name}</p> : null}
          </div>
        ) : null}

        {mode !== "phone" ? (
          <div>
            <label className={label} htmlFor="pin">
              {mode === "login" ? "Seu código" : "Crie um código de 4 números"}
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
            {fields.pin ? <p className="mt-1 text-sm font-semibold text-alert">{fields.pin}</p> : null}
            {mode === "register" ? <p className="mt-1.5 text-sm text-muted">Anote ou escolha um fácil de lembrar.</p> : null}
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
      <h1 className="text-[1.6rem] font-bold leading-tight">Termo de consentimento</h1>
      <p className="mt-1 mb-4 text-muted">Leia com calma. Para seguir com o agendamento, é preciso aceitar.</p>
      <div className="max-h-[52vh] overflow-y-auto rounded-[var(--radius-card)] border border-line bg-surface p-5" tabIndex={0}>
        <TermText studio={studio.studio} professional={studio.professional} whatsapp={studio.whatsappFmt} />
      </div>
      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface p-4">
        <input
          type="checkbox"
          className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--color-brand)]"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        <span className="font-semibold leading-snug">{TERM_CHECKBOX}</span>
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
  studio,
  onBooked,
  onSlotTaken,
}: {
  service: Service;
  date: string;
  time: string;
  me: NonNullable<Me>;
  studio: Studio;
  onBooked: () => void;
  onSlotTaken: () => void;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const taken = error.includes("ocupado");
  return (
    <section>
      <h1 className="text-[1.6rem] font-bold leading-tight">Confira e confirme</h1>
      <dl className="mt-5 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
        {[
          ["Serviço", service.name],
          ["Quando", `${dayLabel(date).long}, às ${time}`],
          ["Duração", dur(service.duration_min)],
          ["Valor", brl(service.price_cents)],
          ["Nome", me.name],
          ["WhatsApp", maskPhone(me.phone.slice(2))],
          ...(studio.address ? [["Endereço", studio.address]] : []),
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-semibold first-letter:uppercase">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">Pagamento no estúdio, no dia do atendimento.</p>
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
                const r = await bookAppointment({ serviceId: service.id, date, time });
                if (!r.ok) return setError(r.error);
                onBooked();
              })
            }
          >
            {pending ? "Confirmando…" : "Confirmar agendamento"}
          </button>
        )}
      </div>
    </section>
  );
}

function Done({ service, date, time, studio, name }: { service: Service; date: string; time: string; studio: Studio; name: string }) {
  const start = new Date(`${date}T${time}:00-03:00`);
  const end = new Date(start.getTime() + service.duration_min * 60000);
  const g = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `${service.name} · ${studio.studio}`,
  )}&dates=${g(start)}/${g(end)}&location=${encodeURIComponent(studio.address)}`;
  const msg = `Olá! Acabei de agendar ${service.name} para ${dayLabel(date).long}, às ${time}. ${name}`;
  return (
    <section className="text-center">
      <div className="mx-auto mt-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-3xl text-brand" aria-hidden>
        ✓
      </div>
      <h1 className="mt-4 text-[1.6rem] font-bold leading-tight">Horário confirmado!</h1>
      <p className="mt-2 text-lg">
        <span className="font-semibold">{service.name}</span>
        <br />
        <span className="inline-block first-letter:uppercase">{dayLabel(date).long}, às {time}</span>
      </p>
      {studio.address ? <p className="mt-2 text-muted">{studio.address}</p> : null}
      <div className="mt-6 space-y-3 text-left">
        <a className={`${btn.secondary} w-full`} href={gcal} target="_blank" rel="noreferrer">
          Salvar na minha agenda
        </a>
        <a className={`${btn.secondary} w-full`} href={`https://wa.me/${studio.whatsapp}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">
          Avisar o estúdio no WhatsApp
        </a>
        <Link className={`${btn.primary} w-full`} href="/minha-conta">
          Ver meus horários
        </Link>
      </div>
    </section>
  );
}
