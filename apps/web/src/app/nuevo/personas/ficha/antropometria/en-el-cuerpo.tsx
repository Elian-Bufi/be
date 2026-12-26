'use client';

/**
 * Las medidas en su lugar del cuerpo, comparando dos tomas: por defecto, la última que tiene alguna con la primera.
 * - **Tocar un lugar** muestra todo lo que se midió ahí —su perímetro, sus pliegues, su diámetro—, cada cosa en el tiempo.
 * - **Sin nada tocado,** al lado está la comparación entera, sitio por sitio. Los diámetros no tienen lugar en la figura: van ahí.
 * - Un sitio que en una de las dos tomas no se midió, o se tomó de otra manera, se lee y no se resta.
 */
import { conVariables } from '../../../piezas/variables';
import { Desplegable } from '../../../piezas/desplegable';
import { Segmento } from '../../../piezas/segmento';
import { useMedida } from '../../../piezas/usar-medida';
import { Icono } from '../../../../../components/icono';
import { useFicha } from '../usar-ficha';
import { zonaDe, type FamiliaEnLaFigura } from './figura';
import { FiguraConMedidas, LA_FIGURA_ES, paraLaFigura, QueFigura } from './figura-con-medidas';
import { conAlgoDe, cuandoFue, deATomas, elEje, elValor, enEseTiempo, enPalabras, enSuFamilia, FAMILIA, laEscala, lasDe, SIN_DATO, sinResta, type EnLaToma, type Par, type Toma } from './lectura';
import { ElCambio, Linea } from './linea';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

export function EnElCuerpo({ leido, mira }: { leido: LoLeido; mira: QueSeMira }) {
  const { hoy } = useFicha();
  const { tomas, medidas, figura, figuraSabida, alElegirFigura } = leido;
  const { filtros, filtrar } = mira;
  const cual = (id: string | null): Toma | undefined => tomas.find((t) => t.id === id);
  // Una toma solo de peso no tiene nada que mostrar acá: se puede elegir, y no es la que abre.
  const conAlgo = conAlgoDe(tomas, medidas.filter((m) => m.familia === 'perimetros' || m.familia === 'pliegues' || m.familia === 'diametros'));
  const mirada = cual(filtros.mirada) ?? conAlgo[conAlgo.length - 1] ?? tomas[tomas.length - 1]!;
  const lasDeAntes = tomas.filter((t) => t.en < mirada.en);
  const pedida = cual(filtros.contra);
  const contra = pedida && lasDeAntes.includes(pedida) ? pedida : (lasDeAntes.find((t) => conAlgo.includes(t)) ?? lasDeAntes[0] ?? null);

  const hayPliegues = lasDe(medidas, 'pliegues').length > 0;
  const hayPerimetros = lasDe(medidas, 'perimetros').length > 0;
  const zona = zonaDe(filtros.medida);
  const deLaElegida = medidas.find((m) => m.clave === filtros.medida)?.familia;
  // Si se llega con un pliegue elegido, la figura es la de los pliegues.
  const familia: FamiliaEnLaFigura = !hayPerimetros || (hayPliegues && (filtros.familia === 'pliegues' || (filtros.familia !== 'perimetros' && deLaElegida === 'pliegues'))) ? 'pliegues' : 'perimetros';
  const pares = deATomas(medidas, contra?.id ?? '', mirada.id);
  const deLaZona = zona ? pares.filter((p) => zona.medidas.includes(p.medida.clave)) : [];
  const elegir = (medida: string | null) => filtrar((f) => ({ ...f, medida, familia }));
  const opcion = (t: Toma) => ({ valor: t.id, texto: cuandoFue(t, hoy) });

  return (
    <div className="be-antropo-en-el-cuerpo">
      <section aria-label="Las medidas en la figura">
        <div className="be-antropo-en-el-cuerpo__que">
          {hayPerimetros && hayPliegues ? (
            <Segmento<FamiliaEnLaFigura>
              etiqueta="Qué va en la figura"
              valor={familia}
              opciones={[
                { valor: 'perimetros', texto: FAMILIA.perimetros },
                { valor: 'pliegues', texto: FAMILIA.pliegues },
              ]}
              alElegir={(v) => filtrar((f) => ({ ...f, familia: v, medida: null }))}
            />
          ) : null}
          <QueFigura sexo={figura} sabida={figuraSabida} alElegir={alElegirFigura} />
        </div>
        <FiguraConMedidas
          sexo={figura}
          elegida={filtros.medida}
          alElegir={elegir}
          medidas={paraLaFigura(pares.filter((p) => p.medida.familia === familia), hoy)}
        />
        <p className="be-nota">{LA_FIGURA_ES}</p>
      </section>

      <section aria-label={zona ? `Lo que se midió en ${zona.nombre.toLowerCase()}` : 'Sitio por sitio'} className="be-antropo-en-el-cuerpo__lado">
        <div className="be-antropo-en-el-cuerpo__fechas">
          <Desplegable etiqueta="Qué toma se mira" valor={mirada.id} opciones={[...tomas].reverse().map(opcion)} alElegir={(id) => filtrar((f) => ({ ...f, mirada: id }))} />
          {contra ? (
            <>
              <span>comparada con</span>
              <Desplegable etiqueta="Con qué toma se compara" valor={contra.id} opciones={lasDeAntes.map(opcion)} alElegir={(id) => filtrar((f) => ({ ...f, contra: id }))} />
            </>
          ) : (
            <span className="be-nota">Es la primera: no hay otra antes para comparar.</span>
          )}
        </div>
        {zona ? (
          <>
            <div className="be-antropo-en-el-cuerpo__zona">
              <h2 aria-live="polite">{zona.nombre}</h2>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => elegir(null)}>
                Ver todo
              </button>
            </div>
            {deLaZona.length === 0 ? <p className="be-nota">En estas dos tomas no se midió nada ahí.</p> : null}
            <ul className="be-antropo-zona">
              {deLaZona.map((p) => (
                <DeLaZona key={p.medida.clave} par={p} tomas={tomas} mirada={mirada.id} hoy={hoy} alAbrir={() => mira.abrir(mirada.id, (f) => ({ ...f, medida: p.medida.clave }))} />
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="be-nota">{contra ? 'Tocá un lugar del cuerpo para ver lo suyo en el tiempo.' : 'Tocá un lugar del cuerpo para ver lo que se midió ahí.'}</p>
            {(['perimetros', 'pliegues', 'diametros'] as const).map((f) => (
              <SitioPorSitio key={f} titulo={FAMILIA[f]} pares={pares.filter((p) => p.medida.familia === f)} hoy={hoy} conAnterior={contra !== null} alElegir={(clave) => filtrar((x) => ({ ...x, medida: clave, familia: f === 'pliegues' ? 'pliegues' : f === 'perimetros' ? 'perimetros' : x.familia }))} />
            ))}
          </>
        )}
      </section>
    </div>
  );
}

const loQueDio = (p: Par, en: EnLaToma): string => (en.tipo === 'falta' ? SIN_DATO[en.porQue].corto : elValor(p.medida, en.punto.valor));

function DeLaZona({ par, tomas, mirada, hoy, alAbrir }: { par: Par; tomas: readonly Toma[]; mirada: string; hoy: string; alAbrir: () => void }) {
  const [ref, { ancho, rem }] = useMedida<HTMLDivElement>();
  const { medida: m, cambio: c } = par;
  return (
    <li>
      <button type="button" className="be-antropo-zona__cual" aria-haspopup="dialog" onClick={alAbrir}>
        <strong>{m.completo}</strong>
        <Icono nombre="derecha" tamano={15} />
      </button>
      <p className="be-antropo-zona__cuanto">
        <b data-falta={par.despues.tipo === 'falta' ? '' : undefined}>{loQueDio(par, par.despues)}</b>
        {par.despues.tipo === 'falta' ? null : <span className="be-antropo__unidad">{m.unidad}</span>}
        {c ? (
          <span className="be-nota">
            <ElCambio medida={m} cambio={c} /> {c.delta === 0 ? `que el ${cuandoFue(c.de, hoy)}` : enEseTiempo(c.dias)}
          </span>
        ) : (
          <span className="be-nota">{sinResta(par)}</span>
        )}
      </p>
      <div ref={ref} className="be-antropo-zona__linea">
        <Linea medida={m} tomas={tomas} eje={elEje(tomas)} ancho={ancho} alto={4.25 * rem} mirada={mirada} conValores="los-dos" />
      </div>
    </li>
  );
}

/** Una familia entera entre las dos tomas, en un mismo eje: los pliegues en milímetros, lo demás en centímetros. */
function SitioPorSitio({ titulo, pares, hoy, conAnterior, alElegir }: { titulo: string; pares: readonly Par[]; hoy: string; conAnterior: boolean; alElegir: (clave: string) => void }) {
  if (pares.length === 0) return null;
  const valores = pares.flatMap((p) => [p.antes, p.despues].flatMap((x) => (x.tipo === 'valor' ? [x.punto.valor] : [])));
  const { abajo, arriba } = laEscala(valores.length > 0 ? valores : [0]);
  const en = (x: EnLaToma): number | null => (x.tipo === 'valor' ? ((x.punto.valor - abajo) / (arriba - abajo || 1)) * 100 : null);
  return (
    <div className="be-antropo-sitios">
      <h3>
        {titulo} <small>{pares[0]!.medida.unidad}</small>
      </h3>
      <ul>
        {pares.map((p) => {
          const [a, d] = [en(p.antes), en(p.despues)];
          return (
            <li key={p.medida.clave}>
              <button type="button" onClick={() => alElegir(p.medida.clave)}>
                <span>
                  {enSuFamilia(p.medida)}
                  <span className="visualmente-oculto">: {enPalabras(p, hoy)}</span>
                </span>
                <span className="be-antropo-sitios__par" aria-hidden="true" style={conVariables({ '--a': `${Math.min(a ?? d ?? 0, d ?? a ?? 0)}%`, '--b': `${Math.max(a ?? d ?? 0, d ?? a ?? 0)}%` })}>
                  {a !== null && d !== null ? <i /> : null}
                  {a !== null ? <u style={conVariables({ '--en': `${a}%` })} /> : null}
                  {d !== null ? <b style={conVariables({ '--en': `${d}%` })} /> : null}
                </span>
                <span aria-hidden="true" data-falta={p.antes.tipo === 'falta' ? '' : undefined}>
                  {conAnterior ? loQueDio(p, p.antes) : ''}
                </span>
                <strong aria-hidden="true" data-falta={p.despues.tipo === 'falta' ? '' : undefined}>
                  {loQueDio(p, p.despues)}
                </strong>
                <span aria-hidden="true">{p.cambio ? <ElCambio medida={p.medida} cambio={p.cambio} /> : <small>{conAnterior ? sinResta(p) : ''}</small>}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
