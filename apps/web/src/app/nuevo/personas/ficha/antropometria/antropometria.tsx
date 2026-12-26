'use client';

/**
 * Antropometría, adentro de la ficha: cómo viene, las tomas y sus medidas, y las fotos. Lee una vez y elige qué se mira
 * (`?vista=`); una toma abierta (`&toma=`) va en un cajón encima de cualquiera de las vistas.
 * - **Los cálculos** (`?vista=calculos`), la toma nueva, corregir y la lámina se hacen todavía en la versión anterior.
 * - **Lo que no se leyó entero se dice:** tomas de otro profesional, tomas más viejas que las que entran, dos el mismo día.
 */
import { COPY_ANTROPOMETRIA, COPY_DESDE_EL_INICIO, enLosDias } from '@be/domain';
import { useCallback, useEffect } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { useLoMedido } from '../../../datos/antropometria';
import { useLosChequeos } from '../../../datos/fotos-de-chequeo';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../../marco/secciones';
import { Falla } from '../../../piezas/falla';
import { useAlVolver } from '../../../piezas/usar-al-volver';
import { elDiaCivil } from '../../lectura';
import { EnLaAnterior } from '../en-la-anterior';
import { useFicha } from '../usar-ficha';
import { ComoViene } from './como-viene';
import { Fotos } from './fotos';
import { diasConVarias, hrefDeTomaNueva } from './lectura';
import { TomaAbierta } from './toma-abierta';
import { Tomas } from './tomas';
import { useFigura, useMirando, useOrdenado, type LoLeido, type QueSeMira } from './usar-lo-leido';

export function Antropometria() {
  const mira = useMirando();
  if (mira.filtros.vista === 'calculos') return <EnLaAnterior area="antropometria" />;
  return <LoQueSeMidio mira={mira} />;
}

function LoQueSeMidio({ mira }: { mira: QueSeMira }) {
  const { token, sesionPerdida, id, hoy, zona, avisarSinAcceso } = useFicha();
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
  const { figura, elegir } = useFigura(ordenado?.evolucion ?? null);
  // Se dejó de poder ver mientras se miraba: el marco vuelve a preguntar qué se comparte.
  const noEsta = medido.lectura.tipo === 'falla' && medido.lectura.motivo === 'NO_ESTA';
  useEffect(() => {
    if (noEsta) avisarSinAcceso();
  }, [noEsta, avisarSinAcceso]);

  const { vista } = mira.filtros;
  // Las fotos no dependen de las tomas: se ven aunque no haya ninguna, o aunque no se hayan podido leer.
  if (vista === 'fotos') {
    const conMedidas: LoLeido | null = ordenado ? { ...ordenado, figura, alElegirFigura: elegir } : null;
    return (
      <div className="be-antropo">
        <Fotos key={id} leido={conMedidas} lectura={chequeos.lectura} releer={chequeos.releer} mira={mira} />
        {mira.abierto && conMedidas ? <TomaAbierta leido={conMedidas} tomaId={mira.abierto} mira={mira} /> : null}
      </div>
    );
  }
  if (medido.lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(medido.lectura.motivo, 'sus tomas')} reintentar={medido.releer} />;
  if (!ordenado) return <QueViene />;
  const leido: LoLeido = { ...ordenado, figura, alElegirFigura: elegir };
  const abierta = mira.abierto;
  return (
    <div className="be-antropo">
      {medido.lectura.tipo === 'lista' && medido.lectura.sinActualizar ? <Falla texto="No se pudo actualizar: lo que se ve es de la última vez que se leyó." reintentar={medido.enSilencio} /> : null}
      {leido.tomas.length === 0 ? <SinTomas /> : vista === 'tomas' ? <Tomas leido={leido} mira={mira} /> : <ComoViene leido={leido} mira={mira} />}
      <LoQueFaltaDecir leido={leido} />
      {abierta ? <TomaAbierta leido={leido} tomaId={abierta} mira={mira} /> : null}
    </div>
  );
}

function SinTomas() {
  const { id } = useFicha();
  return (
    <div className="be-vacio">
      <p>{COPY_ANTROPOMETRIA.sinEvaluaciones}</p>
      <Enlace href={hrefDeTomaNueva(id)} className="be-boton">
        Nueva toma
        <Icono nombre="abrir" tamano={15} />
        <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
      </Enlace>
    </div>
  );
}

/** Lo que cambia cómo se lee lo de arriba. Casi siempre no hay nada que decir. */
function LoQueFaltaDecir({ leido }: { leido: LoLeido }) {
  const { hoy } = useFicha();
  const varias = diasConVarias(leido.tomas);
  const notas = [
    leido.hayDeOtros ? COPY_DESDE_EL_INICIO.parcial.replace('en la tabla', 'en estos números') : null,
    leido.todo ? null : `Hay tomas más viejas que no se leyeron: lo que se compara empieza el ${elDiaCivil(leido.medidas[0]?.puntos[0]?.dia ?? leido.tomas[0]?.dia ?? hoy, hoy)}.`,
    varias.length > 0 ? `Hay más de una toma ${enLosDias(varias.map((d) => elDiaCivil(d, hoy)))}: acá se usa un solo valor por día y por medida. Abrí cada una para ver todo lo suyo.` : null,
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
