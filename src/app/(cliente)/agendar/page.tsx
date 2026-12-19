import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAppointment, getClient, getSettings, hasCurrentConsent, latestAnamnese, listServices } from "@/lib/data";
import { fmtDateLong, fmtTime } from "@/lib/time";
import { getClientId } from "@/lib/session";
import { BookingWizard } from "@/components/BookingWizard";
import { fmtPhone } from "@/lib/format";

export const metadata: Metadata = { title: "Agendar" };

export default async function AgendarPage({ searchParams }: PageProps<"/agendar">) {
  const sp = await searchParams;
  const [s, services, clientId] = await Promise.all([getSettings(), listServices(), getClientId()]);
  let me = null;
  if (clientId) {
    const [c, consent, an] = await Promise.all([getClient(clientId), hasCurrentConsent(clientId), latestAnamnese(clientId)]);
    if (c) me = { name: c.name, phone: c.phone, consent, anamneseLevel: an?.level ?? null, anamnese: an?.data ?? null };
  }
  // trocar horário: só a dona do agendamento, só horário confirmado
  let reschedule;
  if (typeof sp.remarcar === "string") {
    if (!clientId) redirect("/entrar");
    const a = await getAppointment(sp.remarcar);
    if (!a || a.client_id !== clientId || a.status !== "confirmado") redirect("/minha-conta");
    const main = a.items[0]?.id ?? "";
    reschedule = {
      id: a.id,
      serviceId: main,
      addonIds: a.items.slice(1).map((x) => x.id),
      when: `${fmtDateLong(a.starts_at)}, às ${fmtTime(a.starts_at)}`,
    };
  }
  return (
    <BookingWizard
      services={services.map(({ id, name, description, duration_min, price_cents, kind, is_addon }) => ({ id, name, description, duration_min, price_cents, kind, is_addon }))}
      me={me}
      reschedule={reschedule}
      preselect={typeof sp.servico === "string" ? sp.servico : undefined}
      studio={{
        studio: s.studio_name,
        professional: s.professional_name,
        whatsapp: s.whatsapp,
        whatsappFmt: fmtPhone(s.whatsapp),
        address: s.address,
      }}
    />
  );
}
