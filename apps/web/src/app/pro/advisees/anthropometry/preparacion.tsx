'use client';

/**
 * La carga de una toma: «Toma en preparación» (B10-07; API-ANT-07/08/09/10/11). Es donde se captura, y donde el legajo
 * pone la frontera:
 * - lo que se guarda acá **no es historia**: no alimenta la evolución ni figura como última toma registrada
 *   (REG-06-215). La pantalla lo dice, no lo deja implícito;
 * - **registrar es un acto aparte de guardar** (REG-06-214 inciso 4), con su propia confirmación que explica que
 *   después no se edita;
 * - cada medición declara protocolo, unidad de origen y cómo se obtuvo: medido, reportado o importado. La **clase**
 *   del dato se deriva del origen, no la elige quien carga (04:1090).
 *
 * Qué se mide lo declara el protocolo elegido (B10-07 §18). La pantalla sigue la maqueta 23 (WP-ESCRITORIO-AREAS, parte
 * 9): arriba, el título con la cuenta, el estado del guardado y los dos actos; a la izquierda, **la figura de Dirección
 * con cada campo unido a su sitio** (`figura-de-la-carga.tsx`), de a una familia —perímetros o pliegues— y con la figura
 * de hombre o de mujer, que no son un dato y no se guardan; a la derecha, los datos de la toma y lo que el protocolo
 * declara sin sitio en la figura (masa y estatura, diámetros…), más lo de fuera del protocolo, como antes.
 * Los contratos de WP-05 no cambian: la pantalla cambia dónde se escribe el valor, no qué se manda.
 */
import {
  COPY_ANTROPOMETRIA,
  COPY_GUARDADO,
  edadPropuesta,
  ETIQUETA_DE_FAMILIA,
  ETIQUETA_DE_ORIGEN,
  FAMILIA_DE_METRICA,
  leerProgramas,
  leerNumero,
  medicionesDelPrograma,
  medicionesPedidas,
  metricasDeLaToma,
  metricasDelProtocolo,
  metricasPorFamilia,
  motivoDeNumeroIlegible,
  otrasMediciones,
  programasDeLasMetricas,
  PROGRAMAS_DE_RESULTADO,
  PAQUETES_DE_MEDICION,
  nombreDeMetrica,
  cuentaDelPaquete,
  eleccionDelPaquete,
  paqueteDeLaEleccion,
  CLAVE_DEL_FRACCIONAMIENTO,
  resultadoDelMetodo,
  valoresParaLaCadena,
  repartirEnElProtocolo,
  todasLasPaginas,
  type Especificacion,
  type MedicionEscrita,
  type MetodoApi,
  type MetricaDelProtocolo,
  type SexoDeLaLamina,
} from '@be/domain';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AvisoFlotante } from '../../../../components/ayuda';
import { DialogoDeConfirmacion } from '../../../../components/dialogo';
import { EnPartes, conNumerosPegados } from '../../../../components/en-partes';
import { Aviso, Campo } from '../../../../components/formulario';
import { Icono } from '../../../../components/icono';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../../lib/api';
import { ClavesPorPedido } from '../../../../lib/clave-de-intento';
import { diaDelAnioEnCurso, fecha, numeroEnCampo } from '../../../../lib/formato';
import { mensajeDeFallo, useClaveDeIntento } from '../../../../lib/intento';
import { useCambiosSinGuardar } from '../marco-del-area';
import { EstadoDeLectura, useAntropometria } from './antropometria';
import { clavesConSitio, clavesDeLaFamilia, type FamiliaDeLaCarga } from './composicion-de-la-carga';
import { EleccionDeMetodos } from './eleccion-de-metodos';
import { cuantoAlcanza, EleccionDelMetodo, LoQueVasAObtener } from './metodo-de-la-toma';
import { CampoDeMedicion, FiguraDeLaCarga, idDelValor, type CampoDeLaCarga } from './figura-de-la-carga';
import { guardarEnLaHistoria, metodosParaGuardar } from './guardar-en-la-historia';
import { esFechaFutura, FECHA_DE_TOMA_FUTURA, motivoDelRechazo } from './rechazos-de-antropometria';

/** El aviso de la toma. Un error de validación lista los campos que corregir, con un enlace a cada uno. */
type AvisoDeLaToma = { tipo: 'exito' | 'error' | 'info'; texto: string; campos?: readonly { id: string; texto: string }[]; vez?: number };

type Borrador = {
  evaluationId: string;
  version: string;
  context: string | null;
  recordedAt: string;
  /** El momento de la toma: lo trae la toma aunque todavía no tenga mediciones. */
  occurredAt?: string;
  measurements: {
    measurementId: string;
    metric: string;
    magnitude: { value: number; unit: string };
    dataClass: string;
    origin: string;
    occurredAt: string;
    recordedAt: string;
    protocol: { protocolVersionId: string };
  }[];
};

/**
 * Cuándo se guardó el borrador por última vez, con lo que dice la API y nunca con la hora de la pantalla. Cada guardado
 * reescribe las mediciones (API-ANT-10), así que la registrada más recientemente es la del último guardado. Sin
 * mediciones, lo único que se sabe es cuándo se abrió. Una hora inventada sería presentar como guardado lo que no
 * consta (B10-07 §8.1).
 */
function ultimoGuardado(b: Borrador): { guardado: boolean; momento: string } {
  const masReciente = b.measurements.map((m) => m.recordedAt).sort().at(-1);
  return masReciente ? { guardado: true, momento: masReciente } : { guardado: false, momento: b.recordedAt };
}

/** Una medición que el protocolo no declara: se carga libre, como en WP-05. */
interface FilaLibre {
  readonly clave: string;
  metric: string;
  value: string;
  unit: string;
}

/** El valor escrito para una métrica del protocolo, tal como lo lee una persona, y su unidad de origen. */
interface Escrito {
  valor: string;
  unidad: string;
}

/** ISO → `YYYY-MM-DDTHH:mm` en hora local, que es lo que entiende `datetime-local`. */
const paraElCampo = (iso: string): string => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const filaNueva = (): FilaLibre => ({ clave: `m-${Math.random().toString(36).slice(2, 9)}`, metric: '', value: '', unit: '' });

/** Una medición escrita para repartir entre los campos y lo de fuera del protocolo; `fila` es la clave de su fila. */
type MedicionConFila = MedicionEscrita & { readonly fila: string };
const deLaFila = (f: FilaLibre): MedicionConFila => ({ fila: f.clave, metrica: f.metric, valor: f.value, unidad: f.unit });
const aLaFila = (m: MedicionConFila): FilaLibre => ({ clave: m.fila, metric: m.metrica, value: m.valor, unit: m.unidad });
const aLosCampos = (enSuCampo: Map<string, MedicionConFila>): Record<string, Escrito> =>
  Object.fromEntries([...enSuCampo].map(([clave, m]) => [clave, { valor: m.valor, unidad: m.unidad.trim() }]));

/** Lo que la pantalla tiene escrito, para saber si hay cambios sin guardar: se compara con lo que dice el borrador. */
interface LoEscrito {
  readonly momento: string;
  readonly protocolo: string;
  readonly origen: string;
  readonly contexto: string;
  readonly escritos: Readonly<Record<string, Escrito>>;
  readonly libres: readonly FilaLibre[];
}
const firma = (x: LoEscrito): string =>
  JSON.stringify([
    x.momento,
    x.protocolo,
    x.origen,
    x.contexto.trim(),
    Object.entries(x.escritos)
      .filter(([, e]) => e.valor.trim() !== '')
      .map(([clave, e]) => [clave, e.valor.trim(), e.unidad])
      .sort(),
    x.libres.map((f) => [f.metric.trim(), f.value.trim(), f.unit.trim()]),
  ]);

/**
 * Todo lo que la toma puede guardar en un campo: lo que declara el protocolo y, después, las demás mediciones del catálogo
 * de BE (las de Kerr que el perfil completo no tiene, DL-190 AK-D03), con su nombre, su familia y su unidad. Qué se ve lo
 * deciden los métodos elegidos (RP-18); esto dice dónde va cada valor escrito, para que nada caiga en la carga libre.
 */
const universoDe = (delProtocolo: readonly MetricaDelProtocolo[]): MetricaDelProtocolo[] =>
  metricasDeLaToma(delProtocolo, [...new Set([...delProtocolo.map((m) => m.clave), ...Object.keys(FAMILIA_DE_METRICA)])]);

/** Los métodos del catálogo y los de la última toma del profesional (API-MTH-01, API-MHA-01). Sin ellos, se ve todo el protocolo. */
interface MetodosDeLaCarga {
  readonly metodos: readonly MetodoApi[] | null;
  readonly habituales: readonly string[];
}

/**
 * La edad de la última toma registrada y su fecha civil, para proponer la de esta (crítica externa del 2026-12-07). BE no
 * guarda la fecha de nacimiento: sin una edad en la toma anterior, no se propone nada. Se lee una sola vez, recién cuando
 * la toma pide la edad y todavía no la tiene; si la lectura falla, tampoco se propone (no es un error de la pantalla).
 */
function useEdadDeLaTomaAnterior(hacePropuesta: boolean): { readonly edad: number; readonly fecha: string } | null {
  const { token, asesoradoId, sesionPerdida } = useAntropometria();
  const [anterior, setAnterior] = useState<{ readonly edad: number; readonly fecha: string } | null>(null);
  const pedida = useRef(false);
  useEffect(() => {
    if (!hacePropuesta || pedida.current) return;
    pedida.current = true;
    void (async () => {
      const tomas = await todasLasPaginas((f) => api.listarEvaluacionesAntropometricas(token, asesoradoId, f));
      if (sesionPerdida(tomas) || !tomas.ok) return;
      // La anterior es la última registrada; si no midió la edad, no se busca más atrás ni se propone nada.
      const ultima = tomas.datos.data.filter((t) => t.state === 'REGISTERED').sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))[0];
      if (!ultima || !ultima.summary.metrics.includes('edad')) return;
      const detalle = await api.consultarEvaluacionAntropometrica(token, ultima.evaluationId);
      if (sesionPerdida(detalle) || !detalle.ok) return;
      // La vigente (una corregida vale con su corrección; una anulada no vale), en años. Su día, en la misma hora local que
      // el momento de esta toma (el campo datetime-local): así los años completos se cuentan entre dos fechas comparables.
      const edad = valoresParaLaCadena(detalle.datos.data.measurements).valores.edad;
      if (typeof edad === 'number') setAnterior({ edad, fecha: paraElCampo(detalle.datos.data.occurredAt).slice(0, 10) });
    })();
  }, [hacePropuesta, token, asesoradoId, sesionPerdida]);
  return anterior;
}

/** @param vuelta el enlace a «Tomas»: mientras se lee va arriba; con la toma a la vista, en su cabecera (maqueta 23). */
export function VistaDePreparacion({ vuelta }: { vuelta: ReactNode }) {
  const { token, asesoradoId, sesionPerdida, irA, avisarEnTomas } = useAntropometria();
  const [r, setR] = useState<Resultado<{ borrador: Borrador | null; especificaciones: Especificacion[] } & MetodosDeLaCarga> | null>(null);
  const [aviso, setAviso] = useState<AvisoDeLaToma | null>(null);

  const cargar = useCallback(async () => {
    setR(null);
    const [borradores, especificaciones, metodos, habituales] = await Promise.all([
      api.listarBorradoresAntropometricos(token, asesoradoId),
      api.listarEspecificaciones(token, { kind: 'PROTOCOL' }),
      todasLasPaginas((f) => api.listarMetodos(token, f)),
      api.metodosHabituales(token),
    ]);
    if (sesionPerdida(borradores) || sesionPerdida(especificaciones)) return;
    if (!borradores.ok) return setR(borradores as Resultado<never>);
    if (!especificaciones.ok) return setR(especificaciones as Resultado<never>);
    // RP-18: si los métodos no se leen, la carga sigue, con el protocolo entero, como antes de poder elegir.
    const deLaCarga: MetodosDeLaCarga = { metodos: metodos.ok ? metodos.datos.data : null, habituales: habituales.ok ? habituales.datos.data.methodIds : [] };
    const resumen = borradores.datos.data[0];
    if (!resumen) return setR({ ok: true, datos: { borrador: null, especificaciones: especificaciones.datos.data, ...deLaCarga } });
    // El borrador se lee en su propia colección (API-ANT-09): la de las registradas no lo devuelve (09v16:1718).
    const completo = await api.consultarBorradorAntropometrico(token, resumen.evaluationId);
    if (sesionPerdida(completo)) return;
    if (!completo.ok) return setR(completo as Resultado<never>);
    setR({ ok: true, datos: { borrador: completo.datos.data as Borrador, especificaciones: especificaciones.datos.data, ...deLaCarga } });
  }, [token, asesoradoId, sesionPerdida]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <>
      {r?.ok ? null : <p className="vuelta-a-la-seccion">{vuelta}</p>}
      <EstadoDeLectura r={r} onReintentar={cargar}>
      {r?.ok ? (
        <Preparacion
          vuelta={vuelta}
          borrador={r.datos.borrador}
          especificaciones={r.datos.especificaciones}
          metodos={r.datos.metodos}
          habituales={r.datos.habituales}
          aviso={aviso}
          onAviso={setAviso}
          onCambio={cargar}
          onRegistrada={(evaluationId, { texto, extra }) => {
            // El aviso se dice en «Tomas», adonde se vuelve con la toma recién registrada abierta: dicho acá, esta vista se
            // desmontaba antes de que llegara a verse. DL-200: la toma se abre con los métodos elegidos y las ecuaciones de la
            // figura, para que el resumen sea el del método con que se midió.
            avisarEnTomas(texto);
            irA('evaluaciones', evaluationId, extra);
          }}
        />
      ) : null}
      </EstadoDeLectura>
    </>
  );
}

function Preparacion({
  vuelta,
  borrador,
  especificaciones,
  metodos,
  habituales,
  aviso,
  onAviso,
  onCambio,
  onRegistrada,
}: {
  vuelta: ReactNode;
  borrador: Borrador | null;
  especificaciones: Especificacion[];
  metodos: readonly MetodoApi[] | null;
  habituales: readonly string[];
  aviso: AvisoDeLaToma | null;
  onAviso: (a: AvisoDeLaToma | null) => void;
  onCambio: () => Promise<void>;
  onRegistrada: (evaluationId: string, despues: { readonly texto: string; readonly extra: Readonly<Record<string, string>> }) => void;
}) {
  const { token, asesoradoId, sesionPerdida, accesoRetirado, parametros, ir } = useAntropometria();
  const intento = useClaveDeIntento();
  // DL-200: las claves de guardar en la historia, una por método, aparte de la del registro de la toma.
  const clavesDeGuardar = useRef<ClavesPorPedido | null>(null);
  const protocoloPorDefecto = especificaciones[0]?.versionId ?? '';
  const [escritos, setEscritos] = useState<Record<string, Escrito>>({});
  const [libres, setLibres] = useState<FilaLibre[]>([]);
  const [contexto, setContexto] = useState('');
  /**
   * El momento de la toma y la especificación son de la **toma**: una evaluación es una toma, con su protocolo y su
   * origen (09v11 §6). Son de la toma, no del guardado: si cada «Guardar» los reescribiera, la serie se correría sola y
   * la evolución mostraría un día que no fue (REG-06-152).
   */
  const [momento, setMomento] = useState(paraElCampo(new Date().toISOString()));
  const [protocolo, setProtocolo] = useState('');
  const [origen, setOrigen] = useState<'DIRECT_CAPTURE' | 'SELF_REPORTED'>('DIRECT_CAPTURE');
  const [enviando, setEnviando] = useState(false);
  // El último intento de guardar falló: lo escrito sigue en pantalla, y la línea de estado lo dice.
  const [falloAlGuardar, setFalloAlGuardar] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [activa, setActiva] = useState<string | null>(null);
  // Si la figura quedó en lista (con menos de 832 px no entra): lo dice `FiguraDeLaCarga`, que es la que mide.
  const [figuraEnLista, setFiguraEnLista] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  /** Lo que dice el borrador leído, en la forma de lo escrito: con eso se sabe si hay cambios sin guardar. */
  const [guardadoComo, setGuardadoComo] = useState<string | null>(null);
  const momentoActual = useRef(momento);
  momentoActual.current = momento;

  /** Las métricas que declara el protocolo elegido (B10-07 §18). */
  const delProtocolo = useMemo(() => metricasDelProtocolo(especificaciones.find((e) => e.versionId === protocolo)?.content), [especificaciones, protocolo]);
  /** Todo lo que la toma puede guardar en un campo: el protocolo y el resto del catálogo de mediciones de BE (DL-190). */
  const universo = useMemo(() => universoDe(delProtocolo), [delProtocolo]);

  useEffect(() => {
    setProtocolo((p) => p || protocoloPorDefecto);
    if (!borrador) {
      setEscritos({});
      setLibres([]);
      setGuardadoComo(null);
      return;
    }
    const primera = borrador.measurements[0];
    const protocoloDelBorrador = primera?.protocol?.protocolVersionId ?? protocoloPorDefecto;
    // El momento es el de la toma, también sin mediciones (antes se perdía: se reconstruía desde la primera medición).
    const momentoDelBorrador = primera ? paraElCampo(primera.occurredAt) : borrador.occurredAt ? paraElCampo(borrador.occurredAt) : momentoActual.current;
    const origenDelBorrador = primera?.origin === 'SELF_REPORTED' ? 'SELF_REPORTED' : 'DIRECT_CAPTURE';
    // Lo que el protocolo del borrador declara, en una unidad que admite, va a su campo; lo demás, fuera del protocolo.
    // El valor se muestra como lo lee una persona, con coma decimal; `leerNumero` lo vuelve a aceptar (DL-091 punto 4).
    const { enSuCampo, fuera } = repartirEnElProtocolo(
      borrador.measurements.map((m): MedicionConFila => ({ fila: m.measurementId, metrica: m.metric, valor: numeroEnCampo(m.magnitude.value), unidad: m.magnitude.unit })),
      universoDe(metricasDelProtocolo(especificaciones.find((e) => e.versionId === protocoloDelBorrador)?.content)),
    );
    const enLosCampos = aLosCampos(enSuCampo);
    const deFuera = fuera.map(aLaFila);
    setContexto(borrador.context ?? '');
    setMomento(momentoDelBorrador);
    setProtocolo(protocoloDelBorrador);
    if (primera) setOrigen(origenDelBorrador);
    setEscritos(enLosCampos);
    setLibres(deFuera);
    setGuardadoComo(
      firma({ momento: momentoDelBorrador, protocolo: protocoloDelBorrador, origen: primera ? origenDelBorrador : 'DIRECT_CAPTURE', contexto: borrador.context ?? '', escritos: enLosCampos, libres: deFuera }),
    );
  }, [borrador, protocoloPorDefecto, especificaciones]);

  const escritoDe = useCallback((m: MetricaDelProtocolo): Escrito => escritos[m.clave] ?? { valor: '', unidad: m.unidades[0]! }, [escritos]);
  const conDato = new Set(universo.filter((m) => leerNumero(escritoDe(m).valor) !== null).map((m) => m.clave));

  // ── RP-18 y DL-200: qué métodos se eligieron y, con eso, qué mide la toma ──────────────────────────────────────────
  // Viven en la dirección (`metodos=`, `sueltas=`), como la figura y la familia. Sin `metodos=`, vienen los de la última
  // toma del profesional (API-MHA-01); `metodos=ninguno` es no filtrar. Sin ninguno elegido, se ve el protocolo entero.
  // Desde DL-200 se elige el método entero (`jackson-pollock-7`), y `fraccionamiento-4c` suma la talla y los diámetros de
  // Rocha; una dirección de DL-190, con familias por métrica, se lee como el método que las da.
  const sexo: SexoDeLaLamina = parametros.get('figura') === 'mujer' ? 'MUJER' : 'HOMBRE';
  const enLaDireccion = parametros.get('metodos');
  const habitualesDeLaUltima = useMemo(() => (metodos ? programasDeLasMetricas(metodos.filter((m) => habituales.includes(m.methodId)).map((m) => m.output.metric)) : []), [metodos, habituales]);
  const leida = leerProgramas(enLaDireccion === 'ninguno' ? null : enLaDireccion);
  const listaElegida = metodos === null ? [] : enLaDireccion === null ? habitualesDeLaUltima : leida.programas;
  const conFraccionamiento = enLaDireccion !== null && leida.conFraccionamiento;
  const claveDeLaEleccion = [...listaElegida, conFraccionamiento ? CLAVE_DEL_FRACCIONAMIENTO : ''].join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const elegidas = useMemo(() => listaElegida, [claveDeLaEleccion]);
  const textoDeSueltas = parametros.get('sueltas') ?? '';
  const sueltas = useMemo(() => textoDeSueltas.split(',').filter(Boolean), [textoDeSueltas]);
  // Lo que tuvo dato en esta visita sigue a la vista aunque se borre para reescribirlo: el campo no se va mientras se tipea.
  const conDatoEnLaVisita = useRef(new Set<string>());
  for (const c of conDato) conDatoEnLaVisita.current.add(c);
  const claveDeConDato = [...conDatoEnLaVisita.current].sort().join(',');
  /** Lo que se ve: lo que piden los métodos elegidos (o el protocolo entero), los puntos sueltos y todo lo que ya tiene dato. */
  const metricas = useMemo(() => {
    const conValor = claveDeConDato ? claveDeConDato.split(',') : [];
    const claves =
      elegidas.length === 0
        ? [...new Set([...delProtocolo.map((m) => m.clave), ...sueltas, ...conValor])]
        : medicionesPedidas(elegidas.flatMap((c) => medicionesDelPrograma(c, sexo, conFraccionamiento)), { sueltas, conDato: conValor });
    return metricasDeLaToma(universo, claves);
  }, [elegidas, sexo, conFraccionamiento, sueltas, delProtocolo, universo, claveDeConDato]);
  const otras = otrasMediciones(delProtocolo, metricas.map((m) => m.clave));
  // La edad, propuesta desde la toma anterior mientras el campo esté vacío; se confirma con un toque (nunca se escribe sola).
  const edadAnterior = useEdadDeLaTomaAnterior(metricas.some((m) => m.clave === 'edad') && !conDato.has('edad'));
  const propuestaDeEdad = edadAnterior && !conDato.has('edad') ? edadPropuesta(edadAnterior, momento.slice(0, 10)) : null;
  const elegirMetodos = (lista: readonly string[], fraccionamiento: boolean) =>
    ir({ metodos: lista.length > 0 ? [...lista, ...(fraccionamiento ? [CLAVE_DEL_FRACCIONAMIENTO] : [])].join(',') : 'ninguno' });
  // DL-241: el método manda. Elegir uno deja en la dirección sus programas (los mismos de «Ajustar cálculos»).
  const paquete = paqueteDeLaEleccion(elegidas, conFraccionamiento);
  const pideElMetodo = [...new Set(elegidas.flatMap((c) => medicionesDelPrograma(c, sexo, conFraccionamiento)))];
  const cuentaDelMetodo = elegidas.length > 0 ? cuentaDelPaquete(pideElMetodo, conDato) : null;
  const alcanza = elegidas.length > 0 ? cuantoAlcanza(elegidas, sexo, conFraccionamiento, conDato) : null;
  const elegirPaquete = (p: { readonly clave: string }) => {
    const elegido = PAQUETES_DE_MEDICION.find((x) => x.clave === p.clave);
    if (elegido) ir({ metodos: eleccionDelPaquete(elegido) });
  };
  const sumarSuelta = (clave: string) => ir({ sueltas: [...new Set([...sueltas, clave])].join(',') });
  const libresConValor = libres.filter((f) => f.metric.trim() && leerNumero(f.value) !== null).length;
  const algoEscrito = Object.values(escritos).some((e) => e.valor.trim() !== '') || libres.length > 0 || contexto.trim() !== '';
  const hayCambios = borrador ? guardadoComo !== null && firma({ momento, protocolo, origen, contexto, escritos, libres }) !== guardadoComo : algoEscrito;
  // Revisión del PR 377: sin ninguna medición escrita, lo cambiado no se puede guardar (D-3), así que salir no pregunta por
  // eso: lo guardado antes sigue como estaba.
  const sinMedicionesEscritas = !Object.values(escritos).some((e) => e.valor.trim() !== '') && libres.length === 0;
  useCambiosSinGuardar(hayCambios && !sinMedicionesEscritas, 'la toma en preparación');

  // ── La figura: qué familia y qué figura se miran (en la dirección; no son un dato y no se guardan) ─────────────────
  const claves = useMemo(() => metricas.map((m) => m.clave), [metricas]);
  const familias = (['PERIMETROS', 'PLIEGUES'] as const).filter((f) => clavesDeLaFamilia(sexo, f, claves).length > 0);
  const pedida: FamiliaDeLaCarga | null = parametros.get('medidas') === 'pliegues' ? 'PLIEGUES' : parametros.get('medidas') === 'perimetros' ? 'PERIMETROS' : null;
  const familia: FamiliaDeLaCarga | null = pedida && familias.includes(pedida) ? pedida : (familias[0] ?? null);
  const conSitio = clavesConSitio(sexo);
  const fueraDeLaFigura = metricas.filter((m) => !conSitio.has(m.clave));
  const cuentaDe = (f: FamiliaDeLaCarga) => {
    const deLaFamilia = clavesDeLaFamilia(sexo, f, claves);
    return { cargadas: deLaFamilia.filter((c) => conDato.has(c)).length, total: deLaFamilia.length };
  };
  const pideElMetodoSet = new Set(pideElMetodo);
  const campos = new Map<string, CampoDeLaCarga>(
    metricas.map((m) => [
      m.clave,
      { metrica: m, valor: escritoDe(m).valor, unidad: escritoDe(m).unidad, conDato: conDato.has(m.clave), error: errores[idDelValor(m.clave)] ?? null, falta: pideElMetodoSet.has(m.clave) && !conDato.has(m.clave) },
    ]),
  );

  /**
   * Cambiar de protocolo no pierde nada, en ninguna dirección (`repartirEnElProtocolo`): lo que el nuevo no declara —o
   * declara en otra unidad— pasa a las mediciones fuera del protocolo, y una medición cargada fuera del protocolo que
   * el nuevo declara en esa unidad pasa a su campo. Lo que ya estaba en un campo va primero: si el nuevo lo declara,
   * conserva su campo. La unidad nunca se convierte (B10-07 §17).
   */
  function cambiarProtocolo(nuevo: string) {
    const deLosCampos = Object.entries(escritos)
      .filter(([, e]) => e.valor.trim() !== '')
      .map(([clave, e]): MedicionConFila => ({ fila: filaNueva().clave, metrica: clave, valor: e.valor, unidad: e.unidad }));
    const { enSuCampo, fuera } = repartirEnElProtocolo(
      [...deLosCampos, ...libres.map(deLaFila)],
      universoDe(metricasDelProtocolo(especificaciones.find((e) => e.versionId === nuevo)?.content)),
    );
    // Las filas que ya estaban fuera del protocolo conservan su lugar; las que salen de un campo se suman al final.
    const salen = new Set(deLosCampos.map((m) => m.fila));
    setEscritos(aLosCampos(enSuCampo));
    setLibres([...fuera.filter((m) => !salen.has(m.fila)), ...fuera.filter((m) => salen.has(m.fila))].map(aLaFila));
    setErrores({});
    setProtocolo(nuevo);
  }

  /**
   * Lo que le falta a cada medición, por campo: guardar con una a medias las perdería en silencio. El mismo aviso que
   * se da arriba se marca en el campo que falta (B10-10:164-165; DL-091 punto 3).
   */
  function revisar(): Record<string, string> {
    const problemas: Record<string, string> = {};
    // Una fecha futura la rechaza la API; dicha acá, va a su campo antes de escribir nada (antes decía «El servicio no
    // está disponible»).
    if (esFechaFutura(momento)) problemas['ant-momento'] = FECHA_DE_TOMA_FUTURA;
    for (const m of universo) {
      const texto = escritoDe(m).valor;
      // `leerNumero` acepta coma o punto y devuelve `null` si no es un número (DL-091 punto 4).
      if (texto.trim() !== '' && leerNumero(texto) === null) problemas[idDelValor(m.clave)] = motivoDeNumeroIlegible(texto);
    }
    libres.forEach((f, i) => {
      if (!f.metric.trim()) problemas[`ant-metrica-${i}`] = 'Falta la métrica.';
      if (!f.value.trim()) problemas[`ant-valor-libre-${i}`] = 'Falta el valor.';
      else if (leerNumero(f.value) === null) problemas[`ant-valor-libre-${i}`] = motivoDeNumeroIlegible(f.value);
      if (!f.unit.trim()) problemas[`ant-unidad-${i}`] = 'Falta la unidad.';
    });
    setErrores(problemas);
    return problemas;
  }

  /** Los campos con algo para corregir, en el orden del protocolo, con su nombre y qué les pasa. */
  function camposDelAviso(problemas: Record<string, string>): { id: string; texto: string }[] {
    const deLosCampos = metricasPorFamilia(universo)
      .flatMap((g) => g.metricas)
      .filter((m) => problemas[idDelValor(m.clave)])
      .map((m) => ({ id: idDelValor(m.clave), texto: `${m.nombre}: ${problemas[idDelValor(m.clave)]}` }));
    const partes = [
      ['ant-metrica', COPY_ANTROPOMETRIA.metrica],
      ['ant-valor-libre', COPY_ANTROPOMETRIA.valor],
      ['ant-unidad', COPY_ANTROPOMETRIA.unidad],
    ] as const;
    const deLasFilas = libres.flatMap((_, i) =>
      partes
        .filter(([prefijo]) => problemas[`${prefijo}-${i}`])
        .map(([prefijo, rotulo]) => ({ id: `${prefijo}-${i}`, texto: `Fuera del protocolo, fila ${i + 1} (${rotulo.toLocaleLowerCase('es-AR')}): ${problemas[`${prefijo}-${i}`]}` })),
    );
    const delMomento = problemas['ant-momento'] ? [{ id: 'ant-momento', texto: `${COPY_ANTROPOMETRIA.momentoDeLaToma}: ${problemas['ant-momento']}` }] : [];
    return [...delMomento, ...deLosCampos, ...deLasFilas];
  }

  const contenido = () => ({
    occurredAt: new Date(momento).toISOString(),
    specificationVersionId: protocolo,
    source: { type: origen },
    directMeasurements: [
      ...universo
        .filter((m) => leerNumero(escritoDe(m).valor) !== null)
        .map((m) => ({ metricCode: m.clave, value: leerNumero(escritoDe(m).valor)!, unit: escritoDe(m).unidad })),
      ...libres
        .filter((f) => f.metric.trim() && leerNumero(f.value) !== null && f.unit.trim())
        .map((f) => ({ metricCode: f.metric.trim(), value: leerNumero(f.value)!, unit: f.unit.trim() })),
    ],
    professionalNotes: contexto.trim() || null,
  });

  /**
   * Guarda el contenido tal como está en la pantalla y devuelve el borrador que la API confirmó, o `null` si no se
   * pudo guardar (ya avisado). La usan «Guardar» y «Registrar toma» por igual: registrar sin pasar por acá registraría
   * lo último que quedó guardado en el servidor, no lo que la pantalla muestra —una sorpresa que REG-06-214 inciso 4 no
   * admite. Guardar y registrar siguen siendo dos actos y dos llamadas separadas; esto solo asegura que el segundo parta
   * siempre del primero.
   */
  async function guardarContenido(): Promise<Borrador | null> {
    // Una toma sin ninguna medición no se guarda, tampoco al registrar (lo escrito se borró después de leerla).
    if (sinNadaParaGuardar) {
      avisar({ tipo: 'error', texto: COPY_ANTROPOMETRIA.sinMedicionesParaGuardar });
      return null;
    }
    const problemas = revisar();
    if (Object.keys(problemas).length > 0) {
      avisar({ tipo: 'error', texto: COPY_ANTROPOMETRIA.revisarAntesDeGuardar, campos: camposDelAviso(problemas) });
      return null;
    }
    const res = borrador
      ? await api.guardarBorradorAntropometrico(token, borrador.evaluationId, { expectedVersion: borrador.version, ...contenido() })
      : await api.crearBorradorAntropometrico(token, asesoradoId, contenido(), intento.actual());
    if (!borrador) intento.registrar(res);
    // Una escritura denegada retira el contenido de la pestaña entera (B10-06:1145-1148).
    if (sesionPerdida(res) || accesoRetirado(res)) return null;
    if (!res.ok) {
      setFalloAlGuardar(true);
      // Otra pestaña u otro equipo guardó esta toma antes: no se pisa; «Actualizar» trae lo guardado.
      if (res.tipo === 'API' && res.codigo === 'VERSION_CONFLICT') avisar({ tipo: 'error', texto: COPY_GUARDADO.conflicto });
      else avisarDelRechazo(res);
      return null;
    }
    setFalloAlGuardar(false);
    return res.datos.data as Borrador;
  }

  async function guardar() {
    setEnviando(true);
    onAviso(null);
    const fresco = await guardarContenido();
    setEnviando(false);
    if (!fresco) return;
    avisar({ tipo: 'exito', texto: COPY_ANTROPOMETRIA.guardado });
    await onCambio();
  }

  async function registrar() {
    setEnviando(true);
    onAviso(null);
    const fresco = await guardarContenido();
    if (!fresco) {
      setEnviando(false);
      setConfirmando(false);
      return;
    }
    // Lo que había en pantalla pudo vaciarse al guardar (la última fila libre, quitada; el último campo, borrado).
    if (fresco.measurements.length === 0) {
      setEnviando(false);
      setConfirmando(false);
      avisar({ tipo: 'error', texto: COPY_ANTROPOMETRIA.sinContenidoRegistrable });
      await onCambio();
      return;
    }
    const res = await api.registrarEvaluacionAntropometrica(token, fresco.evaluationId, fresco.version, intento.actual());
    intento.registrar(res);
    setEnviando(false);
    setConfirmando(false);
    if (sesionPerdida(res) || accesoRetirado(res)) return;
    if (!res.ok) {
      avisarDelRechazo(res);
      // DL-241: sin borrador previo, el guardado de recién creó uno: se trae, para no crear otro al reintentar.
      if (!borrador) await onCambio();
      return;
    }
    const registrada = res.datos.data.evaluationId;
    const extra: Record<string, string> = { ...(elegidas.length > 0 ? { metodos: elegidas.join(',') } : {}), ecuaciones: sexo === 'MUJER' ? 'mujer' : 'hombre' };
    // DL-200 (AR-05): con la toma registrada, BE guarda en la historia lo que da lo elegido y tiene su método en el catálogo.
    // Si algo no se pudo guardar, la toma ya está registrada: se dice, y desde «Tomas» se guarda con un toque.
    if (elegidas.length === 0 || !metodos) return onRegistrada(registrada, { texto: COPY_ANTROPOMETRIA.registroHecho, extra });
    setEnviando(true);
    const leida = await api.consultarEvaluacionAntropometrica(token, registrada);
    if (sesionPerdida(leida)) return setEnviando(false);
    let texto: string = COPY_ANTROPOMETRIA.registroHecho;
    if (leida.ok) {
      const toma = leida.datos.data;
      const { valores } = valoresParaLaCadena(toma.measurements);
      const resultados = elegidas.map((c) => resultadoDelMetodo(c, valores, sexo)).filter((x): x is NonNullable<typeof x> => x !== null);
      const guardado = await guardarEnLaHistoria({ token, asesoradoId, toma, metodos: metodosParaGuardar(resultados, toma, metodos, []), claves: (clavesDeGuardar.current ??= new ClavesPorPedido(nuevaClaveDeIdempotencia)), corta: (x) => sesionPerdida(x) || accesoRetirado(x) });
      if (guardado.tipo === 'cortado') return setEnviando(false);
      if (guardado.guardados > 0) texto = `${texto} BE guardó ${guardado.guardados === 1 ? '1 resultado' : `${guardado.guardados} resultados`} en la historia.`;
      if (guardado.fallidos.length > 0) texto = `${texto} No se pudo guardar: ${guardado.fallidos.join(', ')}; desde la toma se guarda con un toque.`;
    }
    setEnviando(false);
    onRegistrada(registrada, { texto, extra });
  }

  /**
   * Lleva a un campo y lo deja en el centro de la ventana. Si el campo es de la otra familia de la figura (el aviso de lo
   * que hay que corregir lista todos), primero se elige esa familia y el foco llega cuando el campo ya está.
   */
  const [campoPendiente, setCampoPendiente] = useState<string | null>(null);
  useEffect(() => {
    if (!campoPendiente) return;
    const campo = document.getElementById(campoPendiente);
    if (!campo) return;
    (campo.closest('.medicion-de-la-carga, .campo') ?? campo).scrollIntoView({ block: 'center', behavior: 'smooth' });
    campo.focus({ preventScroll: true });
    setCampoPendiente(null);
  });
  function irAlCampo(id: string) {
    const clave = universo.find((m) => idDelValor(m.clave) === id)?.clave;
    const suFamilia = clave ? (['PERIMETROS', 'PLIEGUES'] as const).find((f) => clavesDeLaFamilia(sexo, f, [clave]).length > 0) : undefined;
    if (suFamilia && suFamilia !== familia) elegirFamilia(suFamilia);
    setCampoPendiente(id);
  }
  const elegirFamilia = (f: FamiliaDeLaCarga) => ir({ medidas: f === 'PLIEGUES' ? 'pliegues' : 'perimetros' });

  // Cada aviso nuevo es otro aviso: vuelve a tomar el foco aunque ya hubiera uno a la vista. Un segundo «Guardar» con
  // algo para corregir no puede quedar mudo, lejos del aviso.
  const vez = useRef(0);
  const avisar = (a: AvisoDeLaToma | null) => onAviso(a ? { ...a, vez: ++vez.current } : null);
  /** Un rechazo de la API: con su motivo si se puede explicar (y su campo, si es la fecha); si no, el mensaje general. */
  function avisarDelRechazo(res: Resultado<unknown>) {
    const motivo = motivoDelRechazo(res);
    if (motivo?.campo === 'momento') {
      setErrores((e) => ({ ...e, 'ant-momento': motivo.texto }));
      return avisar({ tipo: 'error', texto: COPY_ANTROPOMETRIA.revisarAntesDeGuardar, campos: [{ id: 'ant-momento', texto: `${COPY_ANTROPOMETRIA.momentoDeLaToma}: ${motivo.texto}` }] });
    }
    avisar({ tipo: 'error', texto: motivo?.texto ?? mensajeDeFallo(res) });
  }

  const escribir = (clave: string, cambio: Partial<Escrito>) => {
    const m = universo.find((x) => x.clave === clave);
    if (m) setEscritos((xs) => ({ ...xs, [clave]: { ...(xs[clave] ?? { valor: '', unidad: m.unidades[0]! }), ...cambio } }));
  };
  const ultimo = borrador ? ultimoGuardado(borrador) : null;
  // Los cuatro estados de escritura (bloque 3 del encargo): guardando, no se pudo, pendiente y guardado, con su fecha.
  const estado = enviando
    ? COPY_GUARDADO.guardando
    : falloAlGuardar
      ? COPY_GUARDADO.noSePudo
      : hayCambios
        ? COPY_GUARDADO.pendiente
        : ultimo
          ? ultimo.guardado
            ? `${COPY_ANTROPOMETRIA.guardado} · ${fecha(ultimo.momento)}`
            : `Abierta el ${fecha(ultimo.momento)}`
          : 'Todavía no se guardó.';
  const cargadas = conDato.size;
  const cuenta =
    metricas.length > 0
      ? `${cargadas} de ${metricas.length} ${metricas.length === 1 ? 'medición cargada' : 'mediciones cargadas'}${libresConValor > 0 ? `, y ${libresConValor} fuera del protocolo` : ''}.`
      : `${libresConValor} ${libresConValor === 1 ? 'medición cargada' : 'mediciones cargadas'}.`;
  // Crítica externa del 2026-12-07: una toma sin ninguna medición no se guarda (quedaba en el tablero como «Toma en
  // preparación» sin nada adentro). Una fila fuera del protocolo, aunque esté a medias, sí: «Guardar» dice qué le falta.
  // El motivo se ve en la línea de estado, al lado del botón, que conserva el foco (`aria-disabled`).
  // Revisión del PR 377: cuenta lo escrito, no lo que se pudo leer como número. Un campo con «7,,5» no es una toma vacía:
  // «Guardar» sigue y `revisar()` marca ese campo con su motivo.
  const algoEscritoEnLosCampos = universo.some((m) => escritoDe(m).valor.trim() !== '');
  const sinNadaParaGuardar = !algoEscritoEnLosCampos && libres.length === 0;
  const estadoAlLado = !enviando && !falloAlGuardar && sinNadaParaGuardar ? COPY_ANTROPOMETRIA.sinMedicionesParaGuardar : estado;

  return (
    <div className="carga-de-la-toma">
      {aviso && aviso.tipo === 'exito' ? (
        <AvisoFlotante onCerrar={() => onAviso(null)}>
          <p>{aviso.texto}</p>
        </AvisoFlotante>
      ) : null}

      {/* El título y los dos actos, arriba y a la vista mientras se recorre la figura (maqueta 23). */}
      <div className="carga-de-la-toma__cabecera">
        <p className="vuelta-a-la-seccion carga-de-la-toma__vuelta">{vuelta}</p>
        <h2 id="titulo-preparacion">{borrador ? COPY_ANTROPOMETRIA.borradorEnCurso : COPY_ANTROPOMETRIA.nuevaEvaluacion}</h2>
        {borrador ? (
          <span className="etiqueta-de-dato">
            <Icono nombre="borrador" tamano={18} />
            Borrador
          </span>
        ) : null}
        <p className="carga-de-la-toma__cuenta">{conNumerosPegados(`${cuenta} No es historia hasta que la registres.`)}</p>
        <div className="carga-de-la-toma__acciones">
          <p
            id="estado-de-la-toma"
            className={`carga-de-la-toma__estado${hayCambios && !sinNadaParaGuardar ? ' carga-de-la-toma__estado--cambios' : ''}${falloAlGuardar && !enviando ? ' carga-de-la-toma__estado--fallo' : ''}`}
            aria-live="polite"
            data-sin-nada-para-guardar={sinNadaParaGuardar ? 'si' : undefined}
          >
            {estadoAlLado}
          </p>
          {alcanza ? (
            <p className="carga-de-la-toma__alcanza" data-cuanto-alcanza>
              {alcanza}
            </p>
          ) : null}
          {/* Crítica 8 (10/12): «Guardar borrador» es secundario y «Registrar la toma», el principal: guarda lo de la
              pantalla y registra de una vez. */}
          <button
            type="button"
            className="boton boton--secundario"
            onClick={() => {
              if (!sinNadaParaGuardar) void guardar();
            }}
            disabled={enviando}
            aria-disabled={sinNadaParaGuardar ? true : undefined}
            aria-describedby={sinNadaParaGuardar ? 'estado-de-la-toma' : undefined}
            data-guardar-la-toma
          >
            {COPY_ANTROPOMETRIA.guardarBorrador}
          </button>
          <button
            type="button"
            className="boton boton--primario"
            onClick={() => {
              if (!sinNadaParaGuardar) setConfirmando(true);
            }}
            disabled={enviando}
            aria-disabled={sinNadaParaGuardar ? true : undefined}
            aria-describedby={sinNadaParaGuardar ? 'estado-de-la-toma' : undefined}
            data-registrar-la-toma
          >
            {COPY_ANTROPOMETRIA.registrarEvaluacion}
          </button>
        </div>
      </div>

      {aviso && aviso.tipo !== 'exito' ? (
        <Aviso key={aviso.vez ?? 0} tipo={aviso.tipo} enfocar>
          <p>{aviso.texto}</p>
          {aviso.campos && aviso.campos.length > 0 ? (
            <ul>
              {aviso.campos.map((c) => (
                <li key={c.id}>
                  <a
                    href={`#${c.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      irAlCampo(c.id);
                    }}
                  >
                    {c.texto}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </Aviso>
      ) : null}
      {borrador && borrador.measurements.length === 0 && !algoEscrito ? <p className="nota">{COPY_ANTROPOMETRIA.sinContenidoRegistrable}</p> : null}

      {/* DL-241: el método manda; arriba de la figura, qué medís y qué te da. */}
      {metodos !== null ? <EleccionDelMetodo elegido={paquete} sexo={sexo} onElegir={elegirPaquete} /> : null}

      <div className={`carga-de-la-toma__cuerpo${familia ? '' : ' carga-de-la-toma__cuerpo--sin-figura'}`}>
        {familia ? (
          <section className="tarjeta taller-de-la-carga" aria-labelledby="titulo-de-la-figura">
            <div className="taller-de-la-carga__cabecera">
              <h3 id="titulo-de-la-figura" className="taller-de-la-carga__titulo">
                {/* Con menos de 832 px los campos van en lista, sin la figura: el título no la promete. */}
                {figuraEnLista ? COPY_ANTROPOMETRIA.medidasPorSitio : COPY_ANTROPOMETRIA.medidasDeLaFigura}
              </h3>
              {/* DL-241: lo que pide el método y lo que falta, en ámbar. */}
              {cuentaDelMetodo ? (
                <p className="taller-de-la-carga__del-metodo" data-cuenta-del-metodo>
                  <strong>
                    {cuentaDelMetodo.cargadas} de {cuentaDelMetodo.total}
                  </strong>{' '}
                  medidas del método
                  {cuentaDelMetodo.faltan.length > 0 ? (
                    <span className="texto-de-aviso">
                      {' · '}faltan {cuentaDelMetodo.faltan.length}: {cuentaDelMetodo.faltan.slice(0, 3).map((x) => nombreDeMetrica(x).toLowerCase()).join(', ')}
                      {cuentaDelMetodo.faltan.length > 3 ? ` y ${cuentaDelMetodo.faltan.length - 3} más` : ''}
                    </span>
                  ) : null}
                </p>
              ) : null}
              {familias.length > 1 ? (
                <fieldset className="segmentos">
                  <legend className="visualmente-oculto">Qué medidas se ven en la figura</legend>
                  <div className="segmentos__fila">
                    {familias.map((f) => {
                      const { cargadas: n, total } = cuentaDe(f);
                      return (
                        <label key={f} className="segmento">
                          <input type="radio" name="medidas-de-la-figura" checked={familia === f} onChange={() => elegirFamilia(f)} />
                          <Icono nombre={f === 'PLIEGUES' ? 'pliegue' : 'perimetro'} tamano={18} />
                          {f === 'PLIEGUES' ? COPY_ANTROPOMETRIA.plieguesEnLaFigura : COPY_ANTROPOMETRIA.perimetrosEnLaFigura}
                          <span className="segmento__cuenta">
                            {n} de {total}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ) : (
                <p className="taller-de-la-carga__familia">
                  <Icono nombre={familia === 'PLIEGUES' ? 'pliegue' : 'perimetro'} tamano={18} />
                  {familia === 'PLIEGUES' ? COPY_ANTROPOMETRIA.plieguesEnLaFigura : COPY_ANTROPOMETRIA.perimetrosEnLaFigura}{' '}
                  <span className="segmento__cuenta">
                    {cuentaDe(familia).cargadas} de {cuentaDe(familia).total}
                  </span>
                </p>
              )}
              <fieldset className="segmentos taller-de-la-carga__figura">
                <legend>{COPY_ANTROPOMETRIA.figura}</legend>
                <div className="segmentos__fila">
                  {(['HOMBRE', 'MUJER'] as const).map((s) => (
                    <label key={s} className="segmento">
                      <input type="radio" name="figura-de-la-carga" checked={sexo === s} onChange={() => ir({ figura: s === 'MUJER' ? 'mujer' : null })} />
                      {s === 'MUJER' ? COPY_ANTROPOMETRIA.figuraMujer : COPY_ANTROPOMETRIA.figuraHombre}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            <FiguraDeLaCarga sexo={sexo} familia={familia} claves={claves} campos={campos} activa={activa} onActiva={setActiva} onEscribir={escribir} onEnLista={setFiguraEnLista} />
          </section>
        ) : null}

        <div className="carga-de-la-toma__datos">
          <section className="tarjeta datos-de-la-carga" aria-labelledby="titulo-fuera-de-la-figura">
            <h3 id="titulo-fuera-de-la-figura">{familia ? 'Fuera de la figura' : 'Mediciones'}</h3>
            {elegidas.length > 0 ? <p className="nota">Solo lo que pide el método elegido.</p> : null}
            {metricasPorFamilia(fueraDeLaFigura).map((g) => {
              const unidades = new Set(g.metricas.map((m) => m.unidades.join('|')));
              const unidad = unidades.size === 1 && g.metricas[0]!.unidades.length === 1 ? g.metricas[0]!.unidades[0] : null;
              const cargadasDelGrupo = g.metricas.filter((m) => conDato.has(m.clave)).length;
              return (
                <fieldset key={g.familia} className="familia-de-la-carga">
                  <legend>
                    <EnPartes texto={[ETIQUETA_DE_FAMILIA[g.familia], unidad, `${cargadasDelGrupo} de ${g.metricas.length}`].filter(Boolean).join(' · ')} />
                  </legend>
                  {g.metricas.map((m) => (
                    <Fragment key={m.clave}>
                      <CampoDeMedicion campo={campos.get(m.clave)!} activa={activa === m.clave} onActiva={setActiva} onEscribir={escribir} />
                      {m.clave === 'edad' && propuestaDeEdad ? (
                        <div className="propuesta-de-edad" data-edad-propuesta={propuestaDeEdad.edad}>
                          <p className="nota" id="propuesta-de-edad">
                            {COPY_ANTROPOMETRIA.edadPropuesta(propuestaDeEdad.edad, propuestaDeEdad.anterior.edad, diaDelAnioEnCurso(propuestaDeEdad.anterior.fecha, momento.slice(0, 10)), propuestaDeEdad.anios)}
                          </p>
                          <button type="button" className="boton boton--secundario boton--compacto" aria-describedby="propuesta-de-edad" onClick={() => escribir('edad', { valor: String(propuestaDeEdad.edad) })}>
                            {COPY_ANTROPOMETRIA.usarLaEdadPropuesta(propuestaDeEdad.edad)}
                          </button>
                        </div>
                      ) : null}
                    </Fragment>
                  ))}
                </fieldset>
              );
            })}
            {libres.map((f, i) => (
              <div key={f.clave} className="medicion-libre">
                <p className="medicion-libre__titulo">Fuera del protocolo, fila {i + 1}</p>
                <Campo
                  id={`ant-metrica-${i}`}
                  etiqueta={COPY_ANTROPOMETRIA.metrica}
                  value={f.metric}
                  onChange={(e) => setLibres((xs) => xs.map((x) => (x.clave === f.clave ? { ...x, metric: e.target.value } : x)))}
                  maxLength={60}
                  error={errores[`ant-metrica-${i}`] ?? null}
                />
                <Campo
                  id={`ant-valor-libre-${i}`}
                  etiqueta={COPY_ANTROPOMETRIA.valor}
                  inputMode="decimal"
                  value={f.value}
                  onChange={(e) => setLibres((xs) => xs.map((x) => (x.clave === f.clave ? { ...x, value: e.target.value } : x)))}
                  maxLength={12}
                  error={errores[`ant-valor-libre-${i}`] ?? null}
                />
                <Campo
                  id={`ant-unidad-${i}`}
                  etiqueta={COPY_ANTROPOMETRIA.unidad}
                  value={f.unit}
                  onChange={(e) => setLibres((xs) => xs.map((x) => (x.clave === f.clave ? { ...x, unit: e.target.value } : x)))}
                  maxLength={24}
                  error={errores[`ant-unidad-${i}`] ?? null}
                />
                <button
                  type="button"
                  className="boton boton--discreto boton--compacto"
                  onClick={() => {
                    // Los avisos van por posición: al quitar una fila las demás se corren, así que se descartan y se
                    // recalculan en el próximo guardado, en vez de quedar pegados a la fila equivocada.
                    setErrores({});
                    setLibres((xs) => xs.filter((x) => x.clave !== f.clave));
                  }}
                >
                  {COPY_ANTROPOMETRIA.quitarMedicion}
                </button>
              </div>
            ))}
            {libres.length === 0 && metricas.length === 0 && !(borrador && borrador.measurements.length > 0) ? <p className="nota">{COPY_ANTROPOMETRIA.sinBorrador}</p> : null}
            {/* RP-18: un punto suelto que ningún método elegido pide, del protocolo o del catálogo de BE. */}
            {otras.length > 0 ? (
              <div className="campo datos-de-la-carga__otra">
                <label htmlFor="ant-otra-medicion">+ Otra medición</label>
                <select id="ant-otra-medicion" value="" onChange={(e) => (e.target.value ? sumarSuelta(e.target.value) : undefined)}>
                  <option value="">Elegí qué más medir</option>
                  {metricasPorFamilia(otras).map((g) => (
                    <optgroup key={g.familia} label={ETIQUETA_DE_FAMILIA[g.familia]}>
                      {g.metricas.map((m) => (
                        <option key={m.clave} value={m.clave}>
                          {m.nombre}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            ) : null}
            {/* Una medición fuera del catálogo es la excepción: va junto a los campos, no entre los actos de la toma. */}
            <p className="datos-de-la-carga__agregar">
              <button type="button" className="boton boton--discreto boton--compacto" onClick={() => setLibres((xs) => [...xs, filaNueva()])} disabled={!protocolo}>
                <Icono nombre="mas" tamano={18} />
                {metricas.length > 0 ? 'Agregar una que no está en la lista' : COPY_ANTROPOMETRIA.agregarMedicion}
              </button>
              <span className="nota">Lo que ni el protocolo ni el catálogo de BE declaran, con qué se midió y su unidad.</span>
            </p>
          </section>
          {/* El momento, el protocolo y el origen son de la toma entera: una evaluación es una toma (09v11 §6). */}
          <section className="tarjeta datos-de-la-carga" aria-labelledby="titulo-datos-de-la-toma">
            <h3 id="titulo-datos-de-la-toma">Datos de la toma</h3>
            <div className="datos-de-la-carga__campos">
              <Campo
                id="ant-momento"
                etiqueta={COPY_ANTROPOMETRIA.momentoDeLaToma}
                type="datetime-local"
                value={momento}
                max={paraElCampo(new Date().toISOString())}
                onChange={(e) => setMomento(e.target.value)}
                error={errores['ant-momento'] ?? null}
              />
              <div className="campo">
                <label htmlFor="ant-origen">{COPY_ANTROPOMETRIA.origenDelDato}</label>
                <select id="ant-origen" value={origen} onChange={(e) => setOrigen(e.target.value as 'DIRECT_CAPTURE' | 'SELF_REPORTED')}>
                  <option value="DIRECT_CAPTURE">{ETIQUETA_DE_ORIGEN.DIRECT_CAPTURE}</option>
                  <option value="SELF_REPORTED">{ETIQUETA_DE_ORIGEN.SELF_REPORTED}</option>
                </select>
              </div>
              <div className="campo">
                <label htmlFor="ant-protocolo">{COPY_ANTROPOMETRIA.protocolo}</label>
                <select id="ant-protocolo" value={protocolo} onChange={(e) => cambiarProtocolo(e.target.value)}>
                  {especificaciones.map((e) => (
                    <option key={e.versionId} value={e.versionId}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
              <Campo id="ant-contexto" etiqueta="Contexto (opcional)" value={contexto} onChange={(e) => setContexto(e.target.value)} maxLength={2000} />
            </div>
          </section>

        </div>
      </div>

      {/* DL-241: lo que va a calcular BE al registrar, con lo que alcanza y lo que le falta al resto; «Ajustar cálculos», plegado. */}
      {metodos !== null ? (
        <LoQueVasAObtener
          programas={elegidas}
          sexo={sexo}
          conFraccionamiento={conFraccionamiento}
          conDato={conDato}
          ajustar={
            <EleccionDeMetodos
              programas={PROGRAMAS_DE_RESULTADO}
              elegidos={elegidas}
              conFraccionamiento={conFraccionamiento}
              sexo={sexo}
              deLaUltimaToma={enLaDireccion === null && elegidas.length > 0}
              leidos={metodos !== null}
              conDato={conDato}
              onCambiar={elegirMetodos}
            />
          }
        />
      ) : null}

      <DialogoDeConfirmacion
        abierto={confirmando}
        titulo={COPY_ANTROPOMETRIA.registrarEvaluacion}
        textoVolver="Volver"
        textoConfirmar={COPY_ANTROPOMETRIA.confirmarRegistro}
        textoEnviando="Registrando…"
        enviando={enviando}
        onVolver={() => setConfirmando(false)}
        onConfirmar={() => void registrar()}
      >
        <p>{COPY_ANTROPOMETRIA.explicacionDeRegistro}</p>
        {elegidas.length > 0 ? (
          <p>
            Con la toma, BE guarda en la historia los resultados de{' '}
            {PROGRAMAS_DE_RESULTADO.filter((p) => elegidas.includes(p.clave))
              .map((p) => `«${p.nombre}»`)
              .join(', ')}{' '}
            que tienen su método en el catálogo. Todo lo demás que dan se ve en la toma.
          </p>
        ) : null}
      </DialogoDeConfirmacion>
    </div>
  );
}
