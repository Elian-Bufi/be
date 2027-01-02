'use client';

/**
 * Las áreas: una sola persona en el medio, sus ocho sistemas alrededor y, al lado, todos los profesionales del centro.
 * - Tocar un sistema lo enciende, dice qué hay de ella ahí y deja a la vista quiénes trabajan en él.
 * - Tocar un profesional enciende lo que mira, y las tarjetas pasan a decir **solo lo que ese puede ver**. Tocarlo otra vez abre su mesa.
 * - Cada área se nombra una sola vez: arriba las que la atienden, con lo que les quedó abierto, y abajo las demás.
 * - Nada se mueve de lugar al tocar: cambia lo que está encendido.
 * - En la dirección va solo qué mesa se mira (`&mesa=…`). De la persona, nada.
 */
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { Icono } from '../../../../components/icono';
import { Falla } from '../../piezas/falla';
import { useMedida } from '../../piezas/usar-medida';
import type { CuerpoVivo } from '../cuerpo';
import { loAbierto, type LoAbierto } from '../lectura';
import { esDe } from '../rutas';
import './areas.css';
import { Anestesia } from './anestesia';
import { Cardiologia } from './cardiologia';
import { Cirugia } from './cirugia';
import { ClinicaMedica } from './clinica-medica';
import { Endocrinologia } from './endocrinologia';
import { Enfermeria } from './enfermeria';
import { Entrenamiento } from './entrenamiento';
import { Farmacia } from './farmacia';
import { Imagenes } from './imagenes';
import { Kinesiologia } from './kinesiologia';
import { Laboratorio } from './laboratorio';
import { cuantas, lasCosas, lasFrasesDe, loQueSeMuestra, NADA_PARA_MOSTRAR, soloIndicaciones, type PorSistema } from './lectura-areas';
import { dondeSeVe, Lienzo, type LoQueSeVe } from './lienzo';
import { LoMuyAltoDeHoy, marcasDelAro } from './mesa';
import { historiaDeHoy, POR_QUE_NO_HAY_HISTORIA, useLoDeHoy, type LoDeHoy } from './memoria';
import { Nutricion } from './nutricion';
import { Reumatologia } from './reumatologia';
import { Traumatologia } from './traumatologia';
import { GRUPOS, MESAS, NOMBRE_DE_ELLA, profesional, SISTEMAS, type IdDeMesa, type IdDeSistema, type Profesional, type Sistema } from './sistemas';

const RUTA = '/nuevo/clinica?ver=areas';
const LA_MESA: Readonly<Record<IdDeMesa, (p: { alVolver: () => void }) => ReactNode>> = { clinica: ClinicaMedica, cardiologia: Cardiologia, traumatologia: Traumatologia, endocrinologia: Endocrinologia, kinesiologia: Kinesiologia, nutricion: Nutricion, laboratorio: Laboratorio, farmacia: Farmacia, enfermeria: Enfermeria, anestesia: Anestesia, imagenes: Imagenes, reumatologia: Reumatologia, cirugia: Cirugia, entrenador: Entrenamiento };
export type Elegido = { readonly que: 'sistema'; readonly id: IdDeSistema } | { readonly que: 'quien'; readonly id: string } | null;

export function Areas() {
  const mesa = esDe(MESAS, useSearchParams().get('mesa'));
  const [elegido, setElegido] = useState<Elegido>(null);
  if (POR_QUE_NO_HAY_HISTORIA) return <Falla texto={`No pudimos armar la historia. ${POR_QUE_NO_HAY_HISTORIA}`} />;
  const abrir = (m: IdDeMesa) => {
    setElegido({ que: 'quien', id: m });
    cambiarLaDireccion(`${RUTA}&mesa=${m}`, { agregarAlHistorial: true });
    window.scrollTo({ top: 0 });
  };
  const volver = () => {
    cambiarLaDireccion(RUTA, { agregarAlHistorial: true });
    window.scrollTo({ top: 0 });
  };
  if (mesa) {
    const Suya = LA_MESA[mesa];
    return <Suya alVolver={volver} />;
  }
  return (
    <>
      <LoMuyAltoDeHoy quien={elegido?.que === 'quien' ? profesional(elegido.id) : null} />
      <Entrada elegido={elegido} alElegir={setElegido} alAbrir={abrir} />
    </>
  );
}

/** Qué se enciende: lo del elegido o, sin elegir, los sistemas donde hay algo de ella. */
function loEncendido(elegido: Elegido, ve: PorSistema, alto: number): LoQueSeVe {
  const s = elegido?.que === 'sistema' ? SISTEMAS.find((x) => x.id === elegido.id)! : null;
  const p = elegido?.que === 'quien' ? profesional(elegido.id) : null;
  const van = s ? [s] : p ? [] : SISTEMAS.filter((x) => ve[x.id].length);
  return { luz: p ? p.luz : s ? s.luz : van.map((x) => x.ancla[0]), esqueleto: true, alto, dicho: s ? s.nombre : p ? `lo que mira ${p.nombre}` : van.map((x) => x.nombre).join(', ') };
}

/** Una misma área: el primer toque la enciende y el segundo abre su mesa. */
export const yaElegida = (elegido: Elegido, id: string): boolean => elegido?.que === 'quien' && elegido.id === id;

/** Con un sistema elegido: si esa área trabaja en él. */
const trabajaEnEse = (elegido: Elegido, p: Profesional): 'si' | 'no' | undefined => (elegido?.que === 'sistema' ? (p.sistemas.includes(elegido.id) ? 'si' : 'no') : undefined);
/** Las que hoy no la atienden. Las que sí tienen su mesa, arriba. */
const LOS_DEMAS = GRUPOS.map((g) => ({ ...g, quienes: g.quienes.filter((p) => !p.mesa) })).filter((g) => g.quienes.length);

export function Entrada({ elegido, alElegir, alAbrir }: { elegido: Elegido; alElegir: (e: Elegido) => void; alAbrir: (m: IdDeMesa) => void }) {
  const hoy = useLoDeHoy();
  const cosas = useMemo(() => lasCosas(historiaDeHoy(hoy.mirados), hoy), [hoy]);
  const abiertas = useMemo(() => loAbierto(historiaDeHoy(hoy.mirados)), [hoy.mirados]);
  const quien = elegido?.que === 'quien' ? profesional(elegido.id) : null;
  const ve = useMemo(() => loQueSeMuestra(quien?.quien ?? null, cosas), [quien, cosas]);
  const [capa, { ancho, rem }] = useMedida<HTMLDivElement>();
  // El cuerpo usa todo el ancho de la caja, por detrás de las tarjetas: así lo que manda es siempre el alto.
  const alto = ancho > rem * 40 ? 1.74 : 1.8;
  const mira = useMemo(() => loEncendido(elegido, ve, alto), [elegido, ve, alto]);
  const seguir = useCallback((c: CuerpoVivo) => unirConSuLugar(capa.current, c), [capa]);
  // En el teléfono lo que dice queda lejos de lo que se tocó: se corre hasta que se vea.
  const dice = useRef<HTMLElement>(null);
  const primera = useRef(true);
  useEffect(() => {
    if (!primera.current && elegido) dice.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    primera.current = false;
  }, [elegido]);
  const tocar = (e: NonNullable<Elegido>) => alElegir(elegido?.que === e.que && elegido.id === e.id ? null : e);
  const tarjeta = (s: Sistema) => <UnSistema key={s.id} sistema={s} cosas={ve[s.id]} quien={quien} elegido={elegido?.que === 'sistema' && elegido.id === s.id} apagado={quien !== null && !quien.sistemas.includes(s.id)} alTocar={() => tocar({ que: 'sistema', id: s.id })} />;
  return (
    <div className="be-areas">
      <LasMesas elegido={elegido} abiertas={abiertas} hoy={hoy} alTocar={(m) => (yaElegida(elegido, m) ? alAbrir(m) : alElegir({ que: 'quien', id: m }))} />
      <div ref={capa} className="be-areas__persona">
        <svg className="be-areas__aro" viewBox="-202 -202 404 404" aria-hidden="true">
          <circle r="200" />
          <path d={marcasDelAro(0, 0, 200, 0, 354)} />
        </svg>
        <Lienzo mira={mira} alDibujar={seguir} dicho={mira.luz.length ? `El cuerpo de ${NOMBRE_DE_ELLA}. Encendido: ${mira.dicho}.` : `El cuerpo de ${NOMBRE_DE_ELLA}, sin nada encendido.`} />
        <svg className="be-areas__lineas" aria-hidden="true">
          {SISTEMAS.map((s) => (
            <path key={s.id} data-linea={s.id} data-va={elegido?.que === 'sistema' ? (elegido.id === s.id ? 'si' : 'no') : quien ? (quien.sistemas.includes(s.id) ? undefined : 'no') : undefined} />
          ))}
        </svg>
        <div className="be-areas__sistemas" role="group" aria-label={`Los sistemas de ${NOMBRE_DE_ELLA}`}>
          <div>{SISTEMAS.filter((s) => s.lado === 'izquierda').map(tarjeta)}</div>
          <div>{SISTEMAS.filter((s) => s.lado === 'derecha').map(tarjeta)}</div>
        </div>
        <TodoElCuerpo ve={ve} quien={quien} hoy={hoy} />
      </div>
      <div className="be-areas__centro">
        <section ref={dice} className="be-areas__dice" aria-live="polite">
          {elegido?.que === 'sistema' ? <DeUnSistema sistema={SISTEMAS.find((s) => s.id === elegido.id)!} ve={ve} /> : quien ? <DeUnProfesional quien={quien} ve={ve} hoy={hoy} abiertas={abiertas.filter((a) => a.toca === quien.id)} alAbrir={alAbrir} /> : <LoQueQuedaAbierto abiertas={abiertas} />}
          {elegido ? (
            <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => alElegir(null)}>
              Ver todo
            </button>
          ) : null}
        </section>
        {LOS_DEMAS.map((g) => (
          <section key={g.titulo} className="be-areas__grupo">
            <h3>{g.titulo}</h3>
            <div>
              {g.quienes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="be-areas__quien"
                  data-va={trabajaEnEse(elegido, p)}
                  aria-pressed={quien?.id === p.id}
                  onClick={() => tocar({ que: 'quien', id: p.id })}
                >
                  {p.nombre}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** La línea de cada tarjeta hasta su lugar en el cuerpo: se mueve con él, sin volver a armar la pantalla. */
function unirConSuLugar(raiz: HTMLElement | null, c: CuerpoVivo): void {
  const cuerpo = raiz?.querySelector<HTMLElement>('.be-areas__cuerpo');
  if (!raiz || !cuerpo) return;
  const caja = raiz.getBoundingClientRect();
  const suya = cuerpo.getBoundingClientRect();
  const alCostado = getComputedStyle(raiz).getPropertyValue('--lineas').trim() === 'si';
  for (const s of SISTEMAS) {
    const linea = raiz.querySelector<SVGPathElement>(`[data-linea="${s.id}"]`);
    const tarjeta = raiz.querySelector<HTMLElement>(`[data-sistema="${s.id}"]`);
    if (!linea || !tarjeta) continue;
    if (!alCostado) {
      linea.setAttribute('d', '');
      continue;
    }
    const t = tarjeta.getBoundingClientRect();
    const a = dondeSeVe(c, s.ancla[0], s.ancla[1]);
    const [x, y] = [a.x + suya.left - caja.left, a.y + suya.top - caja.top];
    const desde = (s.lado === 'izquierda' ? t.right : t.left) - caja.left;
    const alto = t.top + t.height / 2 - caja.top;
    linea.setAttribute('d', `M${desde.toFixed(1)} ${alto.toFixed(1)}h${s.lado === 'izquierda' ? 14 : -14}L${x.toFixed(1)} ${y.toFixed(1)}m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0`);
  }
}

function UnSistema({ sistema: s, cosas, quien, elegido, apagado, alTocar }: { sistema: Sistema; cosas: PorSistema[IdDeSistema]; quien: Profesional | null; elegido: boolean; apagado: boolean; alTocar: () => void }) {
  const [primera] = cosas;
  return (
    <button type="button" className="be-areas__sistema" data-sistema={s.id} data-hay={primera ? '' : undefined} data-apagado={apagado ? '' : undefined} aria-pressed={elegido} onClick={alTocar}>
      <strong>{s.nombre}</strong>
      <span>
        {primera ? primera.corto : NADA_PARA_MOSTRAR}
        {cosas.length > 1 ? (
          <>
            {' '}
            <small>{cosas.length === 2 ? 'Y una cosa más' : `Y ${cosas.length - 1} cosas más`}</small>
          </>
        ) : null}
      </span>
    </button>
  );
}

/** Lo que no es de un solo lugar. Al gimnasio y a la mesa les llega acá lo único que reciben: qué puede, qué no y cuándo avisar. */
function TodoElCuerpo({ ve, quien, hoy }: { ve: PorSistema; quien: Profesional | null; hoy: LoDeHoy }) {
  const frases = quien && soloIndicaciones(quien.quien) ? cuantas(lasFrasesDe(quien.quien, hoy)) : 0;
  return (
    <p className="be-areas__todo">
      <strong>{frases ? 'Lo único que le llega' : 'Todo el cuerpo'}</strong> {frases ? `${frases} indicaciones firmadas: qué puede, qué todavía no y cuándo avisar` : ve.todo.length ? ve.todo.map((c) => c.corto).join(' · ') : NADA_PARA_MOSTRAR}
    </p>
  );
}

/**
 * Los que la atienden. Va primero: en el teléfono se ve junto con el cuerpo, sin bajar.
 * El primer toque enciende lo que mira; el elegido dice «Abrir su mesa» en el mismo lugar, y el segundo toque la abre.
 */
function LasMesas({ elegido, abiertas, hoy, alTocar }: { elegido: Elegido; abiertas: readonly LoAbierto[]; hoy: LoDeHoy; alTocar: (m: IdDeMesa) => void }) {
  return (
    <nav className="be-areas__mesas" aria-label={`Los que atienden a ${NOMBRE_DE_ELLA}`}>
      <h2>
        Todo el centro, alrededor de <em>{NOMBRE_DE_ELLA}</em>
      </h2>
      <div>
        {MESAS.map(({ valor }) => {
          const p = profesional(valor);
          const suyas = abiertas.filter((a) => a.toca === valor);
          const es = yaElegida(elegido, valor);
          return (
            <button key={valor} type="button" data-va={trabajaEnEse(elegido, p)} data-aviso={hoy.avisos.some((a) => a.para === valor) ? '' : undefined} aria-current={es ? 'true' : undefined} onClick={() => alTocar(valor)}>
              <strong>{p.nombre}</strong>
              <span>
                {es ? 'Abrir su mesa' : p.persona}
                {!es && suyas.length ? (
                  <span role="img" aria-label={suyas.length === 1 ? 'Una cosa abierta' : `${suyas.length} cosas abiertas`}>
                    {suyas.map((a) => (
                      <i key={a.id} />
                    ))}
                  </span>
                ) : null}
              </span>
              {hoy.avisos.some((a) => a.para === valor) ? <span className="visualmente-oculto">Tiene un aviso de hoy</span> : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

const LasCosas = ({ abiertas }: { abiertas: readonly LoAbierto[] }) => (
  <ul className="be-areas__abiertas">
    {abiertas.map((a) => (
      <li key={a.id}>{a.titulo}</li>
    ))}
  </ul>
);
/** Sin nada elegido: qué quedó abierto. A quién le toca lo dicen los puntos de cada área. */
const LoQueQuedaAbierto = ({ abiertas }: { abiertas: readonly LoAbierto[] }) => (
  <>
    <h2>Quedaron {abiertas.length} cosas abiertas</h2>
    <LasCosas abiertas={abiertas} />
    <p className="be-nota">Tocá un sistema o un área para ver lo suyo.</p>
  </>
);

function DeUnSistema({ sistema: s, ve }: { sistema: Sistema; ve: PorSistema }) {
  return (
    <>
      <h2>{s.nombre}</h2>
      <p>{s.es}</p>
      {ve[s.id].length ? (
        <ul>
          {ve[s.id].map((c) => (
            <li key={c.id}>
              <strong>{c.titulo}.</strong> {c.detalle}
            </li>
          ))}
        </ul>
      ) : (
        <p>{NADA_PARA_MOSTRAR}.</p>
      )}
    </>
  );
}

function DeUnProfesional({ quien: p, ve, hoy, abiertas, alAbrir }: { quien: Profesional; ve: PorSistema; hoy: LoDeHoy; abiertas: readonly LoAbierto[]; alAbrir: (m: IdDeMesa) => void }) {
  const cosas = Object.values(ve).reduce((n, c) => n + c.length, 0);
  const suyas = lasFrasesDe(p.quien, hoy);
  const frases = cuantas(suyas);
  const avisos = hoy.avisos.filter((a) => a.para === p.id).sort((a, b) => Number(b.urgente ?? false) - Number(a.urgente ?? false));
  return (
    <>
      <h2>
        {p.nombre} {p.persona ? <em>{p.persona}</em> : null}
      </h2>
      {soloIndicaciones(p.quien) ? null : <p>{p.hace}</p>}
      {avisos.map((a) => (
        <p key={a.id} className="be-areas__llego">
          <strong>Hoy le dejó {profesional(a.de).nombre}:</strong> {a.dice}
        </p>
      ))}
      <p>{!p.quien.laAtiende ? `Hoy no atiende a ${NOMBRE_DE_ELLA}: no ve nada de ella.` : soloIndicaciones(p.quien) ? `No recibe qué tiene, ni análisis, ni remedios. Solo esto:` : `De ${NOMBRE_DE_ELLA} ve ${cosas === 1 ? 'un dato' : `${cosas} datos`}${frases ? ` y recibe ${frases} indicaciones firmadas` : ''}.`}</p>
      {soloIndicaciones(p.quien) ? (
        <ul className="be-areas__firmadas">
          {([['Puede', suyas.puede], ['Todavía no', suyas.todaviaNo], ['Avisar', suyas.avisar]] as const).map(([titulo, van]) =>
            van.length ? (
              <li key={titulo}>
                <strong>{titulo}.</strong> {van.map((f) => f.dice).join(' · ')}
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      {abiertas.length ? (
        <>
          <h3>Le quedó abierto</h3>
          <LasCosas abiertas={abiertas} />
        </>
      ) : null}
      {p.mesa ? (
        <button type="button" className="be-boton be-boton--compacto be-areas__abrir" onClick={() => alAbrir(p.mesa!)}>
          Abrir su mesa
          <Icono nombre="derecha" tamano={18} />
        </button>
      ) : null}
    </>
  );
}
