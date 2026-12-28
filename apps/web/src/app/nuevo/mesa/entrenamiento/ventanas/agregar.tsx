'use client';

/**
 * Agregar ejercicios a la sesión: se marcan en el catálogo, con su foto, y entran juntos en el orden en que se marcaron. Una línea
 * opcional («4×8-12 RIR 2 · 60 kg · 90 s») los trae con sus series puestas. Al terminar se abre el primero, para completar lo suyo.
 */
import { COPY_PRESCRIPCION_RAPIDA as L, leerPrescripcion, seHaceDeAUnLado, vistaPreviaDePrescripcion, type EjercicioEncontrado } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { CatalogoParaMarcar } from '../../../plantillas/habituales/agregar';
import { sumarEjercicios, TOPE_DE_EJERCICIOS } from '../cambios';
import { useMesa } from '../contexto';
import { ejerciciosNuevos } from '../series';
import type { PropsDeUnaVentana } from './index';

const nuevoId = () => crypto.randomUUID();

export function VentanaDeAgregar({ alCerrar }: PropsDeUnaVentana) {
  const { token, sesionPerdida, borrador, sesion, lugar, cambiar, abrir } = useMesa();
  const campo = useRef<HTMLInputElement>(null);
  const [elegidos, setElegidos] = useState<readonly EjercicioEncontrado[]>([]);
  const [linea, setLinea] = useState('');
  const [salio, setSalio] = useState(false);
  const marcadas = useMemo(() => new Set(elegidos.map((e) => e.exerciseId)), [elegidos]);
  const habia = sesion?.prescriptions.length ?? 0;
  const caben = TOPE_DE_EJERCICIOS - habia;
  const lectura = linea.trim() ? leerPrescripcion(linea) : null;
  const noSeLee = lectura && !lectura.ok ? lectura.noSeEntiende : null;
  const listo = elegidos.length > 0 && elegidos.length <= caben && !noSeLee;
  const agregar = () => {
    // Los que se hacen de a un lado entran ya marcados: se ve en su ventana y se cambia ahí. Lo que se escribió manda.
    const nuevos = ejerciciosNuevos(elegidos, lectura?.ok ? lectura.leida : null, nuevoId).map((p, n) => (!p.repetitionBasis && seHaceDeAUnLado(elegidos[n]!.name) ? { ...p, repetitionBasis: 'PER_SIDE' as const } : p));
    borrador.citar(Object.fromEntries(elegidos.map((e) => [e.versionId, { exerciseId: e.exerciseId, nombre: e.name }])));
    cambiar((e) => sumarEjercicios(e, lugar, nuevos), { que: elegidos.length === 1 ? `Agregaste «${elegidos[0]!.name}».` : `Agregaste ${elegidos.length} ejercicios.` });
    abrir({ que: 'ejercicio', ejercicio: habia });
  };
  return (
    <Ventana
      titulo="Agregar ejercicios"
      bajada="Entran en el orden en que los marcás."
      ancho="grande"
      enfocar={campo}
      sinGuardar={elegidos.length > 0 ? 'los ejercicios que marcaste' : null}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(!listo, agregar)}>
            {elegidos.length === 0 ? 'Agregar' : elegidos.length === 1 ? 'Agregar 1 ejercicio' : `Agregar ${elegidos.length} ejercicios`}
          </button>
        </>
      }
    >
      <div className="be-mesaent-linea">
        <Campo
          etiqueta="Las series, para todos"
          opcional
          valor={linea}
          alCambiar={(v) => {
            setLinea(v);
            setSalio(false);
          }}
          alSalir={() => setSalio(true)}
          maximo={80}
          error={salio ? noSeLee : null}
          ayuda={lectura?.ok ? L.seLee(vistaPreviaDePrescripcion(lectura.leida)) : 'Por ejemplo: 4×8-12 RIR 2 · 60 kg · 90 s. Después cambiás lo que quieras en cada uno.'}
        />
      </div>
      <CatalogoParaMarcar
        token={token}
        sesionPerdida={sesionPerdida}
        campo={campo}
        marcadas={marcadas}
        alTocar={(e) => setElegidos((x) => (x.some((y) => y.exerciseId === e.exerciseId) ? x.filter((y) => y.exerciseId !== e.exerciseId) : [...x, e]))}
        falla={elegidos.length > caben ? <Falla texto={`Una sesión lleva hasta ${TOPE_DE_EJERCICIOS} ejercicios: en esta ${caben === 1 ? 'entra 1 más' : `entran ${caben} más`}.`} /> : null}
      />
    </Ventana>
  );
}
