'use client';

/**
 * ED-07 · El cuadro «Antes de activar la versión 9 de Entrenamiento» (WP-EDITORES-PROFESIONAL; DJ-6; maqueta 10 de la v3).
 * La regla y los textos están en `antes-de-activar.ts`; los cambios, en `comparar-versiones.ts`. (El archivo se llama
 * distinto que la regla para que `./antes-de-activar` no sea ambiguo.)
 *
 * - Abre siempre, también con algo por corregir, y dice en este orden: lo que impide activar (cada cosa con «Ir a
 *   corregir», que lleva a su lugar) y lo que queda sin completar (sin bloquear); lo que cambia frente a la vigente; lo
 *   que va a ver la persona; y «¿Cuándo la revisás?», con «Sin fecha por ahora» y nada elegido.
 * - Activar guarda los últimos cambios (2026-12-10): el cuadro lo dice arriba, y no pide guardar antes. Si guardar
 *   falla, el error dice por qué en el mismo cuadro.
 * - Lo que falta salta a la vista (maqueta «Activar»): un aviso ámbar arriba con «Ir ahí», el bloque que falta con borde
 *   ámbar y su píldora, y el texto ámbar junto al principal. Tocar el principal con algo pendiente lleva el foco y el
 *   scroll a lo que falta y lo resalta; solo se apaga mientras la API revisa o con el borrador cambiado en otra pestaña.
 *   Al abrirse, el foco va a «Volver al plan»: la acción de efecto nunca es la opción por defecto.
 * - Lo que pasa mientras se revisa se anuncia (`role="status"`); cada parte tiene su título y su ícono, nunca solo color.
 */
import { useRef, useState, type ReactNode } from 'react';
import { DialogoDeConfirmacion } from '../../../components/dialogo';
import { Icono } from '../../../components/icono';
import { CAMBIOS_A_LA_VISTA, COPY_ANTES_DE_ACTIVAR as A, loQueFaltaParaActivar, motivoDelPrincipal, principalApagado, type AreaQueSeActiva, type LoQueFalta } from './antes-de-activar';
import { textoDeLosContadores, type CambiosFrenteALaVigente } from './comparar-versiones';
import { RenglonDeAviso, type CosaParaRevisar } from './renglon-de-aviso';

export type { CosaParaRevisar };

export function AntesDeActivar({
  abierto,
  area,
  persona,
  numero,
  vigente,
  primera,
  impiden,
  sinCompletar,
  paraEvitar = null,
  revisando,
  sinRevisar,
  onVolverARevisar,
  sinGuardar,
  conflicto = false,
  cambios,
  loQueVe,
  cuando,
  eligioCuando,
  activando,
  error,
  onActivar,
  onVolver,
  sinDias = null,
}: {
  /**
   * DL-214 (E02): el plan de Entrenamiento no tiene días en ninguna sesión. Con esto, el cuadro pregunta primero si quiere
   * asignarlos (sin obligar). Nutrición no lo pasa y su cuadro no cambia.
   */
  sinDias?: { readonly onAsignar: () => void } | null;
  abierto: boolean;
  area: AreaQueSeActiva;
  /** El nombre de la persona o su referencia neutral (DL-169): «Lo que va a ver Diego». `null` mientras no se leyó. */
  persona: string | null;
  /** El número de esta versión: el de las activadas más uno (DJ-6). */
  numero: number;
  /** El número de la vigente, que queda en el historial; `null` si es la primera o no se pudo leer. */
  vigente: number | null;
  /** Es la primera versión del plan (no sale de otra). */
  primera: boolean;
  impiden: readonly CosaParaRevisar[];
  sinCompletar: readonly CosaParaRevisar[];
  /** DL-259 (Nutrición): lo que la persona tiene que evitar y los alimentos del plan que coinciden. No impide activar. */
  paraEvitar?: ReactNode;
  revisando: boolean;
  /** La revisión de la API no se pudo hacer: se ofrece volver a revisar. */
  sinRevisar: boolean;
  onVolverARevisar: () => void;
  /** Hay cambios sin guardar: no faltan (activar los guarda), pero la revisión de la API es de lo guardado. */
  sinGuardar: boolean;
  /** El borrador cambió en otra pestaña (409): el principal queda apagado hasta cargar lo guardado. */
  conflicto?: boolean;
  /** Frente a la vigente; en la primera versión, frente a nada (todo es «agregado»). `null` si la vigente no se pudo leer. */
  cambios: CambiosFrenteALaVigente | null;
  loQueVe: readonly string[];
  /** «¿Cuándo la revisás?», el de siempre (REG-06-145 y TB-15). */
  cuando: ReactNode;
  eligioCuando: boolean;
  activando: boolean;
  error: string | null;
  onActivar: () => void;
  onVolver: () => void;
}) {
  const estado = { impiden: impiden.length, revisando, sinRevisar, sinGuardar, eligioCuando, conflicto };
  const motivo = motivoDelPrincipal(estado);
  const faltan = revisando ? [] : loQueFaltaParaActivar(estado);
  const aLaVista = cambios ? cambios.lista.slice(0, CAMBIOS_A_LA_VISTA) : [];
  // El lugar de cada cosa que falta, para «Ir ahí» y para el principal: el scroll, el foco y el resaltado.
  const deLoQueImpide = useRef<HTMLElement>(null);
  const deCuando = useRef<HTMLElement>(null);
  const [resaltado, setResaltado] = useState<LoQueFalta['clave'] | null>(null);
  const irA = (f: LoQueFalta | undefined) => {
    if (!f) return;
    const lugar = f.clave === 'cuando' ? deCuando.current : f.clave === 'cargar' ? null : deLoQueImpide.current;
    if (!lugar) return;
    lugar.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // El foco va al primer control de ese lugar (la primera opción de la fecha, «Ir a corregir»), o al lugar mismo.
    const control = lugar.querySelector<HTMLElement>('input:not([disabled]), button:not([disabled]), select:not([disabled])');
    (control ?? lugar).focus({ preventScroll: true });
    setResaltado(f.clave);
    window.setTimeout(() => setResaltado((r) => (r === f.clave ? null : r)), 2400);
  };
  const falta = (clave: LoQueFalta['clave']) => faltan.some((f) => f.clave === clave);
  return (
    <DialogoDeConfirmacion
      abierto={abierto}
      ancho
      titulo={A.titulo(numero, area)}
      textoVolver={A.volverAlPlan}
      textoConfirmar={A.activar(numero, area)}
      textoEnviando={A.activando}
      enviando={activando}
      error={error}
      focoEnVolver
      confirmarDeshabilitado={principalApagado(estado)}
      motivo={motivo}
      motivoAviso={faltan.length > 0}
      onVolver={onVolver}
      // Con algo pendiente, el principal lleva a lo que falta en vez de quedar mudo.
      onConfirmar={() => (faltan.length > 0 ? irA(faltan[0]) : onActivar())}
    >
      <p className="nota antes-de-activar__bajada">
        {A.bajada(vigente, primera)} {A.seGuardaAlActivar}
      </p>
      {faltan.length > 0 ? (
        <div className="antes-de-activar__falta" role="status" data-falta-para-activar>
          <Icono nombre="aviso" tamano={20} />
          <p>
            <strong>{A.faltaParaActivar(faltan.length)}</strong> {faltan.map((f) => f.texto).join(', ')}.{' '}
            {faltan[0]!.clave !== 'cargar' ? (
              <button type="button" className="boton boton--discreto boton--con-flecha antes-de-activar__ir-ahi" onClick={() => irA(faltan[0])} data-ir-ahi>
                {A.irAhi}
              </button>
            ) : null}
          </p>
        </div>
      ) : null}
      {paraEvitar}
      <div className="antes-de-activar" data-antes-de-activar>
        <div className="antes-de-activar__columna">
          {sinDias ? (
            <section className="antes-de-activar__parte antes-de-activar__sin-dias" data-sin-dias aria-labelledby="antes-de-activar-sin-dias">
              <h3 id="antes-de-activar-sin-dias">
                <Icono nombre="calendario" tamano={18} />
                {A.sinDiasTitulo}
              </h3>
              <p>{A.sinDiasTexto(persona)}</p>
              <button type="button" className="boton boton--secundario" data-asignar-dias onClick={sinDias.onAsignar}>
                {A.asignarDias}
              </button>
              <p className="nota">{A.sinDiasNota}</p>
            </section>
          ) : null}
          <section
            ref={deLoQueImpide}
            tabIndex={-1}
            className={falta('corregir') || falta('revisar') ? 'antes-de-activar__parte antes-de-activar__parte--falta' : 'antes-de-activar__parte'}
            data-lo-que-impide
            data-resaltado={resaltado === 'corregir' || resaltado === 'revisar' ? 'si' : undefined}
            aria-labelledby="antes-de-activar-impide"
          >
            {falta('corregir') || falta('revisar') ? <span className="antes-de-activar__pildora">{falta('corregir') ? A.faltaCorregir : A.faltaRevisar}</span> : null}
            <h3 id="antes-de-activar-impide">
              <Icono nombre="aviso" tamano={18} />
              {A.loQueImpide}
              {impiden.length > 0 ? ` · ${impiden.length}` : ''}
            </h3>
            <p className="nota" role="status" aria-live="polite">
              {revisando ? A.revisando : sinRevisar && !sinGuardar ? A.noSePudoRevisar : impiden.length === 0 && !sinGuardar ? A.nadaImpide : ''}
            </p>
            {sinRevisar && !sinGuardar && !revisando ? (
              <button type="button" className="boton boton--quieto boton--compacto" onClick={onVolverARevisar}>
                <Icono nombre="actualizar" tamano={15} />
                {A.volverARevisar}
              </button>
            ) : null}
            {impiden.length > 0 ? (
              <ul className="antes-de-activar__lista" data-impiden>
                {impiden.map((c, n) => (
                  <li key={n}>
                    <span>{c.texto}</span>
                    {c.ir ? (
                      <button type="button" className="boton boton--quieto boton--compacto" onClick={c.ir}>
                        {A.irACorregir}
                        <Icono nombre="derecha" tamano={15} />
                      </button>
                    ) : null}
                    {/* DL-198: las salidas que lo resuelven acá mismo (las fases de más: llevar el plan o recortar la última). */}
                    {c.acciones && c.acciones.length > 0 ? (
                      <span className="revision-del-plan__acciones">
                        {c.acciones.map((a) => (
                          <span key={a.clave} className="revision-del-plan__accion">
                            <button
                              type="button"
                              className="boton boton--secundario boton--compacto"
                              aria-disabled={a.noSePuede ? true : undefined}
                              onClick={() => {
                                if (!a.noSePuede) a.alTocar();
                              }}
                              data-accion-del-impedimento={a.clave}
                            >
                              {a.texto}
                            </button>
                            {a.noSePuede ? <span className="nota">{a.noSePuede}</span> : null}
                          </span>
                        ))}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {sinCompletar.length > 0 ? (
              <>
                <p className="nota">{A.sinCompletar}</p>
                <ul className="antes-de-activar__lista" data-sin-completar>
                  {sinCompletar.map((c) => (
                    <li key={c.texto}>
                      {/* PG-10: un grupo dice el rango y se abre. «Completar» no se ofrece acá: su «Deshacer» no se
                          alcanza con el cuadro modal abierto (el editor lo saca antes de pasar la lista). */}
                      <RenglonDeAviso cosa={c} textoIr={A.ir} />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <p className="nota">{A.noJuzga}</p>
          </section>

          <section className="antes-de-activar__parte" data-lo-que-cambia aria-labelledby="antes-de-activar-cambia">
            <h3 id="antes-de-activar-cambia">
              <Icono nombre="comparar" tamano={18} />
              {primera || vigente === null ? A.loQueTiene : A.loQueCambia(vigente)}
            </h3>
            {primera ? <p className="nota">{A.primeraVersion}</p> : null}
            {cambios === null ? (
              primera ? null : <p>{A.sinLaVigente}</p>
            ) : cambios.lista.length === 0 ? (
              <p>{A.sinCambios}</p>
            ) : (
              <>
                <p className="antes-de-activar__contadores" data-contadores>
                  <strong>{textoDeLosContadores(cambios)}</strong>
                </p>
                <ul className="antes-de-activar__lista">
                  {aLaVista.map((t, n) => (
                    <li key={n}>{t}</li>
                  ))}
                </ul>
                {cambios.lista.length > aLaVista.length ? <p className="nota">{A.yMas(cambios.lista.length - aLaVista.length)}</p> : null}
              </>
            )}
          </section>
        </div>

        <div className="antes-de-activar__columna">
          <section className="antes-de-activar__parte" data-lo-que-ve aria-labelledby="antes-de-activar-ve">
            <h3 id="antes-de-activar-ve">
              <Icono nombre="ver" tamano={18} />
              {A.loQueVe(persona)}
            </h3>
            <ul className="antes-de-activar__lista">
              {loQueVe.map((t, n) => (
                <li key={n}>{t}</li>
              ))}
            </ul>
          </section>
          <section
            ref={deCuando}
            tabIndex={-1}
            className={falta('cuando') ? 'antes-de-activar__parte antes-de-activar__parte--falta' : 'antes-de-activar__parte'}
            data-cuando-al-activar
            data-falta={falta('cuando') ? 'si' : undefined}
            data-resaltado={resaltado === 'cuando' ? 'si' : undefined}
          >
            {falta('cuando') ? <span className="antes-de-activar__pildora">{A.faltaElegir}</span> : null}
            {cuando}
          </section>
        </div>
      </div>
    </DialogoDeConfirmacion>
  );
}
