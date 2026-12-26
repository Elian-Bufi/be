'use client';

/**
 * Las revisiones de una persona: cómo está la próxima de cada área, el año con cada una en su día y la lista, con lo que miró, lo que
 * decidió y lo que dejó. La otra vista, la bitácora, mira lo mismo por lo que se decidió (`bitacora.tsx`).
 * - **Lo que se mira va en la dirección** (`?area=nutricion&revision=…`): se puede volver, recargar y mandar el enlace.
 * - **Una hecha se aplica en su cajón** (`aplicar.tsx`), y lo que se ve se vuelve a leer sin taparlo.
 * - **Preparar una** es una mesa a pantalla entera (`mesa/`), y también va en la dirección. Al registrarla se abre la que quedó.
 * - **Presentar el tiempo que se mira** es otra pantalla entera, de a una lámina (`presentar-el-tiempo.tsx`). Presentar una sola revisión, con su
 *   PDF y sus imágenes, sigue en su cajón: sus caminos están en `caminos.ts`.
 */
import { sumarDias } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { useBorradoresSinGuardar } from '../../../datos/borradores-de-revisiones';
import { NoEsta } from '../../../piezas/no-esta';
import { Segmento } from '../../../piezas/segmento';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { useMirado } from '../../../piezas/usar-mirado';
import { AREA } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { useFicha } from '../usar-ficha';
import { RevisionAbierta } from './abierta';
import { useAplicar, type Recien } from './aplicar';
import { LaBitacora } from './bitacora';
import { ElAnio, type FilaDelAnio } from './carril';
import { ComoSeLee, ConQueEjercicio, EnFrase, Fallas, QueTiempo, type AlFiltrar } from './comunes';
import { AREAS_CON_REVISION, enFrase, enRevisiones, hrefDeLoQueSeMira, leerLaDireccion, marcaEnPalabras, porUrgencia, type AreaConRevision, type Mirando } from './lectura';
import { ListaDeRevisiones, RevisionesQueVienen, SinNinguna } from './lista';
import { hrefDeLaMesaDeRevision, leerLaMesa, type MirandoLaMesa } from './mesa/direccion';
import { LaMesa, type Registrada } from './mesa/mesa';
import { PRESENTAR } from './presentar';
import { Presentar } from './presentar-el-tiempo';
import { adentro, ejeDe } from './tiempo';
import { useLoLeido, type LoLeido } from './usar-lo-leido';

const EN_LA_DIRECCION: EnLaDireccion<Mirando> = { parametro: 'revision', leer: leerLaDireccion, href: hrefDeLoQueSeMira };
/** Abrir la mesa y cerrarla. */
const LA_MESA: EnLaDireccion<MirandoLaMesa> = { parametro: 'preparar', leer: leerLaMesa, href: (m, area) => hrefDeLaMesaDeRevision({ ...m, preparar: AREAS_CON_REVISION.find((a) => a === area) ?? null }) };
/** Con la mesa abierta, lo que se mira adentro: sigue abierta. */
const EN_LA_MESA: EnLaDireccion<MirandoLaMesa> = { ...LA_MESA, href: (m) => hrefDeLaMesaDeRevision(m) };
/** Lo que se deja a la derecha de la próxima acordada, o de hoy: que su marca no quede contra el borde. */
const AIRE = 9;

export function Revisiones() {
  const ficha = useFicha();
  const parametros = useSearchParams();
  const { filtros: mirando, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_LA_DIRECCION, parametros);
  const mesa = useEnLaDireccion(LA_MESA, parametros);
  const { filtros: mirandoLaMesa, filtrar: mirarEnLaMesa } = useEnLaDireccion(EN_LA_MESA, parametros);
  const presentar = useEnLaDireccion(PRESENTAR, parametros);
  const leido = useLoLeido(ficha, mirando);
  useBorradoresSinGuardar(ficha.id);
  /** La que se acaba de registrar o de aplicar, con lo que pasó. Recién registrada, todavía no está entre las leídas. */
  const [recien, setRecien] = useState<Recien | null>(null);
  const alAplicar = (id: string, dice: string) => {
    setRecien({ id, dice, porQueNo: null });
    leido.releerEnSilencio();
    ficha.releer();
  };
  const { aplicar } = useAplicar(leido.quien, alAplicar);
  const alRegistrar = async ({ id, area, yAplicarla }: Registrada) => {
    setRecien({ id, dice: yAplicarla ? null : 'Quedó registrada.', porQueNo: null });
    mirarEnLaMesa((m) => ({ ...m, preparar: null, revision: id }));
    const no = yAplicarla ? await aplicar(area, id) : null;
    if (no) setRecien({ id, dice: 'Quedó registrada.', porQueNo: no });
    // Aplicada, ya se está volviendo a leer.
    if (yAplicarla && !no) return;
    leido.releerEnSilencio();
    ficha.releer();
  };
  if (leido.areas.length === 0) return <p className="be-vacio">Las revisiones son de Nutrición y de Entrenamiento: de esta persona no ves ninguna de las dos.</p>;
  const deAdentro = { leido, mirando, alAbrir: abrir, alPreparar: mesa.abrir, alFiltrar: filtrar };
  const laAbierta = abierto ? (leido.todas.find((r) => r.id === abierto) ?? null) : null;
  return (
    <div className="be-rev">
      <Fallas leido={leido} />
      {leido.pidiendo ? <RevisionesQueVienen /> : mirando.vista === 'bitacora' ? <LaBitacora {...deAdentro} /> : <LasRevisiones abierta={laAbierta?.id ?? null} alPresentar={() => presentar.abrir('1')} {...deAdentro} />}
      {laAbierta ? (
        <RevisionAbierta leido={leido} revision={laAbierta} identidadId={ficha.identidadId} recien={recien?.id === laAbierta.id ? recien : null} alPasar={abrir} alPreparar={mesa.abrir} alAplicar={alAplicar} alCerrar={cerrar} />
      ) : abierto && !leido.pidiendo && abierto !== recien?.id ? (
        <NoEsta que="esa revisión" puedeSer="de un área que hoy no ves" todos={hrefDeLoQueSeMira({ ...mirando, area: null })} enFemenino reintentar={leido.fallas[0]?.reintentar ?? null} alCerrar={cerrar} />
      ) : null}
      {presentar.abierto && !leido.pidiendo && !mirandoLaMesa.preparar && !laAbierta ? <Presentar ficha={ficha} leido={leido} lamina={presentar.abierto} alPasar={(n) => presentar.abrir(String(n))} alCerrar={presentar.cerrar} /> : null}
      {mirandoLaMesa.preparar ? <LaMesa key={mirandoLaMesa.preparar} ficha={ficha} leido={leido} area={mirandoLaMesa.preparar} mirando={mirandoLaMesa} alMirar={mirarEnLaMesa} alCerrar={mesa.cerrar} alRegistrar={(r) => void alRegistrar(r)} /> : null}
    </div>
  );
}

function LasRevisiones({ leido, mirando, abierta, alAbrir, alPreparar, alPresentar, alFiltrar }: { leido: LoLeido; mirando: Mirando; abierta: string | null; alAbrir: (id: string) => void; alPreparar: (area: AreaConRevision) => void; alPresentar: () => void; alFiltrar: AlFiltrar }) {
  const { hoy, tramo, todas, seguimientos, estados } = leido;
  const area = mirando.area && leido.areas.includes(mirando.area) ? mirando.area : null;
  const deEseTiempo = useMemo(() => todas.filter((r) => adentro(tramo, r.dia)), [todas, tramo]);
  const lista = useMemo(() => (area ? deEseTiempo.filter((r) => r.area === area) : deEseTiempo), [deEseTiempo, area]);
  const { mirado, mirar } = useMirado(useMemo(() => new Set(deEseTiempo.map((r) => r.id)), [deEseTiempo]));
  const elMirado = mirado ? (deEseTiempo.find((r) => r.id === mirado) ?? null) : null;
  const enElAnio = tramo.hasta === hoy;
  const eje = useMemo(() => {
    const proximas = enElAnio ? estados.flatMap((e) => (e.que === 'acordada' && e.dia ? [e.dia] : [])).sort() : [];
    return ejeDe(tramo, enElAnio ? sumarDias(proximas.at(-1) ?? hoy, AIRE) : null);
  }, [tramo, estados, enElAnio, hoy]);
  const filas = useMemo<FilaDelAnio[]>(
    () =>
      seguimientos
        .filter((s) => s.estado !== null)
        .map((s) => {
          const estado = estados.find((e) => e.area === s.area);
          return { area: s.area, revisiones: s.revisiones.filter((r) => adentro(tramo, r.dia)).reverse(), planes: leido.rigio[s.area]?.planes ?? [], proxima: enElAnio && estado && (estado.que === 'acordada' || estado.que === 'vencida' || estado.que === 'hoy') ? estado.dia : null };
        }),
    [seguimientos, estados, tramo, leido.rigio, enElAnio],
  );
  const abiertas = seguimientos.filter((s) => s.estado === 'abierto').map((s) => s.area);
  /** Un área que no se pudo leer no va en cero: no lleva número, y la suma tampoco. */
  const sinLeer = (a: AreaConRevision | null): boolean => leido.fallas.some((f) => a === null || f.area === a);

  return (
    <>
      <div className="be-rev__arriba">
        <p className="be-frase">
          <EnFrase de={enFrase(estados, hoy)} />
        </p>
        <div className="be-cabeza__acciones">
          {[...estados]
            .sort(porUrgencia)
            .filter((e) => abiertas.includes(e.area))
            .map((e, i) => {
              const clase = i === 0 ? 'be-boton' : 'be-boton be-boton--secundario';
              const { nombre } = AREA[e.area];
              return e.revisionId ? (
                <button key={e.area} type="button" className={clase} aria-haspopup="dialog" onClick={() => alAbrir(e.revisionId as string)}>
                  Aplicar la de {nombre}
                </button>
              ) : (
                <button key={e.area} type="button" className={clase} aria-haspopup="dialog" onClick={() => alPreparar(e.area)}>
                  Revisar {nombre}
                </button>
              );
            })}
          {deEseTiempo.length > 0 ? (
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={alPresentar}>
              <Icono nombre="empezar" tamano={15} />
              Presentar<span className="visualmente-oculto"> este tiempo</span>
            </button>
          ) : null}
        </div>
      </div>
      {filas.length > 0 ? <ElAnio filas={filas} eje={eje} hoy={hoy} mirada={mirado ?? abierta} alMirar={mirar} alAbrir={alAbrir} /> : null}
      {todas.length > 0 ? (
        <>
          <div className="be-filtros be-rev__filtros">
            {leido.areas.length > 1 ? (
              <Segmento
                etiqueta="De qué área"
                valor={area ?? 'todas'}
                opciones={[{ valor: 'todas' as const, texto: 'Todas', cuantas: sinLeer(null) ? null : deEseTiempo.length }, ...leido.areas.map((a) => ({ valor: a, texto: AREA[a].nombre, cuantas: sinLeer(a) ? null : deEseTiempo.filter((r) => r.area === a).length, icono: <IconoDelArea area={a} /> }))]}
                alElegir={(v: AreaConRevision | 'todas') => alFiltrar((m) => ({ ...m, area: v === 'todas' ? null : v }))}
              />
            ) : (
              <h2>{enRevisiones(deEseTiempo.length)}</h2>
            )}
            <QueTiempo leido={leido} mirando={mirando} alFiltrar={alFiltrar} />
            {area !== 'nutricion' ? <ConQueEjercicio leido={leido} alFiltrar={alFiltrar} /> : null}
            <p className="be-nota be-rev__dice" aria-hidden="true">
              {elMirado ? marcaEnPalabras(elMirado, hoy) : 'Cada una con el período que miró.'}
            </p>
            <ComoSeLee />
          </div>
          <p className="visualmente-oculto" role="status">
            {enRevisiones(lista.length)}
          </p>
          {lista.length > 0 ? <ListaDeRevisiones key={`${area}|${tramo.desde}`} leido={leido} lista={lista} mirada={mirado} abierta={abierta} alMirar={mirar} alAbrir={alAbrir} /> : area && sinLeer(area) ? null : <p className="be-vacio">Ninguna en este tiempo.</p>}
        </>
      ) : leido.fallas.length === 0 && abiertas.length > 0 ? (
        <SinNinguna areas={abiertas} hoy={hoy} />
      ) : null}
    </>
  );
}
