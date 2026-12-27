'use client';

/**
 * Invitar a alguien, anular una invitación y pedir un vínculo (API-INV-02, 03, 06, 07 y 10; API-REL-01 y 02).
 * - **El enlace y el código se ven una sola vez,** en la respuesta de crearla: BE no los guarda. Para mandarlos de nuevo se crea otra, y
 *   recién cuando quedó se anula la anterior: si algo se corta en el medio, sobra una y no falta ninguna.
 * - **Crear no se repite.** Si se corta la conexión se vuelve a mandar lo mismo con la misma clave, y BE contesta con el mismo enlace.
 * - **Pedir varias áreas son varios pedidos,** uno por área, cada uno con su clave: el que quedó no se vuelve a mandar.
 * - Después de cada cambio se vuelve a leer lo que espera (`semana.ts`), que es lo que se ve en Tu semana.
 */
import { COPY_INVITACION, todasLasPaginas, type Alcance, type AreasParaInvitarResponse, type GrupoDeInvitacionesCreadoResponse, type InvitacionEnLaLista, type SolicitudDeVinculo } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { esIncierto, mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { leerInvitaciones, leerMasInvitaciones, type Siguiente } from '../../pro/invitaciones-por-grupo';
import { comoQuedo, type ComoQuedo, type UnaInvitacion } from '../invitar/lectura';
import { lasQueMandaste } from '../semana/lectura';
import { esDeLaApi, insistir, SIN_SABER_SI_QUEDO, useGuardar } from './guardar';
import { useReleerLoQueMandaste } from './semana';
import { estanteDeLaApi, porQueNo, useDelEstante, useSigueAca, type PorQueNo, type SesionPerdida } from './usar-estante';

// ─── Invitar ──────────────────────────────────────────────────────────────────────────────────

export type AreasParaInvitar = AreasParaInvitarResponse['data']['areas'];
export type InvitacionCreada = GrupoDeInvitacionesCreadoResponse['data'];

const HOY = 'hoy';
const areas = estanteDeLaApi<AreasParaInvitar>(1);
alSalirDeLaSesion(() => areas.olvidar());

/** Las áreas en las que hoy podés invitar. */
export function useAreasParaInvitar(token: string, sesionPerdida: SesionPerdida) {
  const leer = useCallback(async () => {
    const r = await api.areasParaInvitar(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data.areas } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<AreasParaInvitar, PorQueNo>(areas, HOY, leer, 'de-nuevo');
}

const anularLa = (token: string, i: Pick<UnaInvitacion, 'groupId' | 'partes'>) => {
  const { groupId, partes } = i;
  const suelta = partes[0]?.invitationId ?? '';
  // La clave es de esa invitación: anularla dos veces es el mismo pedido.
  return insistir<unknown>(() => (groupId ? api.anularGrupoDeInvitaciones(token, groupId, `web-anular-grupo-${groupId}`) : api.anularInvitacion(token, suelta, `web-anular-${suelta}`)));
};
/** Lo dice BE con su código. Otro rechazo (dos cambios a la vez, por ejemplo) no la anuló: el enlace sigue sirviendo. */
const yaNoEstaba = (r: Resultado<unknown>): boolean => esDeLaApi(r, 'INVITATION_USED', 'INVITATION_EXPIRED', 'INVITATION_REVOKED');
/** Ya no estaba en pie: la usaron, venció o la anularon desde otro lado. */
const yaNoEstabaEnPie = 'Ya no se podía anular: la usaron, venció o ya estaba anulada.';

export type AlCrear =
  /** `sobra`: la que había que anular sigue en pie. */
  | { readonly creada: InvitacionCreada; readonly sobra: boolean }
  /** `deLasAreas`: lo que hay que corregir son las áreas. */
  | { readonly noSePudo: string; readonly enDuda: boolean; readonly deLasAreas: boolean };

export function useCrearUnaInvitacion(token: string, identidadId: string, sesionPerdida: SesionPerdida) {
  const { guardando: creando, guardar } = useGuardar();
  const intento = useClaveDeIntento();
  const releer = useReleerLoQueMandaste(token, identidadId, sesionPerdida);
  const crear = useCallback(
    (cuales: readonly Alcance[], enLugarDe: UnaInvitacion | null): Promise<AlCrear | null> =>
      guardar(async () => {
        const clave = intento.actual(cuales.join(','));
        const r = await insistir(() => api.crearGrupoDeInvitaciones(token, cuales, clave));
        intento.registrar(r);
        if (sesionPerdida(r)) return null;
        if (!r.ok) {
          if (esIncierto(r)) {
            await releer();
            return { noSePudo: SIN_SABER_SI_QUEDO, enDuda: true, deLasAreas: false };
          }
          if (esDeLaApi(r, 'SCOPE_NOT_AVAILABLE')) return { noSePudo: COPY_INVITACION.areasActualizadas, enDuda: false, deLasAreas: true };
          if (esDeLaApi(r, 'VALIDATION_FAILED')) return { noSePudo: COPY_INVITACION.antropometriaAcompaniada, enDuda: false, deLasAreas: true };
          return { noSePudo: mensajeDeFallo(r), enDuda: false, deLasAreas: false };
        }
        const anulada = enLugarDe ? await anularLa(token, enLugarDe) : null;
        if (anulada && sesionPerdida(anulada)) return null;
        await releer();
        // Si la API dice que ya no estaba en pie, es lo que se quería.
        return { creada: r.datos.data, sobra: Boolean(anulada && !anulada.ok && !yaNoEstaba(anulada)) };
      }),
    [token, sesionPerdida, guardar, intento, releer],
  );
  return { creando, crear, releer };
}

// ─── Anular ───────────────────────────────────────────────────────────────────────────────────

/** Anula una invitación entera, o un área sola de ella. Devuelve qué pasó, dicho; `null` si se perdió la sesión. */
export function useAnular(token: string, identidadId: string, sesionPerdida: SesionPerdida) {
  const { guardando: anulando, guardar } = useGuardar();
  const releer = useReleerLoQueMandaste(token, identidadId, sesionPerdida);
  const anular = useCallback(
    (i: UnaInvitacion, unaSola: InvitacionEnLaLista | null): Promise<{ readonly quedo: true } | { readonly noSePudo: string } | null> =>
      guardar(async () => {
        const r = await (unaSola ? insistir<unknown>(() => api.anularInvitacion(token, unaSola.invitationId, `web-anular-${unaSola.invitationId}`)) : anularLa(token, i));
        if (sesionPerdida(r)) return null;
        await releer();
        if (r.ok) return { quedo: true };
        if (esIncierto(r)) return { noSePudo: 'No pudimos confirmar si quedó anulada. Volvimos a leer la lista: si sigue acá, probá otra vez.' };
        return { noSePudo: yaNoEstaba(r) ? yaNoEstabaEnPie : esDeLaApi(r, 'RESOURCE_CONFLICT') ? 'No se pudo anular: hubo otro cambio al mismo tiempo. Probá de nuevo.' : `No se pudo anular. ${mensajeDeFallo(r)}` };
      }),
    [token, sesionPerdida, guardar, releer],
  );
  return { anulando, anular };
}

// ─── Pedir un vínculo ─────────────────────────────────────────────────────────────────────────

/** Si ya tienen un vínculo en esa área. BE rechaza con el mismo código cuando dos cambios se cruzan: hay que mirarlo, no suponerlo. */
async function yaLoTienen(token: string, asesoradoId: string, alcance: Alcance): Promise<boolean> {
  const r = await todasLasPaginas((f) => api.consultarVinculos(token, f));
  return r.ok && r.datos.data.some((v) => v.advisee.identityId.toLowerCase() === asesoradoId.toLowerCase() && v.scope.code === alcance && v.relationshipState !== 'FINALIZADO');
}

export function usePedirUnVinculo(token: string, identidadId: string, sesionPerdida: SesionPerdida) {
  const { guardando: pidiendo, guardar } = useGuardar();
  /** Por persona y área, mientras no haya una respuesta definitiva. */
  const claves = useRef(new Map<string, string>());
  const releer = useReleerLoQueMandaste(token, identidadId, sesionPerdida);
  const pedir = useCallback(
    (asesoradoId: string, cuales: readonly Alcance[]): Promise<ReadonlyMap<Alcance, ComoQuedo> | null> =>
      guardar(async () => {
        const quedaron = new Map<Alcance, ComoQuedo>();
        for (const alcance of cuales) {
          const cual = `${asesoradoId}|${alcance}`;
          const clave = claves.current.get(cual) ?? nuevaClaveDeIdempotencia();
          claves.current.set(cual, clave);
          const r = await insistir(() => api.solicitarVinculo(token, { asesoradoId, alcance }, clave));
          if (sesionPerdida(r)) return null;
          if (!esIncierto(r)) claves.current.delete(cual);
          quedaron.set(alcance, comoQuedo(r, esDeLaApi(r, 'RESOURCE_CONFLICT') && (await yaLoTienen(token, asesoradoId, alcance))));
        }
        if ([...quedaron.values()].some((q) => q.quedo || q.enDuda)) await releer();
        return quedaron;
      }),
    [token, sesionPerdida, guardar, releer],
  );
  return { pidiendo, pedir, releer };
}

// ─── Lo anterior ──────────────────────────────────────────────────────────────────────────────

export interface LoAnterior {
  readonly invitaciones: readonly InvitacionEnLaLista[];
  readonly solicitudes: readonly SolicitudDeVinculo[];
  /** Falso si los pedidos se cortaron a mitad: hay más. */
  readonly completas: boolean;
  readonly siguiente: Siguiente;
  readonly mas: 'quieto' | 'leyendo' | 'falla';
}
type Lectura = { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly motivo: PorQueNo } | { readonly tipo: 'lista'; readonly valor: LoAnterior };

/** Todo lo que mandaste, también lo que ya se contestó: se lee recién cuando se lo va a mirar. Las invitaciones, de a treinta. */
export function useLoAnterior(token: string, identidadId: string, sesionPerdida: SesionPerdida) {
  const sigueAca = useSigueAca();
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  const consultar = useCallback((filtro: { state?: string; cursor?: string; limit?: string }) => api.consultarInvitaciones(token, filtro), [token]);
  const leer = useCallback(async () => {
    setLectura({ tipo: 'cargando' });
    const [invitaciones, solicitudes] = await Promise.all([leerInvitaciones(consultar), todasLasPaginas(({ cursor }) => api.consultarSolicitudes(token, cursor ? { cursor } : {}))]);
    if (!sigueAca() || (!invitaciones.ok && sesionPerdida(invitaciones)) || sesionPerdida(solicitudes)) return;
    if (!invitaciones.ok) return setLectura({ tipo: 'falla', motivo: porQueNo(invitaciones) });
    if (!solicitudes.ok) return setLectura({ tipo: 'falla', motivo: porQueNo(solicitudes) });
    setLectura({
      tipo: 'lista',
      valor: { invitaciones: invitaciones.items, siguiente: invitaciones.siguiente, mas: 'quieto', solicitudes: lasQueMandaste(solicitudes.datos.data, identidadId), completas: solicitudes.datos.completa },
    });
  }, [token, identidadId, sesionPerdida, consultar, sigueAca]);
  useEffect(() => void leer(), [leer]);

  const verMas = async () => {
    if (lectura.tipo !== 'lista' || lectura.valor.siguiente === null || lectura.valor.mas === 'leyendo') return;
    const { valor } = lectura;
    setLectura({ tipo: 'lista', valor: { ...valor, mas: 'leyendo' } });
    const r = await leerMasInvitaciones(consultar, valor.invitaciones, valor.siguiente ?? {});
    if (!sigueAca() || (!r.ok && sesionPerdida(r))) return;
    setLectura({ tipo: 'lista', valor: r.ok ? { ...valor, invitaciones: r.items, siguiente: r.siguiente, mas: 'quieto' } : { ...valor, mas: 'falla' } });
  };
  return { lectura, releer: () => void leer(), verMas: () => void verMas() };
}
