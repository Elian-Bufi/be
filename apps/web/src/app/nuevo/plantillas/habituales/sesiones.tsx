'use client';

/**
 * Tus sesiones habituales: con las fotos de sus ejercicios, cuánto llevan y los músculos que trabajan. Abierta, el cuerpo al
 * lado de la misma planilla de las plantillas.
 */
import type { SesionHabitual } from '@be/domain';
import { useMemo } from 'react';
import type { LoGuardado } from '../../datos/habituales';
import type { LosEjercicios } from '../../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { Cuerpo } from '../../piezas/cuerpo';
import { Falla } from '../../piezas/falla';
import { elDia } from '../../piezas/fecha';
import { FotoDelEjercicio } from '../../piezas/foto';
import { EscalaDePapeles } from '../../piezas/matriz';
import { nivelesDe, QueMusculos } from '../lamina';
import { Planilla } from '../planilla';
import { musculosDeTodos } from '../rotulos';
import { Guardados } from './guardados';
import { cuantoLleva, enUnRenglon, leerSesionHabitual, sesionEntera } from './lectura';

interface DeLaSesion {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly fichas: LosEjercicios;
}

export function SesionesHabituales({ guardado, avisar, ...cuenta }: DeLaSesion & { guardado: LoGuardado<SesionHabitual>; avisar: (a: AvisoDeLaPagina) => void }) {
  return (
    <Guardados
      guardado={guardado}
      avisar={avisar}
      cuales={{
        clave: 'sesiones',
        titulo: 'Bloques y sesiones',
        bajada: 'Unos pocos ejercicios que usás juntos, como una entrada en calor, o una sesión entera. Se guardan y se suman mientras armás un plan o una plantilla.',
        que: 'tus bloques y sesiones',
        falla: cuenta.fichas.estado === 'falla' ? <Falla texto={textoDelPorQue(cuenta.fichas.motivo ?? 'OTRO', 'las fotos y los músculos de los ejercicios')} reintentar={cuenta.fichas.releer} /> : null,
        siNoHay: 'Todavía no guardaste ninguno. Mientras armás un plan, en los tres puntos de un ejercicio está «Guardar en un bloque», y en los de una sesión, «Guardarla para otros planes».',
        tieneVuelta: sesionEntera,
        renglon: (h) => <Renglon {...cuenta} habitual={h} />,
        abierta: (h) => ({
          resumen: [cuantoLleva(leerSesionHabitual(h)), ...(h.copiedLoads ? ['con cargas de referencia'] : []), `guardada el ${elDia(h.updatedAt)}`].join(' · '),
          adentro: <LoQueLleva {...cuenta} habitual={h} />,
        }),
        ancho: 'grande',
      }}
    />
  );
}

/** Cuántas fotos entran al lado del nombre. */
const FOTOS = 3;

function Renglon({ habitual: h, token, sesionPerdida, fichas }: DeLaSesion & { habitual: SesionHabitual }) {
  const sesion = useMemo(() => leerSesionHabitual(h), [h]);
  const musculos = enUnRenglon(musculosDeTodos(sesion.ejercicios, fichas.zonas).principales);
  const noEsta = !sesionEntera(h);
  return (
    <>
      <span className="be-guardado__dibujo be-guardado__dibujo--fotos">
        {sesion.ejercicios.slice(0, FOTOS).map((e) => (
          <FotoDelEjercicio key={e.clave} token={token} sesionPerdida={sesionPerdida} ficha={fichas.ficha(e.exerciseId)} />
        ))}
      </span>
      <span className="be-guardado__dice">
        <strong>{h.name}</strong>
        <span>{cuantoLleva(sesion)}</span>
        {noEsta ? <small className="be-guardado__ojo">Lleva un ejercicio que ya no está en el catálogo.</small> : <small>{musculos || ' '}</small>}
      </span>
    </>
  );
}

function LoQueLleva({ habitual: h, token, sesionPerdida, fichas }: DeLaSesion & { habitual: SesionHabitual }) {
  const sesion = useMemo(() => leerSesionHabitual(h), [h]);
  const musculos = musculosDeTodos(sesion.ejercicios, fichas.zonas);
  return (
    <div className="be-habitual">
      <div className="be-habitual__cuerpo">
        <Cuerpo niveles={nivelesDe(musculos)} />
        {fichas.estado === 'falla' ? (
          <Falla texto={textoDelPorQue(fichas.motivo ?? 'OTRO', 'los músculos de sus ejercicios')} reintentar={fichas.releer} />
        ) : (
          <>
            {musculos.principales.length > 0 && musculos.acompanan.length > 0 ? <EscalaDePapeles /> : null}
            <p className="be-nota">{fichas.estado === 'lista' ? <QueMusculos {...musculos} /> : 'Leyendo sus músculos…'}</p>
          </>
        )}
      </div>
      <div>
        {sesion.indicaciones ? <p className="be-habitual__indicaciones">{sesion.indicaciones}</p> : null}
        <Planilla sesion={sesion} ejercicios={fichas} token={token} sesionPerdida={sesionPerdida} />
        <p className="be-nota be-habitual__donde">
          Entra en un plan o en una plantilla con «Sumar un bloque»: adentro de una sesión, o como otra. Lo que cambies ahí no toca lo guardado.
        </p>
      </div>
    </div>
  );
}
