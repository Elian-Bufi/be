'use client';

/**
 * «Invitar a una persona» (WP-INVITACION; DEUDA_LEGAJO DL-136 y DL-243), en un diálogo que se abre desde el encabezado del
 * Espacio profesional, al lado de «Solicitar vínculo».
 * - DL-243: el profesional marca las áreas en casillas, con las que puede invitar hoy (API-INV-07), todas marcadas de
 *   entrada. Antropometría viene marcada y se puede desmarcar; sin Nutrición ni Entrenamiento marcadas, se desmarca y se
 *   apaga, con su explicación (`areasMarcadasAlInvitar`). Habilitado solo en Antropometría, no invita: se le dice que
 *   habilite Nutrición o Entrenamiento (ratificación de Dirección del 2026-12-18).
 * - Crea siempre un grupo (API-INV-06), también de un área: un solo enlace, un solo QR y un solo código. Se muestran
 *   **solo en esa respuesta**: la API no los guarda, así que después no se pueden volver a ver.
 * - Se comparte por WhatsApp (un enlace `wa.me` con el mensaje armado, que nombra las áreas; no usa ninguna API de
 *   WhatsApp), con el menú de compartir del sistema si el navegador lo tiene, o copiando el enlace o el mensaje.
 * - El QR se dibuja en el navegador, porque el enlace lleva el token.
 * - Abajo, sus invitaciones (API-INV-02): primero las pendientes, todas, y después las demás hasta completar 30, con «Ver
 *   más» para seguir (`leerInvitaciones`). Un renglón por grupo, lo pendiente arriba, con cada área y su estado (una salteada, con su motivo):
 *   se anula el grupo entero (API-INV-10) o un área sola (API-INV-03); antes de anular la última de Nutrición o
 *   Entrenamiento, que se lleva Antropometría y el grupo, se pide confirmar.
 * - Mismo patrón de diálogo que «Solicitar vínculo» (GUIA I.3): `<dialog>` modal, el foco adentro, Escape cierra salvo
 *   mientras se crea.
 */
import {
  COPY,
  COPY_INVITACION,
  areasEnUnaFrase,
  areasMarcadasAlInvitar,
  enlaceDeInvitacion,
  puedeInvitarConEstasAreas,
  type Alcance,
  type GrupoDeInvitacionesCreadoResponse,
  type InvitacionEnLaLista,
} from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Aviso } from '../../components/formulario';
import { CodigoQr } from '../../components/codigo-qr';
import { api, type Resultado } from '../../lib/api';
import { esIncierto, useClaveDeIntento } from '../../lib/intento';
import {
  agruparInvitaciones,
  anularLaAreaAnulaElGrupo,
  leerInvitaciones,
  leerMasInvitaciones,
  sePuedeAnularSoloEstaArea,
  type Siguiente,
} from './invitaciones-por-grupo';
import { ESTADO_DE_LA_INVITACION, venceElDiaYHora } from './vinculo-en-palabras';

type Creada = GrupoDeInvitacionesCreadoResponse['data'] & { readonly enlace: string };
type Estado =
  | { tipo: 'eligiendo' }
  | { tipo: 'creando' }
  | { tipo: 'error'; texto: string; incierto: boolean }
  | { tipo: 'lista'; grupo: Creada };
/** Lo leído de API-INV-02 (las pendientes primero) y desde dónde sigue «Ver más». */
type Lista =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; items: readonly InvitacionEnLaLista[]; siguiente: Siguiente; mas: 'quieto' | 'cargando' | 'error' }
  | { tipo: 'error' };
/** Las áreas de API-INV-07, con su nombre visible. */
type Areas = { tipo: 'cargando' } | { tipo: 'listo'; disponibles: readonly Alcance[]; nombres: Readonly<Partial<Record<Alcance, string>>> } | { tipo: 'error' };

/** La fecha de vencimiento como la lee una persona: «23 de octubre», en la zona del MVP. */
const fechaDeVencimiento = (iso: string): string =>
  new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date(iso));

export function InvitarPersona({
  abierto,
  token,
  sesionPerdida,
  onCerrar,
  onConElIdentificador,
}: {
  abierto: boolean;
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  onCerrar: () => void;
  /** «¿Ya tenés su identificador?»: abre «Solicitar vínculo», el camino de siempre. */
  onConElIdentificador: () => void;
}) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const intento = useClaveDeIntento();
  const [areas, setAreas] = useState<Areas>({ tipo: 'cargando' });
  // Las que marcó el profesional. Antropometría puede seguir acá aunque esté apagada: vuelve marcada si se vuelve a marcar
  // Nutrición o Entrenamiento (lo que se ve y lo que se envía sale de `areasMarcadasAlInvitar`).
  const [marcadas, setMarcadas] = useState<readonly Alcance[]>([]);
  const [errorDeArea, setErrorDeArea] = useState<string | undefined>();
  const [estado, setEstado] = useState<Estado>({ tipo: 'eligiendo' });
  const [lista, setLista] = useState<Lista>({ tipo: 'cargando' });
  const [copiado, setCopiado] = useState<'enlace' | 'mensaje' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // La invitación de un área que espera confirmación antes de anularse (la última de Nutrición o Entrenamiento).
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [anulando, setAnulando] = useState(false);
  // Cada pedido de llevar el foco a las casillas; se cumple después de dibujarlas (el efecto de abajo).
  const [focoEnLasAreas, setFocoEnLasAreas] = useState(0);
  const enfocarLasAreas = () => setFocoEnLasAreas((n) => n + 1);
  // El menú de compartir del sistema existe en el teléfono y en algunos navegadores: se sabe recién en el cliente.
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  useEffect(() => setPuedeCompartir(typeof navigator.share === 'function'), []);
  const creando = estado.tipo === 'creando';

  // TEST-INVG-062: primero las pendientes, todas; después las demás hasta completar 30. Lo demás, con «Ver más».
  const cargar = useCallback(async () => {
    setLista({ tipo: 'cargando' });
    const r = await leerInvitaciones((filtro) => api.consultarInvitaciones(token, filtro));
    if (r.ok) setLista({ tipo: 'listo', items: r.items, siguiente: r.siguiente, mas: 'quieto' });
    else if (!sesionPerdida(r)) setLista({ tipo: 'error' });
  }, [token, sesionPerdida]);

  async function verMas() {
    if (lista.tipo !== 'listo' || !lista.siguiente || lista.mas === 'cargando') return;
    const { items, siguiente } = lista;
    setLista({ ...lista, mas: 'cargando' });
    const r = await leerMasInvitaciones((filtro) => api.consultarInvitaciones(token, filtro), items, siguiente);
    if (r.ok) setLista({ tipo: 'listo', items: r.items, siguiente: r.siguiente, mas: 'quieto' });
    else if (!sesionPerdida(r)) setLista({ tipo: 'listo', items, siguiente, mas: 'error' });
  }

  const cargarAreas = useCallback(async () => {
    setAreas({ tipo: 'cargando' });
    const r = await api.areasParaInvitar(token);
    if (r.ok) {
      const disponibles = r.datos.data.areas.map((a) => a.scope.code);
      setAreas({ tipo: 'listo', disponibles, nombres: Object.fromEntries(r.datos.data.areas.map((a) => [a.scope.code, a.scope.label])) });
      // Al abrir, todas marcadas, y el foco en la primera (como antes en el desplegable).
      setMarcadas(disponibles);
      enfocarLasAreas();
    } else if (!sesionPerdida(r)) setAreas({ tipo: 'error' });
  }, [token, sesionPerdida]);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) {
      d.showModal();
      void cargarAreas();
      void cargar();
    }
    if (!abierto && d.open) d.close();
  }, [abierto, cargar, cargarAreas]);

  // El foco en la primera casilla que se puede tocar: al abrir (como antes en el desplegable) y junto a un aviso de las áreas.
  useEffect(() => {
    if (focoEnLasAreas > 0) document.querySelector<HTMLInputElement>('[data-casillas-de-areas] input:not(:disabled)')?.focus();
  }, [focoEnLasAreas]);

  // Al pedir confirmación, el foco va a «No, dejarla»: lo seguro queda a un Enter.
  useEffect(() => {
    if (confirmando) document.getElementById(`${id}-no-anular`)?.focus();
  }, [confirmando, id]);

  const disponibles = areas.tipo === 'listo' ? areas.disponibles : [];
  const casillas = areasMarcadasAlInvitar(disponibles, marcadas);
  const elegidas = casillas.filter((c) => c.marcada).map((c) => c.area);
  const antropometriaApagada = casillas.some((c) => c.area === 'ANTROPOMETRIA' && !c.habilitada);
  const puedeInvitar = areas.tipo === 'listo' && puedeInvitarConEstasAreas(disponibles);
  const nombreDe = (a: Alcance): string => (areas.tipo === 'listo' ? (areas.nombres[a] ?? a) : a);

  function alternar(area: Alcance, marcar: boolean) {
    const nuevas = marcar ? [...marcadas.filter((a) => a !== area), area] : marcadas.filter((a) => a !== area);
    setMarcadas(nuevas);
    // ED-04: marcar un área corrige el aviso de «marcá al menos un área» (los de la API esperan al envío).
    if (marcar && errorDeArea === COPY_INVITACION.marcarUnArea) setErrorDeArea(undefined);
    intento.descartar();
    if (!creando) setEstado({ tipo: 'eligiendo' });
  }

  async function crear(evento: FormEvent) {
    evento.preventDefault();
    if (creando || !puedeInvitar) return;
    if (elegidas.length === 0) {
      setErrorDeArea(COPY_INVITACION.marcarUnArea);
      enfocarLasAreas();
      return;
    }
    setErrorDeArea(undefined);
    setAviso(null);
    setEstado({ tipo: 'creando' });
    const r = await api.crearGrupoDeInvitaciones(token, elegidas, intento.actual());
    intento.registrar(r);
    if (r.ok) {
      setEstado({ tipo: 'lista', grupo: { ...r.datos.data, enlace: enlaceDeInvitacion(window.location.origin, r.datos.data.token) } });
      void cargar();
      return;
    }
    if (sesionPerdida(r)) return;
    if (esIncierto(r)) return setEstado({ tipo: 'error', texto: COPY.resultadoIncierto, incierto: true });
    // Las áreas son lo que se corrige: el error va junto a las casillas, no arriba del formulario (bloque 5).
    if (r.tipo === 'API' && (r.codigo === 'SCOPE_NOT_AVAILABLE' || r.codigo === 'VALIDATION_FAILED')) {
      intento.descartar();
      setEstado({ tipo: 'eligiendo' });
      if (r.codigo === 'SCOPE_NOT_AVAILABLE') {
        setErrorDeArea(COPY_INVITACION.areasActualizadas);
        await cargarAreas();
      } else setErrorDeArea(COPY_INVITACION.antropometriaAcompaniada);
      enfocarLasAreas();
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

  /** Lo que pasa después de anular: el aviso (o el error) y la lista otra vez. */
  async function despuesDeAnular(r: Resultado<unknown>, avisoSiAnduvo: string) {
    setAnulando(false);
    setConfirmando(null);
    if (r.ok) setAviso(avisoSiAnduvo);
    else if (sesionPerdida(r)) return;
    else setAviso(COPY.noDisponible);
    void cargar();
  }

  /** Una invitación suelta (API-INV-03), como siempre. */
  async function anularSuelta(invitacion: InvitacionEnLaLista) {
    setAnulando(true);
    const r = await api.anularInvitacion(token, invitacion.invitationId, `web-anular-${invitacion.invitationId}`);
    await despuesDeAnular(r, COPY_INVITACION.anulada);
  }

  /** El grupo entero (API-INV-10). */
  async function anularGrupo(groupId: string) {
    setAnulando(true);
    const r = await api.anularGrupoDeInvitaciones(token, groupId, `web-anular-grupo-${groupId}`);
    await despuesDeAnular(r, COPY_INVITACION.anulada);
  }

  /** Un área sola de un grupo (API-INV-03). La última de Nutrición o Entrenamiento pide confirmar antes. */
  async function anularArea(invitaciones: readonly InvitacionEnLaLista[], invitacion: InvitacionEnLaLista, confirmado = false) {
    const seLlevaElGrupo = anularLaAreaAnulaElGrupo(invitaciones, invitacion.invitationId);
    if (seLlevaElGrupo && !confirmado) {
      setConfirmando(invitacion.invitationId);
      return;
    }
    setAnulando(true);
    const r = await api.anularInvitacion(token, invitacion.invitationId, `web-anular-${invitacion.invitationId}`);
    await despuesDeAnular(r, seLlevaElGrupo ? COPY_INVITACION.anulada : COPY_INVITACION.areaAnulada(invitacion.scope.label));
  }

  function otra() {
    intento.descartar();
    setCopiado(null);
    setEstado({ tipo: 'eligiendo' });
  }

  // Un renglón por grupo; lo pendiente, arriba.
  const renglones = lista.tipo === 'listo' ? agruparInvitaciones(lista.items) : [];
  const creada = estado.tipo === 'lista' ? estado.grupo : null;
  const areasCreadas = creada ? creada.invitations.map((i) => i.scope.label) : [];
  const vence = creada ? fechaDeVencimiento(creada.expiresAt) : '';
  const mensaje = creada ? COPY_INVITACION.mensajeDeVariasAreas(areasCreadas, creada.enlace, creada.code, vence) : '';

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
          <p className="nota" data-areas-de-la-invitacion>
            {areasEnUnaFrase(areasCreadas)} · {venceElDiaYHora(creada.expiresAt)} {COPY_INVITACION.soloAhora}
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
          {areas.tipo === 'cargando' ? <p className="nota">Cargando…</p> : null}
          {areas.tipo === 'error' ? (
            <Aviso tipo="error">
              <p>{COPY.noDisponible}</p>
              <button type="button" className="boton boton--secundario boton--compacto" onClick={() => void cargarAreas()}>
                {COPY.reintentar}
              </button>
            </Aviso>
          ) : null}
          {areas.tipo === 'listo' && !puedeInvitar ? (
            // Sin áreas, o con Antropometría sola: no invita (ratificación del 2026-12-18).
            <Aviso tipo="info">
              <p data-no-invita>{disponibles.length === 0 ? COPY_INVITACION.sinAreasParaInvitar : COPY_INVITACION.soloAntropometria}</p>
            </Aviso>
          ) : null}
          {areas.tipo === 'listo' && puedeInvitar ? (
            <fieldset
              className={`invitar__areas${errorDeArea ? ' invitar__areas--error' : ''}`}
              aria-describedby={[`${id}-areas-ayuda`, errorDeArea ? `${id}-areas-error` : null].filter(Boolean).join(' ')}
              data-casillas-de-areas
            >
              <legend>{COPY_INVITACION.areas}</legend>
              <p id={`${id}-areas-ayuda`} className="campo__ayuda">
                {COPY_INVITACION.areasAyuda}
              </p>
              <div className="invitar__casillas">
                {casillas.map((c) => (
                  <label key={c.area} className={`casilla-de-metrica${c.marcada ? ' casilla-de-metrica--marcada' : ''}`}>
                    <input
                      type="checkbox"
                      className="casilla-de-be"
                      id={`${id}-area-${c.area}`}
                      checked={c.marcada}
                      disabled={!c.habilitada || creando}
                      aria-describedby={c.area === 'ANTROPOMETRIA' && !c.habilitada ? `${id}-antropometria` : undefined}
                      onChange={(e) => alternar(c.area, e.target.checked)}
                    />
                    {nombreDe(c.area)}
                  </label>
                ))}
              </div>
              {/* Con Antropometría entre las áreas, siempre en la página (vacío cuando no hace falta): lo que aparece se anuncia
                  sin mover el foco ni correr los botones. */}
              {disponibles.includes('ANTROPOMETRIA') ? (
                <p id={`${id}-antropometria`} className="campo__ayuda" aria-live="polite" data-antropometria-acompaniada>
                  {antropometriaApagada ? COPY_INVITACION.antropometriaAcompaniada : null}
                </p>
              ) : null}
              {errorDeArea ? (
                <p id={`${id}-areas-error`} className="campo__error" role="status">
                  <span aria-hidden="true">⚠ </span>
                  {errorDeArea}
                </p>
              ) : null}
            </fieldset>
          ) : null}
          <p className="nota">
            <button type="button" className="boton boton--secundario" onClick={onConElIdentificador}>
              {COPY_INVITACION.conElIdentificador}
            </button>
          </p>
          <div className="acciones">
            <button type="button" className="boton boton--secundario" onClick={onCerrar} disabled={creando}>
              Volver
            </button>
            {puedeInvitar ? (
              <button type="submit" className="boton boton--primario" disabled={creando} aria-busy={creando}>
                {creando ? COPY_INVITACION.creando : estado.tipo === 'error' && estado.incierto ? COPY.reintentar : COPY_INVITACION.crear}
              </button>
            ) : null}
          </div>
        </form>
      )}

      <section className="invitar__historial" aria-labelledby={`${id}-historial`}>
        <h3 id={`${id}-historial`}>{COPY_INVITACION.tusInvitaciones}</h3>
        {lista.tipo === 'cargando' ? <p className="nota">Cargando…</p> : null}
        {lista.tipo === 'error' ? <p className="nota">{COPY.noDisponible}</p> : null}
        {lista.tipo === 'listo' && renglones.length === 0 ? <p className="nota">{COPY_INVITACION.sinInvitaciones}</p> : null}
        {lista.tipo === 'listo' && renglones.length > 0 ? (
          <ul className="invitar__items">
            {renglones.map((renglon) => {
              if (renglon.tipo === 'suelta') {
                const i = renglon.invitacion;
                return (
                  <li key={i.invitationId}>
                    <div className="invitar__renglon">
                      <span id={`${id}-inv-${i.invitationId}`}>
                        {i.scope.label} · {ESTADO_DE_LA_INVITACION[i.state]}
                        {i.state === 'PENDING' ? ` · ${venceElDiaYHora(i.expiresAt)}` : ''}
                      </span>
                      {i.state === 'PENDING' ? (
                        <button type="button" className="boton boton--secundario boton--compacto" aria-describedby={`${id}-inv-${i.invitationId}`} disabled={anulando} onClick={() => void anularSuelta(i)}>
                          {COPY_INVITACION.anular}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              }
              const delGrupo = renglon.invitaciones;
              return (
                <li key={renglon.groupId} data-grupo-de-invitaciones>
                  <div className="invitar__renglon">
                    <span id={`${id}-grupo-${renglon.groupId}`}>
                      {areasEnUnaFrase(delGrupo.map((i) => i.scope.label))} · {COPY_INVITACION.estado[renglon.estado]}
                      {renglon.estado === 'PENDING' ? ` · ${venceElDiaYHora(renglon.expiresAt)}` : ''}
                    </span>
                    {renglon.estado === 'PENDING' ? (
                      <button
                        type="button"
                        className="boton boton--secundario boton--compacto"
                        aria-describedby={`${id}-grupo-${renglon.groupId}`}
                        disabled={anulando}
                        onClick={() => void anularGrupo(renglon.groupId)}
                        data-anular-el-grupo
                      >
                        {COPY_INVITACION.anular}
                      </button>
                    ) : null}
                  </div>
                  {delGrupo.length > 1 ? (
                    <ul className="invitar__areas-del-grupo">
                      {delGrupo.map((i) => (
                        <li key={i.invitationId}>
                          <div className="invitar__renglon">
                            <span id={`${id}-inv-${i.invitationId}`}>
                              {i.scope.label} · {COPY_INVITACION.estado[i.state]}
                              {i.state === 'SKIPPED' && i.skipReason ? ` · ${COPY_INVITACION.motivoDelSalteo[i.skipReason]}` : ''}
                            </span>
                            {sePuedeAnularSoloEstaArea(delGrupo, i.invitationId) && confirmando !== i.invitationId ? (
                              <button
                                type="button"
                                className="boton boton--secundario boton--compacto"
                                id={`${id}-anular-${i.invitationId}`}
                                aria-describedby={`${id}-inv-${i.invitationId}`}
                                disabled={anulando}
                                onClick={() => void anularArea(delGrupo, i)}
                                data-anular-solo-esta-area
                              >
                                {COPY_INVITACION.anularSoloEstaArea}
                              </button>
                            ) : null}
                          </div>
                          {confirmando === i.invitationId ? (
                            <div className="invitar__confirmar" role="group" aria-labelledby={`${id}-confirmar-${i.invitationId}`}>
                              <p id={`${id}-confirmar-${i.invitationId}`}>{COPY_INVITACION.anularLaUltimaArea}</p>
                              <div className="invitar__confirmar-acciones">
                                <button
                                  type="button"
                                  className="boton boton--secundario boton--compacto"
                                  id={`${id}-no-anular`}
                                  disabled={anulando}
                                  onClick={() => {
                                    setConfirmando(null);
                                    // El foco vuelve al botón que abrió la pregunta (un clic es discreto: ya está dibujado).
                                    window.setTimeout(() => document.getElementById(`${id}-anular-${i.invitationId}`)?.focus(), 0);
                                  }}
                                >
                                  {COPY_INVITACION.noAnular}
                                </button>
                                <button type="button" className="boton boton--primario boton--compacto" disabled={anulando} onClick={() => void anularArea(delGrupo, i, true)} data-confirmar-anular>
                                  {COPY_INVITACION.siAnular}
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        {lista.tipo === 'listo' && lista.siguiente ? (
          <div className="invitar__ver-mas">
            <button type="button" className="boton boton--secundario" disabled={lista.mas === 'cargando'} aria-busy={lista.mas === 'cargando'} onClick={() => void verMas()} data-ver-mas>
              {lista.mas === 'cargando' ? COPY_INVITACION.cargandoMas : COPY_INVITACION.verMas}
            </button>
            <p className="nota" role="status">
              {lista.mas === 'error' ? COPY.noDisponible : null}
            </p>
          </div>
        ) : null}
      </section>
    </dialog>
  );
}
