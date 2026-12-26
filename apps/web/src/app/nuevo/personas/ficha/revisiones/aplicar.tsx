'use client';

/**
 * Aplicar una revisión que ya está registrada: hasta ahí el plan no cambió ni quedó acordada la próxima. Qué hace cada resultado y por
 * qué puede no poderse lo dice `aplicar-la-revision.ts`, el mismo de siempre.
 * - **Si deja un borrador del plan, se abre:** ajustarlo es lo que sigue. Si mientras tanto se fue a otra pantalla, no se la mueve.
 * - **Cerrar el seguimiento pregunta una vez más:** ese no se vuelve a abrir; el próximo plan que se active empieza otro.
 * - **Si no se puede, va la causa con su salida:** abrir el borrador que ya estaba, usarlo para este ajuste, ir al plan o actualizar.
 */
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useAntesDeSalir } from '../../../../../components/salida-segura';
import { Enlace } from '../../../../../components/enlace';
import { fechaEnZona } from '../../../../../lib/formato';
import { mensajeDeFallo } from '../../../../../lib/intento';
import { COPY_APLICAR, porQueNoSeAplica, queHaceElBoton, textoDeLaAplicacion, type AreaQueSeRevisa, type NoSeAplica } from '../../../../pro/advisees/aplicar-la-revision';
import { useGuardar } from '../../../datos/guardar';
import { aplicarLaRevision } from '../../../datos/guardar-revisiones';
import type { DeQuien } from '../../../datos/revisiones';
import { useSigueAca } from '../../../datos/usar-estante';
import { siNoEspera } from '../../../piezas/si-no-espera';
import { AREA } from '../../lectura';
import { paraSeguirElBorrador } from './caminos';
import type { AreaConRevision, Resultado } from './lectura';

export const enLosContratos = (area: AreaConRevision): AreaQueSeRevisa => AREA[area].dominio as AreaQueSeRevisa;

/** Por qué no se aplicó: una causa que se conoce, con su salida, o un corte. */
export type PorQueNoSeAplico = NoSeAplica | { readonly fallo: string };

/** La que se acaba de registrar o de aplicar. Mientras no hay nada que decir (`dice` en nulo), se está aplicando. */
export interface Recien {
  readonly id: string;
  readonly dice: string | null;
  readonly porQueNo: PorQueNoSeAplico | null;
}

/** `alAplicar` recibe cuál y lo que pasó, ya dicho. Si dejó un borrador del plan, además se abre. */
export function useAplicar(quien: DeQuien, alAplicar: (id: string, texto: string) => void) {
  const { guardando, guardar } = useGuardar();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const sigueAca = useSigueAca();
  /** Se aplicó: el botón sigue esperando hasta que se vuelve a leer o la página cambia, y un segundo toque no pide otra. */
  const [yendo, setYendo] = useState(false);
  const [porQueNo, setPorQueNo] = useState<PorQueNoSeAplico | null>(null);
  /** `null` si se aplicó. */
  const aplicar = async (area: AreaConRevision, id: string, sobreElBorrador = false): Promise<PorQueNoSeAplico | null> => {
    setPorQueNo(null);
    setYendo(false);
    const r = await guardar(() => aplicarLaRevision(quien.token, area, id, sobreElBorrador));
    if (quien.sesionPerdida(r)) return null;
    if (!r.ok) {
      const no = porQueNoSeAplica(r, enLosContratos(area), (i) => fechaEnZona(i, quien.zona)) ?? { fallo: mensajeDeFallo(r) };
      setPorQueNo(no);
      return no;
    }
    const hecha = r.datos.data.application;
    const borrador = hecha.createdPlanId;
    setYendo(true);
    if (borrador && sigueAca()) antesDeSalir(() => router.push(paraSeguirElBorrador(quien.id, area, borrador)));
    alAplicar(id, textoDeLaAplicacion(enLosContratos(area), hecha));
    return null;
  };
  return { aplicar, aplicando: guardando || yendo, porQueNo };
}

/** `noSePudo`, por qué no se aplicó al registrarla. `children`, lo otro que se puede hacer con ella, al lado del botón. */
export function AplicarLa({ quien, area, revisionId, resultado, noSePudo, alAplicar, alActualizar, children }: { quien: DeQuien; area: AreaConRevision; revisionId: string; resultado: Resultado; noSePudo: PorQueNoSeAplico | null; alAplicar: (id: string, texto: string) => void; alActualizar: () => void; children?: ReactNode }) {
  const { aplicar, aplicando, porQueNo: deAca } = useAplicar(quien, alAplicar);
  const [toco, setToco] = useState(false);
  const porQueNo = toco ? deAca : noSePudo;
  const [preguntando, setPreguntando] = useState(false);
  const { boton, linea } = queHaceElBoton(resultado);
  const alTocar = (sobreElBorrador = false) => {
    if (resultado === 'FINALIZE' && !preguntando) return setPreguntando(true);
    setToco(true);
    void aplicar(area, revisionId, sobreElBorrador);
  };
  return (
    <>
      <p>
        <strong>Falta aplicarla.</strong> {preguntando ? `Se cierra el seguimiento de ${AREA[area].nombre} y el plan deja de regir. La historia queda; si más adelante activás un plan, empieza otro.` : linea}
      </p>
      <div className="be-rev-falta__botones">
        <button type="button" className="be-boton" {...siNoEspera(aplicando, () => alTocar())}>
          {aplicando ? COPY_APLICAR.aplicando : preguntando ? 'Sí, cerrarlo' : boton}
        </button>
        {preguntando ? (
          <button key="no" type="button" className="be-boton be-boton--secundario" {...siNoEspera(aplicando, () => setPreguntando(false))}>
            Ahora no
          </button>
        ) : (
          children
        )}
      </div>
      {porQueNo ? <NoSePudo quien={quien} area={area} porQueNo={porQueNo} aplicando={aplicando} alUsarElBorrador={() => alTocar(true)} alActualizar={alActualizar} /> : null}
    </>
  );
}

/** La causa, y lo que se puede hacer con ella. */
export function NoSePudo({ quien, area, porQueNo, aplicando, alUsarElBorrador, alActualizar }: { quien: DeQuien; area: AreaConRevision; porQueNo: PorQueNoSeAplico; aplicando: boolean; alUsarElBorrador: () => void; alActualizar: () => void }) {
  if ('fallo' in porQueNo) return <p className="be-rev-no-se-pudo" role="alert">{porQueNo.fallo}</p>;
  const { mensaje, borrador, usarElBorrador, irAlPlan, actualizar } = porQueNo;
  const elPlan = paraSeguirElBorrador(quien.id, area, null);
  return (
    <div className="be-rev-no-se-pudo" role="alert">
      <p>{mensaje}</p>
      {borrador || irAlPlan || actualizar ? (
        <div className="be-rev-falta__botones">
          {borrador ? (
            <Enlace href={elPlan} className="be-boton be-boton--secundario be-boton--compacto">
              {COPY_APLICAR.abrirElBorrador}
            </Enlace>
          ) : null}
          {usarElBorrador ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(aplicando, alUsarElBorrador)}>
              {COPY_APLICAR.usarElBorrador}
            </button>
          ) : null}
          {irAlPlan ? (
            <Enlace href={elPlan} className="be-boton be-boton--secundario be-boton--compacto">
              {COPY_APLICAR.irAlPlan}
            </Enlace>
          ) : null}
          {actualizar ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alActualizar}>
              {COPY_APLICAR.actualizar}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
