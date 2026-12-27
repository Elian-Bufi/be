/**
 * El vínculo en un área: qué acordaron, en qué estado está, su historial, y pausarlo, reanudarlo o terminarlo. Todo pasa en
 * una sola hoja que cambia de paso: primero lo que hay; después, si se elige algo, qué va a pasar y por qué.
 *
 * Las reglas son las de siempre (10-B04; DL-033): el motivo sale de una lista cerrada y no viene elegido; solo reanuda quien
 * pausó; la versión que se manda es la que se está viendo, y si cambió se vuelve a leer antes de decidir.
 */
import {
  COPY,
  COPY_VINCULO as V,
  ETIQUETA_DE_FINALIDAD,
  ETIQUETA_DE_MOTIVO,
  MOTIVOS_DE_FINALIZACION_DE_PARTICIPANTE,
  MotivoDePausa,
  etiquetaDeActor,
  etiquetaDeEvento,
  type DetalleDeVinculoResponse,
  type FinalizarVinculoRequest,
  type PausarVinculoRequest,
  type Resultado,
} from '@be/domain';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { api } from '../../api';
import { accesibilidadDelDesplegable } from '../../desplegable';
import { useAccionConfirmada } from '../../dialogo';
import { dia, fecha } from '../../formato';
import type { Fallo } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import type { Ir } from '../../navegacion';
import { Boton } from '../boton';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { NoSePudo, Verificando } from '../inicio/bloques';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import type { AreaQueAcompana } from './quien-ve';

type Detalle = DetalleDeVinculoResponse['data'];
type Paso = 'ver' | 'pausar' | 'reanudar' | 'finalizar';
type Pausa = PausarVinculoRequest['reason'];
type Final = FinalizarVinculoRequest['reason'];

const MOTIVOS_DE_PAUSA: readonly Pausa[] = Object.values(MotivoDePausa);
/** `CIERRE_DE_CUENTA` es del sistema: una parte nunca lo elige (DL-033). */
const MOTIVOS_DE_FINAL = MOTIVOS_DE_FINALIZACION_DE_PARTICIPANTE.filter((m): m is Final => m !== 'CIERRE_DE_CUENTA');
/** 403 al reanudar: la otra parte lo pausó (DL-033). */
const AL_REANUDAR: Readonly<Record<string, Fallo>> = { ACTION_FORBIDDEN: { mensaje: V.soloReanudaQuienPauso, tipo: 'actualizar' } };

export const ESTADO_EN_PALABRAS: Readonly<Record<AreaQueAcompana['estado'], string>> = {
  activo: 'Activo',
  'sin-autorizar': 'Falta tu permiso',
  'en-pausa': 'En pausa',
  terminado: 'Terminado',
};

const TITULO: Readonly<Record<Exclude<Paso, 'ver'>, (nombre: string) => string>> = { pausar: () => V.pausarVinculo, reanudar: () => V.reanudarVinculo, finalizar: (nombre) => V.finalizarVinculoCon(nombre) };
const HACER: Readonly<Record<Exclude<Paso, 'ver'>, string>> = { pausar: 'Pausar', reanudar: 'Reanudar', finalizar: 'Finalizar' };
const HACIENDO: Readonly<Record<Exclude<Paso, 'ver'>, string>> = { pausar: 'Pausando…', reanudar: 'Reanudando…', finalizar: 'Finalizando…' };
const HECHO: Readonly<Record<Exclude<Paso, 'ver'>, string>> = { pausar: V.vinculoPausado, reanudar: `${V.vinculoReanudado}. ${V.reanudacionSimple}`, finalizar: V.vinculoFinalizado };

export function HojaDelVinculo({
  token,
  area,
  nombre,
  pasoInicial,
  sesionPerdida,
  ir,
  alCerrar,
  alCambiar,
}: {
  readonly token: string;
  readonly area: AreaQueAcompana;
  readonly nombre: string;
  readonly pasoInicial: Paso;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
  readonly alCerrar: () => void;
  /** Algo cambió, o lo que se veía quedó viejo: la pantalla vuelve a leer. */
  readonly alCambiar: () => void;
}) {
  const id = area.vinculo.relationshipId;
  const [paso, setPaso] = useState<Paso>(pasoInicial);
  const [pausa, setPausa] = useState<Pausa | null>(null);
  const [final, setFinal] = useState<Final | null>(null);
  const detalle = useLecturaRecordada(token, `perfil:vinculo:${id}`, useCallback(() => api.consultarVinculo(token, id), [token, id]), sesionPerdida);
  const v = detalle.r?.ok ? detalle.r.datos.data : null;
  const a = useAccionConfirmada({
    sesionPerdida,
    propios: paso === 'reanudar' ? AL_REANUDAR : undefined,
    alRecargar: () => {
      alCambiar();
      void detalle.cargar();
    },
    alTerminar: () => {
      if (paso !== 'ver') AccessibilityInfo.announceForAccessibility(HECHO[paso]);
      alCerrar();
      alCambiar();
    },
  });
  const cerrar = () => {
    if (a.enviando) return;
    a.volver();
    alCerrar();
  };
  const irAlPaso = (p: Paso) => {
    if (p === 'ver') a.volver();
    else a.abrir();
    setPausa(null);
    setFinal(null);
    setPaso(p);
  };
  const confirmar = () => {
    if (!v) return;
    if (paso === 'pausar' && pausa) void a.ejecutar((clave) => api.pausarVinculo(token, id, v.version, pausa, clave));
    if (paso === 'reanudar') void a.ejecutar((clave) => api.reanudarVinculo(token, id, v.version, clave));
    if (paso === 'finalizar' && final) void a.ejecutar((clave) => api.finalizarVinculo(token, id, v.version, final, clave));
  };
  const { fallo } = a;
  const falta = !v || (paso === 'pausar' && !pausa) || (paso === 'finalizar' && !final);

  const pie =
    paso === 'ver' ? (
      v && v.relationshipState !== 'FINALIZADO' ? (
        <View style={estilos.dos}>
          {v.relationshipState === 'ACEPTADO' ? <Boton texto="Pausar" icono="pausa" alto="grande" alTocar={() => irAlPaso('pausar')} style={estilos.parejo} /> : null}
          {v.relationshipState === 'PAUSADO' && v.pausedBy === 'ADVISEE' ? <Boton texto="Reanudar" tipo="principal" alto="grande" alTocar={() => irAlPaso('reanudar')} style={estilos.parejo} /> : null}
          <Boton texto="Finalizar" etiqueta={V.finalizarVinculo} tipo="peligro" alto="grande" alTocar={() => irAlPaso('finalizar')} style={estilos.parejo} />
        </View>
      ) : null
    ) : (
      <View style={estilos.dos}>
        <Boton texto={V.volver} alto="grande" alTocar={() => (pasoInicial === 'ver' ? irAlPaso('ver') : cerrar())} deshabilitado={a.enviando} style={estilos.parejo} />
        {fallo?.tipo === 'actualizar' ? (
          <Boton
            texto="Actualizar"
            tipo="principal"
            alto="grande"
            alTocar={() => {
              a.actualizar();
              setPaso('ver');
            }}
            style={estilos.parejo}
          />
        ) : (
          <Boton
            texto={a.enviando ? HACIENDO[paso] : fallo?.tipo === 'incierto' ? COPY.reintentar : HACER[paso]}
            tipo={paso === 'finalizar' ? 'peligro' : 'principal'}
            alto="grande"
            alTocar={confirmar}
            ocupado={a.enviando}
            deshabilitado={falta}
            style={estilos.parejo}
          />
        )}
      </View>
    );

  return (
    <Hoja visible titulo={paso === 'ver' ? area.nombre : TITULO[paso](nombre)} nota={paso === 'ver' ? `Tu vínculo con ${nombre}` : paso === 'finalizar' ? `En ${area.nombre}` : `Con ${nombre}, en ${area.nombre}`} alCerrar={cerrar} pie={pie}>
      {!detalle.r ? <Verificando /> : null}
      {detalle.r && !detalle.r.ok ? <NoSePudo falla={detalle.r} reintentar={() => void detalle.cargar()} /> : null}
      {paso === 'ver' && v ? <LoAcordado v={v} area={area} ir={ir} cerrar={cerrar} /> : null}
      {paso === 'pausar' ? (
        <>
          <Texto clase="lectura">{V.explicacionDePausa}</Texto>
          <Motivos motivos={MOTIVOS_DE_PAUSA} valor={pausa} alElegir={setPausa} quieto={a.congelado} />
        </>
      ) : null}
      {paso === 'reanudar' ? <Texto clase="lectura">{V.explicacionDeReanudacion}</Texto> : null}
      {paso === 'finalizar' ? (
        <>
          <Texto clase="lectura">{V.consecuenciaDeFinalizar}</Texto>
          <Motivos motivos={MOTIVOS_DE_FINAL} valor={final} alElegir={setFinal} quieto={a.congelado} />
        </>
      ) : null}
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo.mensaje}
        </Texto>
      ) : null}
    </Hoja>
  );
}

function Motivos<M extends Pausa | Final>({ motivos, valor, alElegir, quieto }: { readonly motivos: readonly M[]; readonly valor: M | null; readonly alElegir: (m: M) => void; readonly quieto: boolean }) {
  return (
    <View style={estilos.motivos} accessibilityRole="radiogroup" accessibilityLabel={V.motivo}>
      <Texto clase="notaFuerte">{V.motivo}</Texto>
      <View style={estilos.dos}>
        {motivos.map((m) => (
          <Boton key={m} texto={ETIQUETA_DE_MOTIVO[m]} alto="chico" elegido={m === valor} deshabilitado={quieto && m !== valor} alTocar={() => alElegir(m)} />
        ))}
      </View>
    </View>
  );
}

const Dato = ({ que, valor }: { readonly que: string; readonly valor: string }) => (
  <View style={estilos.dato} accessible accessibilityLabel={`${que}: ${valor}`}>
    <Texto clase="nota" color="tenue">
      {que}
    </Texto>
    <Texto clase="nota" style={estilos.valor}>
      {valor}
    </Texto>
  </View>
);

/** Lo que hay: para qué es, desde cuándo, qué autorizaste y, plegado, todo lo que pasó con este vínculo. */
function LoAcordado({ v, area, ir, cerrar }: { readonly v: Detalle; readonly area: AreaQueAcompana; readonly ir: Ir; readonly cerrar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const verElPermiso = v.relationshipState === 'ACEPTADO';
  return (
    <>
      <View>
        <Dato que="Estado" valor={ESTADO_EN_PALABRAS[area.estado]} />
        <Dato que="Para" valor={ETIQUETA_DE_FINALIDAD[v.purpose]} />
        <Dato que="Desde" valor={dia(v.acceptedAt)} />
        <Dato que="Tu permiso" valor={!v.consent ? 'Todavía no lo diste' : v.consent.revokedAt ? `Lo retiraste el ${dia(v.consent.revokedAt)}` : `Lo diste el ${dia(v.consent.acceptedAt)}`} />
      </View>
      {v.relationshipState === 'PAUSADO' ? (
        <Texto clase="nota" color="tenue">
          {v.pausedBy === 'ADVISEE' ? 'Lo pausaste vos: mientras tanto, no ve tus datos.' : V.soloReanudaQuienPauso}
        </Texto>
      ) : null}
      {v.relationshipState === 'FINALIZADO' ? (
        <Texto clase="nota" color="tenue">
          {V.historialDisponible}
        </Texto>
      ) : null}
      {verElPermiso ? (
        <Boton
          texto={v.consentState === 'ACTIVE' ? 'Ver lo que autorizaste' : 'Compartir lo que falta'}
          icono="candado"
          alTocar={() => {
            cerrar();
            ir({ nombre: 'consentimiento', vinculoId: v.relationshipId });
          }}
        />
      ) : null}
      <Pressable {...accesibilidadDelDesplegable(abierto, 'Todo lo que pasó')} onPress={() => setAbierto((x) => !x)} style={({ pressed }) => [estilos.pliegue, pressed && estilos.apretado]}>
        <Icono nombre="linea-de-tiempo" tamano={20} color="tenue" />
        <Texto clase="notaFuerte" style={estilos.valorDelPliegue}>
          Todo lo que pasó
        </Texto>
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
      </Pressable>
      {abierto ? (
        <View style={estilos.historial}>
          {v.history.length === 0 ? (
            <Texto clase="nota" color="tenue">
              {V.sinDatosTodavia}
            </Texto>
          ) : null}
          {v.history.map((h, i) => {
            const motivo = h.reason !== null && Object.hasOwn(ETIQUETA_DE_MOTIVO, h.reason) ? ETIQUETA_DE_MOTIVO[h.reason as keyof typeof ETIQUETA_DE_MOTIVO] : null;
            return (
              <View key={i} style={estilos.hecho} accessible>
                <Texto clase="nota">{etiquetaDeEvento(h.event)}</Texto>
                <Texto clase="nota" color="tenue">
                  {[fecha(h.occurredAt), etiquetaDeActor(h.actor, 'ADVISEE'), motivo ? `${V.motivo}: ${motivo}` : null].filter(Boolean).join(' · ')}
                </Texto>
              </View>
            );
          })}
        </View>
      ) : null}
    </>
  );
}

const estilos = estilosPorTema((C) => ({
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  motivos: { gap: ESPACIO.chico },
  dato: { flexDirection: 'row', alignItems: 'baseline', gap: ESPACIO.normal, paddingVertical: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  valor: { flex: 1, textAlign: 'right' },
  pliegue: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  valorDelPliegue: { flex: 1 },
  apretado: { opacity: 0.6 },
  historial: { gap: ESPACIO.medio },
  hecho: { gap: 2, borderLeftWidth: 2, borderLeftColor: C.linea, paddingLeft: ESPACIO.medio },
}));
