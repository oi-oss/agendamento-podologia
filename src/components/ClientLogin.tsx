"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { loginClient } from "@/app/actions/cliente";
import { btn, input, label, ErrorBox } from "./ui";

const mask = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export function ClientLogin({ whatsapp }: { whatsapp: string }) {
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const r = await loginClient(phone, pin);
          if (!r.ok) return setError(r.error);
          router.replace("/minha-conta");
          router.refresh();
        });
      }}
    >
      <div>
        <label className={label} htmlFor="phone">
          WhatsApp com DDD
        </label>
        <input
          id="phone"
          className={input}
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="(11) 99999-9999"
          value={phone}
          onChange={(e) => setPhone(mask(e.target.value))}
        />
      </div>
      <div>
        <label className={label} htmlFor="pin">
          Código de 4 números
        </label>
        <input
          id="pin"
          className={`${input} max-w-40 text-center text-2xl tracking-[0.5em]`}
          inputMode="numeric"
          type="password"
          autoComplete="current-password"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <button className={`${btn.primary} w-full`} disabled={pending || pin.length !== 4}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-[0.95rem] text-muted">
        Esqueceu o código?{" "}
        <a className="text-accent underline decoration-1 underline-offset-4" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("Olá! Esqueci meu código do app de agendamento.")}`} target="_blank" rel="noreferrer">
          Peça um novo pelo WhatsApp
        </a>
      </p>
      <p className="text-center text-[0.95rem] text-muted">
        Primeira vez?{" "}
        <Link className="text-accent underline decoration-1 underline-offset-4" href="/agendar">
          Faça seu primeiro agendamento
        </Link>
      </p>
    </form>
  );
}
