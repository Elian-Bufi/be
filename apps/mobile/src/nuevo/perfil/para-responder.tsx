/**
 * «Para responder»: lo que otra persona le pidió y espera su respuesta. Es la misma lista en Inicio, en la cabecera y en
 * Perfil, y de ella sale el punto de la pestaña.
 *
 * Son solo cuatro cosas, todas de otra persona (Dirección, 2026-12-22: «este pendiente lo avalo solo si es de formulario o
 * vínculos»): los formularios, los pedidos de vínculo y los pedidos de ver sus hábitos o el plan de otra área. Una comida sin
 * registrar no va acá.
 *
 * - **Solo se afirma lo leído.** Mientras falte una lectura no hay lista ni punto. Los pedidos de vínculo y de plan suman: si
 *   una de esas dos lecturas falla, lo demás se ve igual.
 * - **La fila lleva a donde se responde.** Lo que hoy no se puede responder lo dice y no se toca.
 */
import { COPY_FORMULARIOS, COPY_FORMULARIOS_V2, COPY_HABITOS, ETIQUETA_DE_ALCANCE, type PedidoDePlanParaLaPersona, type SolicitudDeVinculo, type SolicitudPropiaV2 } from '@be/domain';
import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { dia as diaDe } from '../../formato';
import { useLecturaRecordada } from '../../lecturas';
import { marcaEnPerfil } from '../../marca-de-perfil';
import type { Ir } from '../../navegacion';
import { paraResponder, type FilaParaResponder } from '../../perfil';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { Renglon } from '../tarjeta';
import { CLAVE_DE_LAS_SOLICITUDES, CLAVE_DE_LOS_PEDIDOS_DE_PLAN, leerSolicitudesRecibidas, loLeido } from './lecturas';

export interface FilaLista {
  readonly clave: string;
  readonly titulo: string;
  readonly detalle: string;
  /** `null`: por ahora no se puede responder. */
  readonly abrir: (() => void) | null;
  readonly icono: NombreDeIconoNuevo;
}

function filaDeSiempre(f: FilaParaResponder, ir: Ir, sinA3: boolean): FilaLista {
  const clave = `${f.tipo}:${f.id}`;
  if (f.tipo === 'formulario') {
    const base = `${f.quien} · ${diaDe(f.desde)}${f.paraConfirmar ? ` · ${COPY_FORMULARIOS_V2.apk.paraConfirmar}` : ''}`;
    // Si solo falta el permiso de datos de salud, eso lo dice el aviso de arriba, con el camino.
    // Lo que no se puede responder por ahora se dice: la fila no lleva a una acción que no se puede hacer.
    return { clave, titulo: f.titulo, detalle: f.respondable || sinA3 ? base : `${base} · ${COPY_FORMULARIOS.yaNoSePuedeResponder}`, abrir: f.respondable && !sinA3 ? () => ir({ nombre: 'mi-solicitud', id: f.id }) : null, icono: 'informacion' };
  }
  if (f.tipo === 'pedido-de-habitos') return { clave, titulo: `${f.quien} te pide ver tus hábitos`, detalle: `Para acompañarte en ${f.area} · ${diaDe(f.desde)}`, abrir: () => ir({ nombre: 'mis-habitos' }), icono: 'habitos' };
  return { clave, titulo: COPY_HABITOS.apk.nuevoPregunta(f.quien), detalle: T.misHabitos, abrir: () => ir({ nombre: 'mis-habitos' }), icono: 'habitos' };
}

const filaDeVinculo = (s: SolicitudDeVinculo, ir: Ir): FilaLista => ({
  clave: `vinculo:${s.relationshipRequestId}`,
  titulo: `${s.professional.displayName} quiere acompañarte en ${s.scope.label}`,
  detalle: `Solicitud de vínculo · ${diaDe(s.createdAt)}`,
  abrir: () => ir({ nombre: 'vinculos' }),
  icono: 'solicitud',
});

const filaDePlan = (p: PedidoDePlanParaLaPersona, ir: Ir): FilaLista => ({
  clave: `plan:${p.accessRequestId}`,
  titulo: `${p.professional.displayName} te pide ver tu plan de ${ETIQUETA_DE_ALCANCE[p.area]}`,
  detalle: `Para acompañarte en ${p.scope.label} · ${diaDe(p.requestedAt)}`,
  abrir: () => ir({ nombre: 'quien-ve-que' }),
  icono: 'ver',
});

/** Los formularios los lee cada pantalla a su manera: Inicio, los primeros; Perfil, la bandeja entera. */
export function useParaResponder({
  token,
  sesionPerdida,
  ir,
  formularios,
}: {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
  readonly formularios: { readonly lista: readonly SolicitudPropiaV2[]; readonly sinA3: boolean } | null;
}): readonly FilaLista[] | undefined {
  const habitos = useLecturaRecordada(token, 'mis-habitos', useCallback(() => api.misHabitos(token), [token]), sesionPerdida);
  const pedidos = useLecturaRecordada(token, 'pedidos-de-acceso', useCallback(() => api.pedidosDeAccesoAMisHabitos(token), [token]), sesionPerdida);
  const solicitudes = useLecturaRecordada(token, CLAVE_DE_LAS_SOLICITUDES, useCallback(() => leerSolicitudesRecibidas(api, token), [token]), sesionPerdida);
  const planes = useLecturaRecordada(token, CLAVE_DE_LOS_PEDIDOS_DE_PLAN, useCallback(() => api.pedidosDePlan(token), [token]), sesionPerdida);
  const lista = formularios?.lista;
  // Sin el permiso de datos de salud no hay hábitos ni quien los pida, y lo demás se ve igual: los pedidos de vínculo no lo
  // necesitan, y son lo primero que recibe una persona que recién empieza.
  const losHabitos = loLeido(habitos.r, null);
  const losPedidos = loLeido(pedidos.r, null);
  const deSiempre = lista && losHabitos !== undefined && losPedidos !== undefined ? paraResponder(lista, losHabitos, losPedidos) : undefined;
  const deVinculo = solicitudes.r === null ? undefined : solicitudes.r.ok ? solicitudes.r.datos : [];
  const dePlan = planes.r === null ? undefined : planes.r.ok ? planes.r.datos.data : [];
  const cuantas = deSiempre && deVinculo && dePlan ? deSiempre.length + deVinculo.length + dePlan.length : null;
  useEffect(() => {
    if (cuantas !== null) marcaEnPerfil.fijar({ length: cuantas });
  }, [cuantas]);
  if (cuantas === null) return undefined;
  // Primero quién quiere acompañarte: sin eso no hay nada más para responder. Después, lo que ya te pidieron.
  return [...deVinculo!.map((s) => filaDeVinculo(s, ir)), ...deSiempre!.map((f) => filaDeSiempre(f, ir, formularios!.sinA3)), ...dePlan!.map((p) => filaDePlan(p, ir))];
}

export function FilasParaResponder({ filas }: { readonly filas: readonly FilaLista[] }) {
  return (
    <View>
      {filas.map((f) => (
        <Renglon key={f.clave} titulo={f.titulo} detalle={f.detalle} alTocar={f.abrir ?? undefined} antes={<Icono nombre={f.icono} tamano={20} color="senal" />} />
      ))}
    </View>
  );
}
