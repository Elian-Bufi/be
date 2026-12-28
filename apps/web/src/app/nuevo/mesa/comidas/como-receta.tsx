'use client';

/**
 * Guardar un plato del plan entre tus recetas: con el mismo nombre, los mismos alimentos y las mismas cantidades, para una porción. En
 * el plan pasa a ser esa receta, y desde ahí se le puede poner una foto. Lo que una receta no admite se dice antes, alimento por
 * alimento. (Las reglas son las de `opcion-como-receta.ts`.)
 */
import { ETIQUETA_DE_PREPARACION, numero, type RecetaDeLaLista } from '@be/domain';
import { useState } from 'react';
import { alimentosQueNoSePudieron, conMedidasCaseras, COPY_OPCION_COMO_RECETA as COPY, cuerpoDeLaReceta, descripcionConLasNotas, loQueImpide } from '../../../pro/advisees/nutrition/opcion-como-receta';
import { useLoQueNoSePudo } from '../../datos/guardar';
import { useGuardarComoReceta } from '../../datos/recetas';
import { useSigueAca, type SesionPerdida } from '../../datos/usar-estante';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { LARGOS, type Opcion } from './estructura';

export function VentanaDeGuardarComoReceta({
  token,
  sesionPerdida,
  opcion,
  k,
  nombres,
  alQuedar,
  alEditar,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  opcion: Opcion;
  k: number;
  nombres: Readonly<Record<string, string>>;
  alQuedar: (r: RecetaDeLaLista) => void;
  /** Ir a corregir sus alimentos. */
  alEditar: () => void;
  alCerrar: () => void;
}) {
  const { guardando, crear, alIrse } = useGuardarComoReceta(token, sesionPerdida);
  const { falla, enDuda, anotar, ocultar } = useLoQueNoSePudo();
  const sigueAca = useSigueAca();
  const [nombre, setNombre] = useState(opcion.label);
  const n = nombre.trim();
  const impide = loQueImpide(opcion, nombres);
  const cerrar = () => {
    alIrse();
    alCerrar();
  };
  const guardar = async () => {
    if (guardando || !n) return;
    ocultar();
    const r = await crear(
      opcion.items.map((it) => it.catalogItemId),
      (versiones) => {
        const que = cuerpoDeLaReceta({ ...opcion, label: n }, k, nombres, versiones);
        return que.tipo === 'listo' ? que.cuerpo : { noSePudo: que.tipo === 'no-se-puede' ? que.lineas.join(' ') : COPY.sinVersion(que.nombres) };
      },
      (lugares) => COPY.noSePudieron(alimentosQueNoSePudieron(lugares.map((x) => ({ path: `ingredients[${x}]` })), opcion, nombres)),
    );
    if (!r) return;
    if ('noSePudo' in r) return sigueAca() ? anotar(r) : undefined;
    alCerrar();
    alQuedar(r.receta);
  };
  return (
    <Ventana
      titulo="Guardarla como receta"
      bajada="Queda entre tus recetas, y en este plan pasa a ser esa receta."
      enviando={guardando}
      sinGuardar={nombre !== opcion.label || falla ? 'la receta' : null}
      enDuda={enDuda}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          {impide.length > 0 ? (
            <button
              type="button"
              className="be-boton"
              onClick={() => {
                alCerrar();
                alEditar();
              }}
            >
              Corregir sus alimentos
            </button>
          ) : (
            <button type="button" className="be-boton" aria-disabled={guardando || undefined} onClick={() => void guardar()}>
              {guardando ? 'Guardando…' : 'Guardar la receta'}
            </button>
          )}
        </>
      }
    >
      <div className="be-formulario">
        {impide.length > 0 ? (
          <>
            <p>Antes de guardarla como receta:</p>
            <ul className="be-mesacom-lista">
              {impide.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <Campo etiqueta="Nombre" valor={nombre} maximo={LARGOS.opcion} deshabilitado={guardando} error={n ? null : 'Escribí un nombre.'} alCambiar={setNombre} />
            <p>Lleva, para una porción:</p>
            <ul className="be-mesacom-lista">
              {opcion.items.map((it, i) => (
                <li key={i}>
                  {nombres[it.catalogItemId] ?? 'Un alimento'}
                  <small>
                    {numero(it.quantity!.value)} {it.quantity!.unit}, {it.preparationState === 'AS_PURCHASED' ? 'como viene' : ETIQUETA_DE_PREPARACION[it.preparationState!].toLowerCase()}
                  </small>
                </li>
              ))}
            </ul>
            {descripcionConLasNotas(opcion.items, nombres) ? <p className="be-nota">{COPY.notasALaDescripcion}</p> : null}
            {conMedidasCaseras(opcion.items) ? <p className="be-nota">{COPY.medidasEnGramos}</p> : null}
          </>
        )}
        {falla ? <Falla texto={falla} /> : null}
      </div>
    </Ventana>
  );
}
