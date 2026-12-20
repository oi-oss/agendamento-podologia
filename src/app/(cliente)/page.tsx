import Link from "next/link";
import { getSettings, listServices } from "@/lib/data";
import { brl, duration } from "@/lib/format";
import { InstalarApp } from "@/components/InstalarApp";
import { btn } from "@/components/ui";

export default async function Home() {
  const [s, services] = await Promise.all([getSettings(), listServices()]);
  const mains = services.filter((x) => !x.is_addon);
  const extras = services.filter((x) => x.is_addon);
  return (
    <div>
      <section className="rounded-[1.5rem] bg-marfim px-5 pt-6 pb-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG da marca, leve e estático */}
        <img src="/brand/autocuidado.svg" alt="" width={405} height={477} className="mx-auto h-48 w-auto" />
        <h1 className="mt-5 text-[1.9rem] font-semibold leading-[1.15]">Agende seu horário</h1>
        <p className="mt-2 text-muted">Manicure e podologia com {s.professional_name}. Escolha o serviço, o dia e o horário em menos de 2 minutos.</p>
        <Link href="/agendar" className={`${btn.primary} mt-5 w-full`}>
          Agendar agora
        </Link>
      </section>

      <InstalarApp className="mt-4" />

      <h2 className="mt-10 text-[1.15rem] font-semibold">Serviços</h2>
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
        <Link href="/minha-conta" className="font-medium text-accent hover:opacity-70">
          Ver ou cancelar meus horários
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-muted">Pagamento no estúdio. Aceitamos Pix.</p>
    </div>
  );
}
