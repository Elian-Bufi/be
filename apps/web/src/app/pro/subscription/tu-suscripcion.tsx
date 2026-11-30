'use client';

/**
 * WP-SUSCRIPCIONES (DL-206) · «Tu suscripción» del profesional (API-SUS-01 a 05):
 * - **Tu plan:** el gratuito (hasta 3 personas activas, todas las áreas, sin vencimiento) o la suscripción, con su estado
 *   en un chip, lo que cotizó y sus cobros. Pasarse de lo contratado no corta nada: se dice y Administración lo ve.
 * - **Elegir un plan:** las áreas (las tres son el pack completo), las personas de a bloques y la periodicidad (mensual o
 *   prepago cada 3, 6 o 12 meses), con el total por período y su desglose a la vista. La pantalla cotiza con la misma
 *   función que la API (`cotizar`), que igual vuelve a cotizar: nunca se le cree un monto al navegador.
 * - **Pagar con Mercado Pago:** el código QR del enlace (dibujado acá: el enlace no pasa por un servicio externo), el
 *   enlace para abrirlo y «Ya pagué, ver el estado». Al volver de Mercado Pago (`?volver=1`), se consulta solo.
 * - **La baja:** un botón, una confirmación en la página y listo (el «botón de baja»). No pide motivos.
 * - Siempre dice que es modo prueba y, sin Mercado Pago configurado, que el pago es simulado.
 */
import {
  AREAS_DE_SUSCRIPCION,
  COPY,
  COPY_SUSCRIPCIONES as C,
  cotizar,
  ESTADO_DE_COBRO_EN_PALABRAS,
  ETIQUETA_DE_LA_MODALIDAD,
  ETIQUETA_DE_LA_PERIODICIDAD,
  ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION,
  nombreDelPlan,
  PERIODICIDADES,
  personasEnPalabras,
  personasPorEncima,
  personasQueAlcanzan,
  pesos,
  precioEnPalabras,
  QUIEN_CANCELA_EN_PALABRAS,
  tarifaDeLaApi,
  type Alcance,
  type MiSuscripcionResponse,
  type Periodicidad,
  type Suscripcion,
  type TarifaVigenteResponse,
} from '@be/domain';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CodigoQr } from '../../../components/codigo-qr';
import { AvisoDeModoPrueba, ChipDeEstado } from '../../../components/estado-de-suscripcion';
import { Cargando, ErrorConReintento } from '../../../components/estados';
import { EncabezadoConAyuda } from '../../../components/explicacion-a-pedido';
import { Aviso } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../../lib/api';
import { dia } from '../../../lib/formato';
import { useSesionRequerida } from '../../../lib/sesion-requerida';

type Datos = { readonly tarifa: TarifaVigenteResponse['data']; readonly mia: MiSuscripcionResponse['data']; readonly pagos: MiSuscripcionResponse['payments'] };
type Estado = { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly texto: string | null } | ({ readonly tipo: 'listo' } & Datos);

/** Un enlace relativo (el del pago simulado sin el origen del website) se completa con el de esta página, para el QR. */
const absoluto = (url: string) => (/^https?:\/\//.test(url) ? url : `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`);

export function TuSuscripcion() {
  const id = useId();
  const ruta = usePathname();
  const { token, sesionPerdida } = useSesionRequerida(ruta);
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);
  const [aviso, setAviso] = useState<{ tipo: 'info' | 'error' | 'exito'; texto: string } | null>(null);
  const [consultando, setConsultando] = useState(false);
  // M6: cada baja o descarte renueva la clave de idempotencia de «Elegir un plan» (el mismo plan otra vez es otro pedido).
  const [renovacion, setRenovacion] = useState(0);
  const yaVolvio = useRef(false);

  const leer = useCallback(async () => {
    if (!token) return null;
    const [t, m] = await Promise.all([api.tarifaDeSuscripcion(token), api.miSuscripcion(token)]);
    if (!t.ok) return sesionPerdida(t) ? null : setEstado({ tipo: 'falla', texto: t.tipo === 'API' && t.status === 403 ? C.soloProfesionales : t.tipo === 'API' && t.codigo === 'PAYMENTS_NOT_AVAILABLE' ? C.noConfigurado : null });
    if (!m.ok) return sesionPerdida(m) ? null : setEstado({ tipo: 'falla', texto: null });
    setEstado({ tipo: 'listo', tarifa: t.datos.data, mia: m.datos.data, pagos: m.datos.payments });
    return m.datos.data;
  }, [token, sesionPerdida]);

  useEffect(() => {
    void leer();
  }, [leer, vuelta]);

  /** «Ya pagué, ver el estado»: BE le pregunta a Mercado Pago (API-SUS-04) y se vuelve a leer todo. */
  const consultar = useCallback(async () => {
    if (!token || consultando) return;
    setConsultando(true);
    setAviso(null);
    const r = await api.sincronizarMiSuscripcion(token);
    setConsultando(false);
    if (!r.ok) {
      if (sesionPerdida(r)) return;
      setAviso({ tipo: 'error', texto: r.tipo === 'API' && r.codigo === 'DEPENDENCY_UNAVAILABLE' ? C.proveedorCaido : r.tipo === 'API' && r.codigo === 'PAYMENT_PROVIDER_REJECTED' ? C.consultaRechazada : COPY.noDisponible });
      return;
    }
    setAviso(r.datos.data.state === 'ACTIVE' ? { tipo: 'exito', texto: C.pagoConfirmado } : r.datos.data.state === 'PENDING' ? { tipo: 'info', texto: C.sigueSinPago } : null);
    void leer();
  }, [token, consultando, sesionPerdida, leer]);

  // Al volver de Mercado Pago (la back_url lleva `?volver=1`), se consulta solo una vez y se limpia la dirección.
  useEffect(() => {
    if (estado.tipo !== 'listo' || yaVolvio.current) return;
    yaVolvio.current = true;
    if (new URLSearchParams(window.location.search).get('volver') === '1') {
      window.history.replaceState(null, '', window.location.pathname);
      if (estado.mia.subscription?.state === 'PENDING') void consultar();
    }
  }, [estado, consultar]);

  if (!token || estado.tipo === 'cargando') return <Cargando />;
  if (estado.tipo === 'falla') {
    return (
      <>
        <h1>{C.titulo}</h1>
        {estado.texto ? <p>{estado.texto}</p> : <ErrorConReintento onReintentar={() => setVuelta((n) => n + 1)} />}
      </>
    );
  }

  const { tarifa, mia, pagos } = estado;
  const s = mia.subscription;
  const conPlan = s !== null && (s.state === 'ACTIVE' || s.state === 'PAUSED');
  const pendiente = s?.state === 'PENDING' ? s : null;
  // SUS-D21: dada de baja, con lo pagado todavía por delante: no se renueva, y hasta esa fecha sigue lo contratado.
  const pagadaPorDelante = s !== null && (s.state === 'CANCELLED' || s.state === 'EXPIRED') && s.paidUntil !== null && new Date(s.paidUntil).getTime() > Date.now() ? s : null;
  return (
    <div className="tu-suscripcion" data-tu-suscripcion>
      <h1>{C.titulo}</h1>
      <p className="bajada">{C.bajada}</p>
      <AvisoDeModoPrueba pagos={pagos} />
      <p className="nota" role="status" aria-live="polite">
        {aviso && aviso.tipo !== 'error' ? aviso.texto : ''}
      </p>
      {aviso?.tipo === 'error' ? (
        <Aviso tipo="error">
          <p>{aviso.texto}</p>
        </Aviso>
      ) : null}

      <section className="panel tu-suscripcion__plan" aria-labelledby={`${id}-plan`} data-tu-plan>
        <EncabezadoConAyuda nivel={2} id={`${id}-plan`} titulo={C.tuPlan} nombre="Cómo funciona la suscripción" como="div" ayuda={<p>{C.ayuda}</p>} />
        {conPlan && s ? <PlanVigente s={s} activas={mia.activePeople} /> : pagadaPorDelante ? <PlanPagadoHasta s={pagadaPorDelante} activas={mia.activePeople} /> : <PlanGratuito mia={mia} />}
        {pendiente ? <PagoPendiente s={pendiente} consultando={consultando} onConsultar={() => void consultar()} /> : null}
        {s && (conPlan || pendiente) ? (
          <DarDeBaja
            token={token}
            pendiente={pendiente !== null}
            onHecha={(texto) => {
              setAviso({ tipo: 'exito', texto });
              setRenovacion((n) => n + 1);
              setVuelta((n) => n + 1);
            }}
            onFalla={(texto, releer) => {
              setAviso({ tipo: 'error', texto });
              if (releer) setVuelta((n) => n + 1);
            }}
            sesionPerdida={sesionPerdida}
          />
        ) : null}
        {s && !conPlan && !pendiente && s.cancelledAt && s.cancelledBy ? <p className="nota">{C.cancelada(dia(s.cancelledAt), QUIEN_CANCELA_EN_PALABRAS[s.cancelledBy])}</p> : null}
        {mia.payments.length > 0 ? <Cobros cobros={mia.payments} /> : null}
      </section>

      {conPlan ? null : (
        <ElegirUnPlan
          token={token}
          tarifa={tarifa}
          activas={mia.activePeople}
          hayPendiente={pendiente !== null}
          renovacion={renovacion}
          onCreada={() => {
            setAviso(null);
            setVuelta((n) => n + 1);
          }}
          onFalla={(texto, releer) => {
            setAviso({ tipo: 'error', texto });
            if (releer) setVuelta((n) => n + 1);
          }}
          sesionPerdida={sesionPerdida}
        />
      )}
    </div>
  );
}

function PlanGratuito({ mia }: { mia: MiSuscripcionResponse['data'] }) {
  const encima = personasPorEncima(mia.freeTier.limit, mia.activePeople);
  return (
    <div className="tu-suscripcion__gratuito" data-plan-gratuito>
      <p className="tu-suscripcion__nombre">
        <span className="chip-de-estado chip-de-estado--gratuito">
          <Icono nombre="acceso" tamano={15} />
          Plan gratuito
        </span>
      </p>
      <p>{C.gratuito(mia.freeTier.limit)}</p>
      <p className="nota">{C.gratuitoAyuda}</p>
      <p>{C.personasActivas(mia.activePeople)}</p>
      {encima > 0 ? <p className="nota nota--con-icono" data-excede-el-gratuito><Icono nombre="info" tamano={18} />{C.porEncimaDelGratuito(encima, mia.freeTier.limit)}</p> : null}
    </div>
  );
}

function PlanVigente({ s, activas }: { s: Suscripcion; activas: number }) {
  const encima = personasPorEncima(s.people, activas);
  return (
    <div className="tu-suscripcion__vigente" data-plan-vigente>
      <p className="tu-suscripcion__nombre">
        <ChipDeEstado estado={s.state} />
        <strong>{nombreDelPlan(s)}</strong>
      </p>
      <p className="tu-suscripcion__total">{precioEnPalabras(s.amountPerPeriod, s.monthsPerCharge)}</p>
      <Desglose lineas={s.breakdown} personas={s.people} />
      <p className="nota">
        {s.activatedAt ? C.desde(dia(s.activatedAt)) : C.creada(dia(s.createdAt))}
        {s.nextChargeAt ? ` ${C.proximoCobro(dia(s.nextChargeAt))}` : ''}
      </p>
      <p>{C.personasActivas(activas)}</p>
      {encima > 0 ? <p className="nota nota--con-icono"><Icono nombre="info" tamano={18} />{C.porEncimaDeLoContratado(encima)}</p> : null}
    </div>
  );
}

/** SUS-D21: la baja no cortó lo pagado: lo contratado sigue hasta esa fecha y no se renueva. */
function PlanPagadoHasta({ s, activas }: { s: Suscripcion; activas: number }) {
  const encima = personasPorEncima(s.people, activas);
  return (
    <div className="tu-suscripcion__vigente" data-plan-pagado-hasta>
      <p className="tu-suscripcion__nombre">
        <ChipDeEstado estado={s.state} />
        <strong>{nombreDelPlan(s)}</strong>
      </p>
      <p data-pagada-hasta>{C.pagadaHasta(dia(s.paidUntil as string))}</p>
      <p className="nota">{C.pagadaHastaAyuda}</p>
      <p>{C.personasActivas(activas)}</p>
      {encima > 0 ? <p className="nota nota--con-icono"><Icono nombre="info" tamano={18} />{C.porEncimaDeLoContratado(encima)}</p> : null}
    </div>
  );
}

function Desglose({ lineas, personas }: { lineas: Suscripcion['breakdown']; personas: number }) {
  return (
    <ul className="desglose-de-la-suscripcion" aria-label={C.desglose} data-desglose>
      {lineas.map((l) => (
        <li key={l.scope}>{C.lineaDelDesglose(ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION[l.scope], ETIQUETA_DE_LA_MODALIDAD[l.modality], pesos(l.pricePerPerson), personas, pesos(l.subtotalPerMonth))}</li>
      ))}
    </ul>
  );
}

function PagoPendiente({ s, consultando, onConsultar }: { s: Suscripcion; consultando: boolean; onConsultar: () => void }) {
  const [enlace, setEnlace] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    setEnlace(s.paymentUrl ? absoluto(s.paymentUrl) : null);
  }, [s.paymentUrl]);
  return (
    <div className="pago-pendiente" data-pago-pendiente>
      <p className="tu-suscripcion__nombre">
        <ChipDeEstado estado={s.state} />
        <strong>{nombreDelPlan(s)}</strong>
      </p>
      <p className="tu-suscripcion__total">{precioEnPalabras(s.amountPerPeriod, s.monthsPerCharge)}</p>
      <p>{C.pagarAyuda}</p>
      {enlace ? (
        <div className="pago-pendiente__qr">
          <CodigoQr texto={enlace} etiqueta={C.codigoQr} tamano={208} />
          <div className="pago-pendiente__acciones">
            {/* El checkout de Mercado Pago (o el simulado) se abre en otra pestaña: esta sigue con la sesión y el QR. */}
            <button type="button" className="boton boton--primario" onClick={() => window.open(enlace, '_blank', 'noopener,noreferrer')} data-abrir-el-pago>
              <Icono nombre="abrir" tamano={18} />
              {C.abrirEnlace}
            </button>
            <button
              type="button"
              className="boton boton--discreto"
              onClick={() =>
                void navigator.clipboard?.writeText(enlace).then(
                  () => setCopiado(true),
                  () => setCopiado(false),
                )
              }
            >
              <Icono nombre="duplicar" tamano={18} />
              {C.copiarEnlace}
            </button>
            <p className="nota" role="status">
              {copiado ? C.enlaceCopiado : ''}
            </p>
            <button type="button" className="boton boton--secundario" onClick={onConsultar} disabled={consultando} aria-busy={consultando} data-ya-pague>
              <Icono nombre="actualizar" tamano={18} />
              {consultando ? C.consultando : C.yaPague}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DarDeBaja({
  token,
  pendiente,
  onHecha,
  onFalla,
  sesionPerdida,
}: {
  token: string;
  pendiente: boolean;
  onHecha: (texto: string) => void;
  onFalla: (texto: string, releer: boolean) => void;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  async function darDeBaja() {
    setEnviando(true);
    const r = await api.darDeBajaMiSuscripcion(token);
    setEnviando(false);
    setConfirmando(false);
    if (r.ok) return onHecha(pendiente ? C.pagoDescartado : C.bajaHecha);
    if (sesionPerdida(r)) return;
    const codigo = r.tipo === 'API' ? r.codigo : null;
    // M2: el pago que se quería descartar ya se hizo: la suscripción quedó activa y se vuelve a leer.
    if (codigo === 'SUBSCRIPTION_ALREADY_ACTIVE') return onFalla(C.yaSePago, true);
    // B5: una baja que no se hizo nunca dice «no se cobró nada»: la suscripción sigue y puede cobrar.
    onFalla(codigo === 'DEPENDENCY_UNAVAILABLE' ? C.bajaSinRespuesta : codigo === 'PAYMENT_PROVIDER_REJECTED' ? C.bajaRechazada : COPY.noDisponible, false);
  }
  return (
    <div className="tu-suscripcion__baja" data-baja>
      {confirmando ? (
        <Aviso tipo="info" enfocar>
          <p className="aviso__titulo">{pendiente ? C.confirmarDescarte : C.confirmarBaja}</p>
          <p>{pendiente ? C.confirmarDescarteAyuda : C.confirmarBajaAyuda}</p>
          <div className="acciones">
            <button type="button" className="boton boton--peligro" onClick={() => void darDeBaja()} disabled={enviando} data-confirmar-baja>
              {enviando ? C.dandoDeBaja : pendiente ? C.siDescartar : C.siDarDeBaja}
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => setConfirmando(false)} disabled={enviando}>
              {C.noDarDeBaja}
            </button>
          </div>
        </Aviso>
      ) : (
        <button type="button" className="boton boton--discreto" onClick={() => setConfirmando(true)} data-dar-de-baja>
          {pendiente ? C.cancelarPendiente : C.cancelar}
        </button>
      )}
    </div>
  );
}

function Cobros({ cobros }: { cobros: MiSuscripcionResponse['data']['payments'] }) {
  return (
    <div className="tu-suscripcion__cobros" data-cobros>
      <h3>{C.cobros}</h3>
      <table className="tabla tabla--cobros">
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Monto</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          {cobros.map((c) => (
            <tr key={c.paymentId}>
              <td data-etiqueta="Fecha">{dia(c.occurredAt ?? c.registeredAt)}</td>
              <td data-etiqueta="Monto">{pesos(c.amount)}</td>
              <td data-etiqueta="Estado">
                <span className={`chip-de-estado chip-de-estado--cobro-${c.state.toLowerCase()}`}>{ESTADO_DE_COBRO_EN_PALABRAS[c.state]}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ElegirUnPlan({
  token,
  tarifa,
  activas,
  hayPendiente,
  renovacion,
  onCreada,
  onFalla,
  sesionPerdida,
}: {
  token: string;
  tarifa: TarifaVigenteResponse['data'];
  activas: number;
  hayPendiente: boolean;
  renovacion: number;
  onCreada: () => void;
  onFalla: (texto: string, releer: boolean) => void;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
}) {
  const id = useId();
  const t = useMemo(() => tarifaDeLaApi(tarifa.tariff), [tarifa.tariff]);
  const bloque = t.tamanoDelBloque;
  const sugeridas = personasQueAlcanzan(activas, bloque);
  const [areas, setAreas] = useState<readonly Alcance[]>(['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']);
  const [personas, setPersonas] = useState(sugeridas);
  const [periodicidad, setPeriodicidad] = useState<Periodicidad>('MONTHLY');
  const [enviando, setEnviando] = useState(false);
  const [clave, setClave] = useState(nuevaClaveDeIdempotencia);
  const cotizacion = cotizar(t, { areas, personas, periodicidad });
  const totalDe = (p: Periodicidad) => {
    const r = cotizar(t, { areas, personas, periodicidad: p });
    return r.ok ? r.cotizacion.totalPorPeriodo : null;
  };
  // Cambiar algo es otro pedido: otra clave de idempotencia. También después de cada baja o descarte (M6): el mismo plan,
  // elegido otra vez, no puede devolver la respuesta guardada del alta anterior.
  useEffect(() => setClave(nuevaClaveDeIdempotencia()), [areas, personas, periodicidad, renovacion]);

  function cambiarArea(a: Alcance, marcada: boolean) {
    setAreas((l) => AREAS_DE_SUSCRIPCION.filter((x) => (x === a ? marcada : l.includes(x))));
  }

  async function pagar() {
    if (!cotizacion.ok || enviando) return;
    setEnviando(true);
    const r = await api.suscribirse(token, { tariffVersionId: tarifa.tariff.tariffVersionId, scopes: [...cotizacion.cotizacion.areas], people: personas, period: periodicidad }, clave);
    setEnviando(false);
    if (r.ok) {
      // M6: un alta hecha no se repite con la misma clave; la próxima elección es otro pedido.
      setClave(nuevaClaveDeIdempotencia());
      return onCreada();
    }
    if (sesionPerdida(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') return onFalla(C.tarifaCambio, true);
    if (r.tipo === 'API' && r.codigo === 'SUBSCRIPTION_ALREADY_ACTIVE') return onFalla(hayPendiente ? C.yaSePago : C.yaTenesUna, true);
    if (r.tipo === 'API' && r.codigo === 'DEPENDENCY_UNAVAILABLE') return onFalla(C.proveedorCaido, false);
    if (r.tipo === 'API' && r.codigo === 'PAYMENT_PROVIDER_REJECTED') return onFalla(C.proveedorRechazo, false);
    if (r.tipo === 'API' && r.codigo === 'PAYMENTS_NOT_AVAILABLE') return onFalla(C.noConfigurado, false);
    if (r.tipo === 'API' && r.issues.some((i) => i.code === 'PAYER_EMAIL_REQUIRED')) return onFalla(C.sinCorreo, false);
    onFalla(COPY.noDisponible, false);
  }

  return (
    <section className="panel elegir-un-plan" aria-labelledby={`${id}-titulo`} data-elegir-un-plan>
      <EncabezadoConAyuda
        nivel={2}
        id={`${id}-titulo`}
        titulo={hayPendiente ? C.cambiarDePlan : C.elegir}
        nombre="Cómo se calcula el precio"
        como="div"
        ayuda={
          <>
            <p>{C.ayuda}</p>
            <p>{C.prepagoAyuda}</p>
          </>
        }
      />
      <p className="nota">{C.elegirAyuda}</p>
      <div className="elegir-un-plan__opciones">
        <fieldset className="elegir-un-plan__grupo" data-areas>
          <legend>{C.areas}</legend>
          {AREAS_DE_SUSCRIPCION.map((a) => (
            <label key={a} className="elegir-un-plan__casilla">
              <input type="checkbox" checked={areas.includes(a)} onChange={(e) => cambiarArea(a, e.target.checked)} data-area={a} />
              {ETIQUETA_DEL_AREA_EN_LA_SUSCRIPCION[a]}
            </label>
          ))}
          <p className="nota">{cotizacion.ok && cotizacion.cotizacion.esPack ? `${C.pack}: ${C.packAyuda}` : C.packAyuda}</p>
        </fieldset>
        <fieldset className="elegir-un-plan__grupo" data-personas>
          <legend>{C.personas}</legend>
          <div className="selector-de-personas">
            <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setPersonas((n) => Math.max(bloque, n - bloque))} disabled={personas <= bloque} aria-label={C.menosPersonas}>
              −
            </button>
            <output className="selector-de-personas__cantidad" aria-live="polite" data-cantidad-de-personas>
              {personasEnPalabras(personas)}
            </output>
            <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setPersonas((n) => n + bloque)} aria-label={C.masPersonas} data-mas-personas>
              +
            </button>
          </div>
          <p className="nota">{C.personasAyuda(bloque)}</p>
          <p className="nota">{C.personasActivas(activas)} {C.sugerencia(sugeridas)}</p>
        </fieldset>
        <fieldset className="elegir-un-plan__grupo" data-periodicidad>
          <legend>{C.periodicidad}</legend>
          {PERIODICIDADES.map((p) => {
            const total = totalDe(p);
            return (
              <label key={p} className="elegir-un-plan__opcion">
                <input type="radio" name={`${id}-periodicidad`} value={p} checked={periodicidad === p} onChange={() => setPeriodicidad(p)} data-periodicidad={p} />
                <span>
                  {ETIQUETA_DE_LA_PERIODICIDAD[p]}
                  {total !== null ? <span className="nota"> · {pesos(total)}</span> : null}
                </span>
              </label>
            );
          })}
          <p className="nota">{C.prepagoAyuda}</p>
        </fieldset>
      </div>
      <div className="elegir-un-plan__total" aria-live="polite" data-total>
        {cotizacion.ok ? (
          <>
            <p className="elegir-un-plan__monto">
              <span className="nota">{C.total}</span> <strong>{C.totalPorPeriodo(pesos(cotizacion.cotizacion.totalPorPeriodo), cotizacion.cotizacion.meses)}</strong>
            </p>
            <p className="nota">
              {C.porPersona(pesos(cotizacion.cotizacion.precioPorPersonaPorMes))}
              {cotizacion.cotizacion.meses > 1 ? ` · ${C.equivaleA(pesos(cotizacion.cotizacion.totalPorMes))}` : ''}
            </p>
            <Desglose
              personas={personas}
              lineas={cotizacion.cotizacion.porArea.map((l) => ({ scope: l.area, modality: l.modalidad, pricePerPerson: l.precioPorPersona, subtotalPerMonth: l.subtotalPorMes }))}
            />
          </>
        ) : (
          <p className="nota">{areas.length === 0 ? C.sinAreas : COPY.noDisponible}</p>
        )}
      </div>
      <div className="acciones">
        <button type="button" className="boton boton--primario" onClick={() => void pagar()} disabled={!cotizacion.ok || enviando} aria-busy={enviando} data-pagar>
          {enviando ? C.pagando : C.pagar}
        </button>
      </div>
    </section>
  );
}
