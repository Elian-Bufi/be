'use client';

/**
 * Las revisiones de una persona: cómo está la próxima de cada área, el año con cada una en su día y la lista, con lo que miró, lo que
 * decidió y lo que dejó. La otra vista, la bitácora, mira lo mismo por lo que se decidió (`bitacora.tsx`).
 * - **Lo que se mira va en la dirección** (`?area=nutricion&revision=…`): se puede volver, recargar y mandar el enlace.
 * - **Una hecha se aplica en su cajón** (`aplicar.tsx`), y lo que se ve se vuelve a leer sin taparlo.
 * - **Preparar una y presentarla** son otras pantallas: sus caminos están en `caminos.ts`.
 */
import { sumarDias } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { Aviso, useAviso } from '../../../piezas/aviso';
import { NoEsta } from '../../../piezas/no-esta';
import { Segmento } from '../../../piezas/segmento';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { useMirado } from '../../../piezas/usar-mirado';
import { AREA } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { hrefDeFicha } from '../rutas';
import { useFicha, type FichaAbierta } from '../usar-ficha';
import { RevisionAbierta } from './abierta';
import { LaBitacora } from './bitacora';
import { paraPreparar } from './caminos';
import { ElAnio, type FilaDelAnio } from './carril';
import { ComoSeLee, ConQueEjercicio, EnFrase, Fallas, Ir, QueTiempo, type AlFiltrar } from './comunes';
import { enFrase, enRevisiones, hrefDeLoQueSeMira, leerLaDireccion, marcaEnPalabras, porUrgencia, type AreaConRevision, type Mirando } from './lectura';
import { ListaDeRevisiones, RevisionesQueVienen, SinNinguna } from './lista';
import { adentro, ejeDe } from './tiempo';
import { useLoLeido, type LoLeido } from './usar-lo-leido';

const RUTA = hrefDeFicha('', 'revisiones').split('?')[0]!;
const EN_LA_DIRECCION: EnLaDireccion<Mirando> = { parametro: 'revision', leer: leerLaDireccion, href: hrefDeLoQueSeMira };
/** Lo que se deja a la derecha de la próxima acordada, o de hoy: que su marca no quede contra el borde. */
const AIRE = 9;

export function Revisiones() {
  const ficha = useFicha();
  const { filtros: mirando, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_LA_DIRECCION, useSearchParams());
  const leido = useLoLeido(ficha, mirando);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA);
  const alAplicar = (texto: string) => {
    avisar({ texto });
    leido.releerEnSilencio();
    ficha.releer();
  };
  if (leido.areas.length === 0) return <p className="be-vacio">Las revisiones son de Nutrición y de Entrenamiento: de esta persona no ves ninguna de las dos.</p>;
  const deAdentro = { leido, mirando, alAbrir: abrir, alFiltrar: filtrar };
  const laAbierta = abierto ? (leido.todas.find((r) => r.id === abierto) ?? null) : null;
  return (
    <div className="be-rev">
      <Fallas leido={leido} />
      {leido.pidiendo ? <RevisionesQueVienen /> : mirando.vista === 'bitacora' ? <LaBitacora {...deAdentro} /> : <LasRevisiones ficha={ficha} abierta={laAbierta?.id ?? null} {...deAdentro} />}
      {laAbierta ? (
        <RevisionAbierta leido={leido} revision={laAbierta} identidadId={ficha.identidadId} alPasar={abrir} alAplicar={alAplicar} alCerrar={cerrar} />
      ) : abierto && !leido.pidiendo ? (
        <NoEsta que="esa revisión" puedeSer="de un área que hoy no ves" todos={hrefDeLoQueSeMira({ ...mirando, area: null })} enFemenino reintentar={leido.fallas[0]?.reintentar ?? null} alCerrar={cerrar} />
      ) : null}
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
    </div>
  );
}

function LasRevisiones({ ficha, leido, mirando, abierta, alAbrir, alFiltrar }: { ficha: FichaAbierta; leido: LoLeido; mirando: Mirando; abierta: string | null; alAbrir: (id: string) => void; alFiltrar: AlFiltrar }) {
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
                <Ir key={e.area} a={paraPreparar(ficha.id, e.area)} texto={`Revisar ${nombre}`} className={clase} />
              );
            })}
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
