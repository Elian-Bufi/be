'use client';

/**
 * «Usarla con alguien»: elegir a quién, ver qué cambia en su semana y crear el borrador de su plan. Es la misma ventana para
 * una tuya y para una de BE: cambia con qué operación nace el borrador (`crear`, en `acciones.tsx`).
 * - **A la persona no le llega nada:** es un borrador, y se activa desde su ficha.
 * - **Lo que lo impide se dice con su salida:** ya hay un borrador abierto (es uno a la vez) o todavía no tiene un objetivo.
 */
import type { PlanConObjetivos } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { useAntesDeSalir } from '../../../components/salida-segura';
import { dejarAvisoPara } from '../../../lib/aviso-al-llegar';
import { hoyEnBuenosAires } from '../../../lib/fecha-en-palabras';
import { olvidarLosPlanes, useObjetivoDeHoy, usePlanDeHoy, type QuienEntrena } from '../datos/personas';
import { useLosEjercicios, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { ClaveDeLasFlechas, Flecha } from '../piezas/flecha';
import { Falla } from '../piezas/falla';
import { ElegirPersona } from '../piezas/personas';
import { Ventana } from '../piezas/ventana';
import { caraACara, loQueTiene, seriesPorGrupo } from './comparacion';
import { Mariposa } from './instrumentos';
import { ejerciciosDe, leerPlan, renglonDeLaTapa, semanaDeHoy, semanaDeLaTapa, type PlantillaLeida } from './lectura';
import { hrefDeSuPlan, hrefDeSuResumen, RUTA_DE_SU_ENTRENAMIENTO } from './rutas';

/** Cómo terminó el pedido de crear el borrador. */
export type ComoSalio =
  | { readonly tipo: 'listo'; readonly aviso: string }
  | { readonly tipo: 'sesion-perdida' }
  /** Algo cambió en el medio: casi siempre, que ya hay un borrador. `siNo`: qué decir si no era eso. */
  | { readonly tipo: 'cambio'; readonly siNo: string }
  | { readonly tipo: 'falla'; readonly texto: string };
export type CrearElBorrador = (personaId: string, objectiveVersionId: string) => Promise<ComoSalio>;

export function VentanaDeUsar({
  token,
  identidadId,
  sesionPerdida,
  plantilla,
  nota = null,
  crear,
  alCerrar,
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
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const [persona, setPersona] = useState<QuienEntrena | null>(null);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { lectura: plan, releer: releerElPlan } = usePlanDeHoy(token, persona?.id ?? null, sesionPerdida);
  const { lectura: objetivo, releer: releerElObjetivo } = useObjetivoDeHoy(token, persona?.id ?? null, sesionPerdida);
  const suObjetivo = objetivo.tipo === 'lista' ? objetivo.valor : null;
  const seLeyo = plan.tipo === 'lista' && objetivo.tipo === 'lista';
  const libre = plan.tipo === 'lista' && plan.valor.enPreparacion === null;

  const crearElBorrador = async () => {
    if (!persona || !suObjetivo || !libre || creando) return;
    setCreando(true);
    setError(null);
    const r = await crear(persona.id, suObjetivo.versionId);
    if (r.tipo === 'sesion-perdida') return;
    if (r.tipo === 'listo') {
      olvidarLosPlanes();
      dejarAvisoPara(RUTA_DE_SU_ENTRENAMIENTO, r.aviso);
      // Sigue «creando» hasta que la página cambia: un segundo toque en el medio no pide otro.
      return antesDeSalir(() => router.push(hrefDeSuPlan(persona.id)));
    }
    setCreando(false);
    if (r.tipo === 'cambio') {
      releerElPlan(true);
      releerElObjetivo(true);
    }
    setError(r.tipo === 'cambio' ? r.siNo : r.texto);
  };

  return (
    <Ventana
      titulo="Usarla con alguien"
      bajada="Nace un borrador en su plan. No lo ve hasta que lo actives."
      enviando={creando}
      alCerrar={alCerrar}
      pie={
        <>
          <button type="button" className="be-boton be-boton--secundario" data-pide-cerrar disabled={creando} onClick={alCerrar}>
            Cancelar
          </button>
          <button type="button" className="be-boton" disabled={!persona || !suObjetivo || !libre || creando} onClick={() => void crearElBorrador()}>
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
          etiqueta="Con quién"
          elegida={persona}
          deshabilitado={creando}
          alElegir={(p) => {
            setPersona(p);
            setError(null);
          }}
        />
        {persona && plan.tipo === 'falla' ? <Falla texto={textoDelPorQue(plan.motivo, 'su plan de hoy')} reintentar={releerElPlan} /> : null}
        {persona && objetivo.tipo === 'falla' ? <Falla texto={textoDelPorQue(objetivo.motivo, 'su objetivo')} reintentar={releerElObjetivo} /> : null}
        {persona && !seLeyo && plan.tipo !== 'falla' && objetivo.tipo !== 'falla' ? <EsperaDeLaPersona /> : null}
        {persona && seLeyo ? (
          !libre ? (
            <div className="be-aparte">
              <p>
                <strong>Ya tiene un plan en preparación.</strong> Es uno a la vez: seguí ese o descartalo, y después usá la plantilla.
              </p>
              <Enlace className="be-boton be-boton--secundario be-boton--compacto" href={hrefDeSuPlan(persona.id)}>
                Abrir ese borrador
              </Enlace>
            </div>
          ) : !suObjetivo ? (
            <div className="be-aparte">
              <p>
                <strong>Todavía no tiene un objetivo de entrenamiento.</strong> Un plan nace para uno: escribilo en su ficha y volvé.
              </p>
              <Enlace className="be-boton be-boton--secundario be-boton--compacto" href={hrefDeSuResumen(persona.id)}>
                Ir a su ficha
              </Enlace>
            </div>
          ) : (
            <>
              <p className="be-usar__objetivo">
                <small>Su objetivo</small>
                {suObjetivo.enunciado}
              </p>
              <QueCambia token={token} sesionPerdida={sesionPerdida} vigente={plan.valor.vigente} plantilla={plantilla} />
              {nota ? <p className="be-nota">{nota}</p> : null}
            </>
          )
        ) : null}
        {/* Si lo que cambió fue que ya hay un borrador, el recuadro de arriba lo dice con su salida. */}
        {error && (libre || plan.tipo !== 'lista') ? <Falla texto={error} /> : null}
      </div>
    </Ventana>
  );
}

function EsperaDeLaPersona() {
  return (
    <div className="be-usar__espera" role="status">
      <span className="visualmente-oculto">Leyendo su plan y su objetivo…</span>
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className="be-espera" aria-hidden="true" />
      ))}
    </div>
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
                  {f.mas?.lado === 'a' ? <Flecha cuanto={f.mas.cuanto} /> : null}
                </td>
                <td>
                  {f.b}
                  {f.mas?.lado === 'b' ? <Flecha cuanto={f.mas.cuanto} /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filas.some((f) => f.mas) ? <ClaveDeLasFlechas /> : null}
      </div>
      <div>
        <h4>Series por semana</h4>
        <Mariposa que="Series por semana de cada grupo muscular" nombres={['Hoy', 'Plantilla']} filas={seriesPorGrupo(deHoy, semana, ejercicios.zonas)} />
      </div>
    </section>
  );
}
