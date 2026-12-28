'use client';

/**
 * «Usarla con alguien», con una de entrenamiento: su semana de hoy al lado de la de la plantilla. Los pasos son los mismos
 * para una tuya, una de BE o una de comidas (`piezas/usarla.tsx`); con qué operación nace el borrador lo dice `acciones.tsx`.
 */
import type { PlanConObjetivos } from '@be/domain';
import { useMemo, useState } from 'react';
import { dejarAvisoPara } from '../../../lib/aviso-al-llegar';
import { hoyEnBuenosAires } from '../../../lib/fecha-en-palabras';
import { olvidarLosPlanes, useObjetivoDeHoy, usePlanDeHoy, type UnaPersona } from '../datos/personas';
import { useLosEjercicios, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { EscalaDeBarras } from '../piezas/matriz';
import { EsperaDeLaPersona, VentanaDeUsarla, type CrearElBorrador, type SuArea } from '../piezas/usarla';
import { ClaveDelVs, Senal } from '../piezas/vs';
import { caraACara, loQueTiene, seriesPorGrupo } from './comparacion';
import { Mariposa } from './instrumentos';
import { ejerciciosDe, leerPlan, loQueNoSeSabe, renglonDeLaTapa, semanaDeHoy, semanaDeLaTapa, sinMusculos, type PlantillaLeida } from './lectura';
import { hrefDeLaMesa, rutaDeLaMesa } from '../mesa/rutas';
import { hrefDeFicha } from '../personas/ficha/rutas';

const EN_ENTRENAMIENTO: SuArea = {
  area: 'ENTRENAMIENTO',
  sinObjetivo: 'Todavía no tiene un objetivo de entrenamiento.',
  hrefDeSuPlan: (id) => hrefDeLaMesa('entrenamiento', id),
  hrefDeSuFicha: (id) => hrefDeFicha(id, 'entrenamiento'),
  alCrearlo: (aviso) => {
    olvidarLosPlanes();
    if (aviso) dejarAvisoPara(rutaDeLaMesa('entrenamiento'), aviso);
  },
};

export function VentanaDeUsar({
  plantilla,
  nota = null,
  ...cuenta
}: {
  token: string;
  identidadId: string;
  sesionPerdida: SesionPerdida;
  plantilla: PlantillaLeida;
  /** Algo más que conviene saber antes de crearlo. */
  nota?: string | null;
  crear: CrearElBorrador;
  alCerrar: () => void;
}) {
  const { token, sesionPerdida } = cuenta;
  const [persona, setPersona] = useState<UnaPersona | null>(null);
  const plan = usePlanDeHoy(token, persona?.id ?? null, sesionPerdida);
  const objetivo = useObjetivoDeHoy(token, persona?.id ?? null, sesionPerdida);
  return (
    <VentanaDeUsarla {...cuenta} ancho="grande" suArea={EN_ENTRENAMIENTO} persona={persona} alElegir={setPersona} plan={plan} objetivo={objetivo} enunciado={objetivo.lectura.tipo === 'lista' ? objetivo.lectura.valor?.enunciado : null}>
      {plan.lectura.tipo === 'lista' ? <QueCambia token={token} sesionPerdida={sesionPerdida} vigente={plan.lectura.valor.vigente} plantilla={plantilla} /> : null}
      {nota ? <p className="be-nota">{nota}</p> : null}
    </VentanaDeUsarla>
  );
}

/** De todo lo que compara `caraACara`, lo que decide si le entra en su semana. El título ya dice que es por semana. */
const SE_COMPARA = new Map([
  ['dias', 'Días'],
  ['tiempo', 'Tiempo'],
  ['series', 'Series'],
]);

/** Su semana de hoy al lado de la de la plantilla: lo que lleva y qué músculos trabaja. */
function QueCambia({ token, sesionPerdida, vigente, plantilla }: { token: string; sesionPerdida: SesionPerdida; vigente: PlanConObjetivos | null; plantilla: PlantillaLeida }) {
  const suPlan = useMemo(() => (vigente ? leerPlan(vigente) : null), [vigente]);
  const deHoy = useMemo(() => (vigente && suPlan ? semanaDeHoy(vigente, suPlan, hoyEnBuenosAires()) : null), [vigente, suPlan]);
  const semana = semanaDeLaTapa(plantilla);
  const ejercicios = useLosEjercicios(token, useMemo(() => ejerciciosDe(suPlan ? [suPlan, plantilla] : [plantilla]), [suPlan, plantilla]), sesionPerdida);
  if (!vigente) {
    return (
      <p className="be-aparte">
        <span>
          <strong>Sería su primer plan de entrenamiento.</strong> {renglonDeLaTapa(plantilla)}.
        </span>
      </p>
    );
  }
  if (!deHoy || !semana || deHoy.sesiones.length === 0) return <p className="be-nota">Su plan de hoy no tiene sesiones: no hay con qué comparar.</p>;
  if (ejercicios.estado === 'falla') return <Falla texto={textoDelPorQue(ejercicios.motivo ?? 'OTRO', 'los músculos de los ejercicios')} reintentar={ejercicios.releer} />;
  if (ejercicios.estado === 'cargando') return <EsperaDeLaPersona />;
  const noSeSabe = loQueNoSeSabe(sinMusculos([deHoy, semana].flatMap((s) => s.sesiones.flatMap((x) => x.ejercicios)), ejercicios.zonas));
  const filas = caraACara(loQueTiene(deHoy, ejercicios.zonas), loQueTiene(semana, ejercicios.zonas)).filter((f) => SE_COMPARA.has(f.clave));
  return (
    <section className="be-cambia" aria-labelledby="titulo-de-lo-que-cambia">
      <div>
        <h3 id="titulo-de-lo-que-cambia">Qué cambia en su semana</h3>
        {plantilla.semanas.length > 1 ? <p className="be-nota">De la plantilla, «{semana.nombre}»: con esa empieza.</p> : null}
        <table className="be-cambia__cifras">
          <thead>
            <tr>
              <td />
              <th scope="col">Hoy</th>
              <th scope="col">Plantilla</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.clave}>
                <th scope="row">{SE_COMPARA.get(f.clave)}</th>
                <td>
                  {f.a}
                  <Senal fila={f} lado="a" />
                </td>
                <td>
                  {f.b}
                  <Senal fila={f} lado="b" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ClaveDelVs filas={filas} />
      </div>
      <div>
        <h4>Series por semana</h4>
        <EscalaDeBarras />
        <Mariposa que="Series por semana de cada grupo muscular" nombres={['Hoy', 'Plantilla']} filas={seriesPorGrupo(deHoy, semana, ejercicios.zonas)} />
        {noSeSabe ? <p className="be-nota">{noSeSabe}</p> : null}
      </div>
    </section>
  );
}
