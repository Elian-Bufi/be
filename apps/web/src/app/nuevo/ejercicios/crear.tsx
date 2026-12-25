'use client';

/**
 * Crear un ejercicio, de cero o a partir de otro («Editar una copia»: el de BE no se toca). Pide solo el nombre: la
 * clasificación y los músculos se pueden cargar ahora o después, y la imagen se suma desde su ficha.
 *
 * El grupo muscular se propone según el músculo principal mientras no se elija otro: queda a la vista y se cambia ahí mismo.
 *
 * Si se corta la conexión, reintentar no crea otro (`datos/una-vez.ts`). Si quedó creado y no todo lo suyo, se puede mandar lo que falta
 * o dejarlo así.
 */
import { CLASIFICACION_VACIA, type ClasificacionDeEjercicio } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useCrearUnEjercicio, type Creado, type ElNuevo } from '../datos/ejercicios';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Cancelar, Ventana } from '../piezas/ventana';
import { TOPE_DEL_NOMBRE } from '../plantillas/nombre';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { CamposDeClasificacion } from './clasificacion';
import { ElegirMusculos } from './elegir-musculos';
import { eleccionDe, grupoPropuesto, loClasificado, loElegido, mismaClasificacion, sonLosMismos, yaHayUnoQueSeLlama, type Ejercicio } from './lectura';

const A_TU_MANERA = ', a tu manera';
const nombreDeLaCopia = (nombre: string): string => `${nombre.slice(0, TOPE_DEL_NOMBRE - A_TU_MANERA.length).trimEnd()}${A_TU_MANERA}`;

/** De cuál se copia, con sus músculos. `null`: no se pudieron leer. */
export interface Desde {
  readonly ejercicio: Ejercicio;
  readonly zonas: readonly ZonaDelEjercicio[] | null;
}

export function CrearUno({
  token,
  sesionPerdida,
  desde,
  todos,
  alCrear,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  desde: Desde | null;
  todos: readonly Ejercicio[];
  alCrear: (nuevo: ElNuevo) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [de] = useState(() => ({ nombre: desde ? nombreDeLaCopia(desde.ejercicio.name) : '', eleccion: eleccionDe(desde?.zonas ?? []), clase: desde?.ejercicio.classification ?? CLASIFICACION_VACIA }));
  const [nombre, setNombre] = useState(de.nombre);
  const [eleccion, setEleccion] = useState(de.eleccion);
  const [clase, setClase] = useState<ClasificacionDeEjercicio>(de.clase);
  /** Se eligió el grupo, o se lo soltó: ya no se propone. */
  const [grupoElegido, setGrupoElegido] = useState(desde !== null);
  const [falta, setFalta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Se mandó y no se sabe si quedó. Cerrar el aviso no lo resuelve: sigue así hasta la próxima respuesta. */
  const [enDuda, setEnDuda] = useState(false);
  /** Quedó creado, y no todo lo suyo: lo que sigue es mandar lo que falta. */
  const [creado, setCreado] = useState<Creado | null>(null);
  const { creando, crear, alIrse } = useCrearUnEjercicio(token, sesionPerdida);
  const clasificacion: ClasificacionDeEjercicio = grupoElegido ? clase : { ...clase, muscleGroup: grupoPropuesto(eleccion) };
  const cambio = nombre.trim() !== de.nombre || !sonLosMismos(de.eleccion, eleccion) || !mismaClasificacion(de.clase, clase);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (creando) return;
    if (!nombre.trim()) {
      setFalta(true);
      return campo.current?.focus();
    }
    setError(null);
    const r = await crear({ nombre: nombre.trim(), clasificacion: loClasificado(clasificacion), zonas: loElegido(eleccion) });
    if (!r) return;
    if ('noSePudo' in r) {
      setEnDuda(r.enDuda ?? false);
      return setError(r.noSePudo);
    }
    setEnDuda(false);
    if (r.faltaron === null) return alCrear(r);
    setCreado(r);
    setError(`«${nombre.trim()}» quedó creado, pero ${r.faltaron}.`);
  };
  const cerrar = () => {
    alIrse();
    if (creado) alCrear(creado);
    else alCerrar();
  };

  return (
    <Ventana
      titulo={desde ? 'Editar una copia' : 'Crear un ejercicio'}
      bajada={desde ? `Arranca de «${desde.ejercicio.name}», que queda como está.${desde.zonas ? '' : ' No pudimos leer sus músculos: elegilos acá.'}` : 'Queda en los tuyos y se puede usar en cualquier plan. La imagen se suma después, desde su ficha.'}
      ancho="grande"
      enviando={creando}
      sinGuardar={(cambio || enDuda) && !creado ? 'el ejercicio nuevo' : null}
      enDuda={enDuda}
      enfocar={campo}
      alCerrar={cerrar}
      pie={
        <>
          {creado ? (
            <button type="button" className="be-boton be-boton--secundario" onClick={() => alCrear(creado)}>
              Dejarlo así
            </button>
          ) : (
            <Cancelar />
          )}
          <button type="submit" form={id} className="be-boton" aria-disabled={creando || undefined}>
            {creando ? 'Guardando…' : creado ? 'Guardar lo que falta' : 'Crear el ejercicio'}
          </button>
        </>
      }
    >
      <form id={id} className="be-crear" onSubmit={(e) => void guardar(e)} noValidate>
        {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
        <div className="be-formulario">
          <Campo
            etiqueta="Nombre"
            valor={nombre}
            alCambiar={(v) => {
              setNombre(v);
              setFalta(false);
            }}
            maximo={TOPE_DEL_NOMBRE}
            error={falta ? 'Escribí el nombre del ejercicio.' : null}
            ayuda={!creado && yaHayUnoQueSeLlama(nombre, todos) ? 'Ya hay uno que se llama así. Con otro nombre los vas a distinguir.' : null}
            referencia={campo}
            deshabilitado={creando || creado !== null}
          />
          <CamposDeClasificacion
            valor={clasificacion}
            alCambiar={(c) => {
              if (c.muscleGroup !== clasificacion.muscleGroup) setGrupoElegido(true);
              setClase(c);
            }}
            deshabilitados={creando || creado !== null}
          />
        </div>
        <ElegirMusculos eleccion={eleccion} alCambiar={setEleccion} deshabilitado={creando} />
      </form>
    </Ventana>
  );
}
