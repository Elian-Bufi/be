'use client';

/**
 * El plan de entrenamiento que rige: desde cuándo, en qué fase está, qué días va y qué sigue; cada sesión sobre el cuerpo, serie por serie
 * y en su tiempo; y lo que se indicó aparte. No se edita acá: para corregirlo se arma una versión nueva, y la que rige no cambia hasta
 * que se active la otra.
 */
import { fechaCivil } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { HojaDelPlanImpresa } from '../../../../../../components/hoja-del-plan';
import { Icono } from '../../../../../../components/icono';
import { MenuDeAcciones } from '../../../../../../components/menu-de-acciones';
import { useAntesDeSalir } from '../../../../../../components/salida-segura';
import { cambiarLaDireccion } from '../../../../../../lib/direccion';
import { diaDelAnioEnCurso, diaSinElAnioEnCurso, horaDelDia } from '../../../../../../lib/formato';
import { COPY_HOJA_DEL_PLAN } from '../../../../../../lib/hoja-del-plan';
import { useDescargarElPlan } from '../../../../../pro/advisees/descargar-el-plan';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { semanaDeHoy, type PlantillaLeida } from '../../../../plantillas/lectura';
import { hrefDeUnaPropia } from '../../../../plantillas/rutas';
import { esUnPlanNuevo } from '../../cabeza/mensajes';
import { hrefDeFicha } from '../../rutas';
import { useFicha } from '../../usar-ficha';
import { comoEstan, type ComoEstan } from '../../versiones/estado';
import { LaQueSePrepara } from '../../versiones/la-que-se-prepara';
import type { LoQueSeMira } from '../direccion';
import type { LoHecho } from '../usar-lo-hecho';
import { useAntesDelPlan, type AntesDelPlan } from './antes-del-plan';
import { VentanaDeComparar } from './comparar';
import { VentanaDeGuardar } from './guardar';
import { haceCuanto, loQueQuedaAfuera, loQueSigue, loQueViene, lugarDeLaFase, queDiasVa } from './plan';
import { ElPrimerPlan } from './primer-plan';
import { ComoEstaPlanificado, LasFases, LaSemana, LoQueViene } from './semana';
import { useUnaVersionNueva, VentanaDesdeUnaPlantilla } from './una-version-nueva';
import { useElPlan, type ElPlan } from './usar-el-plan';
import '../../nutricion/plan/plan.css';
import './elplan.css';

const icono = (nombre: Parameters<typeof Icono>[0]['nombre']) => <Icono nombre={nombre} tamano={18} />;

interface Props {
  /** Lo que hizo. `null`: todavía no llegó, o no se pudo leer. */
  readonly lo: LoHecho | null;
  readonly mira: LoQueSeMira;
  readonly alAbrirElEjercicio: (clave: string) => void;
}

export function ElPlanDeEntrenamiento(props: Props) {
  const plan = useElPlan();
  const estan = useMemo(() => comoEstan(plan.versiones), [plan.versiones]);
  if (plan.tipo === 'falla') return <Falla texto={textoDelPorQue(plan.motivo!, 'su plan de entrenamiento')} reintentar={plan.releer} />;
  if (plan.tipo === 'cargando') return <span className="be-espera be-elplan__espera" role="status" aria-label="Leyendo su plan de entrenamiento" />;
  return (
    <div className="be-elplan" data-tono="entrenamiento">
      {estan.enPreparacion ? <LaQueSePrepara area="entrenamiento" estan={estan} alCambiar={plan.releer} /> : null}
      {plan.sinObjetivo ? <Falla texto={textoDelPorQue(plan.sinObjetivo, 'su objetivo')} reintentar={plan.releerElObjetivo} /> : null}
      {plan.vigente && plan.leido && estan.vigente ? <ElQueRige {...props} plan={plan} leido={plan.leido} estan={estan} /> : <SinPlan plan={plan} estan={estan} />}
    </div>
  );
}

// ─── El que rige ──────────────────────────────────────────────────────────────────────────────

function ElQueRige({ lo, mira, alAbrirElEjercicio, plan, leido, estan }: Props & { plan: ElPlan; leido: PlantillaLeida; estan: ComoEstan }) {
  const { token, id, sesionPerdida, nombre, avisar, abrir, hoy, zona } = useFicha();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const version = plan.vigente!;
  const vigente = estan.vigente!;
  const objetivoId = plan.objetivo === undefined ? undefined : (plan.objetivo?.versionId ?? null);
  const [ventana, setVentana] = useState<'comparar' | 'guardar' | 'plantilla' | null>(null);
  const cerrar = () => setVentana(null);
  const nueva = useUnaVersionNueva(objetivoId, plan.releer);
  const antes = useAntesDelPlan(plan);
  const hoja = useDescargarElPlan({ plan: { area: 'ENTRENAMIENTO', version }, numero: vigente.numero, token, asesoradoId: id, sesionPerdida, persona: nombre });

  const semana = leido.semanas.find((s) => s.clave === mira.fase) ?? semanaDeHoy(version, leido, hoy);
  const pedida = Number(mira.sesion ?? 0);
  const indice = semana && Number.isInteger(pedida) && pedida >= 1 && pedida <= semana.sesiones.length ? pedida - 1 : null;
  const mirar = (fase: string, sesion: number | null) => cambiarLaDireccion(hrefDeFicha(id, 'entrenamiento', 'plan', { ...(leido.semanas.length > 1 ? { fase } : {}), ...(sesion ? { sesion: String(sesion) } : {}) }));
  const fase = semana ? lugarDeLaFase(semana.clave) : 0;

  const sesiones = lo?.sesiones ?? null;
  const rigeDesde = fechaCivil(vigente.activadaEl, zona);
  const cuanto = haceCuanto(rigeDesde, hoy);
  const desde = cuanto.startsWith('hace') ? `el ${diaSinElAnioEnCurso(vigente.activadaEl)}, ${cuanto}` : cuanto;
  const viene = useMemo(() => loQueViene(version, sesiones, hoy, rigeDesde), [version, sesiones, hoy, rigeDesde]);
  const sigue = useMemo(() => (viene || !sesiones ? null : loQueSigue(version, sesiones, hoy)), [viene, version, sesiones, hoy]);
  const afuera = loQueQuedaAfuera(version);
  const sinObjetivoHoy = objetivoId === null;
  const puedeCrear = !estan.enPreparacion && !!objetivoId;
  const porQueNoCrea = estan.enPreparacion ? 'Ya hay una en preparación' : sinObjetivoHoy ? 'Primero hace falta su objetivo' : objetivoId === undefined ? 'Falta leer su objetivo' : null;
  return (
    <section className="be-elplan__rige" aria-labelledby="plan-titulo">
      <header className="be-plan__cabeza">
        <div className="be-elplan__dice">
          <h2 id="plan-titulo">Plan activo, versión {vigente.numero}</h2>
          <p>
            Rige desde {desde}. {queDiasVa(version, sesiones, hoy)}
            {sigue ? (
              <>
                {' '}
                Si va en orden, sigue <strong>{sigue.sigue}</strong>: la última que registró fue {sigue.ultima}, el {diaDelAnioEnCurso(sigue.fecha, hoy)}.
              </>
            ) : null}
          </p>
        </div>
        <div className="be-plan__acciones">
          {estan.historial.length > 1 ? (
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setVentana('comparar')}>
              Comparar
            </button>
          ) : null}
          <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(hoja.preparando, hoja.pedir)}>
            {hoja.preparando ? 'Preparando…' : 'Descargar en PDF'}
          </button>
          <MenuDeAcciones
            rotulo="lo que se puede hacer con el plan"
            texto="Más del plan"
            acciones={[
              ...(esUnPlanNuevo(rigeDesde, hoy) ? [{ clave: 'avisar', texto: 'Avisarle por WhatsApp', icono: icono('texto'), detalle: 'Con el mensaje ya escrito', alElegir: () => abrir({ que: 'whatsapp', con: 'plan-entrenamiento' }) }] : []),
              { clave: 'guardar', texto: 'Guardar como plantilla', icono: icono('plantillas'), detalle: version.blocks.length > 1 ? 'Todo el plan o una de sus fases' : 'Para usarla con otras personas', alElegir: () => setVentana('guardar') },
              { clave: 'plantilla', texto: 'Versión nueva desde una plantilla', icono: icono('duplicar'), noSePuede: porQueNoCrea, alElegir: () => setVentana('plantilla') },
              { clave: 'blanco', texto: 'Versión nueva en blanco', icono: icono('plan'), detalle: 'Sin copiar la que rige', noSePuede: porQueNoCrea, alElegir: () => void nueva.crear('en-blanco') },
              { clave: 'evaluaciones', texto: 'Sus evaluaciones', icono: icono('reportado'), detalle: 'Verlas o registrar otra', alElegir: antes.verLasEvaluaciones },
              { clave: 'primera', texto: antes.primeraEmpezada ? 'Seguir con la primera sesión' : 'Primera sesión', icono: icono('series'), detalle: 'Ver con qué arranca cada ejercicio', alElegir: antes.hacerLaPrimera },
              { clave: 'objetivo', texto: sinObjetivoHoy ? 'Definir su objetivo' : 'Cambiar su objetivo', icono: icono('objetivo'), noSePuede: objetivoId === undefined ? 'Falta leer su objetivo' : null, alElegir: antes.fijarElObjetivo },
            ]}
          />
          {puedeCrear ? (
            <button type="button" className="be-boton" {...siNoEspera(nueva.creando, () => void nueva.crear({ basedOnPlanId: version.planId }))}>
              {nueva.creando ? 'Creando…' : 'Nueva versión'}
            </button>
          ) : null}
        </div>
      </header>
      {nueva.error && ventana !== 'plantilla' ? <Falla texto={nueva.error} alCerrar={nueva.olvidarElError} /> : null}
      {sinObjetivoHoy ? <SinObjetivo antes={antes} /> : null}
      {viene ? <LoQueViene de={viene} /> : null}
      {afuera ? <p className="be-aparte">{afuera}</p> : null}
      <LasFases version={version} leido={leido} elegida={fase} alElegir={(clave) => mirar(clave, null)} />
      {semana && semana.sesiones.length > 0 ? <LaSemana leido={leido} semana={semana} indice={indice} lo={lo} alMirar={mirar} alAbrirElEjercicio={alAbrirElEjercicio} /> : <p className="be-nota">Esta fase todavía no tiene sesiones.</p>}
      <ComoEstaPlanificado version={version} fase={fase} objetivo={plan.objetivo ?? null} />
      <details className="be-plan__constancia">
        <summary>Constancia de la activación</summary>
        <p className="be-nota">
          Activada el {diaSinElAnioEnCurso(vigente.activadaEl)} a las {horaDelDia(new Date(vigente.activadaEl))}.{version.snapshotDigest ? ` Su código, para comprobar que no cambió desde entonces: ${version.snapshotDigest.slice(0, 16)}…` : ''}
        </p>
      </details>
      {antes.ventana}
      {ventana === 'comparar' ? <VentanaDeComparar historial={estan.historial} alCerrar={cerrar} /> : null}
      {ventana === 'plantilla' ? <VentanaDesdeUnaPlantilla nueva={nueva} alCerrar={cerrar} /> : null}
      {ventana === 'guardar' ? (
        <VentanaDeGuardar
          plan={version}
          alCerrar={cerrar}
          alQuedar={(p) => {
            avisar({ texto: `«${p.name}» ya está entre tus plantillas. En su plan no cambió nada.`, accion: { texto: 'Abrirla', alTocar: () => antesDeSalir(() => router.push(hrefDeUnaPropia(p.templateId))) } });
            cerrar();
          }}
        />
      ) : null}
      {hoja.confirmando ? (
        <Ventana
          titulo={COPY_HOJA_DEL_PLAN.conNombresOcultosTitulo}
          ancho="chica"
          alCerrar={hoja.dejarlo}
          pie={
            <>
              <Cancelar />
              <button type="button" className="be-boton" onClick={hoja.preparar}>
                {COPY_HOJA_DEL_PLAN.descargarSinNombres}
              </button>
            </>
          }
        >
          <p>{COPY_HOJA_DEL_PLAN.conNombresOcultos}</p>
        </Ventana>
      ) : null}
      {hoja.hoja ? <HojaDelPlanImpresa hoja={hoja.hoja} /> : null}
    </section>
  );
}

// ─── Sin un plan ──────────────────────────────────────────────────────────────────────────────

function SinObjetivo({ antes }: { antes: AntesDelPlan }) {
  return (
    <div className="be-aparte">
      <p>
        <strong>No tiene un objetivo vigente.</strong> Una versión nueva del plan parte de su objetivo.
      </p>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={antes.fijarElObjetivo}>
        Definir su objetivo
      </button>
    </div>
  );
}

function SinPlan({ plan, estan }: { plan: ElPlan; estan: ComoEstan }) {
  const { nombre } = useFicha();
  const [ventana, setVentana] = useState<'comparar' | 'plantilla' | null>(null);
  const cerrar = () => setVentana(null);
  const nueva = useUnaVersionNueva(plan.objetivo?.versionId, plan.releer);
  const [ultima] = estan.historial;
  const elPrimero = !ultima && !estan.enPreparacion && !plan.sinObjetivo;
  const antes = useAntesDelPlan(plan, elPrimero);
  return (
    <section aria-labelledby="plan-titulo">
      <h2 id="plan-titulo">{ultima ? 'Hoy no tiene un plan activo' : 'Todavía no tiene un plan de entrenamiento'}</h2>
      {ultima ? <p className="be-nota">{`El último fue la versión ${ultima.numero}, activada el ${diaSinElAnioEnCurso(ultima.activadaEl)}.`}</p> : null}
      {nueva.error && !ventana ? <Falla texto={nueva.error} alCerrar={nueva.olvidarElError} /> : null}
      {elPrimero ? <ElPrimerPlan plan={plan} antes={antes} creando={nueva.creando} alArmar={() => void nueva.crear('en-blanco')} alUsarPlantilla={() => setVentana('plantilla')} /> : null}
      {plan.objetivo === null && !elPrimero ? <SinObjetivo antes={antes} /> : null}
      {plan.objetivo && !estan.enPreparacion && !elPrimero ? (
        <div className="be-plan__empezar">
          <p>Su objetivo ya está. Armalo desde cero o partí de una plantilla: {nombre} no ve nada hasta que lo actives.</p>
          <button type="button" className="be-boton" {...siNoEspera(nueva.creando, () => void nueva.crear('en-blanco'))}>
            {nueva.creando ? 'Creando…' : 'Armar el plan'}
          </button>
          <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setVentana('plantilla')}>
            Desde una plantilla
          </button>
        </div>
      ) : null}
      {estan.historial.length > 1 ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setVentana('comparar')}>
          Comparar las versiones anteriores
        </button>
      ) : null}
      {antes.ventana}
      {ventana === 'comparar' ? <VentanaDeComparar historial={estan.historial} alCerrar={cerrar} /> : null}
      {ventana === 'plantilla' ? <VentanaDesdeUnaPlantilla nueva={nueva} alCerrar={cerrar} /> : null}
    </section>
  );
}
