'use client';

/**
 * Un pedido sobre sus datos: qué pide, para cuándo, y su respuesta. Se responde una sola vez, y la ventana lo dice antes.
 * - **Lo que lee la persona y lo que queda para Administración** van en dos campos distintos, cada uno con quién lo lee.
 * - **Dar por hecho un borrado borra:** BE elimina sus fotos de chequeo y los certificados que mandó. Eso se confirma aparte.
 */
import { useId, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { dia, diaCivil } from '../../../../lib/formato';
import { algoCambio, type UnaLista } from '../../datos/administracion';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Dato, Parte } from '../../piezas/parte';
import { Segmento } from '../../piezas/segmento';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { cuandoVence, haceCuanto, PIDE, type PedidoDeDatos } from '../cola';
import { useAvisar } from '../marco';
import { BotonQueManda, Cita, Confirmacion } from '../piezas';
import { PEDIDOS_DE_DATOS } from '../secciones';
import { porQueNoSeHizo, useElUltimo, useErrores, useMandar } from '../usar-mandar';

const RESPUESTA = 2000;
const FUNDAMENTO = 1000;
/** Lo que hay que saber de cada pedido antes de responderlo. */
const QUE_CORRESPONDE: Readonly<Record<PedidoDeDatos['type'], string>> = {
  ACCESS: 'La persona puede bajar todos sus datos desde «Tus datos», en su cuenta.',
  RECTIFICATION: 'BE no corrige el dato solo: respondé cuando esté corregido, o explicá por qué no corresponde.',
  SUPPRESSION: 'Si lo das por hecho, BE borra sus fotos de chequeo y los certificados que mandó para ser profesional. Su cuenta y el resto de su historial quedan.',
};

export function PedidoDeDatosAbierto({ id, lista, hoy, alCerrar }: { id: string; lista: UnaLista<PedidoDeDatos>; hoy: string; alCerrar: () => void }) {
  const { lectura } = lista;
  const pedido = useElUltimo(id, lectura.tipo === 'lista' ? lectura.valor.filas.find((p) => p.requestId === id) : undefined);
  /** El que se abrió para responder: si otra persona lo responde en el medio, lo que se estaba escribiendo no se va. */
  const [porResponder, setPorResponder] = useState<string | null>(null);
  if (pedido?.state === 'RECEIVED' && porResponder !== id) setPorResponder(id);
  if (pedido) return pedido.state === 'RECEIVED' || porResponder === id ? <PorResponder key={id} pedido={pedido} hoy={hoy} alCerrar={alCerrar} /> : <Respondido pedido={pedido} alCerrar={alCerrar} />;
  if (lectura.tipo !== 'lista') return null;
  return <NoEsta que="ese pedido" puedeSer="que ya se haya respondido" todos={`${PEDIDOS_DE_DATOS}?estado=todos`} reintentar={lectura.valor.siguiente ? lista.verMas : null} alCerrar={alCerrar} />;
}

const deQuien = (p: PedidoDeDatos): string => p.subject.email ?? 'Una cuenta sin correo de acceso';

function LoQuePidio({ pedido: p }: { pedido: PedidoDeDatos }) {
  return p.note ? <Cita de="Lo que escribió">{p.note}</Cita> : <p className="be-nota">No escribió nada más.</p>;
}

function PorResponder({ pedido: p, hoy, alCerrar }: { pedido: PedidoDeDatos; hoy: string; alCerrar: () => void }) {
  const id = useId();
  const avisar = useAvisar();
  const { mandando, enDuda, quieto, mandar } = useMandar();
  const { formulario, errores, marcar } = useErrores<'respuesta' | 'fundamento'>();
  const [como, setComo] = useState<'RESOLVED' | 'REJECTED'>('RESOLVED');
  const [respuesta, setRespuesta] = useState('');
  const [fundamento, setFundamento] = useState('');
  const [falla, setFalla] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const borra = p.type === 'SUPPRESSION' && como === 'RESOLVED';
  const loRespondioOtro = p.state !== 'RECEIVED' && !quieto;
  const cerrar = () => {
    if (enDuda) algoCambio();
    alCerrar();
  };

  function revisar(e: FormEvent) {
    e.preventDefault();
    if (mandando || loRespondioOtro) return;
    setFalla(null);
    if (marcar({ respuesta: respuesta.trim() ? undefined : 'Escribí la respuesta para la persona.', fundamento: fundamento.trim() ? undefined : 'Escribí por qué se responde así.' })) return;
    if (borra) return setConfirmando(true);
    void responder();
  }
  async function responder() {
    const pedido = { outcome: como, response: respuesta.trim(), rationale: fundamento.trim() };
    const r = await mandar(pedido, (token, clave) => apiAdministrativa.resolverPedidoDeDerecho(token, p.requestId, pedido, clave));
    if (!r) return;
    setConfirmando(false);
    if (r.ok) {
      avisar({ texto: `Respondiste a ${deQuien(p)}. Lo ve en su cuenta.` });
      alCerrar();
      return algoCambio();
    }
    if (r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION') {
      algoCambio();
      return setFalla('Este pedido ya se respondió: lo que escribiste no se mandó.');
    }
    setFalla(porQueNoSeHizo(r));
  }

  if (loRespondioOtro && !respuesta && !fundamento) return <Respondido pedido={p} alCerrar={alCerrar} />;
  const { dice, apuro } = cuandoVence(p.deadline, hoy);
  return (
    <>
      <Ventana
        titulo={PIDE[p.type]}
        bajada={
          <>
            {deQuien(p)} · lo pidió {haceCuanto(p.createdAt, hoy)} ·{' '}
            <span className="be-admin-apuro" data-apuro={apuro ?? undefined}>
              {dice}, el {diaCivil(p.deadline)}
            </span>
          </>
        }
        enviando={mandando}
        sinGuardar={respuesta || fundamento ? 'la respuesta' : null}
        enDuda={enDuda}
        enLaDireccion
        alCerrar={cerrar}
        pie={
          <>
            {loRespondioOtro ? null : <p className="be-nota be-ventana__estado">Se responde una sola vez.</p>}
            <Cancelar />
            {loRespondioOtro ? null : <BotonQueManda forma={id} dice="Responder" mandandoDice="Respondiendo…" mandando={mandando} peligro={borra} />}
          </>
        }
      >
        <form ref={formulario} id={id} className="be-formulario" onSubmit={revisar} noValidate>
          {loRespondioOtro ? (
            <p className="be-aparte" role="alert">
              Otra persona ya lo respondió como «{p.state === 'RESOLVED' ? 'Hecho' : 'No se puede hacer'}», y se responde una sola vez. Lo que escribiste no se mandó: sigue acá por si lo querés copiar.
            </p>
          ) : falla ? (
            <Falla texto={falla} />
          ) : null}
          <LoQuePidio pedido={p} />
          <p className="be-aparte">{QUE_CORRESPONDE[p.type]}</p>
          <Segmento
            etiqueta="Cómo queda el pedido"
            valor={como}
            opciones={[
              { valor: 'RESOLVED', texto: 'Hecho' },
              { valor: 'REJECTED', texto: 'No se puede hacer' },
            ]}
            alElegir={(c) => (quieto || loRespondioOtro ? undefined : setComo(c))}
          />
          <Campo etiqueta="Respuesta para la persona" ayuda={borra ? 'La lee en su cuenta, junto al pedido. Contale qué se borró y qué se conserva.' : 'La lee en su cuenta, junto al pedido.'} valor={respuesta} alCambiar={setRespuesta} error={errores.respuesta} maximo={RESPUESTA} renglones={4} deshabilitado={quieto} />
          <Campo etiqueta="Fundamento interno" ayuda="Por qué se responde así. Lo ve solo Administración." valor={fundamento} alCambiar={setFundamento} error={errores.fundamento} maximo={FUNDAMENTO} renglones={2} deshabilitado={quieto} />
        </form>
      </Ventana>
      {confirmando && !loRespondioOtro ? (
        <Confirmacion titulo="¿Borrar y responder?" confirmar="Borrar y responder" mandandoDice="Borrando…" mandando={mandando} alConfirmar={() => void responder()} alCerrar={() => setConfirmando(false)}>
          <p>
            BE borra las fotos de chequeo de {deQuien(p)} y los certificados que mandó para ser profesional. <strong>No se puede deshacer.</strong>
          </p>
          <p>Su cuenta y el resto de su historial quedan, y recibe tu respuesta.</p>
        </Confirmacion>
      ) : null}
    </>
  );
}

function Respondido({ pedido: p, alCerrar }: { pedido: PedidoDeDatos; alCerrar: () => void }) {
  return (
    <Ventana titulo={PIDE[p.type]} bajada={`${deQuien(p)} · lo pidió el ${dia(p.createdAt)}`} enLaDireccion alCerrar={alCerrar}>
      <LoQuePidio pedido={p} />
      <Parte titulo="La respuesta">
        <dl className="be-datos">
          <Dato nombre="Cómo quedó" valor={p.state === 'RESOLVED' ? 'Hecho' : 'No se pudo hacer'} />
          <Dato nombre="Respondido" valor={p.resolvedAt ? dia(p.resolvedAt) : null} />
        </dl>
        {p.response ? <Cita de="Lo que lee la persona">{p.response}</Cita> : null}
        {p.rationale ? <Cita de="Fundamento interno">{p.rationale}</Cita> : null}
      </Parte>
    </Ventana>
  );
}
