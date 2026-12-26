'use client';

/**
 * Cada medida en su renglón, en el tiempo: la línea, el último valor y cuánto cambió desde la primera toma.
 * - **Pasar por una fecha** hace que todas digan cuánto daban ese día; con el teclado, las flechas van de toma en toma. Tocar abre esa
 *   toma, con esa medida.
 * - **En el teléfono** no hay por dónde pasar: se toca el dibujo y la barra de arriba dice qué toma es, con el botón para abrirla.
 */
import { useMemo, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { FlechaLlena } from '../../../piezas/dibujos';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { useMedida } from '../../../piezas/usar-medida';
import { conVariables } from '../../../piezas/variables';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { cambio, conUnidad, elEje, elValor, enLaToma, laRestaDicha, losMeses, lugarDelDia, SIN_DATO, type EnLaToma, type Medida, type Toma } from './lectura';
import { ElCambio, enPixeles, Linea, useMirarUnaToma } from './linea';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

export function EnElTiempo({ leido, medidas, mira }: { leido: LoLeido; medidas: readonly Medida[]; mira: QueSeMira }) {
  const { hoy } = useFicha();
  const { tomas, conFotos } = leido;
  const eje = useMemo(() => elEje(tomas), [tomas]);
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  const abrir = (toma: string, medida: string | null = null) => mira.abrir(toma, (f) => ({ ...f, medida }));
  const { mirada, setMirada, boton, conElDedo, sobreElDibujo } = useMirarUnaToma(tomas, eje, caja, (t) => abrir(t));
  const ultima = tomas[tomas.length - 1]!;
  const suya = tomas.find((t) => t.id === mirada) ?? null;
  const vista = suya ?? ultima;
  const alto = 3.875 * rem;
  const idsConFotos = useMemo(() => new Set(conFotos.keys()), [conFotos]);
  const lugar = tomas.indexOf(vista);
  const pasarA = (t: Toma | undefined) => (t ? setMirada(t.id) : undefined);
  return (
    <section className="be-antropo-tiempo" aria-label="Sus medidas en el tiempo" {...sobreElDibujo}>
      <div className="be-antropo-tiempo__toma">
        <button type="button" className="be-redondo" aria-label="La toma anterior" {...siNoEspera(lugar <= 0, () => pasarA(tomas[lugar - 1]))}>
          <Icono nombre="izquierda" />
        </button>
        <span aria-live="polite">Toma del {elDiaCivil(vista.dia, hoy)}</span>
        <button type="button" className="be-redondo" aria-label="La toma que sigue" {...siNoEspera(lugar >= tomas.length - 1, () => pasarA(tomas[lugar + 1]))}>
          <Icono nombre="derecha" />
        </button>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir(vista.id)}>
          Abrirla
        </button>
      </div>
      <div className="be-antropo-tiempo__cabeza">
        <span className="be-antropo-tiempo__cuantas">{medidas.length === 1 ? '1 medida' : `${medidas.length} medidas`}</span>
        <div ref={caja} className="be-antropo-tiempo__eje">
          {losMeses(eje, Math.floor(ancho / (3.25 * rem))).map((m) => (
            <span key={m.dia} aria-hidden="true" style={{ left: enPixeles(m.en, ancho) }}>
              {m.texto}
            </span>
          ))}
          <div role="group" aria-label="Las tomas: con las flechas se pasa de una a otra" onClick={(e) => (mirada && !conElDedo.current && e.detail > 0 ? abrir(mirada) : undefined)}>
            {tomas.map((t) => (
              <button key={t.id} {...boton(t)} className="be-antropo-rombo" data-mirada={t.id === vista.id ? '' : undefined} style={{ left: enPixeles(lugarDelDia(eje, t.dia), ancho) }} aria-haspopup="dialog">
                <span className="visualmente-oculto">
                  Toma del {elDiaCivil(t.dia, hoy)}
                  {conFotos.has(t.id) ? ', con fotos de esos días' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
        <strong className="be-antropo-tiempo__dia">{elDiaCivil(vista.dia, hoy)}</strong>
        <span className="be-antropo-tiempo__desde">{tomas.length > 1 ? `desde el ${elDiaCivil(tomas[0]!.dia, hoy)}` : ''}</span>
      </div>
      <ul className="be-antropo-tiempo__medidas" style={conVariables({ '--mirada': `${enPixeles(lugarDelDia(eje, vista.dia), ancho)}px` })} data-mirando={mirada ? '' : undefined}>
        {medidas.map((m) => (
          <Fila
            key={m.clave}
            medida={m}
            toma={suya}
            ultima={ultima}
            alAbrir={() => abrir(vista.id, m.clave)}
            hoy={hoy}
            dibujo={<Linea medida={m} tomas={tomas} eje={eje} ancho={ancho} alto={alto} mirada={mirada} conFotos={m.clave === 'peso' ? idsConFotos : undefined} />}
            alTocarElDibujo={() => (conElDedo.current ? undefined : abrir(vista.id, m.clave))}
          />
        ))}
      </ul>
      <p className="be-nota be-antropo__clave">
        La flecha dice para dónde fue desde la primera toma:{' '}
        <span className="be-antropo-cambio" data-cuanto="bastante" data-hacia="abajo">
          <FlechaLlena />
        </span>{' '}
        la décima parte o más,{' '}
        <span className="be-antropo-cambio" data-cuanto="poco" data-hacia="abajo">
          <FlechaLlena />
        </span>{' '}
        menos. Cada medida va en su escala, y punteado va lo que en una toma no se midió.{idsConFotos.size > 0 && medidas.some((m) => m.clave === 'peso') ? ' El peso va en un recuadro cuando hay fotos de esos días.' : ''}
      </p>
    </section>
  );
}

/** Mirando una toma, lo de esa toma. Si no, lo último que se midió: si no fue en la última, dice cuándo. */
function Fila({ medida: m, toma, ultima, dibujo, hoy, alAbrir, alTocarElDibujo }: { medida: Medida; toma: Toma | null; ultima: Toma; dibujo: ReactNode; hoy: string; alAbrir: () => void; alTocarElDibujo: () => void }) {
  const hay: EnLaToma = toma ? enLaToma(m, toma.id) : { tipo: 'valor', punto: m.puntos[m.puntos.length - 1]! };
  const dia = hay.tipo === 'falta' ? toma!.dia : hay.punto.dia;
  const c = hay.tipo === 'valor' ? cambio(m, null, hay.punto.en) : null;
  const deOtra = hay.tipo === 'de-otra-manera' ? hay.punto : null;
  return (
    <li className="be-antropo-fila">
      <button type="button" className="be-antropo-fila__nombre" aria-haspopup="dialog" onClick={alAbrir}>
        <strong>{m.nombre}</strong>
        <small>{[m.metodo, m.unidad].filter(Boolean).join(' · ') || 'índice'}</small>
        <span className="visualmente-oculto">
          {hay.tipo === 'falta' ? `el ${elDiaCivil(dia, hoy)}, ${SIN_DATO[hay.porQue].dicho}` : `${conUnidad(m, hay.punto.valor)} el ${elDiaCivil(dia, hoy)}`}
          {c ? `, ${laRestaDicha(m, c.delta)} que el ${elDiaCivil(c.de.dia, hoy)}` : ''}
        </span>
      </button>
      <div className="be-antropo-fila__dibujo" onClick={alTocarElDibujo}>
        {dibujo}
      </div>
      <span className="be-antropo-fila__valor" aria-hidden="true" data-falta={hay.tipo === 'falta' ? '' : undefined}>
        {hay.tipo === 'falta' ? SIN_DATO[hay.porQue].corto : elValor(m, hay.punto.valor)}
        {!toma && dia !== ultima.dia ? <small>del {elDiaCivil(dia, hoy)}</small> : null}
      </span>
      <span className="be-antropo-fila__cambio" aria-hidden="true">
        {deOtra ? 'de otra manera' : c ? <ElCambio medida={m} cambio={c} /> : hay.tipo === 'valor' && m.puntos.length > 1 ? 'la primera' : ''}
      </span>
    </li>
  );
}
