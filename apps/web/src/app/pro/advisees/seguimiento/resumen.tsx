'use client';

/**
 * Resumen de la ficha («¿Qué tengo pendiente con esta persona?»). WP-ESCRITORIO-AMABLE, parte 3: se organiza **por
 * área**, no por tipo de información, para que lo de cada área se lea junto y entre en la primera pantalla.
 * 1. **Una tarjeta por área disponible** (`resumen-area.tsx`): con qué se trabaja (objetivo y plan, o las tomas), lo
 *    pendiente, lo nuevo desde su última revisión y la acción que corresponde. Los hechos son las observaciones de
 *    reglas fijas de `sintesisDelResumen` (dominio), con sus mismas palabras.
 * 2. **Indicadores** (`resumen-indicadores.tsx`): hasta cuatro, cada uno con su valor, su regla, su minigráfico y su
 *    cobertura.
 * 3. **Empezar por una pregunta:** las preguntas principales, que arman «Analizar».
 *
 * Las preguntas van donde no le quitan lugar a los indicadores: al final con tres áreas, en la columna libre con dos, y
 * debajo de los indicadores, al costado de la tarjeta, con una sola. El orden del documento es siempre el que se ve.
 *
 * Lo que se mudó (no se quitó): «Qué se registró en el período» está en cada tarjeta (a un clic cuando hay revisión) y
 * en la cobertura de cada indicador; «Lo último que pasó» es la pestaña «Línea de tiempo»; «de dónde sale» cada hecho y
 * cómo se arma la lista están en «Cómo se lee esta vista». Abrir la ficha no crea ni registra nada.
 *
 * Una lectura de la síntesis que falla (encargo de consolidación, bloque 5) se reintenta con un solo botón, arriba de las
 * tarjetas, que vuelve a pedir solo lo que faltó; cada tarjeta y los indicadores dicen en su lugar qué parte les falta.
 */
import {
  cuentaDeLasSesiones,
  fechaCivil,
  NOMBRE_DEL_AREA,
  numero,
  sesionesRealizadasEnPalabras,
  partesDeObservacion,
  PREGUNTAS_PROFESIONALES,
  sintesisDelResumen,
  type CalidadDeEntrada,
  type DatosDeLaSintesis,
  type FormatoDeLaSintesis,
  type IdDePregunta,
  type LecturaDeLaSintesis,
  type LineaDeTiempoResponse,
  type NovedadesDeUnArea,
  type ObservacionDelResumen,
  type OrigenDeDato,
  type TipoDeEvento,
} from '@be/domain';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { AccesoDelRenglon } from '../../../../components/acceso-del-renglon';
import { useAntesDeSalir } from '../../../../components/salida-segura';
import { Enlace } from '../../../../components/enlace';
import { nombreDelDiaDeLaSemana } from '../../../../lib/formato';
import { textosDelTramo, tramoDelCiclo } from '../../../../lib/reloj';
import { useId, useMemo, useState } from 'react';
import { BloqueDeEstado, Cargando, EstadoVacio } from '../../../../components/estados';
import { Icono } from '../../../../components/icono';
import { api } from '../../../../lib/api';
import { diaDelAnioEnCurso } from '../../../../lib/formato';
import { razonDeFalla, useLectura, useSeguimiento, type Lectura, type MotivoDeFalla } from './contexto';
import { conRetorno, hoyEn, parametrosDePregunta, restarDias, valorDeRetorno } from './estado';
import { enumerar } from './etapas-en-pantalla';
import { ICONO_DE_FALLA } from './iconos-de-metrica';
import { RegistroDiarioEnLaFicha } from '../graficos/registro-diario/registro-diario-en-la-ficha';
import { ChequeoSemanalEnLaFicha } from './chequeo-semanal-en-pantalla';
import { LoQueContoAlEmpezar } from './lo-que-conto-en-pantalla';
import { NotasRecientesDelEquipo } from './notas-del-equipo';
import { TarjetasDeArea } from './resumen-area';
import { useEntrenamientoDeLaVistaGeneral } from './lecturas-de-la-vista-general';
import { TusNotas } from './tus-notas';
import { IndicadoresDelResumen } from './resumen-indicadores';
import { useDisponibles, type Disponibles } from './series';
import type { MacrosDelObjetivo } from './tira-del-objetivo';

const PanelDeRegistro = dynamic(() => import('./registro-original').then((m) => m.PanelDeRegistro), { ssr: false });

const ZONA = 'America/Argentina/Buenos_Aires';

/**
 * Cómo se escriben las fechas en el Resumen: sin el año si es el año en curso («20 sept»), con el año si no. El período,
 * con su año, está en el marco de la ficha. Se arma por visita: «hoy» cambia.
 */
function formatoDelResumen(hoy: string): FormatoDeLaSintesis {
  return { fecha: (f) => diaDelAnioEnCurso(f, hoy), dia: (instante) => diaDelAnioEnCurso(fechaCivil(instante, ZONA), hoy) };
}

export function ResumenDelSeguimiento() {
  const { token, asesoradoId, periodo, panel, recargarPanel, href } = useSeguimiento();
  const disponibles = useDisponibles();
  // Una sola lectura de la línea de tiempo trae la cobertura de entrenamiento (sus conteos son del conjunto autorizado,
  // antes de los filtros). Los hechos no se listan acá: son la pestaña «Línea de tiempo».
  const { lectura: delPeriodo, recargar: recargarDelPeriodo } = useLectura<LineaDeTiempoResponse>(`del-periodo|${asesoradoId}|${periodo.desde}|${periodo.hasta}`, () =>
    api.lineaDeTiempo(token, asesoradoId, { periodStart: periodo.desde, periodEnd: periodo.hasta, limit: '1' }),
  );
  const novedadesDeNutricion = useNovedades('NUTRICION');
  const novedadesDeEntrenamiento = useNovedades('ENTRENAMIENTO');
  const { macros, recargar: recargarMacros } = useMacrosDelObjetivo();
  const [origen, setOrigen] = useState<{ origen: OrigenDeDato; titulo: string } | null>(null);
  const hoy = hoyEn();
  const formato = useMemo(() => formatoDelResumen(hoy), [hoy]);
  const observaciones = useSintesis(disponibles, delPeriodo, { NUTRICION: novedadesDeNutricion, ENTRENAMIENTO: novedadesDeEntrenamiento });

  if (panel.tipo === 'cargando') return <Cargando forma="tarjeta" filas={3} que="el resumen" />;
  // Con su motivo, como cualquier otra lectura de la ficha: «esperá un minuto» no es lo mismo que «revisá la conexión».
  // Es el único «Reintentar» de esta lectura: el encabezado solo dice que no pudo leer el acceso.
  if (panel.tipo === 'error') {
    return (
      <BloqueDeEstado tipo="error" icono={ICONO_DE_FALLA[panel.motivo]} titulo="No pudimos cargar el resumen por área" onReintentar={recargarPanel} deQue="el resumen por área">
        {razonDeFalla(panel.motivo)}
      </BloqueDeEstado>
    );
  }
  if (panel.tipo !== 'listo') return null;

  const d = panel.datos.domains;
  const areas = [d.nutrition.available, d.training.available, d.anthropometry.available].filter(Boolean).length;
  // Lo que la síntesis no pudo leer: se dice una vez, arriba de las tarjetas, y se reintenta solo eso. Antes cada tarjeta
  // y los indicadores tenían su «Reintentar», y todos volvían a pedir las mismas lecturas.
  const faltan: readonly { readonly que: string; readonly motivo: MotivoDeFalla; readonly reintentar: () => void }[] = [
    ...(disponibles.falla ? [{ que: 'los datos del período de cada área', motivo: disponibles.falla, reintentar: disponibles.recargar }] : []),
    ...(delPeriodo.tipo === 'error' ? [{ que: 'los hechos del período', motivo: delPeriodo.motivo, reintentar: recargarDelPeriodo }] : []),
    ...(novedadesDeNutricion.estado === 'FALLO' ? [{ que: 'lo nuevo desde la revisión de Nutrición', motivo: novedadesDeNutricion.motivo, reintentar: novedadesDeNutricion.recargar }] : []),
    ...(novedadesDeEntrenamiento.estado === 'FALLO' ? [{ que: 'lo nuevo desde la revisión de Entrenamiento', motivo: novedadesDeEntrenamiento.motivo, reintentar: novedadesDeEntrenamiento.recargar }] : []),
  ];
  const primeraFalta = faltan[0];
  const loQueFalto = primeraFalta ? (
    <BloqueDeEstado
      tipo="error"
      icono={ICONO_DE_FALLA[primeraFalta.motivo]}
      titulo="Falta una parte del resumen"
      onReintentar={() => faltan.forEach((f) => f.reintentar())}
      textoDelBoton="Reintentar lo que faltó"
      deQue="del resumen"
      rol="alert"
    >
      No pudimos leer {enumerar(faltan.map((f) => f.que))}. {razonDeFalla(primeraFalta.motivo)} Lo demás se leyó: cada parte que falta lo dice en su lugar.
    </BloqueDeEstado>
  ) : null;
  const abrirToma = (evaluationId: string) => setOrigen({ origen: { type: 'ANTHROPOMETRIC_EVALUATION', id: evaluationId }, titulo: 'Última toma' });
  const tarjetas = (
    <TarjetasDeArea
      disponibles={disponibles}
      observaciones={observaciones}
      formato={formato}
      macros={macros}
      onReintentarMacros={recargarMacros}
      onAbrirToma={abrirToma}
    />
  );
  // GPT, ideas 3 y 4 (2026-12-03): la próxima revisión arriba de las tarjetas y lo último que pasó debajo, de lo ya leído.
  const proxima = <ProximaRevision />;
  const actividad = <ActividadReciente observaciones={observaciones} formato={formato} onAbrirToma={abrirToma} />;
  // Sin nada registrado en ningún área (DL-145), los indicadores y las preguntas no tienen sobre qué hablar: la tarjeta
  // de cada área ofrece empezar el plan, y eso es lo único que hay que hacer.
  const conAlgoRegistrado = (d.nutrition.available && !!d.nutrition.summary) || (d.training.available && !!d.training.summary) || (d.anthropometry.available && !!d.anthropometry.summary);
  const indicadores = conAlgoRegistrado ? <IndicadoresDelResumen disponibles={disponibles} formato={formato} /> : null;
  const preguntas = conAlgoRegistrado ? <PreguntasDelResumen /> : null;
  const tardias = delPeriodo.tipo === 'listo' ? delPeriodo.datos.data.periodCounts.recordedLate : 0;
  // DL-140 (CRD-D8): las notas recientes del equipo van después de los indicadores: lo de la persona primero.
  const notas = <NotasRecientesDelEquipo />;
  // PG-16 (DL-173): las notas propias del profesional, después de las del equipo: lo que escribió para sí.
  const tusNotas = <TusNotas />;
  // TB-49 (DL-165 D-8): lo que la persona contó en los formularios que pidió este profesional, después de las notas.
  const loQueConto = <LoQueContoAlEmpezar />;
  // Propuesta de datos diarios del 2026-12-02: el registro diario, en una banda debajo de las áreas, sobre el mismo tiempo
  // que el plan y las tomas (API-DIA-03). Sin los hábitos compartidos, una línea que lo dice.
  const registroDiario = <RegistroDiarioEnLaFicha disponibles={disponibles} />;
  // DL-261: lo que la persona cuenta cada semana, después de lo que registra cada día.
  const chequeoSemanal = <ChequeoSemanalEnLaFicha />;
  return (
    <>
      {loQueFalto}
      {areas === 0 ? <EstadoVacio titulo="Ninguna área disponible con tu acceso actual">El acceso de cada área se ve en el encabezado de la ficha.</EstadoVacio> : null}
      {areas === 1 ? (
        // Una sola área: su tarjeta a la izquierda y, al costado, los indicadores, las notas del equipo y las preguntas. En
        // el documento van en ese mismo orden.
        <div className="resumen resumen--una-area">
          {proxima}
          <div className="areas vista-general" data-areas={areas} data-recorrido="areas-de-la-ficha">
            {tarjetas}
          </div>
          <div className="resumen__costado">
            {actividad}
            {indicadores}
            {notas}
            {tusNotas}
            {loQueConto}
            {preguntas}
          </div>
          {registroDiario}
          {chequeoSemanal}
        </div>
      ) : null}
      {areas === 2 ? (
        // Dos áreas: las preguntas ocupan el lugar que queda al lado de las tarjetas, sin correr los indicadores.
        <div className="resumen">
          {proxima}
          <div className="areas vista-general" data-areas={areas} data-recorrido="areas-de-la-ficha">
            {tarjetas}
            {preguntas}
          </div>
          {actividad}
          {registroDiario}
          {chequeoSemanal}
          {indicadores}
          {notas}
          {tusNotas}
          {loQueConto}
        </div>
      ) : null}
      {areas === 3 ? (
        // Tres áreas: primero lo de esta persona (las áreas y sus indicadores); las preguntas, que son caminos para
        // analizar y también están en «Analizar», van después. Así los indicadores entran en la primera pantalla.
        <div className="resumen">
          {proxima}
          <div className="areas vista-general" data-areas={areas} data-recorrido="areas-de-la-ficha">
            {tarjetas}
          </div>
          {actividad}
          {registroDiario}
          {chequeoSemanal}
          {indicadores}
          {notas}
          {tusNotas}
          {loQueConto}
          {preguntas}
        </div>
      ) : null}
      {/* Lo que no es de un área sola: cuántos hechos se cargaron otro día. Se ven, uno por uno, en la línea de tiempo. */}
      {tardias > 0 ? (
        <p className="resumen__tardias nota">
          <Icono nombre="cargado-otro-dia" tamano={18} />
          <span>
            Cargado otro día: {tardias === 1 ? 'un hecho del período se registró un día posterior al que ocurrió' : `${numero(tardias)} hechos del período se registraron un día posterior al que ocurrieron`} (carga tardía).{' '}
            <Enlace href={href({ vista: 'linea', tardias: '1', areas: null, novedades: null, tipos: null, estados: null, calidad: null, plan: null, ej: null })}>Verlos en la línea de tiempo</Enlace>
          </span>
        </p>
      ) : null}
      <PanelDeRegistro origen={origen?.origen ?? null} titulo={origen?.titulo ?? ''} onCerrar={() => setOrigen(null)} />
    </>
  );
}

// ─── Lo nuevo desde la última revisión de un área ───────────────────────────────────────────────

/** Con una falla, su motivo: el aviso de lo que faltó lo dice («esperá un minuto» no es «revisá la conexión»). */
type Novedades = (
  | { readonly estado: 'LISTA'; readonly valor: NovedadesDeUnArea }
  | { readonly estado: 'NO_APLICA' }
  | { readonly estado: 'FALLO'; readonly motivo: MotivoDeFalla }
) & { readonly cargando: boolean; readonly recargar: () => void };

/**
 * Lo nuevo desde la última revisión registrada del área: API-DSH-04 con `since` (el instante de la revisión), en el área y
 * hasta un año hacia atrás (el máximo del análisis). Sin revisión, no hay corte: esa parte no aplica.
 */
function useNovedades(area: 'NUTRICION' | 'ENTRENAMIENTO'): Novedades {
  const { token, asesoradoId, panel } = useSeguimiento();
  const dominio = area === 'NUTRICION' ? 'NUTRITION' : 'TRAINING';
  const entrada = panel.tipo === 'listo' ? (area === 'NUTRICION' ? panel.datos.domains.nutrition : panel.datos.domains.training) : null;
  const corte = entrada && entrada.available ? (entrada.summary?.lastReview?.recordedAt ?? null) : null;
  const hoy = hoyEn();
  const desde = restarDias(hoy, 365);
  const { lectura, recargar } = useLectura<LineaDeTiempoResponse>(
    corte ? `novedades|${asesoradoId}|${dominio}|${corte}|${hoy}` : null,
    () => api.lineaDeTiempo(token, asesoradoId, { periodStart: desde, periodEnd: hoy, domain: dominio, since: corte ?? undefined, counts: 'matching', limit: '1' }),
    dominio,
  );
  if (corte === null) return { estado: 'NO_APLICA', cargando: false, recargar };
  if (lectura.tipo === 'cargando') return { estado: 'NO_APLICA', cargando: true, recargar };
  if (lectura.tipo === 'error') return { estado: 'FALLO', motivo: lectura.motivo, cargando: false, recargar };
  if (lectura.tipo === 'no-disponible' || !lectura.datos.data.sinceCounts) return { estado: 'NO_APLICA', cargando: false, recargar };
  return { estado: 'LISTA', valor: { conteos: lectura.datos.data.sinceCounts, leidoDesde: desde }, cargando: false, recargar };
}

// ─── Los macros del objetivo nutricional ────────────────────────────────────────────────────────

type ObjetivoEfectivo = Extract<Awaited<ReturnType<typeof api.objetivoEfectivo>>, { ok: true }>['datos'];

/**
 * Los macros del objetivo vigente (API-NUT-06, «objetivo efectivo»): el resumen de la ficha trae solo las calorías. Se
 * piden únicamente si Nutrición está disponible y tiene objetivo. Si la versión que llega no es la del resumen (cambió
 * entre las dos lecturas), no se mezclan números de dos objetivos: quedan las calorías.
 */
function useMacrosDelObjetivo(): { readonly macros: MacrosDelObjetivo; readonly recargar: () => void } {
  const { token, asesoradoId, panel } = useSeguimiento();
  const objetivo = panel.tipo === 'listo' && panel.datos.domains.nutrition.available ? (panel.datos.domains.nutrition.summary?.objective ?? null) : null;
  const { lectura, recargar } = useLectura<ObjetivoEfectivo>(objetivo ? `macros|${asesoradoId}|${objetivo.objectiveVersionId}` : null, () => api.objetivoEfectivo(token, asesoradoId), 'NUTRITION');
  if (!objetivo) return { macros: null, recargar };
  if (lectura.tipo === 'cargando') return { macros: { estado: 'cargando' }, recargar };
  if (lectura.tipo === 'error') return { macros: { estado: 'falla' }, recargar };
  if (lectura.tipo === 'no-disponible') return { macros: null, recargar };
  const efectivo = lectura.datos.data.objective;
  return { macros: efectivo && efectivo.versionId === objetivo.objectiveVersionId ? { estado: 'listos', valor: efectivo.macronutrientDistribution } : null, recargar };
}

// ─── La síntesis: los hechos de cada área ───────────────────────────────────────────────────────

/** Las observaciones de la síntesis, con lo que cada lectura dejó leer. `null` mientras alguna todavía se está leyendo. */
function useSintesis(disponibles: Disponibles, delPeriodo: Lectura<LineaDeTiempoResponse>, novedades: Readonly<Record<'NUTRICION' | 'ENTRENAMIENTO', Novedades>>): ObservacionDelResumen[] | null {
  const { panel, periodo } = useSeguimiento();
  const cargando = disponibles.cargando || delPeriodo.tipo === 'cargando' || novedades.NUTRICION.cargando || novedades.ENTRENAMIENTO.cargando;
  return useMemo(() => {
    if (panel.tipo !== 'listo' || cargando) return null;
    const d = panel.datos.domains;
    const lineaLista = delPeriodo.tipo === 'listo' ? delPeriodo.datos.data : null;
    const deTipo = (t: TipoDeEvento) => lineaLista?.periodCounts.byEventType.find((x) => x.eventType === t)?.count ?? 0;
    const conCalidad = (c: CalidadDeEntrada) => lineaLista?.periodCounts.byQuality.find((x) => x.quality === c)?.count ?? 0;
    const sinNovedades = (n: Novedades): LecturaDeLaSintesis<NovedadesDeUnArea> => (n.estado === 'LISTA' ? { estado: 'LISTA', valor: n.valor } : { estado: n.estado });
    const datos: DatosDeLaSintesis = {
      hoy: hoyEn(),
      zonaHoraria: ZONA,
      periodo: { desde: periodo.desde, hasta: periodo.hasta },
      nutricion: d.nutrition.available
        ? {
            resumen: d.nutrition.summary,
            novedades: sinNovedades(novedades.NUTRICION),
            cobertura: disponibles.fallas.nutricion ? { estado: 'FALLO' } : disponibles.coberturaNutricional ? { estado: 'LISTA', valor: disponibles.coberturaNutricional } : { estado: 'NO_APLICA' },
            vigencias: disponibles.vigencias.nutricion,
          }
        : null,
      entrenamiento: d.training.available
        ? {
            resumen: d.training.summary,
            novedades: sinNovedades(novedades.ENTRENAMIENTO),
            cobertura:
              delPeriodo.tipo === 'error'
                ? { estado: 'FALLO' }
                : lineaLista?.sourceDomains.includes('TRAINING')
                  ? {
                      estado: 'LISTA',
                      valor: {
                        sesiones: deTipo('TRAINING_SESSION_RECORDED'),
                        conCambios: conCalidad('SESSION_WITH_DEVIATION'),
                        noRealizadas: conCalidad('SESSION_NOT_COMPLETED'),
                        resumidas: conCalidad('SESSION_SUMMARY_ONLY'),
                      },
                    }
                  : { estado: 'NO_APLICA' },
            vigencias: disponibles.vigencias.entrenamiento,
          }
        : null,
      antropometria: d.anthropometry.available
        ? {
            resumen: d.anthropometry.summary,
            comparabilidad: disponibles.fallas.antropometria
              ? { estado: 'FALLO' }
              : disponibles.antropometria
                ? { estado: 'LISTA', valor: disponibles.antropometria.map((m) => ({ metricCode: m.metricCode, nombre: m.name, grupos: m.comparabilityGroups })) }
                : { estado: 'NO_APLICA' },
          }
        : null,
    };
    return sintesisDelResumen(datos);
  }, [panel, cargando, delPeriodo, disponibles, novedades.NUTRICION, novedades.ENTRENAMIENTO, periodo]);
}

// ─── La próxima revisión y la actividad reciente (ideas de GPT tomadas el 2026-12-03) ─────────────

/**
 * La próxima revisión acordada, la más cercana de las áreas con plan: su área, el día, cuánto falta y el botón para
 * prepararla. Sin color de urgencia: la fecha la fijó el profesional y BE no decide qué es urgente. Sale de API-DSH-03.
 */
function ProximaRevision() {
  const { panel, asesoradoId, parametros } = useSeguimiento();
  if (panel.tipo !== 'listo') return null;
  const hoy = hoyEn();
  const d = panel.datos.domains;
  const candidatas = (
    [
      ['NUTRICION', d.nutrition.available ? d.nutrition.summary : null],
      ['ENTRENAMIENTO', d.training.available ? d.training.summary : null],
    ] as const
  ).flatMap(([area, resumen]) => {
    const t = resumen ? tramoDelCiclo(resumen, hoy) : null;
    return t?.tipo === 'RELOJ' ? [{ area, t }] : [];
  });
  const primera = [...candidatas].sort((a, b) => a.t.acordada.localeCompare(b.t.acordada))[0];
  if (!primera) return null;
  const textos = textosDelTramo(primera.t, { fecha: (c) => diaDelAnioEnCurso(c, hoy), diaDeLaSemana: (c) => nombreDelDiaDeLaSemana(c).replace(/\.$/, '') }, hoy);
  const dia = `${nombreDelDiaDeLaSemana(primera.t.acordada).replace(/\.$/, '')} ${diaDelAnioEnCurso(primera.t.acordada, hoy)}`;
  const ruta = conRetorno(`/pro/advisees/${primera.area === 'NUTRICION' ? 'nutrition' : 'training'}?id=${encodeURIComponent(asesoradoId)}&vista=revisiones&preparar=1`, valorDeRetorno(parametros));
  return (
    <section className="vg-proxima" aria-label="Próxima revisión">
      <p>
        <Icono nombre="reloj" tamano={18} />
        <span>
          {primera.t.avance.tipo === 'EN_CURSO' ? 'Próxima revisión' : 'Revisión acordada'}: <b>{NOMBRE_DEL_AREA[primera.area]}</b> · {dia} · {textos.detalle}
        </span>
      </p>
      <Enlace className="boton boton--secundario boton--compacto" href={ruta}>
        <Icono nombre="revision" tamano={18} />
        Preparar revisión<span className="visualmente-oculto"> de {NOMBRE_DEL_AREA[primera.area]}</span>
      </Enlace>
    </section>
  );
}

/**
 * Lo último que pasó en las áreas, de tres a cinco renglones que se tocan enteros (C10): la última comida, la última
 * sesión, la última toma y la última revisión de cada área, cada uno con su fecha y un dato. Todo sale de lo que la
 * ficha ya leyó (API-DSH-03 y lo nuevo desde la revisión): si falta una lectura, ese renglón no va.
 */
function ActividadReciente({ observaciones, formato, onAbrirToma }: { observaciones: readonly ObservacionDelResumen[] | null; formato: FormatoDeLaSintesis; onAbrirToma: (evaluationId: string) => void }) {
  const { panel, asesoradoId, parametros } = useSeguimiento();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  // Crítica externa del 2026-12-07: la tarjeta de Entrenamiento decía 32 sesiones y este renglón 33 (contaba también las
  // «no realizadas»). Ahora los dos cuentan de las mismas sesiones (API-PRJ-01, la lectura de la tarjeta, que se comparte
  // en vuelo: no es otra petición) y lo dicen igual: «32 realizadas · 1 no realizada».
  const conSesiones = panel.tipo === 'listo' && panel.datos.domains.training.available && !!panel.datos.domains.training.summary?.lastExecutionAt;
  const { lectura: deEntrenamiento } = useEntrenamientoDeLaVistaGeneral(conSesiones);
  if (panel.tipo !== 'listo') return null;
  const d = panel.datos.domains;
  const volver = valorDeRetorno(parametros);
  const ruta = (area: 'nutrition' | 'training', vista: string) => conRetorno(`/pro/advisees/${area}?id=${encodeURIComponent(asesoradoId)}&vista=${vista}`, volver);
  const nuevo = (area: 'NUTRICION' | 'ENTRENAMIENTO') => {
    const o = observaciones?.find((x) => x.area === area && x.regla === 'NOVEDADES_DESDE_EL_CORTE');
    const partes = o ? partesDeObservacion(o, formato).filter((p) => p.cifra !== null) : [];
    return partes.length ? `${partes.map((p) => `${p.cifra} ${p.texto}`).join(' · ')} desde entonces` : null;
  };
  const cuenta = (n: number, uno: string, varios: string) => `${numero(n)} ${n === 1 ? uno : varios} en el período`;
  const renglones: { instante: string; rotulo: string; valor: string; accion: string; onIr: () => void }[] = [];
  const n = d.nutrition.available ? d.nutrition.summary : null;
  const e = d.training.available ? d.training.summary : null;
  const a = d.anthropometry.available ? d.anthropometry.summary : null;
  if (n?.lastIntakeAt) renglones.push({ instante: n.lastIntakeAt, rotulo: `Comida registrada · ${formato.dia(n.lastIntakeAt)}`, valor: cuenta(n.registeredIntakes, 'registro', 'registros'), accion: 'Ver los registros', onIr: () => antesDeSalir(() => router.push(ruta('nutrition', 'registros'))) });
  if (e?.lastExecutionAt) {
    // Mientras la lectura de la tarjeta no llega (o si falla), la cuenta del resumen de la ficha, que incluye las «no
    // realizadas»: por eso dice «registradas», no «sesiones».
    const sesiones = deEntrenamiento.tipo === 'lista' ? cuentaDeLasSesiones(deEntrenamiento.datos.sessions) : null;
    const valor = sesiones ? `${sesionesRealizadasEnPalabras(sesiones)} en el período` : cuenta(e.registeredExecutions, 'registrada', 'registradas');
    renglones.push({ instante: e.lastExecutionAt, rotulo: `Sesión de entrenamiento · ${formato.dia(e.lastExecutionAt)}`, valor, accion: 'Ver las sesiones', onIr: () => antesDeSalir(() => router.push(ruta('training', 'ejecuciones'))) });
  }
  if (a?.lastEvaluation) {
    const id = a.lastEvaluation.evaluationId;
    renglones.push({ instante: a.lastEvaluation.occurredAt, rotulo: `Toma antropométrica · ${formato.dia(a.lastEvaluation.occurredAt)}`, valor: cuenta(a.registeredEvaluations, 'toma', 'tomas'), accion: 'Ver la toma', onIr: () => onAbrirToma(id) });
  }
  for (const [area, resumen, ruta2, nombre] of [
    ['NUTRICION', n, 'nutrition', 'Nutrición'],
    ['ENTRENAMIENTO', e, 'training', 'Entrenamiento'],
  ] as const) {
    const r = resumen?.lastReview;
    const dato = nuevo(area);
    if (r && dato) {
      const destino = `${ruta(ruta2, 'revisiones')}&revision=${encodeURIComponent(r.reviewId)}`;
      renglones.push({ instante: r.recordedAt, rotulo: `Revisión de ${nombre} · ${formato.dia(r.recordedAt)}`, valor: dato, accion: 'Ver la revisión', onIr: () => antesDeSalir(() => router.push(destino)) });
    }
  }
  const ultimos = renglones.sort((x, y) => y.instante.localeCompare(x.instante)).slice(0, 5);
  if (ultimos.length === 0) return null;
  return (
    <section className="vg-actividad" aria-labelledby="vg-actividad-titulo">
      <h2 id="vg-actividad-titulo">Actividad reciente</h2>
      <dl className="datos vg-actividad__lista">
        {ultimos.map((r) => (
          <div key={`${r.rotulo}`}>
            <dt>{r.rotulo}</dt>
            <dd>
              {r.valor} <AccesoDelRenglon rotulo={r.rotulo} valor={r.valor} accion={r.accion} onIr={r.onIr} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// ─── Empezar por una pregunta ───────────────────────────────────────────────────────────────────

/**
 * Las preguntas principales, también desde el Resumen (WP-DASHBOARD-COMPRENSION, eje 2). Una pregunta prepara «Analizar»
 * desde cero: sin las métricas ni los parámetros de un análisis anterior. Con una sola área con plan, el área ya viene
 * elegida (se ve y se puede cambiar). La del ejercicio no se ofrece sin acceso a Entrenamiento: no tendría qué mostrar.
 */
function PreguntasDelResumen() {
  const { panel, href } = useSeguimiento();
  const id = useId();
  if (panel.tipo !== 'listo') return null;
  const d = panel.datos.domains;
  const conPlan = (e: typeof d.nutrition | typeof d.training) => e.available && e.summary?.activePlan;
  const areas = [...(conPlan(d.nutrition) ? (['NUTRICION'] as const) : []), ...(conPlan(d.training) ? (['ENTRENAMIENTO'] as const) : [])];
  const aLaPregunta = (pregunta: IdDePregunta) => href({ vista: 'analizar', m: null, f: null, ...parametrosDePregunta({ id: pregunta, params: areas.length === 1 && areas[0] ? { area: areas[0] } : {} }) });
  const preguntas = PREGUNTAS_PROFESIONALES.filter((p) => p.principal && (p.id !== 'progreso-de-un-ejercicio' || d.training.available));
  return (
    <nav className="preguntas-del-resumen" aria-labelledby={`${id}-titulo`}>
      {/* Según el ancho que le toque: una franja de un renglón, o una tarjeta con las preguntas una debajo de la otra. */}
      <div className="preguntas-del-resumen__caja">
        <h2 id={`${id}-titulo`}>
          <Icono nombre="pregunta" tamano={20} />
          Empezar por una pregunta
        </h2>
        <ul className="preguntas-del-resumen__lista">
          {preguntas.map((p) => (
            <li key={p.id}>
              <Enlace href={aLaPregunta(p.id)}>{p.pregunta}</Enlace>
            </li>
          ))}
        </ul>
        <Enlace className="preguntas-del-resumen__mas" href={href({ vista: 'analizar', m: null, f: null, ...parametrosDePregunta(null) })}>
          Más preguntas
        </Enlace>
      </div>
    </nav>
  );
}
