'use client';

/**
 * «Invitar a una persona» (WP-INVITACION; DEUDA_LEGAJO DL-136), en un diálogo que se abre desde el encabezado del Espacio
 * profesional, al lado de «Solicitar vínculo».
 * - El profesional elige el área y crea la invitación (API-INV-01). El enlace, el QR y el código se muestran **solo en
 *   esa respuesta**: la API no los guarda, así que después no se pueden volver a ver.
 * - Se comparte por WhatsApp (un enlace `wa.me` con el mensaje armado; no usa ninguna API de WhatsApp), con el menú de
 *   compartir del sistema si el navegador lo tiene, o copiando el enlace o el mensaje.
 * - El QR se dibuja en el navegador, porque el enlace lleva el token.
 * - Abajo, sus invitaciones con su estado (API-INV-02); las pendientes se pueden anular (API-INV-03).
 * - Mismo patrón de diálogo que «Solicitar vínculo» (GUIA I.3): `<dialog>` modal, el foco adentro, Escape cierra salvo
 *   mientras se crea.
 */
import {
  ALCANCES,
  COPY,
  COPY_INVITACION,
  ETIQUETA_DE_ALCANCE,
  enlaceDeInvitacion,
  type Alcance,
  type InvitacionEnLaLista,
  type InvitacionCreadaResponse,
} from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Aviso } from '../../components/formulario';
import { CodigoQr } from '../../components/codigo-qr';
import { api, type Resultado } from '../../lib/api';
import { esIncierto, useClaveDeIntento } from '../../lib/intento';
import { ESTADO_DE_LA_INVITACION, venceElDiaYHora } from './vinculo-en-palabras';

type Creada = InvitacionCreadaResponse['data'] & { readonly enlace: string };
type Estado =
  | { tipo: 'eligiendo' }
  | { tipo: 'creando' }
  | { tipo: 'error'; texto: string; incierto: boolean }
  | { tipo: 'lista'; invitacion: Creada };
type Lista = { tipo: 'cargando' } | { tipo: 'listo'; items: InvitacionEnLaLista[] } | { tipo: 'error' };

/** La fecha de vencimiento como la lee una persona: «23 de octubre», en la zona del MVP. */
const fechaDeVencimiento = (iso: string): string =>
  new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(iso));

export function InvitarPersona({
  abierto,
  areaSugerida = null,
  token,
  sesionPerdida,
  onCerrar,
  onConElIdentificador,
}: {
  abierto: boolean;
  /** El área en la que trabaja el profesional, si es una sola (DL-146): viene elegida. */
  areaSugerida?: Alcance | null;
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  onCerrar: () => void;
  /** «¿Ya tenés su identificador?»: abre «Solicitar vínculo», el camino de siempre. */
  onConElIdentificador: () => void;
}) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const intento = useClaveDeIntento();
  const [alcance, setAlcance] = useState<Alcance | ''>('');
  const [errorDeArea, setErrorDeArea] = useState<string | undefined>();
  const [estado, setEstado] = useState<Estado>({ tipo: 'eligiendo' });
  const [lista, setLista] = useState<Lista>({ tipo: 'cargando' });
  const [copiado, setCopiado] = useState<'enlace' | 'mensaje' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // El menú de compartir del sistema existe en el teléfono y en algunos navegadores: se sabe recién en el cliente.
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  useEffect(() => setPuedeCompartir(typeof navigator.share === 'function'), []);
  const creando = estado.tipo === 'creando';

  const cargar = useCallback(async () => {
    setLista({ tipo: 'cargando' });
    const r = await api.consultarInvitaciones(token, { limit: '10' });
    if (r.ok) setLista({ tipo: 'listo', items: r.datos.data });
    else if (!sesionPerdida(r)) setLista({ tipo: 'error' });
  }, [token, sesionPerdida]);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) {
      d.showModal();
      void cargar();
    }
    if (!abierto && d.open) d.close();
  }, [abierto, cargar]);

  // El área sugerida sale de los vínculos, que pueden llegar con el diálogo ya abierto: se aplica también entonces, sin
  // pisar un área ya elegida.
  useEffect(() => {
    if (abierto && areaSugerida) setAlcance((elegida) => elegida || areaSugerida);
  }, [abierto, areaSugerida]);

  async function crear(evento: FormEvent) {
    evento.preventDefault();
    if (creando) return;
    if (!alcance) {
      setErrorDeArea(COPY_INVITACION.elegirArea);
      return;
    }
    setErrorDeArea(undefined);
    setAviso(null);
    setEstado({ tipo: 'creando' });
    const r = await api.crearInvitacion(token, alcance, intento.actual());
    intento.registrar(r);
    if (r.ok) {
      setEstado({ tipo: 'lista', invitacion: { ...r.datos.data, enlace: enlaceDeInvitacion(window.location.origin, r.datos.data.token) } });
      void cargar();
      return;
    }
    if (sesionPerdida(r)) return;
    if (esIncierto(r)) return setEstado({ tipo: 'error', texto: COPY.resultadoIncierto, incierto: true });
    // El área es lo que se corrige: el error va junto al campo, no arriba del formulario (bloque 5).
    if (r.tipo === 'API' && r.codigo === 'SCOPE_NOT_AVAILABLE') {
      setErrorDeArea(COPY_INVITACION.areaNoHabilitada);
      setEstado({ tipo: 'eligiendo' });
      window.setTimeout(() => document.getElementById(`${id}-area`)?.focus(), 0);
      return;
    }
    setEstado({ tipo: 'error', texto: COPY.noDisponible, incierto: false });
  }

  async function copiar(que: 'enlace' | 'mensaje', texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(que);
    } catch {
      setCopiado(null);
    }
  }

  async function anular(invitacion: InvitacionEnLaLista) {
    const r = await api.anularInvitacion(token, invitacion.invitationId, `web-anular-${invitacion.invitationId}`);
    if (r.ok) setAviso(COPY_INVITACION.anulada);
    else if (sesionPerdida(r)) return;
    else setAviso(COPY.noDisponible);
    void cargar();
  }

  function otra() {
    intento.descartar();
    setCopiado(null);
    setEstado({ tipo: 'eligiendo' });
  }

  const creada = estado.tipo === 'lista' ? estado.invitacion : null;
  const area = creada ? creada.scope.label : '';
  const vence = creada ? fechaDeVencimiento(creada.expiresAt) : '';
  const mensaje = creada ? COPY_INVITACION.mensaje(area, creada.enlace, creada.code, vence) : '';

  return (
    <dialog
      ref={dialogo}
      className="dialogo dialogo--formulario invitar"
      aria-labelledby={`${id}-titulo`}
      onCancel={(e) => {
        if (creando) e.preventDefault();
      }}
      onClose={onCerrar}
    >
      <h2 id={`${id}-titulo`}>{COPY_INVITACION.invitar}</h2>
      {aviso ? (
        <Aviso tipo="info">
          <p>{aviso}</p>
        </Aviso>
      ) : null}

      {creada ? (
        <section className="invitar__lista" aria-labelledby={`${id}-lista`}>
          <h3 id={`${id}-lista`}>{COPY_INVITACION.lista}</h3>
          <p className="nota">
            {area} · {venceElDiaYHora(creada.expiresAt)} {COPY_INVITACION.soloAhora}
          </p>
          {/* ED-41: primero «Compartir» (o, si el navegador no comparte, «Copiar el enlace»); WhatsApp y el mensaje, al lado. */}
          <div className="invitar__compartir">
            {puedeCompartir ? (
              <button type="button" className="boton boton--primario" onClick={() => void navigator.share({ text: mensaje }).catch(() => undefined)}>
                {COPY_INVITACION.compartir}
              </button>
            ) : null}
            <button type="button" className={`boton ${puedeCompartir ? 'boton--secundario' : 'boton--primario'}`} onClick={() => void copiar('enlace', creada.enlace)} data-copiar-el-enlace>
              {copiado === 'enlace' ? COPY_INVITACION.copiado : COPY_INVITACION.copiarEnlace}
            </button>
            <a className="boton boton--secundario" href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer">
              {COPY_INVITACION.compartirPorWhatsApp}
            </a>
            <button type="button" className="boton boton--secundario" onClick={() => void copiar('mensaje', mensaje)}>
              {copiado === 'mensaje' ? COPY_INVITACION.copiado : COPY_INVITACION.copiarMensaje}
            </button>
          </div>
          <div className="invitar__datos">
            <figure className="invitar__qr">
              <CodigoQr texto={creada.enlace} etiqueta={`${COPY_INVITACION.qr}: ${COPY_INVITACION.qrAyuda}`} />
              <figcaption className="nota">{COPY_INVITACION.qrAyuda}</figcaption>
            </figure>
            <div>
              <p>
                <strong>{COPY_INVITACION.codigo}:</strong> <span className="invitar__codigo">{creada.code}</span>
              </p>
              <p className="nota">{COPY_INVITACION.codigoAyuda}</p>
              <p>
                <strong>{COPY_INVITACION.enlace}:</strong>
              </p>
              <p className="invitar__enlace">{creada.enlace}</p>
            </div>
          </div>
          <div className="acciones">
            <button type="button" className="boton boton--secundario" onClick={otra}>
              {COPY_INVITACION.otraInvitacion}
            </button>
            <button type="button" className="boton boton--secundario" onClick={onCerrar}>
              Listo
            </button>
          </div>
        </section>
      ) : (
        <form className="formulario" onSubmit={crear} noValidate>
          <p>{COPY_INVITACION.ayuda}</p>
          {estado.tipo === 'error' ? (
            <Aviso tipo="error" enfocar>
              <p>{estado.texto}</p>
            </Aviso>
          ) : null}
          <div className={`campo${errorDeArea ? ' campo--error' : ''}`}>
            <label htmlFor={`${id}-area`}>{COPY_INVITACION.area}</label>
            <select
              id={`${id}-area`}
              value={alcance}
              aria-invalid={errorDeArea ? true : undefined}
              aria-describedby={[errorDeArea ? `${id}-area-error` : null, areaSugerida && alcance === areaSugerida ? `${id}-area-sugerida` : null].filter(Boolean).join(' ') || undefined}
              onChange={(e) => {
                setAlcance(e.target.value as Alcance | '');
                // ED-04: elegir un área corrige el aviso de «elegí un área» (el de un área no habilitada espera al envío).
                if (e.target.value && errorDeArea === COPY_INVITACION.elegirArea) setErrorDeArea(undefined);
                intento.descartar();
                if (!creando) setEstado({ tipo: 'eligiendo' });
              }}
            >
              <option value="">{COPY_INVITACION.elegirArea}</option>
              {ALCANCES.map((a) => (
                <option key={a} value={a}>
                  {ETIQUETA_DE_ALCANCE[a]}
                </option>
              ))}
            </select>
            {areaSugerida && alcance === areaSugerida ? (
              <p id={`${id}-area-sugerida`} className="campo__ayuda">
                {COPY_INVITACION.areaSugerida}
              </p>
            ) : null}
            {errorDeArea ? (
              <p id={`${id}-area-error`} className="campo__error">
                <span aria-hidden="true">⚠ </span>
                {errorDeArea}
              </p>
            ) : null}
          </div>
          <p className="nota">
            <button type="button" className="boton boton--discreto" onClick={onConElIdentificador}>
              {COPY_INVITACION.conElIdentificador}
            </button>
          </p>
          <div className="acciones">
            <button type="button" className="boton boton--secundario" onClick={onCerrar} disabled={creando}>
              Volver
            </button>
            <button type="submit" className="boton boton--primario" disabled={creando} aria-busy={creando}>
              {creando ? COPY_INVITACION.creando : estado.tipo === 'error' && estado.incierto ? COPY.reintentar : COPY_INVITACION.crear}
            </button>
          </div>
        </form>
      )}

      <section className="invitar__historial" aria-labelledby={`${id}-historial`}>
        <h3 id={`${id}-historial`}>{COPY_INVITACION.tusInvitaciones}</h3>
        {lista.tipo === 'cargando' ? <p className="nota">Cargando…</p> : null}
        {lista.tipo === 'error' ? <p className="nota">{COPY.noDisponible}</p> : null}
        {lista.tipo === 'listo' && lista.items.length === 0 ? <p className="nota">{COPY_INVITACION.sinInvitaciones}</p> : null}
        {lista.tipo === 'listo' && lista.items.length > 0 ? (
          <ul className="invitar__items">
            {lista.items.map((i) => (
              <li key={i.invitationId}>
                <span>
                  {i.scope.label} · {ESTADO_DE_LA_INVITACION[i.state]}{i.state === 'PENDING' ? ` · ${venceElDiaYHora(i.expiresAt)}` : ''}
                </span>
                {i.state === 'PENDING' ? (
                  <button type="button" className="boton boton--discreto" onClick={() => void anular(i)}>
                    {COPY_INVITACION.anular}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </dialog>
  );
}
