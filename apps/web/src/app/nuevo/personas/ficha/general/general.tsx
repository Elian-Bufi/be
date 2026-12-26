'use client';

/**
 * General: cómo viene la persona, de un vistazo. Arriba, una frase con hechos; después sus bandas sobre las mismas fechas y, al lado, el
 * cuerpo; abajo, lo que está abierto, lo que contó y lo último que pasó.
 * - **Sirve con las tres áreas, con dos o con una:** cada parte sale de lo que se puede ver, y lo que no se ve no deja un hueco.
 * - **De quien recién empieza** no hay nada para dibujar: se dice qué hay y qué falta.
 * - **Lo que se mira va en la dirección** (`mirada.ts`): las fechas, qué muestra cada banda y el día en que se dejó el cursor.
 */
import { diasEntreFechas, fechaCivil } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { AREA, type Area } from '../../lectura';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { hrefDelDia, hrefDeLaToma } from '../rutas';
import { useFicha, type FichaAbierta } from '../usar-ficha';
import './banda.css';
import './general.css';
import type { Cursor } from './banda';
import { CuandoSeVe, EnTresColumnas, LoQueCarga, LoQueConto, LoQueEstaAbierto, LoQueMasSeMovio, LoUltimo, QueTrabaja, RepartoDeLasCalorias, TusNotas } from './debajo';
import { ElCuerpo } from './el-cuerpo';
import { enEsasFechas, realizada } from './entrenamiento';
import { comoEmpieza, desdeCuando, etapasDe, laFrase, laFraseDeQuienEmpieza, loDeCadaArea, sinNadaTodavia, type Trozo } from './hechos';
import { Mando, type DeEseDia } from './mando';
import type { Lugar } from './lugar';
import { bandasQueSeVen, conOtraMuestra, conUnaMas, dondeSeSuma, elPrimerDia, elQueSeVe, enLaBandaDelArea, hrefDeLaMirada, leerMirada, movida, paraLaDireccion, rangoDe, sinLaDe, sinUnLugar, type Llevar, type Mirada, type Muestra } from './mirada';
import { resumenDe } from './nutricion';
import { Partitura, type CambiarLasBandas } from './partitura';
import { VentanaDeSumar } from './sumar';
import { useLosDatos, type LosDatos } from './usar-datos';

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
        ]}
      />
    </div>
  );
}

const alVerse = (parte: ReactNode) => <CuandoSeVe>{parte}</CuandoSeVe>;
function ConLoQueHay() {
  const ficha = useFicha();
  const { areas, hoy, id, zona, tablero, persona, avisar } = ficha;
  const { filtros: mirada, filtrar } = useEnLaDireccion(COMO, useSearchParams());
  const periodo = useMemo(() => elQueSeVe(mirada.periodo, hoy), [mirada.periodo, hoy]);
  const rango = useMemo(() => rangoDe(periodo, hoy), [periodo, hoy]);
  const bandas = useMemo(() => bandasQueSeVen(mirada.bandas, areas), [mirada.bandas, areas]);
  /** `undefined`, la ventana de sumar está cerrada; `null`, abierta y sin elegir todavía. */
  const [sumando, setSumando] = useState<Muestra | null | undefined>(undefined);
  const datos = useLosDatos(rango, useMemo(() => (sumando ? [...bandas, sumando] : bandas), [bandas, sumando]));
  const [pasando, setPasando] = useState<string | null>(null);
  const fijo = mirada.dia && mirada.dia >= rango.desde && mirada.dia <= rango.hasta ? mirada.dia : null;
  const fijar = useCallback((dia: string | null) => filtrar((f) => ({ ...f, dia })), [filtrar]);
  const cursor = useMemo((): Cursor => ({ dia: pasando ?? fijo, fijo, pasar: setPasando, fijar }), [pasando, fijo, fijar]);

  const proximas = useMemo(() => proximasDe(ficha), [ficha]);
  const etapas = useMemo(() => etapasDe(hoy, elPrimerDia(hoy), datos.planes, datos.revisiones), [hoy, datos.planes, datos.revisiones]);
  const conLasBandas = useCallback((cambio: (ahora: readonly Muestra[]) => readonly Muestra[]) => filtrar((f) => ({ ...f, bandas: paraLaDireccion(cambio(bandasQueSeVen(f.bandas, areas)), areas) })), [filtrar, areas]);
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
        irALaBanda.current = Math.min(lugar, bandas.length - 2);
        conLasBandas((ahora) => sinLaDe(ahora, lugar));
        avisar({ texto: `Se quitó una banda de ${AREA[bandas[lugar]!.area].nombre}.`, accion: { texto: 'Deshacer', alTocar: () => conLasBandas(() => bandas) } });
      },
      sumar: () => setSumando(null),
    }),
    [conLasBandas, avisar, bandas],
  );
  /** Las mismas fechas hasta hoy, corridas para atrás hasta que entre ese día. */
  const verDesde = useCallback((dia: string) => filtrar((f) => ({ ...f, periodo: { tipo: 'fechas', desde: dia < elPrimerDia(hoy) ? elPrimerDia(hoy) : dia, hasta: hoy }, dia })), [filtrar, hoy]);

  const deEseDia = useMemo((): DeEseDia[] => {
    if (!fijo) return [];
    const { comido, sesiones, tomas } = datos;
    return [
      ...(comido.kcal.porDia.has(fijo) ? [{ texto: 'Ver sus comidas', href: hrefDelDia(id, 'nutricion', fijo) }] : []),
      ...(sesiones.some((s) => s.dia === fijo) ? [{ texto: 'Ver la sesión', href: hrefDelDia(id, 'entrenamiento', fijo) }] : []),
      ...tomas.filter((t) => t.dia === fijo).slice(-1).map((t) => ({ texto: 'Ver la toma', href: hrefDeLaToma(id, t.id) })),
    ];
  }, [fijo, datos, id]);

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
          <Mando periodo={periodo} rango={rango} etapas={etapas} dia={fijo} deEseDia={deEseDia} alElegir={(p) => filtrar((f) => ({ ...f, periodo: p, dia: null }))} soltar={() => fijar(null)} />
          <Partitura rango={rango} bandas={bandas} datos={datos} cursor={cursor} proximas={proximas} alElegir={elegir} verDesde={verDesde} cambiar={cambiar} />
          {datos.sinRevisiones ? <Falla texto={textoDelPorQue(datos.sinRevisiones, 'sus revisiones anteriores')} reintentar={datos.releerRevisiones} /> : null}
        </section>
        {conCuerpo ? <ElCuerpo rango={rango} datos={datos} cursor={cursor} bandas={bandas} llevar={llevar} soltar={soltar} /> : reparto}
      </div>
      <EnTresColumnas
        partes={[
          ['abierto', <LoQueEstaAbierto key="abierto" />],
          ['ultimo', alVerse(<LoUltimo />)],
          ['conto', alVerse(<LoQueConto />)],
          conCuerpo && reparto ? ['reparto', alVerse(reparto)] : null,
          entrena ? ['trabaja', <QueTrabaja key="trabaja" rango={rango} datos={datos} dia={cursor.dia} bandas={bandas} llevar={llevar} />] : null,
          mide ? ['movio', <LoQueMasSeMovio key="movio" rango={rango} datos={datos} bandas={bandas} llevar={llevar} />] : null,
          ['notas', alVerse(<TusNotas />)],
          ['carga', alVerse(<LoQueCarga rango={rango} dia={cursor.dia} verElPeso={mide ? () => llevar({ area: 'antropometria', que: 'medida', medida: 'peso' }) : null} />)],
        ]}
      />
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
  const lo = resumenDe(datos.comido.kcal, { desde: deComidas.desde, hasta: hoy }, hoy);
  const proximas = proximasDe(ficha);
  const [proxima] = Object.entries(proximas)
    .filter(([, dia]) => dia >= hoy)
    .sort(([, a], [, b]) => a.localeCompare(b));
  return laFrase({
    hoy,
    comidas: come && !comoComio.kcal.vacio ? { desde: deComidas, con: lo.conRegistro, de: lo.dias } : null,
    sesiones: entrena && !comoEntreno.vacio && diasEntreFechas(deSesiones.desde, hoy) > 0 ? { desde: deSesiones, hechas: enEsasFechas(datos.sesiones, { desde: deSesiones.desde, hasta: hoy }).filter(realizada).length } : null,
    toma: datos.tomas.at(-1)?.dia ?? null,
    pendientes: persona.pendientes ?? [],
    proxima: proxima ? { area: proxima[0] as Area, dia: proxima[1] } : null,
  });
}

function Frase({ trozos }: { trozos: readonly Trozo[] | null }) {
  if (trozos === null) return <span className="be-espera be-general__frase-que-viene" role="status" aria-label="Leyendo cómo viene" />;
  return <p className="be-general__frase">{trozos.map((t, i) => (t.fuerte ? <strong key={i}>{t.texto}</strong> : <span key={i}>{t.texto}</span>))}</p>;
}
