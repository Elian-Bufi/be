'use client';

/**
 * Aplicar una revisión, la parte que se dibuja (crítica de Elián del 2026-12-10): la comparten la lista de Revisiones de
 * cada área y el cajón «De a una». Las reglas y los textos están en `aplicar-la-revision.ts`.
 * - `useAplicarLaRevision`: la escritura, con la clave del intento. «Sobre el borrador» es otro pedido y usa otra clave.
 * - `NoSeAplicaConSalida`: la causa concreta de que no se pueda aplicar, con su salida (abrir el borrador, usarlo para el
 *   ajuste, ir al plan o actualizar).
 */
import { useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Aviso } from '../../../components/formulario';
import { api, type Resultado } from '../../../lib/api';
import { mensajeDeFallo, useClaveDeIntento } from '../../../lib/intento';
import { COPY_APLICAR, porQueNoSeAplica, textoDeLaAplicacion, type AreaQueSeRevisa, type NoSeAplica } from './aplicar-la-revision';

export interface Aplicada {
  readonly texto: string;
  /** La aplicación dejó un borrador del plan (nuevo, o el que ya estaba): quien la muestra lo abre. */
  readonly borrador: boolean;
}

export function useAplicarLaRevision({
  area,
  revisionId,
  token,
  sesionPerdida,
  accesoRetirado = () => false,
  enPalabras,
  alAplicar,
}: {
  area: AreaQueSeRevisa;
  /** La revisión; `null` si todavía no está registrada (el informe la registra y la aplica en el mismo gesto). */
  revisionId: string | null;
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  accesoRetirado?: (r: Resultado<unknown>) => boolean;
  /** La fecha del borrador que ya estaba, dicha. */
  enPalabras: (instante: string) => string;
  alAplicar: (hecho: Aplicada) => void;
}) {
  const intento = useClaveDeIntento();
  const [aplicando, setAplicando] = useState(false);
  const [noSeAplica, setNoSeAplica] = useState<NoSeAplica | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);

  /** Devuelve por qué no se aplicó (para quien no se queda a mostrarlo, como el formulario al registrar), o `null`. */
  async function aplicar(sobreElBorrador = false, id: string | null = revisionId): Promise<string | null> {
    if (!id) return null;
    setAplicando(true);
    setFallo(null);
    setNoSeAplica(null);
    const clave = intento.actual(sobreElBorrador ? 'sobre-el-borrador' : null);
    const r = area === 'nutrition' ? await api.aplicarRevision(token, id, clave, sobreElBorrador) : await api.aplicarRevisionDeEntrenamiento(token, id, clave, sobreElBorrador);
    intento.registrar(r);
    setAplicando(false);
    // Una escritura denegada retira el contenido de la pestaña entera (B10-06:1145-1148).
    if (sesionPerdida(r) || accesoRetirado(r)) return null;
    if (!r.ok) {
      const causa = porQueNoSeAplica(r, area, enPalabras);
      if (causa) setNoSeAplica(causa);
      else setFallo(mensajeDeFallo(r));
      return causa?.mensaje ?? mensajeDeFallo(r);
    }
    const a = r.datos.data.application;
    alAplicar({ texto: textoDeLaAplicacion(area, a), borrador: Boolean(a.createdPlanId) });
    return null;
  }

  return { aplicar, aplicando, noSeAplica, fallo };
}

/**
 * Cómo se llega al plan del área: dentro del área, cambiando de vista; desde el cajón, con un enlace (que guarda el lugar
 * en la cola al salir).
 */
export type AlPlan = { readonly ir: () => void } | { readonly href: string; readonly alSalir: () => void };

function BotonAlPlan({ alPlan, texto, marca }: { alPlan: AlPlan; texto: string; marca?: string }) {
  const atributos = marca ? { [`data-${marca}`]: '' } : {};
  return 'href' in alPlan ? (
    <Enlace className="boton boton--secundario boton--con-flecha" href={alPlan.href} onClick={alPlan.alSalir} {...atributos}>
      {texto}
    </Enlace>
  ) : (
    <button type="button" className="boton boton--secundario boton--con-flecha" data-navega onClick={alPlan.ir} {...atributos}>
      {texto}
    </button>
  );
}

/** La causa, con sus salidas: abrir el borrador o usarlo para el ajuste, ir al plan, o volver a leer. */
export function NoSeAplicaConSalida({
  causa,
  aplicando,
  alPlan,
  onUsarElBorrador,
  onActualizar,
}: {
  causa: NoSeAplica;
  aplicando: boolean;
  alPlan: AlPlan;
  onUsarElBorrador: () => void;
  onActualizar?: () => void;
}) {
  return (
    <Aviso tipo="error">
      <p data-no-se-aplica>{causa.mensaje}</p>
      {causa.borrador || causa.irAlPlan || (causa.actualizar && onActualizar) ? (
        <div className="acciones acciones--en-linea">
          {causa.borrador ? (
            <>
              <BotonAlPlan alPlan={alPlan} texto={COPY_APLICAR.abrirElBorrador} marca="abrir-el-borrador" />
              {causa.usarElBorrador ? (
                <button type="button" className="boton boton--discreto" data-usar-el-borrador onClick={onUsarElBorrador} disabled={aplicando} aria-busy={aplicando}>
                  {aplicando ? COPY_APLICAR.aplicando : COPY_APLICAR.usarElBorrador}
                </button>
              ) : null}
            </>
          ) : null}
          {causa.irAlPlan ? <BotonAlPlan alPlan={alPlan} texto={COPY_APLICAR.irAlPlan} /> : null}
          {causa.actualizar && onActualizar ? (
            <button type="button" className="boton boton--discreto" onClick={onActualizar}>
              {COPY_APLICAR.actualizar}
            </button>
          ) : null}
        </div>
      ) : null}
    </Aviso>
  );
}