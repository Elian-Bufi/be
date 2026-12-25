/**
 * Los pedidos de un profesional para ver el plan de otra área o tus hábitos, para responder ahí mismo.
 *
 * Las dos respuestas pesan lo mismo: ninguna es la «correcta». «Sí, compartir» abre la hoja de esa cosa, con su texto, igual
 * que si la persona la prendiera por su cuenta; «Ahora no» responde el pedido y no cambia nada más.
 */
import { COPY_COMPARTIR as C, type PedidoDeAccesoParaLaPersona, type PedidoDePlanParaLaPersona, type Resultado } from '@be/domain';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { api } from '../../api';
import { pedidosParaResponder, type PedidoParaResponder, type Propuesta } from '../../compartir-en-el-telefono';
import { falloDe, useClaveDeIntento, type Fallo } from '../../intento';
import type { Ir } from '../../navegacion';
import { Boton } from '../boton';
import { Aviso } from '../tarjeta';
import { Texto } from '../texto';

export function Pedidos({
  token,
  propuesta,
  deUnPlan,
  deHabitos,
  sesionPerdida,
  compartir,
  actualizar,
  ir,
}: {
  readonly token: string;
  readonly propuesta: Propuesta;
  readonly deUnPlan: readonly PedidoDePlanParaLaPersona[];
  readonly deHabitos: readonly PedidoDeAccesoParaLaPersona[];
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** Abre la hoja de la cosa que se pide. */
  readonly compartir: (clave: string) => void;
  readonly actualizar: () => void;
  readonly ir: Ir;
}) {
  const intento = useClaveDeIntento();
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [fallo, setFallo] = useState<{ readonly id: string; readonly fallo: Fallo } | null>(null);
  const ahoraNo = async (p: PedidoParaResponder) => {
    if (enCurso) return;
    setEnCurso(p.id);
    setFallo(null);
    const clave = intento.actual();
    const respuesta = { expectedVersion: p.version, answer: 'NOT_NOW' as const, sharing: null };
    const r: Resultado<unknown> = p.tipo === 'PLAN' ? await api.responderPedidoDePlan(token, p.id, respuesta, clave) : await api.responderPedidoDeAcceso(token, p.id, respuesta, clave);
    intento.registrar(r);
    setEnCurso(null);
    if (r.ok) {
      AccessibilityInfo.announceForAccessibility(C.pedidos.respondido);
      actualizar();
    } else if (!sesionPerdida(r)) setFallo({ id: p.id, fallo: falloDe(r) });
  };
  return (
    <>
      {pedidosParaResponder(propuesta, deUnPlan, deHabitos).map((p) => (
        <Aviso key={p.id} senal icono="solicitud" titulo={p.texto} texto={p.porQueNo}>
          {p.porQueNo ? <Boton texto="Ir a Privacidad" alTocar={() => ir({ nombre: 'privacidad' })} /> : null}
          {p.cosa ? <Boton texto={C.pedidos.si} deshabilitado={enCurso !== null} alTocar={() => compartir(p.cosa!.key)} /> : null}
          <Boton texto={C.pedidos.ahoraNo} ocupado={enCurso === p.id} deshabilitado={enCurso !== null} alTocar={() => void ahoraNo(p)} />
          {fallo?.id === p.id ? (
            <>
              <Texto clase="nota" color="error" accessibilityRole="alert">
                {fallo.fallo.mensaje}
              </Texto>
              {fallo.fallo.tipo === 'actualizar' ? <Boton texto={C.actualizar} alTocar={actualizar} /> : null}
            </>
          ) : null}
        </Aviso>
      ))}
    </>
  );
}
