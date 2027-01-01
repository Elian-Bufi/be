/**
 * Lo que cambia de un ejercicio, sin repetir lo que sigue igual. La comparación trae el renglón entero de antes y el de ahora
 * («3 × 8–10 rep. · 50 kg · RIR 3 → 3 × 8–10 rep. · 60 kg · RIR 3»): acá queda «50 kg → 60 kg». Lo que no es ese par se deja igual.
 * Un nombre tampoco se acorta: «Semana A · Torso → Semana A · Piernas» sin la semana no dice qué sesión cambió.
 */
const ENTRE = ' · ';
const ES_UN_NOMBRE = /^(?:Sesión|Fase): |: nombre: /;

export function soloLoQueCambia(renglon: string): string {
  const m = /^(.+?): (.+) → (.+)$/.exec(renglon);
  if (!m || ES_UN_NOMBRE.test(renglon) || renglon.split(' → ').length !== 2) return renglon;
  const [nombre, antes, ahora] = [m[1]!, m[2]!.split(ENTRE), m[3]!.split(ENTRE)];
  const [sale, entra] = [antes.filter((p) => !ahora.includes(p)), ahora.filter((p) => !antes.includes(p))];
  if (sale.length === antes.length || (sale.length === 0 && entra.length === 0)) return renglon;
  if (sale.length === 0) return `${nombre}: ahora con ${entra.join(ENTRE)}`;
  if (entra.length === 0) return `${nombre}: ahora sin ${sale.join(ENTRE)}`;
  return `${nombre}: ${sale.join(ENTRE)} → ${entra.join(ENTRE)}`;
}
