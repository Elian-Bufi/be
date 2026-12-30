'use client';

/**
 * Desde dónde se puede empezar: el plan que ve hoy, en blanco, una estructura (los nombres y los días), una plantilla tuya o una de BE.
 * Es lo mismo al empezar y al cambiar de punto con el borrador abierto; lo que pasa al elegir lo decide quien lo muestra.
 */
import { PRESETS_DE_ESTRUCTURA } from '@be/domain';
import { useId, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { useLasTuyas } from '../../datos/las-tuyas';
import { useLasDeBe } from '../../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { siNoEspera } from '../../piezas/si-no-espera';
import { MiniDeBe, MiniPropia } from '../../plantillas/nueva';
import type { Punto } from './crear';
import { diasEnPalabras } from './dias';

export interface PropsDeLosPuntos {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  /** El número de la versión que ve hoy; `null`, todavía no tiene. */
  readonly planDeHoy: { readonly numero: number } | null;
  /** Las plantillas las arma BE para una persona con un objetivo. */
  readonly conPlantillas: boolean;
  /** Una plantilla no lleva días: de una estructura, solo se dicen las sesiones. */
  readonly conDias?: boolean;
  readonly deshabilitados: boolean;
  /** Qué pasa con cada estructura: al empezar arma el plan; adentro, se suma a la fase. */
  readonly notaDeLasEstructuras: string;
  readonly alElegir: (p: Punto) => void;
}

export function PuntosDePartida(p: PropsDeLosPuntos) {
  const { planDeHoy, conPlantillas, conDias = true, deshabilitados, notaDeLasEstructuras, alElegir } = p;
  return (
    <>
      <div className="be-opciones">
        {planDeHoy ? <Opcion icono="duplicar" titulo="Copiar el plan de hoy" detalle={`La versión ${planDeHoy.numero}, para seguir desde ahí`} {...{ deshabilitados }} alElegir={() => alElegir({ tipo: 'hoy' })} /> : null}
        <Opcion icono="mas" titulo="En blanco" detalle="Una fase vacía para empezar a armar" {...{ deshabilitados }} alElegir={() => alElegir({ tipo: 'blanco' })} />
      </div>
      {conPlantillas ? <LasPlantillas {...p} /> : null}
      <Partida titulo="Una estructura" nota={notaDeLasEstructuras} className="be-mesaent-estructuras">
        {PRESETS_DE_ESTRUCTURA.map((e) => (
          <button key={e.clave} type="button" className="be-opcion" {...siNoEspera(deshabilitados, () => alElegir({ tipo: 'estructura', preset: e }))}>
            <span>
              <strong>{e.nombre}</strong>
              <small>
                {e.sesiones.map((s) => s.nombre).join(', ')}
                {conDias ? ` · ${diasEnPalabras([...new Set(e.sesiones.flatMap((s) => s.dias))])}` : null}
              </small>
            </span>
          </button>
        ))}
      </Partida>
    </>
  );
}

function LasPlantillas({ token, sesionPerdida, deshabilitados, alElegir }: PropsDeLosPuntos) {
  const { estado: tuyas, recargar } = useLasTuyas(token, sesionPerdida);
  const { lectura: deBe, releer } = useLasDeBe(token, sesionPerdida);
  const comunes = { token, sesionPerdida, deshabilitada: deshabilitados };
  const enUso = tuyas.tipo === 'listo' ? tuyas.items.filter((p) => p.state === 'ACTIVE') : [];
  return (
    <>
      {tuyas.tipo === 'error' ? <Falla texto={textoDelPorQue(tuyas.motivo, 'tus plantillas')} reintentar={() => void recargar()} /> : null}
      {enUso.length > 0 ? (
        <Partida titulo="Tus plantillas" nota="Entra una copia: la plantilla no se toca. Lo que va en porcentaje toma los kilos de su 1RM, donde lo tengas.">
          {enUso.map((p) => (
            <MiniPropia key={p.templateId} {...comunes} plantilla={p} alElegir={() => alElegir({ tipo: 'tuya', plantilla: p })} />
          ))}
        </Partida>
      ) : null}
      {deBe.tipo === 'falla' ? <Falla texto={textoDelPorQue(deBe.motivo, 'las plantillas de BE')} reintentar={releer} /> : null}
      {deBe.tipo === 'lista' && deBe.valor.length > 0 ? (
        <Partida titulo="Plantillas de BE" nota="Con sus fases, listas para ajustar. Las cargas salen de su 1RM, donde lo tengas.">
          {deBe.valor.map((p) => (
            <MiniDeBe key={p.key} {...comunes} plantilla={p} alElegir={() => alElegir({ tipo: 'be', plantilla: p })} />
          ))}
        </Partida>
      ) : null}
      {tuyas.tipo === 'cargando' || deBe.tipo === 'cargando' ? (
        <p className="be-nota" role="status">
          Leyendo las plantillas…
        </p>
      ) : null}
    </>
  );
}

function Opcion({ icono, titulo, detalle, deshabilitados, alElegir }: { icono: 'mas' | 'duplicar'; titulo: string; detalle: string; deshabilitados: boolean; alElegir: () => void }) {
  return (
    <button type="button" className="be-opcion" {...siNoEspera(deshabilitados, alElegir)}>
      <span className="be-opcion__icono">
        <Icono nombre={icono} />
      </span>
      <span>
        <strong>{titulo}</strong>
        <small>{detalle}</small>
      </span>
    </button>
  );
}

function Partida({ titulo, nota, className = '', children }: { titulo: string; nota: string; className?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={`be-partida ${className}`} aria-labelledby={id}>
      <h3 id={id}>{titulo}</h3>
      <p className="be-nota">{nota}</p>
      <div className="be-minis">{children}</div>
    </section>
  );
}
