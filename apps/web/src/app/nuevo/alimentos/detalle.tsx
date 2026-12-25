'use client';

/**
 * Un alimento abierto, en un cajón al costado: el mapa y la lista quedan detrás, con su punto encendido.
 * - **Cuánto:** lo que trae se ve en la cantidad que se va a servir, escrita o tocada. Uno tuyo suma sus medidas caseras.
 * - **Con qué reemplazarlo:** cuánto de otro parecido da las mismas calorías, y qué cambia. Tocar uno lo abre en esa cantidad;
 *   pasar por él lo enciende en el mapa. Si no hay ninguno parecido, se dice (`reemplazos.ts`).
 * - **Uno tuyo** se corrige y se retira desde acá; si no tiene grupo, se lo elige con un toque y aparecen sus reemplazos. Los de BE se
 *   ajustan en una copia: el original no se toca.
 */
import { COPY_ALIMENTOS, COPY_MIS_ALIMENTOS, COPY_ORIGEN_EN_EL_CATALOGO, equivalenciaEnPalabras, leerNumero, motivoDeNumeroIlegible, numero, origenEnElCatalogo, type GrupoDeAlimento, type SeccionDeFuentes } from '@be/domain';
import { useId, useMemo, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { dia, numeroEnCampo } from '../../../lib/formato';
import { revisionEnPalabras } from '../../pro/advisees/nutrition/valores-del-alimento';
import { elegirTodo } from '../piezas/campo';
import { Estrella } from '../piezas/dibujos';
import { Falla } from '../piezas/falla';
import { Novedad } from '../piezas/novedad';
import { Dato, Parte } from '../piezas/parte';
import { Pastillas } from '../piezas/pastillas';
import { siNoEspera } from '../piezas/si-no-espera';
import { Ventana } from '../piezas/ventana';
import { ElegirGrupo } from './grupos';
import { LoQueTrae } from './lo-que-trae';
import { atajosDe, cadaCuanto, enNumeros, grupoDe, iconoDelGrupo, loQueTrae, MACROS, nombreDelGrupo, NUTRIENTE, TOPE_DE_LA_CANTIDAD, unidadDe, type Alimento } from './lectura';
import { paraServir, reemplazosDe, seCambia } from './reemplazos';

/** Lo que se puede hacer con uno: cada cosa abre su ventana encima del cajón. */
export type QueHacer = 'copia' | 'corregir' | 'retirar';

/** Lo escrito y, mientras no se entienda, la última cantidad que valió. */
interface Cuanto {
  readonly texto: string;
  readonly vale: number;
}
const CIEN: Cuanto = { texto: '100', vale: 100 };

export function Detalle({
  alimento: a,
  todos,
  entero,
  favorito,
  marcando,
  error,
  novedad,
  tuyosSinLeer,
  poniendoElGrupo,
  alMarcar,
  alCerrarElError,
  alHacer,
  alPonerElGrupo,
  alAbrir,
  alMirar,
  alCerrar,
}: {
  alimento: Alimento;
  todos: readonly Alimento[];
  /** Si se leyó todo el catálogo: si no, no se puede decir que no hay con qué reemplazarlo. */
  entero: boolean;
  /** `null`: no se pudieron leer los favoritos. */
  favorito: boolean | null;
  marcando: boolean;
  /** Un cambio que no quedó. */
  error: string | null;
  /** Lo que acaba de quedar, dicho una vez: «Quedó en los tuyos». */
  novedad: string | null;
  /** Tu lista no se pudo leer: de uno tuyo no se sabe qué se puede cambiar. */
  tuyosSinLeer: { readonly texto: string; readonly reintentar: () => void } | null;
  poniendoElGrupo: boolean;
  alMarcar: () => void;
  alCerrarElError: () => void;
  alHacer: (que: QueHacer) => void;
  /** Solo en uno tuyo que todavía no tiene. */
  alPonerElGrupo: (g: GrupoDeAlimento) => void;
  alAbrir: (catalogItemId: string) => void;
  /** Encender uno en el mapa que queda detrás. */
  alMirar: (catalogItemId: string | null) => void;
  alCerrar: () => void;
}) {
  // Cada uno conserva su cantidad mientras se pasa de uno a otro: al volver, está como se lo dejó.
  const [cuantos, setCuantos] = useState<Readonly<Record<string, Cuanto>>>({});
  const cuanto = cuantos[a.catalogItemId] ?? CIEN;
  const poner = (id: string, c: Cuanto) => setCuantos((antes) => ({ ...antes, [id]: c }));
  const servir = (id: string, cantidad: number) => poner(id, { texto: numeroEnCampo(cantidad), vale: cantidad });
  const unidad = unidadDe(a.composition);
  const { propio } = a;
  const equivalente = a.delCatalogo?.verifiedEquivalent ?? propio?.review.equivalent ?? null;
  const origen = deDondeSale(a);

  return (
    <Ventana
      titulo={a.name}
      retrato={
        <span className="be-plato__dibujo be-plato__dibujo--grande" aria-hidden="true">
          <Icono nombre={iconoDelGrupo(grupoDe(a))} tamano={24} />
        </span>
      }
      bajada={nombreDelGrupo(a.grupo)}
      ancho="cajon"
      queMuestra={a.catalogItemId}
      enLaDireccion
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => alHacer('copia')}>
            Hacer mi copia
          </button>
          {favorito === null || !a.available ? null : (
            <button type="button" className="be-boton be-boton--secundario be-boton--favorito" data-puesta={favorito ? '' : undefined} {...siNoEspera(marcando, alMarcar)}>
              <Estrella tamano={18} />
              {favorito ? 'Quitar de favoritos' : 'Agregar a favoritos'}
            </button>
          )}
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={alCerrarElError} /> : null}
      <Novedad dice={novedad} />
      {a.available ? null : (
        <p className="be-aparte">
          <span>
            <strong>{COPY_MIS_ALIMENTOS.retirado}.</strong> {COPY_MIS_ALIMENTOS.retiradoNota}
          </span>
        </p>
      )}
      {equivalente ? (
        <div className="be-aparte">
          <p>{COPY_ALIMENTOS.tieneEquivalente(equivalente.name)}</p>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alAbrir(equivalente.catalogItemId)}>
            Ver el verificado
          </button>
        </div>
      ) : null}

      <ElegirCuanto alimento={a} cuanto={cuanto} alPoner={(c) => poner(a.catalogItemId, c)} />
      <LoQueTrae valores={loQueTrae(a, cuanto.vale)} cantidad={cuanto.vale} unidad={unidad} />

      <Reemplazos
        alimento={a}
        cantidad={cuanto.vale}
        todos={todos}
        entero={entero}
        alElegirSuGrupo={propio && a.available ? alPonerElGrupo : null}
        espera={poniendoElGrupo}
        alMirar={alMirar}
        alAbrir={(id, cantidad) => {
          servir(id, cantidad);
          alAbrir(id);
        }}
      />

      {a.de === 'TUYO' && !propio && tuyosSinLeer ? <Falla texto={`${tuyosSinLeer.texto} Hasta entonces no se lo puede cambiar.`} reintentar={tuyosSinLeer.reintentar} /> : null}
      {propio ? (
        <Parte titulo="En tus alimentos">
          <dl className="be-datos">
            <Dato nombre="Versión" valor={`${propio.versionNumber}, del ${dia(propio.updatedAt)}`} />
            <Dato nombre="Medidas caseras" valor={a.medidas.map((m) => equivalenciaEnPalabras(m, a.composition.referenceAmount)).join(' · ') || null} />
          </dl>
          {a.available ? (
            <>
              {equivalente ? null : <p className="be-nota">{revisionEnPalabras(propio)}.</p>}
              <div className="be-abierto__acciones">
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alHacer('corregir')}>
                  {COPY_MIS_ALIMENTOS.corregir}
                </button>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => alHacer('retirar')}>
                  {COPY_MIS_ALIMENTOS.retirar}
                </button>
              </div>
            </>
          ) : null}
        </Parte>
      ) : null}
      <div className="be-abierto__origen">
        <p className="be-nota">{origen.dice}</p>
        {origen.seccion ? (
          <Enlace href={`/legal/fuentes#${origen.seccion}`} className="be-boton be-boton--secundario be-boton--compacto">
            Ver las fuentes
          </Enlace>
        ) : null}
      </div>
    </Ventana>
  );
}

/** Cuánto se sirve: escrito, o con un toque. Lo que no se entiende no cambia nada y se dice. */
function ElegirCuanto({ alimento: a, cuanto, alPoner }: { alimento: Alimento; cuanto: Cuanto; alPoner: (c: Cuanto) => void }) {
  const id = useId();
  const unidad = unidadDe(a.composition);
  const atajos = useMemo(() => atajosDe(a), [a]);
  const leido = leerNumero(cuanto.texto);
  const problema = cuanto.texto.trim() === '' ? null : leido === null ? motivoDeNumeroIlegible(cuanto.texto) : leido <= 0 || leido > TOPE_DE_LA_CANTIDAD ? `Más que cero y hasta ${numero(TOPE_DE_LA_CANTIDAD)} ${unidad}.` : null;
  const escribir = (texto: string) => {
    const n = texto.trim() === '' ? CIEN.vale : leerNumero(texto);
    alPoner({ texto, vale: n !== null && n > 0 && n <= TOPE_DE_LA_CANTIDAD ? n : cuanto.vale });
  };
  return (
    <div className="be-cuanto">
      <label htmlFor={id}>
        Cuánto<span className="visualmente-oculto">, en {unidad === 'g' ? 'gramos' : 'mililitros'}</span>
      </label>
      <span className="be-con-unidad">
        <input id={id} type="text" inputMode="decimal" autoComplete="off" maxLength={7} placeholder={CIEN.texto} aria-invalid={problema ? true : undefined} aria-describedby={problema ? `${id}-problema` : undefined} value={cuanto.texto} onFocus={elegirTodo} onChange={(e) => escribir(e.target.value)} />
        <i aria-hidden="true">{unidad}</i>
      </span>
      <Pastillas
        etiqueta="Cantidades para elegir"
        opciones={atajos}
        elegidas={problema ? [] : atajos.filter((x) => x.cantidad === cuanto.vale).map((x) => x.valor)}
        alTocar={(valor) => {
          const uno = atajos.find((x) => x.valor === valor);
          if (uno) alPoner({ texto: numeroEnCampo(uno.cantidad), vale: uno.cantidad });
        }}
      />
      {problema ? (
        <p id={`${id}-problema`} role="alert">
          {problema} Lo de abajo es de {`${numero(cuanto.vale, 1)}\u00a0${unidad}`}.
        </p>
      ) : null}
    </div>
  );
}

function Reemplazos({
  alimento: a,
  cantidad,
  todos,
  entero,
  alElegirSuGrupo,
  espera,
  alMirar,
  alAbrir,
}: {
  alimento: Alimento;
  cantidad: number;
  todos: readonly Alimento[];
  entero: boolean;
  /** `null`: no se puede, porque no es tuyo o está retirado. */
  alElegirSuGrupo: ((g: GrupoDeAlimento) => void) | null;
  espera: boolean;
  alMirar: (catalogItemId: string | null) => void;
  alAbrir: (catalogItemId: string, cantidad: number) => void;
}) {
  const reemplazos = useMemo(() => reemplazosDe(a, todos), [a, todos]);
  if (a.grupo === null && alElegirSuGrupo) {
    return (
      <Parte titulo="Con qué reemplazarlo" bajada="Se compara con los de su grupo, y este todavía no tiene. Elegilo y aparecen:">
        <ElegirGrupo elegido={null} espera={espera} alElegir={alElegirSuGrupo} />
      </Parte>
    );
  }
  // Un condimento o una bebida no se cambian por otra cosa: ahí no hay nada que decir.
  if (!seCambia(a)) return null;
  if (reemplazos.length === 0) {
    return (
      <Parte titulo="Con qué reemplazarlo">
        <p className="be-nota">{entero ? 'En el catálogo no hay otro que se le parezca lo suficiente como para cambiarlo.' : 'Entre los que se leyeron no hay otro que se le parezca, y falta leer una parte del catálogo.'}</p>
      </Parte>
    );
  }
  const renglon = (de: Alimento, cuanto: number) => {
    const trae = loQueTrae(de, cuanto);
    return (
      <>
        <td>
          {numero(cuanto, 1)} {unidadDe(de.composition)}
        </td>
        {MACROS.map((n) => (
          <td key={n}>{enNumeros(trae[n], n)}</td>
        ))}
      </>
    );
  };
  return (
    <Parte titulo="Con qué reemplazarlo" bajada="Cuánto de cada uno da las mismas calorías, redondeado para servir. Los números son los gramos que trae esa cantidad.">
      <table className="be-cambios">
        <thead>
          <tr>
            <th scope="col">
              <span className="visualmente-oculto">Alimento</span>
            </th>
            <th scope="col">Cuánto</th>
            {MACROS.map((n) => (
              <th key={n} scope="col" data-tono={n}>
                <span aria-hidden="true">{NUTRIENTE[n].corto}</span>
                <span className="visualmente-oculto">{NUTRIENTE[n].nombre}, en gramos</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr data-este="">
            <th scope="row">Este</th>
            {renglon(a, cantidad)}
          </tr>
          {reemplazos.map(({ alimento, por100 }) => {
            const servida = paraServir((por100 * cantidad) / 100);
            return (
              <tr key={alimento.catalogItemId} onPointerEnter={() => alMirar(alimento.catalogItemId)} onPointerLeave={() => alMirar(null)} onFocus={() => alMirar(alimento.catalogItemId)} onBlur={() => alMirar(null)}>
                <th scope="row">
                  <button type="button" onClick={() => alAbrir(alimento.catalogItemId, servida)}>
                    <Icono nombre={iconoDelGrupo(grupoDe(alimento))} tamano={18} />
                    <span>{alimento.name}</span>
                  </button>
                </th>
                {renglon(alimento, servida)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Parte>
  );
}

/** De dónde salen sus números y, si hay una fuente que citar, en qué parte de «Fuentes del catálogo» está. */
function deDondeSale(a: Alimento): { readonly dice: string; readonly seccion: SeccionDeFuentes | null } {
  if (a.propio) return { dice: `Lo cargaste vos el ${dia(a.propio.createdAt)}, con los datos que escribiste ${cadaCuanto(a.composition)}. No lo ve ningún otro profesional.`, seccion: null };
  if (!a.delCatalogo) return { dice: COPY_ORIGEN_EN_EL_CATALOGO.detalleCargadoPorOtro, seccion: null };
  // Lo que sumó Administración no viene de un proveedor: su fuente es la que citó al verificarlo.
  const { certification, externalSource } = a.delCatalogo;
  if (certification && !externalSource) return { dice: `${COPY_ALIMENTOS.certificadoCon(certification.source)}.`, seccion: null };
  const { detalle, seccion } = origenEnElCatalogo(a.delCatalogo, dia);
  return { dice: detalle, seccion };
}
