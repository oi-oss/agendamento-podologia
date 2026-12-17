import type { Metadata } from "next";
import Link from "next/link";
import { NewClientForm } from "@/components/AdminClient";
import { btn, Card, PageTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Nova cliente" };

export default function NovaCliente() {
  return (
    <div>
      <Link href="/admin/clientes" className={`${btn.ghost} -ml-3 mb-2`}>
        ← Clientes
      </Link>
      <PageTitle>Nova cliente</PageTitle>
      <Card>
        <NewClientForm />
      </Card>
    </div>
  );
}
