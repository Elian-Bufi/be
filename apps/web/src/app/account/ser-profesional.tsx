'use client';

/**
 * DL-210 (pedido de Dirección del 2026-12-02) · «¿Sos profesional?» en la cuenta: una cuenta que no es profesional pide
 * entrar como profesional (API-SPR-01) y ve cómo está su pedido (API-SPR-02). Elián creó una cuenta nueva y no tuvo cómo
 * pedirlo dentro de BE: el canal de ayuda todavía no está publicado.
 * - **Lo mismo que «Incorporar un profesional»:** los mismos campos, los mismos rótulos y la misma regla antes de enviar
 *   (`evaluarPedidoParaSerProfesional`, que usa la de la incorporación): cada problema va a su campo y al resumen.
 * - **El estado, en una línea:** «Pedido enviado el 2 dic · Administración lo está revisando», «Habilitado» o «No se
 *   habilitó: <motivo>». Pendiente, se puede corregir (el pedido corregido reemplaza al que se vio); no habilitado, se
 *   vuelve a pedir con lo anterior ya cargado.
 * - **Al quedar habilitada,** el espacio profesional se ve sin volver a entrar: el website lee la capacidad de la cuenta en
 *   cada pantalla (API-ACC-05). La sección lo dice, y la cuenta se vuelve a leer (`alHabilitarse`) para que aparezca el
 *   enlace de «Estado de la cuenta» (uno solo: la sección no lo repite).
 * - **Un intento, una clave de idempotencia:** el reintento de un resultado incierto la reusa; editar algo la renueva.
 * - **El foco:** al abrir el formulario, a su título; al cancelarlo, de vuelta al botón que lo abrió.
 * - Una cuenta que ya es profesional (incorporada de otra forma) no ve la sección.
 */
import {
  ALCANCES,
  COPY,
  COPY_ADMINISTRACION,
  COPY_SER_PROFESIONAL as S,
  datosDelPedidoParaElFormulario,
  ETIQUETA_DE_ALCANCE,
  evaluarPedidoParaSerProfesional,
  LARGO_MAXIMO_DEL_COMENTARIO_DEL_PEDIDO,
  type Alcance,
  type MiPedidoParaSerProfesionalResponse,
  type PedidoParaSerProfesional,
  type PedirSerProfesionalRequest,
  type ValidationIssue,
} from '@be/domain';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ErrorConReintento } from '../../components/estados';
import { Aviso, Campo, ResumenDeErrores } from '../../components/formulario';
import { api, nuevaClaveDeIdempotencia, type Resultado } from '../../lib/api';
import { diaSinElAnioEnCurso } from '../../lib/formato';

const I = COPY_ADMINISTRACION.incorporacion;

type Lectura = { tipo: 'cargando' } | { tipo: 'error' } | { tipo: 'listo'; datos: MiPedidoParaSerProfesionalResponse['data'] };

/** Cada issue de la regla o de la API, en su campo del formulario. */
export const CAMPO_DEL_PEDIDO = (i: ValidationIssue): string => {
  if (i.path.startsWith('license.number') || i.path === 'license') return 'spr-matricula-numero';
  if (i.path.startsWith('license.jurisdiction')) return 'spr-matricula-jurisdiccion';
  if (i.path === 'scopes') return 'spr-areas';
  if (i.path === 'comment') return 'spr-comentario';
  return 'spr-nombre';
};

export function SerProfesional({ token, alPerderSesion, alHabilitarse }: { token: string; alPerderSesion: (r: Resultado<unknown>) => boolean; alHabilitarse: () => void }) {
  const id = useId();
  const [lectura, setLectura] = useState<Lectura>({ tipo: 'cargando' });
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState<{ readonly tipo: 'info' | 'error'; readonly texto: string } | null>(null);
  const [releyendo, setReleyendo] = useState(false);
  const habilitadaAntes = useRef<boolean | null>(null);
  // Al cancelar el formulario, el foco vuelve al botón que lo abrió (ese botón no está mientras el formulario está abierto).
  const volverA = useRef<string | null>(null);

  const leer = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setLectura({ tipo: 'cargando' });
      const r = await api.miPedidoParaSerProfesional(token);
      if (alPerderSesion(r)) return null;
      if (!r.ok) {
        if (!silencioso) setLectura({ tipo: 'error' });
        return null;
      }
      setLectura({ tipo: 'listo', datos: r.datos.data });
      return r.datos.data;
    },
    [token, alPerderSesion],
  );
  useEffect(() => {
    void leer();
  }, [leer]);

  // Si la cuenta pasa a profesional mientras la página está abierta, la cuenta se vuelve a leer (aparece el espacio profesional).
  useEffect(() => {
    if (lectura.tipo !== 'listo') return;
    const ahora = lectura.datos.isProfessional;
    if (habilitadaAntes.current === false && ahora) alHabilitarse();
    habilitadaAntes.current = ahora;
  }, [lectura, alHabilitarse]);

  useEffect(() => {
    if (abierto || !volverA.current) return;
    document.getElementById(volverA.current)?.focus();
    volverA.current = null;
  }, [abierto]);

  // Mientras se lee, nada: a una cuenta profesional la sección no se le muestra, y no tiene que aparecer y desaparecer.
  if (lectura.tipo === 'cargando') return null;
  if (lectura.tipo === 'error') {
    return (
      <section className="seccion" aria-labelledby={`${id}-titulo`}>
        <h2 id={`${id}-titulo`}>{S.titulo}</h2>
        <ErrorConReintento mensaje={`No pudimos cargar ${S.noLeido}.`} onReintentar={() => void leer()} />
      </section>
    );
  }

  const { isProfessional, request: pedido } = lectura.datos;
  // Una profesional sin pedido habilitado (incorporada por el correo, o de antes) ya tiene su enlace en «Estado de la
  // cuenta»; salvo que haya algo que decirle (se enteró al enviar). Una administrativa no llega acá: no abre una sesión
  // común (sesion.service, ADMINISTRATIVA → 401).
  if (isProfessional && pedido?.state !== 'ENABLED' && !aviso) return null;

  const abrir = (desde: string) => {
    setAviso(null);
    volverA.current = desde;
    setAbierto(true);
  };
  /** Cierra el formulario sin devolver el foco al botón: lo toma el aviso que se muestra. */
  const cerrarConAviso = (nuevo: { readonly tipo: 'info' | 'error'; readonly texto: string }) => {
    volverA.current = null;
    setAbierto(false);
    setAviso(nuevo);
  };

  async function verSiSeResolvio() {
    setReleyendo(true);
    setAviso(null);
    const datos = await leer(true);
    setReleyendo(false);
    // Si la lectura falla, se dice: si no, el botón se reactiva y parece que no hizo nada.
    if (!datos) setAviso({ tipo: 'error', texto: S.noSePudoVer });
    else if (datos.request?.state === 'PENDING') setAviso({ tipo: 'info', texto: S.sigueEnRevision });
  }

  return (
    <section id="ser-profesional" className="seccion ser-profesional" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`}>{isProfessional ? S.tituloHabilitado : S.titulo}</h2>
      {aviso ? (
        <Aviso tipo={aviso.tipo} enfocar>
          <p>{aviso.texto}</p>
        </Aviso>
      ) : null}

      {/* Habilitada: solo el estado. El enlace al espacio profesional ya está en «Estado de la cuenta», justo arriba. */}
      {pedido?.state === 'ENABLED' ? (
        <>
          <p className="ser-profesional__estado">
            <span className="insignia insignia--si">{S.habilitado}</span> {S.habilitadoDetalle(diaSinElAnioEnCurso(pedido.resolvedAt ?? pedido.createdAt))}
          </p>
          <p>{S.espacioListo}</p>
        </>
      ) : null}

      {!isProfessional && pedido?.state === 'PENDING' && !abierto ? (
        <>
          <p className="ser-profesional__estado" role="status">
            {S.pendiente(diaSinElAnioEnCurso(pedido.createdAt))}
          </p>
          <LoQuePediste pedido={pedido} />
          <div className="acciones">
            <button type="button" className="boton boton--secundario" onClick={() => void verSiSeResolvio()} disabled={releyendo} aria-busy={releyendo}>
              {S.verSiSeResolvio}
            </button>
            <button id={`${id}-corregir`} type="button" className="boton boton--enlace" onClick={() => abrir(`${id}-corregir`)}>
              {S.corregir}
            </button>
          </div>
        </>
      ) : null}

      {!isProfessional && pedido?.state === 'NOT_ENABLED' && !abierto ? (
        <>
          <p className="ser-profesional__estado">
            <strong>{S.noHabilitado(pedido.reason ?? '')}</strong>
          </p>
          <p className="nota">{S.noHabilitadoEl(diaSinElAnioEnCurso(pedido.resolvedAt ?? pedido.createdAt))}</p>
          <LoQuePediste pedido={pedido} />
          <div className="acciones">
            <button id={`${id}-volver`} type="button" className="boton boton--primario" onClick={() => abrir(`${id}-volver`)}>
              {S.volverAPedir}
            </button>
          </div>
        </>
      ) : null}

      {!isProfessional && pedido === null && !abierto ? (
        <>
          <p>{S.queEs}</p>
          <div className="acciones">
            <button id={`${id}-abrir`} type="button" className="boton boton--secundario" onClick={() => abrir(`${id}-abrir`)}>
              {S.abrir}
            </button>
          </div>
        </>
      ) : null}

      {abierto && !isProfessional ? (
        <FormularioDelPedido
          token={token}
          anterior={pedido}
          alPerderSesion={alPerderSesion}
          alCancelar={() => setAbierto(false)}
          alEnviar={(texto, enviado) => {
            // Lo que devolvió la API es el estado: no depende de otra lectura que podría fallar.
            setLectura((l) => (l.tipo === 'listo' ? { tipo: 'listo', datos: { ...l.datos, request: enviado } } : l));
            cerrarConAviso({ tipo: 'info', texto });
          }}
          alCambiarMientrasTanto={async () => {
            cerrarConAviso({ tipo: 'error', texto: S.cambioMientrasTanto });
            await leer(true);
          }}
          alSerYaProfesional={async () => {
            // Administración la incorporó mientras tanto: se dice, se vuelve a leer y aparece el espacio profesional.
            cerrarConAviso({ tipo: 'info', texto: S.yaEsProfesional });
            if (!(await leer(true))) alHabilitarse();
          }}
        />
      ) : null}
    </section>
  );
}

/** Lo que pidió la cuenta, para que lo vea antes de corregirlo o de volver a pedirlo. */
function LoQuePediste({ pedido }: { pedido: PedidoParaSerProfesional }) {
  return (
    <details className="ser-profesional__lo-pedido">
      <summary>{S.loQuePediste}</summary>
      <dl className="datos">
        <div>
          <dt>{I.nombre}</dt>
          <dd>{pedido.professionalName}</dd>
        </div>
        <div>
          <dt>{I.tipo}</dt>
          <dd>{pedido.profileType === 'HEALTH_PROFESSIONAL' ? I.sanitario : I.noSanitario}</dd>
        </div>
        {pedido.license ? (
          <div>
            <dt>{I.matriculaNumero}</dt>
            <dd>{COPY_ADMINISTRACION.nombreProfesional.matricula(pedido.license.number, pedido.license.jurisdiction)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{S.areasPedidas}</dt>
          <dd>{pedido.scopes.map((a) => ETIQUETA_DE_ALCANCE[a]).join(', ')}</dd>
        </div>
        <div>
          <dt>{S.comentario}</dt>
          <dd className="texto-con-renglones">{pedido.comment ?? S.sinComentario}</dd>
        </div>
      </dl>
    </details>
  );
}

/**
 * El formulario del pedido: vacío la primera vez; con lo pedido para corregirlo (reemplaza al abierto que se vio) o para
 * volver a pedirlo después de un «No se habilitó».
 */
function FormularioDelPedido({
  token,
  anterior,
  alPerderSesion,
  alCancelar,
  alEnviar,
  alCambiarMientrasTanto,
  alSerYaProfesional,
}: {
  token: string;
  anterior: PedidoParaSerProfesional | null;
  alPerderSesion: (r: Resultado<unknown>) => boolean;
  alCancelar: () => void;
  alEnviar: (texto: string, enviado: PedidoParaSerProfesional) => void;
  alCambiarMientrasTanto: () => Promise<void>;
  alSerYaProfesional: () => Promise<void>;
}) {
  const id = useId();
  const titulo = useRef<HTMLHeadingElement>(null);
  // Al abrir, el foco va al título del formulario: el botón que lo abrió ya no está.
  useEffect(() => {
    titulo.current?.focus();
  }, []);
  const inicial = anterior ? datosDelPedidoParaElFormulario(anterior) : null;
  const corrige = anterior?.state === 'PENDING' ? anterior.requestId : null;
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [sanitario, setSanitario] = useState(inicial?.sanitario ?? true);
  const [numero, setNumero] = useState(inicial?.numero ?? '');
  const [jurisdiccion, setJurisdiccion] = useState(inicial?.jurisdiccion ?? '');
  const [areas, setAreas] = useState<readonly Alcance[]>(inicial?.areas ?? []);
  const [comentario, setComentario] = useState(anterior?.comment ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [falla, setFalla] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [intento, setIntento] = useState(0);
  const clave = useRef<string | null>(null);

  /** Editar lo escrito es otro intento: la clave anterior se descarta. */
  const editar = <T,>(fijar: (v: T) => void) => (v: T) => {
    clave.current = null;
    fijar(v);
  };

  const cuerpo = (): PedirSerProfesionalRequest => ({
    professionalName: nombre,
    profileType: sanitario ? 'HEALTH_PROFESSIONAL' : 'NON_HEALTH_PROFESSIONAL',
    license: sanitario ? { number: numero, jurisdiction: jurisdiccion } : null,
    scopes: [...areas],
    comment: comentario.trim() ? comentario : null,
    replacesRequestId: corrige,
  });

  function mostrar(issues: readonly ValidationIssue[]) {
    const porCampo: Record<string, string> = {};
    for (const i of issues) {
      const texto = S.problema[i.code] ?? I.problema[i.code] ?? COPY.noDisponible;
      // Lo de la cuenta (administrativa, por ejemplo) no es de ningún campo: va al aviso del formulario.
      if (i.path === '(account)') setFalla(texto);
      else porCampo[CAMPO_DEL_PEDIDO(i)] ??= texto;
    }
    setErrores(porCampo);
    setIntento((n) => n + 1);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setFalla(null);
    const evaluado = evaluarPedidoParaSerProfesional(cuerpo());
    if (!evaluado.ok) return mostrar(evaluado.issues);
    setErrores({});
    setIntento((n) => n + 1);
    setEnviando(true);
    clave.current ??= nuevaClaveDeIdempotencia();
    const r = await api.pedirSerProfesional(token, cuerpo(), clave.current);
    setEnviando(false);
    if (r.ok) {
      clave.current = null;
      return alEnviar(corrige ? S.corregido : S.enviado, r.datos.data);
    }
    // Sin respuesta (o una que no se reconoce): no se sabe si llegó. El reintento usa la misma clave.
    if (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return setFalla(COPY.resultadoIncierto);
    clave.current = null;
    if (alPerderSesion(r)) return;
    if (r.codigo === 'VERSION_CONFLICT') return alCambiarMientrasTanto();
    if (r.codigo === 'INVALID_STATE_TRANSITION') return alSerYaProfesional();
    if (r.codigo === 'RATE_LIMITED') return setFalla(COPY.demasiadosIntentos);
    if (r.codigo === 'VALIDATION_FAILED' && r.issues.length > 0) return mostrar(r.issues);
    setFalla(COPY.noDisponible);
  }

  const lista = Object.entries(errores).map(([campo, texto]) => ({ id: campo, texto }));
  return (
    <form className="formulario ser-profesional__formulario" onSubmit={enviar} noValidate aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`} ref={titulo} tabIndex={-1}>
        {corrige ? S.corregir : anterior ? S.volverAPedir : S.abrir}
      </h3>
      <p className="bajada">{S.queEs}</p>
      <ResumenDeErrores titulo={COPY.resumenDeErrores(lista.length)} errores={lista} intento={intento} />
      {falla ? (
        <Aviso tipo="error" enfocar>
          <p>{falla}</p>
        </Aviso>
      ) : null}
      <Campo id="spr-nombre" etiqueta={I.nombre} ayuda={S.nombreAyuda} autoComplete="name" maxLength={80} value={nombre} onChange={(ev) => editar(setNombre)(ev.target.value)} error={errores['spr-nombre']} required />
      <fieldset className="campo">
        <legend>{I.tipo}</legend>
        <label className="opcion">
          <input type="radio" name="spr-tipo" checked={sanitario} onChange={() => editar(setSanitario)(true)} /> {I.sanitario}
        </label>
        <label className="opcion">
          <input type="radio" name="spr-tipo" checked={!sanitario} onChange={() => editar(setSanitario)(false)} /> {I.noSanitario}
        </label>
      </fieldset>
      {sanitario ? (
        <>
          <Campo id="spr-matricula-numero" etiqueta={I.matriculaNumero} ayuda={I.matriculaNumeroAyuda} autoComplete="off" maxLength={60} value={numero} onChange={(ev) => editar(setNumero)(ev.target.value)} error={errores['spr-matricula-numero']} required />
          <Campo id="spr-matricula-jurisdiccion" etiqueta={I.matriculaJurisdiccion} autoComplete="off" maxLength={100} value={jurisdiccion} onChange={(ev) => editar(setJurisdiccion)(ev.target.value)} error={errores['spr-matricula-jurisdiccion']} required />
        </>
      ) : null}
      <fieldset className="campo" id="spr-areas" aria-describedby={errores['spr-areas'] ? 'spr-areas-error' : undefined}>
        <legend>{S.areas}</legend>
        {ALCANCES.map((a) => (
          <label key={a} className="opcion">
            <input type="checkbox" checked={areas.includes(a)} onChange={(ev) => editar(setAreas)(ev.target.checked ? [...areas, a] : areas.filter((x) => x !== a))} /> {ETIQUETA_DE_ALCANCE[a]}
          </label>
        ))}
        {errores['spr-areas'] ? (
          <p className="campo__error" id="spr-areas-error">
            {errores['spr-areas']}
          </p>
        ) : null}
      </fieldset>
      <div className={`campo${errores['spr-comentario'] ? ' campo--error' : ''}`}>
        <label htmlFor="spr-comentario">{S.comentario}</label>
        <p id="spr-comentario-ayuda" className="campo__ayuda">
          {S.comentarioAyuda}
        </p>
        <textarea
          id="spr-comentario"
          rows={3}
          maxLength={LARGO_MAXIMO_DEL_COMENTARIO_DEL_PEDIDO}
          value={comentario}
          aria-invalid={errores['spr-comentario'] ? true : undefined}
          aria-describedby={errores['spr-comentario'] ? 'spr-comentario-ayuda spr-comentario-error' : 'spr-comentario-ayuda'}
          onChange={(ev) => editar(setComentario)(ev.target.value)}
        />
        {errores['spr-comentario'] ? (
          <p id="spr-comentario-error" className="campo__error">
            {errores['spr-comentario']}
          </p>
        ) : null}
      </div>
      <div className="acciones">
        <button type="submit" className="boton boton--primario" disabled={enviando} aria-busy={enviando}>
          {enviando ? S.enviando : corrige ? S.guardarCorreccion : S.enviar}
        </button>
        <button type="button" className="boton boton--secundario" onClick={alCancelar} disabled={enviando}>
          {S.cancelar}
        </button>
      </div>
    </form>
  );
}
