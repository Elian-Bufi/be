'use client';

/**
 * DL-210 (pedido de Dirección del 2026-12-02) · «Pedidos para ser profesional», en el inicio de la consola, encima de la
 * lista de profesionales: las cuentas que pidieron entrar como profesional desde «¿Sos profesional?» (API-SPR-03).
 * - **Cada pedido** con el nombre profesional, el correo de la cuenta (lo ve solo Administración), el tipo, la matrícula, las
 *   áreas, el comentario y la fecha; si la cuenta no está operativa, se dice.
 * - **«Incorporar»** abre el formulario de «Incorporar un profesional» ya completo con lo pedido, para revisarlo y confirmar
 *   con «Dónde se verificó» (API-SPR-04, la misma incorporación de API-ADM-14). Al incorporar, se abre la ficha.
 * - **«No habilitar»** pide el motivo, que lee la persona en su cuenta (API-SPR-05).
 * - **Si el pedido cambió mientras tanto** (la persona lo corrigió, u otro administrador lo resolvió), la lista se vuelve a
 *   leer y se dice.
 * - Llegar por la navegación o por la tarjeta de «Lo que espera una acción» lleva la sección a la vista y el foco a su título.
 */
import {
  COPY,
  COPY_ADMINISTRACION,
  COPY_PEDIDOS_PARA_SER_PROFESIONAL as P,
  ETIQUETA_DE_ALCANCE,
  LARGO_MAXIMO_DEL_MOTIVO_DE_NO_HABILITAR,
  motivoDeNoHabilitar,
  type PedidoParaSerProfesionalAdministrativo,
} from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { BloqueDeEstado } from '../../components/estados';
import { Aviso } from '../../components/formulario';
import { Icono } from '../../components/icono';
import { abrirEnOtraPestana } from '../../lib/abrir-en-otra-pestana';
import { api } from '../../lib/api';
import { Retrato } from '../../components/retrato';
import { apiAdministrativa } from '../../lib/api-administrativa';
import { ICONO_DE_FALLA, motivoDeFalla, razonDeFalla, type MotivoDeFalla } from '../../lib/fallas';
import { diaSinElAnioEnCurso } from '../../lib/formato';
import { nuevaClaveAdministrativa, useAdministracion } from '../../lib/sesion-administrativa';
import { FormularioDeIncorporacion } from './incorporar';
import { alIrAPedidosProfesionales, avisarQueCambiaronLosPedidos, ID_DE_PEDIDOS_PROFESIONALES, llegoAPedidosProfesionales } from './secciones';

const I = COPY_ADMINISTRACION.incorporacion;
/** Los que se muestran de una vez: más que eso, la tarjeta dice «50+» y la lista avisa que hay más. */
const DE_A = 50;

type Estado =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'error'; readonly motivo: MotivoDeFalla }
  | { readonly tipo: 'listo'; readonly pedidos: readonly PedidoParaSerProfesionalAdministrativo[]; readonly hayMas: boolean };

/** Lo que se está haciendo con un pedido: incorporarlo o no habilitarlo. Uno a la vez. */
type Accion = { readonly pedidoId: string; readonly que: 'incorporar' | 'no-habilitar' } | null;

export function PedidosParaSerProfesional() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const [accion, setAccion] = useState<Accion>(null);
  const [aviso, setAviso] = useState<{ readonly tipo: 'info' | 'error'; readonly texto: string } | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const irAlLlegar = useRef(false);

  useEffect(() => {
    if (!token) return;
    let vigente = true;
    void apiAdministrativa.pedidosParaSerProfesional(token, { limit: DE_A }).then((r) => {
      if (!vigente) return;
      if (revisar(r)) return;
      if (!r.ok) return setEstado({ tipo: 'error', motivo: motivoDeFalla(r) });
      setEstado({ tipo: 'listo', pedidos: r.datos.data, hayMas: r.datos.page.hasMore });
    });
    return () => {
      vigente = false;
    };
  }, [token, revisar, vuelta]);

  const llevarALaVista = useCallback(() => {
    titulo.current?.scrollIntoView({ block: 'start' });
    titulo.current?.focus({ preventScroll: true });
  }, []);
  // Desde la navegación o la tarjeta: al llegar con la dirección, cuando ya está la lista; en la misma pantalla, en el momento.
  useEffect(() => {
    irAlLlegar.current = llegoAPedidosProfesionales();
    return alIrAPedidosProfesionales(llevarALaVista);
  }, [llevarALaVista]);
  useEffect(() => {
    if (estado.tipo === 'cargando' || !irAlLlegar.current) return;
    irAlLlegar.current = false;
    llevarALaVista();
  }, [estado.tipo, llevarALaVista]);

  // El foco, con teclado o lector de pantalla: al abrir «Incorporar», a su título (el botón que lo abrió deja de estar); al
  // cancelar, de vuelta al botón que lo abrió. «No habilitar» enfoca su campo solo.
  const volverA = useRef<string | null>(null);
  const botonDe = (a: NonNullable<Accion>) => `${id}-${a.pedidoId}-boton-${a.que}`;
  useEffect(() => {
    if (accion?.que === 'incorporar') {
      document.getElementById(`${id}-${accion.pedidoId}-incorporar`)?.focus();
    } else if (!accion && volverA.current) {
      document.getElementById(volverA.current)?.focus();
      volverA.current = null;
    }
  }, [accion, id]);

  const elegir = (a: NonNullable<Accion>) => {
    setAviso(null);
    volverA.current = null;
    setAccion(a);
  };
  const cancelar = (a: NonNullable<Accion>) => {
    volverA.current = botonDe(a);
    setAccion(null);
  };
  const releer = (texto: { tipo: 'info' | 'error'; texto: string }) => {
    volverA.current = null;
    setAccion(null);
    setAviso(texto);
    setVuelta((n) => n + 1);
    avisarQueCambiaronLosPedidos();
  };

  const pedidos = estado.tipo === 'listo' ? estado.pedidos : [];
  return (
    <section id={ID_DE_PEDIDOS_PROFESIONALES} className="pedidos-profesionales" aria-labelledby={`${id}-titulo`} aria-busy={estado.tipo === 'cargando'}>
      <h2 id={`${id}-titulo`} ref={titulo} tabIndex={-1}>
        {P.titulo}
      </h2>
      <p className="nota">{P.queEs}</p>
      {aviso ? (
        <Aviso tipo={aviso.tipo} enfocar>
          <p>{aviso.texto}</p>
        </Aviso>
      ) : null}
      {estado.tipo === 'cargando' ? <p className="nota">Cargando…</p> : null}
      {estado.tipo === 'error' ? (
        <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[estado.motivo]} titulo={`No pudimos cargar ${P.noLeida}`} onReintentar={() => setVuelta((n) => n + 1)} deQue={P.noLeida} rol="alert">
          {razonDeFalla(estado.motivo)}
        </BloqueDeEstado>
      ) : null}
      {estado.tipo === 'listo' && pedidos.length === 0 ? <p className="nota">{P.vacio}</p> : null}
      {pedidos.length > 0 ? (
        <ul className="pedidos-profesionales__lista">
          {pedidos.map((p) => (
            <li key={p.requestId} className="pedido-profesional">
              <article aria-labelledby={`${id}-${p.requestId}`}>
                <h3 id={`${id}-${p.requestId}`} className="pedido-profesional__nombre con-retrato">
                  {/* DL-219: su foto de perfil, si la subió. */}
                  <Retrato nombre={p.professionalName} tamano="medio" identidad={p.account.identityId} />
                  {p.professionalName}
                </h3>
                <dl className="datos pedido-profesional__datos">
                  <div>
                    <dt>{P.correo}</dt>
                    <dd>{p.account.email ?? P.sinCorreo}</dd>
                  </div>
                  <div>
                    <dt>{I.tipo}</dt>
                    <dd>{p.profileType === 'HEALTH_PROFESSIONAL' ? I.sanitario : I.noSanitario}</dd>
                  </div>
                  {p.license ? (
                    <div>
                      <dt>{I.matriculaNumero}</dt>
                      <dd>{COPY_ADMINISTRACION.nombreProfesional.matricula(p.license.number, p.license.jurisdiction)}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>{I.areas}</dt>
                    <dd>{p.scopes.map((a) => ETIQUETA_DE_ALCANCE[a]).join(', ')}</dd>
                  </div>
                  {p.comment ? (
                    <div>
                      <dt>{P.comentario}</dt>
                      <dd className="texto-con-renglones">{p.comment}</dd>
                    </div>
                  ) : null}
                  {/* DL-218: el certificado, opcional; lo ve solo Administración, en una pestaña nueva, y la lectura queda registrada. */}
                  <div>
                    <dt>{P.certificado}</dt>
                    <dd>{token ? <CertificadoDelPedido token={token} pedido={p} /> : null}</dd>
                  </div>
                </dl>
                <p className="nota">
                  {P.pedidoEl(diaSinElAnioEnCurso(p.createdAt))}
                  {p.account.accountState !== 'OPERATIVA' ? ` · ${COPY_ADMINISTRACION.cuentaEnPalabras[p.account.accountState]}` : ''}
                </p>
                {accion?.pedidoId === p.requestId ? null : (
                  <div className="acciones">
                    <button id={botonDe({ pedidoId: p.requestId, que: 'incorporar' })} type="button" className="boton boton--primario boton--compacto" onClick={() => elegir({ pedidoId: p.requestId, que: 'incorporar' })}>
                      {P.incorporar}
                      <span className="visualmente-oculto"> a {p.professionalName}</span>
                    </button>
                    <button id={botonDe({ pedidoId: p.requestId, que: 'no-habilitar' })} type="button" className="boton boton--secundario boton--compacto" onClick={() => elegir({ pedidoId: p.requestId, que: 'no-habilitar' })}>
                      {P.noHabilitar}
                      <span className="visualmente-oculto"> a {p.professionalName}</span>
                    </button>
                  </div>
                )}
                {accion?.pedidoId === p.requestId && accion.que === 'incorporar' ? (
                  <section className="panel incorporar-profesional" aria-labelledby={`${id}-${p.requestId}-incorporar`}>
                    <h4 id={`${id}-${p.requestId}-incorporar`} tabIndex={-1}>
                      {P.incorporarA(p.professionalName)}
                    </h4>
                    <p className="bajada">{P.incorporarQueEs}</p>
                    <FormularioDeIncorporacion pedido={p} alCancelar={() => cancelar(accion)} alCambiarElPedido={() => releer({ tipo: 'error', texto: P.yaResuelto })} />
                  </section>
                ) : null}
                {accion?.pedidoId === p.requestId && accion.que === 'no-habilitar' && token ? (
                  <NoHabilitar
                    token={token}
                    pedido={p}
                    alCancelar={() => cancelar(accion)}
                    alTerminar={() => releer({ tipo: 'info', texto: P.noHabilitado(p.professionalName) })}
                    alCambiarElPedido={() => releer({ tipo: 'error', texto: P.yaResuelto })}
                  />
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      ) : null}
      {estado.tipo === 'listo' && estado.hayMas ? <p className="nota">{P.hayMas(DE_A)}</p> : null}
    </section>
  );
}

/**
 * DL-218 · el certificado del pedido: qué es y cuánto pesa, y «Ver el certificado», que lo abre en una pestaña nueva con la
 * ruta firmada de API-SPR-07 (la lectura queda registrada). Sin certificado, o suprimido, se dice.
 */
function CertificadoDelPedido({ token, pedido }: { token: string; pedido: PedidoParaSerProfesionalAdministrativo }) {
  const { revisar } = useAdministracion();
  const [abriendo, setAbriendo] = useState(false);
  const [falla, setFalla] = useState(false);
  const c = pedido.certificate;
  if (!c || c.deleted) return <>{P.sinCertificado}</>;
  async function ver() {
    setAbriendo(true);
    setFalla(false);
    const ok = await abrirEnOtraPestana(async () => {
      const r = await apiAdministrativa.accesoAlCertificadoDelPedido(token, pedido.requestId);
      if (revisar(r)) return null;
      return r.ok ? api.urlDe(r.datos.data.path) : null;
    });
    setAbriendo(false);
    setFalla(!ok);
  }
  return (
    <span className="pedido-profesional__certificado">
      <span>{P.tipoDeCertificado(c.contentType ?? '', Math.max(1, Math.round((c.byteSize ?? 0) / 1024)))}</span>
      <button type="button" className="boton boton--secundario boton--compacto" onClick={() => void ver()} disabled={abriendo} aria-busy={abriendo} aria-describedby={`certificado-${pedido.requestId}-nota`}>
        <Icono nombre="abrir" tamano={18} />
        {abriendo ? P.abriendo : P.verCertificado}
        <span className="visualmente-oculto"> de {pedido.professionalName}</span>
      </button>
      <span id={`certificado-${pedido.requestId}-nota`} className="nota">
        {P.abreEnOtraPestana}
      </span>
      {falla ? (
        <span className="campo__error" role="alert">
          {P.certificadoNoDisponible}
        </span>
      ) : null}
    </span>
  );
}

/** «No habilitar»: el motivo, que lee la persona en su cuenta. Un intento, una clave de idempotencia. */
function NoHabilitar({
  token,
  pedido,
  alCancelar,
  alTerminar,
  alCambiarElPedido,
}: {
  token: string;
  pedido: PedidoParaSerProfesionalAdministrativo;
  alCancelar: () => void;
  alTerminar: () => void;
  alCambiarElPedido: () => void;
}) {
  const id = useId();
  const { revisar } = useAdministracion();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const clave = useRef<string | null>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    campo.current?.focus();
  }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setFalla(null);
    if (!motivoDeNoHabilitar(motivo)) {
      setError(P.motivoRequerido);
      campo.current?.focus();
      return;
    }
    setError(null);
    setEnviando(true);
    clave.current ??= nuevaClaveAdministrativa();
    const r = await apiAdministrativa.noHabilitarPedido(token, pedido.requestId, { reason: motivo }, clave.current);
    setEnviando(false);
    if (r.ok) {
      clave.current = null;
      return alTerminar();
    }
    if (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return setFalla(COPY.resultadoIncierto);
    clave.current = null;
    if (revisar(r)) return;
    if (r.codigo === 'VERSION_CONFLICT' || r.codigo === 'RESOURCE_NOT_FOUND') return alCambiarElPedido();
    if (r.codigo === 'VALIDATION_FAILED') {
      setError(P.motivoRequerido);
      return campo.current?.focus();
    }
    setFalla(COPY.noDisponible);
  }

  return (
    <form className="formulario panel pedido-profesional__no-habilitar" onSubmit={enviar} noValidate aria-labelledby={`${id}-titulo`}>
      <h4 id={`${id}-titulo`}>{P.noHabilitarA(pedido.professionalName)}</h4>
      {falla ? (
        <Aviso tipo="error" enfocar>
          <p>{falla}</p>
        </Aviso>
      ) : null}
      <div className={`campo${error ? ' campo--error' : ''}`}>
        <label htmlFor={`${id}-motivo`}>{P.motivo}</label>
        <p id={`${id}-motivo-ayuda`} className="campo__ayuda">
          {P.motivoAyuda}
        </p>
        <textarea
          ref={campo}
          id={`${id}-motivo`}
          rows={3}
          maxLength={LARGO_MAXIMO_DEL_MOTIVO_DE_NO_HABILITAR}
          value={motivo}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-motivo-ayuda ${id}-motivo-error` : `${id}-motivo-ayuda`}
          onChange={(ev) => {
            clave.current = null;
            setError(null);
            setMotivo(ev.target.value);
          }}
        />
        {error ? (
          <p id={`${id}-motivo-error`} className="campo__error">
            {error}
          </p>
        ) : null}
      </div>
      <div className="acciones">
        <button type="submit" className="boton boton--peligro" disabled={enviando} aria-busy={enviando}>
          {enviando ? P.guardando : P.confirmarNoHabilitar}
        </button>
        <button type="button" className="boton boton--secundario" onClick={alCancelar} disabled={enviando}>
          {P.cancelar}
        </button>
      </div>
    </form>
  );
}
