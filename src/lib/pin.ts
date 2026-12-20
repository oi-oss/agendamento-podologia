// Regras da senha de 4 números da cliente. Usado no formulário e no servidor.

/** Senha fácil de adivinhar: todos iguais (1111) ou em sequência, para frente ou para trás (1234, 4321, 7890). */
export function isWeakPin(pin: string): boolean {
  if (!/^\d{4}$/.test(pin)) return false;
  const d = [...pin].map(Number);
  const steps = d.slice(1).map((n, i) => (n - d[i] + 10) % 10);
  return steps.every((s) => s === 0) || steps.every((s) => s === 1) || steps.every((s) => s === 9);
}

export const WEAK_PIN_MSG = "Essa senha é fácil de adivinhar. Não use números repetidos (1111) nem em sequência (1234).";
