import type { Trozo } from '../general/hechos';

/** La frase de arriba. `null`, todavía se lee. */
export function Frase({ trozos }: { trozos: readonly Trozo[] | null }) {
  if (trozos === null) return <span className="be-espera be-general__frase-que-viene" role="status" aria-label="Leyendo cómo viene" />;
  if (trozos.length === 0) return null;
  return <p className="be-general__frase">{trozos.map((t, i) => (t.fuerte ? <strong key={i}>{t.texto}</strong> : <span key={i}>{t.texto}</span>))}</p>;
}
