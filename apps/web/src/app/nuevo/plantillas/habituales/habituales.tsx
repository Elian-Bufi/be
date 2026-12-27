'use client';

/**
 * Tus habituales: los ejercicios y los alimentos que marcaste, y las sesiones y las comidas que guardaste con un nombre. Todo
 * en una sola página, porque es lo que se busca al armar un plan.
 * - **Un cambio que no quedó se dice en su sección,** y no arriba de todo: la página es larga y ahí no se vería. Lo que sí
 *   quedó va en el aviso de abajo, con «Deshacer».
 * - **Sin una de las dos áreas,** lo de esa área no se muestra.
 */
import { useMemo } from 'react';
import { EsperandoSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { useLosAlimentos } from '../../datos/comidas';
import type { EnElEstante } from '../../datos/estante';
import { ALIMENTOS, COMIDAS, EJERCICIOS, REPARTOS, SESIONES, useLoGuardado, useLoMarcado } from '../../datos/habituales';
import { useLosEjercicios } from '../../datos/plantillas';
import { textoDelPorQue, type PorQueNo, type SesionPerdida } from '../../datos/usar-estante';
import { Aviso, useAviso } from '../../piezas/aviso';
import { CabezaDePlantillas } from '../cabeza';
import { RUTA_DE_HABITUALES } from '../rutas';
import { AlimentosHabituales } from './alimentos';
import { ComidasHabituales } from './comidas';
import { EjerciciosHabituales } from './ejercicios';
import { alimentosDeLasComidas } from './lectura';
import { RepartosHabituales } from './repartos';
import { SesionesHabituales } from './sesiones';

export function Habituales() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA_DE_HABITUALES);
  return token ? <LosTuyos token={token} sesionPerdida={sesionPerdida} /> : <EsperandoSesion />;
}

const NADA: readonly never[] = [];
const loLeido = <V,>(l: EnElEstante<readonly V[], PorQueNo>): readonly V[] => (l.tipo === 'lista' ? l.valor : NADA);
const sinArea = (l: EnElEstante<unknown, PorQueNo>): boolean => l.tipo === 'falla' && l.motivo === 'SIN_AREA';

function LosTuyos({ token, sesionPerdida }: { token: string; sesionPerdida: SesionPerdida }) {
  const { aviso, avisar, cerrar } = useAviso(RUTA_DE_HABITUALES);
  const ejercicios = useLoMarcado(EJERCICIOS, token, sesionPerdida);
  const sesiones = useLoGuardado(SESIONES, token, sesionPerdida);
  const comidas = useLoGuardado(COMIDAS, token, sesionPerdida);
  const alimentos = useLoMarcado(ALIMENTOS, token, sesionPerdida);
  const repartos = useLoGuardado(REPARTOS, token, sesionPerdida);

  // Las fotos y los músculos, y lo que trae cada alimento, se piden juntos: un mismo ejercicio suele estar en las dos listas.
  const losEjercicios = useMemo(
    () => [...new Set([...loLeido(ejercicios.lectura).map((e) => e.exerciseId), ...loLeido(sesiones.lectura).flatMap((s) => Object.values(s.exercises).map((e) => e.exerciseId))])],
    [ejercicios.lectura, sesiones.lectura],
  );
  const deTusComidas = useMemo(() => alimentosDeLasComidas(loLeido(comidas.lectura)), [comidas.lectura]);
  const losAlimentos = useMemo(() => [...new Set([...loLeido(alimentos.lectura).map((a) => a.catalogItemId), ...deTusComidas])], [alimentos.lectura, deTusComidas]);
  const fichas = useLosEjercicios(token, losEjercicios, sesionPerdida);
  const queTraen = useLosAlimentos(token, losAlimentos, sesionPerdida);

  const entrena = !sinArea(ejercicios.lectura) && !sinArea(sesiones.lectura);
  const nutre = !sinArea(alimentos.lectura) && !sinArea(comidas.lectura);
  const comunes = { token, sesionPerdida, avisar };
  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrar} />
      <CabezaDePlantillas actual={RUTA_DE_HABITUALES} />
      {entrena ? <EjerciciosHabituales {...comunes} marcado={ejercicios} fichas={fichas} /> : null}
      {entrena || nutre ? (
        <div className={`be-seccion ${entrena ? '' : 'be-seccion--primera'} ${entrena && nutre ? 'be-de-a-dos' : ''}`}>
          {entrena ? (
            <div>
              <SesionesHabituales {...comunes} guardado={sesiones} fichas={fichas} />
            </div>
          ) : null}
          {nutre ? (
            <div>
              <ComidasHabituales {...comunes} guardado={comidas} alimentos={queTraen} />
              <div className="be-seccion">
                <RepartosHabituales avisar={avisar} guardado={repartos} />
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="be-vacio">{textoDelPorQue('SIN_AREA', '')}</p>
      )}
      {nutre ? <AlimentosHabituales {...comunes} marcado={alimentos} alimentos={queTraen} deTusComidas={deTusComidas} /> : null}
    </>
  );
}
