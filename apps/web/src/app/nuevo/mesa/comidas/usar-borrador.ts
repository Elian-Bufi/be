'use client';

/**
 * El borrador abierto: lo que se ve, lo que se hizo (para deshacer), y su guardado. Todo lo que cambia el plan pasa por `hacer`; nada
 * más escribe la estructura.
 * - **Se guarda solo** en la primera pausa (`lib/autoguardado.ts`), de a un guardado por vez. Lo que se cambia mientras uno viaja va en
 *   el siguiente.
 * - **Lo escrito no se pierde nunca:** ni con un corte, ni si el borrador cambió en otra pestaña, ni si ya no está. En los tres casos
 *   sigue en pantalla y se dice qué se puede hacer con eso.
 * - **Quien pide guardar y ya hay uno en viaje espera** y manda lo que haya quedado: es lo que necesita «salir», que no puede irse con
 *   lo último sin mandar.
 */
import type { DetalleDelFallo, VersionDePlan } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCambiosParaSalir } from '../../../../components/salida-segura';
import { api } from '../../../../lib/api';
import { useAutoguardado } from '../../../../lib/autoguardado';
import { horaDelDia } from '../../../../lib/formato';
import type { CuerpoDelGuardado } from '../../../pro/advisees/es-lo-que-mande';
import type { SesionPerdida } from '../../datos/usar-estante';
import { aEntrada, conLoCitadoPor, loQueNoDejaGuardarla, NADA_CITADO, porcionGuardada, type LoCitado, type Problema } from './borrador';
import { elegir, seguirLasElegidas, type Elegidas } from './elegidas';
import type { Estructura, LugarDeLaOpcion, Opcion } from './estructura';
import { citaOtroObjetivo, conSusIdentificadores, guardarElBorrador, llevaNuevos } from './guardado';
import { alGuardarse, anotar, deshacer, empezarLaHistoria, rehacer, type Historia } from './historia';

interface Estado {
  /** Lo último que confirmó BE. */
  readonly version: VersionDePlan;
  readonly historia: Historia;
  /** La estructura que ya está en BE: si es la de la pantalla, no hay nada que guardar. */
  readonly guardada: Estructura;
  /** Cuándo se vuelve a revisar, como está en la pantalla. */
  readonly proxima: string | null;
  readonly elegidas: Elegidas;
  readonly citado: LoCitado;
  readonly guardando: boolean;
  readonly guardadoA: string | null;
  readonly fallo: { readonly detalle: DetalleDelFallo; readonly problemas: readonly Problema[] } | null;
  /** Cambió en otra pestaña. `alla`: cómo quedó; `null` si no se pudo leer. */
  readonly choque: { readonly alla: VersionDePlan | null } | null;
  /** Ya no se puede guardar en él, y por qué. */
  readonly seFue: 'ya-no-esta' | 'ya-se-activo' | null;
}

const alAbrir = (v: VersionDePlan): Estado => {
  const estructura = aEntrada(v);
  return { version: v, historia: empezarLaHistoria(estructura), guardada: estructura, proxima: v.nextReviewAt, elegidas: {}, citado: conLoCitadoPor(NADA_CITADO, v), guardando: false, guardadoA: null, fallo: null, choque: null, seFue: null };
};

/** Si algo de la pantalla todavía no está en BE. */
const estaSucio = (e: Estado): boolean => e.historia.ahora !== e.guardada || e.proxima !== e.version.nextReviewAt;

export type BorradorAbierto = ReturnType<typeof useBorrador>;

export function useBorrador({
  token,
  inicial,
  objetivoVigente,
  sesionPerdida,
  enPausa,
}: {
  token: string;
  /** El borrador como se leyó al abrir. Si cambia, es otro: la pantalla se monta de nuevo. */
  inicial: VersionDePlan;
  /** El objetivo que rige hoy, para que el borrador cite ese; `null` mientras no se leyó. */
  objetivoVigente: string | null;
  sesionPerdida: SesionPerdida;
  /** Mientras se lo descarta, no se guarda solo. */
  enPausa: boolean;
}) {
  const [estado, setEstado] = useState(() => alAbrir(inicial));
  // Lo último, también para lo que está esperando una respuesta: el estado de React es el del dibujo en que se pidió.
  const ahora = useRef(estado);
  const cambiar = useCallback((c: Partial<Estado>) => {
    ahora.current = { ...ahora.current, ...c };
    setEstado(ahora.current);
  }, []);
  const objetivo = useRef(objetivoVigente);
  useEffect(() => {
    objetivo.current = objetivoVigente;
  });

  // ─── Cambiar ─────────────────────────────────────────────────────────────────────────────

  const poner = useCallback(
    (historia: Historia) => {
      const antes = ahora.current;
      cambiar({ historia, elegidas: seguirLasElegidas(antes.historia.ahora, historia.ahora, antes.elegidas) });
    },
    [cambiar],
  );
  /** Un cambio, con lo que se hizo dicho: es lo que después se ofrece deshacer. `seguido`: lo que se escribe en un mismo lugar es un paso. */
  const hacer = useCallback((que: string, f: (e: Estructura) => Estructura, seguido: string | null = null) => poner(anotar(ahora.current.historia, f(ahora.current.historia.ahora), que, seguido)), [poner]);
  /** Un paso atrás o adelante. Devuelve qué era, para decirlo; `null` si no hay más. */
  const volverUnPaso = useCallback(
    (hacia: 'atras' | 'adelante'): string | null => {
      const r = (hacia === 'atras' ? deshacer : rehacer)(ahora.current.historia);
      if (!r) return null;
      poner(r.historia);
      return r.que;
    },
    [poner],
  );
  const alElegir = useCallback((lugar: LugarDeLaOpcion) => cambiar({ elegidas: elegir(ahora.current.elegidas, lugar) }), [cambiar]);

  /** Lo que BE todavía no tiene: lo cambiado acá o, si no se tocó nada más, que el plan cite el objetivo que rige hoy. Sin eso no se activa. */
  const faltaGuardar = useCallback((e: Estado): boolean => estaSucio(e) || citaOtroObjetivo(e.version, objetivo.current), []);

  // ─── Guardar ─────────────────────────────────────────────────────────────────────────────

  const sinRespuesta = useRef<readonly CuerpoDelGuardado[]>([]);
  const enViaje = useRef<Promise<boolean> | null>(null);
  const informar = useRef<ReturnType<typeof useAutoguardado>['informar']>(() => {});

  const mandar = useCallback(async (): Promise<boolean> => {
    const { version, historia, proxima } = ahora.current;
    const mandada = historia.ahora;
    cambiar({ guardando: true });
    const fin = await guardarElBorrador({ base: version, estructura: mandada, proximaRevision: proxima, objetivoVigente: objetivo.current }, sinRespuesta.current, {
      guardar: (pedido) => api.guardarBorrador(token, version.planId, pedido),
      releer: () => api.consultarPlan(token, version.planId),
      sesionPerdida,
      hora: () => horaDelDia(new Date()),
    });
    sinRespuesta.current = fin.sinRespuesta;
    const { desenlace, acuses } = fin;
    const quedo = desenlace.tipo === 'guardado';
    const tocado = ahora.current.historia.ahora !== mandada;
    const ultima = acuses.at(-1);
    if (ultima) {
      const conNuevos = acuses.some((a) => llevaNuevos(a.mandada)) ? (e: Estructura) => conSusIdentificadores(e, acuses) : (e: Estructura) => e;
      const h = ahora.current.historia;
      // Sin nada tocado en el medio, vale lo que contestó BE: puede haber completado algo (la porción de una receta).
      const seVe = quedo && !tocado ? aEntrada(ultima.version) : conNuevos(h.ahora);
      cambiar({ version: ultima.version, historia: alGuardarse(h, seVe, conNuevos), citado: conLoCitadoPor(ahora.current.citado, ultima.version), ...(quedo && !tocado ? { guardada: seVe } : {}) });
    }
    if (desenlace.tipo === 'salir') return false;
    if (quedo) {
      cambiar({ guardando: false, fallo: null, guardadoA: horaDelDia(new Date()) });
      informar.current('GUARDADO');
      return true;
    }
    if (desenlace.tipo === 'fallo') {
      cambiar({ guardando: false, fallo: { detalle: desenlace.detalle, problemas: desenlace.problemas } });
      informar.current(desenlace.detalle.motivo, tocado);
    } else {
      cambiar({ guardando: false, fallo: null, ...(desenlace.tipo === 'cambio-en-otro-lado' ? { choque: { alla: desenlace.alla } } : { seFue: desenlace.tipo }) });
      informar.current('OTRO');
    }
    return false;
  }, [token, sesionPerdida, cambiar]);

  /** Guarda lo que haya. `true` solo si todo lo que se ve quedó en BE. */
  const guardar = useCallback(async (): Promise<boolean> => {
    // Con uno en viaje, primero su respuesta: trae la versión y los identificadores con los que se manda lo que sigue.
    if (enViaje.current) await enViaje.current;
    const e = ahora.current;
    if (!faltaGuardar(e)) return true;
    if (e.choque || e.seFue || loQueNoDejaGuardarla(e.historia.ahora).length > 0) return false;
    enViaje.current ??= mandar().finally(() => {
      enViaje.current = null;
    });
    await enViaje.current;
    return !faltaGuardar(ahora.current);
  }, [mandar, faltaGuardar]);

  const problemas = useMemo(() => loQueNoDejaGuardarla(estado.historia.ahora), [estado.historia.ahora]);
  const sucio = estaSucio(estado);
  const cambios = useMemo(() => [estado.historia.ahora, estado.proxima], [estado.historia.ahora, estado.proxima]);
  const trabado = estado.choque !== null || estado.seFue !== null;
  const automatico = useAutoguardado({ habilitado: sucio && problemas.length === 0 && !estado.guardando && !trabado && !enPausa, cambios, guardar: () => void guardar() });
  useEffect(() => {
    informar.current = automatico.informar;
  });
  useCambiosParaSalir(sucio, 'el plan en preparación', { sePuede: problemas.length === 0 && !trabado, ocupado: false, guardar });

  // ─── Si cambió en otro lado ──────────────────────────────────────────────────────────────

  const traer = useCallback(
    (alla: VersionDePlan, que: string) => {
      const a = ahora.current;
      const estructura = aEntrada(alla);
      sinRespuesta.current = [];
      cambiar({ version: alla, guardada: estructura, proxima: alla.nextReviewAt, choque: null, fallo: null, citado: conLoCitadoPor(a.citado, alla) });
      // Lo de acá queda un paso atrás: elegir lo de allá no lo pierde.
      poner(anotar(a.historia, estructura, que));
    },
    [cambiar, poner],
  );
  const quedarmeConLoDeAlla = useCallback(() => {
    const alla = ahora.current.choque?.alla;
    if (alla) traer(alla, 'trajiste lo de la otra pestaña');
  }, [traer]);
  /** Lo de acá se guarda encima de lo de allá, que queda un paso atrás. */
  const quedarmeConLoMio = useCallback(() => {
    const a = ahora.current;
    const alla = a.choque?.alla;
    if (!alla) return;
    const deAlla = aEntrada(alla);
    sinRespuesta.current = [];
    cambiar({ version: alla, guardada: deAlla, choque: null, fallo: null, citado: conLoCitadoPor(a.citado, alla), historia: { ahora: a.historia.ahora, atras: [...a.historia.atras, { estructura: deAlla, que: 'guardaste lo tuyo', seguido: null }], adelante: [] } });
    void guardar();
  }, [cambiar, guardar]);

  /**
   * Vuelve a leer el borrador: al volver a esta pestaña, o cuando hubo un choque y no se pudo ver qué hay del otro lado. Sin nada
   * pendiente acá, lo de allá se trae solo; con algo pendiente, se elige. `cambio`: si trajo algo distinto.
   */
  const releer = useCallback(async (): Promise<'cambio' | 'igual' | 'no-se-pudo'> => {
    if (enViaje.current || ahora.current.seFue) return 'igual';
    const { version } = ahora.current;
    const r = await api.consultarPlan(token, version.planId);
    if (sesionPerdida(r)) return 'igual';
    const e = ahora.current;
    // Mientras se leía se guardó algo desde acá: lo leído ya es viejo.
    if (enViaje.current || e.version !== version) return 'igual';
    if (!r.ok) {
      if (r.tipo !== 'API' || r.codigo !== 'RESOURCE_NOT_FOUND') return 'no-se-pudo';
      cambiar({ seFue: 'ya-no-esta', choque: null });
      return 'cambio';
    }
    const alla = r.datos.data;
    if (alla.state === 'ACTIVATED') {
      cambiar({ seFue: 'ya-se-activo', choque: null });
      return 'cambio';
    }
    if (alla.version === version.version) return 'igual';
    if (estaSucio(e)) {
      // Con algo mandado sin respuesta puede ser eso mismo: que lo diga el guardado, que sabe compararlo.
      if (sinRespuesta.current.length === 0) cambiar({ choque: { alla } });
      return 'igual';
    }
    traer(alla, 'llegó lo de la otra pestaña');
    return 'cambio';
  }, [token, sesionPerdida, cambiar, traer]);

  return {
    version: estado.version,
    estructura: estado.historia.ahora,
    /** Lo último, también si todavía no se dibujó: con una tecla apretada llegan varios cambios seguidos. */
    ver: useCallback((): Estructura => ahora.current.historia.ahora, []),
    elegidas: estado.elegidas,
    citado: estado.citado,
    hacer,
    volverUnPaso,
    /** Qué se desharía o se reharía; `null` si no hay nada. */
    seDeshace: estado.historia.atras.at(-1)?.que ?? null,
    seRehace: estado.historia.adelante[0]?.que ?? null,
    alElegir,
    proxima: estado.proxima,
    fijarProxima: useCallback((proxima: string | null) => cambiar({ proxima }), [cambiar]),
    /** Los nombres de lo que se acaba de sumar: hasta guardar, BE no los trajo con el plan. */
    citar: useCallback((c: Partial<LoCitado>) => cambiar({ citado: { nombres: { ...ahora.current.citado.nombres, ...c.nombres }, recetas: { ...ahora.current.citado.recetas, ...c.recetas } } }), [cambiar]),
    /** Los alimentos de una opción para editarlos; los de una receta sin tocar, los que armó BE. `null`: todavía no los armó. */
    susAlimentos: useCallback((o: Opcion): Opcion['items'] | null => {
      if (!o.recipeVersionId || o.items.length > 0) return o.items;
      const v = ahora.current.version;
      if (!porcionGuardada(v, o.optionId, o.recipeVersionId)) return null;
      return aEntrada(v).flatMap((d) => d.meals.flatMap((m) => m.options)).find((x) => x.optionId === o.optionId)?.items ?? null;
    }, []),
    guardar,
    sucio,
    porGuardar: sucio || citaOtroObjetivo(estado.version, objetivoVigente),
    guardando: estado.guardando,
    guardadoA: estado.guardadoA,
    problemas,
    fallo: estado.fallo,
    choque: estado.choque,
    seFue: estado.seFue,
    quedarmeConLoDeAlla,
    quedarmeConLoMio,
    releer,
  };
}
