'use client';

/**
 * General: cómo viene la persona, de un vistazo. Arriba, una frase con hechos; después sus bandas sobre las mismas fechas y, al lado, el
 * cuerpo; abajo, lo que está abierto, lo que contó y lo último que pasó.
 * - **Sirve con las tres áreas, con dos o con una:** cada parte sale de lo que se puede ver, y lo que no se ve no deja un hueco.
 * - **De quien recién empieza** no hay nada para dibujar: se dice qué hay y qué falta.
 * - **Lo que se mira va en la dirección** (`mirada.ts`): las fechas, qué muestra cada banda y el día en que se dejó el cursor.
 */
import { fechaCivil } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { useVistas } from '../../../datos/vistas';
import { useBorradoresSinGuardar } from '../../../datos/borradores-de-revisiones';
import { Falla } from '../../../piezas/falla';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { AREA, type Area } from '../../lectura';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { useFicha, type FichaAbierta } from '../usar-ficha';
import './banda.css';
import './general.css';
import { SIN_TRAMO, type Cursor } from './banda';
import { CuandoSeVe, EnTresColumnas, LoQueCarga, LoQueConto, LoQueEstaAbierto, LoQueMasSeMovio, LoUltimo, QueTrabaja, RepartoDeLasCalorias, TusNotas } from './debajo';
import { ChequeoSemanal } from './chequeo';
import { ComoSeLee } from './como-se-lee';
import { ElCuerpo } from './el-cuerpo';
import { ElDia } from './el-dia';
import { LaLinea } from './la-linea';
import { sumaDePliegues } from './antropometria';
import { ElTramo, VentanaDeLlevar } from './el-tramo';
import { ejerciciosDe, elDeSiempre, enEsasFechas, realizada } from './entrenamiento';
import { comoEmpieza, desdeCuando, etapasDe, laFrase, laFraseDeQuienEmpieza, loDeCadaArea, noSeEsperaNada, seCuentanLasSesiones, sinNadaTodavia, type Trozo } from './hechos';
import { LaVista } from './la-vista';
import { sinLeerEn } from './leer';
import { Mando } from './mando';
import type { Lugar } from './lugar';
import { bandasQueSeVen, conLaQueEstaba, conOtraMuestra, conUnaMas, dondeSeSuma, elPrimerDia, elQueSeVe, enLaBandaDelArea, hrefDeLaMirada, lasDeSiempre, leerMirada, movida, paraLaDireccion, rangoDe, sinLaDe, sinUnLugar, type Llevar, type Mirada, type Muestra, type Rango } from './mirada';
import { resumenDe } from './nutricion';
import { Partitura, type CambiarLasBandas } from './partitura';
import { VentanaDeSumar } from './sumar';
import { adentroDe, enQueUnidad, entreDos, loQueSePuedeLlevar } from './tramo';
import { useLosDatos, type LosDatos } from './usar-datos';
import { bandasDe } from './vistas';

const COMO: EnLaDireccion<Mirada> = { parametro: 'dia', leer: leerMirada, href: (m) => hrefDeLaMirada(m) };

export function General() {
  const { tablero } = useFicha();
  return sinNadaTodavia(tablero) ? <RecienEmpieza /> : <ConLoQueHay />;
}

/** Sin nada registrado no hay bandas que dibujar: qué hay, qué falta y qué se puede hacer. */
function RecienEmpieza() {
  const { tablero, zona, hoy, areas, abrir } = useFicha();
  const que = [areas.includes('nutricion') ? 'lo que come' : null, areas.includes('entrenamiento') ? 'lo que entrena' : null, areas.includes('antropometria') ? 'sus medidas' : null].filter((q) => q !== null);
  return (
    <div className="be-general">
      <Frase trozos={laFraseDeQuienEmpieza(comoEmpieza(tablero, zona), hoy)} />
      <div className="be-vacio be-general__empieza">
        <p>Desde el primer registro, acá se ve {enUnaLista(que)}{que.length > 1 ? ', sobre las mismas fechas' : ', día por día'}.</p>
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => abrir({ que: 'whatsapp' })}>
          Escribirle por WhatsApp
        </button>
      </div>
      <EnTresColumnas
        partes={[
          ['abierto', <LoQueEstaAbierto key="abierto" />],
          ['conto', <LoQueConto key="conto" />],
          ['notas', <TusNotas key="notas" />],
          ['semanas', <ChequeoSemanal key="semanas" datos={null} />],
        ]}
      />
    </div>
  );
}

const alVerse = (parte: ReactNode) => <CuandoSeVe>{parte}</CuandoSeVe>;
function ConLoQueHay() {
  const ficha = useFicha();
  const { areas, hoy, id, zona, tablero, persona, avisar, token, sesionPerdida } = ficha;
  const { filtros: mirada, filtrar } = useEnLaDireccion(COMO, useSearchParams());
  const periodo = useMemo(() => elQueSeVe(mirada.periodo, hoy), [mirada.periodo, hoy]);
  const rango = useMemo(() => rangoDe(periodo, hoy), [periodo, hoy]);
  const vistas = useVistas(useMemo(() => ({ token, id, sesionPerdida }), [token, id, sesionPerdida]));
  /** Sus ejercicios, del que más hace al que menos: una vista puede pedir «el segundo». */
  const [suyos, setSuyos] = useState<readonly string[]>([]);
  const { deEntrada, sinSaberCuales } = useMemo(() => {
    const { eleccion, guardadas } = vistas;
    const laSuya = eleccion && guardadas.tipo === 'lista' ? guardadas.valor.find((v) => v.setId === eleccion.set.setId) : undefined;
    const suyas = laSuya ? bandasDe(laSuya.content, suyos).bandas.filter((m) => areas.includes(m.area)) : [];
    return { deEntrada: suyas.length > 0 ? suyas : lasDeSiempre(areas), sinSaberCuales: eleccion === undefined || (eleccion !== null && guardadas.tipo === 'cargando') };
  }, [vistas, suyos, areas]);
  const bandas = useMemo(() => bandasQueSeVen(mirada.bandas, areas, deEntrada), [mirada.bandas, areas, deEntrada]);
  /** `undefined`, la ventana de sumar está cerrada; `null`, abierta y sin elegir todavía. */
  const [sumando, setSumando] = useState<Muestra | null | undefined>(undefined);
  const datos = useLosDatos(rango, useMemo(() => (sumando ? [...bandas, sumando] : bandas), [bandas, sumando]));
  useEffect(() => {
    const ids = ejerciciosDe(datos.sesiones).map((e) => e.id);
    setSuyos((antes) => (antes.join() === ids.join() ? antes : ids));
  }, [datos.sesiones]);
  const [pasando, setPasando] = useState<string | null>(null);
  const fijo = mirada.dia && mirada.dia >= rango.desde && mirada.dia <= rango.hasta ? mirada.dia : null;
  const [marcado, setMarcado] = useState<{ readonly dias: Rango; readonly listo: boolean; readonly lugares: readonly [number, number] } | null>(null);
  /** Un día elegido, mientras falta el otro. */
  const [desdeEse, setDesdeEse] = useState<string | null>(null);
  const [llevando, setLlevando] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [viendoTodo, setViendoTodo] = useState(false);
  /** El día que se abrió entero. */
  const [entero, setEntero] = useState<string | null>(null);
  useBorradoresSinGuardar(id);
  const soltarElTramo = useCallback(() => {
    setMarcado(null);
    setDesdeEse(null);
  }, []);
  const fijar = useCallback(
    (dia: string | null) => {
      soltarElTramo();
      filtrar((f) => (f.dia === dia ? f : { ...f, dia }));
    },
    [filtrar, soltarElTramo],
  );
  const marcar = useCallback(
    (dias: Rango | null, listo: boolean, lugar = 0, hasta = lugar) => {
      setPasando(null);
      if (listo) setDesdeEse(null);
      setMarcado(dias && { dias, listo, lugares: [Math.min(lugar, hasta), Math.max(lugar, hasta)] });
      if (dias && listo && fijo) filtrar((f) => ({ ...f, dia: null }));
    },
    [filtrar, fijo],
  );
  // Con otras fechas, un tramo que ya no se ve entero no se dice.
  const elMarcado = marcado && adentroDe(marcado.dias, rango) ? marcado : null;
  const esperaElOtro = desdeEse !== null && desdeEse >= rango.desde && desdeEse <= rango.hasta ? desdeEse : null;
  const cursor = useMemo((): Cursor => {
    const dia = pasando ?? fijo;
    if (esperaElOtro) return { dia, lee: null, fijo, pasar: setPasando, fijar, tramo: entreDos(esperaElOtro, pasando ?? esperaElOtro), desde: esperaElOtro, marcar };
    if (elMarcado) return { dia: pasando, lee: elMarcado.listo ? pasando : null, fijo, pasar: setPasando, fijar, tramo: elMarcado.dias, desde: null, marcar };
    return { ...SIN_TRAMO, dia, lee: dia, fijo, pasar: setPasando, fijar, marcar };
  }, [pasando, fijo, fijar, esperaElOtro, elMarcado, marcar]);
  const paraLlevar = useMemo(() => {
    if (!llevando || !elMarcado) return null;
    const { sesiones, tomas } = datos;
    const suyosHoy = ejerciciosDe(sesiones);
    const enEstas = ejerciciosDe(enEsasFechas(sesiones, rango));
    const nombres = new Map(suyosHoy.map((e) => [e.id, e.nombre]));
    return loQueSePuedeLlevar(bandas, elMarcado.lugares, { elDeSiempre: elDeSiempre(sesiones, enEstas, hoy), unidadDe: (e) => enQueUnidad(sesiones, e), comoSeLlama: (e) => nombres.get(e) ?? null, pliegues: sumaDePliegues(tomas) });
  }, [llevando, elMarcado, datos, bandas, rango, hoy]);
  const verSoloEso = (dias: Rango): void => {
    soltarElTramo();
    filtrar((f) => ({ ...f, periodo: { tipo: 'fechas', ...dias }, dia: null }));
  };

  const proximas = useMemo(() => proximasDe(ficha), [ficha]);
  const etapas = useMemo(() => etapasDe(hoy, elPrimerDia(hoy), datos.planes, datos.revisiones), [hoy, datos.planes, datos.revisiones]);
  const conLasBandas = useCallback((cambio: (ahora: readonly Muestra[]) => readonly Muestra[]) => filtrar((f) => ({ ...f, bandas: paraLaDireccion(cambio(bandasQueSeVen(f.bandas, areas, deEntrada)), areas, deEntrada) })), [filtrar, areas, deEntrada]);
  /** Tocar un músculo o una medida: la banda de su área pasa a mostrarlo. */
  const llevar = useCallback<Llevar>((otra, de) => conLasBandas((ahora) => enLaBandaDelArea(ahora, otra, de)), [conLasBandas]);
  const elegir = useCallback((lugar: number, otra: Muestra) => conLasBandas((ahora) => conOtraMuestra(ahora, lugar, otra)), [conLasBandas]);
  const soltar = useCallback((l: Lugar) => conLasBandas((ahora) => sinUnLugar(ahora, l)), [conLasBandas]);
  /** Después de mover, sumar o quitar una, el foco va a la que quedó ahí. */
  const linea = useRef<HTMLElement>(null);
  const irALaBanda = useRef<number | null>(null);
  useEffect(() => {
    if (irALaBanda.current === null) return;
    const banda = linea.current?.querySelectorAll('.be-banda')[irALaBanda.current];
    irALaBanda.current = null;
    banda?.scrollIntoView({ block: 'nearest' });
    banda?.querySelector<HTMLElement>('.menu-de-acciones__boton')?.focus({ preventScroll: true });
  }, [bandas]);
  const cambiar = useMemo(
    (): CambiarLasBandas => ({
      mover: (lugar, cuanto) => {
        irALaBanda.current = lugar + cuanto;
        conLasBandas((ahora) => movida(ahora, lugar, cuanto));
      },
      quitar: (lugar) => {
        const esa = bandas[lugar]!;
        irALaBanda.current = Math.min(lugar, bandas.length - 2);
        conLasBandas((ahora) => sinLaDe(ahora, lugar));
        avisar({ texto: `Se quitó una banda de ${AREA[esa.area].nombre}.`, accion: { texto: 'Deshacer', alTocar: () => conLasBandas((ahora) => conLaQueEstaba(ahora, esa, lugar)) } });
      },
      sumar: () => setSumando(null),
      leer: () => setLeyendo(true),
      verTodo: () => setViendoTodo(true),
    }),
    [conLasBandas, avisar, bandas],
  );
  /** Las mismas fechas hasta hoy, corridas para atrás hasta que entre ese día. */
  const verDesde = useCallback((dia: string) => filtrar((f) => ({ ...f, periodo: { tipo: 'fechas', desde: dia < elPrimerDia(hoy) ? elPrimerDia(hoy) : dia, hasta: hoy }, dia })), [filtrar, hoy]);

  const empezo = (area: Area): string | null => {
    const plan = area === 'antropometria' ? null : loDeCadaArea(tablero)[area]?.activePlan;
    return plan ? fechaCivil(plan.activatedAt, zona) : null;
  };
  const come = areas.includes('nutricion');
  const entrena = areas.includes('entrenamiento');
  const mide = areas.includes('antropometria');
  // Sin entrenamiento ni una toma, el cuerpo no tendría qué decir: en su lugar va de dónde salen las calorías.
  const conCuerpo = entrena || datos.tomas.length > 0 || (mide && datos.comoMidio.leyendo);
  const reparto = come ? <RepartoDeLasCalorias rango={rango} datos={datos} /> : null;
  return (
    <div className="be-general">
      <Frase trozos={fraseDe(datos, ficha, empezo)} />
      {persona.pendientes === null ? <Falla texto="No se pudo leer lo que está pendiente con esta persona: puede haber algo que acá no se ve." reintentar={ficha.releer} /> : null}
      <div className="be-general__arriba" data-con-costado={conCuerpo || reparto ? '' : undefined}>
        <section ref={linea} className="be-general__linea" aria-label="Cómo viene">
          <Mando periodo={periodo} rango={rango} etapas={etapas} dia={fijo} alElegir={(p) => filtrar((f) => ({ ...f, periodo: p, dia: null }))} soltar={() => fijar(null)} verElDia={() => setEntero(fijo)} hastaOtroDia={() => {
              setDesdeEse(fijo);
              linea.current?.querySelector<HTMLElement>('.be-banda__dibujo')?.focus({ preventScroll: true });
            }}
            tramo={cursor.tramo ? <ElTramo dias={cursor.tramo} bandas={esperaElOtro || !elMarcado ? 1 : elMarcado.lugares[1] - elMarcado.lugares[0] + 1} como={esperaElOtro ? 'eligiendo' : elMarcado?.listo ? 'marcado' : 'arrastrando'} soltar={() => fijar(null)} llevar={come || entrena ? () => setLlevando(true) : null} verSoloEso={() => verSoloEso(cursor.tramo as Rango)} /> : null}
            vista={sinSaberCuales ? null : <LaVista bandas={bandas} datos={datos} vistas={vistas} poner={(otras) => conLasBandas(() => otras)} dejarEscritas={() => filtrar((f) => ({ ...f, bandas }))} />} />
          {sinSaberCuales && mirada.bandas === null ? <span className="be-espera be-general__bandas-que-vienen" role="status" aria-label="Leyendo qué se mira de esta persona" /> : <Partitura rango={rango} bandas={bandas} datos={datos} cursor={cursor} proximas={proximas} marcadas={esperaElOtro ? null : (elMarcado?.lugares ?? null)} alElegir={elegir} verDesde={verDesde} cambiar={cambiar} />}
          {vistas.falla ? <Falla texto={textoDelPorQue(vistas.falla, 'tus vistas guardadas')} reintentar={vistas.releer} /> : null}
          {datos.sinRevisiones ? <Falla texto={textoDelPorQue(datos.sinRevisiones, 'sus revisiones anteriores')} reintentar={datos.releerRevisiones} /> : null}
        </section>
        {conCuerpo ? <ElCuerpo rango={rango} datos={datos} cursor={cursor} bandas={bandas} llevar={llevar} soltar={soltar} /> : reparto}
      </div>
      <EnTresColumnas
        partes={[
          ['abierto', <LoQueEstaAbierto key="abierto" />],
          ['ultimo', alVerse(<LoUltimo verTodo={() => setViendoTodo(true)} />)],
          ['conto', alVerse(<LoQueConto />)],
          ['semanas', alVerse(<ChequeoSemanal datos={datos} />)],
          conCuerpo && reparto ? ['reparto', alVerse(reparto)] : null,
          entrena ? ['trabaja', <QueTrabaja key="trabaja" rango={rango} datos={datos} dia={cursor.dia} bandas={bandas} llevar={llevar} />] : null,
          mide ? ['movio', <LoQueMasSeMovio key="movio" rango={rango} datos={datos} bandas={bandas} llevar={llevar} />] : null,
          ['notas', alVerse(<TusNotas />)],
          ['carga', alVerse(<LoQueCarga rango={rango} dia={cursor.dia} verElPeso={mide ? () => llevar({ area: 'antropometria', que: 'medida', medida: 'peso' }) : null} />)],
        ]}
      />
      {elMarcado && paraLlevar ? (
        <VentanaDeLlevar
          dias={elMarcado.dias}
          {...paraLlevar}
          alCerrar={() => setLlevando(false)}
          alLlevar={() => {
            setLlevando(false);
            soltarElTramo();
          }}
        />
      ) : null}
      {leyendo ? <ComoSeLee bandas={bandas} rango={elMarcado?.dias ?? rango} datos={datos} alCerrar={() => setLeyendo(false)} /> : null}
      {viendoTodo ? <LaLinea alCerrar={() => setViendoTodo(false)} /> : null}
      {entero ? <ElDia dia={entero} alIr={setEntero} alCerrar={() => setEntero(null)} alSalir={() => setEntero(null)} /> : null}
      {sumando === undefined ? null : (
        <VentanaDeSumar
          rango={rango}
          bandas={bandas}
          datos={datos}
          proximas={proximas}
          elegida={sumando}
          alElegir={setSumando}
          alSumar={(m) => {
            irALaBanda.current = dondeSeSuma(bandas, m);
            setSumando(undefined);
            conLasBandas((ahora) => conUnaMas(ahora, m));
          }}
          alCerrar={() => setSumando(undefined)}
          verDesde={verDesde}
        />
      )}
    </div>
  );
}

/** Para cuándo quedó acordada. Una que ya se hizo y falta aplicar no se cuenta como vencida: `lectura.ts` ya lo decidió. */
function proximasDe({ tablero, persona, hoy }: FichaAbierta): Partial<Record<Area, string>> {
  const lo = loDeCadaArea(tablero);
  const suya = (area: Area, dia: string | null | undefined): Partial<Record<Area, string>> =>
    dia && (dia >= hoy || persona.pendientes?.some((p) => p.area === area && p.que === 'vencida')) ? { [area]: dia } : {};
  return { ...suya('nutricion', lo.nutricion?.activePlan?.nextReviewAt), ...suya('entrenamiento', lo.entrenamiento?.activePlan?.nextReviewAt) };
}

function fraseDe(datos: LosDatos, ficha: FichaAbierta, empezo: (area: Area) => string | null): Trozo[] | null {
  const { hoy, areas, persona } = ficha;
  const { comoComio, comoEntreno, comoMidio, revisiones, revisionesListas } = datos;
  const come = areas.includes('nutricion');
  const entrena = areas.includes('entrenamiento');
  const falta = (c: { readonly vacio: boolean; readonly leyendo: boolean }): boolean => c.vacio && c.leyendo;
  if (!revisionesListas || (come && falta(comoComio.kcal)) || (entrena && falta(comoEntreno)) || (!come && !entrena && falta(comoMidio))) return null;
  const deComidas = desdeCuando('nutricion', hoy, revisiones, empezo('nutricion'));
  const deSesiones = desdeCuando('entrenamiento', hoy, revisiones, empezo('entrenamiento'));
  // Si de esos días falta leer algo no se cuenta: «no hay» o «5 de 20» podría no ser cierto.
  const sinComidas = come && sinLeerEn(comoComio.kcal.sinLeer, { desde: deComidas.desde, hasta: hoy });
  const sinSesiones = entrena && sinLeerEn(comoEntreno.sinLeer, { desde: deSesiones.desde, hasta: hoy });
  if ((sinComidas && comoComio.kcal.leyendo) || (sinSesiones && comoEntreno.leyendo)) return null;
  const lo = resumenDe(datos.comido.kcal, { desde: deComidas.desde, hasta: hoy }, hoy);
  const hechas = enEsasFechas(datos.sesiones, { desde: deSesiones.desde, hasta: hoy }).filter(realizada).length;
  const proximas = proximasDe(ficha);
  const [proxima, otra] = Object.entries(proximas)
    .filter(([, dia]) => dia >= hoy)
    .sort(([, a], [, b]) => a.localeCompare(b));
  return laFrase({
    hoy,
    comidas: come && !sinComidas && !comoComio.kcal.vacio && !noSeEsperaNada('nutricion', ficha.tablero) ? { desde: deComidas, con: lo.conRegistro, de: lo.dias, hoy: datos.comido.kcal.porDia.has(hoy) } : null,
    sesiones: entrena && !sinSesiones && !comoEntreno.vacio && !noSeEsperaNada('entrenamiento', ficha.tablero) && seCuentanLasSesiones(deSesiones.desde, hoy, hechas) ? { desde: deSesiones, hechas } : null,
    toma: datos.tomas.at(-1)?.dia ?? null,
    pendientes: persona.pendientes ?? [],
    proxima: proxima ? { area: proxima[0] as Area, dia: proxima[1], ...(otra?.[1] === proxima[1] ? { tambien: otra[0] as Area } : {}) } : null,
  });
}

function Frase({ trozos }: { trozos: readonly Trozo[] | null }) {
  if (trozos === null) return <span className="be-espera be-general__frase-que-viene" role="status" aria-label="Leyendo cómo viene" />;
  if (trozos.length === 0) return null;
  return <p className="be-general__frase">{trozos.map((t, i) => (t.fuerte ? <strong key={i}>{t.texto}</strong> : <span key={i}>{t.texto}</span>))}</p>;
}
