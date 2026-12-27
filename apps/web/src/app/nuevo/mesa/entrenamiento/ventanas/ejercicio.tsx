'use client';

/**
 * Un ejercicio por dentro: sus series con las repeticiones (o el tiempo), los kilos, el esfuerzo y el descanso de cada una; cómo se
 * cuenta la carga; y lo que se le dice a la persona. Todo queda en el borrador mientras se escribe, y se deshace como lo demás.
 * Lo que esta mesa todavía no tiene se hace en la versión anterior, con este mismo borrador.
 */
import { cardioDe, conElCardio, ETIQUETA_DE_BASE_DE_CARGA, leerNumero, LIMITES_DE_LA_DURACION, numero, type BaseDeCarga } from '@be/domain';
import { useRef, useState } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { Campo, Casilla, elegirTodo } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Segmento } from '../../../piezas/segmento';
import { Listo, Ventana } from '../../../piezas/ventana';
import type { PrescripcionE } from '../borrador';
import { conElEjercicio } from '../cambios';
import { useMesa } from '../contexto';
import {
  cabeOtraSerie,
  comoLaPrimera,
  conLoEscrito,
  enLaUnidad,
  filasDe,
  quitarSerie,
  renglonDe,
  sonTodasIguales,
  sumarCalentamiento,
  sumarSerie,
  tieneCargas,
  unidadDe,
  vaEnPorcentaje,
  type CampoDeLaSerie,
  type CeldaDeLaSerie,
  type UnidadDeCarga,
} from '../series';
import type { PropsDeUnaVentana } from './index';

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
  const { persona, lugar, cambiar } = useMesa();
  const poner = (f: (x: PrescripcionE) => PrescripcionE, junta?: string) => cambiar((e) => conElEjercicio(e, lugar, n, f), junta ? { junta: `${p.prescriptionId ?? n}|${junta}` } : undefined);
  return (
    <div className="be-formulario">
      {cardioDe(p) ? <Cardio p={p} poner={poner} /> : <Series p={p} poner={poner} />}
      <Campo etiqueta="Una nota para la persona" opcional renglones={2} maximo={TOPE_DE_LA_NOTA} valor={p.note ?? ''} alCambiar={(v) => poner((x) => ({ ...x, note: v || null }), 'nota')} ayuda="La lee en la app, en este ejercicio." />
      {persona ? (
        <div className="be-mesaent-acciones">
          <Enlace href={`/pro/advisees/training?id=${encodeURIComponent(persona.id)}&vista=plan`} className="be-boton be-boton--secundario be-boton--compacto">
            Progresión, % del 1RM y superseries
            <Icono nombre="abrir" tamano={15} />
          </Enlace>
          <p className="be-nota">Se abren en la versión anterior, con este mismo borrador.</p>
        </div>
      ) : null}
    </div>
  );
}

interface Parte {
  readonly p: PrescripcionE;
  readonly poner: (f: (x: PrescripcionE) => PrescripcionE, junta?: string) => void;
}

function Cardio({ p, poner }: Parte) {
  const cardio = cardioDe(p)!;
  const [escrito, setEscrito] = useState(cardio.duracionMinutos === null ? '' : numero(cardio.duracionMinutos));
  const { min, max } = LIMITES_DE_LA_DURACION;
  const leer = (t: string): number | null | undefined => {
    if (t.trim() === '') return null;
    const m = leerNumero(t);
    return m !== null && m >= min && m <= max ? m : undefined;
  };
  return (
    <Campo
      etiqueta="Duración"
      unidad="min"
      maximo={5}
      valor={escrito}
      error={leer(escrito) === undefined ? `Va de ${numero(min)} a ${max} minutos. Mientras tanto queda lo de antes.` : null}
      alCambiar={(v) => {
        setEscrito(v);
        const duracionMinutos = leer(v);
        if (duracionMinutos !== undefined) poner((x) => conElCardio(x, { ...cardio, duracionMinutos }), 'duracion');
      }}
    />
  );
}

const CAMPOS: readonly CampoDeLaSerie[] = ['repeticiones', 'carga', 'esfuerzo', 'descanso'];
/** El teclado del teléfono: «8-12» y «1:30» no entran en el de números. */
const TECLADO = { repeticiones: 'text', carga: 'decimal', esfuerzo: 'decimal', descanso: 'text' } as const;

function Series({ p, poner }: Parte) {
  const { borrador } = useMesa();
  const { notacion } = borrador.estado;
  const [sinCargas, setSinCargas] = useState<UnidadDeCarga>(unidadDe(p));
  const [cambioLaUnidad, setCambioLaUnidad] = useState(false);
  const unidad = tieneCargas(p) ? unidadDe(p) : sinCargas;
  const filas = filasDe(p, notacion);
  const enPorcentaje = vaEnPorcentaje(p);
  const deTrabajo = filas.filter((f) => !f.calentamiento).length;
  const hayRotas = filas.some((f) => CAMPOS.some((c) => f.celdas[c].noSeLee));
  const titulos: Readonly<Record<CampoDeLaSerie, string>> = { repeticiones: 'Reps', carga: unidad === 'kg' ? 'Kilos' : 'Libras', esfuerzo: notacion, descanso: 'Descanso' };
  const seVen = enPorcentaje ? CAMPOS.filter((c) => c !== 'esfuerzo') : CAMPOS;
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
              const cual = f.calentamiento ? `Calentamiento ${f.numero}` : `Serie ${f.numero}`;
              return (
                <tr key={m} data-calentamiento={f.calentamiento ? '' : undefined}>
                  <th scope="row">
                    <span aria-hidden="true">{f.calentamiento ? 'Cal.' : f.numero}</span>
                    <span className="visualmente-oculto">{cual}</span>
                  </th>
                  {seVen.map((c) => (
                    <td key={c}>
                      <Celda
                        rotulo={`${cual}: ${titulos[c]}`}
                        celda={f.celdas[c]}
                        teclado={TECLADO[c]}
                        alEscribir={(t, alSalir) => {
                          if (alSalir || conLoEscrito(p, m, c, t, { notacion, unidad }).seLee) poner((x) => conLoEscrito(x, m, c, t, { notacion, unidad }).p, `${m}|${c}`);
                        }}
                      />
                    </td>
                  ))}
                  <td>
                    <button type="button" className="be-redondo" aria-label={`Quitar ${cual.toLowerCase()}`} onClick={() => poner((x) => quitarSerie(x, m))}>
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
          {enPorcentaje ? ' Este ejercicio va en % del 1RM.' : ''}
        </p>
      )}
      <div className="be-mesaent-acciones">
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={!cabeOtraSerie(p)} onClick={() => poner(sumarSerie)}>
          <Icono nombre="mas" tamano={18} />
          Otra serie
        </button>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={!cabeOtraSerie(p)} onClick={() => poner(sumarCalentamiento)}>
          <Icono nombre="mas" tamano={18} />
          Calentamiento
        </button>
        {deTrabajo > 1 && !sonTodasIguales(p) ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => poner(comoLaPrimera)}>
            <Icono nombre="duplicar" tamano={18} />
            Todas como la 1
          </button>
        ) : null}
      </div>
      <div className="be-mesaent-carga">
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
        <Casilla marcada={p.repetitionBasis === 'PER_SIDE'} alCambiar={(si) => poner((x) => ({ ...x, repetitionBasis: si ? 'PER_SIDE' : null }))}>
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
