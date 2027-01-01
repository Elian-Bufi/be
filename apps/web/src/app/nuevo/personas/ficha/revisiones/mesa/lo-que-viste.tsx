'use client';

/**
 * Lo que se vio, de a una cosa: su dibujo con el tramo marcado, qué pasó y cómo se lo cuenta a la persona. Es lo que después lee en el
 * informe y en la presentación.
 * - **Una abierta y las demás en un renglón:** se escribe una por vez, y se ve cuántas van.
 * - **Sacar una se puede deshacer** por diez segundos: vuelve a su lugar, con lo escrito.
 * - **También se ve en dos tomas o en dos fotos,** además de en un gráfico: se eligen acá mismo.
 */
import { diasEntreFechas, LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO, LARGO_DEL_NOMBRE_DE_LA_SENAL, LARGO_DEL_TITULO_DEL_HALLAZGO, MAXIMO_DE_GRAFICOS_ALINEADOS, MAXIMO_DE_SENALES_POR_HALLAZGO, sumarDias, type GraficoDelEnfoque, type Senal } from '@be/domain';
import { useEffect, useId, useMemo, useState } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { Icono } from '../../../../../../components/icono';
import { cruzaAreas, idLocalDe, PISTA_DE_AREAS_CRUZADAS, SEGUNDOS_PARA_DESHACER } from '../../../../../pro/advisees/informe/armado-reglas';
import { Campo } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { conVariables } from '../../../../piezas/variables';
import { Dibujo } from '../dibujo';
import type { EjercicioQueSeMira } from '../series';
import { bandaDe, delAl, ejeDe } from '../tiempo';
import type { LoLeido } from '../usar-lo-leido';
import { areaDeUnGrafico, bandasDelGrafico, enQueMedidas, esDelEjercicio, graficoDeLaBanda, lasBandas, NOMBRE_DE_LA_BANDA, nombreDeLaMedida, QUE_COMIDAS, TONO_DE_LA_BANDA, type Banda, type BandasDeUnGrafico, type ComoSeLlama } from './bandas';
import { dibujoDe } from './dibujos';
import { losDosDias, porQueEsPosterior, porQueYaNoEsta } from './dos-tomas-y-dos-fotos';
import { EnDosFotos } from './en-dos-fotos';
import { EnDosTomas } from './en-dos-tomas';
import { cambiarVisto, claveDelGrafico, conGraficos, conSenales, deCuando, HASTA_CUANTOS, laSenal, lasLetrasDe, losDiasDe, losGraficosDe, LUGAR, lugarDelVisto, moverVisto, reponerVisto, sacarVisto, type LoEscrito, type LoQueFalta, type Visto } from './reglas';
import { useLaBanda } from './usar-la-banda';
import type { TomasYFotos } from './usar-tomas-y-fotos';

export function LoQueViste({
  leido,
  escrito,
  ejercicio,
  falta,
  quieto,
  activo,
  alActivar,
  alCambiar,
  alSumar,
  hay,
  conInforme,
}: {
  leido: LoLeido;
  escrito: LoEscrito;
  /** El que se está mirando: con él se suma otra medida. */
  ejercicio: EjercicioQueSeMira | null;
  /** Lo que falta, después de querer registrarla. */
  falta: readonly LoQueFalta[];
  /** Se está registrando: se lee y no se cambia. */
  quieto: boolean;
  activo: string | null;
  alActivar: (id: string | null) => void;
  alCambiar: (cambio: (e: LoEscrito) => LoEscrito) => void;
  /** Una sin marcar nada, con lo que se está mirando. */
  alSumar: () => void;
  hay: TomasYFotos;
  /** Sin el informe no hay dónde guardar dos tomas ni dos fotos: no se ofrecen. */
  conInforme: boolean;
}) {
  const [sacada, setSacada] = useState<{ readonly visto: Visto; readonly donde: number } | null>(null);
  useEffect(() => {
    if (!sacada) return;
    const t = setTimeout(() => setSacada(null), SEGUNDOS_PARA_DESHACER * 1000);
    return () => clearTimeout(t);
  }, [sacada]);
  const { vistos } = escrito;
  const lleno = vistos.length >= HASTA_CUANTOS;
  const sinNada = falta.find((f) => f.lugar === LUGAR.vistos);
  return (
    <section className="be-revisar__parte" aria-labelledby={LUGAR.vistos}>
      <div className="be-revisar__titulo">
        <h3 id={LUGAR.vistos} tabIndex={-1}>
          Lo que viste
        </h3>
        {vistos.length > 0 ? (
          <span className="be-nota">
            {vistos.length} de {HASTA_CUANTOS}
          </span>
        ) : null}
      </div>
      {sinNada ? (
        <p className="be-campo__error" role="alert">
          <Icono nombre="aviso" tamano={15} />
          {sinNada.texto}
        </p>
      ) : null}
      {vistos.length > 0 ? (
        <ol className="be-revisar-vistos">
          {vistos.map((v, i) => {
            const id = idLocalDe(v);
            const letras = lasLetrasDe(vistos, i);
            return id === activo ? (
              <li key={id}>
                <Abierto
                  leido={leido}
                  escrito={escrito}
                  visto={v}
                  letras={letras}
                  ejercicio={ejercicio}
                  falta={falta}
                  quieto={quieto}
                  hay={hay}
                  alCambiar={(cambio) => alCambiar((e) => cambiarVisto(e, id, cambio))}
                  alMover={vistos.length > 1 ? (paso) => alCambiar((e) => moverVisto(e, id, paso)) : null}
                  esLaPrimera={i === 0}
                  esLaUltima={i === vistos.length - 1}
                  alSacar={() => {
                    setSacada({ visto: v, donde: i });
                    alCambiar((e) => sacarVisto(e, id));
                    alActivar(null);
                  }}
                />
              </li>
            ) : (
              <li key={id}>
                <button type="button" className="be-revisar-visto be-revisar-visto--cerrado" data-falta={falta.some((f) => f.lugar.startsWith(`mesa-${id}`)) ? '' : undefined} onClick={() => alActivar(id)}>
                  <Letras de={letras} numero={i + 1} />
                  <span>
                    <strong>{v.title.trim() || 'Falta qué viste'}</strong>
                    <small>{[enQue(v, comoSeLlamaEn(leido)), deCuando(v, leido.hoy) || losDosDias(v, hay, leido.hoy)].filter(Boolean).join(', ')}</small>
                  </span>
                  <Icono nombre="abajo" tamano={18} />
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="be-nota">Arrastrá sobre un tramo de los gráficos y contá lo que viste ahí, o empezá con una de estas.</p>
      )}
      {sacada ? (
        <p className="be-revisar__deshacer" role="status">
          Sacaste {sacada.visto.title.trim() ? `«${sacada.visto.title.trim()}»` : 'una'}.
          <button
            type="button"
            className="be-boton be-boton--secundario be-boton--compacto"
            {...siNoEspera(quieto || lleno, () => {
              alCambiar((e) => reponerVisto(e, sacada.visto, sacada.donde));
              alActivar(idLocalDe(sacada.visto));
              setSacada(null);
            })}
          >
            Deshacer
          </button>
        </p>
      ) : null}
      {lleno ? (
        <p className="be-nota">Entran hasta {HASTA_CUANTOS}: para sumar otra, sacá una.</p>
      ) : (
        <div className="be-revisar__sumar" role="group" aria-label="Sumar algo que viste">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto, alSumar)}>
            <Icono nombre="mas" tamano={18} />
            En un gráfico
          </button>
          {conInforme && leido.verAntropometria ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto || hay.buscando !== null, () => hay.comparar('tomas'))}>
              <Icono nombre="mas" tamano={18} />
              {hay.buscando === 'tomas' ? 'Buscando…' : 'En dos tomas'}
            </button>
          ) : null}
          {conInforme ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto || hay.buscando !== null, () => hay.comparar('fotos'))}>
              <Icono nombre="mas" tamano={18} />
              {hay.buscando === 'fotos' ? 'Buscando…' : 'En dos fotos'}
            </button>
          ) : null}
        </div>
      )}
      {hay.noHay ? (
        <p className="be-nota" role="status">
          {hay.noHay}
        </p>
      ) : null}
      {[hay.sinLeer.tomas, hay.sinLeer.fotos].map((s) => (s ? <Falla key={s.texto} texto={s.texto} reintentar={s.reintentar} /> : null))}
    </section>
  );
}

/** En qué se vio: «Calorías y Peso», «Dos tomas», «Dos fotos». */
const enQue = (v: Visto, comoSeLlama: ComoSeLlama): string => {
  if (v.evidence?.kind === 'FIGURE') return 'Dos tomas';
  if (v.evidence?.kind === 'PHOTOS') return 'Dos fotos';
  return enQueMedidas(losGraficosDe(v), comoSeLlama) || 'Sin dónde mirar';
};
const comoSeLlamaEn =
  ({ ejercicios }: Pick<LoLeido, 'ejercicios'>): ComoSeLlama =>
  (clave) =>
    ejercicios.find((e) => e.clave === clave)?.nombre ?? null;
const Letras = ({ de, numero }: { de: readonly string[]; numero: number }) => (
  <span className="be-revisar-letras" aria-hidden="true">
    {de.length > 0 ? de.map((l) => <i key={l} className="be-revisar-letra">{l}</i>) : <i className="be-revisar-letra be-revisar-letra--sin-tramo">{numero}</i>}
  </span>
);

function Abierto({
  leido,
  escrito,
  visto: v,
  letras,
  ejercicio,
  falta,
  quieto,
  hay,
  alCambiar,
  alMover,
  esLaPrimera,
  esLaUltima,
  alSacar,
}: {
  leido: LoLeido;
  escrito: LoEscrito;
  visto: Visto;
  letras: readonly string[];
  ejercicio: EjercicioQueSeMira | null;
  falta: readonly LoQueFalta[];
  quieto: boolean;
  hay: TomasYFotos;
  alCambiar: (cambio: (v: Visto) => Visto) => void;
  alMover: ((paso: -1 | 1) => void) | null;
  esLaPrimera: boolean;
  esLaUltima: boolean;
  alSacar: () => void;
}) {
  const id = idLocalDe(v);
  const ajuste = useId();
  const [ajustando, setAjustando] = useState(false);
  const graficos = losGraficosDe(v);
  const yaNoEsta = porQueYaNoEsta(v, hay);
  const esPosterior = yaNoEsta ? null : porQueEsPosterior(v, hay, escrito.periodo.hasta, leido.hoy);
  const queFalta = (cual: 'titulo' | 'explicacion' | 'evidencia'): string | null => falta.find((f) => f.lugar === lugarDelVisto(id, cual))?.texto ?? null;
  return (
    <article className="be-revisar-visto" aria-label={v.title.trim() || 'Lo que viste'}>
      <header>
        <Letras de={letras} numero={escrito.vistos.indexOf(v) + 1} />
        <p>
          <strong>{enQue(v, comoSeLlamaEn(leido))}</strong>
          <small>{deCuando(v, leido.hoy) || losDosDias(v, hay, leido.hoy)}</small>
        </p>
        {alMover ? (
          <>
            <button type="button" className="be-redondo" aria-label="Subirla" {...siNoEspera(quieto || esLaPrimera, () => alMover(-1))}>
              <Icono nombre="arriba" tamano={18} />
            </button>
            <button type="button" className="be-redondo" aria-label="Bajarla" {...siNoEspera(quieto || esLaUltima, () => alMover(1))}>
              <Icono nombre="abajo" tamano={18} />
            </button>
          </>
        ) : null}
        <button type="button" className="be-redondo" aria-label="Sacarla" {...siNoEspera(quieto, alSacar)}>
          <Icono nombre="cerrar" tamano={18} />
        </button>
      </header>
      {graficos.map((g) => (
        <EnChico key={claveDelGrafico(g)} leido={leido} visto={v} grafico={g} letras={letras} conNombre={graficos.length > 1} />
      ))}
      {yaNoEsta ? (
        <p className="be-campo__error" role={queFalta('evidencia') ? 'alert' : undefined}>
          <Icono nombre="aviso" tamano={15} />
          {yaNoEsta}
        </p>
      ) : null}
      {esPosterior ? (
        <p className="be-nota" role="note">
          {esPosterior}
        </p>
      ) : null}
      {v.evidence?.kind === 'FIGURE' && !hay.sinLeer.tomas ? leido.verAntropometria ? <EnDosTomas id={id} visto={v} letras={letras} hay={hay} hoy={leido.hoy} quieto={quieto} alCambiar={alCambiar} /> : <p className="be-nota">Las tomas son de un área que hoy no ves.</p> : null}
      {v.evidence?.kind === 'PHOTOS' && !hay.sinLeer.fotos ? <EnDosFotos id={id} visto={v} leido={leido} hay={hay} quieto={quieto} alCambiar={alCambiar} /> : null}
      {cruzaAreas(graficos.map(areaDeUnGrafico)) ? <p className="be-nota">{PISTA_DE_AREAS_CRUZADAS}</p> : null}
      <Campo id={lugarDelVisto(id, 'titulo')} etiqueta="Qué viste" ayuda={v.title ? null : 'Es el título que lee en su app: escribíselo a esa persona.'} valor={v.title} maximo={LARGO_DEL_TITULO_DEL_HALLAZGO} deshabilitado={quieto} error={queFalta('titulo')} alCambiar={(title) => alCambiar((x) => ({ ...x, title }))} />
      <Campo
        id={lugarDelVisto(id, 'explicacion')}
        etiqueta="Cómo se lo contás"
        ayuda={v.explanation ? null : 'Lo lee en su app, en el informe y en la presentación.'}
        renglones={3}
        valor={v.explanation}
        maximo={LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO}
        deshabilitado={quieto}
        error={queFalta('explicacion')}
        alCambiar={(explanation) => alCambiar((x) => ({ ...x, explanation }))}
      />
      {v.evidence?.kind === 'CHARTS' ? (
        <>
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-expanded={ajustando} aria-controls={ajuste} onClick={() => setAjustando(!ajustando)}>
            {ajustando ? 'Listo' : 'Cambiar los días o las medidas'}
          </button>
          <div id={ajuste} className="be-revisar-ajuste" hidden={!ajustando}>
            {ajustando ? <Ajuste leido={leido} escrito={escrito} visto={v} letras={letras} ejercicio={ejercicio} quieto={quieto} alCambiar={alCambiar} /> : null}
          </div>
        </>
      ) : null}
    </article>
  );
}

/** El dibujo chico de un gráfico, con lo marcado: el del ejercicio son tres. De uno que la mesa no dibuja, su nombre: en el informe va entero. */
function EnChico({ grafico, conNombre, ...props }: { leido: LoLeido; visto: Visto; grafico: GraficoDelEnfoque; letras: readonly string[]; conNombre: boolean }) {
  const suyas = useMemo(() => bandasDelGrafico(grafico), [grafico]);
  const nombre = nombreDeLaMedida(grafico, comoSeLlamaEn(props.leido));
  if (!suyas) return <p className="be-nota">{nombre}: se dibuja en el informe.</p>;
  return (
    <>
      {conNombre && suyas.bandas.length > 1 ? <small className="be-nota">{nombre}</small> : null}
      {suyas.bandas.map((b, i) => (
        <Mini key={b} {...props} banda={b} ejercicio={suyas.ejercicio} nombre={nombre} conNombre={conNombre || suyas.bandas.length > 1} esLaPrimera={i === 0} />
      ))}
    </>
  );
}
function Mini({ leido, visto: v, banda, ejercicio, letras, nombre, conNombre, esLaPrimera }: { leido: LoLeido; visto: Visto; banda: Banda; ejercicio: BandasDeUnGrafico['ejercicio']; letras: readonly string[]; nombre: string; conNombre: boolean; esLaPrimera: boolean }) {
  const lectura = useLaBanda(leido, banda, ejercicio);
  if (v.evidence?.kind !== 'CHARTS') return null;
  // Las tres del ejercicio salen de la misma lectura: lo que no se pudo se dice una vez.
  if (lectura.tipo === 'no-se-ve' || lectura.tipo === 'falla') return esLaPrimera ? <p className="be-nota">{lectura.tipo === 'falla' ? `No se pudo leer ${nombre}.` : `${nombre} es de un área que hoy no ves.`}</p> : null;
  const { start: desde, end: hasta } = v.evidence.period;
  const eje = ejeDe({ desde: sumarDias(desde, -Math.max(2, Math.ceil((14 - diasEntreFechas(desde, hasta)) / 2))), hasta });
  return (
    <div className="be-revisar-visto__mini" data-tono={TONO_DE_LA_BANDA[banda]} data-junto={ejercicio ? '' : undefined}>
      {conNombre ? <small className="be-nota">{NOMBRE_DE_LA_BANDA[banda]}</small> : null}
      {lectura.tipo === 'espera' ? (
        <span className="be-espera" aria-hidden="true" />
      ) : (
        <Dibujo {...dibujoDe(lectura.datos, eje, leido.hoy)} tono={TONO_DE_LA_BANDA[banda]} conPuntos={lectura.datos.tipo === 'linea'}>
          {v.signals.map((s, i) => {
            const dias = losDiasDe(s);
            const lugar = dias && bandaDe(eje, dias.desde, dias.hasta);
            return lugar ? (
              <b key={i} className="be-revisar-banda__marcado" data-activo="" style={conVariables({ '--de': lugar.de, '--a': lugar.a })}>
                {esLaPrimera ? <i className="be-revisar-letra">{letras[i]}</i> : null}
              </b>
            ) : null;
          })}
        </Dibujo>
      )}
    </div>
  );
}

/** Los tramos, con su nombre y sus días, y las medidas que se muestran juntas. */
function Ajuste({ leido, escrito, visto: v, letras, ejercicio, quieto, alCambiar }: { leido: LoLeido; escrito: LoEscrito; visto: Visto; letras: readonly string[]; ejercicio: EjercicioQueSeMira | null; quieto: boolean; alCambiar: (cambio: (v: Visto) => Visto) => void }) {
  const id = useId();
  const { hoy } = leido;
  const graficos = losGraficosDe(v);
  const conLasSenales = (senales: readonly Senal[]) => alCambiar((x) => conSenales(x, escrito.periodo, senales));
  const cambiarla = (i: number, s: Senal) => conLasSenales(v.signals.map((x, n) => (n === i ? s : x)));
  const [comoSeLlama, yaEstan] = [comoSeLlamaEn(leido), new Set(graficos.map(claveDelGrafico))];
  // Las tres del ejercicio son un solo gráfico: se ofrece una vez.
  const otras = [
    ...(leido.areas.includes('nutricion') ? QUE_COMIDAS.filter((c) => c.valor !== 'macros').flatMap((c) => lasBandas('nutricion', c.valor, { conPeso: false, conEjercicio: false })) : []),
    ...(leido.verAntropometria ? (['peso'] as const) : []),
    ...(leido.areas.includes('entrenamiento') ? (['carga'] as const) : []),
  ].flatMap((banda) => {
    const grafico = graficoDeLaBanda(banda, ejercicio);
    return grafico && !yaEstan.has(claveDelGrafico(grafico)) ? [{ banda, grafico }] : [];
  });
  return (
    <>
      {v.signals.map((s, i) => {
        const dias = losDiasDe(s);
        return (
          <fieldset key={i} className="be-revisar-ajuste__tramo">
            <legend className="visualmente-oculto">El tramo {letras[i]}</legend>
            <Campo etiqueta={`Nombre del tramo ${letras[i]}`} opcional valor={s.label ?? ''} maximo={LARGO_DEL_NOMBRE_DE_LA_SENAL} deshabilitado={quieto} alCambiar={(t) => cambiarla(i, { ...s, label: t === '' ? null : t })} />
            {dias ? (
              <div className="be-revisar-ajuste__dias">
                <CampoDeFecha id={`${id}-${i}-desde`} etiqueta="Desde" value={dias.desde} hoy={hoy} max={hoy} onChange={(desde) => (desde ? cambiarla(i, laSenal({ desde, hasta: desde > dias.hasta ? desde : dias.hasta }, s.label)) : undefined)} />
                <CampoDeFecha id={`${id}-${i}-hasta`} etiqueta="Hasta" value={dias.hasta} hoy={hoy} max={hoy} onChange={(hasta) => (hasta ? cambiarla(i, laSenal({ desde: hasta < dias.desde ? hasta : dias.desde, hasta }, s.label)) : undefined)} />
              </div>
            ) : null}
            <button type="button" className="be-boton be-boton--quieto be-boton--compacto" {...siNoEspera(quieto, () => conLasSenales(v.signals.filter((_s, n) => n !== i)))}>
              Sacar el tramo {letras[i]}
            </button>
          </fieldset>
        );
      })}
      {v.signals.length < MAXIMO_DE_SENALES_POR_HALLAZGO ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(quieto, () => conLasSenales([...v.signals, laSenal({ desde: escrito.periodo.desde > sumarDias(escrito.periodo.hasta, -6) ? escrito.periodo.desde : sumarDias(escrito.periodo.hasta, -6), hasta: escrito.periodo.hasta })]))}>
          {v.signals.length === 0 ? 'Marcar un tramo' : 'Marcar otro tramo'}
        </button>
      ) : null}
      {graficos.length > 1 ? (
        <ul className="be-revisar-ajuste__medidas">
          {graficos.map((g) => {
            const nombre = nombreDeLaMedida(g, comoSeLlama);
            return (
              <li key={claveDelGrafico(g)}>
                {nombre}
                <button type="button" className="be-redondo" aria-label={`Sacar ${nombre}`} {...siNoEspera(quieto, () => alCambiar((x) => conGraficos(x, graficos.filter((otro) => otro !== g))))}>
                  <Icono nombre="cerrar" tamano={15} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {graficos.length < MAXIMO_DE_GRAFICOS_ALINEADOS && otras.length > 0 ? (
        <Desplegable
          etiqueta="Sumar otra medida al lado"
          valor={null}
          sinElegir="Sumar otra medida al lado"
          deshabilitado={quieto}
          opciones={otras.map(({ banda, grafico }) => ({ valor: banda, texto: nombreDeLaMedida(grafico, comoSeLlama), ...(esDelEjercicio(banda) ? { detalle: 'Carga, repeticiones y RIR' } : {}) }))}
          alElegir={(b) => {
            const elegida = otras.find((x) => x.banda === b);
            if (elegida) alCambiar((x) => conGraficos(x, [...graficos, elegida.grafico]));
          }}
        />
      ) : null}
      <p className="be-nota">El gráfico muestra {v.evidence?.kind === 'CHARTS' ? delAl(v.evidence.period.start, v.evidence.period.end, hoy) : ''}.</p>
    </>
  );
}
