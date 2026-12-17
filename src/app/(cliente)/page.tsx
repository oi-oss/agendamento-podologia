import Link from "next/link";
import { getSettings, listServices } from "@/lib/data";
import { brl, duration } from "@/lib/format";
import { btn } from "@/components/ui";

export default async function Home() {
  const [s, services] = await Promise.all([getSettings(), listServices()]);
  const mains = services.filter((x) => !x.is_addon);
  const extras = services.filter((x) => x.is_addon);
  return (
    <div>
      <h1 className="font-serif text-[2.7rem] leading-[1.02]">Agende seu horário</h1>
      <p className="mt-3 text-lg text-muted">Manicure e podologia com {s.professional_name}. Escolha o serviço, o dia e o horário em menos de 2 minutos.</p>
      <Link href="/agendar" className={`${btn.primary} mt-6 w-full`}>
        Agendar agora
      </Link>

      <h2 className="mt-10 font-serif text-[1.7rem]">Serviços</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {mains.map((sv) => (
          <li key={sv.id}>
            <Link href={`/agendar?servico=${sv.id}`} className="flex items-baseline gap-3 py-4">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{sv.name}</span>
                <span className="text-sm text-muted">{duration(sv.duration_min)}</span>
              </span>
              <span className="text-accent">{brl(sv.price_cents)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {extras.length ? (
        <>
          <h3 className="mt-7 text-sm font-medium tracking-wide text-muted">Adicionais, no mesmo horário</h3>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {extras.map((sv) => (
              <li key={sv.id} className="flex items-baseline gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block">{sv.name}</span>
                  <span className="text-sm text-muted">+ {duration(sv.duration_min)}</span>
                </span>
                <span className="text-accent">+ {brl(sv.price_cents)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="mt-8 text-center text-[0.95rem] text-muted">
        Já agendou antes?{" "}
        <Link href="/minha-conta" className="text-ink underline underline-offset-4">
          Ver ou cancelar meus horários
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-muted">Pagamento no estúdio. Aceitamos Pix.</p>
    </div>
  );
}
