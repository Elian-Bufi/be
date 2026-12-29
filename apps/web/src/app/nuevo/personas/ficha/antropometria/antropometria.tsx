'use client';

/**
 * Antropometría, adentro de la ficha: cómo viene, las tomas y sus medidas, y las fotos. Lee una vez y elige qué se mira
 * (`?vista=`); una toma abierta (`&toma=`) va en un cajón encima de cualquiera de las vistas.
 * - **La toma nueva** se carga en una mesa a pantalla entera (`cargar-toma.tsx`), y la lámina se arma en otra (`armar-lamina.tsx`), encima de lo
 *   que se estaba mirando.
 * - **Lo que no se leyó entero se dice:** tomas de otro profesional, tomas más viejas que las que entran.
 */
import { COPY_ANTROPOMETRIA, COPY_DESDE_EL_INICIO } from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { Icono } from '../../../../../components/icono';
import { useSesion } from '../../../../../lib/sesion';
import { releerSiHayUna, useLoMedido } from '../../../datos/antropometria';
import { useLosChequeos } from '../../../datos/fotos-de-chequeo';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Aviso, useAviso } from '../../../piezas/aviso';
import { Falla } from '../../../piezas/falla';
import { useAlVolver } from '../../../piezas/usar-al-volver';
import { elDiaCivil } from '../../lectura';
import { RUTA_DE_LA_FICHA } from '../rutas';
import { useFicha } from '../usar-ficha';
import { enMedidas } from './al-lado-de-la-mesa';
import { Lamina, useArmando, type LoQueSeArma } from './armar-lamina';
import { Calculos } from './calculos';
import { CargarToma, type ComoQuedo } from './cargar-toma';
import { ComoViene } from './como-viene';
import { hayCopia, leerLaCopia, QUEDO_EN_LA_PESTANA } from './copia-de-la-mesa';
import { CuerpoEn3D, useCuerpoEn3D, type ElCuerpoEn3D } from './cuerpo-en-3d';
import { Fotos } from './fotos';
import { OtraToma, useLaEmpezada } from './otra-toma';
import { TomaAbierta } from './toma-abierta';
import { Tomas } from './tomas';
import { LaFiguraSabida } from './una-foto';
import { useFigura, useMirando, useOrdenado, type LoLeido, type QueSeMira } from './usar-lo-leido';

export function Antropometria() {
  return <LoQueSeMidio mira={useMirando()} arma={useArmando()} en3D={useCuerpoEn3D()} />;
}

function LoQueSeMidio({ mira, arma, en3D }: { mira: QueSeMira; arma: LoQueSeArma; en3D: ElCuerpoEn3D }) {
  const { token, sesionPerdida, id, hoy, zona, avisarSinAcceso, releer: releerLaFicha } = useFicha();
  const [cargando, setCargando] = useState(false);
  const identidadId = useSesion().sesion?.identidadId ?? null;
  // Quedó algo escrito y sin guardar en esta pestaña (la sesión venció a mitad de la carga): la mesa se abre sola y lo ofrece.
  useEffect(() => {
    if (identidadId && leerLaCopia(identidadId, id, Date.now())) setCargando(true);
  }, [identidadId, id]);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(`${RUTA_DE_LA_FICHA}/antropometria`);
  const medido = useLoMedido(token, id, hoy, zona, sesionPerdida);
  const chequeos = useLosChequeos(token, id, sesionPerdida);
  const [releerLoMedido, releerLasFotos] = [medido.enSilencio, chequeos.enSilencio];
  useAlVolver(
    useCallback(() => {
      releerLoMedido();
      releerLasFotos();
    }, [releerLoMedido, releerLasFotos]),
  );
  const ordenado = useOrdenado(medido.lectura.tipo === 'lista' ? medido.lectura.valor : null, chequeos.lectura.tipo === 'lista' ? chequeos.lectura.valor : null, zona);
  const { figura, sabida, elegir } = useFigura(ordenado?.evolucion ?? null);
  // Se dejó de poder ver mientras se miraba: el marco vuelve a preguntar qué se comparte.
  const noEsta = medido.lectura.tipo === 'falla' && medido.lectura.motivo === 'NO_ESTA';
  useEffect(() => {
    if (noEsta) avisarSinAcceso();
  }, [noEsta, avisarSinAcceso]);

  const cerrarLaMesa = (conDudas: boolean) => {
    setCargando(false);
    releerSiHayUna(token, id, sesionPerdida);
    if (conDudas) releerLoMedido();
  };
  const alQuedar = (como: ComoQuedo) => {
    cerrarLaMesa(false);
    if ('paraDespues' in como) return avisar({ texto: `La toma quedó para seguirla, con ${enMedidas(como.paraDespues)}. No es parte de su historia hasta que la registres.` });
    releerLoMedido();
    releerLaFicha();
    if ('deAlla' in como) return mira.abrir(como.deAlla);
    avisar({ texto: loQueQuedo(como), accion: { texto: 'Ver la toma', alTocar: () => mira.abrir(como.registrada) } });
  };

  const { abrir: abrirLaMesa } = arma;
  const armarLaLamina = useCallback((toma: string | null) => abrirLaMesa('circunferencias', (a) => ({ ...a, de: toma })), [abrirLaMesa]);
  const { vista } = mira.filtros;
  // Las fotos no dependen de las tomas: se ven aunque no haya ninguna, o aunque no se hayan podido leer.
  if (vista === 'fotos') {
    const conMedidas: LoLeido | null = ordenado ? { ...ordenado, figura, figuraSabida: sabida !== null, alElegirFigura: elegir, armarLaLamina, releer: releerLoMedido } : null;
    return (
      <div className="be-antropo">
        <LaFiguraSabida.Provider value={sabida}>
          <Fotos key={id} leido={conMedidas} lectura={chequeos.lectura} releer={chequeos.releer} mira={mira} />
          {mira.abierto && conMedidas ? <TomaAbierta leido={conMedidas} tomaId={mira.abierto} mira={mira} /> : null}
        </LaFiguraSabida.Provider>
        {arma.abierto && conMedidas && conMedidas.tomas.length > 0 ? <Lamina key={id} leido={conMedidas} arma={arma} /> : null}
      </div>
    );
  }
  if (medido.lectura.tipo === 'falla') {
    // La mesa necesita lo leído: sin eso no se abre. Si se dejó de poder ver y había algo escrito, se dice dónde quedó (cuando deja de
    // compartirse el área entera lo dice el marco, que saca toda la sección). De una caída cualquiera no se dice: al reintentar, la mesa lo ofrece.
    const quedoEscrito = medido.lectura.motivo === 'NO_ESTA' && identidadId !== null && hayCopia(identidadId, id, Date.now());
    return (
      <>
        {quedoEscrito ? <Falla texto={QUEDO_EN_LA_PESTANA} /> : null}
        <Falla texto={textoDelPorQue(medido.lectura.motivo, 'sus tomas')} reintentar={medido.releer} />
      </>
    );
  }
  if (!ordenado) return <QueViene />;
  const leido: LoLeido = { ...ordenado, figura, figuraSabida: sabida !== null, alElegirFigura: elegir, armarLaLamina, releer: releerLoMedido };
  const abierta = mira.abierto;
  return (
    <div className="be-antropo">
      {medido.lectura.tipo === 'lista' && medido.lectura.sinActualizar ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={medido.enSilencio} /> : null}
      {leido.tomas.length === 0 ? <SinTomas alCargar={() => setCargando(true)} /> : vista === 'tomas' ? <Tomas leido={leido} mira={mira} alCargar={() => setCargando(true)} /> : vista === 'calculos' ? <Calculos leido={leido} mira={mira} /> : <ComoViene leido={leido} mira={mira} alVerloEn3D={() => en3D.abrir('3d')} />}
      <LoQueFaltaDecir leido={leido} />
      <LaFiguraSabida.Provider value={sabida}>{abierta ? <TomaAbierta leido={leido} tomaId={abierta} mira={mira} /> : null}</LaFiguraSabida.Provider>
      {arma.abierto && leido.tomas.length > 0 ? <Lamina key={id} leido={leido} arma={arma} /> : null}
      {en3D.abierto && leido.tomas.length > 0 ? <CuerpoEn3D key={`cuerpo-${id}`} leido={leido} alCerrar={en3D.cerrar} /> : null}
      {cargando ? <CargarToma leido={leido} sexoElegido={mira.filtros.ecuaciones === null ? null : mira.filtros.ecuaciones === 'mujer' ? 'MUJER' : 'HOMBRE'} alQuedar={alQuedar} alCerrar={cerrarLaMesa} /> : null}
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
    </div>
  );
}

/** Lo que pasó al registrar: con cuántos cálculos y, si alguno no quedó, dónde se vuelve a probar. */
function loQueQuedo({ seguidos }: Extract<ComoQuedo, { registrada: string }>): string {
  if (!seguidos) return 'La toma quedó registrada. Sus cálculos se guardan desde Cálculos.';
  const { quedaron, fallidos } = seguidos;
  const suyos = quedaron === 0 ? '' : quedaron === 1 ? ' Con ella quedó 1 cálculo.' : ` Con ella quedaron ${quedaron} cálculos.`;
  return `${COPY_ANTROPOMETRIA.registroHecho}${suyos}${fallidos.length > 0 ? ` No pudimos confirmar ${fallidos.length === 1 ? 'uno' : fallidos.length}: miralo en Cálculos.` : ''}`;
}

function SinTomas({ alCargar }: { alCargar: () => void }) {
  const empezada = useLaEmpezada();
  return (
    <div className="be-vacio">
      <p>{COPY_ANTROPOMETRIA.sinEvaluaciones}</p>
      {empezada.dicha ? <p className="be-nota">{empezada.dicha}</p> : null}
      <OtraToma empezada={empezada} alCargar={alCargar} />
    </div>
  );
}

/** Lo que cambia cómo se lee lo de arriba. Casi siempre no hay nada que decir. */
function LoQueFaltaDecir({ leido }: { leido: LoLeido }) {
  const { hoy } = useFicha();
  const notas = [
    leido.hayDeOtros ? COPY_DESDE_EL_INICIO.parcial.replace('en la tabla', 'en estos números') : null,
    leido.todo ? null : `Hay tomas más viejas que no se leyeron: lo que se compara empieza el ${elDiaCivil(leido.medidas[0]?.puntos[0]?.dia ?? leido.tomas[0]?.dia ?? hoy, hoy)}.`,
  ].filter((n) => n !== null);
  return notas.length === 0 ? null : (
    <ul className="be-antropo__avisos">
      {notas.map((n) => (
        <li key={n} className="be-nota">
          <Icono nombre="info" tamano={15} />
          {n}
        </li>
      ))}
    </ul>
  );
}

function QueViene() {
  return (
    <div className="be-antropo" role="status" aria-busy="true">
      <span className="visualmente-oculto">Leyendo sus tomas…</span>
      <span className="be-espera be-antropo__que-viene" aria-hidden="true" />
      <span className="be-espera be-antropo__que-viene" aria-hidden="true" />
    </div>
  );
}
