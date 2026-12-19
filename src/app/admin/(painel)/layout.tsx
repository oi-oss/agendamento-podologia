import { requireAdmin } from "@/lib/session";
import { getSettings, pendingReviews } from "@/lib/data";
import { logoutAdmin } from "@/app/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { BrandSymbol, Wordmark } from "@/components/Brand";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [s, pending] = await Promise.all([getSettings(), pendingReviews()]);
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandSymbol className="h-8 w-auto shrink-0" title="" />
            <div className="min-w-0">
              <Wordmark className="h-[13px] w-auto" title={s.studio_name} />
              <p className="mt-1 truncate text-xs leading-none text-muted">{admin.email}</p>
            </div>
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
