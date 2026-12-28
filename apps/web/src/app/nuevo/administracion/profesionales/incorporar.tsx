'use client';

/**
 * Incorporar a un profesional: sobre una cuenta que ya existe, con las áreas que va a operar y dónde se verificó.
 * - **Desde un pedido** viene completo con lo que la persona escribió, para revisarlo y corregirlo. Si no, se empieza por su correo.
 * - Lo que falta se dice en cada campo, con las reglas del dominio (`evaluarIncorporacion`); lo que depende de la cuenta lo dice BE.
 */
import {
  ALCANCES,
  COPY_ADMINISTRACION,
  COPY_PEDIDOS_PARA_SER_PROFESIONAL,
  datosDelPedidoParaElFormulario,
  ETIQUETA_DE_ALCANCE,
  evaluarIncorporacion,
  evaluarIncorporacionDesdePedido,
  LARGO_MAXIMO_DEL_FUNDAMENTO,
  LARGO_MAXIMO_DEL_NOMBRE_VISIBLE,
  LARGO_MAXIMO_DEL_NUMERO_DE_MATRICULA,
  LARGO_MAXIMO_DE_LA_JURISDICCION,
  type Alcance,
  type PedidoParaSerProfesionalAdministrativo,
  type ValidationIssue,
} from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { esIncierto } from '../../../../lib/intento';
import { CampoDeAcceso } from '../acceso/campo-de-acceso';
import { algoCambio } from '../../datos/administracion';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { Pastillas } from '../../piezas/pastillas';
import { Segmento } from '../../piezas/segmento';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { BotonQueManda } from '../piezas';
import { IconoDelAlcance } from '../situacion';
import { porQueNoSeHizo, useErrores, useMandar } from '../usar-mandar';

const I = COPY_ADMINISTRACION.incorporacion;
type CampoDelFormulario = 'correo' | 'nombre' | 'numero' | 'jurisdiccion' | 'areas' | 'fundamento';
/** De qué campo es cada problema. Lo que no es de ninguno es de la cuenta, y va con su correo. */
function campoDe(i: ValidationIssue): CampoDelFormulario {
  if (i.path.startsWith('license.jurisdiction')) return 'jurisdiccion';
  if (i.path.startsWith('license')) return 'numero';
  return i.path === 'professionalName' ? 'nombre' : i.path === 'scopes' ? 'areas' : i.path === 'rationale' ? 'fundamento' : 'correo';
}

export function Incorporar({ pedido = null, alCerrar, alIncorporar }: { pedido?: PedidoParaSerProfesionalAdministrativo | null; alCerrar: () => void; alIncorporar: (p: { readonly id: string; readonly nombre: string }) => void }) {
  const id = useId();
  const { mandando, mandar } = useMandar();
  const { formulario, errores, marcar } = useErrores<CampoDelFormulario>();
  const [inicial] = useState(() => (pedido ? datosDelPedidoParaElFormulario(pedido) : { nombre: '', sanitario: true, numero: '', jurisdiccion: '', areas: [] as readonly Alcance[] }));
  const [correo, setCorreo] = useState('');
  const [nombre, setNombre] = useState(inicial.nombre);
  const [sanitario, setSanitario] = useState(inicial.sanitario);
  const [numero, setNumero] = useState(inicial.numero);
  const [jurisdiccion, setJurisdiccion] = useState(inicial.jurisdiccion);
  const [areas, setAreas] = useState<readonly Alcance[]>(inicial.areas);
  const [fundamento, setFundamento] = useState('');
  const [falla, setFalla] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  const cambio = correo !== '' || nombre !== inicial.nombre || sanitario !== inicial.sanitario || numero !== inicial.numero || jurisdiccion !== inicial.jurisdiccion || areas.join() !== inicial.areas.join() || fundamento !== '';

  function mostrar(issues: readonly ValidationIssue[]): boolean {
    const nuevos: Partial<Record<CampoDelFormulario, string>> = {};
    let deLaCuenta: string | null = null;
    for (const i of issues) {
      const dice = I.problema[i.code] ?? 'Revisá este dato.';
      // Desde un pedido no hay campo de correo: lo que es de la cuenta va arriba.
      if (pedido && campoDe(i) === 'correo') deLaCuenta ??= dice;
      else nuevos[campoDe(i)] ??= dice;
    }
    if (deLaCuenta) setFalla(deLaCuenta);
    return marcar(nuevos) || deLaCuenta !== null;
  }

  async function incorporar(e: FormEvent) {
    e.preventDefault();
    if (mandando) return;
    setFalla(null);
    const revisado = {
      professionalName: nombre,
      profileType: sanitario ? ('HEALTH_PROFESSIONAL' as const) : ('NON_HEALTH_PROFESSIONAL' as const),
      license: sanitario ? { number: numero, jurisdiction: jurisdiccion } : null,
      scopes: [...areas],
      rationale: fundamento,
    };
    const porCorreo = { email: correo.trim(), ...revisado };
    const evaluado = pedido ? evaluarIncorporacionDesdePedido(revisado) : evaluarIncorporacion(porCorreo);
    if (mostrar(evaluado.ok ? [] : evaluado.issues)) return;
    const r = await (pedido
      ? mandar(revisado, (token, clave) => apiAdministrativa.incorporarDesdePedido(token, pedido.requestId, revisado, clave))
      : mandar(porCorreo, (token, clave) => apiAdministrativa.incorporarProfesional(token, porCorreo, clave)));
    if (!r) return;
    if (r.ok) {
      const p = r.datos.data.professional;
      alIncorporar({ id: p.professionalId, nombre: p.displayName });
      return algoCambio();
    }
    setEnDuda(esIncierto(r));
    if (r.tipo === 'API') {
      if (r.codigo === 'VALIDATION_FAILED' && r.issues.length > 0 && mostrar(r.issues)) return;
      if (pedido && (r.codigo === 'VERSION_CONFLICT' || r.codigo === 'RESOURCE_NOT_FOUND')) {
        algoCambio();
        return setFalla('Este pedido ya se resolvió, o la persona lo corrigió: cerrá y fijate cómo está ahora.');
      }
      if (r.codigo === 'RESOURCE_NOT_FOUND') return void marcar({ correo: I.sinCuenta });
    }
    setFalla(porQueNoSeHizo(r));
  }

  return (
    <Ventana
      titulo={pedido ? COPY_PEDIDOS_PARA_SER_PROFESIONAL.incorporarA(pedido.professionalName) : I.titulo}
      bajada={pedido ? 'Revisá lo que pidió y corregilo si hace falta.' : 'La persona ya tiene que tener su cuenta en BE.'}
      enviando={mandando}
      sinGuardar={cambio ? 'la incorporación' : null}
      enDuda={enDuda}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={I.incorporar} mandandoDice={I.incorporando} mandando={mandando} />
        </>
      }
    >
      <form ref={formulario} id={id} className="be-formulario" onSubmit={incorporar} noValidate>
        {falla ? <Falla texto={falla} /> : null}
        {pedido ? null : <CampoDeAcceso que="correo-de-otra-persona" etiqueta={I.correo} ayuda={I.correoAyuda} valor={correo} alCambiar={setCorreo} error={errores.correo} enviando={mandando} />}
        <Campo etiqueta={I.nombre} ayuda="Como lo van a ver las personas que acompañe." valor={nombre} alCambiar={setNombre} error={errores.nombre} maximo={LARGO_MAXIMO_DEL_NOMBRE_VISIBLE} deshabilitado={mandando} />
        <Segmento
          etiqueta={I.tipo}
          valor={sanitario ? 'si' : 'no'}
          opciones={[
            { valor: 'si', texto: 'De la salud, con matrícula' },
            { valor: 'no', texto: 'No sanitario' },
          ]}
          alElegir={(v) => setSanitario(v === 'si')}
        />
        {sanitario ? (
          <div className="be-admin-de-a-dos">
            <Campo etiqueta={I.matriculaNumero} ayuda="Con su prefijo: «MN 12345»." valor={numero} alCambiar={setNumero} error={errores.numero} maximo={LARGO_MAXIMO_DEL_NUMERO_DE_MATRICULA} deshabilitado={mandando} />
            <Campo etiqueta="Jurisdicción" ayuda="Nacional, o la provincia." valor={jurisdiccion} alCambiar={setJurisdiccion} error={errores.jurisdiccion} maximo={LARGO_MAXIMO_DE_LA_JURISDICCION} deshabilitado={mandando} />
          </div>
        ) : null}
        <div className="be-campo">
          <Pastillas
            etiqueta={I.areas}
            aLaVista
            opciones={ALCANCES.map((a) => ({ valor: a, texto: ETIQUETA_DE_ALCANCE[a], icono: <IconoDelAlcance alcance={a} /> }))}
            elegidas={areas}
            alTocar={(a) => setAreas((antes) => (mandando ? antes : ALCANCES.filter((x) => (x === a) !== antes.includes(x))))}
          />
          {errores.areas ? (
            <p className="be-campo__error" role="alert">
              {errores.areas}
            </p>
          ) : null}
        </div>
        <Campo etiqueta={I.fundamento} ayuda={I.fundamentoAyuda} valor={fundamento} alCambiar={setFundamento} error={errores.fundamento} maximo={LARGO_MAXIMO_DEL_FUNDAMENTO} renglones={3} deshabilitado={mandando} />
      </form>
    </Ventana>
  );
}
