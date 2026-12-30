'use client';

/**
 * La mesa abierta, con un borrador: arriba las fases en su franja; debajo las sesiones de la que se mira y sus ejercicios; al costado,
 * lo que acompaña. Todo se cambia en su lugar y se guarda solo (`usar-borrador.ts`).
 * - **Lo que se mira vive en la dirección** (`direccion.ts`): recargar o mandar el enlace abre lo mismo.
 * - **Deshacer** con su botón o Ctrl Z, y rehacer con Ctrl Y o Ctrl Mayús Z. Adentro de un campo o de una ventana, esas teclas son del
 *   navegador. Lo que saca algo de la vista lo dice abajo, con «Deshacer».
 * - **Salir no pierde nada:** si algo no llegó a guardarse, se guarda antes de irse o se pregunta (`components/salida-segura.tsx`).
 *
 * De quién es y dónde se guarda lo dice quien la abre: el plan de una persona (`de-una-persona.tsx`) o una plantilla.
 */
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../../lib/direccion';
import { COPY_DESHACER, esCampoDeTexto, esDeshacer } from '../../../pro/advisees/training/deshacer-del-editor';
import { useLoQueEscribio, useLoQueRegistro } from '../../datos/para-la-mesa';
import { useLosEjercicios } from '../../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Aviso, useAviso } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import { ComoVino } from '../como-viene';
import type { Bloques, Estado } from './borrador';
import { sesionEn, sesionesEn } from './cambios';
import { ProveedorDeLaMesa, type DeQuien, type LaMesaAbierta, type Ventana } from './contexto';
import { Costado } from './costado';
import type { Deposito, Guardado } from './deposito';
import { conElLugar, lugarPedido } from './direccion';
import { Ejercicios } from './ejercicios';
import { fasesDeLaFranja } from './franja';
import { Franja } from './franja-en-pantalla';
import { esRehacer, type Lugar } from './historia';
import { KilosAlNacer } from './kilos-al-nacer';
import { lasVecesDe, losDelBorrador } from './la-ultima-vez';
import { Pie } from './pie';
import { Choque, YaNoEsta } from './choque';
import { Sesiones } from './sesiones';
import { useBorrador, type ComoSeCambia, type Hacer } from './usar-borrador';
import { LaVentana } from './ventanas';

export interface CabezaDeLaHoja {
  readonly titulo: string;
  readonly bajada: string | null;
  /** A dónde se vuelve. */
  readonly salida: string;
}

export interface PropsDeLaMesa extends CabezaDeLaHoja {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly hoy: string;
  readonly deposito: Deposito;
  /** Lo que dice la cabeza cuando depende de lo que se abrió, como el nombre de una plantilla. Mientras se abre, va lo de arriba. */
  readonly cabezaDe?: (g: Guardado, e: Estado) => CabezaDeLaHoja | null;
  readonly persona: DeQuien | null;
  /** Lo que hay que decir al abrirla: qué trajo la plantilla con la que se empezó. */
  readonly avisoAlAbrir?: string | null;
  /** El primer cambio, si se abrió para eso: la estructura con la que se eligió empezar. */
  readonly alAbrir?: { readonly hacer: Hacer; readonly como: ComoSeCambia } | null;
  /** El borrador ya no está, o se va a cambiar por otro: que se vuelva a mirar cuál hay. */
  readonly alCambiarDeBorrador: (planId: string | null, aviso: string | null) => void;
}

const lugarDeAhora = (b: Bloques): Lugar => lugarPedido(loQueDiceLaDireccion(), b);
const irA = (l: Lugar): void => cambiarLaDireccion(conElLugar(loQueDiceLaDireccion(), l));

export function LaMesa({ token, sesionPerdida, hoy, deposito, titulo, bajada, salida: alSalir, cabezaDe, persona, avisoAlAbrir = null, alAbrir = null, alCambiarDeBorrador }: PropsDeLaMesa) {
  const parametros = useSearchParams();
  const [ventana, abrir] = useState<Ventana | null>(null);
  const { aviso, avisar, cerrar } = useAviso('/nuevo/mesa/entrenamiento');
  const { lectura, releer, borrador } = useBorrador(deposito, { sesionPerdida, lugar: lugarDeAhora, mirar: irA, pausado: ventana?.que === 'descartar' || ventana?.que === 'desde' });

  const estado = borrador?.estado;
  const citados = borrador?.citados;
  const juntos = estado && citados ? losDelBorrador(estado, citados).join('|') : '';
  const ids = useMemo(() => (juntos ? juntos.split('|') : []), [juntos]);
  const ejercicios = useLosEjercicios(token, ids, sesionPerdida);
  const registro = useLoQueRegistro(token, persona?.id ?? null, hoy, sesionPerdida);
  const { lectura: loRegistrado, releer: releerLoRegistrado } = registro;
  const conSesiones = persona !== null && loRegistrado.tipo === 'lista' && loRegistrado.valor.length > 0;
  const { lectura: loEscrito, releer: releerLoEscrito } = useLoQueEscribio(token, conSesiones ? persona.id : null, hoy, sesionPerdida);
  const loQueHizo = useMemo(
    () => ({
      veces: loRegistrado.tipo === 'lista' ? lasVecesDe(loRegistrado.valor, ids, hoy) : new Map(),
      listo: loRegistrado.tipo === 'lista',
      falla: persona && loRegistrado.tipo === 'falla' ? loRegistrado.motivo : null,
      releer: () => releerLoRegistrado(),
      notas: loEscrito.tipo === 'lista' ? loEscrito.valor : null,
      fallaDeLasNotas: conSesiones && loEscrito.tipo === 'falla' ? loEscrito.motivo : null,
      releerLasNotas: () => releerLoEscrito(),
    }),
    [loRegistrado, releerLoRegistrado, loEscrito, releerLoEscrito, conSesiones, ids, hoy, persona],
  );

  const franja = useMemo(() => (estado && citados ? fasesDeLaFranja(estado, citados, hoy) : []), [estado, citados, hoy]);

  const cambiarElBorrador = borrador?.cambiar;
  const deshacer = borrador?.deshacer;
  const rehacer = borrador?.rehacer;
  const volver = useCallback(
    (cual: 'deshacer' | 'rehacer') => {
      const que = (cual === 'deshacer' ? deshacer : rehacer)?.();
      if (que) avisar({ texto: cual === 'deshacer' ? COPY_DESHACER.deshecho(que.que) : 'Se volvió a hacer.' });
    },
    [deshacer, rehacer, avisar],
  );
  const cambiar = useCallback(
    (f: Hacer, como?: ComoSeCambia) => {
      cambiarElBorrador?.(f, como);
      // Lo dicho del cambio anterior ya no vale: su «Deshacer» desharía este.
      if (como?.que) avisar({ texto: como.que, accion: { texto: 'Deshacer', alTocar: () => volver('deshacer') } });
      else cerrar();
    },
    [cambiarElBorrador, avisar, cerrar, volver],
  );

  const listo = borrador !== null;
  const seHizo = useRef(false);
  useEffect(() => {
    if (!listo || seHizo.current) return;
    seHizo.current = true;
    if (alAbrir) cambiar(alAbrir.hacer, alAbrir.como);
    if (avisoAlAbrir) avisar({ texto: avisoAlAbrir });
  }, [listo, alAbrir, avisoAlAbrir, cambiar, avisar]);

  useEffect(() => {
    if (!listo) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || esCampoDeTexto(e.target as HTMLElement) || document.querySelector('dialog[open]')) return;
      const cual = esDeshacer(e) ? 'deshacer' : esRehacer(e) ? 'rehacer' : null;
      if (!cual) return;
      e.preventDefault();
      volver(cual);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [listo, volver]);

  const mesa = useMemo<LaMesaAbierta | null>(() => {
    if (!borrador) return null;
    const b = borrador.estado.bloques;
    const lugar = lugarPedido(parametros, b);
    return {
      token,
      sesionPerdida,
      hoy,
      persona,
      borrador,
      lugar,
      mirar: irA,
      fase: b[lugar.fase] ?? null,
      sesiones: sesionesEn(b, lugar),
      sesion: sesionEn(b, lugar),
      franja,
      ejercicios,
      loQueHizo,
      nombreDe: (id) => borrador.citados[id]?.nombre ?? 'Un ejercicio',
      cambiar,
      avisar,
      abrir,
    };
  }, [borrador, parametros, token, sesionPerdida, hoy, persona, franja, ejercicios, loQueHizo, cambiar, avisar]);

  const { salida, ...dice } = (borrador && cabezaDe?.(borrador.guardado, borrador.estado)) || { titulo, bajada, salida: alSalir };
  const cabeza = <CabezaDeLaMesa {...dice} salida={salida} />;
  if (!mesa) {
    return (
      <Marco cabeza={cabeza}>
        {lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA' ? (
          <YaNoEsta dePlantilla={persona === null} alAbrirElActual={() => alCambiarDeBorrador(null, null)} />
        ) : lectura.tipo === 'falla' ? (
          <Falla texto={textoDelPorQue(lectura.motivo, 'el borrador')} reintentar={releer} />
        ) : (
          <LaMesaQueViene />
        )}
      </Marco>
    );
  }
  return (
    <ProveedorDeLaMesa value={mesa}>
      <Marco cabeza={cabeza} pie={<Pie salida={salida} />}>
        <Choque alAbrirElActual={() => alCambiarDeBorrador(null, null)} />
        {persona && mesa.borrador.guardado.plan ? <KilosAlNacer key={mesa.borrador.guardado.plan.planId} personaId={persona.id} plan={mesa.borrador.guardado.plan} /> : null}
        {persona ? <ComoVino token={token} sesionPerdida={sesionPerdida} personaId={persona.id} hoy={hoy} desde={persona.vigente?.activadaEl ?? null} /> : null}
        <Franja alDeshacer={() => volver('deshacer')} alRehacer={() => volver('rehacer')} />
        <Sesiones />
        <div className="be-mesaent__cuerpo">
          <Ejercicios />
          <Costado />
        </div>
      </Marco>
      {ventana ? <LaVentana ventana={ventana} alCerrar={() => abrir(null)} alCambiarDeBorrador={alCambiarDeBorrador} salida={salida} /> : null}
      <Aviso aviso={aviso} alCerrar={cerrar} />
    </ProveedorDeLaMesa>
  );
}

export function Marco({ cabeza, pie = null, children }: { cabeza: ReactNode; pie?: ReactNode; children: ReactNode }) {
  return (
    <div className="be-mesaent">
      {cabeza}
      <div className="be-mesaent__hoja">{children}</div>
      {pie}
    </div>
  );
}

export function CabezaDeLaMesa({ titulo, bajada, salida }: CabezaDeLaHoja) {
  return (
    <header className="be-mesaent__cabeza">
      <h1>{titulo}</h1>
      {bajada ? <p className="be-nota">{bajada}</p> : null}
      <Enlace href={salida} className="be-redondo" aria-label="Salir de la mesa">
        <Icono nombre="cerrar" />
      </Enlace>
    </header>
  );
}

export function LaMesaQueViene() {
  return (
    <div className="be-mesaent__que-viene" aria-busy="true">
      <p className="visualmente-oculto" role="status">
        Abriendo la mesa…
      </p>
      <span className="be-espera" aria-hidden="true" />
      <span className="be-espera" aria-hidden="true" />
      <span className="be-espera" aria-hidden="true" />
    </div>
  );
}
