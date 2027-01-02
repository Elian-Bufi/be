'use client';

/**
 * La mesa de Kinesiología.
 * Lo que se pregunta al abrir: ¿hasta dónde llega el brazo, cuánto más que la primera vez, y qué no toco todavía?
 * Lo contesta un goniómetro: el aro de BE puesto en la cabeza del húmero, sobre el hombro de porcelana, con cada medida en sus grados.
 * - Los grados van de 0, con el brazo al costado del cuerpo, a 180, con el brazo arriba. Se arrastra la mano: el hueso gira desde el hombro.
 * - Hasta dónde puede lo firma un médico y sale de `queVe`. Medir más allá no se impide: se avisa.
 */
import { ALTURA_DEL_HOMBRO, edadEn, FRASES, GRADOS_DEL_HOMBRO, hombroDeSuEdad, sesionesQueQuedan, type IdDeFrase } from '@be/domain/dist/clinica';
import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Icono } from '../../../../components/icono';
import { useMedida } from '../../piezas/usar-medida';
import { HOY, PERSONA, VIENE } from '../caso';
import type { CuerpoVivo } from '../cuerpo';
import { cuando } from '../lectura';
import { BRAZO_MEDIDO, COMO_CERRO, EL_OTRO_BRAZO, EN_EL_GIMNASIO, SESIONES } from './caso-areas';
import { conSigno, diasDesde, diaYMes, fuentesDeAreas, lasCosas, lasFrasesDe, loQueVePorSistema, soloIndicaciones } from './lectura-areas';
import { dondeSeVe, Lienzo, type LoQueSeVe } from './lienzo';
import { historiaDeHoy, medirElBrazo, useLoDeHoy } from './memoria';
import { arco, Bloque, Dejar, enElAro, Firmas, Frases, LoQueLeDejaronHoy, marcasDelAro, Mesa } from './mesa';
import { profesional } from './sistemas';

const YO = profesional('kinesiologia');
const HOMBRO: LoQueSeVe = { luz: ['h_humero-'], foco: ['h_humero-', 'h_mandibula'], loza: ['h_radio-', 'h_cubito-', 'h_palma-', ...['thumb0', 'thumb1', 'thumb2', ...['index', 'middle', 'ring', 'pinky'].flatMap((d) => [1, 2, 3].map((i) => d + i))].map((d) => `h_${d}-`)], esqueleto: true, alto: 1.18, dicho: 'el hueso del brazo derecho' };
/** La cabeza del húmero, desde el centro del hueso: se midió sobre la malla, en metros. */
const LA_CABEZA = { adentro: 0.0368, arriba: 0.1303 };
const RADIO = 0.29;
const PASO = 5;
const entran = (g: number): number => Math.min(GRADOS_DEL_HOMBRO[1], Math.max(GRADOS_DEL_HOMBRO[0], Math.round(g / PASO) * PASO));
const PRIMERA = BRAZO_MEDIDO[0];
const ULTIMA = BRAZO_MEDIDO.at(-1)!;
/** En el aro, los grados del brazo van de abajo hacia arriba, por el lado derecho de ella, que se ve a la izquierda. */
const alAro = (grados: number): number => 180 + grados;

export function Kinesiologia({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const [mide, setMide] = useState<number>(hoy.grados ?? ULTIMA.grados);
  const frases = useMemo(() => lasFrasesDe(YO.quien, hoy), [hoy]);
  const suyo = useMemo(() => loQueVePorSistema(YO.quien, lasCosas(historiaDeHoy(hoy.mirados), hoy)), [hoy]);
  const hasta = frases.puede.find((f) => f.dice === FRASES.brazoHastaElHombro.dice)?.hasta ?? null;
  const edad = hombroDeSuEdad(edadEn(PERSONA.nacimiento, HOY) ?? NaN, PERSONA.sexo);
  const sesiones = sesionesQueQuedan({ hechasEsteAnio: SESIONES.hechas });
  const dias = -diasDesde(VIENE[1].fecha);
  const ahora = hoy.grados ?? ULTIMA.grados;
  return (
    <Mesa
      quien={YO}
      alVolver={alVolver}
      dice={`Levanta el brazo hasta ${ahora}°, ${ahora - PRIMERA.grados} más que la primera vez.${hasta ? ` Hasta operarse, puede hasta ${ALTURA_DEL_HOMBRO}°.` : ''}`}
      dibujo={<Goniometro mide={mide} alMedir={setMide} limite={hasta ? ALTURA_DEL_HOMBRO : null} habitual={edad.ok ? edad.mitad : null} guardado={hoy.grados} />}
      costado={
        <>
          <section className="be-mesa__elegido">
            <p className="be-mesa__numero" aria-live="polite">
              <span>{hoy.grados === mide ? 'Medido hoy' : mide === ULTIMA.grados && hoy.grados === null ? `Medido el ${cuando(ULTIMA.fecha)}` : 'Sin guardar'}</span>
              <strong>{mide}°</strong>
              <small>{hoy.grados === null && mide === ULTIMA.grados ? `La última medida, hace ${diasDesde(ULTIMA.fecha)} días` : `${conSigno(mide - ULTIMA.grados) || 'Igual'} contra el cierre`}</small>
            </p>
            {hasta && mide > ALTURA_DEL_HOMBRO ? (
              <p className="be-mesa__ojo">
                <Icono nombre="aviso" tamano={18} /> Pasa la altura del hombro. Desde el 5 oct, y hasta el {cuando(hasta)}, la indicación llega ahí y sin peso.
              </p>
            ) : null}
            <p>Hasta dónde llega hoy, sin ayuda: arrastrá el punto del dibujo o tocá los botones.</p>
            <div className="be-mesa__acciones">
              {[-PASO, PASO].map((p) => (
                <button key={p} type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={entran(mide + p) === mide} aria-label={`${Math.abs(p)} grados ${p < 0 ? 'menos' : 'más'}`} onClick={() => setMide(entran(mide + p))}>
                  {conSigno(p)}°
                </button>
              ))}
              <button type="button" className="be-boton be-boton--compacto" disabled={hoy.grados === mide} onClick={() => medirElBrazo(mide)}>
                {hoy.grados === mide ? 'Guardada' : 'Guardar la medida de hoy'}
              </button>
              {hoy.grados === null ? null : (
                <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => (medirElBrazo(null), setMide(ULTIMA.grados))}>
                  Deshacer
                </button>
              )}
            </div>
          </section>
          <Bloque titulo="Para hoy">
            <ul className="be-mesa__lista">
              <LoQueLeDejaronHoy para="kinesiologia" />
              <li>
                <strong>Faltan {dias} días para la operación.</strong> Es el {cuando(VIENE[1].fecha)}.
              </li>
              <li>
                <strong>Cómo cerró.</strong> {COMO_CERRO}
              </li>
              {suyo.todo.map((c) => (
                <li key={c.id}>
                  <strong>{c.titulo}.</strong> {c.detalle}
                </li>
              ))}
            </ul>
          </Bloque>
        </>
      }
    >
      <Bloque titulo="Qué mueve y qué todavía no">
        <div className="be-mesa__par">
          <Frases titulo="Puede" frases={frases.puede} />
          <Frases titulo="Todavía no" frases={frases.todaviaNo} no />
        </div>
        <Firmas frases={[...frases.puede, ...frases.todaviaNo, ...frases.avisar]} />
      </Bloque>
      <Bloque titulo="En el plan de entrenamiento">
        <p>Entrenamiento recibe estas mismas frases. Con ellas, del catálogo de BE:</p>
        <dl className="be-datos be-gonio__plan">
          {(['puede', 'todavia-no'] as const).map((c) => (
            <div key={c}>
              <dt>{c === 'puede' ? 'Van' : 'Esperan'}</dt>
              <dd>{(Object.entries(EN_EL_GIMNASIO) as readonly (readonly [IdDeFrase, readonly string[]])[]).filter(([f]) => FRASES[f].cuando === c && (soloIndicaciones(profesional('entrenador').quien) ? [...frases.puede, ...frases.todaviaNo].some((x) => x.dice === FRASES[f].dice) : false)).flatMap(([, e]) => e).join(', ')}</dd>
            </div>
          ))}
        </dl>
      </Bloque>
      <Bloque titulo="Las sesiones del año" cuidado={sesiones.ok ? sesiones.noDice : undefined} fuentes={sesiones.ok ? fuentesDeAreas(...sesiones.fuentes) : undefined}>
        {sesiones.ok ? (
          <>
            <p className="be-gonio__sesiones" role="img" aria-label={`${SESIONES.hechas} sesiones hechas de ${sesiones.cubre}`}>
              {Array.from({ length: sesiones.cubre }, (_, i) => (
                <i key={i} data-hecha={i < SESIONES.hechas ? '' : undefined} />
              ))}
            </p>
            <p>
              Hizo {SESIONES.hechas} de las {sesiones.cubre} de {SESIONES.anio}. Quedaron {sesiones.quedan}, y en 2027 se cuenta de nuevo.
            </p>
          </>
        ) : (
          <p>{sesiones.motivo}</p>
        )}
      </Bloque>
      <Bloque titulo="Después de operarla, por semanas" cuidado="Es el orden que propone un consenso de Estados Unidos. Las fechas de ella las pone quien la opera, según cómo quede el tendón." fuentes={fuentesDeAreas('etapasDelTendon')}>
        <ol className="be-gonio__etapas">
          <li style={{ flexGrow: 2 }}>
            <strong>1 y 2</strong> Quieto
          </li>
          <li style={{ flexGrow: 4 }}>
            <strong>2 a 6</strong> Lo mueven, sin que haga fuerza
          </li>
          <li style={{ flexGrow: 6 }}>
            <strong>Después</strong> Lo mueve sola
          </li>
          <li style={{ flexGrow: 4 }}>
            <strong>Desde la 12</strong> Fuerza, de a poco
          </li>
        </ol>
      </Bloque>
      <Bloque titulo="Cuándo avisar" cuidado={edad.ok ? `La franja del dibujo: en ${edad.personas} mujeres de ${edad.edades} sin dolor de hombro, la mitad del medio llega de ${edad.mitad[0]} a ${edad.mitad[1]} grados. ${edad.noDice}` : undefined} fuentes={[...fuentesDeAreas('articulacion', 'coagulo'), ...(edad.ok ? fuentesDeAreas(...edad.fuentes) : [])]}>
        <ul className="be-mesa__alarmas">
          <li>A su médico: fiebre con la articulación hinchada y un dolor fuerte que empeora al moverla</li>
          <li>A su médico: un brazo o una pierna que se hincha. Si además le duele el pecho o le falta el aire, a la guardia</li>
          {frases.avisar.map((f) => (
            <li key={f.dice}>{f.dice}</li>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Lo que le pasa al siguiente">
        <Dejar aviso={{ id: 'kinesiologia-brazo', de: 'kinesiologia', para: 'traumatologia', dice: `Levanta el brazo hasta ${ahora}°, medido el ${cuando(hoy.grados === null ? ULTIMA.fecha : HOY)}. El otro llega a ${EL_OTRO_BRAZO}°.` }} texto="Dejárselo a Traumatología" />
      </Bloque>
    </Mesa>
  );
}

interface EnLaCaja {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly w: number;
  readonly h: number;
}
function Goniometro({ mide, alMedir, limite, habitual, guardado }: { mide: number; alMedir: (g: number) => void; limite: number | null; habitual: readonly [number, number] | null; guardado: number | null }) {
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  // En el teléfono se ve un poco más de cuerpo: así entra el número al costado.
  const mira = useMemo(() => ({ ...HOMBRO, brazo: { grados: mide, cabeza: LA_CABEZA }, alto: ancho && ancho < rem * 25 ? 1.3 : HOMBRO.alto }), [ancho, rem, mide]);
  const [l, setL] = useState<EnLaCaja | null>(null);
  const seguir = useCallback((c: CuerpoVivo) => {
    const e = caja.current;
    if (!e) return;
    const d = dondeSeVe(c, 'h_humero-');
    const n: EnLaCaja = { x: d.x + LA_CABEZA.adentro * d.porMetro, y: d.y - LA_CABEZA.arriba * d.porMetro, r: RADIO * d.porMetro, w: e.clientWidth, h: e.clientHeight };
    if (!Number.isFinite(n.x + n.y + n.r)) return;
    setL((a) => (a && Math.abs(a.x - n.x) + Math.abs(a.y - n.y) + Math.abs(a.r - n.r) < 0.5 && a.w === n.w && a.h === n.h ? a : n));
  }, [caja]);
  const conTeclas = (e: KeyboardEvent) => {
    const a = { ArrowUp: mide + PASO, ArrowRight: mide + PASO, ArrowDown: mide - PASO, ArrowLeft: mide - PASO, PageUp: mide + PASO * 4, PageDown: mide - PASO * 4, Home: GRADOS_DEL_HOMBRO[0], End: GRADOS_DEL_HOMBRO[1] }[e.key];
    if (a === undefined) return;
    e.preventDefault();
    alMedir(entran(a));
  };
  const llevar = (e: PointerEvent<HTMLElement>) => {
    if (!l || !caja.current || (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    const b = caja.current.getBoundingClientRect();
    const g = (Math.atan2(l.x - (e.clientX - b.left), e.clientY - b.top - l.y) * 180) / Math.PI;
    alMedir(entran(g < -90 ? 180 : g));
  };
  const entra = l !== null && l.x - l.r > rem * 7;
  // El número grande va al lado del brazo, no encima; una marca que quedaría debajo de los dos no se escribe.
  const elNumero = mide + (mide > 135 ? -17 : 17);
  const seVe = (g: number) => Math.abs(g - mide) > 7 && Math.abs(g - elNumero) > 13;
  const punto = (g: number, r: number) => enElAro(l!.x, l!.y, r, alAro(g));
  const marca = (g: number, clase: string, texto: string, afuera = 12) => {
    const [x, y] = punto(g, l!.r + afuera);
    return (
      <text className={clase} x={x} y={y} textAnchor="end" dominantBaseline="middle">
        {texto}
      </text>
    );
  };
  return (
    <div ref={caja} className="be-gonio">
      <Lienzo mira={mira} fijo alDibujar={seguir} dicho={`El hombro derecho de frente. El brazo llega a ${mide} grados; la primera vez, a ${PRIMERA.grados}.`} />
      {l ? (
        <svg width={l.w} height={l.h} viewBox={`0 0 ${l.w} ${l.h}`} aria-hidden="true">
          {habitual ? <path className="be-gonio__habitual" d={arco(l.x, l.y, l.r - 14, alAro(habitual[0]), alAro(habitual[1]))} /> : null}
          <path className="be-aro__fino" d={arco(l.x, l.y, l.r, 180, 360)} />
          <path className="be-aro__fino" d={marcasDelAro(l.x, l.y, l.r, 180, 360, 5)} />
          {limite === null ? null : <path className="be-gonio__no" d={arco(l.x, l.y, l.r, alAro(limite), 360)} />}
          <path className="be-gonio__gano" d={`${arco(l.x, l.y, l.r * 0.62, alAro(PRIMERA.grados), alAro(mide))}L${punto(mide, 0).map((n) => n.toFixed(1)).join(' ')}Z`} />
          <path className="be-gonio__va" d={arco(l.x, l.y, l.r, 180, alAro(mide))} />
          <path className="be-gonio__antes" d={`M${l.x} ${l.y}L${punto(PRIMERA.grados, l.r).join(' ')}`} />
          {guardado !== null || mide !== ULTIMA.grados ? <path className="be-gonio__antes" d={`M${l.x} ${l.y}L${punto(ULTIMA.grados, l.r).join(' ')}`} /> : null}
          {limite === null ? null : <path className="be-gonio__limite" d={`M${punto(limite, l.r * 0.5).join(' ')}L${punto(limite, l.r + 6).join(' ')}`} />}
          <path className="be-gonio__brazo" d={`M${l.x} ${l.y}L${punto(mide, l.r).join(' ')}`} />
          <circle className="be-gonio__eje" cx={l.x} cy={l.y} r={5} />
          {seVe(PRIMERA.grados) ? marca(PRIMERA.grados, 'be-gonio__chico', entra ? `${PRIMERA.grados}° el ${diaYMes(PRIMERA.fecha)}` : `${PRIMERA.grados}°`) : null}
          {limite !== null && seVe(limite) && Math.abs(limite - PRIMERA.grados) > 7 ? marca(limite, 'be-gonio__chico', entra ? `${limite}° por ahora` : `${limite}°`) : null}
          {seVe(ULTIMA.grados) ? marca(ULTIMA.grados, 'be-gonio__chico', `${ULTIMA.grados}°`) : null}
          {marca(elNumero, 'be-gonio__grande', `${mide}°`, 22)}
        </svg>
      ) : null}
      {l ? (
        <div
          className="be-gonio__tirador"
          role="slider"
          tabIndex={0}
          aria-label="Hasta dónde levanta el brazo derecho"
          aria-orientation="vertical"
          aria-valuemin={GRADOS_DEL_HOMBRO[0]}
          aria-valuemax={GRADOS_DEL_HOMBRO[1]}
          aria-valuenow={mide}
          aria-valuetext={`${mide} grados`}
          style={{ left: punto(mide, l.r)[0], top: punto(mide, l.r)[1] }}
          onKeyDown={conTeclas}
          onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), llevar(e))}
          onPointerMove={llevar}
        />
      ) : null}
      <p className="be-mesa__leyenda">
        <span data-como="nombrada">Hasta dónde llega</span>
        {limite === null ? null : <span data-como="falta">Todavía no</span>}
        {habitual ? <span data-como="franja">Mujeres de su edad sin dolor</span> : null}
      </p>
    </div>
  );
}
