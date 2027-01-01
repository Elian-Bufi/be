'use client';

/**
 * Presentar el tiempo que se mira, a pantalla entera y de a una lámina: lo que buscaba y de dónde a dónde fue, el tiempo en una hoja,
 * su trabajo semana por semana, cada revisión con lo que se vio y se decidió, y lo que sigue (`presentar.ts`).
 * - **Es para mirarla con la persona:** lo mismo que la pestaña, más grande y en orden. No agrega datos ni saca cuentas nuevas.
 * - **Se pasa con las flechas** del teclado o los botones de abajo; una marca del año lleva a la lámina de esa revisión.
 * - **Lo que no se pudo leer se dice arriba,** con su «Reintentar»: nunca pasa por «no hay».
 * - **Cada dibujo dice de cuándo es:** los de «lo que se vio» son los que guardó el informe; los demás, con lo registrado hoy.
 */
import { numero } from '@be/domain';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { nombreDelTramo as nombreDeLaSemana } from '../../../../pro/advisees/graficos/nutricion/por-semana';
import { useSuPeso, useSusSesiones } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Ventana } from '../../../piezas/ventana';
import { AREA } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import type { FichaAbierta } from '../usar-ficha';
import { ElAnio, type FilaDelAnio } from './carril';
import { Fallas } from './comunes';
import { Grafico, type LoQueSeLee } from './grafico';
import { LosHallazgos } from './hallazgos';
import { dejoEnCorto, enParrafos, enRevisiones, loQueDejo, nombreDelResultado, type RevisionHecha } from './lectura';
import { elTitulo, elTrabajo, elTrabajoEnPalabras, laQueSeMuestra, lasLaminas, type Lamina, type TrabajoDeLaSemana } from './presentar';
import { barrasDe, deQueAQue, elEscalonDe, enSuUnidad, escalaDeBarras, escalaDeLinea, laLinea, lasSemanas, lineaEnPalabras, mediaDelPeriodo, semanasEnPalabras, tramosDeLaLinea, type Escala, type Escalon, type PuntoDeLaLinea, type SemanaQueSeDibuja } from './series';
import { adentro, conMayuscula, delAl, ejeDe, elDiaCorto, elDiaLargo, type Eje } from './tiempo';
import type { LoLeido } from './usar-lo-leido';

/** Cómo llegó cada lectura que se dibuja. `no-va`: de esa área no hay seguimiento empezado (o no se ve), y no se pide. */
type Llego = 'lista' | 'leyendo' | 'fallo' | 'no-va';
type ComoLlego = Readonly<Record<'peso' | 'sesiones' | 'comidas' | 'carga', Llego>>;
const deLaLectura = (tipo: 'lista' | 'cargando' | 'falla'): Llego => (tipo === 'lista' ? 'lista' : tipo === 'falla' ? 'fallo' : 'leyendo');
/** Lo que va en lugar de un dato: si se está leyendo o no se pudo, eso; solo con todo leído se dice que no hay. */
const enSuLugar = (como: Llego, siNoHay: string): string => (como === 'leyendo' ? 'Leyendo…' : como === 'fallo' ? 'No se pudo leer' : siNoHay);

export function Presentar({ ficha, leido, lamina, alPasar, alCerrar }: { ficha: FichaAbierta; leido: LoLeido; lamina: string | null; alPasar: (n: number) => void; alCerrar: () => void }) {
  const { hoy, tramo, todas, quien } = leido;
  const laminas = useMemo(() => lasLaminas(todas, tramo), [todas, tramo]);
  const n = laQueSeMuestra(laminas, lamina);
  const actual = laminas[n - 1] as Lamina;
  const { titulo, bajada } = elTitulo(actual, hoy);
  const empezo = (area: 'nutricion' | 'entrenamiento') => (leido.seguimientos.find((s) => s.area === area)?.estado ?? null) !== null;
  const [come, entrena] = [empezo('nutricion'), empezo('entrenamiento')];
  const peso = useSuPeso(quien, leido.verAntropometria ? tramo : null, 'si-falta');
  const sesiones = useSusSesiones(quien, entrena ? tramo : null, 'si-falta');
  const elPeso = useMemo(() => (peso.lectura.tipo === 'lista' ? laLinea(peso.lectura.valor.puntos).filter((p) => adentro(tramo, p.dia)) : null), [peso.lectura, tramo]);

  const como: ComoLlego = {
    peso: leido.verAntropometria ? deLaLectura(peso.lectura.tipo) : 'no-va',
    sesiones: entrena ? deLaLectura(sesiones.lectura.tipo) : 'no-va',
    comidas: !come ? 'no-va' : leido.kcal ? 'lista' : leido.kcalSinLeer ? 'fallo' : 'leyendo',
    carga: !entrena ? 'no-va' : leido.cargaSinLeer ? 'fallo' : leido.ejerciciosLeidos && (leido.ejercicio === null || leido.carga !== null) ? 'lista' : 'leyendo',
  };

  // Las flechas de costado pasan de lámina desde cualquier lugar, salvo donde ya hacen otra cosa (un gráfico que se recorre). Una lámina
  // larga se corre con las de arriba y abajo y con RePág y AvPág, que recién en el borde pasan a la otra.
  const pasar = useRef({ n, de: laminas.length, alPasar });
  pasar.current = { n, de: laminas.length, alPasar };
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const { n: ahora, de, alPasar: ir } = pasar.current;
      const cuerpo = document.querySelector<HTMLElement>('dialog[open].be-rev-presentar-ventana > .be-ventana__cuerpo');
      const [paraAbajo, paraArriba] = [e.key === 'ArrowDown' || e.key === 'PageDown', e.key === 'ArrowUp' || e.key === 'PageUp'];
      const deAPagina = e.key === 'PageDown' || e.key === 'PageUp';
      if (cuerpo && (paraAbajo || paraArriba)) {
        const queda = paraAbajo ? cuerpo.scrollHeight - cuerpo.clientHeight - cuerpo.scrollTop > 1 : cuerpo.scrollTop > 1;
        // Con el foco adentro de lo que se corre, las flechas ya lo corren solas.
        if (queda && !deAPagina && e.target instanceof Node && cuerpo.contains(e.target)) return;
        if (queda) {
          e.preventDefault();
          cuerpo.scrollBy({ top: (paraAbajo ? 1 : -1) * (deAPagina ? cuerpo.clientHeight * 0.85 : 64) });
          return;
        }
      }
      const a = e.key === 'ArrowRight' || e.key === 'PageDown' ? ahora + 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? ahora - 1 : null;
      if (a === null || a < 1 || a > de) return;
      e.preventDefault();
      ir(a);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, []);

  const aLaRevision = (id: string) => {
    const donde = laminas.findIndex((l) => l.tipo === 'revision' && l.revision.id === id);
    if (donde >= 0) alPasar(donde + 1);
  };
  return (
    <Ventana
      titulo={titulo}
      retrato={actual.tipo === 'revision' ? <IconoDelArea area={actual.revision.area} tamano={20} /> : <Icono nombre="empezar" tamano={20} />}
      bajada={bajada}
      className="be-rev-presentar-ventana"
      queMuestra={String(n)}
      enLaDireccion
      alCerrar={alCerrar}
      pie={
        <div className="be-vistazo__pasar" role="group" aria-label="Pasar de lámina">
          <button type="button" className="be-redondo" aria-label="La anterior" {...siNoEspera(n === 1, () => alPasar(n - 1))}>
            <Icono nombre="izquierda" />
          </button>
          <button type="button" className="be-redondo" aria-label="La que sigue" {...siNoEspera(n === laminas.length, () => alPasar(n + 1))}>
            <Icono nombre="derecha" />
          </button>
          <span className="be-nota" aria-live="polite">
            <span className="visualmente-oculto">Lámina </span>
            {n} de {laminas.length}
          </span>
        </div>
      }
    >
      <div className="be-rev-lamina" data-lamina={actual.tipo}>
        <Fallas leido={leido} />
        {peso.lectura.tipo === 'falla' && como.peso === 'fallo' ? <Falla texto={textoDelPorQue(peso.lectura.motivo, 'el peso de sus tomas')} reintentar={() => peso.releer()} /> : null}
        {sesiones.lectura.tipo === 'falla' && como.sesiones === 'fallo' ? <Falla texto={textoDelPorQue(sesiones.lectura.motivo, 'sus sesiones de ese tiempo')} reintentar={() => sesiones.releer()} /> : null}
        {actual.tipo === 'portada' ? (
          <LaPortada ficha={ficha} leido={leido} peso={elPeso} como={como} />
        ) : actual.tipo === 'hoja' ? (
          <LaHoja leido={leido} peso={elPeso} alAbrir={aLaRevision} />
        ) : actual.tipo === 'trabajo' ? (
          <ElTrabajo leido={leido} sesiones={sesiones.lectura.tipo === 'lista' ? sesiones.lectura.valor : null} como={como} />
        ) : actual.tipo === 'revision' ? (
          <UnaRevision key={actual.revision.id} leido={leido} revision={actual.revision} />
        ) : (
          <ElCierre leido={leido} />
        )}
      </div>
    </Ventana>
  );
}

// ─── Lo que buscaba ───────────────────────────────────────────────────────────────────────────

function LaPortada({ ficha, leido, peso, como }: { ficha: FichaAbierta; leido: LoLeido; peso: readonly PuntoDeLaLinea[] | null; como: ComoLlego }) {
  const { hoy, tramo, todas, kcal, ejercicio, carga } = leido;
  const objetivo = leido.seguimientos.find((s) => s.area === 'entrenamiento')?.objetivo ?? null;
  const suyas = todas.filter((r) => adentro(tramo, r.dia));
  const laCarga = carga ? carga.filter((p) => adentro(tramo, p.dia)) : null;
  const media = kcal ? mediaDelPeriodo(kcal.puntos, tramo, hoy) : null;
  const rige = kcal ? elEscalonDe(kcal.objetivo, hoy) : null;
  const entre = (puntos: readonly PuntoDeLaLinea[], [una, varias]: readonly [string, string]): string => {
    const [primero, ultimo] = [puntos[0], puntos.at(-1)];
    if (!primero || !ultimo) return '';
    return primero === ultimo ? `En 1 ${una}, el ${elDiaCorto(primero.dia, hoy)}.` : `En ${numero(puntos.length)} ${varias}, ${delAl(primero.dia, ultimo.dia, hoy)}.`;
  };
  return (
    <>
      <p className="be-rev-lamina__sobre">
        {ficha.nombre} · {conMayuscula(delAl(tramo.desde, tramo.hasta, hoy))}
      </p>
      {objetivo ? <blockquote className="be-rev-lamina__frase">«{objetivo}»</blockquote> : <p className="be-rev-lamina__frase">{conMayuscula(enRevisiones(suyas.length))} en este tiempo.</p>}
      <div className="be-rev-cifras">
        {como.peso !== 'no-va' ? (
          <Cifra tono="antropometria" nombre="Peso, en sus tomas" valor={peso ? deQueAQue(peso, 'kg') : null} falta={enSuLugar(como.peso, 'Sin tomas')} nota={peso ? entre(peso, ['toma', 'tomas']) : ''} />
        ) : null}
        {como.comidas !== 'no-va' ? (
          <Cifra
            tono="nutricion"
            nombre="Calorías por día, de media"
            valor={media && media.media !== null ? enSuUnidad(media.media, 'ENERGY') : null}
            falta={enSuLugar(como.comidas, 'Sin media')}
            nota={[media ? media.con === 0 ? `En este tiempo no hay un día con todo registrado${tramo.hasta >= hoy ? ', sin contar hoy' : ''}.` : `Con ${numero(media.con)} ${media.con === 1 ? 'día' : 'días'} con todo registrado.` : '', rige ? `Hoy el objetivo es ${enSuUnidad(rige.valor, 'ENERGY')}.` : ''].filter(Boolean).join(' ')}
          />
        ) : null}
        {como.carga !== 'no-va' ? (
          <Cifra
            tono="entrenamiento"
            nombre={ejercicio ? `${ejercicio.nombre}, última serie` : 'La carga de un ejercicio'}
            valor={laCarga && ejercicio ? deQueAQue(laCarga, ejercicio.unidad) : null}
            falta={enSuLugar(como.carga, 'Sin carga anotada')}
            nota={laCarga ? entre(laCarga, ['sesión', 'sesiones']) : ''}
          />
        ) : null}
      </div>
      {objetivo ? <p className="be-nota">{conMayuscula(enRevisiones(suyas.length))} en este tiempo. La frase es el objetivo de Entrenamiento que rige hoy.</p> : null}
    </>
  );
}

function Cifra({ tono, nombre, valor, falta, nota }: { tono: string; nombre: string; valor: string | null; falta: string; nota: string }) {
  return (
    <div className="be-rev-cifra" data-tono={tono}>
      <span>{nombre}</span>
      <strong data-falta={valor ? undefined : ''}>{valor ? conMayuscula(valor) : falta}</strong>
      <div>{nota ? <small>{nota}</small> : null}</div>
    </div>
  );
}

// ─── El tiempo, en una hoja ───────────────────────────────────────────────────────────────────

function LaHoja({ leido, peso, alAbrir }: { leido: LoLeido; peso: readonly PuntoDeLaLinea[] | null; alAbrir: (id: string) => void }) {
  const { hoy, tramo, seguimientos, kcal, carga, ejercicio } = leido;
  const [mirada, mirar] = useState<string | null>(null);
  const eje = useMemo(() => ejeDe(tramo), [tramo]);
  const filas = useMemo<FilaDelAnio[]>(
    () => seguimientos.filter((s) => s.estado !== null).map((s) => ({ area: s.area, revisiones: s.revisiones.filter((r) => adentro(tramo, r.dia)).reverse(), planes: leido.rigio[s.area]?.planes ?? [], proxima: null })),
    [seguimientos, tramo, leido.rigio],
  );
  const semanas = useMemo(() => (kcal ? lasSemanas(kcal.puntos, 'ENERGY', tramo, hoy) : null), [kcal, tramo, hoy]);
  const laCarga = carga ? carga.filter((p) => adentro(tramo, p.dia)) : null;
  return (
    <div className="be-rev-hoja">
      {filas.length > 0 ? <ElAnio filas={filas} eje={eje} hoy={hoy} mirada={mirada} alMirar={mirar} alAbrir={alAbrir} /> : null}
      {semanas && kcal ? (
        <EnLaHoja tono="nutricion" nombre="Calorías" como="por semana, de media por día">
          <LasBarras nombre="Calorías por semana, de media por día" dice={semanasEnPalabras(semanas, 'ENERGY')} tono="nutricion" semanas={semanas} eje={eje} hoy={hoy} escala={escalaDeBarras([...semanas.map((s) => s.valor), ...kcal.objetivo.filter((o) => o.desde <= tramo.hasta && (o.hasta ?? hoy) >= tramo.desde).map((o) => o.valor)])} objetivo={kcal.objetivo} />
        </EnLaHoja>
      ) : null}
      {laCarga && ejercicio ? (
        <EnLaHoja tono="entrenamiento" nombre={ejercicio.nombre} como="la carga de la última serie">
          <LaLinea nombre={`Carga de la última serie de ${ejercicio.nombre}`} puntos={laCarga} unidad={ejercicio.unidad} enQue={['sesión', 'sesiones']} tono="entrenamiento" eje={eje} hoy={hoy} />
        </EnLaHoja>
      ) : null}
      {peso ? (
        <EnLaHoja tono="antropometria" nombre="Peso" como="en sus tomas">
          <LaLinea nombre="Peso en sus tomas" puntos={peso} unidad="kg" enQue={['toma', 'tomas']} tono="antropometria" eje={eje} hoy={hoy} />
        </EnLaHoja>
      ) : null}
    </div>
  );
}

const EnLaHoja = ({ tono, nombre, como, children }: { tono: string; nombre: string; como: string; children: ReactNode }) => (
  <div className="be-rev-hoja__fila" data-tono={tono}>
    <p className="be-rev-hoja__nombre">
      <strong>{nombre}</strong>
      <small>{como}</small>
    </p>
    {children}
  </div>
);

function LasBarras({ nombre, dice, tono, semanas, eje, hoy, escala, objetivo, fechas = false }: { nombre: string; dice: string; tono: string; semanas: readonly SemanaQueSeDibuja[]; eje: Eje; hoy: string; escala: Escala; objetivo?: readonly Escalon[]; fechas?: boolean }) {
  const barras = barrasDe(semanas, eje, escala);
  return <Grafico nombre={nombre} dice={dice} lugares={barras.map((b): LoQueSeLee => ({ dia: b.desde, en: (b.de + b.a) / 2, dice: `${nombreDeLaSemana(b)}: ${b.texto}.` }))} tono={tono} hoy={hoy} eje={eje} escala={escala} barras={barras} objetivo={objetivo} periodo={null} fechas={fechas} />;
}

function LaLinea({ nombre, puntos, unidad, enQue, tono, eje, hoy }: { nombre: string; puntos: readonly PuntoDeLaLinea[]; unidad: string; enQue: readonly [string, string]; tono: string; eje: Eje; hoy: string }) {
  const escala = escalaDeLinea(puntos.map((p) => p.valor));
  const linea = tramosDeLaLinea(puntos, eje, escala);
  return (
    <Grafico
      nombre={nombre}
      dice={lineaEnPalabras(puntos, unidad, hoy, enQue)}
      lugares={linea.flatMap((t) => t.puntos.filter((p) => !p.afuera).map((p): LoQueSeLee => ({ dia: p.dia, en: p.en, dice: `${elDiaCorto(p.dia, hoy)}: ${numero(p.valor)} ${unidad}` })))}
      tono={tono}
      hoy={hoy}
      eje={eje}
      escala={escala}
      linea={linea}
      conPuntos
      periodo={null}
      fechas={false}
    />
  );
}

// ─── Su trabajo, semana por semana ────────────────────────────────────────────────────────────

function ElTrabajo({ leido, sesiones, como }: { leido: LoLeido; sesiones: readonly { readonly dia: string; readonly hecha: boolean }[] | null; como: ComoLlego }) {
  const { hoy, tramo, kcal } = leido;
  const eje = useMemo(() => ejeDe(tramo), [tramo]);
  const semanas = useMemo(() => lasSemanas(kcal?.puntos ?? [], 'ENERGY', tramo, hoy), [kcal, tramo, hoy]);
  const trabajo = useMemo(() => elTrabajo(semanas, sesiones, kcal ? kcal.puntos : null), [semanas, sesiones, kcal]);
  /**
   * Las mismas semanas, con lo que se cuenta en lugar de la media. Una sin nada anotado va como las semanas sin media del resto de la
   * pestaña (el lugar vacío, sin valor): no se sabe qué pasó, así que no es un cero.
   */
  const conLaCuenta = (de: 'sesiones' | 'dias', [una, varias]: readonly [string, string], sinNada: string): SemanaQueSeDibuja[] =>
    semanas.map((s, i) => {
      const cuantas = (trabajo[i] as TrabajoDeLaSemana)[de] ?? 0;
      return cuantas === 0 ? { ...s, valor: null, entera: false, conDias: false, texto: sinNada } : { ...s, valor: cuantas, entera: true, conDias: true, texto: `${numero(cuantas)} ${cuantas === 1 ? una : varias}` };
    });
  const conSesiones = sesiones !== null && como.sesiones === 'lista';
  const conComidas = kcal !== null && como.comidas === 'lista';
  const leyendo = como.sesiones === 'leyendo' || como.comidas === 'leyendo';
  const fallo = como.sesiones === 'fallo' || como.comidas === 'fallo';
  const deSesiones = conLaCuenta('sesiones', ['sesión hecha', 'sesiones hechas'], 'sin sesiones anotadas');
  return (
    <div className="be-rev-hoja">
      {conSesiones ? (
        <EnLaHoja tono="entrenamiento" nombre="Sesiones hechas" como="cada semana">
          <LasBarras nombre="Sesiones hechas cada semana" dice={elTrabajoEnPalabras(trabajo, 'sesiones')} tono="entrenamiento" semanas={deSesiones} eje={eje} hoy={hoy} escala={escalaDeBarras(deSesiones.map((s) => s.valor))} fechas />
        </EnLaHoja>
      ) : como.sesiones === 'leyendo' ? (
        <span className="be-espera be-rev-grafico--que-viene" aria-hidden="true" />
      ) : null}
      {conComidas ? (
        <EnLaHoja tono="nutricion" nombre="Días con comidas" como="registradas, cada semana">
          <LasBarras nombre="Días con comidas registradas cada semana" dice={elTrabajoEnPalabras(trabajo, 'dias')} tono="nutricion" semanas={conLaCuenta('dias', ['día con comidas registradas', 'días con comidas registradas'], 'sin comidas registradas')} eje={eje} hoy={hoy} escala={{ piso: 0, techo: 7 }} fechas={!conSesiones} />
        </EnLaHoja>
      ) : null}
      {conSesiones || conComidas ? (
        <p className="be-nota">Es lo que quedó anotado, con lo registrado hoy. Una semana vacía es una semana sin anotar: no dice qué pasó.</p>
      ) : leyendo || fallo ? null : (
        <p className="be-vacio">Todavía no hay nada anotado en este tiempo.</p>
      )}
    </div>
  );
}

// ─── Una revisión ─────────────────────────────────────────────────────────────────────────────

function UnaRevision({ leido, revision: r }: { leido: LoLeido; revision: RevisionHecha }) {
  const { hoy, quien } = leido;
  const dejo = loQueDejo(r, leido.rigio[r.area]);
  return (
    <div className="be-rev-vista">
      <div className="be-rev-vista__vio">
        <LosHallazgos quien={quien} revision={r} hoy={hoy} enGrande />
      </div>
      <aside className="be-rev-vista__decision" aria-label="Lo que se decidió">
        <p className="be-rev-vista__resultado" data-tono={r.area}>
          <small>Se decidió</small>
          <strong>{nombreDelResultado(r)}</strong>
          {r.aplicada ? null : <span className="be-nota">Todavía no está en tu plan.</span>}
        </p>
        {enParrafos(r.porQue).map((p, i) => (
          <p key={i} className="be-rev-texto">
            {p}
          </p>
        ))}
        {dejo ? (
          <p className="be-rev-texto">
            <b>Dejó</b> {dejoEnCorto(dejo)}.
          </p>
        ) : null}
        {r.sigue ? (
          <>
            <h3>Lo que sigue</h3>
            {enParrafos(r.sigue).map((p, i) => (
              <p key={i} className="be-rev-texto">
                {p}
              </p>
            ))}
          </>
        ) : null}
        {r.proxima ? <p className="be-nota">{r.aplicada ? `La próxima quedó para el ${elDiaLargo(r.proxima, hoy)}.` : `Propone volver a mirar el ${elDiaLargo(r.proxima, hoy)}.`}</p> : null}
      </aside>
    </div>
  );
}

// ─── Lo que sigue ─────────────────────────────────────────────────────────────────────────────

function ElCierre({ leido }: { leido: LoLeido }) {
  const { hoy, tramo, seguimientos } = leido;
  const suyas = leido.todas.filter((r) => adentro(tramo, r.dia));
  return (
    <>
      <p className="be-rev-lamina__frase">{conMayuscula(enRevisiones(suyas.length))} en este tiempo. Así quedó cada área.</p>
      <div className="be-rev-cifras">
        {seguimientos.map((s) => {
          // La última de este tiempo: presentando un año viejo no se cierra con la de hoy.
          const ultima = s.revisiones.find((r) => adentro(tramo, r.dia)) ?? null;
          return (
            <div key={s.area} className="be-rev-cifra" data-tono={s.area}>
              <span>{AREA[s.area].nombre}</span>
              <strong data-falta={ultima ? undefined : ''}>{ultima ? nombreDelResultado(ultima) : 'Sin revisiones en este tiempo'}</strong>
              <div>
                {ultima ? <small>La última, del {elDiaLargo(ultima.dia, hoy)}.</small> : null}
                {ultima?.sigue ? <small className="be-rev-cifra__texto">{ultima.sigue}</small> : null}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
