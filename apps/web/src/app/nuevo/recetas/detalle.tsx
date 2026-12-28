'use client';

/**
 * Una receta abierta: a un lado la foto, y al otro lo que aporta una porción, lo que lleva y cómo se prepara.
 * - **Las cantidades se ven para las porciones que se quieran.** Es una cuenta de la pantalla: la receta sigue rindiendo lo que dice.
 * - **Lo que no se pudo calcular dice «Sin dato»,** con qué ingrediente lo impide y por qué. Nunca va como cero.
 * - **Una del Recetario de BE no se cambia:** se copia, y la copia es tuya.
 * - **Una tuya** se edita, se copia, se le pone una foto y se la propone al Recetario: cada cosa en su ventana, encima de esta.
 */
import { COPY_RECETARIO, COPY_RECETAS, ETIQUETA_DE_PREPARACION, ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN, motivoParaNoProponer, nutrienteParaMostrar, numero, UNIDAD_DE_NUTRIENTE, type CalculoDeReceta } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { dia } from '../../../lib/formato';
import { NUTRIENTE, NUTRIENTES, type Nutriente } from '../alimentos/lectura';
import { useLaRecetaEntera } from '../datos/recetas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Estrella } from '../piezas/dibujos';
import { Falla } from '../piezas/falla';
import { Novedad } from '../piezas/novedad';
import { Dato, Parte } from '../piezas/parte';
import { siNoEspera } from '../piezas/si-no-espera';
import { Ventana } from '../piezas/ventana';
import { cantidadPara, enCantidad, enCuantosPlanes, enPorciones, nombreDeLaComida, PORCIONES_COMO_MUCHO, type UnaReceta } from './lectura';
import { FotoOPlato } from './plato';
import { LoQueFaltaContar, Porciones, PorPorcion } from './por-porcion';

/** Lo que se le puede hacer a una tuya, cada cosa en su ventana. */
export type QueHacer = 'corregir' | 'copia' | 'foto' | 'sin-foto' | 'proponer';

export function Detalle({
  token,
  sesionPerdida,
  receta: r,
  favorita,
  copiando,
  error,
  novedad,
  alMarcar,
  alCopiar,
  alHacer,
  alCerrarElError,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  receta: UnaReceta;
  favorita: boolean;
  copiando: boolean;
  /** Una copia que no quedó. */
  error: string | null;
  /** Lo que acaba de quedar, dicho una vez: «Ya está entre las tuyas». */
  novedad: string | null;
  alMarcar: () => void;
  /** Solo en una del Recetario de BE. */
  alCopiar: () => void;
  /** Solo en una tuya. */
  alHacer: (que: QueHacer) => void;
  alCerrarElError: () => void;
  alCerrar: () => void;
}) {
  const { receta } = r;
  const { image } = receta;
  // Cada una conserva sus porciones mientras se pasa de una a otra: de la del Recetario a su copia, por ejemplo.
  const [para, setPara] = useState<Readonly<Record<string, number>>>({});
  const porciones = para[r.recipeId] ?? receta.servings;
  const poner = (n: number) => setPara((antes) => ({ ...antes, [r.recipeId]: Math.min(Math.max(n, 1), PORCIONES_COMO_MUCHO) }));
  const bajada = [`Rinde ${enPorciones(receta.servings)}`, ...receta.mealTypes.map(nombreDeLaComida), r.de === 'BE' ? COPY_RECETARIO.deBe : 'Tuya'].join(' · ');

  return (
    <Ventana
      titulo={r.name}
      bajada={bajada}
      ancho="grande"
      enviando={copiando}
      queMuestra={r.recipeId}
      enLaDireccion
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario be-boton--favorito" data-puesta={favorita ? '' : undefined} onClick={alMarcar}>
            <Estrella tamano={18} />
            {favorita ? 'Quitar de favoritas' : 'Agregar a favoritas'}
          </button>
          {r.de === 'BE' ? (
            <button key="copiar" type="button" className="be-boton" {...siNoEspera(copiando, alCopiar)}>
              {copiando ? COPY_RECETARIO.copiando : 'Copiar y adaptar'}
            </button>
          ) : (
            <button key="editar" type="button" className="be-boton" aria-haspopup="dialog" onClick={() => alHacer('corregir')}>
              Editar
            </button>
          )}
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={alCerrarElError} /> : null}
      <Novedad dice={novedad} />
      <div className="be-una-receta">
        <div className="be-una-receta__lado">
          <figure className="be-una-receta__foto">
            <FotoOPlato receta={r} token={token} sesionPerdida={sesionPerdida} variante="large" dice={`Foto de ${r.name}`} />
            <figcaption className="be-nota">
              {image
                ? `${COPY_RECETAS.imagenDeReferencia} · ${ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[image.provenance]}${image.authorship ? ` · ${image.authorship}` : ''}. ${COPY_RECETAS.avisoDeImagen}`
                : 'Todavía no tiene foto. El aro reparte las calorías de una porción entre proteínas, carbohidratos y grasas.'}
            </figcaption>
          </figure>
          {r.de === 'TUYA' ? (
            <div className="be-una-receta__acciones">
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alHacer('foto')}>
                {image ? 'Cambiar la foto' : 'Poner una foto'}
              </button>
              {image ? (
                <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-haspopup="dialog" onClick={() => alHacer('sin-foto')}>
                  Retirar la foto
                </button>
              ) : null}
            </div>
          ) : null}
          {receta.description ? <p className="be-una-receta__que-es">{receta.description}</p> : null}
          {r.de === 'TUYA' ? <EnTusRecetas token={token} sesionPerdida={sesionPerdida} receta={r} alHacer={alHacer} /> : <p className="be-nota">{enCuantosPlanes(receta.usedInPlans)}. Las del Recetario de BE no se editan: copiala y adaptá la copia.</p>}
        </div>

        <div className="be-una-receta__resto">
          <PorPorcion porcion={r.porcion} />

          <Parte titulo={COPY_RECETAS.ingredientes}>
            <Porciones etiqueta="Para cuántas porciones se ven las cantidades" antes="Para" valor={porciones} alPoner={poner}>
              {porciones === receta.servings ? null : (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => poner(receta.servings)}>
                  Volver a {numero(receta.servings)}
                </button>
              )}
            </Porciones>
            <ul className="be-ingredientes">
              {receta.ingredients.map((i) => (
                <li key={i.order}>
                  <span>
                    {i.name}
                    <small> {ETIQUETA_DE_PREPARACION[i.preparationState].toLowerCase()}</small>
                  </span>
                  <b>{enCantidad(cantidadPara(i.quantity.value, receta.servings, porciones), i.quantity.unit)}</b>
                </li>
              ))}
            </ul>
            <p className="be-nota">
              {porciones === receta.servings ? '' : `La receta rinde ${enPorciones(receta.servings)}: estas cantidades son la cuenta para ${numero(porciones)}. `}
              {COPY_RECETAS.avisoDeCantidades}
            </p>
          </Parte>

          <Parte titulo="Cómo se prepara">
            {receta.steps.length > 0 ? (
              <ol className="be-pasos">
                {receta.steps.map((paso, i) => (
                  <li key={i}>{paso}</li>
                ))}
              </ol>
            ) : (
              <p className="be-nota">Todavía no dice cómo se prepara.</p>
            )}
          </Parte>

          <LaCuenta calculo={receta.calculation} ingredientes={receta.ingredients} porciones={receta.servings} />
        </div>
      </div>
    </Ventana>
  );
}

/** La cuenta entera: una porción y la receta completa, valor por valor, con lo que falta para completarla. */
function LaCuenta({ calculo, ingredientes, porciones }: { calculo: CalculoDeReceta; ingredientes: UnaReceta['receta']['ingredients']; porciones: number }) {
  const valor = (de: CalculoDeReceta['total'], n: Nutriente) => {
    const { campo } = NUTRIENTE[n];
    const texto = nutrienteParaMostrar(de[campo], campo);
    return texto === null ? <span data-falta="">{COPY_RECETAS.sinDato}</span> : `${texto} ${UNIDAD_DE_NUTRIENTE[campo]}`;
  };
  return (
    <Parte titulo={COPY_RECETAS.calculo}>
      <table className="be-la-cuenta">
        <thead>
          <tr>
            <th scope="col">
              <span className="visualmente-oculto">{COPY_RECETAS.nutriente}</span>
            </th>
            <th scope="col">{COPY_RECETAS.porPorcion}</th>
            <th scope="col">
              {COPY_RECETAS.recetaCompleta}
              <small> ({enPorciones(porciones)})</small>
            </th>
          </tr>
        </thead>
        <tbody>
          {NUTRIENTES.map((n) => (
            <tr key={n}>
              <th scope="row">{NUTRIENTE[n].nombre}</th>
              <td>{valor(calculo.perServing, n)}</td>
              <td>{valor(calculo.total, n)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <LoQueFaltaContar calculo={calculo} ingredientes={ingredientes} />
      <p className="be-nota">{COPY_RECETAS.metodo}</p>
    </Parte>
  );
}

/** De una tuya: en qué versión va, de dónde salió, si se la propuso al Recetario y su historia. */
function EnTusRecetas({ token, sesionPerdida, receta: r, alHacer }: { token: string; sesionPerdida: SesionPerdida; receta: UnaReceta; alHacer: (que: QueHacer) => void }) {
  const { receta } = r;
  const { proposal: propuesta } = receta;
  const entera = useLaRecetaEntera(token, r.recipeId, sesionPerdida);
  const versiones = entera.lectura.tipo === 'lista' ? entera.lectura.valor.versions : null;
  const noSePropone = motivoParaNoProponer(receta);
  // Al guardar una versión nueva, la historia tiene una más.
  const { releer } = entera;
  const leida = useRef(receta.recipeVersionId);
  useEffect(() => {
    if (leida.current === receta.recipeVersionId) return;
    leida.current = receta.recipeVersionId;
    releer(true);
  }, [receta.recipeVersionId, releer]);
  return (
    <Parte titulo="En tus recetas">
      <dl className="be-datos">
        <Dato nombre="Versión" valor={`${numero(receta.versionNumber)}, del ${dia(receta.updatedAt)}`} />
        <Dato nombre="Dónde se usa" valor={enCuantosPlanes(receta.usedInPlans)} />
        {receta.copiedFrom ? <Dato nombre="De dónde salió" valor={COPY_RECETARIO.copiaDe(receta.copiedFrom.name)} /> : null}
        <Dato
          nombre="Propuesta"
          valor={propuesta ? `${COPY_RECETARIO.estadoDeLaPropuesta[propuesta.status](propuesta.versionNumber)} ${dia(propuesta.decidedAt ?? propuesta.proposedAt)}.${propuesta.status === 'REJECTED' ? ` ${COPY_RECETARIO.motivo(propuesta.reason)}` : ''}` : COPY_RECETARIO.sinPropuesta}
        />
      </dl>
      {versiones && versiones.length > 1 ? (
        <ol className="be-una-receta__versiones" aria-label={COPY_RECETAS.historial}>
          {[...versiones].reverse().map((v) => (
            <li key={v.recipeVersionId}>
              <b>{COPY_RECETAS.version(v.versionNumber)}</b>
              <span>
                {dia(v.recordedAt)} · {v.name}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {entera.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(entera.lectura.motivo, 'las versiones de esta receta')} reintentar={entera.releer} /> : null}
      <div className="be-una-receta__acciones">
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alHacer('copia')}>
          Hacer una copia
        </button>
        {noSePropone === null ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alHacer('proponer')}>
            {COPY_RECETARIO.proponer}
          </button>
        ) : null}
        {noSePropone && noSePropone !== 'ESPERANDO' ? <p className="be-nota">{COPY_RECETARIO.noSePuedeProponer[noSePropone]}</p> : null}
      </div>
    </Parte>
  );
}
