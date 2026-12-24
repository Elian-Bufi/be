'use client';

/**
 * «Usarla con alguien»: elegir a quién, ver qué cambia y crear el borrador de su plan. Es la misma ventana para cualquier
 * plantilla, de entrenamiento o de comidas: cada una trae lo que leyó de la persona, qué cambia y con qué operación nace el
 * borrador (`crear`).
 * - **A la persona no le llega nada:** es un borrador, y se activa desde su ficha.
 * - **Lo que lo impide se dice con su salida:** ya hay un borrador abierto (es uno a la vez) o todavía no tiene un objetivo.
 */
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Enlace } from '../../../components/enlace';
import { useAntesDeSalir } from '../../../components/salida-segura';
import type { EnElEstante } from '../datos/estante';
import type { AreaDeTrabajo, UnaPersona } from '../datos/personas';
import { textoDelPorQue, useSigueAca, type PorQueNo, type SesionPerdida } from '../datos/usar-estante';
import { Falla } from './falla';
import { ElegirPersona } from './personas';
import { Cancelar, Ventana } from './ventana';

/** Cómo terminó el pedido de crear el borrador. */
export type ComoSalio =
  /** `aviso`: lo que conviene decir al llegar a su plan, si hay algo. */
  | { readonly tipo: 'listo'; readonly aviso: string | null }
  | { readonly tipo: 'sesion-perdida' }
  /** Algo cambió en el medio: casi siempre, que ya hay un borrador. `siNo`: qué decir si no era eso. */
  | { readonly tipo: 'cambio'; readonly siNo: string }
  | { readonly tipo: 'falla'; readonly texto: string };
export type CrearElBorrador = (personaId: string, objectiveVersionId: string) => Promise<ComoSalio>;
/** Su plan o su objetivo cambió mientras se miraba, y no fue porque apareció un borrador. */
export const SU_PLAN_CAMBIO = 'Su plan cambió hace un momento: mirá cómo quedó y volvé a intentar.';

/** Lo que cambia de un área a la otra: dónde está su plan, dónde se escribe su objetivo y cómo se dice. */
export interface SuArea {
  readonly area: AreaDeTrabajo;
  readonly sinObjetivo: string;
  readonly hrefDeSuPlan: (personaId: string) => string;
  readonly hrefDeSuFicha: (personaId: string) => string;
  /** El borrador ya se creó: lo que se había leído de su plan no vale, y se avisa donde se lo muestre. */
  readonly alCrearlo: (aviso: string | null) => void;
}

interface Leido<V> {
  readonly lectura: EnElEstante<V, PorQueNo>;
  readonly releer: (deNuevo?: boolean) => void;
}

export function VentanaDeUsarla({
  token,
  identidadId,
  sesionPerdida,
  ancho = 'media',
  suArea,
  persona,
  alElegir,
  plan,
  objetivo,
  enunciado,
  crear,
  alCerrar,
  children,
}: {
  /** `grande`: si lo que cambia lleva un dibujo que en una más angosta no se lee. */
  ancho?: 'media' | 'grande';
  token: string;
  identidadId: string;
  sesionPerdida: SesionPerdida;
  suArea: SuArea;
  persona: UnaPersona | null;
  alElegir: (p: UnaPersona | null) => void;
  /** Lo leído de esa persona: si hay un borrador abierto y para qué objetivo nace. */
  plan: Leido<{ readonly enPreparacion: string | null }>;
  objetivo: Leido<{ readonly versionId: string } | null>;
  /** Su objetivo, dicho en un renglón. */
  enunciado: ReactNode;
  crear: CrearElBorrador;
  alCerrar: () => void;
  /** Qué cambia con ella: se ve cuando ya se sabe que se puede. */
  children: ReactNode;
}) {
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const suObjetivo = objetivo.lectura.tipo === 'lista' ? objetivo.lectura.valor : null;
  const seLeyo = plan.lectura.tipo === 'lista' && objetivo.lectura.tipo === 'lista';
  const libre = plan.lectura.tipo === 'lista' && plan.lectura.valor.enPreparacion === null;

  const crearElBorrador = async () => {
    if (!persona || !suObjetivo || !libre || creando) return;
    setCreando(true);
    setError(null);
    const r = await crear(persona.id, suObjetivo.versionId);
    if (r.tipo === 'sesion-perdida') return;
    if (r.tipo === 'listo') {
      suArea.alCrearlo(r.aviso);
      // Si mientras se creaba se fue a otra página, no se la mueve: el borrador ya está en su plan.
      if (!sigueAca()) return;
      // Sigue «creando» hasta que la página cambia: un segundo toque en el medio no pide otro.
      return antesDeSalir(() => router.push(suArea.hrefDeSuPlan(persona.id)));
    }
    setCreando(false);
    if (r.tipo === 'cambio') {
      plan.releer(true);
      objetivo.releer(true);
    }
    setError(r.tipo === 'cambio' ? r.siNo : r.texto);
  };

  return (
    <Ventana
      titulo="Usarla con alguien"
      bajada="Nace un borrador en su plan. No lo ve hasta que lo actives."
      ancho={ancho}
      enviando={creando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" aria-disabled={creando || undefined} disabled={!persona || !suObjetivo || !libre} onClick={() => void crearElBorrador()}>
            {creando ? 'Creando…' : 'Crear el borrador'}
          </button>
        </>
      }
    >
      <div className="be-usar">
        <ElegirPersona
          token={token}
          identidadId={identidadId}
          sesionPerdida={sesionPerdida}
          area={suArea.area}
          etiqueta="Con quién"
          elegida={persona}
          deshabilitado={creando}
          alElegir={(p) => {
            alElegir(p);
            setError(null);
          }}
        />
        {persona && plan.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(plan.lectura.motivo, 'su plan de hoy')} reintentar={plan.releer} /> : null}
        {persona && objetivo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(objetivo.lectura.motivo, 'su objetivo')} reintentar={objetivo.releer} /> : null}
        {persona && !seLeyo && plan.lectura.tipo !== 'falla' && objetivo.lectura.tipo !== 'falla' ? <EsperaDeLaPersona /> : null}
        {persona && seLeyo ? (
          !libre ? (
            <div className="be-aparte">
              <p>
                <strong>Ya tiene un plan en preparación.</strong> Es uno a la vez: seguí ese o descartalo, y después usá la plantilla.
              </p>
              <Enlace className="be-boton be-boton--secundario be-boton--compacto" href={suArea.hrefDeSuPlan(persona.id)}>
                Abrir ese borrador
              </Enlace>
            </div>
          ) : !suObjetivo ? (
            <div className="be-aparte">
              <p>
                <strong>{suArea.sinObjetivo}</strong> Un plan nace para uno: escribilo en su ficha y volvé.
              </p>
              <Enlace className="be-boton be-boton--secundario be-boton--compacto" href={suArea.hrefDeSuFicha(persona.id)}>
                Ir a su ficha
              </Enlace>
            </div>
          ) : (
            <>
              <p className="be-usar__objetivo">
                <small>Su objetivo</small>
                {enunciado}
              </p>
              {children}
            </>
          )
        ) : null}
        {/* Si lo que cambió fue que ya hay un borrador, el recuadro de arriba lo dice con su salida. */}
        {error && (libre || plan.lectura.tipo !== 'lista') ? <Falla texto={error} /> : null}
      </div>
    </Ventana>
  );
}

export function EsperaDeLaPersona() {
  return (
    <div className="be-usar__espera" role="status">
      <span className="visualmente-oculto">Leyendo su plan y su objetivo…</span>
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className="be-espera" aria-hidden="true" />
      ))}
    </div>
  );
}
