/**
 * Los salones abiertos en la pestaña, sin React (`test/salon.test.mjs`): cómo se leen y se guardan en BE, y cuándo. Lo que no se pudo guardar
 * sigue en la memoria mientras dura la sesión; en el navegador no queda nada.
 */
import type { Salon, SalonGuardado } from '@be/domain';
import type { Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../lib/intento';
import { faltaGuardar, guardadoDelSalon, type AlGuardar, type AlLeer, type Guardado } from '../maquinas/salon/guardado';
import { esDeLaApi } from './guardar';
import { porQueNo, textoDelPorQue, type SesionPerdida } from './usar-estante';

/** Lo que se usa de la API. */
export interface ApiDelSalon {
  readonly consultarSalon: (token: string, gymId: string) => Promise<Resultado<{ readonly data: SalonGuardado }>>;
  readonly guardarSalon: (token: string, gymId: string, cuerpo: { readonly expectedVersion: string; readonly plan: Salon }) => Promise<Resultado<{ readonly data: { readonly version: string; readonly savedAt: string } }>>;
}
/** Lo que se escucha de la pestaña. */
export interface Pestana {
  readonly documento: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
  readonly ventana: Pick<Window, 'addEventListener' | 'removeEventListener'>;
}

/** El salón está guardado, pero esta versión no lo sabe abrir: no es que falte, y armar otro encima lo taparía. */
const NO_SE_PUEDE_ABRIR = 'Tu salón está guardado, pero esta versión de BE no lo puede abrir. No se perdió nada: avisanos desde «Ayuda» y lo arreglamos.';

export function salonesAbiertos(api: ApiDelSalon) {
  /** Con qué se habla con BE. Al cerrar la sesión se corta: lo que esperaba la pausa no sale con una sesión que ya no está. */
  const linea: { token: string; sesionPerdida: SesionPerdida } = { token: '', sesionPerdida: () => false };
  const abiertos = new Map<string, Guardado>();

  /** La sesión puede terminar mientras se espera la respuesta: ahí ya no hay a quién decirle nada. */
  const seFue = (r: Resultado<unknown>): boolean => !linea.token || linea.sesionPerdida(r);

  async function leer(gymId: string): Promise<AlLeer & { readonly texto?: string }> {
    if (!linea.token) return { tipo: 'sin-sesion' };
    const r = await api.consultarSalon(linea.token, gymId);
    if (seFue(r)) return { tipo: 'sin-sesion' };
    if (r.ok) return { tipo: 'lista', valor: r.datos.data };
    return { tipo: 'no', texto: esDeLaApi(r, 'FLOOR_PLAN_UNREADABLE') ? NO_SE_PUEDE_ABRIR : textoDelPorQue(porQueNo(r), 'el salón') };
  }

  async function mandar(gymId: string, version: string, plan: Salon): Promise<AlGuardar> {
    if (!linea.token) return { tipo: 'sin-sesion' };
    const r = await api.guardarSalon(linea.token, gymId, { expectedVersion: version, plan });
    if (seFue(r)) return { tipo: 'sin-sesion' };
    if (r.ok) return { tipo: 'quedo', ...r.datos.data };
    if (esDeLaApi(r, 'VERSION_CONFLICT')) return { tipo: 'otra-version' };
    if (esIncierto(r)) return { tipo: 'incierto' };
    if (esDeLaApi(r, 'MACHINE_REFERENCE_INVALID')) return { tipo: 'no', firme: true, texto: 'Un equipo está unido a una máquina que ya no es de este gimnasio. Separala y se guarda.' };
    return { tipo: 'no', firme: r.tipo === 'API' && r.status >= 400 && r.status < 500 && r.status !== 429, texto: `No se pudo guardar. ${mensajeDeFallo(r)}` };
  }

  const debe = (g: Guardado): boolean => faltaGuardar(g.ver());

  return {
    conectar: (token: string, sesionPerdida: SesionPerdida): void => void Object.assign(linea, { token, sesionPerdida }),
    /** Terminó la sesión. */
    olvidar: (): void => {
      abiertos.clear();
      linea.token = '';
    },
    quedoSinGuardar: (): boolean => [...abiertos.values()].some(debe),

    /** El salón de un gimnasio. Si había algo propio sin guardar, se sigue desde ahí y no se vuelve a leer. */
    abrir: async (gymId: string): Promise<{ readonly tipo: 'lista'; readonly guardado: Guardado } | { readonly tipo: 'no'; readonly texto: string } | { readonly tipo: 'sin-sesion' }> => {
      const abierto = abiertos.get(gymId);
      if (abierto && debe(abierto) && abierto.ver().mia === null) return { tipo: 'lista', guardado: abierto };
      const r = await leer(gymId);
      if (r.tipo === 'sin-sesion') return r;
      if (abierto && debe(abierto)) {
        if (r.tipo === 'lista') abierto.traer(r.valor);
        return { tipo: 'lista', guardado: abierto };
      }
      if (r.tipo === 'no') return { tipo: 'no', texto: r.texto ?? '' };
      const guardado = guardadoDelSalon(r.valor, {
        mandar: (version, plan) => mandar(gymId, version, plan),
        leer: () => leer(gymId),
        esperar: (hacer, ms) => {
          const t = setTimeout(hacer, ms);
          return () => clearTimeout(t);
        },
      });
      abiertos.set(gymId, guardado);
      return { tipo: 'lista', guardado };
    },

    /**
     * Mientras se lo mira: al volver a la pestaña se trae lo que haya cambiado otra persona (`alActualizarse`), y al volver la conexión se
     * reintenta. Devuelve cómo irse: lo que esperaba la pausa sale ya.
     */
    atender: (gymId: string, guardado: Guardado, alActualizarse: (plan: Salon) => void, { documento, ventana }: Pestana): (() => void) => {
      const alVolver = async () => {
        if (documento.visibilityState !== 'visible' || guardado.ver().estado !== 'guardado') return;
        const r = await leer(gymId);
        if (r.tipo === 'lista' && r.valor.plan && guardado.traer(r.valor)) alActualizarse(r.valor.plan);
      };
      const alConectarse = () => void (guardado.ver().estado === 'falla' ? guardado.guardarYa() : undefined);
      documento.addEventListener('visibilitychange', alVolver);
      ventana.addEventListener('online', alConectarse);
      return () => {
        documento.removeEventListener('visibilitychange', alVolver);
        ventana.removeEventListener('online', alConectarse);
        if (['pendiente', 'no-entra'].includes(guardado.ver().estado)) void guardado.guardarYa();
      };
    },
  };
}
