'use client';

/**
 * «Hacer mi copia» de una Plantilla de BE: queda entre las tuyas y la cambiás como quieras; la de BE no se toca. Antes de
 * guardarla dice lo que no entra o lo que hay que completar (`copia-de-be.ts`).
 */
import type { PlantillaDeBeApi } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useGuardarUnaNueva } from '../datos/las-tuyas';
import { useLosEjercicios, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Ventana } from '../piezas/ventana';
import { copiaDeBe } from './copia-de-be';
import { ejerciciosDe, leerPlantillaDeBe } from './lectura';
import { FALTA_EL_NOMBRE, TOPE_DEL_NOMBRE } from './nombre';

/** «Cuerpo completo · mi copia», sin pasarse del tope. */
export const nombreDeLaCopia = (nombre: string): string => {
  const cola = ' · mi copia';
  return `${nombre.slice(0, TOPE_DEL_NOMBRE - cola.length).trimEnd()}${cola}`;
};

export function VentanaDeCopia({ token, sesionPerdida, plantilla, alCerrar }: { token: string; sesionPerdida: SesionPerdida; plantilla: PlantillaDeBeApi; alCerrar: () => void }) {
  const id = useId();
  const sugerido = nombreDeLaCopia(plantilla.name);
  const [nombre, setNombre] = useState(sugerido);
  const [falta, setFalta] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const { guardando, error, guardar } = useGuardarUnaNueva(token, sesionPerdida);
  const ejercicios = useLosEjercicios(
    token,
    useMemo(() => ejerciciosDe([leerPlantillaDeBe(plantilla)]), [plantilla]),
    sesionPerdida,
  );
  const copia = useMemo(() => (ejercicios.estado === 'lista' ? copiaDeBe(plantilla, (exerciseId) => ejercicios.ficha(exerciseId)?.versionId ?? null) : null), [plantilla, ejercicios]);

  const alGuardar = (e: FormEvent) => {
    e.preventDefault();
    if (!copia) return;
    const n = nombre.trim();
    if (!n) {
      setFalta(true);
      return campo.current?.focus();
    }
    void guardar({ name: n, description: plantilla.description || null, structure: copia.estructura, planning: copia.planificacion, copySuggestedLoads: false }, `«${n}» ya es tuya. Cambiala con «Editar» o usala con alguien.`);
  };

  return (
    <Ventana
      titulo="Hacer mi copia"
      bajada={`De «${plantilla.name}». Queda entre las tuyas y la cambiás como quieras.`}
      ancho="chica"
      enviando={guardando}
      sinGuardar={nombre.trim() !== sugerido}
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario" data-pide-cerrar disabled={guardando} onClick={alCerrar}>
            Cancelar
          </button>
          <button type="submit" form={id} className="be-boton" disabled={guardando || !copia}>
            {guardando ? 'Guardando…' : 'Guardar mi copia'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={alGuardar} noValidate>
        <Campo
          etiqueta="Cómo se va a llamar"
          valor={nombre}
          maximo={TOPE_DEL_NOMBRE}
          referencia={campo}
          deshabilitado={guardando}
          error={falta && !nombre.trim() ? FALTA_EL_NOMBRE : null}
          alCambiar={(v) => {
            setNombre(v);
            setFalta(false);
          }}
        />
        {ejercicios.estado === 'falla' ? <Falla texto={textoDelPorQue(ejercicios.motivo ?? 'OTRO', 'los ejercicios de esta plantilla')} reintentar={ejercicios.releer} /> : null}
        {ejercicios.estado === 'cargando' ? (
          <p className="be-nota" role="status">
            Leyendo sus ejercicios…
          </p>
        ) : null}
        {copia ? <LoQueLleva entera={copia.entera} noEntran={copia.noEntran} /> : null}
        {error ? <Falla texto={error} /> : null}
      </form>
    </Ventana>
  );
}

function LoQueLleva({ entera, noEntran }: { entera: boolean; noEntran: readonly string[] }) {
  return (
    <>
      <p className="be-nota">{entera ? 'Lleva sus fases, los descansos, las aproximaciones y la progresión.' : 'Lleva sus fases, las series y la intensidad. Los descansos, las aproximaciones y la progresión se completan con «Editar».'}</p>
      {noEntran.length > 0 ? (
        <div className="be-aparte">
          <p>{noEntran.length === 1 ? 'Un ejercicio no está en tu catálogo y no entra:' : `${noEntran.length} ejercicios no están en tu catálogo y no entran:`}</p>
          <ul>
            {noEntran.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}
