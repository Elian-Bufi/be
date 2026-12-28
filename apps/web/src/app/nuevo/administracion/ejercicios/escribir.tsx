'use client';

/**
 * Escribir un ejercicio de BE: uno nuevo o corregir uno. Es la misma ventana con que un profesional crea el suyo, más los otros nombres
 * con que se lo encuentra. La foto se suma después, desde su ficha.
 * - Al elegir los músculos se propone su grupo, hasta que se elige uno.
 * - Si otra persona lo cambió mientras tanto, lo escrito queda y se dice antes de pisarlo.
 * Lo que falta y lo que se manda salen de la misma lógica de siempre (`admin/exercises/formulario.ts`), con sus pruebas.
 */
import { COPY_EJERCICIOS_EN_ADMINISTRACION as C, type EjercicioDeAdministracion, type ResultadoAdministrativo } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { esIncierto } from '../../../../lib/intento';
import { borradorDe, pedidoDeAlta, pedidoDeCambio, problemasDelBorrador, type BorradorDeEjercicio } from '../../../admin/exercises/formulario';
import { algoCambio } from '../../datos/administracion';
import { CamposDeClasificacion } from '../../ejercicios/clasificacion';
import { ElegirMusculos } from '../../ejercicios/elegir-musculos';
import { eleccionDe, grupoPropuesto } from '../../ejercicios/lectura';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { OtrosNombres } from '../otros-nombres';
import { BotonQueManda } from '../piezas';
import { porQueNoSeHizo, useMandar } from '../usar-mandar';

const F = C.formulario;
type NoSeHizo = Extract<ResultadoAdministrativo<unknown>, { ok: false }>;

export function EscribirEjercicio({ ejercicio: ahora, alGuardar, alCerrar }: { /** `null`: uno nuevo. */ ejercicio: EjercicioDeAdministracion | null; alGuardar: (e: EjercicioDeAdministracion) => void; alCerrar: () => void }) {
  const id = useId();
  const nombre = useRef<HTMLInputElement>(null);
  const { mandando, mandar } = useMandar();
  // Se corrige el que se abrió: si en el medio lo cambió otra persona, primero se dice.
  const [e, setE] = useState(ahora);
  const [inicial] = useState(() => borradorDe(ahora));
  const [b, setB] = useState<BorradorDeEjercicio>(inicial);
  const [eleccion, setEleccion] = useState(() => eleccionDe(ahora?.muscleZones ?? []));
  /** Se eligió el grupo, o se lo soltó: ya no se propone. */
  const [grupoElegido, setGrupoElegido] = useState(ahora !== null);
  const [seIntento, setSeIntento] = useState(false);
  const [repetido, setRepetido] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);

  const idDe = (campo: string) => `${id}-${campo}`;
  const clasificacion = grupoElegido ? b.clasificacion : { ...b.clasificacion, muscleGroup: grupoPropuesto(eleccion) };
  const lo: BorradorDeEjercicio = { ...b, clasificacion, zonas: { ...Object.fromEntries(Object.keys(b.zonas).map((z) => [z, ''] as const)), ...Object.fromEntries(eleccion.map((m) => [m.zoneId, m.role])) } };
  const problemas = problemasDelBorrador(lo, idDe);
  const error = (campo: string): string | null => (campo === 'nombre' && repetido === b.nombre.trim() ? C.errores.nombreRepetido : seIntento ? (problemas.find((p) => p.campo === idDe(campo))?.texto ?? null) : null);
  const cambio = JSON.stringify(lo) !== JSON.stringify(inicial);

  function porQueNo(r: NoSeHizo): string | null {
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === 'NAME_ALREADY_IN_CATALOG')) {
      setRepetido(b.nombre.trim());
      nombre.current?.focus();
      return null;
    }
    if (r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION') return C.baja.retiradoNoSeEdita;
    return porQueNoSeHizo(r);
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (mandando) return;
    setFalla(null);
    if (problemas[0]) {
      setSeIntento(true);
      return document.getElementById(problemas[0].campo)?.focus();
    }
    const deCambio = e ? pedidoDeCambio(e, lo) : null;
    if (e && !deCambio) return alCerrar();
    const deAlta = pedidoDeAlta(lo);
    const r = e && deCambio ? await mandar([e.exerciseId, deCambio], (token, clave) => apiAdministrativa.cambiarEjercicioDeTodos(token, e.exerciseId, deCambio, clave)) : await mandar(deAlta, (token, clave) => apiAdministrativa.crearEjercicioDeTodos(token, deAlta, clave));
    if (!r) return;
    if (r.ok) {
      alGuardar(r.datos.data);
      return algoCambio();
    }
    setEnDuda(esIncierto(r));
    if (e && r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      const otra = await mandar(['leer', e.exerciseId], (token) => apiAdministrativa.ejercicioDeTodos(token, e.exerciseId));
      if (!otra) return;
      if (otra.ok) setE(otra.datos.data);
      algoCambio();
      return setFalla('Otra persona lo cambió mientras lo editabas. Lo que escribiste sigue acá: si lo guardás, reemplaza lo de ahora.');
    }
    setFalla(porQueNo(r));
  }

  return (
    <Ventana
      titulo={e ? F.tituloEditar(e.name) : F.tituloNuevo}
      bajada={e ? 'Los planes ya activados no cambian.' : 'Lo van a ver todos los profesionales de Entrenamiento. La foto se suma después, desde su ficha.'}
      ancho="grande"
      enviando={mandando}
      sinGuardar={cambio || enDuda ? (e ? 'los cambios' : 'el ejercicio nuevo') : null}
      enDuda={enDuda}
      enfocar={e ? undefined : nombre}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={e ? F.guardar : 'Crear el ejercicio'} mandandoDice={F.guardando} mandando={mandando} />
        </>
      }
    >
      <form id={id} className="be-crear" noValidate onSubmit={(x) => void guardar(x)}>
        {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
        <div className="be-formulario">
          <Campo id={idDe('nombre')} referencia={nombre} etiqueta={F.nombre} ayuda="Como lo va a buscar un profesional." valor={b.nombre} alCambiar={(v) => setB({ ...b, nombre: v })} error={error('nombre')} maximo={120} deshabilitado={mandando} />
          <CamposDeClasificacion
            valor={clasificacion}
            alCambiar={(c) => {
              if (c.muscleGroup !== clasificacion.muscleGroup) setGrupoElegido(true);
              setB({ ...b, clasificacion: c });
            }}
            deshabilitados={mandando}
          />
          <OtrosNombres textos={F} otros={b.otros} alCambiar={(otros) => setB({ ...b, otros })} idDe={idDe} error={error} espera={mandando} />
        </div>
        <ElegirMusculos eleccion={eleccion} alCambiar={setEleccion} deshabilitado={mandando} />
      </form>
    </Ventana>
  );
}
