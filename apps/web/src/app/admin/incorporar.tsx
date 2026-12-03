'use client';

/**
 * UF-04 de WP-USO-FINAL (DL-169; UF-D6 y UF-D8) · incorporar a un profesional real (API-ADM-14) desde la lista de la
 * consola. La persona creó su cuenta con su nombre y pidió entrar como profesional; Administración verificó la matrícula o
 * la formación fuera de BE, y acá la incorpora con su nombre profesional, su tipo, su matrícula si es de la salud, las
 * áreas y dónde se verificó.
 * - **Antes de enviar,** la misma regla que la API (`evaluarIncorporacion`): cada problema va a su campo y al resumen.
 * - **Un intento, una clave de idempotencia:** el doble clic o el reintento de un resultado incierto reusan la misma.
 * - **Al incorporar,** se abre la ficha del profesional.
 * - **Desde la navegación** («Incorporar un profesional», `/admin#incorporar`): el formulario se abre solo y el foco va a su
 *   título, llegue desde otra pantalla o desde la misma lista.
 * - **Desde un pedido** (DL-210, «Pedidos para ser profesional»): el mismo formulario (`FormularioDeIncorporacion`), ya
 *   completo con lo que pidió la cuenta para revisarlo, sin el correo (es el de la cuenta del pedido), y con «Dónde se
 *   verificó». Va por API-SPR-04, que usa la misma incorporación y deja el pedido resuelto.
 */
import {
  ALCANCES,
  COPY,
  COPY_ADMINISTRACION,
  COPY_PEDIDOS_PARA_SER_PROFESIONAL,
  datosDelPedidoParaElFormulario,
  ETIQUETA_DE_ALCANCE,
  evaluarIncorporacion,
  evaluarIncorporacionDesdePedido,
  LARGO_MAXIMO_DEL_FUNDAMENTO,
  type Alcance,
  type IncorporarDesdePedidoRequest,
  type IncorporarProfesionalRequest,
  type PedidoParaSerProfesionalAdministrativo,
  type ValidationIssue,
} from '@be/domain';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Aviso, Campo, ResumenDeErrores } from '../../components/formulario';
import { apiAdministrativa } from '../../lib/api-administrativa';
import { nuevaClaveAdministrativa, useAdministracion } from '../../lib/sesion-administrativa';
import { alPedirIncorporar, ID_DE_INCORPORAR, tomarElPedidoDeIncorporar } from './secciones';

const I = COPY_ADMINISTRACION.incorporacion;
const P = COPY_PEDIDOS_PARA_SER_PROFESIONAL;

/**
 * Cada issue de la regla o de la API, en su campo del formulario (el final del id: el comienzo es el de cada formulario,
 * `useId`, porque pueden estar abiertos dos a la vez, el de la cabecera y el de un pedido).
 */
const CAMPO_DEL_ISSUE = (i: ValidationIssue): string => {
  if (i.path.startsWith('license.number')) return 'matricula-numero';
  if (i.path.startsWith('license.jurisdiction')) return 'matricula-jurisdiccion';
  if (i.path === 'license') return 'matricula-numero';
  if (i.path === 'professionalName') return 'nombre';
  if (i.path === 'scopes') return 'areas';
  if (i.path === 'rationale') return 'fundamento';
  return 'correo';
};

export function IncorporarProfesional() {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  // Cuántas veces lo pidió la navegación: si ya estaba abierto, el foco vuelve a su título igual.
  const [pedidos, setPedidos] = useState(0);

  // La navegación pide abrirlo: al llegar con `#incorporar` o, ya en la lista, con su aviso.
  useEffect(() => {
    const abrir = () => {
      setAbierto(true);
      setPedidos((n) => n + 1);
    };
    if (tomarElPedidoDeIncorporar()) abrir();
    return alPedirIncorporar(abrir);
  }, []);
  useEffect(() => {
    if (!abierto || pedidos === 0) return;
    titulo.current?.scrollIntoView({ block: 'start' });
    titulo.current?.focus({ preventScroll: true });
  }, [abierto, pedidos]);

  if (!abierto) {
    return (
      <button id={ID_DE_INCORPORAR} type="button" className="boton boton--primario boton--compacto" onClick={() => setAbierto(true)}>
        {I.abrir}
      </button>
    );
  }

  return (
    <section id={ID_DE_INCORPORAR} className="panel incorporar-profesional" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} ref={titulo} tabIndex={-1}>
        {I.titulo}
      </h2>
      <p className="bajada">{I.queEs}</p>
      <FormularioDeIncorporacion pedido={null} alCancelar={() => setAbierto(false)} />
    </section>
  );
}

/**
 * El formulario de la incorporación. Sin pedido, por el correo de la cuenta (API-ADM-14). Con un pedido (DL-210), con lo
 * que pidió la cuenta ya cargado y sin el correo, que se muestra: es el de la cuenta del pedido (API-SPR-04). Si el pedido
 * cambió mientras tanto (la persona lo corrigió, u otro administrador lo resolvió), `alCambiarElPedido`.
 */
export function FormularioDeIncorporacion({
  pedido,
  alCancelar,
  alCambiarElPedido,
}: {
  pedido: PedidoParaSerProfesionalAdministrativo | null;
  alCancelar: () => void;
  alCambiarElPedido?: () => void;
}) {
  const router = useRouter();
  const { sesion, revisar } = useAdministracion();
  const base = useId();
  /** El id de un campo de este formulario. */
  const de = (campo: string): string => `${base}-${campo}`;
  const inicial = pedido ? datosDelPedidoParaElFormulario(pedido) : null;
  const [correo, setCorreo] = useState('');
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [sanitario, setSanitario] = useState(inicial?.sanitario ?? true);
  const [numero, setNumero] = useState(inicial?.numero ?? '');
  const [jurisdiccion, setJurisdiccion] = useState(inicial?.jurisdiccion ?? '');
  const [areas, setAreas] = useState<readonly Alcance[]>(inicial?.areas ?? []);
  const [fundamento, setFundamento] = useState('');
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

  const revisado = (): IncorporarDesdePedidoRequest => ({
    professionalName: nombre,
    profileType: sanitario ? 'HEALTH_PROFESSIONAL' : 'NON_HEALTH_PROFESSIONAL',
    license: sanitario ? { number: numero, jurisdiction: jurisdiccion } : null,
    scopes: [...areas],
    rationale: fundamento,
  });
  const porCorreo = (): IncorporarProfesionalRequest => ({ email: correo, ...revisado() });

  function mostrar(issues: readonly ValidationIssue[]) {
    const porCampo: Record<string, string> = {};
    for (const i of issues) {
      // Desde un pedido no hay campo del correo: lo de la cuenta (sintética, administrativa, ya profesional) va al aviso.
      if (pedido && CAMPO_DEL_ISSUE(i) === 'correo') {
        setFalla(I.problema[i.code] ?? COPY.noDisponible);
        continue;
      }
      porCampo[CAMPO_DEL_ISSUE(i)] ??= I.problema[i.code] ?? COPY.noDisponible;
    }
    setErrores(porCampo);
    setIntento((n) => n + 1);
  }

  async function incorporar(e: FormEvent) {
    e.preventDefault();
    if (enviando || !sesion) return;
    setFalla(null);
    const evaluada = pedido ? evaluarIncorporacionDesdePedido(revisado()) : evaluarIncorporacion(porCorreo());
    if (!evaluada.ok) return mostrar(evaluada.issues);
    // RP-19: este envío también cuenta; si no, el resumen quedaría con lo del anterior tachado.
    setErrores({});
    setIntento((n) => n + 1);
    setEnviando(true);
    clave.current ??= nuevaClaveAdministrativa();
    const r = pedido
      ? await apiAdministrativa.incorporarDesdePedido(sesion.token, pedido.requestId, revisado(), clave.current)
      : await apiAdministrativa.incorporarProfesional(sesion.token, porCorreo(), clave.current);
    setEnviando(false);
    if (r.ok) {
      clave.current = null;
      router.push(`/admin/professional?id=${encodeURIComponent(r.datos.data.professional.professionalId)}`);
      return;
    }
    // Sin respuesta (o una que no se reconoce): no se sabe si se incorporó. El reintento usa la misma clave.
    if (r.tipo === 'RED' || r.codigo === 'RESPUESTA_NO_RECONOCIDA') return setFalla(COPY.resultadoIncierto);
    clave.current = null;
    if (revisar(r)) return;
    if (r.codigo === 'VALIDATION_FAILED' && r.issues.length > 0) return mostrar(r.issues);
    if (pedido && (r.codigo === 'VERSION_CONFLICT' || r.codigo === 'RESOURCE_NOT_FOUND')) {
      setFalla(P.yaResuelto);
      alCambiarElPedido?.();
      return;
    }
    if (r.codigo === 'RESOURCE_NOT_FOUND') {
      setErrores({ correo: I.sinCuenta });
      setIntento((n) => n + 1);
      return;
    }
    setFalla(COPY.noDisponible);
  }

  const lista = Object.entries(errores).map(([campo, texto]) => ({ id: de(campo), texto }));
  return (
    <form className="formulario" onSubmit={incorporar} noValidate>
      <ResumenDeErrores titulo={COPY.resumenDeErrores(lista.length)} errores={lista} intento={intento} />
      {falla ? (
        <Aviso tipo="error" enfocar>
          <p>{falla}</p>
        </Aviso>
      ) : null}
      {pedido ? (
        <dl className="datos">
          <div>
            <dt>{I.correo}</dt>
            <dd>{pedido.account.email ?? P.sinCorreo}</dd>
          </div>
        </dl>
      ) : (
        <Campo id={de('correo')} etiqueta={I.correo} ayuda={I.correoAyuda} type="email" autoComplete="off" value={correo} onChange={(ev) => editar(setCorreo)(ev.target.value)} error={errores.correo} required />
      )}
      <Campo id={de('nombre')} etiqueta={I.nombre} ayuda={I.nombreAyuda} autoComplete="off" maxLength={80} value={nombre} onChange={(ev) => editar(setNombre)(ev.target.value)} error={errores.nombre} required />
      <fieldset className="campo">
        <legend>{I.tipo}</legend>
        <label className="opcion">
          <input type="radio" name={de('tipo')} checked={sanitario} onChange={() => editar(setSanitario)(true)} /> {I.sanitario}
        </label>
        <label className="opcion">
          <input type="radio" name={de('tipo')} checked={!sanitario} onChange={() => editar(setSanitario)(false)} /> {I.noSanitario}
        </label>
      </fieldset>
      {sanitario ? (
        <>
          <Campo id={de('matricula-numero')} etiqueta={I.matriculaNumero} ayuda={I.matriculaNumeroAyuda} autoComplete="off" maxLength={60} value={numero} onChange={(ev) => editar(setNumero)(ev.target.value)} error={errores['matricula-numero']} required />
          <Campo id={de('matricula-jurisdiccion')} etiqueta={I.matriculaJurisdiccion} autoComplete="off" maxLength={100} value={jurisdiccion} onChange={(ev) => editar(setJurisdiccion)(ev.target.value)} error={errores['matricula-jurisdiccion']} required />
        </>
      ) : null}
      <fieldset className="campo" id={de('areas')} aria-describedby={errores.areas ? de('areas-error') : undefined}>
        <legend>{I.areas}</legend>
        {ALCANCES.map((a) => (
          <label key={a} className="opcion">
            <input type="checkbox" checked={areas.includes(a)} onChange={(ev) => editar(setAreas)(ev.target.checked ? [...areas, a] : areas.filter((x) => x !== a))} /> {ETIQUETA_DE_ALCANCE[a]}
          </label>
        ))}
        {errores.areas ? (
          <p className="campo__error" id={de('areas-error')}>
            {errores.areas}
          </p>
        ) : null}
      </fieldset>
      <div className={`campo${errores.fundamento ? ' campo--error' : ''}`}>
        <label htmlFor={de('fundamento')}>{I.fundamento}</label>
        <p id={de('fundamento-ayuda')} className="campo__ayuda">
          {I.fundamentoAyuda}
        </p>
        <textarea
          id={de('fundamento')}
          rows={3}
          maxLength={LARGO_MAXIMO_DEL_FUNDAMENTO}
          value={fundamento}
          aria-invalid={errores.fundamento ? true : undefined}
          aria-describedby={errores.fundamento ? `${de('fundamento-ayuda')} ${de('fundamento-error')}` : de('fundamento-ayuda')}
          onChange={(ev) => editar(setFundamento)(ev.target.value)}
        />
        {errores.fundamento ? (
          <p id={de('fundamento-error')} className="campo__error">
            {errores.fundamento}
          </p>
        ) : null}
      </div>
      <div className="acciones">
        <button type="submit" className="boton boton--primario" disabled={enviando} aria-busy={enviando}>
          {enviando ? I.incorporando : I.incorporar}
        </button>
        <button type="button" className="boton boton--secundario" onClick={alCancelar} disabled={enviando}>
          {I.cancelar}
        </button>
      </div>
    </form>
  );
}
