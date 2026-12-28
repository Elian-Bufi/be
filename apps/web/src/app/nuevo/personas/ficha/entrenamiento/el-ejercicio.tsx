'use client';

/**
 * Un ejercicio de la persona, al costado: su serie más pesada y cómo terminó la última vez, su año en un dibujo, qué pasó cuando repitió
 * una carga, la fuerza que se le estima y cada sesión.
 * - **El calentamiento** se ve en el día, no en la lista: acá se comparan las series que cuentan.
 * - **La fuerza es del ejercicio,** no de un músculo, y solo de los que tienen con qué estimarla.
 * - **«Para la revisión»** deja su carga, sus repeticiones y su esfuerzo para cuando se arme la próxima.
 */
import { entraEnLaEstimacion, MAXIMO_DE_GRAFICOS_ADJUNTOS, textoDelEsfuerzo, type PlanConObjetivos } from '@be/domain';
import { useMemo, useState } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useLecturaDeFuerza, type LecturaDeFuerza } from '../../../../pro/advisees/fuerza/lectura-de-fuerza';
import { alternarEnLaBandeja, claveDelElegido, estaEnLaBandeja, useBandeja } from '../../../../pro/advisees/resumen-del-area/bandeja';
import { sugeridoParaLaRevision } from '../../../../pro/advisees/seguimiento/para-la-revision-reglas';
import { useLoIndicado } from '../../../datos/entrenamiento';
import { useLosEjercicios } from '../../../datos/plantillas';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Parte } from '../../../piezas/parte';
import { SusMusculos } from '../../../piezas/sus-musculos';
import { Ventana } from '../../../piezas/ventana';
import { porPapel } from '../../../plantillas/habituales/lectura';
import { DEL_EJERCICIO } from '../revisiones/mesa/bandas';
import { hrefDeFicha } from '../rutas';
import { useFicha } from '../usar-ficha';
import { comoSerie, comoTermino, conCadaCarga, conQueSeMide, elTramoParaLaRevision, enPalabrasLoPedido, laMejor, lasSesionesCon, lasVeces, loUltimoQueEscribio, type ConUnaCarga, type LoQueHizoConElla, type Vez } from './ejercicio';
import { ElAnio } from './el-anio';
import { FuerzaEstimada, VentanasDeFuerza, type VentanaDeFuerza } from './fuerza-estimada';
import { conSuDia, cuantasSesiones, type Medida } from './lectura';
import { algunaDistinta, LasSeries, tieneSeries } from './series';
import type { LoHecho } from './usar-lo-hecho';

const NADA: ReadonlyMap<string, PlanConObjetivos | null> = new Map();
const SIN_PUNTOS = [] as const;
/** Cuántas se ven antes de pedir el resto. */
const CARGAS = 4;
const SESIONES = 6;

export function ElEjercicioAbierto({ lo, clave, alAbrirElDia, alCerrar }: { lo: LoHecho; clave: string; alAbrirElDia: (dia: string) => void; alCerrar: () => void }) {
  const { token, id, sesionPerdida, hoy } = useFicha();
  const este = lo.ejercicios.find((e) => e.clave === clave) ?? null;
  const exerciseId = este?.exerciseId ?? null;
  const conEl = useMemo(() => lasSesionesCon(lo.sesiones, clave), [lo, clave]);
  const planes = useMemo(() => (conEl.length > 0 ? [...new Set(conEl.map((s) => s.planId))].sort() : null), [conEl]);
  const indicado = useLoIndicado({ token, id, sesionPerdida }, planes);
  const deCadaVersion = indicado.lectura.tipo === 'lista' ? indicado.lectura.valor : NADA;
  const sinLoIndicado = indicado.lectura.tipo === 'falla' || [...deCadaVersion.values()].some((p) => p === null);
  const veces = useMemo(() => lasVeces(lo, clave, deCadaVersion), [lo, clave, deCadaVersion]);
  const fichas = useLosEjercicios(token, useMemo(() => (exerciseId ? [exerciseId] : []), [exerciseId]), sesionPerdida);
  const ficha = exerciseId ? fichas.ficha(exerciseId) : null;

  const seEstima = exerciseId !== null && entraEnLaEstimacion(exerciseId);
  const { lectura, recargar } = useLecturaDeFuerza(token, id, seEstima ? exerciseId : undefined, { sesionPerdida });
  // Al registrar una, lo que se veía sigue a la vista hasta que llega lo nuevo.
  const [ultima, setUltima] = useState<{ readonly de: string; readonly lectura: LecturaDeFuerza } | null>(null);
  if (lectura.tipo === 'lista' && ultima?.lectura !== lectura) setUltima({ de: clave, lectura });
  const fuerza = lectura.tipo === 'cargando' && ultima?.de === clave ? ultima.lectura : lectura;
  const [ventana, setVentana] = useState<VentanaDeFuerza | null>(null);
  const [guardado, setGuardado] = useState<{ readonly de: string; readonly dice: string } | null>(null);

  const medida = useMemo(() => conQueSeMide(veces), [veces]);
  const papeles = porPapel(ficha?.muscleZones ?? []);
  return (
    <>
      <div className="be-leer-cajon">
        <Ventana
          titulo={este?.nombre ?? 'Ejercicio'}
          bajada={veces.length > 0 ? `${cuantasSesiones(veces.length)}${veces.length === 1 ? ', el' : ' desde el'} ${diaDelAnioEnCurso(veces.at(-1)!.sesion.fecha, hoy)}` : null}
          ancho="cajon"
          queMuestra={clave}
          enLaDireccion
          alCerrar={alCerrar}
          pie={
            veces.length > 0 ? (
              <>
                <ParaLaRevision clave={clave} nombre={este!.nombre} veces={veces} medida={medida} />
                <Enlace href={hrefDeFicha(id, 'entrenamiento', 'registros', { con: clave })} className="be-boton be-boton--secundario">
                  Verlo en sus registros
                </Enlace>
              </>
            ) : null
          }
        >
          <div className="be-entreno-ejercicio">
            {este === null ? <p className="be-vacio">No encontramos ese ejercicio en sus sesiones.</p> : veces.length === 0 ? <p className="be-vacio">Está en su plan, y todavía no lo registró en ninguna sesión.</p> : null}
            {sinLoIndicado ? <Falla texto="No se pudo leer todo lo que estaba indicado: faltan la carga y el esfuerzo, y no se compara." reintentar={() => indicado.releer()} /> : null}
            {fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'su foto y sus músculos')} reintentar={fichas.releer} /> : null}
            {este ? (
              <div className="be-entreno-ejercicio__arriba">
                <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ficha} variante="large" enSuFicha />
                <LosNumeros lo={lo} veces={veces} medida={medida} />
              </div>
            ) : null}
            <ElAnio key={clave} lo={lo} veces={veces} estimaciones={fuerza.tipo === 'lista' ? (fuerza.apagado?.puntos ?? SIN_PUNTOS) : SIN_PUNTOS} />
            {seEstima ? <FuerzaEstimada lectura={fuerza} notacion={lo.notacion} novedad={guardado?.de === clave ? guardado.dice : null} reintentar={recargar} alAbrir={setVentana} /> : null}
            <AIgualCarga key={`cargas-${clave}`} lo={lo} veces={veces} />
            <SesionPorSesion key={`sesiones-${clave}`} lo={lo} veces={veces} alAbrirElDia={alAbrirElDia} />
            {papeles.principales.length + papeles.acompanan.length > 0 ? (
              <Parte titulo="Qué músculos trabaja">
                <SusMusculos {...papeles} />
              </Parte>
            ) : null}
          </div>
        </Ventana>
      </div>
      {ventana && exerciseId && fuerza.tipo === 'lista' ? <VentanasDeFuerza abierta={ventana} exerciseId={exerciseId} nombre={este!.nombre} fuerza={fuerza} notacion={lo.notacion} alAbrir={setVentana} alGuardar={(dice) => {
            setGuardado({ de: clave, dice });
            recargar();
          }} alReleer={recargar} alCerrar={() => setVentana(null)} /> : null}
    </>
  );
}

const CUAL_ES_LA_MEJOR: Readonly<Record<Medida, string>> = { kg: 'Su serie más pesada', lb: 'Su serie más pesada', s: 'Su serie más larga', rep: 'Su serie con más repeticiones' };

function LosNumeros({ lo, veces, medida }: { lo: LoHecho; veces: readonly Vez[]; medida: Medida | null }) {
  const { hoy } = useFicha();
  const mejor = medida ? laMejor(veces, medida) : null;
  const final = comoTermino(veces);
  const escribio = loUltimoQueEscribio(veces);
  const pedido = final ? enPalabrasLoPedido(final.serie.pedido, lo.notacion) : null;
  if (!mejor && !final) return escribio ? <blockquote>«{escribio.texto}»<small>Lo que escribió el {diaDelAnioEnCurso(escribio.fecha, hoy)}</small></blockquote> : null;
  return (
    <dl>
      {mejor && medida ? (
        <div>
          <dt>{CUAL_ES_LA_MEJOR[medida]}</dt>
          <dd>{comoSerie(mejor.serie)}</dd>
          <dd>{[textoDelEsfuerzo(mejor.serie.rir, lo.notacion), `el ${diaDelAnioEnCurso(mejor.fecha, hoy)}`].filter(Boolean).join(', ')}</dd>
        </div>
      ) : null}
      {final ? (
        <div>
          <dt>Cómo terminó la última vez</dt>
          <dd>{comoSerie(final.serie)}</dd>
          <dd>{[textoDelEsfuerzo(final.serie.rir, lo.notacion), `el ${diaDelAnioEnCurso(final.fecha, hoy)}`].filter(Boolean).join(', ')}</dd>
          {pedido ? <dd>Indicado: {pedido}</dd> : null}
        </div>
      ) : null}
    </dl>
  );
}

function AIgualCarga({ lo, veces }: { lo: LoHecho; veces: readonly Vez[] }) {
  const { hoy } = useFicha();
  const [todas, setTodas] = useState(false);
  const cargas = useMemo(() => conCadaCarga(veces, lo.notacion), [veces, lo.notacion]);
  if (cargas.length === 0) return null;
  return (
    <Parte titulo="A igual carga" bajada="Lo que hizo en cada serie, la primera vez que la usó y la última.">
      <ul className="be-entreno-cargas">
        {cargas.slice(0, todas ? undefined : CARGAS).map((c) => (
          <UnaCarga key={c.clave} de={c} hoy={hoy} />
        ))}
      </ul>
      {!todas && cargas.length > CARGAS ? <VerLasOtras cuantas={cargas.length - CARGAS} alTocar={() => setTodas(true)} /> : null}
    </Parte>
  );
}
const UnaCarga = ({ de: { carga, sesiones, primera, ultima }, hoy }: { de: ConUnaCarga; hoy: string }) => (
  <li>
    <span>
      <strong>{carga}</strong>
      <small>{cuantasSesiones(sesiones)}</small>
    </span>
    <LoQueHizo de={primera} hoy={hoy} />
    <Icono nombre="derecha" tamano={18} />
    <LoQueHizo de={ultima} hoy={hoy} />
  </li>
);
const LoQueHizo = ({ de: { fecha, cadaSerie, esfuerzo }, hoy }: { de: LoQueHizoConElla; hoy: string }) => (
  <span>
    <b>{cadaSerie}</b>
    <small>{[esfuerzo, `el ${diaDelAnioEnCurso(fecha, hoy)}`].filter(Boolean).join(', ')}</small>
  </span>
);

function SesionPorSesion({ lo, veces, alAbrirElDia }: { lo: LoHecho; veces: readonly Vez[]; alAbrirElDia: (dia: string) => void }) {
  const { hoy } = useFicha();
  const [cuantas, setCuantas] = useState(SESIONES);
  if (veces.length === 0) return null;
  return (
    <Parte titulo="Sesión por sesión" bajada={veces.slice(0, cuantas).some((v) => v.partes.some((p) => algunaDistinta(p.del))) ? 'Con borde, las series que se apartaron de lo indicado.' : undefined}>
      <ul className="be-entreno-veces">
        {veces.slice(0, cuantas).map(({ sesion, partes }) => (
          <li key={sesion.id}>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alAbrirElDia(sesion.fecha)}>
              <span className="visualmente-oculto">Abrir el </span>
              {conSuDia(sesion.fecha, hoy)}
            </button>
            <div>
              {partes.map(({ del }) => (
                <div key={del.hecho.prescriptionId}>
                  {del.hecho.enUnaFrase ? <p>«{del.hecho.enUnaFrase}»</p> : null}
                  {del.hecho.series.length > 0 ? <LasSeries de={{ ...del, aproximaciones: [] }} notacion={lo.notacion} /> : tieneSeries(del) ? <p>Solo el calentamiento</p> : null}
                  {del.hecho.enLugarDe ? <p className="be-nota">En lugar de {del.hecho.enLugarDe}</p> : del.indicado ? <p className="be-nota">{del.indicado}</p> : null}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {veces.length > cuantas ? <VerLasOtras cuantas={veces.length - cuantas} alTocar={() => setCuantas(veces.length)} /> : null}
    </Parte>
  );
}

const VerLasOtras = ({ cuantas, alTocar }: { cuantas: number; alTocar: () => void }) => (
  <div>
    <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alTocar}>
      {cuantas === 1 ? 'Ver la otra' : `Ver las otras ${cuantas}`}
    </button>
  </div>
);

/** Su carga, sus repeticiones y su esfuerzo, en la próxima revisión de Entrenamiento. Sin una carga no hay banda que dibujar. */
function ParaLaRevision({ clave, nombre, veces, medida }: { clave: string; nombre: string; veces: readonly Vez[]; medida: Medida | null }) {
  const { id, hoy } = useFicha();
  const [dice, setDice] = useState<string | null>(null);
  const bandeja = useBandeja(id, 'ENTRENAMIENTO');
  const tramo = elTramoParaLaRevision(veces, hoy);
  const graph = tramo && (medida === 'kg' || medida === 'lb') ? sugeridoParaLaRevision(DEL_EJERCICIO, { exerciseKey: clave, unidad: medida, serie: null }, null) : null;
  if (!tramo || !graph) return null;
  const puesto = estaEnLaBandeja(bandeja, claveDelElegido({ chart: 'ANALYSIS', graph }));
  return (
    <>
      <p className="be-nota be-entreno-ejercicio__dice" role="status">
        {dice}
      </p>
      <button
        type="button"
        className="be-boton be-boton--secundario"
        aria-pressed={puesto}
        onClick={() => {
          if (!puesto && bandeja.elegidos.length >= MAXIMO_DE_GRAFICOS_ADJUNTOS) return setDice(`Ya marcaste ${MAXIMO_DE_GRAFICOS_ADJUNTOS} para la revisión: sacá uno para sumar este.`);
          alternarEnLaBandeja(id, 'ENTRENAMIENTO', { chart: 'ANALYSIS', graph, titulo: nombre }, tramo);
          setDice(puesto ? 'Ya no va a la próxima revisión.' : 'Va a la próxima revisión de Entrenamiento.');
        }}
      >
        {puesto ? <Icono nombre="tilde" tamano={18} /> : null}
        Para la revisión
      </button>
    </>
  );
}
