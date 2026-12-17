// FICHA DE ANAMNESE
// Para incluir, tirar ou renomear perguntas, edite as seções abaixo.
// Campos com "podo: true" só aparecem na ficha completa (serviços de podologia).
// Quem marca só manicure (pé, mão, francesinha, spa) responde a ficha curta: alergias e saúde básica.
// "alert" define o rótulo curto que aparece em vermelho na agenda quando a resposta é "sim" (ou a opção é marcada).

export type Level = "manicure" | "podologia";

type Base = { podo?: boolean };
export type YesNoField = Base & {
  type: "yesno";
  key: string;
  label: string;
  hint?: string;
  detail?: string; // pergunta de detalhe quando a resposta é "sim"
  alert?: string;
};
export type TextField = Base & { type: "text"; key: string; label: string; placeholder?: string; multiline?: boolean; required?: boolean };
export type MultiField = Base & { type: "multi"; key: string; label: string; options: string[]; alerts?: Record<string, string> };
export type SingleField = Base & { type: "single"; key: string; label: string; options: string[] };
export type Field = YesNoField | TextField | MultiField | SingleField;

export type Section = { id: string; title: string; intro?: string; fields: Field[] };

export const ANAMNESE: Section[] = [
  {
    id: "queixa",
    title: "O que te traz aqui",
    fields: [
      {
        type: "multi",
        key: "queixa_tipos",
        podo: true,
        label: "Marque o que você sente ou quer tratar",
        options: ["Unha encravada", "Calos ou calosidades", "Micose (fungo)", "Rachaduras", "Dor nos pés", "Cuidado de rotina", "Outro"],
      },
      {
        type: "text",
        key: "queixa",
        podo: true,
        label: "Conte com suas palavras qual é a queixa principal",
        placeholder: "Ex.: a unha do dedão do pé direito está doendo há uma semana",
        multiline: true,
        required: true,
      },
    ],
  },
  {
    id: "saude",
    title: "Sua saúde",
    intro: "Essas respostas deixam o atendimento mais seguro. Responda sim ou não em cada uma.",
    fields: [
      { type: "yesno", key: "diabetes", label: "Tem diabetes?", detail: "Tipo e se faz controle (opcional)", alert: "Diabetes" },
      { type: "yesno", key: "hipertensao",
        podo: true, label: "Tem pressão alta (hipertensão)?", alert: "Hipertensão" },
      {
        type: "yesno",
        key: "circulacao",
        label: "Tem problema de circulação?",
        hint: "Varizes, pés inchados, trombose",
        detail: "Qual?",
        alert: "Circulação",
      },
      {
        type: "yesno",
        key: "sensibilidade",
        podo: true,
        label: "Sente dormência, formigamento ou perda de sensibilidade nos pés?",
        alert: "Sensibilidade reduzida",
      },
      {
        type: "yesno",
        key: "anticoagulante",
        label: "Usa anticoagulante ou remédio que afina o sangue?",
        hint: "Ex.: varfarina, rivaroxabana, AAS",
        detail: "Qual?",
        alert: "Anticoagulante",
      },
      { type: "yesno", key: "gestante", label: "Está grávida?", alert: "Gestante" },
      { type: "yesno", key: "marcapasso",
        podo: true, label: "Usa marca-passo?", alert: "Marca-passo" },
      {
        type: "yesno",
        key: "cirurgia",
        podo: true,
        label: "Fez alguma cirurgia recente, ou nos pés ou pernas?",
        detail: "Qual e quando?",
        alert: "Cirurgia",
      },
      {
        type: "yesno",
        key: "alergias",
        label: "Tem alguma alergia?",
        hint: "Esmalte, acetona, látex, cosméticos, remédios, anestésico",
        detail: "A quê?",
        alert: "Alergia",
      },
    ],
  },
  {
    id: "medicamentos",
    title: "Medicamentos",
    fields: [
      {
        type: "text",
        key: "medicamentos",
        label: "Quais remédios você toma com frequência?",
        placeholder: "Deixe em branco se não toma nenhum",
        multiline: true,
      },
    ],
  },
  {
    id: "unhas",
    title: "Unhas",
    fields: [
      {
        type: "multi",
        key: "unhas",
        podo: true,
        label: "Como estão suas unhas?",
        options: ["Normais", "Encravada", "Grossa", "Com fungo ou micose", "Descolando", "Manchada", "Fraca ou quebradiça", "Muito curvada"],
      },
    ],
  },
  {
    id: "pele",
    title: "Pele dos pés",
    fields: [
      {
        type: "multi",
        key: "pele",
        podo: true,
        label: "O que você nota na pele dos pés?",
        options: ["Normal", "Ressecada", "Rachaduras", "Calos", "Olho de peixe ou verruga", "Frieira", "Suor excessivo", "Ferida que demora a sarar"],
        alerts: { "Ferida que demora a sarar": "Ferida" },
      },
    ],
  },
  {
    id: "pisada",
    title: "Pisada",
    fields: [
      { type: "single", key: "pisada",
        podo: true, label: "Como é sua pisada?", options: ["Normal", "Pé chato", "Pé com arco alto", "Não sei"] },
      { type: "yesno", key: "dor_caminhar",
        podo: true, label: "Sente dor ao caminhar ou ficar em pé?" },
    ],
  },
  {
    id: "calcado",
    title: "Calçados",
    fields: [
      {
        type: "multi",
        key: "calcado",
        podo: true,
        label: "O que você mais usa no dia a dia?",
        options: ["Tênis", "Sapatilha ou rasteira", "Chinelo", "Salto alto", "Bico fino", "Bota", "Sapato de segurança"],
      },
      { type: "text", key: "calcado_numero",
        podo: true, label: "Número do calçado (opcional)", placeholder: "Ex.: 37" },
    ],
  },
  {
    id: "obs",
    title: "Observações",
    fields: [
      {
        type: "text",
        key: "observacoes",
        label: "Quer contar mais alguma coisa para a profissional?",
        placeholder: "Opcional",
        multiline: true,
      },
    ],
  },
];

export type AnamneseData = Record<string, string | string[]>;

export const ALL_FIELDS: Field[] = ANAMNESE.flatMap((s) => s.fields);

/** Seções e campos que entram na ficha de cada nível. */
export function sectionsFor(level: Level): Section[] {
  return ANAMNESE.map((s) => ({ ...s, fields: s.fields.filter((f) => level === "podologia" || !f.podo) })).filter((s) => s.fields.length);
}

export const levelLabel = { manicure: "Ficha de manicure", podologia: "Ficha completa de podologia" } as const;

/** A ficha que a cliente tem cobre o nível que o serviço pede? */
export function levelCovers(have: Level | null | undefined, need: Level): boolean {
  if (!have) return false;
  return have === "podologia" || need === "manicure";
}

/** Valida e limpa o que veio do formulário. Retorna os dados ou a lista de erros. */
export function cleanAnamnese(input: unknown, level: Level = "podologia"): { ok: true; data: AnamneseData } | { ok: false; errors: Record<string, string> } {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const data: AnamneseData = {};
  const errors: Record<string, string> = {};
  const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  for (const f of ALL_FIELDS) {
    if (f.podo && level !== "podologia") continue;
    if (f.type === "yesno") {
      const v = src[f.key];
      if (v !== "sim" && v !== "nao") errors[f.key] = "Responda sim ou não";
      else data[f.key] = v;
      if (f.detail && v === "sim") data[`${f.key}_det`] = str(src[`${f.key}_det`], 300);
    } else if (f.type === "text") {
      const v = str(src[f.key]);
      if (f.required && !v) errors[f.key] = "Preencha este campo";
      data[f.key] = v;
    } else if (f.type === "multi") {
      const arr = Array.isArray(src[f.key]) ? (src[f.key] as unknown[]) : [];
      data[f.key] = arr.filter((x): x is string => typeof x === "string" && f.options.includes(x));
    } else if (f.type === "single") {
      const v = str(src[f.key]);
      data[f.key] = f.options.includes(v) ? v : "";
    }
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, data };
}

/** Alertas de saúde (rótulo + detalhe) a partir das respostas. */
export function healthAlerts(data: AnamneseData | null | undefined): { label: string; detail?: string }[] {
  if (!data) return [];
  const out: { label: string; detail?: string }[] = [];
  for (const f of ALL_FIELDS) {
    if (f.type === "yesno" && f.alert && data[f.key] === "sim") {
      const det = data[`${f.key}_det`];
      out.push({ label: f.alert, detail: typeof det === "string" && det ? det : undefined });
    }
    if (f.type === "multi" && f.alerts) {
      const vals = Array.isArray(data[f.key]) ? (data[f.key] as string[]) : [];
      for (const [opt, label] of Object.entries(f.alerts)) if (vals.includes(opt)) out.push({ label });
    }
  }
  return out;
}
