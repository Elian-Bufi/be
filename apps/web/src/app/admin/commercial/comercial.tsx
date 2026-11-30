'use client';

/**
 * WP-SUSCRIPCIONES (DL-206) · «Comercial» en la consola de Administración (API-SUS-09 a 14), en tres vistas:
 * - **Resumen:** las cifras del mes en tarjetas (activas, ingreso mensual recurrente, personas contratadas, plan gratuito,
 *   altas, bajas y cobros) y las activas por plan en una tabla.
 * - **Suscripciones:** la lista con su búsqueda (en el cuerpo, no en la dirección) y sus filtros; cada una abre su detalle,
 *   con los cobros, las notificaciones del proveedor y «Cancelar la suscripción» con el fundamento interno.
 * - **Tarifa:** la vigente, sus versiones anteriores y «Fijar una tarifa nueva» (todos los importes, el bloque y el tope del
 *   plan gratuito). Quien ya está suscripto sigue con su monto.
 * Habilita, pero no mira: ningún dato de salud. Toda lectura y decisión va con la sesión administrativa y su segundo factor;
 * lo que esta pantalla muestra no autoriza nada.
 */
import {
  AREAS_DE_SUSCRIPCION,
  COPY,
  COPY_COMERCIAL_EN_ADMINISTRACION as K,
  ESTADO_DE_COBRO_EN_PALABRAS,
  ESTADOS_DE_SUSCRIPCION,
  ESTADO_DE_SUSCRIPCION_EN_PALABRAS,
  ETIQUETA_DE_ALCANCE,
  ETIQUETA_DE_LA_PERIODICIDAD,
  ETIQUETA_DE_LA_REGLA,
  ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION,
  LIMITES_DE_LA_TARIFA,
  nombreDelPlan,
  pesos,
  precioEnPalabras,
  QUIEN_CANCELA_EN_PALABRAS,
  REGLAS_DE_PACK_Y_PREPAGO,
  areasEnPalabras,
  personasEnPalabras,
  personasPorEncima,
  type Alcance,
  type DetalleDeSuscripcionResponse,
  type EstadoDeSuscripcion,
  type ListaAdministrativaDeSuscripcionesResponse,
  type ReglaDePackYPrepago,
  type ResumenComercialResponse,
  type TarifasResponse,
} from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { Enlace } from '../../../components/enlace';
import { BloqueDeEstado, Cargando, EstadoVacio } from '../../../components/estados';
import { EncabezadoConAyuda } from '../../../components/explicacion-a-pedido';
import { Icono } from '../../../components/icono';
import { Pestanas } from '../../../components/pestanas';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { dia, fecha } from '../../../lib/formato';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import { AvisoDeModoPrueba, ChipDeEstado } from '../../../components/estado-de-suscripcion';

type Vista = 'resumen' | 'suscripciones' | 'tarifa';
const VISTAS: readonly Vista[] = ['resumen', 'suscripciones', 'tarifa'];

/** SUS-D21: una dada de baja con lo pagado todavía por delante (no se renueva). */
const pagadaPorDelante = (s: { readonly state: EstadoDeSuscripcion; readonly paidUntil: string | null }): boolean =>
  (s.state === 'CANCELLED' || s.state === 'EXPIRED') && s.paidUntil !== null && new Date(s.paidUntil).getTime() > Date.now();

export function Comercial() {
  const parametros = useSearchParams();
  const pedida = parametros.get('vista') as Vista | null;
  const vista: Vista = pedida && VISTAS.includes(pedida) ? pedida : 'resumen';
  const id = parametros.get('id');
  return (
    <div className="comercial" data-comercial>
      <h1>{K.titulo}</h1>
      <p className="bajada">{K.bajada}</p>
      <p className="nota nota--con-icono">
        <Icono nombre="candado" tamano={18} />
        {K.noMira}
      </p>
      <Pestanas
        etiqueta="Vistas de lo comercial"
        vistas={[
          { clave: 'resumen', texto: K.pestanas.resumen, icono: 'resumen' },
          { clave: 'suscripciones', texto: K.pestanas.suscripciones, icono: 'lista' },
          { clave: 'tarifa', texto: K.pestanas.tarifa, icono: 'tabla' },
        ]}
        actual={vista}
        href={(c) => `/admin/commercial?vista=${c}`}
      />
      {vista === 'resumen' ? <Resumen /> : vista === 'suscripciones' ? id ? <Detalle id={id} /> : <Suscripciones paraRevisar={parametros.get('revisar') === '1'} /> : <Tarifa />}
    </div>
  );
}

/** Una tarjeta del resumen: el rótulo, la cifra grande y, si hace falta, una nota. */
function Cifra({ rotulo, valor, nota, dato }: { rotulo: string; valor: string; nota?: string; dato: string }) {
  return (
    <div className="cifra-comercial" data-cifra={dato}>
      <p className="cifra-comercial__rotulo">{rotulo}</p>
      <p className="cifra-comercial__valor">{valor}</p>
      {nota ? <p className="nota">{nota}</p> : null}
    </div>
  );
}

function Resumen() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [r, setR] = useState<ResumenComercialResponse | 'falla' | null>(null);
  const leer = useCallback(async () => {
    if (!token) return;
    setR(null);
    const x = await apiAdministrativa.resumenComercial(token);
    if (x.ok) return setR(x.datos);
    if (!revisar(x)) setR('falla');
  }, [token, revisar]);
  useEffect(() => {
    void leer();
  }, [leer]);
  if (r === null) return <Cargando />;
  if (r === 'falla') return <BloqueDeEstado tipo="error" icono="aviso" titulo="No pudimos cargar el resumen" onReintentar={() => void leer()} rol="alert">{COPY.noDisponible}</BloqueDeEstado>;
  const d = r.data;
  return (
    <section className="comercial__seccion" aria-labelledby={`${id}-titulo`} data-resumen-comercial>
      <EncabezadoConAyuda nivel={2} id={`${id}-titulo`} titulo={K.resumen.titulo(d.month.label)} nombre="Qué cuenta el resumen" como="div" ayuda={<p>{K.resumen.ayuda}</p>} />
      <AvisoDeModoPrueba pagos={r.payments} sinPagos={K.resumen.sinPagos} />
      <div className="cifras-comerciales">
        <Cifra dato="activas" rotulo={K.resumen.activas} valor={String(d.totals.active)} nota={`${K.resumen.pausadas}: ${d.totals.paused} · ${K.resumen.pendientes}: ${d.totals.pending}`} />
        <Cifra dato="ingreso" rotulo={K.resumen.ingreso} valor={pesos(d.totals.monthlyRecurringRevenue)} />
        <Cifra dato="personas" rotulo={K.resumen.personas} valor={String(d.people.contracted)} nota={AREAS_DE_SUSCRIPCION.map((a) => `${ETIQUETA_DE_ALCANCE[a]}: ${d.people.byScope[a]}`).join(' · ')} />
        <Cifra dato="gratuito" rotulo={K.resumen.gratuito} valor={String(d.freeTier.professionals)} nota={`${K.resumen.gratuitoNota(d.freeTier.limit)} ${K.resumen.excedenElGratuito(d.freeTier.exceeding)}.`} />
        <Cifra dato="altas" rotulo={K.resumen.altas} valor={String(d.totals.newThisMonth)} nota={`${K.resumen.bajas}: ${d.totals.cancelledThisMonth}`} />
        <Cifra
          dato="cobros"
          rotulo={K.resumen.cobrosAprobados}
          valor={pesos(d.payments.approvedThisMonth.amount)}
          nota={`${d.payments.approvedThisMonth.count} aprobados · ${K.resumen.cobrosRechazados}: ${K.resumen.cantidadYMonto(d.payments.rejectedThisMonth.count, d.payments.rejectedThisMonth.amount)} · ${K.resumen.cobrosPendientes}: ${K.resumen.cantidadYMonto(d.payments.pending.count, d.payments.pending.amount)}`}
        />
        {/* SUS-D22: solo aparece si hay alguna; abre la lista con ese filtro. */}
        {d.totals.toReview > 0 ? (
          <div className="cifra-comercial cifra-comercial--para-revisar" data-cifra="para-revisar">
            <p className="cifra-comercial__rotulo">{K.resumen.paraRevisar}</p>
            <p className="cifra-comercial__valor">{d.totals.toReview}</p>
            <p className="nota">{K.resumen.paraRevisarNota}</p>
            <Enlace className="boton boton--discreto boton--compacto" href="/admin/commercial?vista=suscripciones&revisar=1">
              {K.lista.soloParaRevisar}
            </Enlace>
          </div>
        ) : null}
      </div>
      <h3>{K.resumen.porPlan}</h3>
      {d.activeByPlan.length === 0 ? (
        <EstadoVacio titulo={K.resumen.sinActivas} icono="sin-datos" />
      ) : (
        <div className="desplazable-x">
          <table className="tabla comercial-tabla">
            <thead>
              <tr>
                <th scope="col">{K.resumen.plan}</th>
                <th scope="col">{K.resumen.cantidad}</th>
                <th scope="col">{K.resumen.personasColumna}</th>
                <th scope="col">{K.resumen.mensualizado}</th>
              </tr>
            </thead>
            <tbody>
              {d.activeByPlan.map((p) => (
                <tr key={`${p.scopes.join('+')}-${p.period}`}>
                  <th scope="row">
                    {areasEnPalabras(p.scopes)} · {ETIQUETA_DE_LA_PERIODICIDAD[p.period]}
                  </th>
                  <td data-etiqueta={K.resumen.cantidad}>{p.count}</td>
                  <td data-etiqueta={K.resumen.personasColumna}>{p.people}</td>
                  <td data-etiqueta={K.resumen.mensualizado}>{pesos(p.monthlyRecurring)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Suscripciones({ paraRevisar }: { paraRevisar: boolean }) {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [buscado, setBuscado] = useState('');
  const [filtros, setFiltros] = useState<{ texto: string; estado: EstadoDeSuscripcion | ''; area: Alcance | ''; paraRevisar: boolean }>({ texto: '', estado: '', area: '', paraRevisar });
  const [lista, setLista] = useState<{ datos: ListaAdministrativaDeSuscripcionesResponse['data']; siguiente: string | null; total: number } | 'falla' | null>(null);
  const [mas, setMas] = useState(false);
  const pedir = useCallback(
    (cursor: string | null) =>
      apiAdministrativa.consultarSuscripciones(token as string, {
        ...(filtros.texto ? { text: filtros.texto } : {}),
        ...(filtros.estado ? { state: filtros.estado } : {}),
        ...(filtros.area ? { scope: filtros.area } : {}),
        ...(filtros.paraRevisar ? { toReview: true } : {}),
        ...(cursor ? { cursor } : {}),
        limit: 20,
      }),
    [token, filtros],
  );
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    setLista(null);
    void pedir(null).then((r) => {
      if (!vigente) return;
      if (r.ok) return setLista({ datos: r.datos.data, siguiente: r.datos.page.nextCursor, total: r.datos.totals.matching });
      if (!revisar(r)) setLista('falla');
    });
    return () => {
      vigente = false;
    };
  }, [token, pedir, revisar]);
  async function verMas() {
    if (!lista || lista === 'falla' || !lista.siguiente) return;
    setMas(true);
    const r = await pedir(lista.siguiente);
    setMas(false);
    if (r.ok) setLista({ datos: [...lista.datos, ...r.datos.data], siguiente: r.datos.page.nextCursor, total: r.datos.totals.matching });
    else revisar(r);
  }
  function buscar(e: FormEvent) {
    e.preventDefault();
    setFiltros((f) => ({ ...f, texto: buscado.trim() }));
  }
  const L = K.lista;
  return (
    <section className="comercial__seccion" aria-labelledby={`${id}-titulo`} data-suscripciones>
      <h2 id={`${id}-titulo`}>{L.titulo}</h2>
      <div className="filtros-de-administracion">
        <form role="search" className="buscador-administrativo" onSubmit={buscar}>
          <label htmlFor={`${id}-buscar`}>{L.buscar}</label>
          <div className="buscador-administrativo__fila">
            <input id={`${id}-buscar`} type="search" value={buscado} maxLength={100} autoComplete="off" spellCheck={false} onChange={(e) => setBuscado(e.target.value)} />
            <button type="submit" className="boton boton--secundario">
              <Icono nombre="buscar" />
              {L.buscarBoton}
            </button>
          </div>
        </form>
        <div className="campo">
          <label htmlFor={`${id}-estado`}>{L.estado}</label>
          <select id={`${id}-estado`} value={filtros.estado} onChange={(e) => setFiltros((f) => ({ ...f, estado: e.target.value as EstadoDeSuscripcion | '' }))}>
            <option value="">{L.todas}</option>
            {ESTADOS_DE_SUSCRIPCION.map((s) => (
              <option key={s} value={s}>
                {ESTADO_DE_SUSCRIPCION_EN_PALABRAS[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-area`}>{L.area}</label>
          <select id={`${id}-area`} value={filtros.area} onChange={(e) => setFiltros((f) => ({ ...f, area: e.target.value as Alcance | '' }))}>
            <option value="">{L.todas}</option>
            {AREAS_DE_SUSCRIPCION.map((a) => (
              <option key={a} value={a}>
                {ETIQUETA_DE_ALCANCE[a]}
              </option>
            ))}
          </select>
        </div>
        <label className="casilla filtros-de-administracion__casilla">
          <input type="checkbox" checked={filtros.paraRevisar} onChange={(e) => setFiltros((f) => ({ ...f, paraRevisar: e.target.checked }))} data-solo-para-revisar />
          {L.soloParaRevisar}
        </label>
      </div>
      {lista === null ? <Cargando /> : null}
      {lista === 'falla' ? <BloqueDeEstado tipo="error" icono="aviso" titulo="No pudimos cargar las suscripciones" rol="alert">{COPY.noDisponible}</BloqueDeEstado> : null}
      {lista && lista !== 'falla' ? (
        <>
          <p className="metadatos" role="status">
            {L.coinciden(lista.total)}
          </p>
          {lista.datos.length === 0 ? (
            <EstadoVacio titulo={filtros.texto || filtros.estado || filtros.area || filtros.paraRevisar ? L.vacio : L.vacioSinFiltros} icono="sin-datos" />
          ) : (
            <div className="desplazable-x">
              <table className="tabla comercial-tabla tabla--suscripciones">
                <thead>
                  <tr>
                    <th scope="col">{L.profesional}</th>
                    <th scope="col">{L.plan}</th>
                    <th scope="col">{L.monto}</th>
                    <th scope="col">{L.estadoColumna}</th>
                    <th scope="col">{L.ultimoCobro}</th>
                    <th scope="col">
                      <span className="visualmente-oculto">{L.abrir}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lista.datos.map((s) => (
                    <tr key={s.subscriptionId} data-suscripcion={s.subscriptionId}>
                      <th scope="row" className="profesional-de-la-lista">
                        <span className="profesional-de-la-lista__nombre">{s.professional.displayName}</span>
                        <span className="nota">{s.professional.email ?? 'Sin correo'}</span>
                      </th>
                      <td data-etiqueta={L.plan}>
                        {nombreDelPlan(s)}
                        <span className="nota"> · {dia(s.createdAt)}</span>
                        {pagadaPorDelante(s) ? <span className="nota"> · {L.pagadaHasta(dia(s.paidUntil as string))}</span> : null}
                      </td>
                      <td data-etiqueta={L.monto}>{precioEnPalabras(s.amountPerPeriod, s.monthsPerCharge)}</td>
                      <td data-etiqueta={L.estadoColumna}>
                        <span className="chips-de-la-suscripcion">
                          <ChipDeEstado estado={s.state} />
                          {s.providerMismatch ? (
                            <span className="chip-de-estado chip-de-estado--para-revisar" data-para-revisar>
                              <Icono nombre="info" tamano={15} />
                              {L.paraRevisar}
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td data-etiqueta={L.ultimoCobro}>{s.lastPayment ? `${ESTADO_DE_COBRO_EN_PALABRAS[s.lastPayment.state]} · ${pesos(s.lastPayment.amount)}` : <span className="nota">{L.sinCobros}</span>}</td>
                      <td>
                        <Enlace className="boton boton--secundario boton--compacto" href={`/admin/commercial?vista=suscripciones&id=${encodeURIComponent(s.subscriptionId)}`}>
                          {L.abrir}
                          <span className="visualmente-oculto"> de {s.professional.displayName}</span>
                          <Icono nombre="derecha" tamano={18} />
                        </Enlace>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {lista.siguiente ? (
            <div className="acciones">
              <button type="button" className="boton boton--secundario" onClick={() => void verMas()} disabled={mas} aria-busy={mas}>
                {mas ? 'Cargando…' : L.verMas}
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function Detalle({ id: suscripcionId }: { id: string }) {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [d, setD] = useState<DetalleDeSuscripcionResponse['data'] | 'falla' | 'no-encontrada' | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const [hecho, setHecho] = useState('');
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    void apiAdministrativa.detalleDeSuscripcion(token, suscripcionId).then((r) => {
      if (!vigente) return;
      if (r.ok) return setD(r.datos.data);
      if (revisar(r)) return;
      setD(r.tipo === 'API' && r.status === 404 ? 'no-encontrada' : 'falla');
    });
    return () => {
      vigente = false;
    };
  }, [token, suscripcionId, revisar, vuelta]);
  const D = K.detalle;
  const volver = (
    <Enlace className="boton boton--discreto" href="/admin/commercial?vista=suscripciones">
      ← {D.volver}
    </Enlace>
  );
  if (d === null) return <Cargando />;
  if (d === 'no-encontrada') return <EstadoVacio titulo="La suscripción no existe." icono="sin-datos" accion={volver} />;
  if (d === 'falla') return <BloqueDeEstado tipo="error" icono="aviso" titulo="No pudimos cargar la suscripción" onReintentar={() => setVuelta((n) => n + 1)} rol="alert">{COPY.noDisponible}</BloqueDeEstado>;
  const s = d.subscription;
  const encima = personasPorEncima(s.people, d.activePeople);
  const terminada = s.state === 'CANCELLED' || s.state === 'EXPIRED';
  return (
    <section className="comercial__seccion detalle-de-suscripcion" aria-labelledby={`${id}-titulo`} data-detalle-de-suscripcion>
      <div className="acciones">{volver}</div>
      <p className="nota" role="status">
        {hecho}
      </p>
      <div className="detalle-de-suscripcion__cabecera">
        <h2 id={`${id}-titulo`}>{s.professional.displayName}</h2>
        <ChipDeEstado estado={s.state} />
      </div>
      {s.providerMismatch ? (
        <div className="para-revisar-en-el-detalle" role="note" data-para-revisar-en-el-detalle>
          <p>
            <strong>{D.paraRevisar}.</strong> {D.activaEnElProveedor(fecha(s.providerMismatch.since))}
          </p>
          <p>{s.providerMismatch.cancellationConfirmedAt ? D.bajaConfirmada(fecha(s.providerMismatch.cancellationConfirmedAt)) : D.bajaSinConfirmar}</p>
        </div>
      ) : null}
      <dl className="datos-de-la-suscripcion">
        <div>
          <dt>Plan</dt>
          <dd>{nombreDelPlan(s)}</dd>
        </div>
        <div>
          <dt>Monto</dt>
          <dd>
            {precioEnPalabras(s.amountPerPeriod, s.monthsPerCharge)}
            <span className="nota"> · {s.breakdown.map((l) => `${ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION[l.scope]} ${pesos(l.pricePerPerson)}`).join(' · ')} por persona</span>
          </dd>
        </div>
        <div>
          <dt>Correo</dt>
          <dd>{s.professional.email ?? 'Sin correo'}</dd>
        </div>
        <div>
          <dt>Personas</dt>
          <dd>
            {personasEnPalabras(s.people)} contratadas · {D.personasActivas(d.activePeople)}
            {encima > 0 ? <span className="nota"> · {D.porEncima(encima)}</span> : null}
          </dd>
        </div>
        <div>
          <dt>Fechas</dt>
          <dd>
            Creada el {dia(s.createdAt)}
            {s.activatedAt ? ` · activa desde el ${dia(s.activatedAt)}` : ''}
            {s.nextChargeAt ? ` · próximo cobro el ${dia(s.nextChargeAt)}` : ''}
          </dd>
        </div>
        {pagadaPorDelante(s) ? (
          <div data-pagada-hasta>
            <dt>{D.pagadaHasta}</dt>
            <dd>{D.pagadaHastaValor(dia(s.paidUntil as string))}</dd>
          </div>
        ) : null}
        <div>
          <dt>{D.referencia}</dt>
          <dd>
            <code>{d.providerReference}</code> · {s.provider === 'MERCADO_PAGO' ? 'Mercado Pago' : 'Simulado'}
          </dd>
        </div>
        {d.cancellation ? (
          <div>
            <dt>{D.quien}</dt>
            <dd>
              {QUIEN_CANCELA_EN_PALABRAS[d.cancellation.by]}
              {d.cancellation.administratorName ? ` (${d.cancellation.administratorName})` : ''} · {fecha(d.cancellation.at)}
              {d.cancellation.rationale ? <span className="nota"> · {d.cancellation.rationale}</span> : null}
            </dd>
          </div>
        ) : null}
      </dl>
      <h3>{D.cobros}</h3>
      {d.payments.length === 0 ? (
        <p className="nota">{D.sinCobros}</p>
      ) : (
        <table className="tabla comercial-tabla">
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Monto</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {d.payments.map((c) => (
              <tr key={c.paymentId}>
                <td data-etiqueta="Fecha">{fecha(c.occurredAt ?? c.registeredAt)}</td>
                <td data-etiqueta="Monto">{pesos(c.amount)}</td>
                <td data-etiqueta="Estado">
                  <span className={`chip-de-estado chip-de-estado--cobro-${c.state.toLowerCase()}`}>{ESTADO_DE_COBRO_EN_PALABRAS[c.state]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <EncabezadoConAyuda nivel={3} titulo={D.eventos} nombre="Qué son las notificaciones" ayuda={D.eventosAyuda} />
      {d.events.length === 0 ? (
        <p className="nota">{D.sinEventos}</p>
      ) : (
        <ul className="lista-compacta eventos-del-proveedor" data-eventos>
          {d.events.map((e) => (
            <li key={e.eventId}>
              {fecha(e.receivedAt)} · <code>{e.topic}</code>
              {e.action ? ` (${e.action})` : ''} · {D.estadoDelEvento[e.state]}
            </li>
          ))}
        </ul>
      )}
      {terminada ? null : (
        <CancelarSuscripcion
          suscripcionId={s.subscriptionId}
          version={s.version}
          alCancelar={(nuevo) => {
            setD(nuevo);
            setHecho(D.cancelada);
          }}
          alCambiar={() => setVuelta((n) => n + 1)}
        />
      )}
    </section>
  );
}

function CancelarSuscripcion({ suscripcionId, version, alCancelar, alCambiar }: { suscripcionId: string; version: number; alCancelar: (d: DetalleDeSuscripcionResponse['data']) => void; alCambiar: () => void }) {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const [abierto, setAbierto] = useState(false);
  const [fundamento, setFundamento] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [clave] = useState(nuevaClaveAdministrativa);
  const D = K.detalle;
  async function confirmar() {
    if (!sesion?.token || enviando) return;
    if (!fundamento.trim()) return setError(D.fundamentoRequerido);
    setEnviando(true);
    setError(null);
    const r = await apiAdministrativa.cancelarSuscripcion(sesion.token, suscripcionId, { expectedVersion: version, rationale: fundamento.trim() }, `${clave}-${version}`);
    setEnviando(false);
    if (r.ok) return alCancelar(r.datos.data);
    if (revisar(r)) return;
    if (r.tipo === 'API' && (r.codigo === 'VERSION_CONFLICT' || r.codigo === 'INVALID_STATE_TRANSITION')) {
      setError(D.cambio);
      return alCambiar();
    }
    // B5: si Mercado Pago no respondió o no aceptó la baja, la suscripción sigue y puede cobrar: se dice así.
    const codigo = r.tipo === 'API' ? r.codigo : null;
    setError(codigo === 'RATIONALE_REQUIRED' ? D.fundamentoRequerido : codigo === 'DEPENDENCY_UNAVAILABLE' ? D.bajaSinRespuesta : codigo === 'PAYMENT_PROVIDER_REJECTED' ? D.bajaRechazada : COPY.noDisponible);
  }
  return (
    <div className="cancelar-suscripcion" data-cancelar-suscripcion>
      <h3>{D.cancelar}</h3>
      <p className="nota">{D.cancelarAyuda}</p>
      {abierto ? (
        <div className="cancelar-suscripcion__formulario">
          <div className={`campo${error ? ' campo--error' : ''}`}>
            <label htmlFor={`${id}-fundamento`}>{D.fundamento}</label>
            <p id={`${id}-ayuda`} className="campo__ayuda">
              {D.fundamentoAyuda}
            </p>
            <textarea id={`${id}-fundamento`} value={fundamento} maxLength={500} rows={3} onChange={(e) => setFundamento(e.target.value)} aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ''}`} aria-invalid={error ? true : undefined} />
            {error ? (
              <p id={`${id}-error`} className="campo__error">
                {error}
              </p>
            ) : null}
          </div>
          <div className="acciones">
            <button type="button" className="boton boton--peligro" onClick={() => void confirmar()} disabled={enviando} data-confirmar-cancelacion>
              {enviando ? D.cancelando : D.confirmar}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => setAbierto(false)} disabled={enviando}>
              {D.noCancelar}
            </button>
          </div>
        </div>
      ) : (
        <div className="acciones">
          <button type="button" className="boton boton--secundario" onClick={() => setAbierto(true)} data-cancelar>
            {D.cancelar}
          </button>
        </div>
      )}
    </div>
  );
}

type Precios = TarifasResponse['data']['current']['pricesPerPerson'];
const MODALIDADES = ['monthly', 'pack', 'prepaid'] as const;

function Tarifa() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [t, setT] = useState<TarifasResponse['data'] | 'falla' | null>(null);
  const [editando, setEditando] = useState(false);
  const [hecho, setHecho] = useState('');
  const leer = useCallback(async () => {
    if (!token) return;
    const r = await apiAdministrativa.tarifas(token);
    if (r.ok) return setT(r.datos.data);
    if (!revisar(r)) setT('falla');
  }, [token, revisar]);
  useEffect(() => {
    void leer();
  }, [leer]);
  const T = K.tarifa;
  if (t === null) return <Cargando />;
  if (t === 'falla') return <BloqueDeEstado tipo="error" icono="aviso" titulo="No pudimos cargar la tarifa" onReintentar={() => void leer()} rol="alert">{COPY.noDisponible}</BloqueDeEstado>;
  const v = t.current;
  const anteriores = t.history.filter((h) => h.tariffVersionId !== v.tariffVersionId);
  return (
    <section className="comercial__seccion" aria-labelledby={`${id}-titulo`} data-tarifa>
      <EncabezadoConAyuda nivel={2} id={`${id}-titulo`} titulo={T.titulo} nombre="Cómo se versiona la tarifa" como="div" ayuda={<p>{T.ayuda}</p>} />
      <p className="nota" role="status">
        {hecho}
      </p>
      <p>
        <strong>{T.version(v.version)}</strong> · {T.vigenteDesde(dia(v.validFrom))} · {v.setBy.kind === 'SEED' ? T.semilla : (v.setBy.administratorName ?? 'Administración')} · {T.suscripciones(v.subscriptions)}
      </p>
      {editando ? (
        <EditarTarifa
          vigente={v}
          alCancelar={() => setEditando(false)}
          alFijar={(nueva) => {
            setT(nueva);
            setEditando(false);
            setHecho(T.fijada(nueva.current.version));
          }}
          alCambiar={() => void leer()}
        />
      ) : (
        <>
          <TablaDePrecios precios={v.pricesPerPerson} />
          <dl className="datos-de-la-suscripcion">
            <div>
              <dt>{T.bloque}</dt>
              <dd>{T.personas(v.blockSize)}</dd>
            </div>
            <div>
              <dt>{T.gratuito}</dt>
              <dd>{T.personas(v.freeTierLimit)}</dd>
            </div>
            <div>
              <dt>{T.regla}</dt>
              <dd>{ETIQUETA_DE_LA_REGLA[v.packAndPrepaidRule]}</dd>
            </div>
          </dl>
          <div className="acciones">
            <button type="button" className="boton boton--secundario" onClick={() => setEditando(true)} data-editar-tarifa>
              {T.editar}
            </button>
          </div>
        </>
      )}
      <h3>{T.historia}</h3>
      {anteriores.length === 0 ? (
        <p className="nota">{T.sinHistoria}</p>
      ) : (
        <ul className="lista-compacta" data-historia-de-la-tarifa>
          {anteriores.map((h) => (
            <li key={h.tariffVersionId}>
              {T.version(h.version)} · {dia(h.validFrom)}
              {h.validUntil ? ` a ${dia(h.validUntil)}` : ''} · {h.setBy.kind === 'SEED' ? T.semilla : (h.setBy.administratorName ?? 'Administración')} · {T.suscripciones(h.subscriptions)}
              {h.rationale ? <span className="nota"> · {h.rationale}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TablaDePrecios({ precios }: { precios: Precios }) {
  const T = K.tarifa;
  return (
    <div className="desplazable-x">
      <table className="tabla comercial-tabla comercial-tabla--tarifa">
        <thead>
          <tr>
            <th scope="col">{T.area}</th>
            <th scope="col">{T.mensual}</th>
            <th scope="col">{T.pack}</th>
            <th scope="col">{T.prepago}</th>
          </tr>
        </thead>
        <tbody>
          {AREAS_DE_SUSCRIPCION.map((a) => (
            <tr key={a}>
              <th scope="row">{ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION[a]}</th>
              <td data-etiqueta={T.mensual}>{pesos(precios[a].monthly)}</td>
              <td data-etiqueta={T.pack}>{pesos(precios[a].pack)}</td>
              <td data-etiqueta={T.prepago}>{pesos(precios[a].prepaid)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** El texto de un campo de pesos o de personas: solo cifras (los puntos de los miles se aceptan y se ignoran). */
const entero = (texto: string): number | null => {
  const limpio = texto.replace(/[.\s$]/g, '');
  return /^\d{1,7}$/.test(limpio) ? Number(limpio) : null;
};

function EditarTarifa({ vigente, alCancelar, alFijar, alCambiar }: { vigente: TarifasResponse['data']['current']; alCancelar: () => void; alFijar: (t: TarifasResponse['data']) => void; alCambiar: () => void }) {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const [precios, setPrecios] = useState<Record<string, string>>(() => Object.fromEntries(AREAS_DE_SUSCRIPCION.flatMap((a) => MODALIDADES.map((m) => [`${a}.${m}`, String(vigente.pricesPerPerson[a][m])]))));
  const [bloque, setBloque] = useState(String(vigente.blockSize));
  const [gratuito, setGratuito] = useState(String(vigente.freeTierLimit));
  const [regla, setRegla] = useState<ReglaDePackYPrepago>(vigente.packAndPrepaidRule);
  const [fundamento, setFundamento] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [clave] = useState(nuevaClaveAdministrativa);
  const T = K.tarifa;
  async function fijar(e: FormEvent) {
    e.preventDefault();
    if (!sesion?.token || enviando) return;
    const L = LIMITES_DE_LA_TARIFA;
    const leidos = Object.fromEntries(Object.entries(precios).map(([k, v]) => [k, entero(v)]));
    const b = entero(bloque);
    const g = entero(gratuito);
    const fuera = Object.values(leidos).some((n) => n === null || n < L.precioMinimo || n > L.precioMaximo) || b === null || b < L.bloqueMinimo || b > L.bloqueMaximo || g === null || g > L.gratuitoMaximo;
    if (fuera) return setError(T.fueraDeRango);
    const pricesPerPerson = Object.fromEntries(AREAS_DE_SUSCRIPCION.map((a) => [a, { monthly: leidos[`${a}.monthly`] as number, pack: leidos[`${a}.pack`] as number, prepaid: leidos[`${a}.prepaid`] as number }])) as Precios;
    // B4: el pack y el prepago son descuentos; la API lo vuelve a revisar con la misma regla.
    if (AREAS_DE_SUSCRIPCION.some((a) => pricesPerPerson[a].pack > pricesPerPerson[a].monthly || pricesPerPerson[a].prepaid > pricesPerPerson[a].monthly)) return setError(T.descuentoMayor);
    if (!fundamento.trim()) return setError(K.detalle.fundamentoRequerido);
    setEnviando(true);
    setError(null);
    const r = await apiAdministrativa.fijarTarifa(sesion.token, { pricesPerPerson, blockSize: b as number, freeTierLimit: g as number, packAndPrepaidRule: regla, expectedTariffVersionId: vigente.tariffVersionId, rationale: fundamento.trim() }, `${clave}-${vigente.version}`);
    setEnviando(false);
    if (r.ok) return alFijar(r.datos.data);
    if (revisar(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setError(T.cambio);
      return alCambiar();
    }
    const issues = r.tipo === 'API' ? r.issues.map((i) => i.code) : [];
    setError(
      issues.includes('SAME_TARIFF')
        ? T.mismaTarifa
        : issues.includes('PACK_ABOVE_MONTHLY') || issues.includes('PREPAID_ABOVE_MONTHLY')
          ? T.descuentoMayor
          : r.tipo === 'API' && r.codigo === 'RATIONALE_REQUIRED'
            ? K.detalle.fundamentoRequerido
            : COPY.noDisponible,
    );
  }
  return (
    <form className="editar-tarifa" onSubmit={(e) => void fijar(e)} noValidate data-editar-la-tarifa>
      <div className="desplazable-x">
        <table className="tabla comercial-tabla comercial-tabla--tarifa">
          <caption className="visualmente-oculto">{T.editar}</caption>
          <thead>
            <tr>
              <th scope="col">{T.area}</th>
              <th scope="col">{T.mensual}</th>
              <th scope="col">{T.pack}</th>
              <th scope="col">{T.prepago}</th>
            </tr>
          </thead>
          <tbody>
            {AREAS_DE_SUSCRIPCION.map((a) => (
              <tr key={a}>
                <th scope="row">{ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION[a]}</th>
                {MODALIDADES.map((m) => (
                  <td key={m}>
                    <label className="visualmente-oculto" htmlFor={`${id}-${a}-${m}`}>
                      {ETIQUETA_DE_ALCANCE[a]}, {m === 'monthly' ? T.mensual : m === 'pack' ? T.pack : T.prepago}
                    </label>
                    <input id={`${id}-${a}-${m}`} className="campo-de-pesos" inputMode="numeric" value={precios[`${a}.${m}`]} onChange={(e) => setPrecios((p) => ({ ...p, [`${a}.${m}`]: e.target.value }))} data-precio={`${a}.${m}`} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="editar-tarifa__campos">
        <div className="campo">
          <label htmlFor={`${id}-bloque`}>{T.bloque}</label>
          <p className="campo__ayuda">{T.bloqueAyuda}</p>
          <input id={`${id}-bloque`} inputMode="numeric" value={bloque} onChange={(e) => setBloque(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-gratuito`}>{T.gratuito}</label>
          <p className="campo__ayuda">{T.gratuitoAyuda}</p>
          <input id={`${id}-gratuito`} inputMode="numeric" value={gratuito} onChange={(e) => setGratuito(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-regla`}>{T.regla}</label>
          <p className="campo__ayuda">{T.reglaAyuda}</p>
          <select id={`${id}-regla`} value={regla} onChange={(e) => setRegla(e.target.value as ReglaDePackYPrepago)}>
            {REGLAS_DE_PACK_Y_PREPAGO.map((x) => (
              <option key={x} value={x}>
                {ETIQUETA_DE_LA_REGLA[x]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className={`campo${error ? ' campo--error' : ''}`}>
        <label htmlFor={`${id}-fundamento`}>{T.fundamento}</label>
        <p className="campo__ayuda">{K.detalle.fundamentoAyuda}</p>
        <textarea id={`${id}-fundamento`} value={fundamento} maxLength={500} rows={2} onChange={(e) => setFundamento(e.target.value)} aria-invalid={error ? true : undefined} />
      </div>
      <p className="campo__error" role="alert">
        {error ?? ''}
      </p>
      <div className="acciones">
        <button type="submit" className="boton boton--primario" disabled={enviando} aria-busy={enviando} data-fijar-tarifa>
          {enviando ? T.guardando : T.guardar}
        </button>
        <button type="button" className="boton boton--secundario" onClick={alCancelar} disabled={enviando}>
          {T.cancelarEdicion}
        </button>
      </div>
    </form>
  );
}
