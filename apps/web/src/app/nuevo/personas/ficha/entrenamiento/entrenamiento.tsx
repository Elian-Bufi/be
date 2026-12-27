'use client';

/**
 * Entrenamiento de una persona: cómo viene, su trabajo y su esfuerzo, el plan y sus registros. Arriba de lo que se mire se abren, de a uno, un día (`?dia=`) o un ejercicio
 * (`?ejercicio=`): por la dirección, también desde las otras vistas de la pestaña y desde General.
 */
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { textoDelPorQue, type PorQueNo } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { useAlVolver } from '../../../piezas/usar-al-volver';
import { useEnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { pestanaDe, vistaDe } from '../rutas';
import { useFicha } from '../usar-ficha';
import { ComoViene } from './como-viene';
import { EL_DIA, EL_EJERCICIO, unDia as unDiaQueExiste } from './direccion';
import { ElDiaAbierto } from './el-dia';
import { ElEjercicioAbierto } from './el-ejercicio';
import { ElPlanDeEntrenamiento } from './plan/el-plan';
import { Registros } from './registros';
import { TrabajoYEsfuerzo } from './trabajo-y-esfuerzo';
import { useLoHecho } from './usar-lo-hecho';

export function Entrenamiento() {
  const parametros = useSearchParams();
  const vista = vistaDe(pestanaDe(usePathname()), parametros.get('vista'));
  const unDia = useEnLaDireccion(EL_DIA, parametros);
  const unEjercicio = useEnLaDireccion(EL_EJERCICIO, parametros);
  const { filtros } = unDia;
  const dia = unDiaQueExiste(unDia.abierto);
  // Un día de hace más de un año, abierto por un enlace, también se lee.
  const desde = [filtros.desde, dia].filter((d) => d !== null).sort()[0] ?? null;
  const { lectura, releer } = useLoHecho(desde, true);
  useAlVolver(() => releer(true));

  // El plan no espera a lo que hizo: con eso dice, además, qué días suele ir y qué sigue.
  const elPlan = vista === 'plan' ? <ElPlanDeEntrenamiento lo={lectura.tipo === 'lista' ? lectura.valor : null} mira={unDia.filtros} alAbrirElEjercicio={unEjercicio.abrir} /> : null;
  if (lectura.tipo !== 'lista') {
    const abierto = dia !== null || unEjercicio.abierto !== null;
    return (
      <>
        {lectura.tipo === 'falla' ? <NoSeLeyo motivo={lectura.motivo} reintentar={releer} /> : elPlan && !abierto ? null : <LoQueViene />}
        {elPlan}
      </>
    );
  }
  const lo = lectura.valor;
  return (
    <>
      {lectura.sinActualizar ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={() => releer(true)} /> : null}
      {vista === 'como-viene' ? <ComoViene lo={lo} dia={filtros.cuerpo} alMirarUnDia={(cuerpo) => unDia.filtrar((f) => ({ ...f, cuerpo }))} alAbrirElDia={unDia.abrir} alAbrirElEjercicio={unEjercicio.abrir} /> : null}
      {vista === 'trabajo' ? <TrabajoYEsfuerzo lo={lo} alAbrirElEjercicio={unEjercicio.abrir} /> : null}
      {vista === 'registros' ? <Registros lo={lo} filtros={filtros} alFiltrar={(nuevos) => unDia.filtrar((f) => ({ ...f, desde: nuevos.desde, hasta: nuevos.hasta, version: nuevos.version, con: nuevos.con, que: nuevos.que }))} alAbrirElDia={unDia.abrir} /> : null}
      {elPlan}
      {dia ? <ElDiaAbierto lo={lo} dia={dia} alIr={unDia.abrir} alAbrirElEjercicio={unEjercicio.abrir} alCerrar={unDia.cerrar} /> : null}
      {unEjercicio.abierto ? <ElEjercicioAbierto lo={lo} clave={unEjercicio.abierto} alAbrirElDia={unDia.abrir} alCerrar={unEjercicio.cerrar} /> : null}
    </>
  );
}

function NoSeLeyo({ motivo, reintentar }: { motivo: PorQueNo; reintentar: () => void }) {
  const { avisarSinAcceso } = useFicha();
  // Se dejó de poder ver mientras se miraba: el marco vuelve a preguntar qué se comparte.
  const noEsta = motivo === 'NO_ESTA';
  useEffect(() => {
    if (noEsta) avisarSinAcceso();
  }, [noEsta, avisarSinAcceso]);
  return <Falla texto={textoDelPorQue(motivo, 'sus sesiones')} reintentar={reintentar} />;
}

/** Mientras llega: el lugar de la frase, de los controles y del cuerpo, para que nada salte. */
function LoQueViene() {
  return (
    <div className="be-entreno-que-viene" aria-busy="true">
      <p className="visualmente-oculto" role="status">
        Leyendo sus sesiones…
      </p>
      <i className="be-espera" />
      <i className="be-espera" />
      <i className="be-espera" />
    </div>
  );
}
