'use client';

/**
 * PROTO-10-ACC-01 — crear cuenta. A1, A2 y la declaración de mayoría de edad (08 §24.7 a; DL-138) son tres actos
 * separados: cada uno con etiqueta propia, versión y casilla propia, nunca premarcada (10-B02:128-155). A3 NO forma parte
 * del registro (10-B02:137-141).
 * PROTO-10-ACC-02 — después del alta no hay auto-login (10-B02:170-194).
 * DL-138: «Continuar con Google» arriba del formulario, si el build tiene el client ID. El alta con Google sí abre la
 * sesión (la API la devuelve con la cuenta), y se guarda igual que la del login.
 * DL-169 (WP-USO-FINAL UF-01): «Nombre y apellido» es obligatorio y va arriba del correo. Sin él el formulario no se envía
 * y el campo dice qué falta; la cuenta nace con su nombre. Si la API lo rechaza (422), el error vuelve al campo.
 * UF-08: el aviso de prueba sale del ambiente (`AVISOS_DE_PRUEBA_VISIBLES`); sin él, el formulario no lo nombra.
 */
import {
  AVISOS_DE_PRUEBA,
  COPY_PARA_QUE_VENIS,
  PARA_QUE_VENIS,
  type ParaQueVenis as ParaQueVenisABe,
  ISSUE_DE_MAYORIA_DE_EDAD,
  MENSAJE_DE_CAMPO,
  identificadorLocalValido,
  normalizarIdentificadorLocal,
  problemaDeCredencialLocal,
  type IniciarSesionResponse,
} from '@be/domain';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { AccesoConGoogle } from '../../components/acceso-con-google';
import { ActosDelAlta, erroresDeLosActos, idDelActo, NINGUN_ACTO_MARCADO, type ActoDelAlta, type ActosMarcados } from '../../components/actos-del-alta';
import { CampoDeContrasena } from '../../components/campo-de-contrasena';
import { Aviso, Campo, ResumenDeErrores } from '../../components/formulario';
import { CampoDeNombreYApellido } from '../../components/nombre-y-apellido';
import { AVISOS_DE_PRUEBA_VISIBLES } from '../../lib/ambiente';
import { api, nuevaClaveDeIdempotencia } from '../../lib/api';
import { COPY } from '../../lib/copy';
import { buscarDestinoAlEntrar } from '../../lib/inicio';
import { Icono } from '../../components/icono';
import { PAGINA_DEL_PEDIDO } from '../../lib/copy';
import { errorDelNombre, mensajeDelNombreEn } from '../../lib/nombre-y-apellido';
import { useRutasDeLaEntrada } from '../../lib/rutas-de-la-entrada';
import { useSesion } from '../../lib/sesion';

type Campos = 'nombre' | 'correo' | 'contrasena' | ActoDelAlta;
type Errores = Partial<Record<Campos, string>>;
type Estado =
  | { tipo: 'editando' }
  | { tipo: 'enviando' }
  | { tipo: 'creada' }
  | { tipo: 'no-disponible' }
  | { tipo: 'incierto' }
  | { tipo: 'error'; mensaje: string };

const ACTOS: ReadonlySet<Campos> = new Set<Campos>(['a1', 'a2', 'mayoria']);

/** En el orden en que se ven: el nombre, el correo, la contraseña y los actos (así los enumera el resumen). */
function validar(nombre: string, correo: string, contrasena: string, actos: ActosMarcados): Errores {
  const errores: Errores = {};
  const delNombre = errorDelNombre(nombre);
  if (delNombre) errores.nombre = delNombre;
  if (!identificadorLocalValido(normalizarIdentificadorLocal(correo))) errores.correo = MENSAJE_DE_CAMPO.INVALID_LOCAL_IDENTIFIER;
  const problema = problemaDeCredencialLocal(contrasena);
  if (problema) errores.contrasena = MENSAJE_DE_CAMPO[problema];
  return { ...errores, ...erroresDeLosActos(actos) };
}

/**
 * DL-218 (Dirección, 2026-12-03) · «¿Para qué venís a BE?», arriba de todo (también de «Continuar con Google»): llevar su
 * seguimiento o acompañar a personas como profesional. Nace marcada la primera, que es la de casi todos, así el alta de
 * siempre no cambia. La cuenta que se crea es la misma (una persona, DL-024): con la segunda, después del alta se sigue al
 * pedido para ser profesional (`/account/professional`), directo con Google y al iniciar sesión con correo.
 */
function ParaQueVenis({ valor, alCambiar }: { valor: ParaQueVenisABe; alCambiar: (v: ParaQueVenisABe) => void }) {
  return (
    <fieldset className="casillas-grandes casillas-grandes--dos para-que-venis">
      <legend>{COPY_PARA_QUE_VENIS.pregunta}</legend>
      <div className="casillas-grandes__lista">
        {PARA_QUE_VENIS.map((opcion) => (
          <label key={opcion} className={`casilla-grande casilla-grande--opcion${valor === opcion ? ' casilla-grande--marcada' : ''}`}>
            <input type="radio" name="para-que-venis" value={opcion} checked={valor === opcion} onChange={() => alCambiar(opcion)} />
            <span className="casilla-grande__icono" aria-hidden="true">
              <Icono nombre={opcion === 'SEGUIMIENTO' ? 'seguimiento' : 'asesorados'} tamano={24} />
            </span>
            <span className="casilla-grande__texto">
              <span className="casilla-grande__nombre">{COPY_PARA_QUE_VENIS[opcion]}</span>
              <span className="casilla-grande__ayuda">{COPY_PARA_QUE_VENIS[`${opcion}_AYUDA`]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FormularioDeRegistro() {
  const router = useRouter();
  const rutas = useRutasDeLaEntrada();
  const { guardar } = useSesion();
  const [paraQue, setParaQue] = useState<ParaQueVenisABe>('SEGUIMIENTO');
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [actos, setActos] = useState<ActosMarcados>(NINGUN_ACTO_MARCADO);
  const [errores, setErrores] = useState<Errores>({});
  const [estado, setEstado] = useState<Estado>({ tipo: 'editando' });
  const [intento, setIntento] = useState(0);
  // Una key por intento lógico: se conserva en los reintentos y se renueva si cambian los datos (10-B10:430-438).
  const clave = useRef<string>(nuevaClaveDeIdempotencia());
  const renovarClave = () => {
    clave.current = nuevaClaveDeIdempotencia();
  };

  /**
   * La sesión que abre Google (API-GOO-01 o 03): se guarda como la del login y lleva al mismo inicio (DL-211): el
   * profesional que ya tenía cuenta, a su espacio, y el resto, a su Inicio.
   */
  function entrarConGoogle(respuesta: IniciarSesionResponse) {
    guardar(respuesta);
    // DL-218: si viene a acompañar como profesional, directo al pedido (una cuenta que ya era profesional, a su espacio).
    void buscarDestinoAlEntrar(respuesta.data.session.accessToken, paraQue === 'PROFESIONAL' ? PAGINA_DEL_PEDIDO : rutas.alEntrar).then((destino) => router.push(destino));
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (estado.tipo === 'enviando') return; // sin doble envío (10-B04:1071-1113)
    const encontrados = validar(nombre, correo, contrasena, actos);
    setErrores(encontrados);
    setIntento((n) => n + 1);
    if (Object.keys(encontrados).length > 0) return;

    setEstado({ tipo: 'enviando' });
    const r = await api.registrar({ correo, contrasena, nombre, mayoriaDeEdad: actos.mayoria }, clave.current);
    if (r.ok) {
      setContrasena('');
      setEstado({ tipo: 'creada' });
      return;
    }
    if (r.tipo === 'RED') return setEstado({ tipo: 'incierto' });
    switch (r.codigo) {
      case 'REGISTRATION_NOT_AVAILABLE':
        renovarClave();
        return setEstado({ tipo: 'no-disponible' });
      case 'INVALID_REQUEST': {
        const deLaApi: Errores = {};
        for (const issue of r.issues) {
          if (issue.path === 'identity.localIdentifier') deLaApi.correo = MENSAJE_DE_CAMPO[issue.code] ?? MENSAJE_DE_CAMPO.INVALID_LOCAL_IDENTIFIER;
          if (issue.path === 'identity.localCredential') deLaApi.contrasena = MENSAJE_DE_CAMPO[issue.code] ?? MENSAJE_DE_CAMPO.CREDENCIAL_DEMASIADO_CORTA;
        }
        renovarClave();
        setErrores(deLaApi);
        setIntento((n) => n + 1);
        return setEstado({ tipo: 'editando' });
      }
      case 'VALIDATION_FAILED': {
        // DL-169: el nombre vacío o que no se puede guardar vuelve a su campo. DL-138: la declaración de mayoría de edad sin
        // marcar vuelve a su casilla; con otra versión, los textos cambiaron.
        renovarClave();
        const deLaApi: Errores = {};
        const delNombre = mensajeDelNombreEn(r.issues);
        if (delNombre) deLaApi.nombre = delNombre;
        if (r.issues.some((i) => i.code === ISSUE_DE_MAYORIA_DE_EDAD.REQUERIDA)) deLaApi.mayoria = MENSAJE_DE_CAMPO.MAYORIA_REQUERIDA;
        if (Object.keys(deLaApi).length > 0) {
          setErrores(deLaApi);
          setIntento((n) => n + 1);
          return setEstado({ tipo: 'editando' });
        }
        if (r.issues.some((i) => i.code === ISSUE_DE_MAYORIA_DE_EDAD.VERSION_NO_VIGENTE)) return setEstado({ tipo: 'error', mensaje: COPY.versionDesactualizada });
        return setEstado({ tipo: 'error', mensaje: COPY.noDisponible });
      }
      case 'TERMS_VERSION_NOT_ACCEPTABLE':
      case 'PRIVACY_VERSION_NOT_ACCEPTABLE':
        return setEstado({ tipo: 'error', mensaje: COPY.versionDesactualizada });
      case 'RATE_LIMITED':
        return setEstado({ tipo: 'error', mensaje: COPY.demasiadosIntentos });
      default:
        return setEstado({ tipo: 'error', mensaje: COPY.noDisponible });
    }
  }

  if (estado.tipo === 'creada') {
    return (
      <Aviso tipo="exito" enfocar>
        <p className="aviso__titulo">{COPY.cuentaCreada}</p>
        {paraQue === 'PROFESIONAL' ? <p>{COPY_PARA_QUE_VENIS.creadaProfesional}</p> : null}
        <p>
          <Link className="boton boton--primario" href={paraQue === 'PROFESIONAL' ? `${rutas.entrar}?volver=${PAGINA_DEL_PEDIDO}` : rutas.entrar}>
            {COPY.iniciarSesion}
          </Link>
        </p>
      </Aviso>
    );
  }

  const listaDeErrores = (Object.entries(errores) as [Campos, string][]).map(([campo, texto]) => ({ id: ACTOS.has(campo) ? idDelActo(campo as ActoDelAlta) : campo, texto }));
  const enviando = estado.tipo === 'enviando';
  // Otros datos = otro intento lógico: key nueva (con la misma key la API respondería IDEMPOTENCY_KEY_REUSED).
  const cambiar = <T,>(setter: (v: T) => void) => (valor: T) => {
    setter(valor);
    renovarClave();
  };

  return (
    <>
    <ParaQueVenis valor={paraQue} alCambiar={setParaQue} />
    <AccesoConGoogle alEntrar={entrarConGoogle}>
      {/* Sin el aviso de prueba, el formulario no lo nombra: un aria-describedby no apunta a nada que no esté. */}
      <form className="formulario" onSubmit={enviar} noValidate aria-describedby={AVISOS_DE_PRUEBA_VISIBLES ? 'registro-aviso' : undefined}>
        <ResumenDeErrores titulo={COPY.resumenDeErrores(listaDeErrores.length)} errores={listaDeErrores} intento={intento} />

        {estado.tipo === 'no-disponible' ? (
          <Aviso tipo="error" enfocar>
            <p className="aviso__titulo">{COPY.registroNoDisponible}</p>
            <p>
              {COPY.registroNoDisponibleAyuda} <Link href={rutas.entrar}>{COPY.iniciarSesion}</Link>
            </p>
          </Aviso>
        ) : null}
        {estado.tipo === 'incierto' ? (
          <Aviso tipo="error" enfocar>
            <p>{COPY.resultadoIncierto}</p>
          </Aviso>
        ) : null}
        {estado.tipo === 'error' ? (
          <Aviso tipo="error" enfocar>
            <p>{estado.mensaje}</p>
          </Aviso>
        ) : null}

        {AVISOS_DE_PRUEBA_VISIBLES ? (
          <p id="registro-aviso" className="nota">
            {AVISOS_DE_PRUEBA.registro}
          </p>
        ) : null}

        <CampoDeNombreYApellido id="nombre" valor={nombre} alCambiar={cambiar(setNombre)} error={errores.nombre} />
        <Campo
          id="correo"
          etiqueta="Correo electrónico"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={correo}
          onChange={(e) => cambiar(setCorreo)(e.target.value)}
          error={errores.correo}
        />
        <CampoDeContrasena
          id="contrasena"
          etiqueta="Contraseña"
          ayuda="Al menos 12 caracteres."
          autoComplete="new-password"
          required
          value={contrasena}
          onChange={(e) => cambiar(setContrasena)(e.target.value)}
          error={errores.contrasena}
        />

        <ActosDelAlta marcados={actos} errores={errores} alCambiar={(acto, valor) => cambiar(setActos)({ ...actos, [acto]: valor })} />

        <button className="boton boton--primario" type="submit" disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Creando cuenta…' : estado.tipo === 'incierto' ? COPY.reintentar : 'Crear cuenta'}
        </button>
        <p>
          ¿Ya tenés cuenta? <Link href={rutas.entrar}>{COPY.iniciarSesion}</Link>
        </p>
      </form>
    </AccesoConGoogle>
    </>
  );
}
