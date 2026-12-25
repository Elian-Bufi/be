'use client';

/**
 * Un ejercicio abierto, en un cajón al costado: la lista queda detrás y se pasa de uno a otro sin cerrarlo.
 * - **Foto arriba y músculos abajo.** De la foto se dice quién la hizo; de los músculos, cuál es principal y cuál acompaña.
 * - **Los parecidos** son para cambiarlo cuando falta la máquina o molesta algo: el mismo movimiento y un principal en común.
 * - **De uno tuyo,** cada parte se carga o se cambia desde acá. Los de BE se ajustan en una copia: el original no se toca.
 * - **Lo que no se pudo leer no es que falte:** se dice que no se leyó, y cómo reintentar.
 */
import {
  COPY_EJERCICIOS_PROPIOS,
  COPY_FIGURA_DE_ZONAS,
  COPY_ORIGEN_EN_EL_CATALOGO,
  ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN,
  ETIQUETA_DE_REVISION_TECNICA,
  NOMBRE_DE_LAS_ARTICULACIONES,
  NOMBRE_DEL_EQUIPAMIENTO,
  NOMBRE_DEL_GRUPO_MUSCULAR,
  NOMBRE_DEL_PATRON,
  textoDeLicencia,
  type FichaVisualDeEjercicio,
} from '@be/domain';
import { useMemo } from 'react';
import { dia, fecha } from '../../../lib/formato';
import { COPY_CATALOGO_DE_BE } from '../../pro/exercises/catalogo-de-be';
import { useLosEjercicios } from '../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { importadoDe } from '../piezas/de-donde-sale';
import { Estrella } from '../piezas/dibujos';
import { Falla } from '../piezas/falla';
import { FotoDelEjercicio } from '../piezas/foto';
import { Novedad } from '../piezas/novedad';
import { Dato, Parte } from '../piezas/parte';
import { siNoEspera } from '../piezas/si-no-espera';
import { SusMusculos } from '../piezas/sus-musculos';
import { Ventana } from '../piezas/ventana';
import { porPapel } from '../plantillas/habituales/lectura';
import type { ZonaDelEjercicio } from '../plantillas/lectura';
import { parecidosA, queMovimiento, type DeQuien, type Ejercicio } from './lectura';

/** Lo que falta, según a quién le toca cargarlo. */
const SIN_SU_IMAGEN: Readonly<Record<DeQuien, string>> = { TUYO: 'Todavía sin imagen.', OTRO: 'Todavía sin imagen.', BE: 'BE todavía no cargó su imagen.', WGER: 'BE todavía no cargó su imagen.' };
const SIN_SUS_MUSCULOS: Readonly<Record<DeQuien, string>> = { TUYO: 'Todavía no le cargaste ninguno.', OTRO: 'Todavía no tiene músculos cargados.', BE: 'BE todavía no cargó sus músculos.', WGER: 'BE todavía no cargó sus músculos.' };

/** Lo que se puede hacer con uno: cada cosa abre su ventana encima del cajón. */
export type QueHacer = 'copia' | 'musculos' | 'clasificacion' | 'imagen' | 'retirar-la-imagen';

export function Detalle({
  token,
  sesionPerdida,
  ejercicio: e,
  todos,
  favorito,
  marcando,
  error,
  novedad,
  conElArea,
  tuyosSinLeer,
  alMarcar,
  alCerrarElError,
  alHacer,
  alAbrir,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  ejercicio: Ejercicio;
  todos: readonly Ejercicio[];
  /** `null`: no se pudieron leer los favoritos. */
  favorito: boolean | null;
  marcando: boolean;
  /** Un cambio que no quedó. */
  error: string | null;
  /** Lo que acaba de quedar, dicho una vez: «Quedó en los tuyos». */
  novedad: string | null;
  /** Con el área de Entrenamiento se puede copiar. */
  conElArea: boolean;
  /** Tu lista no se pudo leer: de uno tuyo no se sabe qué se puede cambiar. */
  tuyosSinLeer: { readonly texto: string; readonly reintentar: () => void } | null;
  alMarcar: () => void;
  alCerrarElError: () => void;
  alHacer: (que: QueHacer, con: { readonly ficha: FichaVisualDeEjercicio | null; /** `null`: no se pudieron leer. */ readonly zonas: readonly ZonaDelEjercicio[] | null }) => void;
  alAbrir: (exerciseId: string) => void;
  alCerrar: () => void;
}) {
  const cuenta = { token, sesionPerdida };
  const suFicha = useLosEjercicios(token, useMemo(() => [e.exerciseId], [e.exerciseId]), sesionPerdida, e.de === 'TUYO');
  const sinFicha = suFicha.estado === 'falla';
  const ficha = suFicha.ficha(e.exerciseId);
  const zonas = ficha?.muscleZones ?? e.muscleZones;
  const papeles = porPapel(zonas ?? []);
  const tieneMusculos = papeles.principales.length + papeles.acompanan.length > 0;
  const parecidos = useMemo(() => parecidosA(e, todos, zonas), [e, todos, zonas]);
  const deLosParecidos = useLosEjercicios(token, useMemo(() => parecidos.ejercicios.map((p) => p.exerciseId), [parecidos]), sesionPerdida);
  const hacer = (que: QueHacer) => () => alHacer(que, { ficha: ficha ?? null, zonas });
  const { propio } = e;
  const c = e.classification;

  return (
    <Ventana
      titulo={e.name}
      bajada={queMovimiento(c)}
      ancho="cajon"
      queMuestra={e.exerciseId}
      enLaDireccion
      alCerrar={alCerrar}
      pie={
        conElArea || favorito !== null ? (
          <>
            {conElArea ? (
              <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" {...siNoEspera(zonas === null && !sinFicha, hacer('copia'))}>
                Editar una copia
              </button>
            ) : null}
            {favorito === null ? null : (
              <button type="button" className="be-boton be-boton--secundario be-boton--favorito" data-puesta={favorito ? '' : undefined} {...siNoEspera(marcando, alMarcar)}>
                <Estrella tamano={18} />
                {favorito ? 'Quitar de favoritos' : 'Agregar a favoritos'}
              </button>
            )}
          </>
        ) : null
      }
    >
      {error ? <Falla texto={error} alCerrar={alCerrarElError} /> : null}
      <Novedad dice={novedad} />
      {sinFicha ? (
        <Falla texto={textoDelPorQue(suFicha.motivo ?? 'OTRO', 'su foto y sus músculos')} reintentar={suFicha.releer} />
      ) : (
        <figure className="be-un-ejercicio__foto">
          <FotoDelEjercicio {...cuenta} ficha={ficha} variante="large" enSuFicha />
          <DeLaFoto ejercicio={e} ficha={ficha} />
        </figure>
      )}
      {e.de === 'TUYO' && !propio && tuyosSinLeer ? <Falla texto={`${tuyosSinLeer.texto} Hasta entonces no se lo puede cambiar.`} reintentar={tuyosSinLeer.reintentar} /> : null}
      {propio ? (
        <div className="be-abierto__acciones">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={hacer('imagen')}>
            {propio.image ? COPY_EJERCICIOS_PROPIOS.cambiarImagen : COPY_EJERCICIOS_PROPIOS.agregarImagen}
          </button>
          {propio.image ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={hacer('retirar-la-imagen')}>
              {COPY_EJERCICIOS_PROPIOS.retirarImagen}
            </button>
          ) : null}
        </div>
      ) : null}

      <Parte titulo="Qué músculos trabaja" accion={propio && ficha ? { texto: tieneMusculos ? 'Cambiar' : 'Cargar', deQue: 'sus músculos', alTocar: hacer('musculos') } : null}>
        {tieneMusculos ? <SusMusculos {...papeles} /> : zonas !== null ? <p className="be-nota">{SIN_SUS_MUSCULOS[e.de]}</p> : sinFicha ? <p className="be-nota">No se pudieron leer.</p> : <i className="be-espera be-un-ejercicio__espera" />}
      </Parte>

      <Parte titulo="Cómo se clasifica" accion={propio ? { texto: c ? 'Cambiar' : 'Clasificar', deQue: 'cómo se clasifica', alTocar: hacer('clasificacion') } : null}>
        <dl className="be-datos">
          <Dato nombre="Movimiento" valor={c?.movementPattern ? NOMBRE_DEL_PATRON[c.movementPattern] : null} />
          <Dato nombre="Con qué se hace" valor={c && c.equipment.length > 0 ? c.equipment.map((x) => NOMBRE_DEL_EQUIPAMIENTO[x]).join(', ') : null} />
          <Dato nombre="Articulaciones" valor={c?.joints ? NOMBRE_DE_LAS_ARTICULACIONES[c.joints] : null} />
          <Dato nombre="Grupo muscular" valor={c?.muscleGroup ? NOMBRE_DEL_GRUPO_MUSCULAR[c.muscleGroup] : null} />
        </dl>
        {e.de === 'BE' && c ? <p className="be-nota">{COPY_CATALOGO_DE_BE.propuesta}</p> : null}
      </Parte>

      {parecidos.ejercicios.length > 0 ? (
        <Parte titulo="Parecidos" bajada={parecidos.porQue}>
          <ul className="be-parecidos">
            {parecidos.ejercicios.map((p) => (
              <li key={p.exerciseId}>
                <button type="button" className="be-parecido" onClick={() => alAbrir(p.exerciseId)}>
                  <FotoDelEjercicio {...cuenta} ficha={deLosParecidos.ficha(p.exerciseId)} />
                  <span>
                    <strong>{p.name}</strong>
                    <small>{queMovimiento(p.classification)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Parte>
      ) : null}
      <p className="be-nota be-abierto__origen">{deDondeSale(e)}</p>
    </Ventana>
  );
}

/** «Lo cargaste vos el 24 dic 2026.», «Importado de wger el 24 sept 2026. Licencia: CC BY-SA 4.0.» */
function deDondeSale(e: Ejercicio): string {
  const retirado = e.available ? '' : ' Está retirado del catálogo: no se puede sumar a un plan.';
  if (e.de === 'TUYO') return `Lo cargaste vos${e.propio ? ` el ${dia(e.propio.createdAt)}` : ''}. Solo lo ves vos y, cuando forma parte de un plan activado, la persona a la que se lo asignaste.${retirado}`;
  if (e.de === 'OTRO') return COPY_ORIGEN_EN_EL_CATALOGO.detalleCargadoPorOtro;
  const fuente = e.delCatalogo?.externalSource;
  if (!fuente) return 'Lo cargó BE.';
  return `${importadoDe(fuente)}${e.de === 'WGER' ? ' Es de todos: su imagen y sus músculos los carga BE.' : ''}`;
}

function DeLaFoto({ ejercicio, ficha }: { ejercicio: Ejercicio; ficha: FichaVisualDeEjercicio | null | undefined }) {
  const imagen = ficha?.image;
  if (!imagen) return ficha === undefined ? null : <figcaption className="be-nota">{SIN_SU_IMAGEN[ejercicio.de]}</figcaption>;
  // De una propia se ve todo lo que se declaró al subirla; de las otras, de quién es.
  if (!ejercicio.propio) return <figcaption className="be-nota">{imagen.provenance === 'AI_GENERATED' ? COPY_FIGURA_DE_ZONAS.generadaConIa : `Imagen: ${imagen.authorship}`}</figcaption>;
  return (
    <figcaption className="be-nota">
      {[ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[imagen.provenance], imagen.authorship, textoDeLicencia(imagen.license), ETIQUETA_DE_REVISION_TECNICA[imagen.technicalReview], fecha(imagen.associatedAt)].join(' · ')}. Sirve para reconocer el ejercicio: no certifica la técnica.
    </figcaption>
  );
}
