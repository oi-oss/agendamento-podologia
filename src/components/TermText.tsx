import { termSections } from "@/content/termo";

export function TermText({ studio, professional, whatsapp }: { studio: string; professional: string; whatsapp: string }) {
  return (
    <div className="space-y-4 text-[0.98rem] leading-relaxed">
      {termSections({ studio, professional, whatsapp }).map((s) => (
        <section key={s.title}>
          <h3 className="font-medium">{s.title}</h3>
          <p className="mt-1 text-ink/90">{s.body}</p>
        </section>
      ))}
    </div>
  );
}
