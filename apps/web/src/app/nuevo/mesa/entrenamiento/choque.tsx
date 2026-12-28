'use client';

/**
 * El borrador cambió en otra pestaña, o ya no está. Nada se pisa solo: se dice cómo quedó del otro lado y qué pasa con lo de acá, y se
 * elige. Lo escrito sigue en la pantalla mientras tanto.
 */
import { compararEntrenamiento, textoDeLosContadores } from '../../../pro/advisees/comparar-versiones';
import { useMemo } from 'react';
import { siNoEspera } from '../../piezas/si-no-espera';
import type { Estado } from './borrador';
import { useMesa } from './contexto';
import { renglonDe } from './series';

const CUANTOS_SE_LISTAN = 6;

/** Los bloques en la forma en que se comparan: las listas que faltan, vacías. */
const paraComparar = (e: Estado) => e.bloques.map((b) => ({ ...b, sessions: b.sessions ?? [], microcycles: b.microcycles ?? [] }));

export function Choque({ alAbrirElActual }: { alAbrirElActual: () => void }) {
  const { borrador, nombreDe, persona } = useMesa();
  const { choque, estado, guardando, quedarmeConLoMio, traerLoDelOtroLado, yaNoEsta } = borrador;
  const otro = choque?.delOtroLado ?? null;
  const cambios = useMemo(() => {
    if (!otro) return null;
    const nombre = (id: string) => otro.citados[id]?.nombre ?? nombreDe(id);
    return compararEntrenamiento(paraComparar(otro.estado), paraComparar(estado), { nombreDelEjercicio: nombre, renglon: (p) => renglonDe(p, estado.notacion) });
  }, [otro, estado, nombreDe]);
  if (yaNoEsta) return <YaNoEsta dePlantilla={persona === null} alAbrirElActual={alAbrirElActual} />;
  if (!choque) return null;
  return (
    <section className="be-mesaent__choque" role="alert">
      <h2>Este borrador cambió en otra pestaña</h2>
      <p>Lo tuyo todavía no se guardó, para no pisar ese cambio. Elegí con cuál seguir.</p>
      {!otro ? (
        <p>No se pudo leer cómo quedó del otro lado.</p>
      ) : cambios && cambios.lista.length > 0 ? (
        <div>
          <p className="be-nota">Lo que tenés acá, frente a lo guardado: {textoDeLosContadores(cambios)}.</p>
          <ul>
            {cambios.lista.slice(0, CUANTOS_SE_LISTAN).map((x, n) => (
              <li key={`${n}|${x}`}>{x}</li>
            ))}
            {cambios.lista.length > CUANTOS_SE_LISTAN ? <li>y {cambios.lista.length - CUANTOS_SE_LISTAN} más</li> : null}
          </ul>
        </div>
      ) : (
        <p className="be-nota">{persona ? 'Las sesiones son las mismas: cambian las fechas, los días o cómo está configurado.' : 'Las sesiones son las mismas: cambia el nombre o cómo está configurada.'}</p>
      )}
      <div className="be-mesaent__choque-elegir">
        {otro ? (
          <button key="mio" type="button" className="be-boton" {...siNoEspera(guardando, quedarmeConLoMio)}>
            Guardar lo mío
          </button>
        ) : null}
        <button key="otro" type="button" className="be-boton be-boton--secundario" {...siNoEspera(guardando, traerLoDelOtroLado)}>
          {otro ? 'Usar lo de la otra pestaña' : 'Volver a leerlo'}
        </button>
        {otro ? <p className="be-nota">Lo que no elijas se pierde.</p> : null}
      </div>
    </section>
  );
}

/** Se reemplazó, se descartó o se activó en otro lado. */
export function YaNoEsta({ dePlantilla, alAbrirElActual }: { dePlantilla: boolean; alAbrirElActual: () => void }) {
  return (
    <section className="be-mesaent__choque" role="alert">
      <h2>Este borrador ya no está</h2>
      <p>{dePlantilla ? 'Se guardó como plantilla o se descartó en otra pestaña.' : 'Se activó, se descartó o se cambió por otro en otra pestaña.'} Lo que ves acá ya no se puede guardar.</p>
      <div className="be-mesaent__choque-elegir">
        <button type="button" className="be-boton" onClick={alAbrirElActual}>
          {dePlantilla ? 'Ver tus plantillas' : 'Abrir lo que hay ahora'}
        </button>
      </div>
    </section>
  );
}
