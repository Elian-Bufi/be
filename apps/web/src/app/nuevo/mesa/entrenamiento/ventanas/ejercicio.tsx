'use client';

/**
 * Un ejercicio por dentro: sus series con las repeticiones (o el tiempo), los kilos, el esfuerzo y el descanso de cada una; cómo se
 * cuenta la carga; cómo avanza semana a semana; y lo que se le dice a la persona. Todo queda en el borrador mientras se escribe, y se
 * deshace como lo demás.
 */
import { cardioDe, ETIQUETA_DE_BASE_DE_CARGA, seHaceDeAUnLado, type BaseDeCarga } from '@be/domain';
import { useRef, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { MenuDeAcciones } from '../../../../../components/menu-de-acciones';
import { Campo, Casilla, elegirTodo } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Segmento } from '../../../piezas/segmento';
import { Listo, Ventana } from '../../../piezas/ventana';
import { alEscribirLosKilos, sinLaSerie } from '../aproximaciones';
import type { PrescripcionE } from '../borrador';
import { conElEjercicio } from '../cambios';
import { useMesa } from '../contexto';
import { cabeOtroDato, conElDato, elDato, losOtros, sinElOtro, TOPE_DE_UN_DATO, type DatoConLugar } from '../datos-propios';
import { deVueltaAlEsfuerzo, enPorcentaje } from '../porcentaje';
import {
  cabeOtraSerie,
  comoLaPrimera,
  conLaNota,
  conLoEscrito,
  enLaUnidad,
  filasDe,
  renglonDe,
  sonTodasIguales,
  sumarSerie,
  tieneCargas,
  unidadDe,
  vaEnPorcentaje,
  type CampoDeLaSerie,
  type CeldaDeLaSerie,
  type FilaDeLaSerie,
  type UnidadDeCarga,
} from '../series';
import { Aproximaciones } from './aproximaciones';
import { SuArranque } from './arranque';
import { Cardio } from './cardio';
import type { PropsDeUnaVentana } from './index';
import { LoQueHizo } from './lo-que-hizo';
import { ElPorcentaje } from './porcentaje';
import { SuProgresion } from './progresion';

const UNIDADES: readonly { readonly valor: UnidadDeCarga; readonly texto: string }[] = [
  { valor: 'kg', texto: 'Kilos' },
  { valor: 'lb', texto: 'Libras' },
];
const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const BASES: readonly { readonly valor: BaseDeCarga | 'sin'; readonly texto: string }[] = [
  { valor: 'sin', texto: 'Carga sin aclarar' },
  ...(Object.keys(ETIQUETA_DE_BASE_DE_CARGA) as BaseDeCarga[]).map((b) => ({ valor: b, texto: mayuscula(ETIQUETA_DE_BASE_DE_CARGA[b]) })),
];
const TOPE_DE_LA_NOTA = 1000;
const TOPE_DE_LA_NOTA_DE_UNA_SERIE = 200;
const nombreDeLaFila = (f: FilaDeLaSerie): string => (f.calentamiento ? `Aproximación ${f.numero}` : `Serie ${f.numero}`);

export function VentanaDelEjercicio({ ejercicio: n, alCerrar }: PropsDeUnaVentana & { ejercicio: number }) {
  const { token, sesionPerdida, borrador, sesion, ejercicios, nombreDe, abrir } = useMesa();
  const p = sesion?.prescriptions[n];
  if (!p) return null;
  const cuantos = sesion.prescriptions.length;
  return (
    <Ventana
      titulo={nombreDe(p.exerciseVersionId)}
      retrato={<FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={ejercicios.ficha(borrador.citados[p.exerciseVersionId]?.exerciseId ?? null)} />}
      bajada={renglonDe(p, borrador.estado.notacion)}
      ancho="grande"
      alCerrar={alCerrar}
      pie={
        <>
          {cuantos > 1 ? (
            <>
              <button type="button" className="be-boton be-boton--secundario" disabled={n === 0} onClick={() => abrir({ que: 'ejercicio', ejercicio: n - 1 })}>
                Anterior
              </button>
              <button type="button" className="be-boton be-boton--secundario" disabled={n === cuantos - 1} onClick={() => abrir({ que: 'ejercicio', ejercicio: n + 1 })}>
                Siguiente
              </button>
            </>
          ) : null}
          <Listo />
        </>
      }
    >
      <PorDentro key={p.prescriptionId ?? n} p={p} n={n} />
    </Ventana>
  );
}

function PorDentro({ p, n }: { p: PrescripcionE; n: number }) {
  const { lugar, cambiar, persona } = useMesa();
  const poner = (f: (x: PrescripcionE) => PrescripcionE, junta?: string) => cambiar((e) => conElEjercicio(e, lugar, n, f), junta ? { junta: `${p.prescriptionId ?? n}|${junta}` } : undefined);
  return (
    <div className="be-formulario">
      {cardioDe(p) ? <Cardio p={p} poner={poner} /> : <Series p={p} n={n} poner={poner} />}
      {persona && !cardioDe(p) ? <LoQueHizo p={p} /> : null}
      <SuProgresion p={p} n={n} />
      <DatosPropios p={p} poner={poner} />
      <Campo etiqueta="Una nota para la persona" opcional renglones={2} maximo={TOPE_DE_LA_NOTA} valor={p.note ?? ''} alCambiar={(v) => poner((x) => ({ ...x, note: v || null }), 'nota')} ayuda="La lee en la app, en este ejercicio." />
    </div>
  );
}

interface Parte {
  readonly p: PrescripcionE;
  readonly poner: (f: (x: PrescripcionE) => PrescripcionE, junta?: string) => void;
}

const CON_LUGAR: readonly { readonly rotulo: DatoConLugar; readonly ayuda: string }[] = [
  { rotulo: 'Tempo', ayuda: 'Con palabras: bajar en 3 segundos y subir en 1.' },
  { rotulo: 'Agarre', ayuda: 'Por ejemplo: neutro, o prono y ancho.' },
];

/** El tempo y el agarre, que la persona lee en la app; y, si los hay, los que se pusieron en el editor anterior. */
function DatosPropios({ p, poner }: Parte) {
  const otros = losOtros(p);
  const seVen = cardioDe(p) ? [] : CON_LUGAR.filter(({ rotulo }) => cabeOtroDato(p) || elDato(p, rotulo) !== '');
  return (
    <>
      {seVen.length > 0 ? (
        <div className="be-mesaent-datos">
          {seVen.map(({ rotulo, ayuda }) => (
            <Campo key={rotulo} etiqueta={rotulo} opcional maximo={TOPE_DE_UN_DATO} valor={elDato(p, rotulo)} alCambiar={(v) => poner((x) => conElDato(x, rotulo, v), rotulo)} ayuda={ayuda} />
          ))}
        </div>
      ) : null}
      {otros.length > 0 ? (
        <ul className="be-mesaent-otros" aria-label="Otros datos de este ejercicio">
          {otros.map((o) => (
            <li key={o.lugar}>
              <span>{o.texto}</span>
              <button type="button" className="be-redondo" aria-label={`Quitar «${o.texto}»`} onClick={() => poner((x) => sinElOtro(x, o.lugar))}>
                <Icono nombre="cerrar" tamano={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

const CAMPOS: readonly CampoDeLaSerie[] = ['repeticiones', 'carga', 'esfuerzo', 'descanso'];
/** El teclado del teléfono: «8-12» y «1:30» no entran en el de números. */
const TECLADO = { repeticiones: 'text', carga: 'decimal', esfuerzo: 'decimal', descanso: 'text' } as const;

function Series({ p, n, poner }: Parte & { n: number }) {
  const { borrador, persona, nombreDe, lugar, cambiar } = useMesa();
  const { notacion } = borrador.estado;
  const [sinCargas, setSinCargas] = useState<UnidadDeCarga>(unidadDe(p));
  const [cambioLaUnidad, setCambioLaUnidad] = useState(false);
  /** Las series a las que se les está por escribir una nota. */
  const [conNota, setConNota] = useState<ReadonlySet<number>>(new Set());
  /** Cómo estaba antes de pasarlo a %. */
  const enEsfuerzo = useRef<PrescripcionE | null>(null);
  const unidad = tieneCargas(p) ? unidadDe(p) : sinCargas;
  const filas = filasDe(p, notacion);
  const conPorcentaje = vaEnPorcentaje(p);
  const deTrabajo = filas.filter((f) => !f.calentamiento).length;
  const hayRotas = filas.some((f) => CAMPOS.some((c) => f.celdas[c].noSeLee));
  const titulos: Readonly<Record<CampoDeLaSerie, string>> = { repeticiones: 'Reps', carga: unidad === 'kg' ? 'Kilos' : 'Libras', esfuerzo: notacion, descanso: 'Descanso' };
  const tieneNota = (m: number): boolean => conNota.has(m) || !!p.sets[m]?.note;
  const seVen = conPorcentaje ? CAMPOS.filter((c) => c !== 'esfuerzo') : CAMPOS;
  return (
    <>
      {filas.length > 0 ? (
        <table className="be-mesaent-series">
          <thead>
            <tr>
              <th scope="col">Serie</th>
              {seVen.map((c) => (
                <th key={c} scope="col">
                  {titulos[c]}
                </th>
              ))}
              <td />
            </tr>
          </thead>
          <tbody>
            {filas.map((f, m) => {
              const cual = nombreDeLaFila(f);
              return (
                <tr key={m} data-calentamiento={f.calentamiento ? '' : undefined}>
                  <th scope="row">
                    <span aria-hidden="true">{f.calentamiento ? `A${f.numero}` : f.numero}</span>
                    <span className="visualmente-oculto">{cual}</span>
                  </th>
                  {seVen.map((c) => (
                    <td key={c}>
                      <Celda
                        rotulo={`${cual}: ${titulos[c]}`}
                        celda={f.celdas[c]}
                        teclado={TECLADO[c]}
                        alEscribir={(t, alSalir) => {
                          if (!alSalir && !conLoEscrito(p, m, c, t, { notacion, unidad }).seLee) return;
                          poner((x) => {
                            const con = conLoEscrito(x, m, c, t, { notacion, unidad }).p;
                            return alSalir && c === 'carga' && !f.calentamiento ? alEscribirLosKilos(borrador.estado.planificacion, con) : con;
                          }, `${m}|${c}`);
                        }}
                      />
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="be-redondo"
                      aria-label={`Quitar ${cual.toLowerCase()}`}
                      onClick={() => {
                        // Las que siguen se corren un lugar.
                        setConNota(new Set());
                        cambiar((e) => sinLaSerie(e, lugar, n, m));
                      }}
                    >
                      <Icono nombre="cerrar" tamano={18} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="be-vacio">Todavía no tiene series.</p>
      )}
      {hayRotas ? (
        <p className="be-mesaent-rotas" role="alert">
          Lo marcado no se entiende, y así el plan no se guarda. Repeticiones: 8, 8-12 o 40 s. {notacion}: {notacion === 'RIR' ? 'de 0 a 10' : 'de 6 a 10'}. Descanso: 90 o 1:30.
        </p>
      ) : (
        <p className="be-nota">
          Repeticiones: 8, 8-12 o por tiempo, 40 s. Lo que dejes vacío no se indica.
        </p>
      )}
      <div className="be-mesaent-acciones">
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={!cabeOtraSerie(p)} onClick={() => poner(sumarSerie)}>
          <Icono nombre="mas" tamano={18} />
          Otra serie
        </button>
        {deTrabajo > 1 && !sonTodasIguales(p) ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => poner(comoLaPrimera)}>
            <Icono nombre="duplicar" tamano={18} />
            Todas como la 1
          </button>
        ) : null}
        {filas.length > 0 ? (
          <MenuDeAcciones
            conCartel={false}
            rotulo="Nota para una serie"
            texto="Nota para una serie"
            icono="texto"
            acciones={filas.map((f, m) => ({ clave: String(m), texto: nombreDeLaFila(f), icono: <Icono nombre="texto" tamano={18} />, noSePuede: tieneNota(m) ? 'Ya tiene la suya, acá abajo.' : null, alElegir: () => setConNota(new Set([...conNota, m])) }))}
          />
        ) : null}
      </div>
      {filas.map((f, m) =>
        tieneNota(m) ? <Campo key={m} etiqueta={`Nota de la ${nombreDeLaFila(f).toLowerCase()}`} maximo={TOPE_DE_LA_NOTA_DE_UNA_SERIE} valor={p.sets[m]!.note ?? ''} alCambiar={(t) => poner((x) => conLaNota(x, m, t), `${m}|nota`)} alSalir={() => setConNota(new Set([...conNota].filter((x) => x !== m)))} /> : null,
      )}
      {conPorcentaje ? <ElPorcentaje p={p} n={n} poner={poner} /> : persona ? <SuArranque persona={persona} p={p} poner={poner} /> : null}
      <Aproximaciones p={p} n={n} />
      <div className="be-mesaent-carga">
        <Segmento
          etiqueta="Cómo se pide la intensidad"
          valor={conPorcentaje ? 'PORCENTAJE' : 'ESFUERZO'}
          opciones={[
            { valor: 'ESFUERZO', texto: `Por ${notacion}` },
            { valor: 'PORCENTAJE', texto: '% del 1RM' },
          ]}
          alElegir={(v) => {
            if ((v === 'PORCENTAJE') === conPorcentaje) return;
            const antes = enEsfuerzo.current;
            enEsfuerzo.current = conPorcentaje ? null : p;
            poner((x) => (conPorcentaje ? deVueltaAlEsfuerzo(x, antes) : enPorcentaje(x, true)));
          }}
        />
        <Segmento
          etiqueta="La carga va en"
          valor={unidad}
          opciones={UNIDADES}
          alElegir={(u) => {
            if (u === unidad) return;
            setSinCargas(u);
            setCambioLaUnidad(tieneCargas(p));
            if (tieneCargas(p)) poner((x) => enLaUnidad(x, u));
          }}
        />
        <Desplegable etiqueta="Cómo se cuenta la carga" valor={p.loadBasis ?? 'sin'} opciones={BASES} alElegir={(b) => poner((x) => ({ ...x, loadBasis: b === 'sin' ? null : b }))} />
        <Casilla marcada={p.repetitionBasis === 'PER_SIDE'} alCambiar={(si) => poner((x) => ({ ...x, repetitionBasis: si ? 'PER_SIDE' : seHaceDeAUnLado(nombreDe(p.exerciseVersionId)) ? 'PER_SET' : null }))} detalle="Su tiempo cuenta doble">
          Las repeticiones son por lado
        </Casilla>
      </div>
      {cambioLaUnidad ? (
        <p className="be-nota" role="status">
          Los números quedaron como estaban, ahora en {unidad === 'kg' ? 'kilos' : 'libras'}: revisalos.
        </p>
      ) : null}
    </>
  );
}

/** Mientras se escribe se ve lo escrito; al salir, cómo se entendió. Lo que no se entiende queda a la vista, marcado. */
function Celda({ rotulo, celda, teclado, alEscribir }: { rotulo: string; celda: CeldaDeLaSerie; teclado: 'text' | 'decimal'; alEscribir: (texto: string, alSalir: boolean) => void }) {
  const [escrito, setEscrito] = useState<string | null>(null);
  const [adentro, setAdentro] = useState(false);
  const toco = useRef(false);
  /** El primer clic elige lo que hay, aunque se haya llegado con el teclado; el segundo pone el cursor. */
  const yaEligio = useRef(false);
  const seVe = escrito !== null && (adentro || celda.noSeLee) ? escrito : celda.texto;
  return (
    <input
      type="text"
      inputMode={teclado}
      autoComplete="off"
      maxLength={12}
      aria-label={rotulo}
      aria-invalid={celda.noSeLee && !adentro ? true : undefined}
      value={seVe}
      onFocus={(e) => {
        setEscrito(seVe);
        setAdentro(true);
        toco.current = false;
        yaEligio.current = false;
        elegirTodo(e);
      }}
      onClick={(e) => {
        if (!yaEligio.current && !toco.current) elegirTodo(e);
        yaEligio.current = true;
      }}
      onChange={(e) => {
        toco.current = true;
        setEscrito(e.target.value);
        alEscribir(e.target.value, false);
      }}
      onBlur={(e) => {
        setAdentro(false);
        if (toco.current) alEscribir(e.target.value, true);
      }}
    />
  );
}
