'use client';

/**
 * La bitácora de una persona: cada decisión que se tomó, por qué y cómo siguió, con lo que BE ya guarda (`decisiones.ts`).
 * - **Arriba, el año con una medida por área** y cada decisión en su día. Se elige una y abajo está entera; con las flechas se pasa a la
 *   de al lado.
 * - **Más abajo, todas por fecha:** es lo mismo en palabras, para leer de corrido.
 * - **De entrada, las que cambiaron algo.** Las veces que se siguió igual, y las que falta aplicar, con un toque.
 */
import { cantidad } from '@be/domain';
import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { useLosEjercicios } from '../../../datos/plantillas';
import { useSuPeso, useSusSesiones } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Segmento } from '../../../piezas/segmento';
import { AREA } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { LosCarriles, type Carril } from './carriles';
import { ComoSeLeeLaBitacora, ConQueEjercicio, QueTiempo, type AlFiltrar } from './comunes';
import { cambioAlgo, comoSiguio, laFrase, lasDecisiones, lasDeUnArea, numerosDe, type Decision, type LoDeEseTiempo } from './decisiones';
import type { Mirando } from './lectura';
import { RevisionesQueVienen } from './lista';
import { laLinea, lasSemanas } from './series';
import { adentro, ejeDe, elDiaCorto } from './tiempo';
import { UnaDecision } from './una-decision';
import type { LoLeido } from './usar-lo-leido';

const JUNTO = '\u00a0';

export function LaBitacora({ leido, mirando, alAbrir, alFiltrar }: { leido: LoLeido; mirando: Mirando; alAbrir: (id: string) => void; alFiltrar: AlFiltrar }) {
  const { quien, hoy, tramo, seguimientos, rigio, kcal, carga, ejercicio } = leido;
  const empezados = useMemo(() => seguimientos.filter((s) => s.estado !== null), [seguimientos]);
  const [conComidas, conEntreno] = [empezados.some((s) => s.area === 'nutricion'), empezados.some((s) => s.area === 'entrenamiento')];
  const peso = useSuPeso(quien, conComidas && leido.verAntropometria ? tramo : null);
  const sesiones = useSusSesiones(quien, conEntreno ? tramo : null);
  const fotos = useLosEjercicios(quien.token, useMemo(() => (ejercicio?.exerciseId ? [ejercicio.exerciseId] : []), [ejercicio?.exerciseId]), quien.sesionPerdida);

  const delPeso = useMemo(() => (peso.lectura.tipo === 'lista' ? laLinea(peso.lectura.valor.puntos) : null), [peso.lectura]);
  const deEseTiempo = useMemo<LoDeEseTiempo>(() => ({ kcal, peso: delPeso, sesiones: sesiones.lectura.tipo === 'lista' ? sesiones.lectura.valor : null, carga: carga && ejercicio ? { puntos: carga, ejercicio } : null }), [kcal, delPeso, sesiones.lectura, carga, ejercicio]);

  const decisiones = useMemo(() => lasDecisiones(empezados.map((s) => lasDeUnArea(s, rigio[s.area]))).filter((d) => adentro(tramo, d.dia)), [empezados, rigio, tramo]);
  /** Sin todas las versiones no se sabe cuántas fueron ni cuál es la primera: no se cuentan ni se numeran. */
  const enteras = leido.fallas.length === 0 && empezados.every((s) => rigio[s.area]?.completo);
  const numeros = useMemo(() => (enteras ? numerosDe(decisiones) : new Map<string, number>()), [enteras, decisiones]);
  const cambiaron = useMemo(() => decisiones.filter(cambioAlgo), [decisiones]);
  // Si ninguna cambió nada, se ven las que hay: una bitácora vacía con revisiones adentro no se entiende.
  const lasQueSeVen = mirando.todas || cambiaron.length === 0 ? decisiones : cambiaron;
  const elegida = lasQueSeVen.find((d) => d.id === mirando.decision) ?? cambiaron.at(-1) ?? lasQueSeVen.at(-1) ?? null;

  const elegir = useCallback((id: string) => alFiltrar((m) => ({ ...m, decision: id })), [alFiltrar]);
  const cabeza = useRef<HTMLHeadingElement>(null);
  /** Desde la lista: la que se pide queda a la vista y con el foco, y no arriba, donde no se ve que cambió. */
  const verla = (id: string) => {
    elegir(id);
    cabeza.current?.focus({ preventScroll: true });
    cabeza.current?.scrollIntoView({ block: 'center' });
  };

  if (empezados.some((s) => rigio[s.area] === null) && leido.rigioSinLeer.length === 0) return <RevisionesQueVienen />;
  if (decisiones.length === 0) {
    // Lo que no se pudo leer ya está dicho arriba: que no haya ninguna no se sabe.
    if (leido.fallas.length > 0 || !enteras) return null;
    return (
      <>
        <div className="be-filtros be-rev__filtros">
          <QueTiempo leido={leido} mirando={mirando} alFiltrar={alFiltrar} />
        </div>
        <p className="be-vacio">{empezados.length === 0 ? 'Todavía no hay ninguna decisión. La primera es activar un plan: queda acá, con su porqué y lo que pasó después.' : 'Ninguna decisión en este tiempo.'}</p>
      </>
    );
  }

  const medida = leido.verAntropometria && mirando.medida !== 'kcal' && (delPeso === null ? peso.lectura.tipo === 'cargando' : delPeso.length > 0) ? 'peso' : 'kcal';
  const eje = ejeDe(tramo);
  const deCadaArea = (area: Decision['area']) => lasQueSeVen.filter((d) => d.area === area);
  const conSuUnidad = (valor: number, unidad: string): string => cantidad(valor, unidad).replace(' ', JUNTO);
  const carriles: Carril[] = [
    ...(conComidas
      ? [
          {
            area: 'nutricion' as const,
            nombre: (
              <Nombre dice={medida === 'kcal' ? 'Media de cada semana' : delPeso?.[0] ? `Empezó en ${conSuUnidad(delPeso[0].valor, 'kg')}` : null}>
                {leido.verAntropometria && (delPeso === null || delPeso.length > 0) ? (
                  <Desplegable
                    etiqueta="Con qué se mira Nutrición"
                    icono={<IconoDelArea area="nutricion" />}
                    valor={medida}
                    opciones={[
                      { valor: 'peso' as const, texto: 'Peso', detalle: 'De sus tomas' },
                      { valor: 'kcal' as const, texto: 'Calorías', detalle: 'La media de cada semana' },
                    ]}
                    alElegir={(v) => alFiltrar((m) => ({ ...m, medida: v === 'kcal' ? v : null }))}
                  />
                ) : (
                  <strong>Calorías</strong>
                )}
              </Nombre>
            ),
            dibujo: medida === 'peso' ? delPeso && { puntos: delPeso, unidad: 'kg' } : kcal && { semanas: lasSemanas(kcal.puntos, 'ENERGY', tramo, hoy), objetivo: kcal.objetivo },
            espera: medida === 'peso' ? peso.lectura.tipo === 'cargando' : !kcal && !leido.kcalSinLeer,
            queda: medida === 'peso' && delPeso?.length ? conSuUnidad(delPeso.at(-1)!.valor, 'kg') : null,
            decisiones: deCadaArea('nutricion'),
          },
        ]
      : []),
    ...(conEntreno
      ? [
          {
            area: 'entrenamiento' as const,
            nombre: (
              <Nombre dice={carga?.[0] && ejercicio ? `Empezó en ${conSuUnidad(carga[0].valor, ejercicio.unidad)}` : leido.ejerciciosLeidos && !ejercicio ? 'Ningún ejercicio tiene carga anotada en este tiempo.' : null} foto={ejercicio ? <FotoDelEjercicio token={quien.token} sesionPerdida={quien.sesionPerdida} ficha={ejercicio.exerciseId ? fotos.ficha(ejercicio.exerciseId) : null} /> : null}>
                {leido.ejercicios.length > 1 ? <ConQueEjercicio leido={leido} alFiltrar={alFiltrar} /> : <strong>{ejercicio?.nombre ?? AREA.entrenamiento.nombre}</strong>}
              </Nombre>
            ),
            dibujo: carga && ejercicio && { puntos: carga, unidad: ejercicio.unidad },
            espera: !carga && !leido.cargaSinLeer && !(leido.ejerciciosLeidos && !ejercicio),
            queda: carga?.length && ejercicio ? conSuUnidad(carga.at(-1)!.valor, ejercicio.unidad) : null,
            decisiones: deCadaArea('entrenamiento'),
          },
        ]
      : []),
  ];
  const { cuanto, decisiones: cuantas, despues } = laFrase(cambiaron.length, leido.comienzo && leido.comienzo > tramo.desde ? { ...tramo, desde: leido.comienzo } : tramo, delPeso, deEseTiempo.carga);
  const en = elegida ? lasQueSeVen.indexOf(elegida) : -1;
  const [previa, siguiente] = [lasQueSeVen[en - 1] ?? null, lasQueSeVen[en + 1] ?? null];

  return (
    <>
      {peso.lectura.tipo === 'falla' && peso.lectura.motivo !== 'SIN_AREA' ? <Falla texto={textoDelPorQue(peso.lectura.motivo, 'su peso en ese tiempo')} reintentar={() => peso.releer()} /> : null}
      {sesiones.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(sesiones.lectura.motivo, 'sus sesiones de ese tiempo')} reintentar={() => sesiones.releer()} /> : null}
      <div className="be-rev__arriba">
        {enteras ? (
          <p className="be-frase">
            {cuanto}
            <strong>{cuantas}</strong>
            {despues}
          </p>
        ) : (
          <p className="be-frase">Lo que se pudo leer de sus decisiones.</p>
        )}
        <div className="be-filtros">
          <QueTiempo leido={leido} mirando={mirando} alFiltrar={alFiltrar} />
          {cambiaron.length > 0 && cambiaron.length < decisiones.length ? (
            <Segmento
              etiqueta="Qué decisiones se ven"
              valor={mirando.todas ? 'todas' : 'cambios'}
              opciones={[
                { valor: 'cambios' as const, texto: 'Con cambios', cuantas: cambiaron.length },
                { valor: 'todas' as const, texto: 'Todas', cuantas: decisiones.length },
              ]}
              alElegir={(v) => alFiltrar((m) => ({ ...m, todas: v === 'todas' }))}
            />
          ) : null}
          <ComoSeLeeLaBitacora />
        </div>
      </div>
      <LosCarriles carriles={carriles} eje={eje} hoy={hoy} elegida={elegida} numeros={numeros} alElegir={elegir} />
      {elegida ? <UnaDecision decision={elegida} numero={numeros.get(elegida.id) ?? null} de={cambiaron.length} leido={leido} deEseTiempo={deEseTiempo} cabeza={cabeza} previa={previa?.id ?? null} siguiente={siguiente?.id ?? null} alPasar={elegir} alAbrir={alAbrir} /> : null}
      {leido.parcial ? <p className="be-nota be-rev-parcial">Hay registros con otro profesional que no ves: no están en estos dibujos.</p> : null}
      {lasQueSeVen.length > 1 ? <PorFecha decisiones={lasQueSeVen} elegida={elegida?.id ?? null} numeros={numeros} deEseTiempo={deEseTiempo} hoy={hoy} alVer={verla} /> : null}
    </>
  );
}

function Nombre({ dice, foto = null, children }: { dice: string | null; foto?: ReactNode; children: ReactNode }) {
  return (
    <>
      {children}
      {foto || dice ? (
        <span className="be-rev-carril__empezo">
          {foto}
          {dice ? <small>{dice}</small> : null}
        </span>
      ) : null}
    </>
  );
}

/** Todas, de la última a la primera: qué se decidió y qué pasó hasta la que siguió. */
function PorFecha({ decisiones, elegida, numeros, deEseTiempo, hoy, alVer }: { decisiones: readonly Decision[]; elegida: string | null; numeros: ReadonlyMap<string, number>; deEseTiempo: LoDeEseTiempo; hoy: string; alVer: (id: string) => void }) {
  return (
    <section className="be-rev-libro" aria-labelledby="be-rev-libro">
      <h2 id="be-rev-libro">Por fecha</h2>
      <ol>
        {[...decisiones].reverse().map((d) => (
          <li key={d.id} data-tono={d.area} data-mirada={d.id === elegida ? '' : undefined}>
            <span className="be-rev-libro__numero" data-como={d.que} aria-hidden="true">
              {numeros.get(d.id)}
            </span>
            <time dateTime={d.dia}>{elDiaCorto(d.dia, hoy)}</time>
            <div>
              <h3>{d.titulo}</h3>
              <p className="be-nota">
                <IconoDelArea area={d.area} tamano={15} />
                {AREA[d.area].nombre}
              </p>
            </div>
            <p className="be-rev-libro__siguio">{comoSiguio(d, deEseTiempo, hoy).join(' ')}</p>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-pressed={d.id === elegida} onClick={() => alVer(d.id)}>
              Ver<span className="visualmente-oculto"> la del {elDiaCorto(d.dia, hoy)}, entera</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
