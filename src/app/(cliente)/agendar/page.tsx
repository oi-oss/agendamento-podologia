import type { Metadata } from "next";
import { getClient, getSettings, hasCurrentConsent, latestAnamnese, listServices } from "@/lib/data";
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
    if (c) me = { name: c.name, phone: c.phone, consent, hasAnamnese: Boolean(an) };
  }
  return (
    <BookingWizard
      services={services.map(({ id, name, description, duration_min, price_cents }) => ({ id, name, description, duration_min, price_cents }))}
      me={me}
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
