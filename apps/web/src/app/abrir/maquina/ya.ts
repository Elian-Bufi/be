/**
 * Lo que `public/abrir/maquina-primero.js` ya trajo cuando la página entera llega: la máquina, sus fotos y el plano, para no pedirlos de
 * nuevo, y por dónde iba la persona, para que la hoja no vuelva a empezar. Lo leído pasa por el mismo contrato que si lo hubiera pedido `api`.
 */
import { MaquinaEnElSalonResponseSchema, MaquinaPublicaResponseSchema, type MaquinaEnElSalon, type MaquinaPublica } from '@be/domain';

interface LoQueTrajo {
  readonly codigo: string;
  /** Cuándo llegó la máquina; 0 si todavía no. */
  readonly cuando: number;
  readonly leida: unknown;
  readonly maquina: Promise<unknown>;
  readonly plano: Promise<unknown>;
  /** Los ejercicios que el cuerpo sabe hacer, si ya se leyeron. */
  readonly cuerpos: readonly string[] | null;
  readonly fotos: FotosQueVienen;
}
/** Las que ya llegaron, como `data:`, y las que están en camino. */
type FotosQueVienen = ReadonlyMap<string, string | Promise<string | null>>;

/** Las direcciones de las fotos vienen firmadas por un rato: pasado un minuto, se pide todo otra vez. */
const LO_QUE_DURA = 60_000;

const loDe = (codigo: string | null): LoQueTrajo | null => {
  const ya = (globalThis as { BE_YA?: LoQueTrajo }).BE_YA;
  return ya && codigo !== null && ya.codigo === codigo && (ya.cuando === 0 || Date.now() - ya.cuando < LO_QUE_DURA) ? ya : null;
};
const comoMaquina = (leida: unknown): MaquinaPublica | null => MaquinaPublicaResponseSchema.safeParse({ data: leida }).data?.data ?? null;

/** La máquina, si ya está: la hoja se dibuja entera en el primer cuadro. */
export const laQueYaEsta = (codigo: string | null): MaquinaPublica | null => comoMaquina(loDe(codigo)?.leida);
/** La máquina que está en camino; `null` si nadie la pidió, o si no llegó. */
export const laQueViene = async (codigo: string): Promise<MaquinaPublica | null> => comoMaquina(await loDe(codigo)?.maquina);
export const elPlanoQueViene = async (codigo: string): Promise<MaquinaEnElSalon | null> => {
  const ya = loDe(codigo);
  if (!ya) return null;
  await ya.maquina;
  return MaquinaEnElSalonResponseSchema.safeParse(await ya.plano).data?.data ?? null;
};
export const losCuerposQueYaEstan = (codigo: string): readonly string[] | null => loDe(codigo)?.cuerpos ?? null;
export const lasFotosQueVienen = (codigo: string): FotosQueVienen => loDe(codigo)?.fotos ?? new Map<string, string>();

export interface PorDondeIba {
  readonly elegido: number;
  /** Cuánto se corrió la tira, y si se la estaba recorriendo con el teclado. */
  readonly corrida: number;
  readonly enfocada: boolean;
}
/** Se mira antes de que la hoja de la página reemplace a la primera. */
export function porDondeIba(): PorDondeIba | null {
  const tira = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('[data-primero] .maq-tira');
  if (!tira) return null;
  return { elegido: Math.max(0, [...tira.querySelectorAll('input')].findIndex((i) => i.checked)), corrida: tira.scrollLeft, enfocada: tira.contains(document.activeElement) };
}
