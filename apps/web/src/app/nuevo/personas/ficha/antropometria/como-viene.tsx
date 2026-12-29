'use client';

/**
 * Cómo viene: lo que cambió, dicho en una frase; las cuatro medidas que abren, en el tiempo; y la figura con sus perímetros.
 * - **Un solo tiempo para todo.** Se elige desde cuándo —el último año, si lo hay— o entre qué fechas, y la frase, las líneas y la figura
 *   hablan de lo mismo. Con unas fechas propias, lo de después no está: se ve como se veía ese día.
 * - **Pasar por una fecha** hace que los números y la figura digan lo de esa toma; tocarla la abre.
 * - **Tocar un lugar de la figura** trae esa medida entre las cuatro.
 * - **La figura es de la última que tiene algo que mostrar ahí:** si después hubo una toma solo de peso, dice de qué día es.
 */
import { useMemo } from 'react';
import { useMedida } from '../../../piezas/usar-medida';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { VerloEn3D } from './cuerpo-en-3d';
import { DesdeCuando } from './desde-cuando';
import { FiguraConMedidas, LA_FIGURA_ES, paraLaFigura, QueFigura } from './figura-con-medidas';
import { cambio, conAlgoDe, conFechaEscrita, conUnidad, cuandoFue, deATomas, elEje, elTiempo, elValor, enElTiempo, enEseTiempo, enLaToma, hastaElDia, laFrase, laResta, laRestaDicha, lasDe, lasPrimeras, lugarDelDia, SIN_DATO, unaPorDia, type Medida, type Toma } from './lectura';
import { enPixeles, Linea, useMirarUnaToma } from './linea';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

export function ComoViene({ leido, mira, alVerloEn3D }: { leido: LoLeido; mira: QueSeMira; alVerloEn3D: () => void }) {
  const { hoy } = useFicha();
  const { conFotos, figura, figuraSabida, alElegirFigura } = leido;
  const { filtros, filtrar } = mira;
  const { desde, hasta } = elTiempo(leido.tomas, filtros);
  const tomas = useMemo(() => leido.tomas.filter((t) => enElTiempo({ desde, hasta }, t.dia)), [leido.tomas, desde, hasta]);
  const medidas = useMemo(() => hastaElDia(leido.medidas, hasta), [leido.medidas, hasta]);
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
  const conFigura = conAlgoDe(tomas, enLaFigura);
  const [enElCuerpo, contra] = [suya ?? conFigura[conFigura.length - 1] ?? vista, conFigura[0] ?? primera];
  // Las fechas se escriben de costado: tantas como entran, y una por día.
  const escritas = conFechaEscrita(unaPorDia(tomas, (t) => t.dia), Math.max(2, Math.min(5, Math.floor(ancho / (6 * rem)))));
  return (
    <div className="be-antropo-viene" data-sin-figura={enLaFigura.length === 0 ? '' : undefined}>
      <div className="be-antropo-viene__arriba">
        <p className="be-frase">{laFrase(medidas, desde, hoy, hasta).map((p) => (p.fuerte ? <strong key={p.texto}>{p.texto}</strong> : p.texto))}</p>
        <DesdeCuando tomas={leido.tomas} mira={mira} />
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
                  Toma del {cuandoFue(t, hoy)}
                  {idsConFotos.has(t.id) ? ', con fotos de esos días' : ''}
                </span>
                {escritas.includes(t) ? (
                  <span aria-hidden="true" data-borde={primera.dia === ultima.dia ? undefined : t.dia === primera.dia ? 'izquierda' : t.dia === ultima.dia ? 'derecha' : undefined}>
                    {elDiaCivil(t.dia, hoy)}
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
              <strong>{cuandoFue(enElCuerpo, hoy)}</strong>
              {enElCuerpo.id !== contra.id ? <span className="be-nota"> comparada con el {cuandoFue(contra, hoy)}</span> : null}
            </p>
            <QueFigura sexo={figura} sabida={figuraSabida} alElegir={alElegirFigura} />
          </div>
          <FiguraConMedidas sexo={figura} elegida={filtros.medida} alElegir={(medida) => filtrar((f) => ({ ...f, medida }))} medidas={paraLaFigura(deATomas(enLaFigura, contra.id, enElCuerpo.id), hoy)} />
          <div className="be-antropo-viene__pie">
            <p className="be-nota">{LA_FIGURA_ES}</p>
            <VerloEn3D leido={leido} alAbrir={alVerloEn3D} />
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => leido.armarLaLamina(enElCuerpo.id === leido.tomas[leido.tomas.length - 1]!.id ? null : enElCuerpo.id)}>
              Armar la lámina
            </button>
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
          {c ? `${laResta(m, c.delta)} ${enEseTiempo(c.dias)}` : hay.tipo === 'de-otra-manera' ? 'de otra manera' : hay.tipo === 'falta' ? `el ${cuandoFue(toma!, hoy)}` : `del ${cuandoFue(hay.punto, hoy)}`}
        </span>
        <span className="visualmente-oculto">
          {hay.tipo === 'falta' ? SIN_DATO[hay.porQue].dicho : `${conUnidad(m, hay.punto.valor)} el ${cuandoFue(hay.punto, hoy)}`}
          {c ? `, ${laRestaDicha(m, c.delta)} que el ${cuandoFue(c.de, hoy)}` : ''}
        </span>
      </button>
      <div className="be-antropo-viene__dibujo" onClick={alTocarElDibujo}>
        {dibujo}
      </div>
    </li>
  );
}
