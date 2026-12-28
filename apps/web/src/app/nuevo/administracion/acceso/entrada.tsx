'use client';

/**
 * La entrada a Administración: el correo y la contraseña de la cuenta administrativa. El rechazo es neutral, no dice si el correo existe
 * ni si la cuenta administra. Si la sesión se había cerrado sola, dice por qué.
 */
import { COPY, COPY_ADMINISTRACION } from '@be/domain';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { useAdministracion, type MotivoDeSalida } from '../../../../lib/sesion-administrativa';
import { Falla } from '../../piezas/falla';
import { CampoDeAcceso } from './campo-de-acceso';

const E = COPY_ADMINISTRACION.entrada;
/** Por qué se está acá. Lo que es una falla se ve como una falla. */
const POR_QUE: Readonly<Record<MotivoDeSalida, { readonly dice: string; readonly esFalla: boolean }>> = {
  vencida: { dice: E.sesionVencida, esFalla: false },
  plazo: { dice: E.plazoVencido, esFalla: false },
  cerrada: { dice: E.sesionCerrada, esFalla: false },
  intentos: { dice: E.cerradaPorIntentos, esFalla: true },
  'sin-conexion': { dice: E.sinConexion, esFalla: true },
  'no-configurada': { dice: E.noConfigurada, esFalla: true },
};

export function Entrada() {
  const { guardar, motivo } = useAdministracion();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [errores, setErrores] = useState<{ readonly correo?: string; readonly contrasena?: string }>({});
  const [falla, setFalla] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const elCorreo = useRef<HTMLInputElement>(null);
  const laContrasena = useRef<HTMLInputElement>(null);
  // Con teclado de verdad se empieza a escribir; en un teléfono taparía media pantalla antes de leerla.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) elCorreo.current?.focus();
  }, []);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setFalla(null);
    const faltan = { ...(correo.trim() ? {} : { correo: E.faltaCorreo }), ...(contrasena ? {} : { contrasena: E.faltaContrasena }) };
    setErrores(faltan);
    if (faltan.correo || faltan.contrasena) return (faltan.correo ? elCorreo : laContrasena).current?.focus();
    setEnviando(true);
    const r = await apiAdministrativa.iniciarSesion(correo.trim(), contrasena);
    setEnviando(false);
    if (r.ok) return guardar(r.datos);
    const codigo = r.tipo === 'RED' ? null : r.codigo;
    setFalla(
      codigo === null
        ? COPY.loginSinConexion
        : ['INVALID_CREDENTIALS', 'INVALID_REQUEST', 'UNKNOWN_FIELD'].includes(codigo)
          ? E.credencialesInvalidas
          : codigo === 'RATE_LIMITED'
            ? COPY_ADMINISTRACION.segundoFactor.demasiadosIntentos
            : codigo === 'ADMINISTRATION_NOT_AVAILABLE'
              ? E.noConfigurada
              : COPY.noDisponible,
    );
  }

  const porQue = motivo && !falla ? POR_QUE[motivo] : null;
  return (
    <section className="be-admin-entrada">
      <h1>{E.titulo}</h1>
      <p className="be-nota">{E.queEs}</p>
      {falla || porQue?.esFalla ? <Falla texto={falla ?? porQue?.dice ?? ''} /> : porQue ? <p className="be-aparte">{porQue.dice}</p> : null}
      <form className="be-formulario" onSubmit={entrar} noValidate>
        <CampoDeAcceso que="correo" etiqueta={E.correo} valor={correo} alCambiar={setCorreo} error={errores.correo} enviando={enviando} referencia={elCorreo} />
        <CampoDeAcceso que="contrasena" etiqueta={E.contrasena} valor={contrasena} alCambiar={setContrasena} error={errores.contrasena} enviando={enviando} referencia={laContrasena} />
        <button type="submit" className="be-boton" aria-disabled={enviando || undefined} aria-busy={enviando}>
          {enviando ? E.entrando : E.continuar}
        </button>
      </form>
    </section>
  );
}
