import type { Metadata } from "next";

// Instalado na tela inicial, o painel abre direto na agenda (e recebe os avisos no iPhone).
export const metadata: Metadata = {
  title: { default: "Painel", template: "%s · Painel" },
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "Painel", statusBarStyle: "default" },
};

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return children;
}
