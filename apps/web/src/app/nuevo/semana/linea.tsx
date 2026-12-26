'use client';

/**
 * Los días en una línea: un renglón por área y cada cosa en su día, con la cara de quien es.
 * - **El borde dice cómo está** (lleno, venció; vacío, por venir; a medias, hecha y sin aplicar; cortado, a medio hacer) y el color, de
 *   qué área es: son de la revisión, no de la persona. Abajo está qué quiere decir cada uno de los que se ven.
 * - **Tocar una cara abre a esa persona** (`personas/vistazo.tsx`), con el botón que resuelve lo que tiene. Al pasar por encima, o al
 *   llegar con el teclado, un cartel dice qué es y de cuándo.
 * - **Dos el mismo día van una arriba de la otra;** con más queda la primera y un botón que las muestra todas: ninguna queda tapada.
 * - Lo que es de antes o de después de estos días está junto en una columna de cada punta.
 * - Donde no entra se corre de costado, y arranca con hoy a la vista.
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { diaYMesCivil } from '../../../lib/formato';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { AREA, elDiaCivil, enDosRenglones, queHacer, type Area, type Que } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { conVariables } from '../piezas/variables';
import { Ventana } from '../piezas/ventana';
import { columnasDe, ejeDe, elDiaYSuNombre, enCorto, fechasDelEje, lasPuntas, loQueDice, lugarDe, type Columna, type EjeDeLosDias, type Marca } from './lectura';

/** Cuántas caras entran una arriba de la otra. */
const ENTRAN = 2;
const PUNTA = { antes: 'antes', despues: 'después' } as const;

/** Qué quiere decir cada borde. */
const QUE_ES: readonly (readonly [Que, string])[] = [
  ['vencida', 'revisión vencida'],
  ['proxima', 'por venir'],
  ['sin-aplicar', 'hecha, sin aplicar'],
  ['borrador', 'plan en borrador'],
  ['toma', 'toma en preparación'],
];

interface Cartel {
  readonly quien: string;
  readonly dice: readonly string[];
  readonly x: number;
  readonly y: number;
}

export function Linea({ marcas, areas, hoy, alAbrir }: { marcas: readonly Marca[]; areas: readonly Area[]; hoy: string; alAbrir: (personaId: string) => void }) {
  const eje = useMemo(() => ejeDe(marcas, hoy), [marcas, hoy]);
  const carriles = useMemo(() => areas.map((area) => ({ area, columnas: columnasDe(marcas, area, eje) })), [areas, marcas, eje]);
  const [cartel, setCartel] = useState<Cartel | null>(null);
  const [juntas, setJuntas] = useState<Columna | null>(null);
  const todo = useRef<HTMLElement>(null);
  const corre = useRef<HTMLDivElement>(null);
  const enHoy = lugarDe(eje, hoy);

  useLayoutEffect(() => {
    const caja = corre.current;
    const linea = caja?.querySelector<HTMLElement>('[data-hoy]');
    if (caja && linea && caja.scrollWidth > caja.clientWidth) caja.scrollLeft = linea.offsetLeft - caja.clientWidth * 0.55;
  }, [enHoy]);

  const senalar = (cara: HTMLElement | null, m?: Marca) => {
    const [de, a] = [todo.current?.getBoundingClientRect(), cara?.getBoundingClientRect()];
    setCartel(m && de && a ? { quien: m.persona.nombre, dice: loQueDice(m, hoy), x: a.left + a.width / 2 - de.left, y: a.top - de.top } : null);
  };

  return (
    <section ref={todo} className="be-semana-linea" aria-label="Tus días en la línea">
      <div ref={corre} className="be-semana-linea__corre" onScroll={() => setCartel(null)}>
        <div className="be-semana-linea__dias" style={conVariables({ '--columnas': eje.columnas, '--hoy': enHoy })}>
          <Fechas eje={eje} enHoy={enHoy} />
          <i className="be-semana-linea__hoy" data-hoy aria-hidden="true" />
          {carriles.map(({ area, columnas }) => (
            <div key={area} className="be-semana-carril" data-tono={area}>
              <h2 id={`carril-${area}`}>
                <IconoDelArea area={area} />
                {AREA[area].nombre}
              </h2>
              {columnas.length === 0 ? <p className="be-semana-carril__nada be-nota">Nada en estos días.</p> : null}
              <ul aria-labelledby={`carril-${area}`}>
                {columnas.map((c) => (
                  <UnDia key={c.clave} columna={c} hoy={hoy} alAbrir={alAbrir} alSenalar={senalar} alVerTodas={() => setJuntas(c)} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <Leyenda marcas={marcas} areas={areas} />
      {cartel ? (
        <p className="be-semana-cartel" aria-hidden="true" style={conVariables({ '--x': `${cartel.x / 16}rem`, '--y': `${cartel.y / 16}rem` })}>
          <strong>{cartel.quien}</strong>
          {cartel.dice.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </p>
      ) : null}
      {juntas ? <Juntas columna={juntas} hoy={hoy} alCerrar={() => setJuntas(null)} /> : null}
    </section>
  );
}

function Fechas({ eje, enHoy }: { eje: EjeDeLosDias; enHoy: number }) {
  return (
    <p className="be-semana-linea__fechas" aria-hidden="true">
      {fechasDelEje(eje).map((f) => (
        <span key={f.dia} style={conVariables({ '--en': f.en })}>
          {diaYMesCivil(f.dia)}
        </span>
      ))}
      {lasPuntas(eje).map((p) => (
        <span key={p.punta} data-punta={p.punta} style={conVariables({ '--en': p.en })}>
          {PUNTA[p.punta]}
        </span>
      ))}
      <b style={conVariables({ '--en': enHoy })}>hoy {Number(eje.hoy.slice(8))}</b>
    </p>
  );
}

function UnDia({
  columna: { en, libre, marcas, punta },
  hoy,
  alAbrir,
  alSenalar,
  alVerTodas,
}: {
  columna: Columna;
  hoy: string;
  alAbrir: (personaId: string) => void;
  alSenalar: (cara: HTMLElement | null, m?: Marca) => void;
  alVerTodas: () => void;
}) {
  const seVen = marcas.length <= ENTRAN ? marcas : marcas.slice(0, ENTRAN - 1);
  const sola = marcas.length === 1;
  return (
    <li className="be-semana-dia" style={conVariables({ '--en': en, '--libre': libre })} data-varias={sola ? undefined : ''} data-justo={libre === 1 ? '' : undefined}>
      {seVen.map((m) => (
        <button
          key={m.clave}
          type="button"
          className="be-semana-cara"
          data-que={m.cosas[0].que}
          aria-haspopup="dialog"
          aria-label={`${m.persona.nombre}. ${loQueDice(m, hoy).join('. ')}`}
          onClick={() => alAbrir(m.persona.identityId)}
          onPointerEnter={(e) => (e.pointerType === 'touch' ? undefined : alSenalar(e.currentTarget, m))}
          onPointerLeave={() => alSenalar(null)}
          onFocus={(e) => (e.currentTarget.matches(':focus-visible') ? alSenalar(e.currentTarget, m) : undefined)}
          onBlur={() => alSenalar(null)}
        >
          <Retrato nombre={m.persona.nombre} identidad={m.persona.identityId} tamano={sola ? 'medio' : 'chico'} />
          {sola ? <span className="be-semana-cara__nombre">{enCorto(m.persona.nombre)}</span> : null}
        </button>
      ))}
      {seVen.length < marcas.length ? (
        <button type="button" className="be-semana-cara be-semana-cara--mas" aria-haspopup="dialog" aria-label={`Ver ${marcas.length === 1 ? 'la' : 'las'} ${marcas.length} de ${punta ? PUNTA[punta] : elDiaCivil(marcas[0].dia, hoy)}`} onClick={alVerTodas}>
          <span>+{marcas.length - seVen.length}</span>
        </button>
      ) : null}
    </li>
  );
}

function Leyenda({ marcas, areas }: { marcas: readonly Marca[]; areas: readonly Area[] }) {
  const hay = new Set(marcas.filter((m) => areas.includes(m.area)).flatMap((m) => m.cosas.map((x) => x.que)));
  const [borrador, toma] = [hay.has('borrador'), hay.has('toma')];
  return (
    <p className="be-semana-leyenda be-nota" aria-hidden="true">
      {QUE_ES.filter(([que]) => hay.has(que) && !(que === 'toma' && borrador)).map(([que, texto]) => (
        <span key={que}>
          <i data-que={que} />
          {que === 'borrador' && toma ? 'a medio hacer' : texto}
        </span>
      ))}
    </p>
  );
}

/** Todas las de un día, o las de una punta: cada una con su botón. */
function Juntas({ columna: { area, marcas, punta }, hoy, alCerrar }: { columna: Columna; hoy: string; alCerrar: () => void }) {
  const { dia } = marcas[0];
  return (
    <Ventana titulo={`${AREA[area].nombre}, ${punta ? PUNTA[punta] : dia === hoy ? 'hoy' : elDiaYSuNombre(dia, hoy)}`} ancho="chica" alCerrar={alCerrar}>
      <ul className="be-por-hacer">
        {marcas.flatMap((m) =>
          m.cosas.map((x) => {
            const { que, como } = enDosRenglones(x, hoy);
            const { texto, href } = queHacer(m.persona.identityId, x);
            return (
              <li key={`${m.clave}|${x.que}`}>
                <Retrato nombre={m.persona.nombre} identidad={m.persona.identityId} tamano="medio" />
                <p>
                  <strong>{m.persona.nombre}</strong>
                  <small>
                    {que}: {como}
                  </small>
                </p>
                <Enlace href={href} className="be-boton be-boton--secundario be-boton--compacto">
                  {texto}
                  <Icono nombre="abrir" tamano={15} />
                  <span className="visualmente-oculto">
                    : {m.persona.nombre}, {que}. {SE_ABRE_EN_LA_ANTERIOR}
                  </span>
                </Enlace>
              </li>
            );
          }),
        )}
      </ul>
    </Ventana>
  );
}
