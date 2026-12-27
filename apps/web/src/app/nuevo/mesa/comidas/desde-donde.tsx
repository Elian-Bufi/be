'use client';

/**
 * Desde dónde se empieza, cuando no hay un borrador abierto: el plan de hoy, en blanco, una plantilla tuya o una versión anterior. Cada
 * punto de partida muestra lo que da su día antes de elegirlo, y un toque crea el borrador. A la persona no le llega nada.
 */
import { enumerarZonas, type GrupoDeAlimento, type ResumenDePlantillaNutricional, type VersionDePlan } from '@be/domain';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { diaEnUnaFrase } from '../../../../lib/formato';
import { useALaVista } from '../../../../lib/medios';
import { useDetalleDeComidas, useLasTuyasDeComidas, useLosAlimentos } from '../../datos/comidas';
import { useUnaVersion, type UnaVersionActivada } from '../../datos/mesa-comidas';
import type { SesionPerdida } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { HacesDeLaTapa } from '../../plantillas/comidas/instrumentos';
import { alimentosDe, diaDeLaTapa, diaEnPalabras, enComidas, leerPlanDeComidas, leerPlantillaDeComidas, porQueNoSuma, renglonesDeComidas, type ComidasLeidas } from '../../plantillas/comidas/lectura';
import { EsperaDeLosHaces } from '../../plantillas/comidas/tapa';
import { hrefDeSuResumenDeNutricion } from '../../plantillas/rutas';
import type { LoDeLaPersona } from './abierta';
import { aEntrada } from './borrador';
import type { ComoSalioCrear, PuntoDePartida } from './crear';
import { hrefDeSuPlan } from './direccion';
import { COMIDAS_DE_SIEMPRE, type Estructura } from './estructura';
import { loQueLleva } from './lo-que-no-come';
import { LaFranja, useLoSuyo, VentanaDeLoQueContesto } from './lo-que-contesto';
import { MarcoDeLaMesa } from './marco';

type Empezar = (cual: string, desde: PuntoDePartida, nombres?: VersionDePlan) => void;
interface EnComun {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly afuera: readonly GrupoDeAlimento[];
  /** Cuál se está creando. */
  readonly creando: string | null;
  readonly empezar: Empezar;
}

export function DesdeDonde({ activadas, objetivoLeido, crear, alAbrir, ...de }: LoDeLaPersona & { activadas: readonly UnaVersionActivada[]; /** Ya se sabe si tiene un objetivo. */ objetivoLeido: boolean; crear: (p: PuntoDePartida) => Promise<ComoSalioCrear | null>; alAbrir: (b: VersionDePlan | null) => void }) {
  const { token, sesionPerdida, personaId, nombre, objetivo, avisar } = de;
  const suyo = useLoSuyo(token, personaId, sesionPerdida);
  const tuyas = useLasTuyasDeComidas(token, sesionPerdida);
  const [creando, setCreando] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  /** Una versión con alimentos que ya no están: se puede empezar sin ellos. */
  const [sinEllos, setSinEllos] = useState<{ readonly quienes: string; readonly estructura: Estructura } | null>(null);

  const empezar: Empezar = (cual, desde, version) => {
    if (creando) return;
    setCreando(cual);
    setFalla(null);
    setSinEllos(null);
    void crear(desde).then((r) => {
      setCreando(null);
      if (!r) return;
      if (r.tipo === 'listo') return alAbrir(r.borrador);
      if (r.tipo === 'ya-hay') {
        avisar({ texto: 'Ya había un borrador abierto: es este.' });
        return alAbrir(null);
      }
      if (r.tipo === 'faltan' && desde.tipo === 'estructura' && version) {
        const nombres = r.donde.map(({ i, j, k, l }) => `«${version.dayTypes[i]?.meals[j]?.options[k]?.items[l]?.name ?? 'un alimento'}»`);
        const salen = new Set(r.donde.map(({ i, j, k, l }) => `${i}-${j}-${k}-${l}`));
        return setSinEllos({
          quienes: enumerarZonas([...new Set(nombres)]),
          estructura: desde.estructura.map((d, i) => ({ ...d, meals: d.meals.map((m, j) => ({ ...m, options: m.options.map((o, k) => ({ ...o, items: o.items.filter((_, l) => !salen.has(`${i}-${j}-${k}-${l}`)) })) })) })),
        });
      }
      setFalla(r.tipo === 'falla' ? r.texto : 'Tiene alimentos que ya no están en el catálogo. Elegí otro comienzo.');
    });
  };

  const vigente = activadas.find((v) => v.vigente) ?? null;
  const anteriores = activadas.filter((v) => !v.vigente);
  const comun: EnComun = { token, sesionPerdida, afuera: suyo.afuera, creando, empezar };
  const lasTuyas = tuyas.estado.tipo === 'listo' ? tuyas.estado.items.filter((p) => p.state === 'ACTIVE') : [];
  return (
    <MarcoDeLaMesa titulo={`Plan de comidas de ${nombre}`} bajada="Elegí desde dónde empezás. Se crea un borrador: no lo ve hasta que lo actives." volver={hrefDeSuPlan(personaId)} ocupado={creando !== null}>
      <LaFranja suyo={suyo} />
      {objetivoLeido && !objetivo ? (
        <div className="be-aparte">
          <p>
            <strong>Primero, su objetivo.</strong> El plan nace para uno: las calorías y los macros por día.
          </p>
          <Enlace href={hrefDeSuResumenDeNutricion(personaId)} className="be-boton be-boton--compacto">
            Escribirlo
          </Enlace>
        </div>
      ) : null}
      {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
      {sinEllos ? (
        <div className="be-aparte" role="alert">
          <p>
            <strong>{sinEllos.quienes} ya no está en el catálogo.</strong> Podés empezar igual: esas opciones quedan sin eso, para que lo cambies.
          </p>
          <button type="button" className="be-boton be-boton--compacto" onClick={() => empezar('sin-ellos', { tipo: 'estructura', estructura: sinEllos.estructura })}>
            {creando === 'sin-ellos' ? 'Creando…' : 'Empezar sin eso'}
          </button>
        </div>
      ) : null}
      <fieldset className="be-mesacom-origenes" disabled={!objetivo}>
        <legend className="visualmente-oculto">Desde dónde empezás</legend>
        <ul>
          {vigente ? <DesdeUnaVersion version={vigente} titulo="Copiar el plan de hoy" {...comun} /> : null}
          <Origen clave="en-blanco" titulo="En blanco" renglones={[`${COMIDAS_DE_SIEMPRE.length} comidas vacías`]} desde={{ tipo: 'en-blanco' }} {...comun}>
            <ol className="be-mesacom-origen__vacias" aria-hidden="true">
              {COMIDAS_DE_SIEMPRE.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ol>
          </Origen>
        </ul>
        {tuyas.sinArea ? null : (
          <section>
            <h2>Tus plantillas</h2>
            {lasTuyas.length > 0 ? (
              <ul>
                {lasTuyas.map((p) => (
                  <DesdeUnaPlantilla key={p.templateId} plantilla={p} {...comun} />
                ))}
              </ul>
            ) : tuyas.estado.tipo === 'cargando' ? (
              <ul aria-hidden="true">
                {[0, 1, 2].map((n) => (
                  <li key={n} className="be-mesacom-origen be-espera" />
                ))}
              </ul>
            ) : tuyas.estado.tipo === 'error' ? null : (
              <p className="be-nota">Todavía no guardaste ninguna de comidas.</p>
            )}
            {tuyas.estado.tipo === 'error' ? <Falla texto="No pudimos leer todas tus plantillas." reintentar={() => void tuyas.recargar()} /> : null}
          </section>
        )}
        {anteriores.length > 0 ? (
          <section>
            <h2>Una versión anterior</h2>
            <ul>
              {anteriores.map((v) => (
                <DesdeUnaVersion key={v.planId} version={v} titulo={`Versión ${v.numero}`} {...comun} />
              ))}
            </ul>
          </section>
        ) : null}
      </fieldset>
      {suyo.abierta ? <VentanaDeLoQueContesto suyo={suyo} nombre={nombre} /> : null}
    </MarcoDeLaMesa>
  );
}

/** Un punto de partida: lo que da, cómo se llama y qué tiene. Todo el cuadro es el botón. */
function Origen({ clave, titulo, renglones, enPalabras = null, lleva = null, desde, version, creando, empezar, children }: { clave: string; titulo: string; renglones: readonly string[]; enPalabras?: string | null; lleva?: string | null; /** `null`: todavía se lee. */ desde: PuntoDePartida | null; version?: VersionDePlan; children: ReactNode } & EnComun) {
  const id = useId();
  return (
    <li className="be-mesacom-origen" data-creando={creando === clave ? '' : undefined}>
      <button type="button" aria-describedby={enPalabras ? `${id}-dia` : undefined} aria-disabled={creando !== null || desde === null || undefined} onClick={() => (desde && !creando ? empezar(clave, desde, version) : undefined)}>
        <span className="be-mesacom-origen__dibujo">{children}</span>
        <strong>{creando === clave ? 'Creando el borrador…' : titulo}</strong>
        <span className="be-mesacom-origen__que">
          {renglones.map((r) => (
            <span key={r}>{r}</span>
          ))}
        </span>
        {lleva ? (
          <span className="be-mesacom-opcion__sello" data-lleva="">
            <Icono nombre="info" tamano={15} />
            {lleva}
          </span>
        ) : null}
      </button>
      {enPalabras ? (
        <p id={`${id}-dia`} className="visualmente-oculto">
          {enPalabras}
        </p>
      ) : null}
    </li>
  );
}

/** El haz de su primer día con comidas; si no tiene cantidades, sus comidas. */
function LoQueDa({ leida }: { leida: ComidasLeidas | null }) {
  const dia = leida ? diaDeLaTapa(leida) : null;
  const falta = dia ? porQueNoSuma(dia) : null;
  if (!leida || falta?.tipo === 'leyendo') return <EsperaDeLosHaces />;
  if (!dia || dia.comidas.length === 0) return <span className="be-nota">Todavía sin comidas.</span>;
  if (!falta) return <HacesDeLaTapa dia={dia} nombre={leida.dias.length > 1 ? dia.nombre : null} />;
  return (
    <span className="be-nota">
      {enumerarZonas(dia.comidas.map((c) => c.nombre))}. {falta.tipo === 'sin-cantidades' ? 'Sin cantidades: las ponés vos.' : 'Le falta un dato para sumar las calorías.'}
    </span>
  );
}
const gruposDe = (leida: ComidasLeidas | null) => (leida?.dias ?? []).flatMap((d) => d.comidas.flatMap((c) => c.opciones.flatMap((o) => o.alimentos.map((a) => a.grupo))));

function DesdeUnaPlantilla({ plantilla, ...comun }: { plantilla: ResumenDePlantillaNutricional } & EnComun) {
  const { token, sesionPerdida, afuera } = comun;
  const { ref, aLaVista } = useALaVista<HTMLDivElement>(true);
  const { lectura } = useDetalleDeComidas(token, aLaVista ? plantilla : null, sesionPerdida);
  const detalle = lectura.tipo === 'lista' ? lectura.valor : null;
  const alimentos = useLosAlimentos(token, useMemo(() => (detalle ? alimentosDe(detalle) : []), [detalle]), sesionPerdida);
  const leida = useMemo(() => (detalle ? leerPlantillaDeComidas(detalle, alimentos.delCatalogo) : null), [detalle, alimentos]);
  const noSeLeyo = lectura.tipo === 'falla' || alimentos.estado === 'falla';
  return (
    <Origen clave={plantilla.templateId} titulo={plantilla.name} renglones={leida ? renglonesDeComidas(leida) : [enComidas(plantilla.mealCount)]} enPalabras={leida ? leida.dias.map(diaEnPalabras).join(' ') : null} lleva={loQueLleva(gruposDe(leida), afuera)} desde={{ tipo: 'plantilla', versionId: plantilla.versionId }} {...comun}>
      <div ref={ref}>{noSeLeyo ? <span className="be-nota">No pudimos leer lo que da. Se puede usar igual.</span> : <LoQueDa leida={leida} />}</div>
    </Origen>
  );
}

function DesdeUnaVersion({ version, titulo, ...comun }: { version: UnaVersionActivada; titulo: string } & EnComun) {
  const { token, sesionPerdida, afuera } = comun;
  const { ref, aLaVista } = useALaVista<HTMLDivElement>(true);
  const { lectura, releer } = useUnaVersion(token, aLaVista ? version.planId : null, sesionPerdida);
  const entera = lectura.tipo === 'lista' ? lectura.valor : null;
  const leida = useMemo(() => (entera ? leerPlanDeComidas(entera.plan, entera.estimacion) : null), [entera]);
  // La vigente la copia BE, con sus rangos: no hace falta haberla leído. Las demás van con su estructura.
  const desde: PuntoDePartida | null = version.vigente ? { tipo: 'vigente', planId: version.planId } : entera ? { tipo: 'estructura', estructura: aEntrada(entera.plan) } : null;
  const cuando = `${version.vigente ? `Versión ${version.numero}, desde` : 'Activada'} el ${diaEnUnaFrase(version.activadaEl)}`;
  return (
    <Origen clave={version.planId} titulo={titulo} renglones={[cuando, ...(leida ? renglonesDeComidas(leida).slice(0, 1) : [])]} enPalabras={leida ? leida.dias.map(diaEnPalabras).join(' ') : null} lleva={loQueLleva(gruposDe(leida), afuera)} desde={desde} version={entera?.plan} {...comun}>
      <div ref={ref}>
        {lectura.tipo === 'falla' ? (
          <span className="be-nota" onPointerEnter={() => releer()}>
            No pudimos leer lo que da.{version.vigente ? ' Se puede copiar igual.' : ''}
          </span>
        ) : (
          <LoQueDa leida={leida} />
        )}
      </div>
    </Origen>
  );
}
