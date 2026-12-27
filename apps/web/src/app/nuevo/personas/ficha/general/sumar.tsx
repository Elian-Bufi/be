'use client';

/**
 * Sumar una banda: a un lado lo que esa persona tiene para mirar y al otro la banda tal como va a quedar, sobre las mismas fechas. La
 * vista previa es la banda de verdad (`partitura.tsx`): lo que se elige adentro (qué del ejercicio, kcal o macros) es lo que se suma.
 */
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLosEjercicios } from '../../../datos/plantillas';
import { Buscar } from '../../../piezas/buscar';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import type { Area } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { SIN_TRAMO, type Cursor } from './banda';
import { ejerciciosDe, enEsasFechas, conSuEjercicio, elDeSiempre } from './entrenamiento';
import { claveDe, type Muestra, type Rango } from './mirada';
import { Partitura } from './partitura';
import { buscarQueSumar, claveDelRenglon, comoSeDibuja, conQueSeEmpieza, loQueSePuedeSumar, type LoQueSeSuma } from './que-sumar';
import type { LosDatos } from './usar-datos';

/** El alto del dibujo, en rem: que entre sin correr la ventana. */
const ALTO = 11;
/** Con más días que estos, cada cosa se dibuja de su semana. */
const MUCHOS_DIAS = 180;

export function VentanaDeSumar({
  rango,
  bandas,
  datos,
  proximas,
  elegida,
  alElegir,
  alSumar,
  alCerrar,
  verDesde,
}: {
  rango: Rango;
  /** Las que ya se miran. */
  bandas: readonly Muestra[];
  datos: LosDatos;
  proximas: Readonly<Partial<Record<Area, string>>>;
  /** Va afuera: lo que hace falta leer para dibujarla se pide con lo demás. `null`, todavía no se eligió. */
  elegida: Muestra | null;
  alElegir: (m: Muestra) => void;
  alSumar: (m: Muestra) => void;
  alCerrar: () => void;
  verDesde: (dia: string) => void;
}) {
  const { areas, hoy, token, sesionPerdida } = useFicha();
  const nombre = useId();
  const lista = useRef<HTMLDivElement>(null);
  const [texto, setTexto] = useState('');
  const buscado = useDeferredValue(texto);
  const { comido, sesiones, tomas, zonas } = datos;
  const puestas = useMemo(() => {
    const deSiempre = elDeSiempre(sesiones, ejerciciosDe(enEsasFechas(sesiones, rango)), hoy);
    return bandas.map((b) => conSuEjercicio(b, deSiempre));
  }, [bandas, sesiones, rango, hoy]);
  const grupos = useMemo(() => loQueSePuedeSumar({ areas, rango, comido: comido.kcal, sesiones, tomas, zonas, bandas: puestas }), [areas, rango, comido.kcal, sesiones, tomas, zonas, puestas]);
  const seVen = useMemo(() => buscarQueSumar(grupos, buscado), [grupos, buscado]);
  const ids = useMemo(() => grupos.flatMap((g) => g.hay).flatMap((r) => r.ejercicio ?? []), [grupos]);
  const fichas = useLosEjercicios(token, ids, sesionPerdida);

  const primera = useMemo(() => conQueSeEmpieza(grupos, puestas), [grupos, puestas]);
  const muestra = elegida ?? primera;
  const renglon = muestra ? claveDelRenglon(muestra) : null;
  // Lo elegido, a la vista: la lista es más larga que la ventana.
  useEffect(() => {
    lista.current?.querySelector('input:checked')?.closest('label')?.scrollIntoView({ block: 'nearest' });
  }, [renglon]);

  const [pasando, setPasando] = useState<string | null>(null);
  const [fijo, setFijo] = useState<string | null>(null);
  const cursor = useMemo((): Cursor => ({ dia: pasando ?? fijo, lee: pasando ?? fijo, fijo, pasar: setPasando, fijar: setFijo, ...SIN_TRAMO }), [pasando, fijo]);
  const laBanda = useMemo(() => (muestra ? [muestra] : []), [muestra]);
  const yaEsta = muestra !== null && puestas.some((b) => claveDe(b) === claveDe(muestra));
  const muchos = Date.parse(rango.hasta) - Date.parse(rango.desde) > MUCHOS_DIAS * 86_400_000;
  return (
    <Ventana
      titulo="Sumar una banda"
      bajada="Queda sobre las mismas fechas que las otras, para mirarlas juntas."
      ancho="grande"
      alCerrar={alCerrar}
      pie={
        <>
          {yaEsta ? <p className="be-sumar__ya">Esa ya la estás mirando.</p> : null}
          <Cancelar />
          <button type="button" className="be-boton" disabled={!muestra || yaEsta} onClick={() => muestra && alSumar(muestra)}>
            Sumar la banda
          </button>
        </>
      }
    >
      <div className="be-sumar">
        <div className="be-sumar__que">
          <Buscar etiqueta="Buscar qué sumar" ayuda="Sentadilla, glúteos, cintura…" texto={texto} alEscribir={setTexto} />
          <div ref={lista} className="be-sumar__lista" role="radiogroup" aria-label="Qué sumar">
            {seVen.map((g) => (
              <section key={g.clave} data-tono={g.area} aria-labelledby={`${nombre}-${g.clave}`}>
                <h3 id={`${nombre}-${g.clave}`}>{g.titulo}</h3>
                {g.hay.map((r) => (
                  <Renglon key={r.clave} nombre={nombre} de={r} elegido={r.clave === renglon} alElegir={() => alElegir(r.muestra)} foto={r.ejercicio ? <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={fichas.ficha(r.ejercicio)} /> : null} />
                ))}
              </section>
            ))}
            {seVen.length === 0 ? <p className="be-nota">No hay nada con «{buscado.trim()}» entre lo que esta persona registró.</p> : null}
          </div>
        </div>
        <div className="be-sumar__vista" role="group" aria-label="Así va a quedar">
          {muestra ? (
            <>
              <Partitura rango={rango} bandas={laBanda} datos={datos} cursor={cursor} proximas={proximas} alElegir={(_, otra) => alElegir(otra)} verDesde={verDesde} alto={ALTO} />
              <p className="be-nota">{comoSeDibuja(muestra, muchos)}</p>
            </>
          ) : (
            <p className="be-nota">Todavía no hay nada registrado para sumar.</p>
          )}
        </div>
      </div>
    </Ventana>
  );
}

function Renglon({ nombre, de, elegido, foto, alElegir }: { nombre: string; de: LoQueSeSuma; elegido: boolean; foto: ReactNode; alElegir: () => void }) {
  return (
    <label className="be-sumar__renglon">
      <input type="radio" name={nombre} checked={elegido} onChange={alElegir} />
      <span>
        <strong>{de.nombre}</strong>
        <small>{de.esta ? 'ya la estás mirando' : de.detalle}</small>
      </span>
      {foto}
    </label>
  );
}
