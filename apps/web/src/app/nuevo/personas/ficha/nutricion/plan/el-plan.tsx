'use client';

/**
 * El plan de comidas que rige, como lo ve la persona: cada comida con sus opciones, su foto y lo que aporta, y lo que da un día frente
 * al objetivo. No se edita acá: para corregirlo se arma una versión nueva, y la que rige no cambia hasta que se active la otra.
 */
import { fechaCivil, COPY_RECETAS, type VersionDePlan } from '@be/domain';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Enlace } from '../../../../../../components/enlace';
import { HojaDelPlanImpresa } from '../../../../../../components/hoja-del-plan';
import { Icono } from '../../../../../../components/icono';
import { MenuDeAcciones } from '../../../../../../components/menu-de-acciones';
import { diaSinElAnioEnCurso, horaDelDia } from '../../../../../../lib/formato';
import { COPY_HOJA_DEL_PLAN } from '../../../../../../lib/hoja-del-plan';
import { useAntesDeSalir } from '../../../../../../components/salida-segura';
import { useDescargarElPlan } from '../../../../../pro/advisees/descargar-el-plan';
import { COPY_RECETA_EN_EL_PLAN } from '../../../../../pro/advisees/nutrition/receta-en-el-plan';
import { porDiaDe, useLosObjetivosDeComidas, type PlanConLoQueAporta } from '../../../../datos/comidas';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { hrefDeLaMesa } from '../../../../mesa/rutas';
import { Falla } from '../../../../piezas/falla';
import type { FotoDelPlato } from '../../../../piezas/foto';
import { Segmento } from '../../../../piezas/segmento';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { conVariables } from '../../../../piezas/variables';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { Alimento } from '../../../../plantillas/comidas/abierta';
import { BarraDeMacros, ConLetras, DibujoDelPlato } from '../../../../plantillas/comidas/instrumentos';
import { conSuUnidad, diaDeLaTapa, porQueNoSuma, queFaltaParaSumar, rangoCortito, repartoDelDia, type ComidaLeida, type DiaLeido, type OpcionLeida } from '../../../../plantillas/comidas/lectura';
import { VentanaDeUnaDeComidas } from '../../../../plantillas/comidas/nueva';
import { hrefDeUnaDeComidas } from '../../../../plantillas/rutas';
import { esUnPlanNuevo } from '../../cabeza/mensajes';
import { useFicha } from '../../usar-ficha';
import { useFijarElObjetivo } from '../objetivo/fijarlo';
import type { ElPlan } from '../usar-lo-de-nutricion';
import { VentanaDeComparar } from './comparar';
import { useUnaVersionNueva, VentanaDeDescartar, VentanaDesdeUnaPlantilla } from './una-version-nueva';
import { VentanaDeLoQueCome } from './lo-que-come';
import { ElPrimerPlan } from './primer-plan';
import { comoEstan, elDiaFrenteAlObjetivo, enIngredientes, exactosDe, type ComoEstan } from './versiones';
import './plan.css';

const icono = (nombre: Parameters<typeof Icono>[0]['nombre']) => <Icono nombre={nombre} tamano={18} />;
const FALTA_EL_OBJETIVO = 'Primero hace falta su objetivo';

export function ElPlanDeComidas({ plan }: { plan: ElPlan }) {
  const { nombre } = useFicha();
  const estan = useMemo(() => comoEstan(plan.versiones), [plan.versiones]);
  if (plan.tipo === 'falla') return <Falla texto={textoDelPorQue(plan.motivo!, 'su plan de comidas')} reintentar={plan.releer} />;
  if (plan.tipo === 'cargando') return <span className="be-espera be-nutri__espera" role="status" aria-label="Leyendo su plan de comidas" />;
  return (
    <>
      {estan.enPreparacion ? <LaQueSePrepara estan={estan} nombre={nombre} alCambiar={plan.releer} /> : null}
      {plan.sinObjetivo ? <Falla texto={textoDelPorQue(plan.sinObjetivo, 'su objetivo')} reintentar={plan.releerElObjetivo} /> : null}
      {plan.vigente && plan.leido && estan.vigente ? <ElQueRige rige={plan.vigente} plan={plan} estan={estan} /> : <SinPlan plan={plan} estan={estan} />}
    </>
  );
}

// ─── La versión en preparación ────────────────────────────────────────────────────────────────

function LaQueSePrepara({ estan, nombre, alCambiar }: { estan: ComoEstan; nombre: string; alCambiar: () => void }) {
  const { id, avisar } = useFicha();
  const [descartando, setDescartando] = useState(false);
  const suya = estan.enPreparacion!;
  const cerrar = () => {
    setDescartando(false);
    alCambiar();
  };
  return (
    <div className="be-plan__prepara">
      <p>
        <strong>Versión {suya.numero}, en preparación.</strong> {nombre} no la ve hasta que la actives.
      </p>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setDescartando(true)}>
        Descartarla
      </button>
      <Enlace href={hrefDeLaMesa('comidas', id, suya.planId)} className="be-boton be-boton--compacto">
        Seguir armándola
      </Enlace>
      {descartando ? (
        <VentanaDeDescartar
          enPreparacion={suya}
          vigente={estan.vigente}
          alCerrar={cerrar}
          alDescartar={(texto) => {
            avisar({ texto });
            cerrar();
          }}
        />
      ) : null}
    </div>
  );
}

// ─── La que rige ──────────────────────────────────────────────────────────────────────────────

function ElQueRige({ rige, plan, estan }: { rige: PlanConLoQueAporta; plan: ElPlan; estan: ComoEstan }) {
  const { token, id, sesionPerdida, nombre, identidadId, avisar, abrir, hoy, zona } = useFicha();
  const objetivoId = plan.suObjetivo === undefined ? undefined : (plan.suObjetivo?.versionId ?? null);
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const version = rige.plan;
  const vigente = estan.vigente!;
  const [cual, setCual] = useState<string | null>(null);
  const [ventana, setVentana] = useState<'comparar' | 'guardar' | 'plantilla' | 'come' | null>(null);
  const cerrar = () => setVentana(null);
  const nueva = useUnaVersionNueva(objetivoId, plan.releer);
  const fijar = useFijarElObjetivo(plan);
  // El objetivo del que salió esta versión; puede no ser el que rige hoy.
  const esElDeHoy = objetivoId === version.objectiveVersionId;
  const todos = useLosObjetivosDeComidas(token, objetivoId === undefined || esElDeHoy ? null : id, sesionPerdida);
  const elDeAntes = todos.lectura.tipo === 'lista' ? (todos.lectura.valor.find((o) => o.versionId === version.objectiveVersionId) ?? null) : null;
  const objetivo = esElDeHoy ? plan.objetivo : elDeAntes && porDiaDe(elDeAntes);
  const hoja = useDescargarElPlan({ plan: { area: 'NUTRICION', version }, numero: vigente.numero, token, asesoradoId: id, sesionPerdida, objetivo: esElDeHoy ? (plan.suObjetivo?.version ?? null) : elDeAntes, persona: nombre });
  const dias = plan.leido!.dias;
  const dia = dias.find((d) => d.clave === cual) ?? diaDeLaTapa(plan.leido!);
  const sinObjetivoHoy = objetivoId === null;
  const puedeCrear = !estan.enPreparacion && !!objetivoId;
  const porQueNoCrea = estan.enPreparacion ? 'Ya hay una en preparación' : sinObjetivoHoy ? FALTA_EL_OBJETIVO : objetivoId === undefined ? 'Falta leer su objetivo' : null;
  return (
    <section aria-labelledby="plan-titulo">
      <header className="be-plan__cabeza">
        <div>
          <h2 id="plan-titulo">Plan activo, versión {vigente.numero}</h2>
          <p className="be-nota">Rige desde el {diaSinElAnioEnCurso(vigente.activadaEl)}. Es lo que ve en su app.</p>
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
              ...(esUnPlanNuevo(fechaCivil(vigente.activadaEl, zona), hoy) ? [{ clave: 'avisar', texto: 'Avisarle por WhatsApp', icono: icono('texto'), detalle: 'Con el mensaje ya escrito', alElegir: () => abrir({ que: 'whatsapp', con: 'plan-nutricion' }) }] : []),
              { clave: 'guardar', texto: 'Guardar como plantilla', icono: icono('plantillas'), detalle: 'Para usarla con otras personas', alElegir: () => setVentana('guardar') },
              { clave: 'plantilla', texto: 'Versión nueva desde una plantilla', icono: icono('duplicar'), noSePuede: porQueNoCrea, alElegir: () => setVentana('plantilla') },
              { clave: 'blanco', texto: 'Versión nueva en blanco', icono: icono('plan'), detalle: 'Sin copiar la que rige', noSePuede: porQueNoCrea, alElegir: () => void nueva.crear('en-blanco') },
              { clave: 'come', texto: 'Lo que come hoy', icono: icono('reportado'), detalle: 'Lo que contó, para decidirlo juntos', alElegir: () => setVentana('come') },
              { clave: 'objetivo', texto: sinObjetivoHoy ? 'Definir su objetivo' : 'Cambiar su objetivo', icono: icono('objetivo'), noSePuede: objetivoId === undefined ? 'Falta leer su objetivo' : null, alElegir: fijar.abrir },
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
      {fijar.ventana}
      {sinObjetivoHoy ? <SinObjetivo plan={plan} /> : null}
      {dias.length > 1 && dia ? <Segmento etiqueta="Qué día del plan" valor={dia.clave} opciones={dias.map((d) => ({ valor: d.clave, texto: d.nombre }))} alElegir={setCual} /> : null}
      {dia && dia.comidas.length > 0 ? (
        <>
          <LoQueDa dia={dia} objetivo={objetivo} />
          {todos.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(todos.lectura.motivo, 'el objetivo del que salió')} reintentar={() => todos.releer(true)} /> : null}
          {!esElDeHoy && elDeAntes ? <p className="be-nota">Está comparado con el objetivo del que salió este plan. {sinObjetivoHoy ? 'Ese objetivo ya no rige.' : 'Después definiste otro.'}</p> : null}
          <LasComidas key={dia.clave} dia={dia} version={version} fotoDe={plan.fotoDe} />
        </>
      ) : (
        <p className="be-nota">Este día todavía no tiene comidas.</p>
      )}
      <details className="be-plan__constancia">
        <summary>Constancia de la activación</summary>
        <p className="be-nota">
          Activada el {diaSinElAnioEnCurso(vigente.activadaEl)} a las {horaDelDia(new Date(vigente.activadaEl))}.{version.snapshotDigest ? ` Su código, para comprobar que no cambió desde entonces: ${version.snapshotDigest.slice(0, 16)}…` : ''}
        </p>
      </details>
      {ventana === 'comparar' ? <VentanaDeComparar historial={estan.historial} objetivo={plan.suObjetivo ?? null} alCerrar={cerrar} /> : null}
      {ventana === 'plantilla' ? <VentanaDesdeUnaPlantilla nueva={nueva} alCerrar={cerrar} /> : null}
      {ventana === 'come' ? <VentanaDeLoQueCome alCerrar={cerrar} /> : null}
      {ventana === 'guardar' ? (
        <VentanaDeUnaDeComidas
          token={token}
          identidadId={identidadId}
          sesionPerdida={sesionPerdida}
          de={rige}
          alCerrar={cerrar}
          alQuedar={(p) => {
            avisar({ texto: `«${p.name}» ya está entre tus plantillas. En su plan no cambió nada.`, accion: { texto: 'Abrirla', alTocar: () => antesDeSalir(() => router.push(hrefDeUnaDeComidas(p.templateId))) } });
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

/** Lo que puede dar un día, de lo que menos a lo que más, con la marca de lo que indica su objetivo. */
function LoQueDa({ dia, objetivo }: { dia: DiaLeido; objetivo: ElPlan['objetivo'] }) {
  const falta = porQueNoSuma(dia);
  if (falta) return <p className="be-aparte">{falta.tipo === 'falta' ? queFaltaParaSumar(falta.rango.faltan) : 'Sus opciones no tienen cantidades: no hay qué sumar.'}</p>;
  return (
    <dl className="be-plan__da" aria-label="Lo que da un día, según lo que elija">
      {elDiaFrenteAlObjetivo(dia, objetivo).map((x) => (
        <div key={x.n} data-tono={x.tono}>
          <dt>{x.nombre}</dt>
          <dd>
            {x.da ?? 'Sin dato'}
            {x.objetivo ? <small> objetivo {x.objetivo}</small> : null}
          </dd>
          {x.da ? (
            <i aria-hidden="true" data-marca={x.marca === null ? undefined : ''} style={conVariables({ '--desde': x.desde, '--hasta': x.hasta, '--marca': x.marca ?? 0 })} />
          ) : null}
        </div>
      ))}
    </dl>
  );
}

// ─── Las comidas ──────────────────────────────────────────────────────────────────────────────

type RecetaDeLaOpcion = NonNullable<VersionDePlan['dayTypes'][number]['meals'][number]['options'][number]['recipe']>;
/** La receta de una opción, por el lugar que ocupa: `d0-c1-o2`. */
function recetaDe(version: VersionDePlan, clave: string): RecetaDeLaOpcion | null {
  const [, i, j, k] = /^d(\d+)-c(\d+)-o(\d+)$/.exec(clave) ?? [];
  return version.dayTypes[Number(i)]?.meals[Number(j)]?.options[Number(k)]?.recipe ?? null;
}

function LasComidas({ dia, version, fotoDe }: { dia: DiaLeido; version: VersionDePlan; fotoDe: (o: OpcionLeida) => FotoDelPlato | null }) {
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(new Set());
  const todas = dia.comidas.flatMap((c) => c.opciones.map((o) => o.clave));
  const todos = todas.length > 0 && todas.every((k) => abiertos.has(k));
  const alternar = (clave: string) => setAbiertos((a) => new Set(a.has(clave) ? [...a].filter((x) => x !== clave) : [...a, clave]));
  return (
    <>
      <div className="be-plan__barra">
        <h3>Sus comidas</h3>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => setAbiertos(new Set(todos ? [] : todas))}>
          {todos ? 'Cerrar los ingredientes' : 'Ver todos los ingredientes'}
        </button>
      </div>
      <div className="be-plan__comidas">
        {dia.comidas.map((c) => (
          <UnaComida key={c.clave} comida={c} version={version} fotoDe={fotoDe} abiertos={abiertos} alternar={alternar} />
        ))}
      </div>
    </>
  );
}

function UnaComida({ comida, version, fotoDe, abiertos, alternar }: { comida: ComidaLeida; version: VersionDePlan; fotoDe: (o: OpcionLeida) => FotoDelPlato | null; abiertos: ReadonlySet<string>; alternar: (clave: string) => void }) {
  const kcal = rangoCortito(comida.rango.energyKcal);
  return (
    <section aria-label={comida.nombre}>
      <h4>
        {comida.nombre}
        <small>{comida.deIntercambio ? 'en porciones de intercambio' : kcal ? `${kcal} kcal` : ''}</small>
      </h4>
      {comida.opciones.length === 0 ? <p className="be-nota">Todavía sin opciones.</p> : null}
      <ul>
        {comida.opciones.map((o) => (
          <UnaOpcion key={o.clave} opcion={o} receta={recetaDe(version, o.clave)} foto={fotoDe(o)} abierta={abiertos.has(o.clave)} alternar={() => alternar(o.clave)} />
        ))}
      </ul>
    </section>
  );
}

function UnaOpcion({ opcion: o, receta, foto, abierta, alternar }: { opcion: OpcionLeida; receta: RecetaDeLaOpcion | null; foto: FotoDelPlato | null; abierta: boolean; alternar: () => void }) {
  const total = exactosDe(o);
  const reparto = repartoDelDia(total);
  const id = `ingredientes-${o.clave}`;
  return (
    <li>
      <DibujoDelPlato opcion={o} foto={foto} grande />
      <strong>{o.nombre}</strong>
      {total.energyKcal === null ? (
        <small>Sin las calorías: falta un dato.</small>
      ) : (
        <p>
          <b>{conSuUnidad(total.energyKcal, 'energyKcal')}</b>
          <ConLetras de={(n) => total[n]} />
        </p>
      )}
      {reparto ? <BarraDeMacros partes={reparto} /> : null}
      {o.alimentos.length === 0 ? (
        <small>Todavía sin alimentos.</small>
      ) : (
        <button type="button" className="be-plan__ver" aria-expanded={abierta} aria-controls={id} onClick={alternar}>
          <Icono nombre={abierta ? 'arriba' : 'abajo'} tamano={15} />
          {enIngredientes(o.alimentos.length)}
          <span className="visualmente-oculto"> de {o.nombre}</span>
        </button>
      )}
      <div id={id} hidden={!abierta} className="be-plan__ingredientes">
        {receta ? <p className="be-nota">{`${COPY_RECETAS.opcionDeReceta(receta.name, receta.versionNumber)} · ${receta.adapted ? COPY_RECETA_EN_EL_PLAN.adaptada : COPY_RECETAS.porcionDeLaOpcion}`}</p> : null}
        <ul>
          {o.alimentos.map((a) => (
            <Alimento key={a.clave} alimento={a} siFalta="sin cantidad" />
          ))}
        </ul>
      </div>
    </li>
  );
}

// ─── Sin un plan ──────────────────────────────────────────────────────────────────────────────

function SinObjetivo({ plan }: { plan: ElPlan }) {
  const fijar = useFijarElObjetivo(plan);
  return (
    <div className="be-aparte">
      <p>
        <strong>No tiene un objetivo vigente.</strong> Una versión nueva del plan parte de su objetivo.
      </p>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={fijar.abrir}>
        Definir su objetivo
      </button>
      {fijar.ventana}
    </div>
  );
}

function SinPlan({ plan, estan }: { plan: ElPlan; estan: ComoEstan }) {
  const { nombre } = useFicha();
  const [ventana, setVentana] = useState<'comparar' | 'plantilla' | null>(null);
  const nueva = useUnaVersionNueva(plan.suObjetivo?.versionId, plan.releer);
  const [ultima] = estan.historial;
  const elPrimero = !ultima && !estan.enPreparacion && !plan.sinObjetivo;
  return (
    <section aria-labelledby="plan-titulo">
      <h2 id="plan-titulo">{ultima ? 'Hoy no tiene un plan activo' : 'Todavía no tiene un plan de comidas'}</h2>
      {ultima ? <p className="be-nota">{`El último fue la versión ${ultima.numero}, activada el ${diaSinElAnioEnCurso(ultima.activadaEl)}.`}</p> : null}
      {nueva.error && !ventana ? <Falla texto={nueva.error} alCerrar={nueva.olvidarElError} /> : null}
      {elPrimero ? <ElPrimerPlan plan={plan} creando={nueva.creando} alArmar={() => void nueva.crear('en-blanco')} alUsarPlantilla={() => setVentana('plantilla')} /> : null}
      {plan.suObjetivo === null && !elPrimero ? <SinObjetivo plan={plan} /> : null}
      {plan.suObjetivo && !estan.enPreparacion && !elPrimero ? (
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
      {ventana === 'comparar' ? <VentanaDeComparar historial={estan.historial} objetivo={plan.suObjetivo ?? null} alCerrar={() => setVentana(null)} /> : null}
      {ventana === 'plantilla' ? <VentanaDesdeUnaPlantilla nueva={nueva} alCerrar={() => setVentana(null)} /> : null}
    </section>
  );
}
