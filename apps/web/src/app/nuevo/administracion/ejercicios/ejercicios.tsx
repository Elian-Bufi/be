'use client';

/**
 * Los ejercicios que ven todos los profesionales: cada uno con su foto, qué trabaja y lo que todavía le falta.
 * - **«Les falta»** junta los que quedaron sin foto, sin músculos o sin clasificar, para completarlos de a uno. La API no filtra por eso:
 *   se lee el catálogo entero, que son pocas hojas.
 * - Nada se borra: uno dado de baja deja de ofrecerse y los planes que lo usan lo siguen mostrando.
 */
import { COPY_EJERCICIOS_EN_ADMINISTRACION as C, type EjercicioDeAdministracion } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { useEjerciciosDeBe, type UnaLista } from '../../datos/administracion';
import { enEjercicios, musculosEnFrase, queMovimiento } from '../../ejercicios/lectura';
import { Buscar } from '../../piezas/buscar';
import { Desplegable } from '../../piezas/desplegable';
import { FotoDelEjercicio } from '../../piezas/foto';
import { Segmento } from '../../piezas/segmento';
import { useEnLaDireccion } from '../../piezas/usar-en-la-direccion';
import { usePausa } from '../../piezas/usar-pausa';
import { elAbierto, LO_QUE_FALTA, loQueLeFalta, type LoQueFalta } from '../catalogo';
import { CUALES_DE_BE, EN_EJERCICIOS } from '../direccion';
import { useAvisar } from '../marco';
import { ListaLeida, Renglon } from '../piezas';
import { EjercicioDeBeAbierto } from './de-be';
import { EscribirEjercicio } from './escribir';
import { conSuFoto, nadaQuePerder } from './su-foto';

const UN_MOMENTO = 300;
const CUALES = { disponibles: 'AVAILABLE', 'de-baja': 'RETIRED', todos: 'ALL' } as const;
const DICE = { disponibles: C.disponibles, 'de-baja': C.dadosDeBaja, todos: C.todos } as const;
const FALTA: Readonly<Record<LoQueFalta, string>> = { foto: 'la foto', musculos: 'los músculos', clasificacion: 'la clasificación' };
const SIN: Readonly<Record<LoQueFalta, string>> = { foto: 'sin foto', musculos: 'sin músculos', clasificacion: 'con la clasificación incompleta' };

const soloLosQue = (lista: UnaLista<EjercicioDeAdministracion>, falta: LoQueFalta | null): UnaLista<EjercicioDeAdministracion> =>
  falta === null || lista.lectura.tipo !== 'lista' ? lista : { ...lista, lectura: { ...lista.lectura, valor: { ...lista.lectura.valor, filas: lista.lectura.valor.filas.filter((e) => loQueLeFalta(e).includes(falta)) } } };

/** «Empuje horizontal · Barra, Banco · pecho y tríceps» */
function enUnRenglon(e: EjercicioDeAdministracion): string {
  const principales = e.muscleZones.filter((z) => z.role === 'PRIMARY').map((z) => z.zoneId);
  return [queMovimiento(e.classification), principales.length > 0 ? musculosEnFrase(principales) : null].filter(Boolean).join(' · ') || 'Todavía sin clasificar';
}
function comoEsta(e: EjercicioDeAdministracion): string | null {
  if (!e.available) return C.dadoDeBaja;
  const falta = loQueLeFalta(e);
  return falta.length > 0 ? falta.map((x) => SIN[x]).join(', ').replace(/^s/, 'S') : null;
}

export function Ejercicios() {
  const { filtros, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_EJERCICIOS, useSearchParams());
  const avisar = useAvisar();
  const [texto, setTexto] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const buscado = usePausa(texto.trim(), UN_MOMENTO);
  const { cuales, falta } = filtros;
  const leida = useEjerciciosDeBe(CUALES[cuales], buscado, falta !== null);
  const lista = useMemo(() => soloLosQue(leida, falta), [leida, falta]);
  const id = elAbierto('ejercicio', abierto);
  const vacio = falta ? `A ninguno le falta ${FALTA[falta]}.` : buscado ? C.ninguno : cuales === 'de-baja' ? C.ningunoDadoDeBaja : C.ningunoParaMostrar;
  return (
    <>
      <header className="be-cabeza">
        <h1>Ejercicios</h1>
        <button type="button" className="be-boton be-admin-cabeza__accion" aria-haspopup="dialog" onClick={() => setNuevo(true)}>
          <Icono nombre="mas" tamano={18} />
          {C.nuevo}
        </button>
      </header>
      <div className="be-filtros be-filtros--juntos">
        <Buscar etiqueta={C.buscar} ayuda="Un ejercicio, también por sus otros nombres" texto={texto} alEscribir={(t) => setTexto(t.slice(0, 80))} />
        <Segmento etiqueta="Cuáles se miran" valor={cuales} opciones={CUALES_DE_BE.map((c) => ({ valor: c, texto: DICE[c] }))} alElegir={(c) => filtrar((f) => ({ ...f, cuales: c }))} />
        <Desplegable
          etiqueta="Qué les falta"
          className={falta ? 'be-desplegable--puesto' : undefined}
          valor={falta ?? 'nada'}
          opciones={[{ valor: 'nada', texto: 'Completos o no' }, ...LO_QUE_FALTA.map((x) => ({ valor: x, texto: `Les falta ${FALTA[x]}` }))]}
          alElegir={(x) => filtrar((f) => ({ ...f, falta: x === 'nada' ? null : (x as LoQueFalta) }))}
        />
      </div>
      <ListaLeida lista={lista} que="los ejercicios" vacio={<p className="be-vacio">{vacio}</p>}>
        {(filas) => (
          <>
            {falta ? (
              <p className="be-nota" role="status">
                {enEjercicios(filas.length)} {SIN[falta]}.
              </p>
            ) : null}
            <ul className="be-admin-renglones">
              {filas.map((e) => (
                <Renglon
                  key={e.exerciseId}
                  cosa={{ tipo: 'alimentos', apuro: null, retrato: null, id: e.exerciseId, clave: `ejercicio.${e.exerciseId}`, titulo: e.name, detalle: enUnRenglon(e), cuando: comoEsta(e), accion: 'Abrir' }}
                  foto={<FotoDelEjercicio token="" sesionPerdida={nadaQuePerder} ficha={conSuFoto(e, leida.releer)} />}
                  abierto={e.exerciseId === id}
                  alAbrir={abrir}
                />
              ))}
            </ul>
          </>
        )}
      </ListaLeida>
      {id ? <EjercicioDeBeAbierto key={id} id={id} alCerrar={cerrar} /> : null}
      {nuevo ? (
        <EscribirEjercicio
          ejercicio={null}
          alCerrar={() => setNuevo(false)}
          alGuardar={(e) => {
            setNuevo(false);
            avisar({ texto: `${C.hecho.creado(e.name)} Ya lo ven todos los profesionales de Entrenamiento.` });
            abrir(`ejercicio.${e.exerciseId}`);
          }}
        />
      ) : null}
    </>
  );
}
