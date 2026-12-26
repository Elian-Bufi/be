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
import { useCallback, useMemo, useState } from 'react';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import type { Area } from '../../lectura';
import { hrefDelDia, hrefDeLaToma } from '../rutas';
import { useFicha, type FichaAbierta } from '../usar-ficha';
import './banda.css';
import './general.css';
import type { Cursor } from './banda';
import { enEsasFechas, realizada } from './entrenamiento';
import { desdeCuando, etapasDe, laFrase, loDeCadaArea, type Trozo } from './hechos';
import { Mando, type DeEseDia } from './mando';
import { bandasQueSeVen, conOtraMuestra, elPrimerDia, hrefDeLaMirada, leerMirada, rangoDe, type Mirada, type Muestra } from './mirada';
import { resumenDe } from './nutricion';
import { Partitura } from './partitura';
import { useLosDatos, type LosDatos } from './usar-datos';

const COMO: EnLaDireccion<Mirada> = { parametro: 'dia', leer: leerMirada, href: (m) => hrefDeLaMirada(m) };

export function General() {
  const ficha = useFicha();
  const { areas, hoy, id, zona, tablero, persona } = ficha;
  const { filtros: mirada, filtrar } = useEnLaDireccion(COMO, useSearchParams());
  const { periodo } = mirada;
  const rango = useMemo(() => rangoDe(periodo, hoy), [periodo, hoy]);
  const bandas = useMemo(() => bandasQueSeVen(mirada.bandas, areas), [mirada.bandas, areas]);
  const datos = useLosDatos(rango, bandas);
  const [pasando, setPasando] = useState<string | null>(null);
  const fijo = mirada.dia && mirada.dia >= rango.desde && mirada.dia <= rango.hasta ? mirada.dia : null;
  const fijar = useCallback((dia: string | null) => filtrar((f) => ({ ...f, dia })), [filtrar]);
  const cursor = useMemo((): Cursor => ({ dia: pasando ?? fijo, fijo, pasar: setPasando, fijar }), [pasando, fijo, fijar]);

  const proximas = useMemo(() => proximasDe(ficha), [ficha]);
  const etapas = useMemo(() => etapasDe(hoy, elPrimerDia(hoy), datos.planes, datos.revisiones), [hoy, datos.planes, datos.revisiones]);
  const elegir = useCallback((lugar: number, otra: Muestra) => filtrar((f) => ({ ...f, bandas: conOtraMuestra(bandasQueSeVen(f.bandas, areas), lugar, otra) })), [filtrar, areas]);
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
  return (
    <div className="be-general">
      <Frase trozos={fraseDe(datos, ficha, empezo)} />
      {persona.pendientes === null ? <Falla texto="No se pudo leer lo que está pendiente con esta persona: puede haber algo que acá no se ve." reintentar={ficha.releer} /> : null}
      <section className="be-general__linea" aria-label="Cómo viene">
        <Mando periodo={periodo} rango={rango} etapas={etapas} dia={fijo} deEseDia={deEseDia} alElegir={(p) => filtrar((f) => ({ ...f, periodo: p, dia: null }))} soltar={() => fijar(null)} />
        <Partitura rango={rango} bandas={bandas} datos={datos} cursor={cursor} proximas={proximas} alElegir={elegir} verDesde={verDesde} />
      </section>
      {datos.sinRevisiones ? <Falla texto={textoDelPorQue(datos.sinRevisiones, 'sus revisiones anteriores')} reintentar={datos.releerRevisiones} /> : null}
    </div>
  );
}

/** Para cuándo quedó acordada. Una que ya se hizo y falta aplicar no se cuenta como vencida: `lectura.ts` ya lo decidió. */
function proximasDe({ tablero, persona, hoy }: FichaAbierta): Partial<Record<Area, string>> {
  const lo = loDeCadaArea(tablero);
  const suya = (area: Area, dia: string | null | undefined): Partial<Record<Area, string>> => {
    const civil = dia?.slice(0, 10);
    if (!civil) return {};
    return civil >= hoy || persona.pendientes?.some((p) => p.area === area && p.que === 'vencida') ? { [area]: civil } : {};
  };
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
