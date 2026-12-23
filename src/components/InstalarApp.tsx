"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { btn, textAction } from "./ui";

// Convite para instalar o app, com o vídeo da Donana.
// Some quando o site foi aberto pelo ícone (já é app), no computador e depois de "Já instalei".
// Nesse último caso o rodapé ganha "Instalar o app no celular", que traz o convite de volta (o site não fica
// sabendo quando alguém desinstala o app).
// Vídeos e capas em public/instalar/ (só baixam quando a cliente abre o passo a passo).

type Sistema = "android" | "iphone";
type AvisoDeInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const CHAVE = "ana-app-instalado";
const VALIDADE = 180 * 24 * 60 * 60 * 1000; // depois de 6 meses o convite pode voltar

// O Chrome só libera a instalação direta depois de um toque e uns 30 segundos na página (contam visitas anteriores).
const LIBERACAO = 35_000;
const ESPERA_MINIMA = 6_000;

const VIDEOS: Record<Sistema, { nome: string; navegador: string }> = {
  android: { nome: "Android", navegador: "Chrome" },
  iphone: { nome: "iPhone", navegador: "Safari" },
};

let aviso: AvisoDeInstalar | null = null; // pedido de instalação que o Chrome do Android entrega pronto
let dispensado = false;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => void ouvintes.delete(f);
};

function lembrarInstalado() {
  dispensado = true;
  try {
    localStorage.setItem(CHAVE, String(Date.now()));
  } catch {}
  avisar();
}

function mostrarDeNovo() {
  dispensado = false;
  try {
    localStorage.removeItem(CHAVE);
  } catch {}
  avisar();
}

// Fora do componente: o Chrome pode mandar o aviso antes de o cartão aparecer.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    aviso = e as AvisoDeInstalar;
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    aviso = null;
    lembrarInstalado();
  });
}

const abertoComoApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

function jaInstalou() {
  if (dispensado) return true;
  try {
    const t = Number(localStorage.getItem(CHAVE));
    return t > 0 && Date.now() - t < VALIDADE;
  } catch {
    return false;
  }
}

/** "fora" (não mostra) ou "sistema|navegador|instalar", como texto para o React comparar. */
const situacao = () => (jaInstalou() ? "fora" : aparelho());

function aparelho() {
  if (abertoComoApp()) return "fora";
  const ua = navigator.userAgent;
  const redeSocial = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|; wv\)/i.test(ua);
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1))
    return `iphone|${redeSocial || /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) ? "outro" : "certo"}|`;
  if (/Android/.test(ua))
    // Se o navegador entregou o pedido de instalação (Samsung e Edge também podem), ele serve, seja qual for.
    return aviso
      ? "android|certo|instalar"
      : `android|${redeSocial || /Firefox|SamsungBrowser|EdgA|OPR\//.test(ua) ? "outro" : "certo"}|`;
  return "fora";
}

/** Link do rodapé: só aparece no celular, para quem já dispensou o convite. */
export function MostrarInstalar() {
  const router = useRouter();
  const mostra = useSyncExternalStore(assinar, () => jaInstalou() && aparelho() !== "fora", () => false);
  if (!mostra) return null;

  const reabrir = () => {
    mostrarDeNovo();
    // Espera o convite voltar para a tela. Nas páginas que não têm o convite, leva para a primeira.
    requestAnimationFrame(() => {
      const convite = document.getElementById("instalar");
      if (convite) convite.scrollIntoView({ block: "center" });
      else router.push("/#instalar");
    });
  };
  return (
    <p>
      <button type="button" onClick={reabrir} className={`${textAction} text-accent`}>
        Instalar o app no celular
      </button>
    </p>
  );
}

type Textos = { titulo?: string; className?: string };

export function InstalarApp(textos: Textos) {
  const agora = useSyncExternalStore(assinar, situacao, () => "servidor");
  useEffect(() => {
    // No Android o navegador divide a memória com o app: quem abre pelo ícone deixa de ver o convite no site também.
    if (abertoComoApp()) lembrarInstalado();
  }, []);
  // O convite é um componente à parte para voltar sempre do zero, com a janela do vídeo fechada.
  return agora === "fora" ? null : <Convite agora={agora} {...textos} />;
}

function Convite({ agora, titulo = "Deixe o app no seu celular", className = "" }: Textos & { agora: string }) {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [espera, setEspera] = useState<"nao" | "sim" | "falhou">("nao");
  const janela = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (aberto) janela.current?.showModal();
  }, [aberto]);

  // No HTML do servidor o cartão já ocupa o lugar dele (a lista não pula); o CSS esconde no app e no computador.
  const pronto = agora !== "servidor";
  const [sistema, navegador, instalavel] = agora.split("|");
  const video = pronto ? VIDEOS[sistema as Sistema] : null;
  const outroNavegador = navegador === "outro";
  const podeInstalar = instalavel === "instalar";
  const chrome = sistema === "android" && !outroNavegador;
  const preparando = espera === "sim" && !podeInstalar;

  useEffect(() => {
    if (!preparando) return;
    const t = setTimeout(() => setEspera("falhou"), Math.max(ESPERA_MINIMA, LIBERACAO - performance.now()));
    return () => clearTimeout(t);
  }, [preparando]);

  // "Instalar" aparece em todo celular. No Chrome do Android instala direto e, se ainda não foi liberado, espera.
  // O iPhone nunca libera (e o Chrome às vezes também não): aí o botão abre o vídeo com o passo a passo.
  const instalar = async () => {
    const a = aviso;
    if (!a) {
      if (chrome && espera === "nao") setEspera("sim");
      else if (!preparando) setAberto(true);
      return;
    }
    setEspera("nao");
    aviso = null; // o Chrome só deixa usar cada aviso uma vez
    avisar();
    await a.prompt();
    if ((await a.userChoice).outcome === "accepted") lembrarInstalado();
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {}
  };

  const jaInstalei = (
    <button type="button" onClick={lembrarInstalado} className={`${textAction} shrink-0 px-3 text-accent`}>
      Já instalei
    </button>
  );
  const doisBotoes = podeInstalar || outroNavegador || (chrome && espera !== "falhou");
  const texto =
    outroNavegador && video
      ? `Abra este site no ${video.navegador} para instalar.`
      : podeInstalar && espera === "sim"
        ? "Tudo pronto! Toque em Instalar agora."
        : preparando
          ? "O Chrome libera em até 30 segundos. Fique nesta página."
          : chrome && espera === "falhou" && !podeInstalar
            ? "O Chrome não liberou desta vez. O vídeo mostra como instalar."
            : chrome
              ? "É rapidinho, e não precisa baixar nada na loja."
              : "O vídeo mostra como. Não precisa baixar nada na loja.";

  return (
    <section
      id="instalar"
      aria-label="Instalar o app"
      className={`scroll-mt-20 rounded-[1.5rem] bg-surface p-4 text-left [@media(display-mode:standalone)]:hidden [@media(hover:hover)_and_(pointer:fine)]:hidden ${className}`}
    >
      <div className="flex items-center gap-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- ícone do app, pequeno e estático */}
        <img src="/icons/icon-192.png" alt="" width={52} height={52} className="size-13 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <h2 className="leading-snug text-balance">{titulo}</h2>
          <p aria-live="polite" className="mt-0.5 text-sm text-muted">
            {texto}
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        {outroNavegador ? (
          <button type="button" onClick={copiar} className={`${btn.primary} flex-1`}>
            <span aria-live="polite">{copiado ? "Link copiado" : "Copiar link"}</span>
          </button>
        ) : (
          <button type="button" onClick={instalar} aria-disabled={preparando} className={`${btn.primary} flex-1 aria-disabled:opacity-60`}>
            {preparando ? (
              <>
                <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-white/35 border-t-white motion-reduce:animate-none" />
                Preparando…
              </>
            ) : espera === "falhou" && !podeInstalar ? (
              "Ver como instalar"
            ) : espera === "sim" ? (
              "Instalar agora"
            ) : (
              "Instalar"
            )}
          </button>
        )}
        {doisBotoes ? (
          <button type="button" onClick={() => setAberto(true)} className={`${btn.secondary} ${espera === "sim" ? "shrink-0" : "flex-1"}`}>
            Ver como
          </button>
        ) : null}
        {doisBotoes ? null : jaInstalei}
      </div>
      {doisBotoes ? <div className="-mb-2 mt-1 text-center">{jaInstalei}</div> : null}

      {aberto && video ? (
        <dialog
          ref={janela}
          aria-label={`Como instalar no ${video.nome}`}
          onClose={() => setAberto(false)}
          onClick={(e) => e.target === e.currentTarget && janela.current?.close()}
          className="m-auto w-[min(92vw,24rem)] overflow-hidden rounded-[1.5rem] bg-bg p-0 text-ink backdrop:bg-brand-dark/70"
        >
          <div className="flex items-center justify-between py-1.5 pr-1.5 pl-5">
            <p className="font-semibold">Instalar no {video.nome}</p>
            <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar" className={btn.ghost}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-5 w-5" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <video
            src={`/instalar/${sistema}.mp4`}
            poster={`/instalar/${sistema}.jpg`}
            controls
            autoPlay
            playsInline
            aria-label={`Vídeo com legenda: como instalar o app no ${video.nome}`}
            className="block aspect-[9/16] max-h-[calc(100dvh-10rem)] w-full bg-marfim object-contain"
          />
          <div className="p-3">
            {podeInstalar ? (
              <button type="button" onClick={instalar} className={`${btn.primary} w-full`}>
                Instalar agora
              </button>
            ) : (
              <button type="button" onClick={lembrarInstalado} className={`${btn.secondary} w-full`}>
                Já instalei
              </button>
            )}
          </div>
        </dialog>
      ) : null}
    </section>
  );
}
