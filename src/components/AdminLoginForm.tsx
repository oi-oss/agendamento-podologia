"use client";

import { useActionState } from "react";
import { loginAdmin } from "@/app/actions/admin";
import { btn, input, label, ErrorBox } from "./ui";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(loginAdmin, {});
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className={label} htmlFor="email">
          E-mail
        </label>
        <input id="email" name="email" type="email" autoComplete="username" required className={input} defaultValue={state?.email} key={state?.email} />
      </div>
      <div>
        <label className={label} htmlFor="password">
          Senha
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
      </div>
      <ErrorBox>{state?.error}</ErrorBox>
      <button className={`${btn.primary} w-full`} disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
