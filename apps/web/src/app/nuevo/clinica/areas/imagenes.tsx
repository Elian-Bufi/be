'use client';

/**
 * La mesa de Imágenes.
 * Lo que se pregunta al abrir: ¿qué ya se le miró, dónde, qué contestó cada estudio, y cuál falta?
 * Lo contesta el cuerpo entero con un marco en cada zona que se estudió: la fecha, al lado; con trazos, lo pedido que no tiene resultado. Al
 * elegir una zona, el estudio nuevo queda al lado del anterior.
 * - Ve los estudios por imágenes y nada más: ni qué tiene, ni qué toma, ni por qué se lo pidieron.
 * - Dos estudios hechos con métodos distintos no se restan.
 */
import { loQueQuedoAbierto, vigentes } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { useMedida } from '../../piezas/usar-medida';
import { Ventana } from '../../piezas/ventana';
import { DEL_HOMBRO, HOY } from '../caso';
import { Papel } from '../historia';
import { cuando } from '../lectura';
import { enAniosYMeses, fuentesDeAreas } from './lectura-areas';
import { Lienzo, useLugares, type LoQueSeVe } from './lienzo';
import { historiaDeHoy, useLoDeHoy } from './memoria';
import { Bloque, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

interface Estudio {
  /** El papel del que sale. */
  readonly id: string;
  readonly con: string;
  readonly pregunta: string;
  readonly contesto: string;
}
export interface Zona {
  readonly id: 'hombro' | 'huesos' | 'tiroides' | 'corazon';
  readonly nombre: string;
  readonly lado: 'izquierda' | 'derecha';
  readonly pieza: string;
  readonly luz: readonly string[];
  /** El marco, en metros: ancho, alto y cuánto sube. */
  readonly marco: readonly [ancho: number, alto: number, sube: number];
  /** Del más nuevo al más viejo. */
  readonly estudios: readonly Estudio[];
  /** El pedido que todavía no tiene su estudio. */
  readonly pide?: { readonly id: string; readonly con: string };
}
export const ZONAS: readonly Zona[] = [
  {
    id: 'hombro',
    nombre: 'Hombro derecho',
    lado: 'izquierda',
    pieza: 'm_supraes-',
    luz: ['h_humero-', 'h_escapula-', 'h_clavicula-', 'm_supraes-'],
    marco: [0.15, 0.18, -0.02],
    estudios: [
      { id: 'resonancia', con: 'Resonancia', pregunta: '¿Cuánto se corrió el tendón, y cómo están los otros?', contesto: `Corte de ${DEL_HOMBRO[1].mm} mm, corrido ${DEL_HOMBRO[1].corrida}. Los otros tres, enteros.` },
      { id: 'eco-hombro', con: 'Ecografía', pregunta: '¿El tendón está entero?', contesto: `No: un corte completo de ${DEL_HOMBRO[0].mm} mm.` },
      { id: 'rx', con: 'Radiografía', pregunta: '¿Hay un hueso roto?', contesto: 'No, y la cabeza del húmero está en su lugar.' },
    ],
  },
  {
    id: 'huesos',
    nombre: 'Columna y cadera',
    lado: 'izquierda',
    pieza: 'h_coxal',
    luz: ['LUMBAR', 'h_femur'],
    marco: [0.3, 0.34, 0.05],
    estudios: [{ id: 'dmo', con: 'Densitometría', pregunta: '¿Cuánto mineral tienen los huesos?', contesto: 'Valor T: −1,8 en la columna lumbar y −1,5 en el cuello del fémur.' }],
    pide: { id: 'repetir-densitometria', con: 'Densitometría' },
  },
  {
    id: 'tiroides',
    nombre: 'Tiroides',
    lado: 'derecha',
    pieza: 'tiroides',
    luz: ['tiroides'],
    marco: [0.13, 0.1, 0],
    estudios: [{ id: 'eco-tiroides', con: 'Ecografía', pregunta: '¿Hay un nódulo, y cuánto mide?', contesto: 'Uno de 8 mm, en el lóbulo derecho.' }],
    pide: { id: 'repetir-eco', con: 'Ecografía' },
  },
  {
    id: 'corazon',
    nombre: 'Corazón',
    lado: 'derecha',
    pieza: 'corazon_i',
    luz: ['corazon_d', 'corazon_i'],
    marco: [0.13, 0.14, 0],
    estudios: [{ id: 'ecocardio', con: 'Ecocardiograma', pregunta: '¿Qué tamaño tiene y cómo se mueve?', contesto: 'Tamaño y movimiento normales, dice el informe.' }],
  },
];
const CUANTOS = ['ninguno', 'uno', 'dos', 'tres', 'cuatro'];

export function Imagenes({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const fecha = useMemo(() => new Map(vigentes(historia).map((h) => [h.id, h.fecha])), [historia]);
  const sinResultado = useMemo(() => new Map(loQueQuedoAbierto(historia, HOY).flatMap((a) => (a.clase === 'pedido' ? [[a.pedido.id, a.pedido] as const] : []))), [historia]);
  const [cual, setCual] = useState<Zona['id']>('tiroides');
  const [papel, setPapel] = useState<Estudio | null>(null);
  const zona = ZONAS.find((z) => z.id === cual)!;
  const faltan = ZONAS.filter((z) => z.pide && sinResultado.has(z.pide.id));
  const van = ZONAS.reduce((n, z) => n + z.estudios.length, 0);
  return (
    <>
      <Mesa
        quien={profesional('imagenes')}
        alVolver={alVolver}
        dice={`Hay ${van} estudios en ${ZONAS.length} lugares. ${faltan.length === 1 ? 'De uno que ya se pidió falta el resultado' : `De ${CUANTOS[faltan.length]} que ya se pidieron falta el resultado`}.`}
        dibujo={<ElCuerpo zona={zona} fecha={fecha} falta={(z) => faltan.includes(z)} alElegir={setCual} />}
        costado={
          <>
            <section className="be-mesa__elegido" aria-live="polite">
              <h3>{zona.nombre}</h3>
              <ol className="be-placas" aria-label="Del más nuevo al más viejo">
                {faltan.includes(zona) ? (
                  <li data-falta="">
                    <strong>{zona.pide!.con}</strong>
                    <small>Pedida, sin resultado</small>
                    <span>El lugar del estudio nuevo</span>
                  </li>
                ) : null}
                {zona.estudios.map((e) => (
                  <li key={e.id}>
                    <strong>{e.con}</strong>
                    <small>{cuando(fecha.get(e.id)!)}</small>
                    <span>{e.pregunta}</span>
                    <b>{e.contesto}</b>
                    <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-haspopup="dialog" onClick={() => setPapel(e)}>
                      Ver el papel<span className="visualmente-oculto"> de {e.con.toLowerCase()}</span>
                    </button>
                  </li>
                ))}
              </ol>
              {zona.id === 'hombro' ? (
                <p className="be-nota">
                  {DEL_HOMBRO[0].mm} y {DEL_HOMBRO[1].mm} mm salen de dos métodos distintos: no se restan.
                </p>
              ) : null}
            </section>
            <Bloque titulo="Para hoy">
              <ul className="be-mesa__lista">
                <LoQueLeDejaronHoy para="imagenes" />
                {faltan.map((z) => {
                  const antes = sinResultado.get(z.pide!.id)!.antesDe;
                  return (
                    <li key={z.id}>
                      <strong>
                        {z.pide!.con} de {z.nombre.toLowerCase()}.
                      </strong>{' '}
                      {antes ? `Era para antes del ${cuando(antes)}: pasaron ${enAniosYMeses(antes)}.` : `La última es del ${cuando(fecha.get(z.estudios[0].id)!)}: pasaron ${enAniosYMeses(fecha.get(z.estudios[0].id)!)}.`}
                    </li>
                  );
                })}
              </ul>
            </Bloque>
          </>
        }
      >
        <Bloque titulo="Cómo viene a los que faltan" fuentes={fuentesDeAreas('densidadPreparacion', 'densidadMetal', 'ecoTiroidesPreparacion')}>
          <ul className="be-mesa__lista">
            <li>
              <strong>Densitometría.</strong> Sin suplementos de calcio desde 24 horas antes, y sin joyas ni hebillas.
            </li>
            <li>
              <strong>Ecografía de tiroides.</strong> No necesita ninguna preparación.
            </li>
          </ul>
        </Bloque>
        <Bloque titulo="Lo que los informes no dicen" fuentes={fuentesDeAreas('tendonGrasa')}>
          <ul className="be-mesa__lista">
            <li>
              <strong>Resonancia de hombro.</strong> Cuánta grasa hay en el músculo.
            </li>
            <li>
              <strong>Ecografía de hombro.</strong> Cómo están los otros tendones.
            </li>
            <li>
              <strong>Densitometría.</strong> Con qué equipo se hizo. Sirve para comparar la próxima.
            </li>
          </ul>
        </Bloque>
        <Bloque titulo="Cuánto pasó desde el último">
          <dl className="be-datos">
            {ZONAS.map((z) => (
              <div key={z.id}>
                <dt>{z.nombre}</dt>
                <dd>
                  {enAniosYMeses(fecha.get(z.estudios[0].id)!)}
                  <small>{z.estudios[0].con}</small>
                </dd>
              </div>
            ))}
          </dl>
        </Bloque>
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={{ id: 'imagenes-tiroides', de: 'imagenes', para: 'endocrinologia', dice: `La ecografía de tiroides de 2022 sugería un control en 12 meses. De ese control no hay resultado.` }} texto="Dejárselo a Endocrinología" />
          <Dejar aviso={{ id: 'imagenes-densitometria', de: 'imagenes', para: 'reumatologia', dice: 'La densitometría está pedida y no hay resultado. La última es del 19 de agosto de 2021.' }} texto="Dejárselo a Reumatología" />
          <Dejar aviso={{ id: 'imagenes-hombro', de: 'imagenes', para: 'traumatologia', dice: 'La resonancia de hombro no dice cuánta grasa hay en el músculo. Si hace falta, pedir que se vuelva a informar.' }} texto="Dejárselo a Traumatología" />
        </Bloque>
      </Mesa>
      {papel ? (
        <Ventana ancho="cajon" titulo={papel.con} bajada="De dónde sale" queMuestra={papel.con} alCerrar={() => setPapel(null)}>
          <Papel historia={historia} id={papel.id} />
        </Ventana>
      ) : null}
    </>
  );
}

const PIEZAS = ZONAS.map((z) => z.pieza);
/** Cuánto de cada lado del marco se dibuja: las esquinas, como el haz de luz que marca la zona. */
const ESQUINA = 0.28;
const esquinas = (x: number, y: number, a: number, b: number): string =>
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => `M${x - (i * a) / 2} ${y - (j * b) / 2 + j * b * ESQUINA}v${-j * b * ESQUINA}h${i * a * ESQUINA}`).join('');

function ElCuerpo({ zona, fecha, falta, alElegir }: { zona: Zona; fecha: ReadonlyMap<string, string>; falta: (z: Zona) => boolean; alElegir: (id: Zona['id']) => void }) {
  const [caja, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const [lugares, seguir] = useLugares(PIEZAS);
  const alCostado = w >= rem * 31;
  const mira = useMemo((): LoQueSeVe => ({ luz: zona.luz, esqueleto: true, foco: ['cerebro', 'h_coxal'], alto: 1.02, dicho: zona.nombre }), [zona]);
  const lados = (['izquierda', 'derecha'] as const).map((l) => ZONAS.filter((z) => z.lado === l));
  return (
    <>
      <div ref={caja} className="be-perfil" data-nombres={alCostado ? '' : undefined}>
        <Lienzo mira={mira} fijo alDibujar={seguir} dicho={`${NOMBRE_DE_ELLA} de frente, con un marco en cada zona que se estudió. Encendido: ${zona.nombre.toLowerCase()}.`} />
        {w > 0 ? (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            {lados.flatMap((l, k) =>
              l.map((z, i) => {
                const a = lugares[z.pieza];
                if (!a) return null;
                const [an, al, sube] = z.marco.map((m) => m * a.m);
                const [x, y] = [k ? w - rem * 11.5 : rem * 11.5, ((i + 0.5) / l.length) * h];
                const borde = a.x + ((k ? 1 : -1) * an) / 2;
                return (
                  <g key={z.id} data-como={falta(z) ? 'falta' : 'esta'} data-va={z === zona ? '' : undefined}>
                    {alCostado ? <path d={`M${x} ${y}h${k ? -12 : 12}L${borde.toFixed(1)} ${(a.y - sube).toFixed(1)}`} /> : null}
                    <path className="be-perfil__marco" d={esquinas(a.x, a.y - sube, an, al)} />
                  </g>
                );
              }),
            )}
          </svg>
        ) : null}
        {lados.map((l, k) => (
          <div key={k}>
            {l.map((z) => (
              <button key={z.id} type="button" className="be-perfil__punto" data-como={falta(z) ? 'falta' : 'esta'} aria-pressed={z === zona} onClick={() => alElegir(z.id)}>
                <strong>{z.nombre}</strong>
                {z.estudios.map((e) => (
                  <span key={e.id}>
                    {e.con}, <span>{cuando(fecha.get(e.id)!)}</span>
                  </span>
                ))}
                {falta(z) ? <em>{z.pide!.con} nueva, sin resultado</em> : null}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="lleno">Ya se hizo</span>
        <span data-como="preguntar">Se pidió otro y falta el resultado</span>
      </p>
    </>
  );
}
