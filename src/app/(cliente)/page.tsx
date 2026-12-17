import Link from "next/link";
import { getSettings, listServices } from "@/lib/data";
import { brl, duration } from "@/lib/format";
import { btn } from "@/components/ui";

export default async function Home() {
  const [s, services] = await Promise.all([getSettings(), listServices()]);
  return (
    <div>
      <h1 className="text-[1.85rem] font-bold leading-tight tracking-tight">Agende seu horário de podologia</h1>
      <p className="mt-2 text-lg text-muted">
        Com {s.professional_name}. Escolha o serviço, o dia e o horário. Leva menos de 2 minutos.
      </p>
      <Link href="/agendar" className={`${btn.primary} mt-5 w-full text-lg`}>
        Agendar agora
      </Link>

      <h2 className="mt-9 mb-3 text-lg font-bold">Serviços e valores</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
        {services.map((sv) => (
          <li key={sv.id}>
            <Link href={`/agendar?servico=${sv.id}`} className="flex items-center gap-3 px-4 py-4 hover:bg-brand-soft/40">
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{sv.name}</p>
                <p className="text-sm text-muted">{duration(sv.duration_min)}</p>
              </div>
              <span className="font-bold text-brand">{brl(sv.price_cents)}</span>
              <span aria-hidden className="text-muted">›</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-center text-[0.95rem] text-muted">
        Já agendou antes?{" "}
        <Link href="/minha-conta" className="font-semibold text-brand underline-offset-2 hover:underline">
          Ver ou cancelar meus horários
        </Link>
      </p>
    </div>
  );
}
