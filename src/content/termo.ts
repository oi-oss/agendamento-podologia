import { fmtPhone } from "@/lib/format";

// TERMO DE CONSENTIMENTO
// Para alterar o texto: edite abaixo E troque TERM_VERSION (ex.: "2027-01-v2").
// Quando a versão muda, cada cliente aceita o termo novo no próximo agendamento.
// Recomendação: peça a um(a) advogado(a) para revisar este texto antes de publicar.

export const TERM_VERSION = "2026-12-v2";

type Vars = { studio: string; professional: string; whatsapp: string };

export function termSections({ studio, professional, whatsapp }: Vars) {
  return [
    {
      title: "1. Quem cuida dos seus dados",
      body: `${studio}, representado por ${professional}, é responsável pelos dados que você informa neste app. Dúvidas e pedidos: WhatsApp ${whatsapp}.`,
    },
    {
      title: "2. Que dados pedimos",
      body: "Nome, WhatsApp, seus agendamentos e a ficha de anamnese: queixa, condições de saúde (como diabetes, circulação, uso de anticoagulante, gestação, alergias), medicamentos, condição das unhas e da pele, pisada e calçados. Os dados de saúde são dados sensíveis pela LGPD (Lei 13.709/2018).",
    },
    {
      title: "3. Para que usamos",
      body: "Só para marcar seus horários e para a profissional planejar um atendimento seguro para você. Por exemplo: quem tem diabetes ou usa anticoagulante precisa de cuidados diferentes no corte e no desbaste. Não usamos seus dados para propaganda e não vendemos nada a ninguém.",
    },
    {
      title: "4. Quem tem acesso",
      body: `Só a profissional e a equipe do ${studio}. A ficha de saúde fica guardada com criptografia em servidores no Brasil (São Paulo). O Google Agenda da profissional recebe só seu nome e o serviço marcado, nunca dados de saúde.`,
    },
    {
      title: "5. Por quanto tempo guardamos",
      body: "Enquanto você for cliente e por até 5 anos depois do último atendimento, para manter o histórico dos cuidados. Depois disso os dados são apagados.",
    },
    {
      title: "6. Seus direitos",
      body: `Você pode, a qualquer momento, ver seus dados, corrigir, pedir uma cópia, pedir a exclusão e retirar este consentimento. Basta falar com o estúdio pelo WhatsApp ${whatsapp}. Se retirar o consentimento, não conseguiremos manter sua ficha de saúde e o atendimento fica limitado.`,
    },
    {
      title: "7. Sobre o atendimento",
      body: "Os cuidados com pés e unhas feitos aqui não substituem o médico. Se a profissional notar algo que precise de avaliação médica, ela vai te orientar a procurar um. Você se compromete a informar com verdade suas condições de saúde e a avisar se algo mudar.",
    },
  ];
}

export function termPlainText(v: Vars): string {
  return termSections(v)
    .map((s) => `${s.title}\n${s.body}`)
    .join("\n\n");
}

export const TERM_CHECKBOX =
  "Li e aceito o termo. Autorizo o uso dos meus dados de saúde para o meu atendimento podológico.";


/** Variáveis do termo a partir das configurações do estúdio (o mesmo texto que a cliente vê é o que vira hash). */
export function termVars(s: { studio_name: string; professional_name: string; whatsapp: string }): Vars {
  return { studio: s.studio_name, professional: s.professional_name, whatsapp: fmtPhone(s.whatsapp) };
}
