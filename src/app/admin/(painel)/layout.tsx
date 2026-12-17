import { requireAdmin } from "@/lib/session";
import { getSettings, pendingReviews } from "@/lib/data";
import { logoutAdmin } from "@/app/actions/admin";
import { AdminNav } from "@/components/AdminNav";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [s, pending] = await Promise.all([getSettings(), pendingReviews()]);
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="truncate font-serif text-[1.3rem] leading-tight">{s.studio_name}</p>
            <p className="truncate text-xs text-muted">{admin.email}</p>
          </div>
          <div className="hidden md:block">
            <AdminNav pending={pending} />
          </div>
          <form action={logoutAdmin}>
            <button className="rounded-lg px-3 py-2 text-[0.95rem] font-medium text-muted hover:bg-line/50">Sair</button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-28 md:pb-10">{children}</main>
      <div className="md:hidden">
        <AdminNav pending={pending} />
      </div>
    </>
  );
}
