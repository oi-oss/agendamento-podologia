import type { Metadata } from "next";
import { getSettings, listServices, listWorkingHours } from "@/lib/data";
import { gcalConfigured } from "@/lib/gcal";
import { vapidPublicKey } from "@/lib/push";
import { Card, PageTitle } from "@/components/ui";
import { GoogleBox, HoursEditor, PushBox, ServicesEditor, SettingsForm } from "@/components/AdminSettings";

export const metadata: Metadata = { title: "Ajustes" };

export default async function ConfigPage() {
  const [s, services, hours] = await Promise.all([getSettings(), listServices(false), listWorkingHours()]);
  return (
    <div className="space-y-6">
      <PageTitle>Ajustes</PageTitle>
      <section>
        <h2 className="mb-3 text-[1.15rem] font-semibold leading-snug">Serviços e preços</h2>
        <Card>
          <ServicesEditor services={services} />
        </Card>
      </section>
      <section>
        <h2 className="mb-3 text-[1.15rem] font-semibold leading-snug">Horário de atendimento</h2>
        <Card>
          <HoursEditor hours={hours} />
        </Card>
      </section>
      <section>
        <h2 className="mb-3 text-[1.15rem] font-semibold leading-snug">Estúdio e regras da agenda</h2>
        <Card>
          <SettingsForm initial={s} />
        </Card>
      </section>
      <section>
        <h2 className="mb-3 text-[1.15rem] font-semibold leading-snug">Avisos no celular</h2>
        <Card>
          <PushBox publicKey={vapidPublicKey()} />
        </Card>
      </section>
      <section>
        <h2 className="mb-3 text-[1.15rem] font-semibold leading-snug">Google Agenda</h2>
        <Card>
          <GoogleBox configured={gcalConfigured()} />
        </Card>
      </section>
    </div>
  );
}
