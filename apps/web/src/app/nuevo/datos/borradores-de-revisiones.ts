'use client';

/**
 * Los borradores de las revisiones que se están escribiendo en esta pestaña, uno por persona y área, y cómo hablan con BE
 * (API-INF-02 a 04). La regla de cuándo se guarda y qué pasa con un choque está en `mesa/borrador.ts`.
 * - **Siguen vivos con la mesa cerrada:** lo que faltaba guardar se termina de guardar igual.
 * - **Nada queda en el navegador:** al salir de la sesión, o si entra otra cuenta, se olvidan.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useCambiosParaSalir } from '../../../components/salida-segura';
import { alSalirDeLaSesion } from '../../../lib/al-salir-de-la-sesion';
import { api, type Resultado } from '../../../lib/api';
import { mensajeDeFallo, esIncierto } from '../../../lib/intento';
import { BorradorDeUnaRevision, type DelServidor, type GuardadoEnBE, type Mandada, type NoSeGuardo } from '../personas/ficha/revisiones/mesa/borrador';
import { EN_EL_INFORME, hayAlgo, quedaSoloAca, type CuerpoDelRegistro, type LoEscrito } from '../personas/ficha/revisiones/mesa/reglas';
import type { AreaConRevision } from '../personas/ficha/revisiones/lectura';
import { registrarLaRevision } from './guardar-revisiones';
import type { DeQuien } from './revisiones';
import { estanteDeLaApi, porQueNo, useDelEstante, type PorQueNo } from './usar-estante';

export type Borrador = BorradorDeUnaRevision<PorQueNo>;

const abiertos = new Map<string, Borrador>();
const oyentes = new Set<() => void>();
const soltar = new Map<string, () => void>();
let vuelta = 0;
const avisar = (): void => {
  vuelta++;
  for (const f of oyentes) f();
};
const claveDe = (id: string, area: AreaConRevision): string => `${id}|${area}`;
const informe = estanteDeLaApi<boolean>(1);
function cerrar(clave: string): void {
  abiertos.get(clave)?.terminar();
  abiertos.delete(clave);
  soltar.get(clave)?.();
  soltar.delete(clave);
}
alSalirDeLaSesion(() => {
  for (const clave of [...abiertos.keys()]) cerrar(clave);
  informe.olvidar();
  avisar();
});

/**
 * Si el informe está prendido (API-INF-01): de eso depende dónde se guarda el borrador y qué se manda. Si no se pudo leer se dice y se
 * reintenta: darlo por apagado abriría una mesa en blanco arriba de un borrador que sí está.
 */
export function useElInforme({ token, sesionPerdida }: Pick<DeQuien, 'token' | 'sesionPerdida'>) {
  const leer = useCallback(async () => {
    const r = await api.disponibilidadDelInforme(token);
    if (sesionPerdida(r)) return null;
    return r.ok ? ({ tipo: 'lista', valor: r.datos.data.enabled } as const) : ({ tipo: 'falla', motivo: porQueNo(r) } as const);
  }, [token, sesionPerdida]);
  return useDelEstante<boolean, PorQueNo>(informe, 'prendido', leer, 'si-falta');
}

function porQueNoLoAcepta(r: Resultado<unknown>, motivo: PorQueNo): string {
  if (motivo === 'NO_ESTA' || motivo === 'SIN_AREA') return 'Puede haber cambiado tu permiso para ver esta área.';
  if (!r.ok && r.tipo === 'API' && r.codigo === 'REPORT_SIGNAL_OUTSIDE_PERIOD') return 'Algo de lo que marcaste queda afuera de las fechas de su gráfico: sacalo y marcalo de nuevo.';
  return 'BE no lo acepta como está: cambiá o sacá lo último que sumaste.';
}

function enBE({ token, sesionPerdida, id }: DeQuien, area: AreaConRevision): DelServidor<PorQueNo> {
  const donde = EN_EL_INFORME[area];
  const no = (r: Resultado<unknown>): NoSeGuardo<PorQueNo> => {
    if (sesionPerdida(r)) return { ok: false, porque: 'sesion' };
    if (esIncierto(r)) return { ok: false, porque: 'corte' };
    if (!r.ok && r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') return { ok: false, porque: 'choque' };
    const motivo = porQueNo(r);
    // Con muchas consultas seguidas o con BE caído, probar de nuevo sirve. Con lo demás, no.
    return { ok: false, porque: 'no', motivo, ...(motivo === 'LIMITE' || motivo === 'SERVICIO' ? {} : { rechazo: porQueNoLoAcepta(r, motivo) }) };
  };
  return {
    leer: async () => {
      const r = await api.leerBorradorDelInforme(token, id, donde);
      return r.ok ? { ok: true, valor: r.datos.data as GuardadoEnBE | null } : no(r);
    },
    guardar: async (cuerpo, version) => {
      const r = await api.guardarBorradorDelInforme(token, id, donde, { expectedVersion: version, ...cuerpo });
      return r.ok ? { ok: true, valor: r.datos.data as GuardadoEnBE | null } : no(r);
    },
    descartar: async (version) => {
      const r = await api.descartarBorradorDelInforme(token, id, donde, version);
      return r.ok ? { ok: true, valor: null } : no(r);
    },
  };
}

/** El borrador de esa persona y esa área. `conInforme` en falso, BE no lo guarda y queda en la pestaña. */
export function useBorrador(quien: DeQuien, area: AreaConRevision, conInforme: boolean, hoy: string, inicial: () => LoEscrito) {
  const clave = claveDe(quien.id, area);
  const borrador = useMemo(() => {
    const hay = abiertos.get(clave);
    if (hay) return hay;
    const nuevo: Borrador = new BorradorDeUnaRevision<PorQueNo>(conInforme ? enBE(quien, area) : null, () => hoy);
    abiertos.set(clave, nuevo);
    soltar.set(clave, nuevo.suscribir(avisar));
    return nuevo;
  }, [clave, conInforme, quien, area, hoy]);
  const foto = useSyncExternalStore(borrador.suscribir, borrador.ver, borrador.ver);
  const abrir = useCallback(() => void borrador.abrir(inicial), [borrador, inicial]);
  return { borrador, foto, abrir };
}

/** Manda la revisión. Al quedar registrada, su borrador se olvida: BE ya descartó el suyo. */
export async function mandarLaRevision(quien: DeQuien, area: AreaConRevision, cuerpo: CuerpoDelRegistro, intento: string): Promise<Mandada> {
  const r = await registrarLaRevision(quien.token, area, quien.id, cuerpo, `${claveDe(quien.id, area)}|${intento}`);
  if (quien.sesionPerdida(r)) return { como: 'sesion' };
  if (r.ok) return { como: 'registrada', id: r.datos.data.reviewId };
  return esIncierto(r) ? { como: 'en-duda' } : { como: 'no', texto: mensajeDeFallo(r) };
}
export function olvidarElBorrador(id: string, area: AreaConRevision): void {
  cerrar(claveDe(id, area));
  avisar();
}

/** Lo que falta guardar de esa persona, con la mesa abierta o cerrada: salir de la página lo guarda antes, y recargar pregunta. */
export function useBorradoresSinGuardar(id: string): void {
  const n = useSyncExternalStore(
    useCallback((f: () => void) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    }, []),
    () => vuelta,
    () => 0,
  );
  const suyos = useMemo(() => (n >= 0 ? [...abiertos].filter(([clave]) => clave.startsWith(`${id}|`)).map(([, b]) => b) : []), [id, n]);
  const pendientes = suyos.filter((b) => {
    const { como, escrito, registrando } = b.ver();
    return registrando !== 'no' || como === 'pendiente' || como === 'guardando' || como === 'no-se-pudo' || como === 'choque' || (como === 'aca' && escrito !== null && hayAlgo(escrito));
  });
  const enBase = pendientes.filter((b) => b.ver().como !== 'aca');
  useCambiosParaSalir(enBase.length > 0, 'la revisión', {
    sePuede: enBase.every((b) => b.ver().como !== 'choque' && b.ver().registrando === 'no'),
    ocupado: false,
    guardar: async () => (await Promise.all(enBase.map((b) => b.guardarYa()))).every(Boolean),
  });
  // Lo que queda en la pestaña sigue ahí al cambiar de página: solo se pierde al recargarla.
  const soloAca = pendientes.length > enBase.length || suyos.some((b) => {
    const { escrito } = b.ver();
    return escrito !== null && quedaSoloAca(escrito);
  });
  useEffect(() => {
    if (!soloAca) return;
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', alSalir);
    return () => window.removeEventListener('beforeunload', alSalir);
  }, [soloAca]);
}
