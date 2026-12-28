'use client';

/**
 * El borrador abierto en la mesa: se cambia acá y se guarda solo. Es la lógica del editor anterior (`pro/…/training/editor.tsx`), con
 * sus mismos módulos:
 * - **Se guarda en la primera pausa** (`lib/autoguardado.ts`), si lo que hay se puede guardar. Ctrl S no espera la pausa.
 * - **De a un guardado por vez,** sobre la versión que se conoce. Lo que se escribe mientras viaja va en el siguiente.
 * - **Un corte no inventa un choque:** si se perdió la respuesta y después BE dice que la versión cambió, se lee lo guardado y se
 *   compara con lo que se mandó (`es-lo-que-mande.ts`). Si es lo mismo, se sigue desde ahí.
 * - **Si de verdad cambió en otra pestaña,** no se pisa: se trae cómo quedó del otro lado y se elige (`choque.tsx`).
 * - **Nada se da por guardado antes de que BE conteste.**
 */
import { detalleDelFallo, falloDeGuardado, type DetalleDelFallo } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCambiosParaSalir } from '../../../../components/salida-segura';
import type { Resultado } from '../../../../lib/api';
import { useAutoguardado } from '../../../../lib/autoguardado';
import { horaDelDia } from '../../../../lib/formato';
import { conLosIdentificadoresNuevos, cualMande, huellaDelGuardado, type CuerpoDelGuardado } from '../../../pro/advisees/es-lo-que-mande';
import { porQueNo, useSigueAca, type PorQueNo, type SesionPerdida } from '../../datos/usar-estante';
import { loQueImpideGuardar, loQueViaja, paraComparar, type Bloques, type Citados, type Estado, type LoQueViaja } from './borrador';
import type { Cambio } from './cambios';
import type { Deposito, Guardado } from './deposito';
import { anotar, conCadaEstado, deshacer, rehacer, SIN_HISTORIA, type Historia, type Lugar, type Vuelta } from './historia';

export type Lectura = { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly motivo: PorQueNo } | { readonly tipo: 'lista' };

export interface ComoSeCambia {
  /** Lo que se escribe seguido en un mismo campo es un solo paso: la clave dice cuál es. */
  readonly junta?: string;
  /** Qué se hizo, para decirlo al deshacerlo: «Quitaste «Piernas»». */
  readonly que?: string;
}
/** Un cambio devuelve cómo queda todo y, si lleva a otro lado, qué se mira después. */
export type Hacer = (e: Estado) => Estado | Cambio;

export interface Borrador {
  readonly guardado: Guardado;
  readonly estado: Estado;
  readonly citados: Citados;
  readonly cambiar: (f: Hacer, como?: ComoSeCambia) => void;
  /** Los ejercicios que se suman: cuál del catálogo es cada versión y cómo se llama. */
  readonly citar: (nuevos: Citados) => void;
  /** Devuelven qué se deshizo; `null`, si no había nada. */
  readonly deshacer: () => { readonly que: string | null } | null;
  readonly rehacer: () => { readonly que: string | null } | null;
  readonly sePuedeDeshacer: boolean;
  readonly sePuedeRehacer: boolean;
  // ── El guardado ──
  readonly sucio: boolean;
  readonly guardando: boolean;
  readonly fallo: DetalleDelFallo | null;
  readonly guardadoA: string | null;
  /** Lo que no deja guardar, con su lugar. Vacío: se guarda solo. */
  readonly impide: ReturnType<typeof loQueImpideGuardar>;
  /** `true` si quedó guardado todo lo que se veía. */
  readonly guardarYa: () => Promise<boolean>;
  /** Cambió en otra pestaña. `delOtroLado`: cómo quedó, si se pudo leer. */
  readonly choque: { readonly delOtroLado: Guardado | null } | null;
  readonly quedarmeConLoMio: () => void;
  /** Reemplaza lo de esta pantalla. Si todavía no se pudo leer cómo quedó, solo lo vuelve a leer. */
  readonly traerLoDelOtroLado: () => void;
  /** Ya no está: se reemplazó, se descartó o se activó en otra pestaña. */
  readonly yaNoEsta: boolean;
}

export interface DondeSeEdita {
  readonly sesionPerdida: SesionPerdida;
  /** Qué se está mirando de esta estructura. */
  readonly lugar: (b: Bloques) => Lugar;
  readonly mirar: (l: Lugar) => void;
  /** Con un acto abierto (descartar, activar) el guardado solo espera. */
  readonly pausado?: boolean;
}

export function useBorrador(deposito: Deposito, { sesionPerdida, lugar, mirar, pausado = false }: DondeSeEdita): { readonly lectura: Lectura; readonly releer: () => void; readonly borrador: Borrador | null } {
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  const [guardado, setGuardado] = useState<Guardado | null>(null);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [citados, setCitados] = useState<Citados>({});
  const [historia, setHistoria] = useState<Historia<Estado>>(SIN_HISTORIA);
  const [ediciones, setEdiciones] = useState(0);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<DetalleDelFallo | null>(null);
  const [guardadoA, setGuardadoA] = useState<string | null>(null);
  const [choque, setChoque] = useState<Borrador['choque']>(null);
  const [yaNoEsta, setYaNoEsta] = useState(false);
  const sigueAca = useSigueAca();

  // Lo de ahora mismo: dos cambios en el mismo gesto, o un guardado que vuelve, no pueden partir de lo que se dibujó antes.
  const ahora = useRef({ guardado, estado, historia, ediciones, lugar, enViaje: false, sinRespuesta: [] as readonly CuerpoDelGuardado[] });
  ahora.current.lugar = lugar;
  const ponerEstado = useCallback((e: Estado) => {
    ahora.current.estado = e;
    setEstado(e);
  }, []);
  const ponerGuardado = useCallback((g: Guardado) => {
    ahora.current.guardado = g;
    setGuardado(g);
    if (g.releido) setCitados((c) => ({ ...c, ...g.citados }));
  }, []);
  const ponerHistoria = useCallback((h: Historia<Estado>) => {
    ahora.current.historia = h;
    setHistoria(h);
  }, []);
  const seEdito = useCallback(() => {
    ahora.current.ediciones += 1;
    setEdiciones(ahora.current.ediciones);
    setSucio(true);
  }, []);

  // ─── Leer ───────────────────────────────────────────────────────────────────────────────────
  const adoptar = useCallback(
    (g: Guardado) => {
      ahora.current.sinRespuesta = [];
      ponerGuardado(g);
      ponerEstado(g.estado);
      ponerHistoria(SIN_HISTORIA);
      setSucio(false);
      setFallo(null);
      setChoque(null);
      setYaNoEsta(false);
    },
    [ponerGuardado, ponerEstado, ponerHistoria],
  );
  const leer = useCallback(async () => {
    setLectura({ tipo: 'cargando' });
    const r = await deposito.leer();
    if (!sigueAca() || sesionPerdida(r)) return;
    if (!r.ok) return setLectura({ tipo: 'falla', motivo: porQueNo(r) });
    adoptar(r.datos);
    setLectura({ tipo: 'lista' });
  }, [deposito, sesionPerdida, sigueAca, adoptar]);
  const deQuien = useRef<Deposito | null>(null);
  useEffect(() => {
    // Una vez por borrador: en desarrollo, el efecto corre dos veces y la lectura de una persona queda registrada.
    if (deQuien.current === deposito) return;
    deQuien.current = deposito;
    void leer();
  }, [deposito, leer]);

  // ─── Cambiar, deshacer y rehacer ────────────────────────────────────────────────────────────
  const cambiar = useCallback(
    (f: Hacer, como: ComoSeCambia = {}) => {
      const antes = ahora.current.estado;
      if (!antes) return;
      const r = f(antes);
      const { estado: despues, lugar: hasta } = 'lugar' in r ? r : { estado: r, lugar: null };
      if (despues === antes) return;
      const desde = ahora.current.lugar(antes.bloques);
      ponerHistoria(anotar(ahora.current.historia, { estado: antes, desde, hasta: hasta ?? desde, junta: como.junta ?? null, momento: Date.now(), que: como.que ?? null }));
      ponerEstado(despues);
      seEdito();
      if (hasta) mirar(hasta);
    },
    [ponerEstado, ponerHistoria, seEdito, mirar],
  );
  const volver = useCallback(
    (paso: (h: Historia<Estado>, e: Estado) => Vuelta<Estado> | null) => {
      const { estado: e, historia: h } = ahora.current;
      const v = e ? paso(h, e) : null;
      if (!v) return null;
      ponerHistoria(v.historia);
      ponerEstado(v.estado);
      seEdito();
      mirar(v.lugar);
      return { que: v.que };
    },
    [ponerEstado, ponerHistoria, seEdito, mirar],
  );

  // ─── Guardar ────────────────────────────────────────────────────────────────────────────────
  const impide = useMemo(() => (estado ? loQueImpideGuardar(estado.bloques) : []), [estado]);
  // El planificador nace más abajo, y el guardado le cuenta cómo le fue.
  const informar = useRef<ReturnType<typeof useAutoguardado>['informar']>(() => undefined);

  /** Quedó guardado `lo` y BE lo tiene como `g`: los identificadores que puso valen también para lo que se escribió después. */
  const quedo = useCallback(
    (g: Guardado, lo: LoQueViaja, edicionesAlEnviar: number): boolean => {
      ahora.current.sinRespuesta = [];
      ponerGuardado(g);
      setFallo(null);
      setChoque(null);
      setGuardadoA(horaDelDia(new Date()));
      informar.current('GUARDADO');
      const alDia = ahora.current.ediciones === edicionesAlEnviar;
      if (g.releido) {
        const conIds = (e: Estado): Estado => ({ ...e, bloques: conLosIdentificadoresNuevos(e.bloques, lo.bloques, g.estado.bloques) });
        ponerHistoria(conCadaEstado(ahora.current.historia, conIds));
        ponerEstado(alDia ? g.estado : conIds(ahora.current.estado!));
      }
      if (alDia) setSucio(false);
      return alDia;
    },
    [ponerEstado, ponerGuardado, ponerHistoria],
  );

  const guardar = useCallback(async (): Promise<boolean> => {
    const { guardado: base, estado: e } = ahora.current;
    if (!base || !e || ahora.current.enViaje || loQueImpideGuardar(e.bloques).length > 0) return false;
    ahora.current.enViaje = true;
    setGuardando(true);
    const perdida = (r: Resultado<unknown>) => !sigueAca() || sesionPerdida(r);
    try {
      let sobre = base;
      let lo = loQueViaja(e);
      const edicionesAlEnviar = ahora.current.ediciones;
      // Como mucho dos vueltas: la segunda, si lo guardado resultó ser de esta pantalla y se había escrito algo después.
      for (let vuelta = 0; ; vuelta += 1) {
        const r = await deposito.guardar(sobre, lo);
        if (perdida(r)) return false;
        if (r.ok) return quedo(r.datos, lo, edicionesAlEnviar);
        // Descartado, o activado en otra pestaña: reintentar no lo guardaría nunca.
        if (r.tipo === 'API' && (r.codigo === 'RESOURCE_NOT_FOUND' || r.codigo === 'PLAN_NOT_EDITABLE')) {
          setYaNoEsta(true);
          informar.current('OTRO');
          return false;
        }
        const cuerpo = paraComparar(lo, deposito.objetivoAlGuardar(sobre));
        if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
          const actual = await deposito.leer();
          if (perdida(actual)) return false;
          const mandados = ahora.current.sinRespuesta;
          if (!actual.ok && mandados.length > 0) {
            // Tampoco se pudo leer: no se sabe qué quedó. No es un choque; el próximo intento vuelve a preguntar.
            setFallo({ ...detalleDelFallo(actual, horaDelDia(new Date())), motivo: 'SIN_RESPUESTA' });
            informar.current('SIN_RESPUESTA');
            return false;
          }
          const cual = actual.ok ? cualMande(paraComparar(loQueViaja(actual.datos.estado), actual.datos.objetivo), mandados) : -1;
          if (actual.ok && cual >= 0) {
            const mandado = mandados[cual]!;
            if (vuelta > 0 || huellaDelGuardado(cuerpo) === huellaDelGuardado(mandado)) return quedo(actual.datos, lo, edicionesAlEnviar);
            ahora.current.sinRespuesta = [];
            sobre = actual.datos;
            ponerGuardado(sobre);
            lo = { ...lo, bloques: conLosIdentificadoresNuevos(lo.bloques, mandado.estructura, sobre.estado.bloques) };
            continue;
          }
          setChoque({ delOtroLado: actual.ok ? actual.datos : null });
          informar.current('OTRO');
          return false;
        }
        const motivo = falloDeGuardado(r);
        if (motivo === 'SIN_RESPUESTA') ahora.current.sinRespuesta = [...ahora.current.sinRespuesta, cuerpo];
        setFallo(detalleDelFallo(r, horaDelDia(new Date())));
        informar.current(motivo, ahora.current.ediciones !== edicionesAlEnviar);
        return false;
      }
    } finally {
      ahora.current.enViaje = false;
      if (sigueAca()) setGuardando(false);
    }
  }, [deposito, sesionPerdida, sigueAca, quedo, ponerGuardado]);

  /** El choque se supo y la lectura falló: se vuelve a probar sin tocar lo de esta pantalla. */
  const verElOtroLado = useCallback(async () => {
    const r = await deposito.leer();
    if (sigueAca() && !sesionPerdida(r) && r.ok) setChoque({ delOtroLado: r.datos });
  }, [deposito, sesionPerdida, sigueAca]);

  const puedeGuardar = impide.length === 0 && !choque && !yaNoEsta;
  const planificador = useAutoguardado({ habilitado: sucio && puedeGuardar && !guardando && !pausado, cambios: ediciones, guardar: () => void guardar() });
  informar.current = planificador.informar;
  useCambiosParaSalir(sucio, deposito.que, { sePuede: puedeGuardar, ocupado: guardando, guardar });

  // Ctrl S guarda sin esperar la pausa. El navegador no abre su cuadro de «Guardar página», haya o no algo para guardar.
  useEffect(() => {
    const alTeclear = (ev: KeyboardEvent) => {
      if (ev.defaultPrevented || !(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey || ev.key.toLowerCase() !== 's') return;
      ev.preventDefault();
      if (sucio && puedeGuardar) void guardar();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [guardar, sucio, puedeGuardar]);

  const borrador = useMemo<Borrador | null>(
    () =>
      guardado && estado && lectura.tipo === 'lista'
        ? {
            guardado,
            estado,
            citados,
            cambiar,
            citar: (nuevos) => setCitados((c) => ({ ...c, ...nuevos })),
            deshacer: () => volver(deshacer),
            rehacer: () => volver(rehacer),
            sePuedeDeshacer: historia.atras.length > 0,
            sePuedeRehacer: historia.adelante.length > 0,
            sucio,
            guardando,
            fallo,
            guardadoA,
            impide,
            guardarYa: guardar,
            choque,
            quedarmeConLoMio: () => {
              if (!choque?.delOtroLado) return;
              // Se escribe sobre lo del otro lado, ya sabiendo qué se reemplaza.
              ponerGuardado(choque.delOtroLado);
              setChoque(null);
              setSucio(true);
              void guardar();
            },
            traerLoDelOtroLado: () => (choque?.delOtroLado ? adoptar(choque.delOtroLado) : void verElOtroLado()),
            yaNoEsta,
          }
        : null,
    [guardado, estado, citados, lectura, cambiar, volver, historia, sucio, guardando, fallo, guardadoA, impide, guardar, choque, yaNoEsta, ponerGuardado, adoptar, verElOtroLado],
  );
  return { lectura, releer: () => void leer(), borrador };
}
