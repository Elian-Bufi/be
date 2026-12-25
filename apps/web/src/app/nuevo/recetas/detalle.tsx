'use client';

/**
 * Una receta abierta: a un lado la foto, y al otro lo que aporta una porción, lo que lleva y cómo se prepara.
 * - **Las cantidades se ven para las porciones que se quieran.** Es una cuenta de la pantalla: la receta sigue rindiendo lo que dice.
 * - **Lo que no se pudo calcular dice «Sin dato»,** con qué ingrediente lo impide y por qué. Nunca va como cero.
 * - **Una del Recetario de BE no se cambia:** se copia, y la copia es tuya.
 * - **Editarla, cambiarle la foto y proponerla** todavía se hacen en la versión anterior: se abre desde acá, y se dice.
 */
import { COPY_RECETARIO, COPY_RECETAS, ETIQUETA_DE_PREPARACION, ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN, nutrienteParaMostrar, numero, UNIDAD_DE_NUTRIENTE, type CalculoDeReceta } from '@be/domain';
import { useMemo, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { dia } from '../../../lib/formato';
import { conSuUnidad, enNumeros, MACROS, NUTRIENTE, NUTRIENTES, type Nutriente, type Valores } from '../alimentos/lectura';
import { useLaRecetaEntera } from '../datos/recetas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { Estrella } from '../piezas/dibujos';
import { Falla } from '../piezas/falla';
import { Novedad } from '../piezas/novedad';
import { Dato, Parte } from '../piezas/parte';
import { siNoEspera } from '../piezas/si-no-espera';
import { conVariables } from '../piezas/variables';
import { Ventana } from '../piezas/ventana';
import { cantidadPara, enCantidad, enCuantosPlanes, enPorciones, faltantesDe, nombreDeLaComida, PORCIONES_COMO_MUCHO, repartoDeKcal, type UnaReceta } from './lectura';
import { FotoOPlato } from './plato';

/** Dónde se edita una receta, mientras el editor no se pase a la versión nueva. */
export const hrefParaEditar = (recipeId: string): string => `/pro/recipes?receta=${encodeURIComponent(recipeId)}`;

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
            <Enlace key="editar" href={hrefParaEditar(r.recipeId)} className="be-boton">
              Editar
              <Icono nombre="abrir" tamano={15} />
              <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
            </Enlace>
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
          {receta.description ? <p className="be-una-receta__que-es">{receta.description}</p> : null}
          {r.de === 'TUYA' ? <EnTusRecetas token={token} sesionPerdida={sesionPerdida} receta={r} /> : <p className="be-nota">{enCuantosPlanes(receta.usedInPlans)}. Las del Recetario de BE no se editan: copiala y adaptá la copia.</p>}
        </div>

        <div className="be-una-receta__resto">
          <PorPorcion porcion={r.porcion} />

          <Parte titulo={COPY_RECETAS.ingredientes}>
            <div className="be-porciones" role="group" aria-label="Para cuántas porciones se ven las cantidades">
              <span>Para</span>
              <button type="button" className="be-redondo" aria-label="Una porción menos" {...siNoEspera(porciones <= 1, () => poner(porciones - 1))}>
                <span aria-hidden="true">−</span>
              </button>
              <output aria-live="polite">
                <b>{numero(porciones)}</b> {porciones === 1 ? 'porción' : 'porciones'}
              </output>
              <button type="button" className="be-redondo" aria-label="Una porción más" {...siNoEspera(porciones >= PORCIONES_COMO_MUCHO, () => poner(porciones + 1))}>
                <span aria-hidden="true">+</span>
              </button>
              {porciones === receta.servings ? null : (
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => poner(receta.servings)}>
                  Volver a {numero(receta.servings)}
                </button>
              )}
            </div>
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

/** Lo que aporta una porción: las calorías y, en la barra, de dónde vienen. */
function PorPorcion({ porcion }: { porcion: Valores }) {
  const reparto = repartoDeKcal(porcion);
  return (
    <div className="be-trae">
      <p className="be-trae__kcal">
        <strong>{enNumeros(porcion.kcal, 'kcal')}</strong> kcal por porción
      </p>
      {reparto.length > 0 ? (
        <span className="be-trae__barra" aria-hidden="true">
          {reparto.map((p) => (
            <i key={p.clave} data-tono={p.clave} style={conVariables({ '--parte': p.parte })} />
          ))}
        </span>
      ) : null}
      <dl className="be-trae__partes">
        {MACROS.map((n) => (
          <div key={n}>
            <dt className="be-con-marca" data-tono={n}>
              {NUTRIENTE[n].nombre}
            </dt>
            <dd>{conSuUnidad(porcion[n], n)}</dd>
          </div>
        ))}
        <div>
          <dt>{NUTRIENTE.fibra.nombre}</dt>
          <dd>{conSuUnidad(porcion.fibra, 'fibra')}</dd>
        </div>
      </dl>
    </div>
  );
}

/** La cuenta entera: una porción y la receta completa, valor por valor, con lo que falta para completarla. */
function LaCuenta({ calculo, ingredientes, porciones }: { calculo: CalculoDeReceta; ingredientes: UnaReceta['receta']['ingredients']; porciones: number }) {
  const faltantes = useMemo(() => faltantesDe(calculo, ingredientes), [calculo, ingredientes]);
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
      {faltantes.length > 0 ? (
        <div className="be-aparte" role="status">
          <p>
            <strong>{COPY_RECETAS.faltanDatos}</strong>
          </p>
          <ul>
            {faltantes.map((f) => (
              <li key={f.que}>
                {f.que} ({f.afecta.map((n) => NUTRIENTE[n].nombre.toLowerCase()).join(', ')})
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="be-nota">{COPY_RECETAS.metodo}</p>
    </Parte>
  );
}

/** De una tuya: en qué versión va, de dónde salió, si se la propuso al Recetario y su historia. */
function EnTusRecetas({ token, sesionPerdida, receta: r }: { token: string; sesionPerdida: SesionPerdida; receta: UnaReceta }) {
  const { receta } = r;
  const { proposal: propuesta } = receta;
  const entera = useLaRecetaEntera(token, r.recipeId, sesionPerdida);
  const versiones = entera.lectura.tipo === 'lista' ? entera.lectura.valor.versions : null;
  return (
    <Parte titulo="En tus recetas">
      <dl className="be-datos">
        <Dato nombre="Versión" valor={`${numero(receta.versionNumber)}, del ${dia(receta.updatedAt)}`} />
        <Dato nombre="Dónde se usa" valor={enCuantosPlanes(receta.usedInPlans)} />
        {receta.copiedFrom ? <Dato nombre="De dónde salió" valor={COPY_RECETARIO.copiaDe(receta.copiedFrom.name)} /> : null}
        <Dato
          nombre="Propuesta"
          valor={propuesta ? `${COPY_RECETARIO.estadoDeLaPropuesta[propuesta.status](propuesta.versionNumber)}${propuesta.status === 'REJECTED' ? ` ${COPY_RECETARIO.motivo(propuesta.reason)}` : ''}` : COPY_RECETARIO.sinPropuesta}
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
      <p className="be-nota">Editarla, cambiarle la foto y proponerla al Recetario de BE se hace, por ahora, en la versión anterior: «Editar» la abre ahí.</p>
    </Parte>
  );
}
