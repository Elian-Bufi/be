'use client';

/**
 * El recorrido de una persona en cada área, sobre un eje de días que es el mismo para todas las que se miran juntas.
 * - **Un hilo por área,** con su color. El punto es el último registro; el aro, la revisión: lleno si venció, vacío si está por venir y a
 *   medias si se hizo y falta aplicarla. La barra que va del aro a hoy es lo que lleva esperando. Con una sin aplicar, la que viene
 *   después también tiene su aro.
 * - **Lo que no entra en el eje** va en el borde, con su fecha escrita.
 * - Es un dibujo: lo mismo se dice con palabras al lado (`enPalabras`).
 */
import type { ReactNode } from 'react';
import { Icono } from '../../../components/icono';
import { diaYMesCivil } from '../../../lib/formato';
import { useMedida } from '../piezas/usar-medida';
import { conVariables } from '../piezas/variables';
import { AREA, conSuFecha, diasDe, elDiaCivil, laQueSigue, losLunes, lugarEn, type Area, type Escala, type Hilo } from './lectura';

/** Lo que ocupa una fecha del eje con su aire, en rem. */
const UNA_FECHA = 2.95;

/** Los lunes y hoy; mientras se señala a una persona, los días de sus marcas. Las fechas que no entran no se dicen: queda la línea. */
export function Eje({ escala, senalada = [] }: { escala: Escala; senalada?: readonly Hilo[] }) {
  const [ref, { ancho, rem }] = useMedida<HTMLSpanElement>();
  const suyos = diasDe(senalada);
  const fechas = conSuFecha(suyos.length > 0 ? suyos : losLunes(escala), escala, ancho, UNA_FECHA * rem);
  return (
    <span ref={ref} className="be-eje" data-de-una={suyos.length > 0 ? '' : undefined} aria-hidden="true">
      {fechas.map((f) => (
        <span key={f.dia} style={conVariables({ '--en': f.en })}>
          {diaYMesCivil(f.dia)}
        </span>
      ))}
      <b style={conVariables({ '--en': lugarEn(escala, escala.hoy).en })}>hoy {Number(escala.hoy.slice(8))}</b>
    </span>
  );
}

export function Pulso({ escala, hilos }: { escala: Escala; hilos: readonly Hilo[] }) {
  return (
    <span className="be-pulso" aria-hidden="true">
      {escala.lunes.map((l) => (
        <i key={l.dia} className="be-pulso__lunes" style={conVariables({ '--en': l.en })} />
      ))}
      <i className="be-pulso__hoy" style={conVariables({ '--en': lugarEn(escala, escala.hoy).en })} />
      {hilos.map((h) => (
        <UnHilo key={h.area} hilo={h} escala={escala} />
      ))}
    </span>
  );
}

function UnHilo({ hilo, escala }: { hilo: Hilo; escala: Escala }) {
  const { area, ultimo, revision } = hilo;
  const { en: hoy } = lugarEn(escala, escala.hoy);
  const enElEje = (dia: string | null | undefined) => (dia ? { dia, ...lugarEn(escala, dia) } : null);
  const [registro, aro, sigue] = [enElEje(ultimo), enElEje(revision?.dia), enElEje(laQueSigue(hilo, escala.hoy))];
  const lugares = [hoy, registro?.en ?? hoy, aro?.en ?? hoy, sigue?.en ?? hoy];
  return (
    <span className="be-hilo" data-tono={area}>
      <i className="be-hilo__linea" style={conVariables({ '--de': Math.min(...lugares), '--a': Math.max(...lugares) })} />
      {revision && aro && revision.como !== 'acordada' ? <i className="be-hilo__espera" data-como={revision.como} style={conVariables({ '--de': aro.en, '--a': hoy })} /> : null}
      {revision && aro ? (
        <EnSuLugar {...aro} hoy={escala.hoy}>
          <Marca que={revision.como} />
        </EnSuLugar>
      ) : null}
      {sigue ? (
        <EnSuLugar {...sigue} hoy={escala.hoy}>
          <Marca que="acordada" />
        </EnSuLugar>
      ) : null}
      {registro ? (
        <EnSuLugar {...registro} hoy={escala.hoy}>
          <Marca que="registro" />
        </EnSuLugar>
      ) : null}
    </span>
  );
}

function EnSuLugar({ en, afuera, dia, hoy, children }: { en: number; afuera: 'antes' | 'despues' | null; dia: string; hoy: string; children: ReactNode }) {
  return (
    <span className="be-hilo__en" data-afuera={afuera ?? undefined} style={conVariables({ '--en': en })}>
      {children}
      {afuera ? <small>{elDiaCivil(dia, hoy)}</small> : null}
    </span>
  );
}

type QueMarca = 'registro' | 'vencida' | 'acordada' | 'sin-aplicar';
const Marca = ({ que }: { que: QueMarca }) => <i className="be-marca-del-dia" data-que={que} />;

const LEYENDA: readonly (readonly [QueMarca, string])[] = [
  ['registro', 'último registro'],
  ['vencida', 'revisión vencida'],
  ['acordada', 'próxima'],
  ['sin-aplicar', 'hecha, sin aplicar'],
];
/** Qué es cada marca. El color es el del área. */
export function Leyenda() {
  return (
    <span className="be-leyenda-del-pulso" aria-hidden="true">
      {LEYENDA.map(([que, texto]) => (
        <span key={que}>
          <Marca que={que} />
          {texto}
        </span>
      ))}
    </span>
  );
}

/** El ícono de un área, con su color. Una que no ves va apagada. */
export function IconoDelArea({ area, tamano = 18, apagada = false }: { area: Area; tamano?: 15 | 18 | 20; apagada?: boolean }) {
  return (
    <span className="be-del-area" data-tono={apagada ? undefined : area} data-apagada={apagada ? '' : undefined}>
      <Icono nombre={AREA[area].icono} tamano={tamano} />
    </span>
  );
}
