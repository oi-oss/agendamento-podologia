"use client";

import { useRef, useState, type ReactNode } from "react";
import { sectionsFor, type AnamneseData, type Field, type Level } from "@/content/anamnese";
import { btn, input, ErrorBox } from "./ui";

type Res = { ok: true } | { ok: false; error: string; fields?: Record<string, string> };

export function AnamneseForm({
  initial,
  onSubmit,
  submitLabel = "Salvar ficha",
  footer,
  level = "podologia",
}: {
  level?: Level;
  initial?: AnamneseData | null;
  onSubmit: (data: AnamneseData) => Promise<Res>;
  submitLabel?: string;
  footer?: ReactNode;
}) {
  const [data, setData] = useState<AnamneseData>(initial ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const set = (k: string, v: string | string[]) => {
    setData((d) => ({ ...d, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: "" }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      const r = await onSubmit(data);
      if (!r.ok) {
        setError(r.error);
        setErrors(r.fields ?? {});
        const first = r.fields ? Object.keys(r.fields)[0] : null;
        const el = first ? formRef.current?.querySelector(`[data-field="${first}"]`) : null;
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } catch {
      setError("Não foi possível salvar. Confira sua internet e tente de novo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
      {sectionsFor(level).map((s) => (
        <fieldset key={s.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <legend className="sr-only">{s.title}</legend>
          <h2 className="text-[1.15rem] font-semibold leading-snug">{s.title}</h2>
          {s.intro ? <p className="mt-1 text-[0.95rem] text-muted">{s.intro}</p> : null}
          <div className="mt-4 space-y-5">
            {s.fields.map((f) => (
              <FieldView key={f.key} f={f} data={data} set={set} error={errors[f.key]} />
            ))}
          </div>
        </fieldset>
      ))}
      {footer}
      <ErrorBox>{error}</ErrorBox>
      <button type="submit" className={`${btn.primary} w-full`} disabled={pending}>
        {pending ? "Salvando…" : submitLabel}
      </button>
    </form>
  );
}

function FieldView({
  f,
  data,
  set,
  error,
}: {
  f: Field;
  data: AnamneseData;
  set: (k: string, v: string | string[]) => void;
  error?: string;
}) {
  const id = `f-${f.key}`;
  const err = error ? (
    <p className="mt-1.5 text-sm font-medium text-alert" id={`${id}-err`}>
      {error}
    </p>
  ) : null;

  if (f.type === "yesno") {
    const v = data[f.key];
    return (
      <div data-field={f.key} role="group" aria-labelledby={`${id}-l`}>
        <p id={`${id}-l`} className="font-medium leading-snug">
          {f.label}
        </p>
        {f.hint ? <p className="text-sm text-muted">{f.hint}</p> : null}
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["sim", "nao"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={v === opt}
              onClick={() => set(f.key, opt)}
              className={`min-h-12 rounded-lg border text-base font-medium transition ${
                v === opt
                  ? opt === "sim"
                    ? "border-brand bg-brand text-white"
                    : "border-ink bg-ink text-white"
                  : `bg-surface ${error ? "border-alert" : "border-line"} hover:border-brand`
              }`}
            >
              {opt === "sim" ? "Sim" : "Não"}
            </button>
          ))}
        </div>
        {f.detail && v === "sim" ? (
          <input
            className={`${input} mt-2`}
            placeholder={f.detail}
            aria-label={f.detail}
            value={(data[`${f.key}_det`] as string) ?? ""}
            onChange={(e) => set(`${f.key}_det`, e.target.value)}
            maxLength={300}
          />
        ) : null}
        {err}
      </div>
    );
  }

  if (f.type === "text") {
    const common = {
      id,
      className: `${input} ${error ? "border-alert" : ""}`,
      placeholder: f.placeholder,
      value: (data[f.key] as string) ?? "",
      "aria-invalid": Boolean(error),
      "aria-describedby": error ? `${id}-err` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(f.key, e.target.value),
    };
    return (
      <div data-field={f.key}>
        <label htmlFor={id} className="mb-1.5 block font-medium leading-snug">
          {f.label}
        </label>
        {f.multiline ? <textarea {...common} rows={3} maxLength={2000} /> : <input {...common} maxLength={120} />}
        {err}
      </div>
    );
  }

  const selected = f.type === "multi" ? ((data[f.key] as string[]) ?? []) : [(data[f.key] as string) ?? ""];
  const toggle = (opt: string) => {
    if (f.type === "single") set(f.key, selected[0] === opt ? "" : opt);
    else set(f.key, selected.includes(opt) ? selected.filter((x) => x !== opt) : [...selected, opt]);
  };
  return (
    <div data-field={f.key} role="group" aria-labelledby={`${id}-l`}>
      <p id={`${id}-l`} className="font-medium leading-snug">
        {f.label}
      </p>
      <p className="text-sm text-muted">{f.type === "multi" ? "Pode marcar mais de uma" : "Escolha uma"}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {f.options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(opt)}
              className={`min-h-11 rounded-full border px-4 text-[0.95rem] font-medium transition ${
                on ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface hover:border-brand"
              }`}
            >
              {on ? "✓ " : ""}
              {opt}
            </button>
          );
        })}
      </div>
      {err}
    </div>
  );
}
