'use client';

/**
 * Una del Recetario de BE: se la mira, se la corrige, se le pone o se le saca la foto y se la da de baja o de alta.
 * - **Corregirla hace una versión nueva.** Los planes y las copias que ya la usan siguen con la suya.
 * - **Dar de baja no borra:** deja de ofrecerse, y vuelve cuando se quiera.
 * - Su historia dice quién hizo cada cosa.
 */
import { COPY_RECETAS, COPY_RECETARIO_ADMINISTRADO as C, type RecetaDelRecetarioAdministrada } from '@be/domain';
import { useState } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { dia } from '../../../../lib/formato';
import type { ImagenPendiente } from '../../../pro/recipes/cargar-la-imagen';
import type { UnaLista } from '../../datos/administracion';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Novedad } from '../../piezas/novedad';
import { Dato, Parte } from '../../piezas/parte';
import { Ventana } from '../../piezas/ventana';
import { EditorDeReceta } from '../../recetas/editor';
import { VentanaDeLaFoto, VentanaSinLaFoto } from '../../recetas/foto';
import { nombreDeLaComida } from '../../recetas/lectura';
import { historiaDe } from '../catalogo';
import { DarDeBaja, useDarDeAlta } from '../disponibilidad';
import { BotonQueManda } from '../piezas';
import { RECETAS } from '../secciones';
import { useElUltimo } from '../usar-mandar';
import { usePedir } from '../usar-pedir';
import { comoLaDelEditor, laDeAhora, useEnElRecetario, useSuFotoEnElRecetario } from './en-el-recetario';
import { UnaReceta } from './una-receta';

type Administrada = RecetaDelRecetarioAdministrada;

export function NuevaEnElRecetario({ alGuardar, alCerrar }: { alGuardar: (r: Administrada, foto: ImagenPendiente | null) => void; alCerrar: () => void }) {
  return <EditorDeReceta donde={useEnElRecetario()} lo={{ que: 'nueva', desde: null }} todas={[]} recetarioEntero={false} alGuardar={(r, foto) => alGuardar(r as unknown as Administrada, foto)} alCerrar={alCerrar} />;
}
function Corregir({ receta, alGuardar, alCerrar }: { receta: Administrada; alGuardar: (r: Administrada) => void; alCerrar: () => void }) {
  return <EditorDeReceta donde={useEnElRecetario()} lo={{ que: 'corregir', receta: comoLaDelEditor(receta) }} todas={[]} recetarioEntero={false} alGuardar={(r) => alGuardar(r as unknown as Administrada)} alCerrar={alCerrar} />;
}
function PonerLaFoto({ pendiente, alChocar, ...lo }: { receta: Administrada; pendiente: ImagenPendiente | null; alChocar: () => Promise<void>; alGuardar: (r: Administrada) => void; alCerrar: () => void }) {
  const con = useSuFotoEnElRecetario(pendiente, alChocar);
  return <VentanaDeLaFoto {...con} receta={comoLaDelEditor(lo.receta)} pendiente={pendiente} alGuardar={(r) => lo.alGuardar(r as unknown as Administrada)} alCerrar={lo.alCerrar} />;
}
function SacarLaFoto(lo: { receta: Administrada; alChocar: () => Promise<void>; alGuardar: (r: Administrada) => void; alCerrar: () => void }) {
  const con = useSuFotoEnElRecetario(null, lo.alChocar);
  return <VentanaSinLaFoto {...con} receta={comoLaDelEditor(lo.receta)} alGuardar={(r) => lo.alGuardar(r as unknown as Administrada)} alCerrar={lo.alCerrar} />;
}

export function DelRecetarioAbierta({
  id,
  lista,
  conocida,
  pendiente,
  alCambiar,
  alCerrar,
}: {
  id: string;
  lista: UnaLista<Administrada>;
  /** Como la dejó lo último que se hizo acá: puede no estar en la lista que se mira. */
  conocida: Administrada | undefined;
  /** La foto que se eligió al crearla y no se pudo cargar. */
  pendiente: ImagenPendiente | null;
  alCambiar: (r: Administrada) => void;
  alCerrar: () => void;
}) {
  const { lectura } = lista;
  const enLaLista = lectura.tipo === 'lista' ? lectura.valor.filas.find((r) => r.recipeId === id) : undefined;
  const r = useElUltimo(id, enLaLista ?? conocida);
  const [encima, setEncima] = useState<'corregir' | 'foto' | 'sin-foto' | 'baja' | null>(pendiente ? 'foto' : null);
  const [quedo, setQuedo] = useState<string | null>(null);
  const pedir = usePedir();
  /** La cambió otra persona, y puede haber salido de la lista que se mira: sin esto se seguiría viendo la de antes. */
  const traerLaDeAhora = async () => {
    const hay = r ? await laDeAhora(pedir, r) : null;
    if (hay) alCambiar(hay);
  };
  const alta = useDarDeAlta({
    alChocar: traerLaDeAhora,
    mandar: (token, clave) => apiAdministrativa.disponibilidadDeRecetaDelRecetario(token, id, { decision: 'RESTORE', expectedVersion: r?.version ?? '' }, clave),
    que: [id, r?.version],
    repetido: { codigo: 'NAME_ALREADY_IN_RECIPE_BOOK', dice: C.nombreRepetidoAlReactivar },
    alQuedar: ({ data }) => hecho(data, C.dadaDeAlta(data.name)),
  });
  function hecho(como: Administrada, dice: string) {
    setEncima(null);
    alCambiar(como);
    setQuedo(dice);
  }
  if (!r) return lectura.tipo === 'lista' ? <NoEsta que="esa receta" enFemenino puedeSer="que esté más abajo en la lista, o dada de baja" todos={`${RECETAS}?ver=de-be&cuales=todos`} reintentar={lectura.valor.siguiente ? lista.verMas : null} alCerrar={alCerrar} /> : null;
  const seOfrece = r.availability === 'AVAILABLE';
  return (
    <>
      <Ventana
        titulo={r.name}
        bajada={[C.origen[r.source](r.seedKey), ...r.mealTypes.map(nombreDeLaComida), COPY_RECETAS.version(r.versionNumber), ...(seOfrece ? [] : [C.estado.WITHDRAWN])].join(' · ')}
        ancho="grande"
        queMuestra={id}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          seOfrece ? (
            <>
              <button type="button" className="be-boton be-boton--secundario be-admin-corta" aria-haspopup="dialog" onClick={() => setEncima('baja')}>
                {C.darDeBaja}
              </button>
              <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setEncima('corregir')}>
                Editar
              </button>
            </>
          ) : (
            <BotonQueManda dice={C.volverADarDeAlta} mandandoDice={C.dandoDeAlta} mandando={alta.mandando} alTocar={alta.dar} />
          )
        }
      >
        <Novedad dice={quedo} />
        {alta.falla ? <Falla texto={alta.falla} /> : null}
        <UnaReceta
          receta={r}
          acciones={
            seOfrece ? (
              <>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setEncima('foto')}>
                  {r.image ? 'Cambiar la foto' : 'Poner una foto'}
                </button>
                {r.image ? (
                  <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-haspopup="dialog" onClick={() => setEncima('sin-foto')}>
                    Retirar la foto
                  </button>
                ) : null}
              </>
            ) : null
          }
          lado={
            <>
              {seOfrece ? null : (
                <dl className="be-datos be-admin-de-a-uno">
                  <Dato nombre="Se ofrece" valor="No: los planes y las copias que ya la usan la siguen mostrando" />
                </dl>
              )}
              <Parte titulo="Su historia">
                <ol className="be-admin-historia">
                  {historiaDe(r).map((h, i) => (
                    <li key={`${h.cuando}-${i}`}>
                      <p>{h.que}</p>
                      <p className="be-nota">
                        {dia(h.cuando)} · {h.quien}
                      </p>
                      {h.motivo ? <p className="be-nota">Motivo: {h.motivo}</p> : null}
                    </li>
                  ))}
                </ol>
              </Parte>
            </>
          }
        />
      </Ventana>
      {encima === 'corregir' ? <Corregir receta={r} alCerrar={() => setEncima(null)} alGuardar={(como) => hecho({ ...r, ...como }, `Se guardó la versión ${como.versionNumber}.`)} /> : null}
      {encima === 'foto' ? <PonerLaFoto alChocar={traerLaDeAhora} receta={r} pendiente={pendiente} alCerrar={() => setEncima(null)} alGuardar={(como) => hecho({ ...r, ...como }, 'La foto quedó guardada.')} /> : null}
      {encima === 'sin-foto' ? <SacarLaFoto alChocar={traerLaDeAhora} receta={r} alCerrar={() => setEncima(null)} alGuardar={(como) => hecho({ ...r, ...como }, COPY_RECETAS.imagenRetirada)} /> : null}
      {encima === 'baja' ? (
        <DarDeBaja
          pregunta={C.darDeBajaPregunta(r.name)}
          quePasa={[C.darDeBajaExplica]}
          alChocar={traerLaDeAhora}
          mandar={(motivo, mandar) => {
            const pedido = { decision: 'WITHDRAW' as const, expectedVersion: r.version, ...(motivo ? { reason: motivo } : {}) };
            return mandar([id, pedido], (token, clave) => apiAdministrativa.disponibilidadDeRecetaDelRecetario(token, id, pedido, clave));
          }}
          alCerrar={() => setEncima(null)}
          alQuedar={({ data }) => hecho(data, C.dadaDeBaja(data.name))}
        />
      ) : null}
    </>
  );
}
