'use client';

/**
 * «Usarla con alguien», con una de comidas: su objetivo, lo que da hoy su plan y lo que daría un día de la plantilla. Los
 * pasos son los de `piezas/usarla.tsx`.
 */
import { useMemo, useState } from 'react';
import { olvidarLosPlanesDeComidas, useObjetivoDeComidas, usePlanDeComidasDeHoy, type PlanDeComidasDeHoy } from '../../datos/comidas';
import type { UnaPersona } from '../../datos/personas';
import type { SesionPerdida } from '../../datos/usar-estante';
import { VentanaDeUsarla, type CrearElBorrador, type SuArea } from '../../piezas/usarla';
import { ClaveDelVs, Senal } from '../../piezas/vs';
import { olvidarLosPlanesDeAlguien } from '../../datos/mesa-comidas';
import { hrefDeLaMesa } from '../../mesa/rutas';
import { hrefDeFicha } from '../../personas/ficha/rutas';
import { quienQuedaMasCerca, type ObjetivoDelDia } from './comparacion';
import { TresMacros } from './instrumentos';
import { conSuUnidad, diaDeLaTapa, enComidas, enEnteros, leerPlanDeComidas, MACROS, NUTRIENTES, porQueNoSuma, queFaltaParaSumar, RAYA, UNIDAD_DEL_NUTRIENTE, type ComidasLeidas, type Exactos } from './lectura';

const EN_NUTRICION: SuArea = {
  area: 'NUTRICION',
  sinObjetivo: 'Todavía no tiene un objetivo de alimentación.',
  hrefDeSuPlan: (id) => hrefDeLaMesa('comidas', id),
  hrefDeSuFicha: (id) => hrefDeFicha(id, 'nutricion'),
  // Se llega al borrador abierto, que ya dice de qué plantilla salió: no hace falta otro aviso.
  alCrearlo: () => {
    olvidarLosPlanesDeComidas();
    olvidarLosPlanesDeAlguien();
  },
};
/** El objetivo, con la forma de un total: se dice igual. */
const comoTotal = (o: ObjetivoDelDia): Exactos => Object.fromEntries(NUTRIENTES.map((n) => [n, o[n] === null ? null : String(o[n])])) as unknown as Exactos;

export function VentanaDeUsarLasComidas({
  plantilla,
  conCantidades,
  ...cuenta
}: {
  token: string;
  identidadId: string;
  sesionPerdida: SesionPerdida;
  plantilla: ComidasLeidas;
  conCantidades: boolean;
  crear: CrearElBorrador;
  alCerrar: () => void;
}) {
  const { token, sesionPerdida } = cuenta;
  const [persona, setPersona] = useState<UnaPersona | null>(null);
  const plan = usePlanDeComidasDeHoy(token, persona?.id ?? null, sesionPerdida);
  const objetivo = useObjetivoDeComidas(token, persona?.id ?? null, sesionPerdida);
  const suyo = objetivo.lectura.tipo === 'lista' ? (objetivo.lectura.valor?.porDia ?? null) : null;
  return (
    <VentanaDeUsarla
      {...cuenta}
      suArea={EN_NUTRICION}
      persona={persona}
      alElegir={setPersona}
      plan={plan}
      objetivo={objetivo}
      enunciado={
        suyo ? (
          <span className="be-por-dia">
            <b>{conSuUnidad(comoTotal(suyo).energyKcal, 'energyKcal')} por día</b>
            <TresMacros total={comoTotal(suyo)} />
          </span>
        ) : null
      }
    >
      {plan.lectura.tipo === 'lista' && suyo ? <QueCambia vigente={plan.lectura.valor.vigente} plantilla={plantilla} objetivo={suyo} /> : null}
      <p className="be-nota">{conCantidades ? 'Las cantidades pasan al borrador como referencia: revisalas para esta persona.' : 'No trae cantidades: las ponés en su plan, y ahí aparecen las calorías.'}</p>
    </VentanaDeUsarla>
  );
}

const QUE_SE_COMPARA = [{ nutriente: 'energyKcal', nombre: 'Calorías' }, ...MACROS] as const;

/** Un día de hoy y uno de la plantilla, en promedio, contra lo que tiene indicado. */
function QueCambia({ vigente, plantilla, objetivo }: { vigente: PlanDeComidasDeHoy['vigente']; plantilla: ComidasLeidas; objetivo: ObjetivoDelDia }) {
  const suPlan = useMemo(() => (vigente ? leerPlanDeComidas(vigente.plan, vigente.estimacion) : null), [vigente]);
  const [hoy, nuevo] = [suPlan ? diaDeLaTapa(suPlan) : null, diaDeLaTapa(plantilla)];
  const falta = nuevo ? porQueNoSuma(nuevo) : null;
  if (!nuevo || falta) {
    return (
      <>
        {vigente ? null : <PrimerPlan plantilla={plantilla} />}
        {falta?.tipo === 'falta' ? (
          <p className="be-aparte">
            <span>
              <strong>No se puede comparar con su día.</strong> {queFaltaParaSumar(falta.rango.faltan)}
            </span>
          </p>
        ) : null}
      </>
    );
  }
  const deHoy = hoy && !porQueNoSuma(hoy) ? hoy : null;
  const filas = QUE_SE_COMPARA.map(({ nutriente: n, nombre }) => {
    const [a, b] = [deHoy?.promedio[n] ?? null, nuevo.promedio[n]];
    return { n, nombre, a, b, mas: null, masCerca: quienQuedaMasCerca(a === null ? null : Number(a), b === null ? null : Number(b), objetivo[n]) };
  });
  const cuales = [suPlan && suPlan.dias.length > 1 && deHoy ? `de su plan, «${deHoy.nombre}»` : null, plantilla.dias.length > 1 ? `de la plantilla, «${nuevo.nombre}»` : null].filter(Boolean).join('; ');
  return (
    <section className="be-cambia be-cambia--entero" aria-labelledby="titulo-de-lo-que-cambia">
      {vigente ? null : <PrimerPlan plantilla={plantilla} />}
      <div>
        <h3 id="titulo-de-lo-que-cambia">Qué cambia en su día</h3>
        <p className="be-nota">
          En promedio, según lo que elija.{cuales ? ` ${cuales.charAt(0).toUpperCase()}${cuales.slice(1)}.` : ''}
        </p>
        <table className="be-cambia__cifras">
          <thead>
            <tr>
              <td />
              <th scope="col">Objetivo</th>
              {deHoy ? <th scope="col">Hoy</th> : null}
              <th scope="col">Plantilla</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.n}>
                <th scope="row">
                  {f.nombre} <small>{UNIDAD_DEL_NUTRIENTE[f.n]}</small>
                </th>
                <td>{objetivo[f.n] === null ? RAYA : enEnteros(String(objetivo[f.n]))}</td>
                {deHoy ? (
                  <td>
                    {enEnteros(f.a) ?? RAYA}
                    <Senal fila={f} lado="a" />
                  </td>
                ) : null}
                <td>
                  {enEnteros(f.b) ?? RAYA}
                  <Senal fila={f} lado="b" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ClaveDelVs filas={filas} />
        {vigente && !deHoy ? <p className="be-nota">Su plan de hoy no tiene todas las cantidades: no hay con qué comparar.</p> : null}
      </div>
    </section>
  );
}

function PrimerPlan({ plantilla }: { plantilla: ComidasLeidas }) {
  const dia = diaDeLaTapa(plantilla);
  return (
    <p className="be-aparte">
      <span>
        <strong>Sería su primer plan de comidas.</strong> {dia ? `Tiene ${enComidas(dia.comidas.length)} por día.` : ''}
      </span>
    </p>
  );
}
