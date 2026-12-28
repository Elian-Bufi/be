'use client';

/**
 * Una cuenta que pide ser profesional: lo que escribió, su certificado y las dos respuestas posibles.
 * - **Incorporarla** abre el formulario completo con lo que pidió (`incorporar.tsx`).
 * - **No habilitarla** lleva el motivo, que lee en su cuenta: puede corregir lo que falta y volver a pedirlo.
 * - El certificado se abre en otra pestaña, con un enlace que vence, y BE registra que se miró.
 */
import { COPY_ADMINISTRACION, COPY_PEDIDOS_PARA_SER_PROFESIONAL, LARGO_MAXIMO_DEL_MOTIVO_DE_NO_HABILITAR, motivoDeNoHabilitar, type PedidoParaSerProfesionalAdministrativo } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { Icono } from '../../../../components/icono';
import { Retrato } from '../../../../components/retrato';
import { abrirEnOtraPestana } from '../../../../lib/abrir-en-otra-pestana';
import { api } from '../../../../lib/api';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { esIncierto } from '../../../../lib/intento';
import { algoCambio, type UnaLista } from '../../datos/administracion';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Dato } from '../../piezas/parte';
import { siNoEspera } from '../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { haceCuanto, lasAreas } from '../cola';
import { useAvisar } from '../marco';
import { BotonQueManda, Cita } from '../piezas';
import { PROFESIONALES } from '../secciones';
import { porQueNoSeHizo, useElUltimo, useErrores, useMandar } from '../usar-mandar';
import { usePedir } from '../usar-pedir';
import { Incorporar } from './incorporar';

const P = COPY_PEDIDOS_PARA_SER_PROFESIONAL;
const YA_NO_ESTA = 'Este pedido ya se resolvió, o la persona lo corrigió: cerrá y fijate cómo está ahora.';

export function PedidoParaSerloAbierto({ id, lista, hoy, alCerrar, alAbrirLaFicha }: { id: string; lista: UnaLista<PedidoParaSerProfesionalAdministrativo>; hoy: string; alCerrar: () => void; alAbrirLaFicha?: (profesionalId: string) => void }) {
  const { lectura } = lista;
  const pedido = useElUltimo(id, lectura.tipo === 'lista' ? lectura.valor.filas.find((p) => p.requestId === id) : undefined);
  const avisar = useAvisar();
  const [encima, setEncima] = useState<'incorporar' | 'no-habilitar' | null>(null);
  if (!pedido) return lectura.tipo !== 'lista' ? null : <NoEsta que="ese pedido" puedeSer="que ya se haya resuelto" todos={PROFESIONALES} reintentar={lectura.valor.siguiente ? lista.verMas : null} alCerrar={alCerrar} />;
  const p = pedido;
  const terminar = (texto: string, accion?: { readonly texto: string; readonly alTocar: () => void }) => {
    setEncima(null);
    avisar({ texto, ...(accion ? { accion } : {}) });
    alCerrar();
  };
  return (
    <>
      <Ventana
        titulo={p.professionalName}
        retrato={<Retrato nombre={p.professionalName} identidad={p.account.identityId} tamano="grande" />}
        bajada={`Quiere ser profesional · lo pidió ${haceCuanto(p.createdAt, hoy)}`}
        enLaDireccion
        alCerrar={alCerrar}
        pie={
          <>
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setEncima('no-habilitar')}>
              {P.noHabilitar}
            </button>
            <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setEncima('incorporar')}>
              {P.incorporar}
            </button>
          </>
        }
      >
        <dl className="be-datos">
          <Dato nombre={P.correo} valor={p.account.email} falta={P.sinCorreo} />
          <Dato nombre="Áreas" valor={lasAreas(p.scopes)} />
          <Dato nombre="Tipo de perfil" valor={COPY_ADMINISTRACION.ficha.tipoDePerfil[p.profileType]} />
          <Dato nombre="Matrícula" valor={p.license ? `${p.license.number} · ${p.license.jurisdiction}` : null} falta="No lleva" />
          {p.account.accountState === 'OPERATIVA' ? null : <Dato nombre="Cuenta" valor={COPY_ADMINISTRACION.cuentaEnPalabras[p.account.accountState]} />}
        </dl>
        <Certificado pedido={p} />
        {p.comment ? <Cita de="Lo que escribió">{p.comment}</Cita> : null}
        <p className="be-aparte">Antes de incorporar, verificá la matrícula o la formación en el registro que corresponda.</p>
      </Ventana>
      {encima === 'incorporar' ? (
        <Incorporar pedido={p} alCerrar={() => setEncima(null)} alIncorporar={(nuevo) => terminar(COPY_ADMINISTRACION.incorporacion.incorporado(nuevo.nombre), alAbrirLaFicha ? { texto: 'Abrir su ficha', alTocar: () => alAbrirLaFicha(nuevo.id) } : undefined)} />
      ) : null}
      {encima === 'no-habilitar' ? <NoHabilitar pedido={p} alCerrar={() => setEncima(null)} alTerminar={() => terminar(P.noHabilitado(p.professionalName))} /> : null}
    </>
  );
}

function Certificado({ pedido: p }: { pedido: PedidoParaSerProfesionalAdministrativo }) {
  const pedir = usePedir();
  const [como, setComo] = useState<'abriendo' | 'falla' | null>(null);
  const c = p.certificate;
  if (!c || c.deleted) return <p className="be-admin-certificado be-nota">{c?.deleted ? 'El certificado que mandó se borró.' : 'No mandó un certificado.'}</p>;
  const abrir = async () => {
    setComo('abriendo');
    const abrio = await abrirEnOtraPestana(async () => {
      const r = await pedir((token) => apiAdministrativa.accesoAlCertificadoDelPedido(token, p.requestId));
      return r?.ok ? api.urlDe(r.datos.data.path) : null;
    });
    setComo(abrio ? null : 'falla');
  };
  return (
    <div className="be-admin-certificado">
      <p>
        <strong>{P.certificado}</strong>
        <small>{P.tipoDeCertificado(c.contentType ?? '', Math.max(1, Math.round((c.byteSize ?? 0) / 1024)))} · se registra que lo miraste</small>
      </p>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-busy={como === 'abriendo'} {...siNoEspera(como === 'abriendo', () => void abrir())}>
        {como === 'abriendo' ? P.abriendo : P.verCertificado}
        <Icono nombre="abrir" tamano={15} />
        <span className="visualmente-oculto">, en otra pestaña</span>
      </button>
      {como === 'falla' ? <Falla texto={P.certificadoNoDisponible} /> : null}
    </div>
  );
}

function NoHabilitar({ pedido: p, alCerrar, alTerminar }: { pedido: PedidoParaSerProfesionalAdministrativo; alCerrar: () => void; alTerminar: () => void }) {
  const id = useId();
  const { mandando, mandar } = useMandar();
  const { formulario, errores, marcar } = useErrores<'motivo'>();
  const [motivo, setMotivo] = useState('');
  const [falla, setFalla] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (mandando) return;
    setFalla(null);
    if (marcar({ motivo: motivoDeNoHabilitar(motivo) ? undefined : P.motivoRequerido })) return;
    const r = await mandar({ motivo }, (token, clave) => apiAdministrativa.noHabilitarPedido(token, p.requestId, { reason: motivo }, clave));
    if (!r) return;
    if (r.ok) {
      alTerminar();
      return algoCambio();
    }
    setEnDuda(esIncierto(r));
    if (r.tipo === 'API' && (r.codigo === 'VERSION_CONFLICT' || r.codigo === 'RESOURCE_NOT_FOUND')) {
      algoCambio();
      return setFalla(YA_NO_ESTA);
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED') return void marcar({ motivo: P.motivoRequerido });
    setFalla(porQueNoSeHizo(r));
  }

  return (
    <Ventana
      titulo={P.noHabilitarA(p.professionalName)}
      ancho="chica"
      enviando={mandando}
      sinGuardar={motivo ? 'el motivo' : null}
      enDuda={enDuda}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={P.confirmarNoHabilitar} mandandoDice={P.guardando} mandando={mandando} peligro />
        </>
      }
    >
      <form ref={formulario} id={id} className="be-formulario" onSubmit={enviar} noValidate>
        {falla ? <Falla texto={falla} /> : null}
        <p>El pedido queda cerrado. La persona lo ve en su cuenta, puede corregirlo y volver a pedirlo.</p>
        <Campo etiqueta={P.motivo} ayuda="Lo lee la persona: qué falta, o por qué no se habilita." valor={motivo} alCambiar={setMotivo} error={errores.motivo} maximo={LARGO_MAXIMO_DEL_MOTIVO_DE_NO_HABILITAR} renglones={4} deshabilitado={mandando} />
      </form>
    </Ventana>
  );
}
