import { sectionsFor, type AnamneseData, type Level } from "@/content/anamnese";

/** Mostra as respostas da ficha (somente leitura). */
export function AnamneseView({ data, level = "podologia" }: { data: AnamneseData; level?: Level }) {
  return (
    <div className="space-y-5">
      {sectionsFor(level).map((s) => (
        <section key={s.id}>
          <h3 className="text-sm font-medium uppercase tracking-wide text-muted">{s.title}</h3>
          <dl className="mt-2 divide-y divide-line rounded-lg border border-line">
            {s.fields.map((f) => {
              const v = data[f.key];
              let text: string;
              let flag = false;
              if (f.type === "yesno") {
                text = v === "sim" ? "Sim" : v === "nao" ? "Não" : "Sem resposta";
                const det = data[`${f.key}_det`];
                if (v === "sim" && typeof det === "string" && det) text += `: ${det}`;
                flag = v === "sim" && Boolean(f.alert);
              } else if (Array.isArray(v)) {
                text = v.length ? v.join(", ") : "Nada marcado";
                flag = f.type === "multi" && Boolean(f.alerts) && v.some((x) => f.alerts?.[x]);
              } else {
                text = v ? String(v) : "Não informado";
              }
              return (
                <div key={f.key} className="grid gap-0.5 px-3 py-2.5 sm:grid-cols-[1fr_1fr] sm:gap-4">
                  <dt className="text-[0.95rem] text-muted">{f.label}</dt>
                  <dd className={`whitespace-pre-wrap text-[0.95rem] font-medium ${flag ? "text-alert" : ""}`}>
                    {flag ? "⚠ " : ""}
                    {text}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
