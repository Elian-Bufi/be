'use client';

/**
 * Cómo viene: lo que cambió, dicho en una frase; las cuatro medidas que abren, en el tiempo; y la figura con sus perímetros.
 * - **Un solo tiempo para todo.** Se elige desde cuándo —el último año, si lo hay— y la frase, las líneas y la figura hablan de lo mismo.
 * - **Pasar por una fecha** hace que los números y la figura digan lo de esa toma; tocarla la abre.
 * - **Tocar un lugar de la figura** trae esa medida entre las cuatro.
 */
import { useMemo } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../../marco/secciones';
import { Segmento } from '../../../piezas/segmento';
import { useMedida } from '../../../piezas/usar-medida';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { FiguraConMedidas, LA_FIGURA_ES, paraLaFigura, QueFigura } from './figura-con-medidas';
import { cambio, conFechaEscrita, conUnidad, deATomas, DESDE, desdeCuando, desdePorOmision, desdesQueHay, elEje, elValor, enEseTiempo, enLaToma, hrefDeLaLamina, laFrase, laResta, laRestaDicha, lasDe, lasPrimeras, lugarDelDia, SIN_DATO, type Medida, type Toma } from './lectura';
import { enPixeles, Linea, useMirarUnaToma } from './linea';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

export function ComoViene({ leido, mira }: { leido: LoLeido; mira: QueSeMira }) {
  const { id, hoy } = useFicha();
  const { medidas, conFotos, figura, alElegirFigura } = leido;
  const { filtros, filtrar } = mira;
  const plazos = desdesQueHay(leido.tomas);
  const elegido = filtros.desde !== null && plazos.includes(filtros.desde) ? filtros.desde : desdePorOmision(leido.tomas);
  const desde = desdeCuando(leido.tomas, elegido);
  const tomas = useMemo(() => leido.tomas.filter((t) => desde === null || t.dia >= desde), [leido.tomas, desde]);
  const eje = useMemo(() => elEje(tomas), [tomas]);
  const [caja, { ancho, rem }] = useMedida<HTMLDivElement>();
  const abrir = (toma: string, medida: string | null = null) => mira.abrir(toma, (f) => ({ ...f, medida }));
  const { mirada, boton, conElDedo, sobreElDibujo } = useMirarUnaToma(tomas, eje, caja, (t) => abrir(t));
  const [primera, ultima] = [tomas[0]!, tomas[tomas.length - 1]!];
  const suya = tomas.find((t) => t.id === mirada) ?? null;
  const vista = suya ?? ultima;
  const idsConFotos = useMemo(() => new Set(conFotos.keys()), [conFotos]);
  const primeras = lasPrimeras(medidas, filtros.medida);
  const hayFotos = tomas.some((t) => idsConFotos.has(t.id));

  const familia = lasDe(medidas, 'perimetros').length > 0 ? 'perimetros' : 'pliegues';
  const enLaFigura = lasDe(medidas, familia);
  // Las fechas se escriben de costado: tantas como entran.
  const escritas = conFechaEscrita(tomas, Math.max(2, Math.min(5, Math.floor(ancho / (6 * rem)))));
  return (
    <div className="be-antropo-viene" data-sin-figura={enLaFigura.length === 0 ? '' : undefined}>
      <div className="be-antropo-viene__arriba">
        <h2 className="be-frase">
          {laFrase(medidas, desde, hoy).map((p) => (p.fuerte ? <strong key={p.texto}>{p.texto}</strong> : p.texto))}
        </h2>
        {plazos.length > 1 ? <Segmento etiqueta="Desde cuándo" valor={elegido} opciones={plazos.map((d) => ({ valor: d, texto: DESDE[d] }))} alElegir={(d) => filtrar((f) => ({ ...f, desde: d }))} /> : null}
      </div>
      <section className="be-antropo-viene__medidas" aria-label="Las que abren" {...sobreElDibujo}>
        <ul>
          {primeras.map((m, i) => (
            <UnaDeLasPrimeras
              key={m.clave}
              medida={m}
              toma={suya}
              desde={desde}
              hoy={hoy}
              elegida={m.clave === filtros.medida}
              alAbrir={() => abrir((suya && enLaToma(m, suya.id).tipo !== 'falta' ? suya.id : null) ?? m.puntos[m.puntos.length - 1]!.toma, m.clave)}
              alTocarElDibujo={() => (conElDedo.current ? undefined : abrir(vista.id, m.clave))}
              dibujo={
                <div ref={i === 0 ? caja : undefined}>
                  <Linea medida={m} tomas={tomas} eje={eje} ancho={ancho} alto={5.25 * rem} mirada={vista.id} conValores="los-dos" conFotos={m.clave === 'peso' ? idsConFotos : undefined} />
                </div>
              }
            />
          ))}
        </ul>
        <div className="be-antropo-viene__fechas">
          <span className="be-nota">{hayFotos && primeras.some((m) => m.clave === 'peso') ? <><i className="be-antropo-clave-fotos" /> con fotos</> : null}</span>
          <div role="group" aria-label="Las tomas: con las flechas se pasa de una a otra" onClick={(e) => (mirada && !conElDedo.current && e.detail > 0 ? abrir(mirada) : undefined)}>
            {tomas.map((t) => (
              <button key={t.id} {...boton(t)} className="be-antropo-rombo" data-mirada={t.id === vista.id ? '' : undefined} style={{ left: enPixeles(lugarDelDia(eje, t.dia), ancho) }} aria-haspopup="dialog">
                <span className="visualmente-oculto">
                  Toma del {elDiaCivil(t.dia, hoy)}
                  {idsConFotos.has(t.id) ? ', con fotos de esos días' : ''}
                </span>
                {escritas.includes(t) ? (
                  <span aria-hidden="true" data-borde={t === primera && t !== ultima ? 'izquierda' : t === ultima && t !== primera ? 'derecha' : undefined}>
                    {elDiaCivil(t.dia, hoy).replace(/ \d{4}$/, '')}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </section>
      {enLaFigura.length > 0 ? (
        <section className="be-antropo-viene__cuerpo" aria-label="Sus medidas en el cuerpo">
          <div className="be-antropo-viene__cual">
            <p>
              <strong>{elDiaCivil(vista.dia, hoy)}</strong>
              {vista.id !== primera.id ? <span className="be-nota"> comparada con el {elDiaCivil(primera.dia, hoy)}</span> : null}
            </p>
            <QueFigura sexo={figura} alElegir={alElegirFigura} />
          </div>
          <FiguraConMedidas sexo={figura} elegida={filtros.medida} alElegir={(medida) => filtrar((f) => ({ ...f, medida }))} medidas={paraLaFigura(deATomas(enLaFigura, primera.id, vista.id), hoy)} />
          <div className="be-antropo-viene__pie">
            <p className="be-nota">{LA_FIGURA_ES}</p>
            <Enlace href={hrefDeLaLamina(id)} className="be-boton be-boton--secundario">
              Armar la lámina
              <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
            </Enlace>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** Mirando una toma, lo de esa toma. Si no, lo último que se midió. */
function UnaDeLasPrimeras({ medida: m, toma, desde, hoy, elegida, dibujo, alAbrir, alTocarElDibujo }: { medida: Medida; toma: Toma | null; desde: string | null; hoy: string; elegida: boolean; dibujo: React.ReactNode; alAbrir: () => void; alTocarElDibujo: () => void }) {
  const hay = toma ? enLaToma(m, toma.id) : ({ tipo: 'valor', punto: m.puntos[m.puntos.length - 1]! } as const);
  const c = hay.tipo === 'valor' ? cambio(m, desde, hay.punto.en) : null;
  return (
    <li data-elegida={elegida ? '' : undefined}>
      <button type="button" aria-haspopup="dialog" onClick={alAbrir}>
        <strong>{m.nombre}</strong>
        <span aria-hidden="true" className="be-antropo-viene__valor" data-falta={hay.tipo === 'falta' ? '' : undefined}>
          {hay.tipo === 'falta' ? SIN_DATO[hay.porQue].corto : elValor(m, hay.punto.valor)}
          {hay.tipo === 'falta' ? null : <small>{m.unidad}</small>}
        </span>
        <span aria-hidden="true" className="be-nota">
          {c ? `${laResta(m, c.delta)} ${enEseTiempo(c.dias)}` : hay.tipo === 'de-otra-manera' ? 'de otra manera' : hay.tipo === 'falta' ? `el ${elDiaCivil(toma!.dia, hoy)}` : `del ${elDiaCivil(hay.punto.dia, hoy)}`}
        </span>
        <span className="visualmente-oculto">
          {hay.tipo === 'falta' ? SIN_DATO[hay.porQue].dicho : `${conUnidad(m, hay.punto.valor)} el ${elDiaCivil(hay.punto.dia, hoy)}`}
          {c ? `, ${laRestaDicha(m, c.delta)} que el ${elDiaCivil(c.de.dia, hoy)}` : ''}
        </span>
      </button>
      <div className="be-antropo-viene__dibujo" onClick={alTocarElDibujo}>
        {dibujo}
      </div>
    </li>
  );
}
