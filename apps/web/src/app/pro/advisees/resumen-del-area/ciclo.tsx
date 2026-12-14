'use client';

/**
 * «El ciclo de Nutrición» y «El ciclo de Entrenamiento» (la maqueta, pieza 2): una línea de tiempo sobre las semanas del
 * período, con un carril para el plan (sus versiones y, en Entrenamiento, sus fases), otro para el objetivo, otro para
 * las revisiones (hechas, con su resultado, y la acordada) y otro para las tomas. Lo nuevo desde la última revisión va
 * sombreado, «hoy» es una raya y lo que viene queda a la derecha.
 *
 * Se dibuja al ancho de su tarjeta (crítica 3, punto 7): la letra es la de la página en cualquier ancho. Los rótulos que
 * no entran se cortan y su texto entero queda en la tabla gemela y en el globo.
 */
import { diasEntreFechasCiviles, sumarDiasCiviles, type EjeDeLasSemanas } from '@be/domain';
import { useRef, type ReactNode } from 'react';
import { diaYMesCivil } from '../../../../lib/formato';
import { useAncho, useGloboDelGrafico, type NumerosDeLaPieza } from './base';

export interface TramoDelCarril {
  readonly desde: string;
  /** El último día, o `null` si sigue vigente. */
  readonly hasta: string | null;
  readonly texto: string;
}

export interface DatosDelCiclo {
  readonly planes: readonly TramoDelCarril[];
  /** Las fases de la versión vigente, dentro de su barra (Entrenamiento). */
  readonly fases?: readonly TramoDelCarril[];
  /** El último día del plan vigente, si lo tiene: «termina el 13 dic». */
  readonly finDelPlan?: string | null;
  readonly objetivos: readonly TramoDelCarril[];
  readonly revisiones: readonly { readonly fecha: string; readonly resultado: string }[];
  /** La próxima revisión acordada, si la hay. */
  readonly acordada: { readonly fecha: string; readonly texto: string } | null;
  /** Las tomas del período; `null` si no se ven (sin acceso a Antropometría): el carril no se dibuja. */
  readonly tomas: readonly { readonly fecha: string; readonly texto: string }[] | null;
  /** La última revisión registrada: desde ahí, lo nuevo va sombreado. */
  readonly desdeLaRevision: string | null;
}

const ALTO_DEL_CARRIL = 36;
const COLUMNA = 112;
/** Lo que se ve después de hoy: tres semanas, o hasta lo acordado (con un tope de seis). */
const DIAS_DE_LO_QUE_VIENE = 21;

/** El ancho medio de una letra de los rótulos (12,5 px, con negrita): alcanza para decidir si dos rótulos se pisan. */
const ANCHO_POR_LETRA = 7;

/** Un texto que entra en `ancho` píxeles con letra de 12,5 (unos 6,4 px por letra), o cortado con «…». */
function queEntre(texto: string, ancho: number): string {
  const n = Math.floor(ancho / 6.4);
  if (n <= 1) return '';
  return texto.length <= n ? texto : `${texto.slice(0, Math.max(1, n - 1)).trimEnd()}…`;
}

export function CicloDelArea({ datos, eje, hoy, lectura }: { datos: DatosDelCiclo; eje: EjeDeLasSemanas; hoy: string; lectura: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const W = useAncho(caja, 900);
  const { nodo, props } = useGloboDelGrafico();
  const inicio = eje.semanas[0]?.lunes ?? eje.desde;
  const masAlla = [datos.acordada?.fecha, datos.finDelPlan].filter((f): f is string => !!f && f > hoy).map((f) => sumarDiasCiviles(f, 4));
  const fin = [sumarDiasCiviles(hoy, DIAS_DE_LO_QUE_VIENE), ...masAlla].reduce((a, b) => (b > a ? b : a));
  const finTope = fin > sumarDiasCiviles(hoy, 42) ? sumarDiasCiviles(hoy, 42) : fin;
  const dias = Math.max(1, diasEntreFechasCiviles(inicio, finTope) + 1);
  const x0 = COLUMNA;
  const x1 = W - 6;
  const x = (f: string) => x0 + ((x1 - x0) * Math.max(0, Math.min(dias, diasEntreFechasCiviles(inicio, f)))) / dias;
  const xFin = (f: string) => x0 + ((x1 - x0) * Math.max(0, Math.min(dias, diasEntreFechasCiviles(inicio, f) + 1))) / dias;
  const carriles: { clave: string; nombre: string }[] = [
    { clave: 'plan', nombre: 'Plan' },
    { clave: 'objetivo', nombre: 'Objetivo' },
    { clave: 'revisiones', nombre: 'Revisiones' },
    ...(datos.tomas ? [{ clave: 'tomas', nombre: 'Tomas' }] : []),
  ];
  const yDe = (i: number) => 26 + i * ALTO_DEL_CARRIL;
  const alto = yDe(carriles.length) + 22;
  const xHoy = xFin(hoy);
  const barra = (t: TramoDelCarril, y: number, clase: string, clave: string) => {
    const cortada = t.desde < inicio;
    const a = cortada ? x0 : x(t.desde);
    const b = t.hasta === null ? xHoy : xFin(t.hasta);
    const ancho = Math.max(4, b - a);
    return (
      <g key={clave} data-globo={t.texto}>
        <rect x={a} y={y - 10} width={ancho} height={20} rx={4} className={clase} />
        <text x={a + (cortada ? 14 : 7)} y={y + 4.5} className="ra-ciclo__texto-de-barra">
          {queEntre(t.texto, ancho - (cortada ? 20 : 12))}
        </text>
        {cortada ? <path d={`M${a + 8} ${y - 4}l-4 4 4 4`} className="ra-ciclo__chevron" /> : null}
      </g>
    );
  };
  // Las revisiones: el día y el resultado, sin pisarse (un rótulo a menos de 70 px del anterior se deja para el globo).
  // Tampoco pisan el rótulo de la revisión acordada: con una revisión pocos días antes, «3 dic · Mantener» y «13 dic ·
  // acordada · sin registrar» se encimaban (recorrido del 14/12). El rótulo de la acordada va a la izquierda de su punto;
  // si ahí cae el punto de una revisión, pasa a la derecha (sobre «lo que viene», con halo), si entra. Lo acordado tiene
  // prioridad (es lo que falta hacer): el rótulo de una revisión que lo alcanzaría queda en su globo.
  let ultimoRotulo = -Infinity;
  const marcas: ReactNode[] = [];
  const yR = yDe(2);
  const anchoDelTexto = (texto: string) => texto.length * ANCHO_POR_LETRA;
  const revisionesVisibles = datos.revisiones.filter((r) => r.fecha >= inicio && r.fecha <= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const rotuloDeLaAcordada = datos.acordada ? (datos.acordada.fecha < hoy ? 'acordada · sin registrar' : 'acordada') : null;
  const xAcordada = datos.acordada ? x(datos.acordada.fecha) : 0;
  const anchoDeLaAcordada = datos.acordada && rotuloDeLaAcordada ? Math.max(anchoDelTexto(diaYMesCivil(datos.acordada.fecha)), anchoDelTexto(rotuloDeLaAcordada)) : 0;
  const puntoBajoElRotulo = revisionesVisibles.some((r) => {
    const cx = x(r.fecha) + 2;
    return cx + 7 > xAcordada - 8 - anchoDeLaAcordada && cx - 7 < xAcordada - 8;
  });
  // A la derecha, el rótulo arranca pasada la línea de hoy: con la acordada un día antes, la línea lo partía al medio.
  const xRotuloALaDerecha = Math.max(xAcordada + 12, xHoy + 6);
  const acordadaALaDerecha = Boolean(datos.acordada) && puntoBajoElRotulo && xRotuloALaDerecha + anchoDeLaAcordada <= W;
  const bordeDeLaAcordada = !datos.acordada ? Infinity : acordadaALaDerecha ? xAcordada - 8 : xAcordada - 8 - anchoDeLaAcordada - 8;
  revisionesVisibles.forEach((r, i) => {
      const cx = x(r.fecha) + 2;
      const finDelRotulo = cx + 10 + Math.max(anchoDelTexto(diaYMesCivil(r.fecha)), anchoDelTexto(r.resultado));
      const conRotulo = cx - ultimoRotulo >= 70 && cx < xHoy - 30 && finDelRotulo <= bordeDeLaAcordada;
      if (conRotulo) ultimoRotulo = cx;
      marcas.push(
        <g key={`r${i}`} data-globo={`Revisión del ${diaYMesCivil(r.fecha)}: ${r.resultado}`}>
          <circle cx={cx} cy={yR} r={6} className="ra-ciclo__revision" />
          <path d={`M${cx - 2.6} ${yR}l1.8 1.9 3.4-3.6`} className="ra-ciclo__tilde" />
          {conRotulo ? (
            <text x={cx + 10} y={yR - 1} className="ra-fuerte">
              {diaYMesCivil(r.fecha)}
              <tspan x={cx + 10} dy={13} className="ra-tenue">
                {r.resultado}
              </tspan>
            </text>
          ) : null}
        </g>,
      );
    });
  const tomas = (datos.tomas ?? []).filter((t) => t.fecha >= inicio && t.fecha <= hoy);
  let ultimaToma = -Infinity;
  const yT = yDe(3);
  return (
    <div className="ra-ciclo" ref={caja}>
      <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={lectura} {...props}>
        {/* Lo nuevo desde la última revisión: sombreado hasta hoy, con su rótulo arriba. */}
        {datos.desdeLaRevision && datos.desdeLaRevision <= hoy ? (
          <g>
            <rect x={Math.max(x0, x(datos.desdeLaRevision))} y={14} width={Math.max(0, xHoy - Math.max(x0, x(datos.desdeLaRevision)))} height={alto - 36} className="ra-franja" />
            <line x1={Math.max(x0, x(datos.desdeLaRevision))} x2={Math.max(x0, x(datos.desdeLaRevision))} y1={14} y2={alto - 22} className="ra-franja__borde" />
            <text x={Math.max(x0, x(datos.desdeLaRevision)) + 6} y={10} className="ra-fuerte">
              {diasEntreFechasCiviles(datos.desdeLaRevision, hoy) === 0 ? 'revisión de hoy' : `desde la revisión · ${diasEntreFechasCiviles(datos.desdeLaRevision, hoy)} ${diasEntreFechasCiviles(datos.desdeLaRevision, hoy) === 1 ? 'día' : 'días'}`}
            </text>
          </g>
        ) : null}
        {/* Lo que viene: después de hoy, más tenue. */}
        <rect x={xHoy} y={14} width={Math.max(0, x1 - xHoy)} height={alto - 36} className="ra-lo-que-viene" />
        {carriles.map((c, i) => (
          <g key={c.clave}>
            <text x={0} y={yDe(i) + 4.5} className="ra-fila">
              {c.nombre}
            </text>
            <line x1={x0} x2={x1} y1={yDe(i)} y2={yDe(i)} className="ra-pista" />
          </g>
        ))}
        {/* El plan: sus versiones; la vigente, con sus fases adentro y, si termina, el fin punteado. */}
        {datos.planes.map((t, i) => barra(t, yDe(0), 'ra-ciclo__barra', `p${i}`))}
        {(datos.fases ?? []).filter((f) => (f.hasta ?? hoy) >= inicio && f.desde <= finTope).map((f, i) => barra(f, yDe(0), 'ra-ciclo__barra ra-ciclo__barra--fase', `f${i}`))}
        {datos.finDelPlan && datos.finDelPlan >= hoy ? (
          <g data-globo={`El plan termina el ${diaYMesCivil(datos.finDelPlan)}`}>
            <rect x={xHoy} y={yDe(0) - 10} width={Math.max(4, xFin(datos.finDelPlan) - xHoy)} height={20} rx={4} className="ra-ciclo__barra ra-ciclo__barra--viene" />
            <text x={xHoy + 7} y={yDe(0) + 4.5} className="ra-ciclo__texto-de-barra">
              {queEntre(`termina el ${diaYMesCivil(datos.finDelPlan)}`, xFin(datos.finDelPlan) - xHoy - 12)}
            </text>
          </g>
        ) : datos.planes.some((p) => p.hasta === null) ? (
          <g>
            <rect x={xHoy} y={yDe(0) - 10} width={Math.max(4, x1 - xHoy)} height={20} rx={4} className="ra-ciclo__barra ra-ciclo__barra--viene" />
            <text x={xHoy + 7} y={yDe(0) + 4.5} className="ra-ciclo__texto-de-barra">
              {queEntre('sigue vigente', x1 - xHoy - 12)}
            </text>
          </g>
        ) : null}
        {datos.objetivos.map((t, i) => barra(t, yDe(1), 'ra-ciclo__barra', `o${i}`))}
        {marcas}
        {datos.acordada ? (
          <g data-globo={datos.acordada.texto}>
            <circle cx={x(datos.acordada.fecha) + 2} cy={yR} r={6} className="ra-ciclo__acordada" />
            <text x={acordadaALaDerecha ? xRotuloALaDerecha : xAcordada - 8} y={yR - 1} textAnchor={acordadaALaDerecha ? 'start' : 'end'} className={acordadaALaDerecha ? 'ra-fuerte ra-con-halo' : 'ra-fuerte'}>
              {diaYMesCivil(datos.acordada.fecha)}
              <tspan x={acordadaALaDerecha ? xRotuloALaDerecha : xAcordada - 8} dy={13} className="ra-tenue">
                {rotuloDeLaAcordada}
              </tspan>
            </text>
          </g>
        ) : null}
        {tomas.map((t, i) => {
          const cx = x(t.fecha) + 2;
          const conTexto = cx - ultimaToma >= 64;
          if (conTexto) ultimaToma = cx;
          return (
            <g key={`t${i}`} data-globo={`Toma ${i + 1}: ${diaYMesCivil(t.fecha)} · ${t.texto}`}>
              <circle cx={cx} cy={yT} r={8} className="ra-ciclo__toma" />
              <text x={cx} y={yT + 4} textAnchor="middle" className="ra-ciclo__numero">
                {i + 1}
              </text>
              {conTexto ? (
                <text x={cx + 12} y={yT + 4.5} className="ra-tenue">
                  {t.texto}
                </text>
              ) : null}
            </g>
          );
        })}
        {/* El eje: el lunes de cada cuatro semanas, «hoy» y lo que viene. */}
        {eje.semanas
          .filter((s) => s.indice % 4 === 0 && Math.abs(x(s.lunes) - xHoy) > 46)
          .map((s) => (
            <text key={s.lunes} x={x(s.lunes)} y={alto - 4} className="ra-tenue">
              {diaYMesCivil(s.lunes)}
            </text>
          ))}
        <line x1={xHoy} x2={xHoy} y1={14} y2={alto - 18} className="ra-hoy" />
        <text x={xHoy} y={alto - 4} textAnchor="middle" className="ra-hoy__texto">
          hoy
        </text>
        <text x={x1} y={alto - 4} textAnchor="end" className="ra-tenue">
          lo que viene →
        </text>
      </svg>
      {nodo}
    </div>
  );
}

/** La tabla gemela del ciclo: un renglón por cosa dibujada. */
export function numerosDelCiclo(datos: DatosDelCiclo, area: string): NumerosDeLaPieza {
  const rango = (t: TramoDelCarril) => `${diaYMesCivil(t.desde)} a ${t.hasta ? diaYMesCivil(t.hasta) : 'hoy (sigue vigente)'}`;
  return {
    titulo: `El ciclo de ${area}`,
    cabecera: ['Carril', 'Cuándo', 'Qué'],
    filas: [
      ...datos.planes.map((t) => ['Plan', rango(t), t.texto]),
      ...(datos.fases ?? []).map((t) => ['Fase', rango(t), t.texto]),
      ...(datos.finDelPlan ? [['Plan', diaYMesCivil(datos.finDelPlan), 'termina']] : []),
      ...datos.objetivos.map((t) => ['Objetivo', rango(t), t.texto]),
      ...datos.revisiones.map((r) => ['Revisión', diaYMesCivil(r.fecha), r.resultado]),
      ...(datos.acordada ? [['Revisión acordada', diaYMesCivil(datos.acordada.fecha), datos.acordada.texto]] : []),
      ...(datos.tomas ?? []).map((t, i) => [`Toma ${i + 1}`, diaYMesCivil(t.fecha), t.texto]),
    ],
  };
}
