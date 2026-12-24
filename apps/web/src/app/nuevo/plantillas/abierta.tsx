'use client';

/**
 * Una plantilla de entrenamiento abierta: qué trabaja sobre el cuerpo, cada sesión en su tiempo, la huella de la semana y
 * cómo queda al lado de lo que alguien hace hoy. Una tuya y una de BE se miran igual; cambia lo que se puede hacer.
 * - **Lo que se mira va en la dirección** (`&fase=…&sesion=…`): recargar o mandarse el enlace lo conserva.
 * - Al volver del editor, el aviso de lo que se guardó o se descartó se ve acá.
 */
import type { PlantillaDeBeApi, PlantillaDeEntrenamiento } from '@be/domain';
import type { ReadonlyURLSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cambiarLaDireccion } from '../../../lib/direccion';
import { useALaVista } from '../../../lib/medios';
import { useFavoritas } from '../datos/favoritas';
import { useLasDeBe, useLosEjercicios, usePlantillaAbierta, type SesionPerdida } from '../datos/plantillas';
import { textoDelPorQue } from '../datos/usar-estante';
import { Aviso, useAviso } from '../piezas/aviso';
import { Cuerpo } from '../piezas/cuerpo';
import { Desplegable } from '../piezas/desplegable';
import { Falla } from '../piezas/falla';
import { BotonDeFavorita } from '../piezas/favorita';
import { elDia } from '../piezas/fecha';
import { sinAbrirConElPunto } from '../piezas/nombre-largo';
import { Segmento } from '../piezas/segmento';
import { NoSeAbrio, Volver } from '../piezas/volver';
import { AccionesDeUnaDeBe, AccionesDeUnaPropia, type DeLaPagina } from './acciones';
import { HuellaDeLaSemana, SesionesEnSuTiempo } from './instrumentos';
import { LadoALado } from './lado-a-lado';
import { Lamina } from './lamina';
import { cuantasSeries, ejerciciosDe, enSemanas, enSesiones, leerPlantilla, leerPlantillaDeBe, matrizDeLaSemana, rangoDeMinutos, resumenDeLaSemana, semanaDeLaTapa, type PlantillaLeida, type SemanaLeida } from './lectura';
import { volverALaLista } from './lista';
import { Planilla } from './planilla';
import { hrefDeUnaDeBe, hrefDeUnaPropia, RUTA_DE_PLANTILLAS } from './rutas';

interface Cuenta {
  readonly token: string;
  readonly identidadId: string;
  readonly sesionPerdida: SesionPerdida;
  readonly parametros: ReadonlyURLSearchParams;
}

// ─── Una tuya ─────────────────────────────────────────────────────────────────────────────────

export function PlantillaPropiaAbierta({ templateId, ...cuenta }: Cuenta & { templateId: string }) {
  const { token, sesionPerdida } = cuenta;
  const { lectura, releer } = usePlantillaAbierta(token, templateId, sesionPerdida);
  const plantilla = lectura.tipo === 'lista' ? lectura.valor : null;
  const leida = useMemo(() => (plantilla ? leerPlantilla(plantilla) : null), [plantilla]);
  const paraComparar = useMemo(() => ({ tuyas: plantilla ? [plantilla] : [], deBe: [] }), [plantilla]);
  if (lectura.tipo === 'falla') return <NoSeAbrio href={volverALaLista()} texto={textoDelPorQue(lectura.motivo, 'esa plantilla')} reintentar={lectura.motivo === 'NO_ESTA' || lectura.motivo === 'SIN_AREA' ? null : releer} />;
  if (!plantilla || !leida) return <Espera />;
  return (
    <Abierta
      {...cuenta}
      direccion={hrefDeUnaPropia(templateId)}
      clave={`t:${templateId}`}
      leida={leida}
      paraComparar={paraComparar}
      datos={datosDeUnaPropia(plantilla)}
      acciones={(pagina) => <AccionesDeUnaPropia token={token} identidadId={cuenta.identidadId} sesionPerdida={sesionPerdida} plantilla={plantilla} leida={leida} pagina={pagina} />}
    />
  );
}

const datosDeUnaPropia = (p: PlantillaDeEntrenamiento): string[] => [
  p.state === 'ARCHIVED' ? 'Tuya, retirada' : 'Tuya',
  `versión ${p.versionNumber}`,
  ...(p.copiedLoads ? ['con cargas de referencia'] : []),
  ...(p.origin ? ['guardada desde un plan'] : []),
  `actualizada el ${elDia(p.updatedAt)}`,
];

// ─── Una de BE ────────────────────────────────────────────────────────────────────────────────

export function PlantillaDeBeAbierta({ clave, ...cuenta }: Cuenta & { clave: string }) {
  const { lectura, releer } = useLasDeBe(cuenta.token, cuenta.sesionPerdida);
  const plantilla = lectura.tipo === 'lista' ? (lectura.valor.find((p) => p.key === clave) ?? null) : null;
  const leida = useMemo(() => (plantilla ? leerPlantillaDeBe(plantilla) : null), [plantilla]);
  const paraComparar = useMemo(() => ({ tuyas: [], deBe: plantilla ? [plantilla] : [] }), [plantilla]);
  if (lectura.tipo === 'falla') return <NoSeAbrio href={volverALaLista()} texto={textoDelPorQue(lectura.motivo, 'las plantillas de BE')} reintentar={lectura.motivo === 'SIN_AREA' ? null : releer} />;
  if (lectura.tipo === 'cargando') return <Espera />;
  if (!plantilla || !leida) return <NoSeAbrio href={volverALaLista()} texto="Esa plantilla de BE ya no está." reintentar={null} />;
  return (
    <Abierta
      {...cuenta}
      direccion={hrefDeUnaDeBe(clave)}
      clave={`be:${clave}`}
      leida={leida}
      paraComparar={paraComparar}
      datos={datosDeUnaDeBe(plantilla)}
      acciones={() => <AccionesDeUnaDeBe token={cuenta.token} identidadId={cuenta.identidadId} sesionPerdida={cuenta.sesionPerdida} plantilla={plantilla} leida={leida} />}
    />
  );
}

/** «lun, mié y vie», de «lun · mié · vie»: en un renglón separado con puntos, los días se leen como una lista. */
const diasEnLista = (dias: string): string => dias.replace(/ · (?=[^·]*$)/, ' y ').replaceAll(' · ', ', ');
const datosDeUnaDeBe = (p: PlantillaDeBeApi): string[] => ['De BE', p.suggestedDays ? `se sugiere ${diasEnLista(p.suggestedDays)}` : null].filter((x): x is string => x !== null);

// ─── La página ────────────────────────────────────────────────────────────────────────────────

function Abierta({
  token,
  identidadId,
  sesionPerdida,
  parametros,
  direccion,
  clave,
  leida,
  datos,
  paraComparar,
  acciones,
}: Cuenta & {
  /** La dirección de esta plantilla, sin lo que se mira adentro. */
  direccion: string;
  /** `t:…` o `be:…`: la de sus favoritas y la de la comparación. */
  clave: string;
  leida: PlantillaLeida;
  datos: readonly string[];
  paraComparar: { readonly tuyas: readonly PlantillaDeEntrenamiento[]; readonly deBe: readonly PlantillaDeBeApi[] };
  /** Lo que se puede hacer con ella (`acciones.tsx`). */
  acciones: (pagina: DeLaPagina) => ReactNode;
}) {
  const { favoritas, alternar } = useFavoritas(identidadId);
  const { aviso, avisar, cerrar } = useAviso(RUTA_DE_PLANTILLAS);
  const [error, setError] = useState<string | null>(null);
  const semana = leida.semanas.find((s) => s.clave === parametros.get('fase')) ?? semanaDeLaTapa(leida);
  const pedida = Number(parametros.get('sesion') ?? 0);
  const indice = semana && Number.isInteger(pedida) && pedida >= 1 && pedida <= semana.sesiones.length ? pedida - 1 : null;
  const sesion = semana && indice !== null ? semana.sesiones[indice] : null;
  const mirar = (fase: string, numeroDeSesion: number | null) => cambiarLaDireccion(`${direccion}${leida.semanas.length > 1 ? `&fase=${encodeURIComponent(fase)}` : ''}${numeroDeSesion ? `&sesion=${numeroDeSesion}` : ''}`);
  const ejercicios = useLosEjercicios(token, useMemo(() => ejerciciosDe([leida]), [leida]), sesionPerdida);
  const filas = useMemo(() => (semana ? matrizDeLaSemana(semana, ejercicios.zonas) : []), [semana, ejercicios.zonas]);
  const comunes = { token, sesionPerdida, ejercicios };
  // «Serie por serie», al lado de una sesión, lleva a su tabla.
  const tabla = useRef<HTMLHeadingElement>(null);
  const irALaTabla = useRef(false);
  useEffect(() => {
    if (!irALaTabla.current) return;
    irALaTabla.current = false;
    tabla.current?.focus({ preventScroll: true });
    // La lámina de esa sesión toma su medida en el primer cuadro: hasta entonces, la tabla no está en su lugar.
    let cuadro = requestAnimationFrame(() => {
      cuadro = requestAnimationFrame(() => tabla.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    });
    return () => cancelAnimationFrame(cuadro);
  }, [indice]);
  return (
    <>
      <Aviso aviso={aviso} alCerrar={cerrar} />
      <header className="be-abierta">
        <Volver href={volverALaLista()} />
        <div className="be-abierta__nombre">
          <h1>{sinAbrirConElPunto(leida.nombre)}</h1>
          <p className="be-nota">{[...datos.slice(0, 2), ...(semana ? loQueLleva(leida, semana) : []), ...datos.slice(2)].join(' · ')}</p>
        </div>
        <div className="be-abierta__acciones">
          <BotonDeFavorita nombre={leida.nombre} favorita={favoritas.has(clave)} alAlternar={() => alternar(clave)} />
          {acciones({ avisar, fallar: setError })}
        </div>
        {leida.descripcion ? <p className="be-abierta__descripcion">{leida.descripcion}</p> : null}
      </header>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}

      {!semana || semana.sesiones.length === 0 ? (
        <p className="be-vacio">Todavía no tiene sesiones: se agregan desde «Editar».</p>
      ) : (
        <>
          <div className="be-abierta__que-se-mira">
            <Segmento
              etiqueta="Qué se mira"
              valor={indice === null ? 'semana' : String(indice)}
              opciones={[{ valor: 'semana', texto: 'La semana' }, ...semana.sesiones.map((s, i) => ({ valor: String(i), texto: s.nombre }))]}
              alElegir={(v) => mirar(semana.clave, v === 'semana' ? null : Number(v) + 1)}
            />
            {leida.semanas.length > 1 ? <Desplegable etiqueta="Qué fase" valor={semana.clave} opciones={leida.semanas.map((s) => ({ valor: s.clave, texto: s.nombre, detalle: s.semanas ? enSemanas(s.semanas) : undefined }))} alElegir={(v) => mirar(v, null)} /> : null}
          </div>
          <DeLaFase plantilla={leida} semana={semana} />
          {ejercicios.estado === 'falla' ? <Falla texto={textoDelPorQue(ejercicios.motivo ?? 'OTRO', 'los músculos de los ejercicios')} reintentar={ejercicios.releer} /> : null}
          <section aria-label={sesion ? `Qué trabaja ${sesion.nombre}` : 'Qué trabaja en la semana'} aria-busy={ejercicios.estado === 'cargando' || undefined}>
            <Lamina key={`${semana.clave}|${indice}`} semana={semana} indice={indice} {...comunes} />
          </section>
          {sesion ? (
            <section className="be-seccion" aria-labelledby="titulo-de-la-planilla">
              <h2 ref={tabla} id="titulo-de-la-planilla" tabIndex={-1}>
                Serie por serie
              </h2>
              {sesion.indicaciones ? <p className="be-indicaciones">{sesion.indicaciones}</p> : null}
              {sesion.ejercicios.length > 0 ? <Planilla sesion={sesion} {...comunes} /> : <p className="be-nota">Sin ejercicios todavía: se completan al usarla con alguien.</p>}
            </section>
          ) : null}
          <SesionesEnSuTiempo
            semana={semana}
            elegida={indice}
            alElegir={(i) => {
              irALaTabla.current = true;
              mirar(semana.clave, i + 1);
            }}
            {...comunes}
          />
          {ejercicios.estado === 'lista' ? (
            <section className="be-seccion" aria-labelledby="titulo-de-la-huella">
              <h2 id="titulo-de-la-huella">La huella de la semana</h2>
              <p className="be-nota">Una barra es una serie. La hueca, media: el músculo acompaña.</p>
              <HuellaDeLaSemana semana={semana} filas={filas} />
            </section>
          ) : null}
          <AlLadoDeHoy token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} hay={paraComparar} clave={clave} />
        </>
      )}
    </>
  );
}

/** «3 sesiones · 27 series por semana · 22 a 30 min cada una» y, si va en varias fases, cuántas semanas dura (con una sola, se dice abajo). */
function loQueLleva(p: PlantillaLeida, semana: SemanaLeida): string[] {
  if (semana.sesiones.length === 0) return [];
  const r = resumenDeLaSemana(semana);
  const semanas = p.semanas.reduce<number | null>((n, s) => (n === null || s.semanas === null ? null : n + s.semanas), 0);
  const series = r.ejerciciosDistintos === 0 ? 'todavía sin ejercicios' : cuantasSeries(semana.sesiones.flatMap((s) => s.ejercicios));
  return [
    enSesiones(r.sesiones),
    r.series > 0 ? `${series} por semana` : series,
    r.minutos ? `${rangoDeMinutos(r.minutos)}${r.sesiones > 1 ? ' cada una' : ''}` : null,
    semanas && p.semanas.length > 1 ? enSemanas(semanas) : null,
  ].filter((x): x is string => x !== null);
}

/** Lo que la plantilla dice de la fase que se mira: cuánto dura, para qué es y cómo avanza. Lo que ya está arriba no se repite. */
function DeLaFase({ plantilla, semana }: { plantilla: PlantillaLeida; semana: SemanaLeida }) {
  const partes = [semana.semanas ? enSemanas(semana.semanas) : null, semana.proposito === plantilla.descripcion ? null : semana.proposito, semana.progresion];
  // Cada parte es una frase: unidas con « · », el punto del final sobra.
  const dice = partes.flatMap((x) => (x ? [x.trim().replace(/\.$/, '')] : []));
  if (dice.length === 0) return null;
  return (
    <p className="be-nota be-abierta__fase">
      {plantilla.semanas.length > 1 || semana.nombre !== plantilla.nombre ? <strong>{semana.nombre} · </strong> : null}
      {dice.join(' · ')}
    </p>
  );
}

function AlLadoDeHoy({ clave, ...resto }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; hay: Parameters<typeof LadoALado>[0]['hay']; clave: string }) {
  const { ref, aLaVista } = useALaVista<HTMLDivElement>(true);
  const [persona, setPersona] = useState<string | null>(null);
  return (
    <div ref={ref}>
      <LadoALado {...resto} a={persona} b={clave} fijo="b" soloPersonas alElegir={(_, elegida) => setPersona(elegida)} titulo="Al lado de lo que hace hoy" bajada="Antes de usarla: qué suma, qué saca y cuánto tiempo lleva." haceFalta={aLaVista} />
    </div>
  );
}

function Espera() {
  return (
    <div role="status" aria-busy="true">
      <span className="visualmente-oculto">Leyendo la plantilla…</span>
      <header className="be-abierta">
        <Volver href={volverALaLista()} />
        <span className="be-espera be-abierta__nombre-que-viene" aria-hidden="true" />
      </header>
      <div className="be-lamina" aria-hidden="true">
        <Cuerpo niveles={new Map()} className="be-lamina__cuerpo be-cuerpo--espera" />
      </div>
    </div>
  );
}
