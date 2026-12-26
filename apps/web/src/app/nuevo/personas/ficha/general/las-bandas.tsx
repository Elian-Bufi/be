'use client';

/** Las tres bandas, cada una con lo que se elige mirar en ella (`mirada.ts`), su lectura (`leer.ts`) y su dibujo. */
import { fechaCivil, nombreDeMetrica, nombreDeZona, numero, ordenDeZona, ZONAS_MUSCULARES } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';
import { useLosEjercicios } from '../../../datos/plantillas';
import { Desplegable, type OpcionDelDesplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { FotoDelEjercicio } from '../../../piezas/foto';
import { Segmento } from '../../../piezas/segmento';
import { useFicha } from '../usar-ficha';
import { medidasDe, nombreCorto, pesoEnPartes, sumaDePliegues } from './antropometria';
import { Banda, type Cursor } from './banda';
import { CursorDeAntropometria, DibujoDeAntropometria, lugarDeLasTomas, NOMBRE_DE_LA_PARTE, PARTES, valoresDeLasTomas, type QueSeMide } from './dibujo-de-antropometria';
import { CursorDeEntrenamiento, DibujoDeEntrenamiento, lugarDelTrabajo, valoresDelTrabajo } from './dibujo-de-entrenamiento';
import { CursorDeNutricion, DibujoDeNutricion, lugarDeLosValores, valoresQueSeVen } from './dibujo-de-nutricion';
import { ejerciciosDe, enEsasFechas, enSesiones, quePuedeVerse } from './entrenamiento';
import { altoDe, deLejos } from './escala';
import { loDeCadaArea, type Marca } from './hechos';
import { alPie, elTrabajo, indicadasPorSemana, leerElPeso, leerElTrabajo, leerLoComido, leerSuBalanza, leerUnaMedida, renglonDelMacro, type ElTrabajo, type QueDelTrabajo } from './leer';
import type { Lienzo } from './marco-del-dibujo';
import { MACROS, rangoDe, type DelEjercicio, type Muestra, type MuestraDe, type Periodo, type Rango } from './mirada';
import { medidasDe as medidasDeNutricion, NOMBRE_DE_LA_MEDIDA, semanasDe } from './nutricion';
import { deSuBalanza } from './registro';
import { useLoCargado, type LosDatos } from './usar-datos';

interface DeUnaBanda<A extends Muestra['area']> {
  readonly muestra: MuestraDe<A>;
  readonly rango: Rango;
  readonly lienzo: Lienzo;
  readonly marcas: readonly Marca[];
  readonly datos: LosDatos;
  readonly cursor: Cursor;
  readonly alElegir: (m: Muestra) => void;
  /** Corre las fechas hasta que se vea ese día. */
  readonly verDesde: (dia: string) => void;
}

const diaDe = (instante: string | null | undefined, zona: string): string | null => (instante ? fechaCivil(instante, zona) : null);

function SinNada({ dice, ultimo, verDesde }: { dice: string; ultimo: string | null; verDesde: (dia: string) => void }) {
  const { hoy } = useFicha();
  return (
    <>
      <p>
        {dice}
        {ultimo ? ` La última es del ${diaDelAnioEnCurso(ultimo, hoy)}.` : ''}
      </p>
      {ultimo ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => verDesde(ultimo)}>
          Ir a verla
        </button>
      ) : null}
    </>
  );
}

// ─── Nutrición ────────────────────────────────────────────────────────────────────────────────

export function BandaDeNutricion({ muestra, rango, lienzo, marcas, datos: { comido, comoComio }, cursor, alElegir, verDesde }: DeUnaBanda<'nutricion'>) {
  const { hoy, zona, tablero } = useFicha();
  const { que } = muestra;
  const medidas = useMemo(() => medidasDeNutricion(que).map((medida) => ({ medida, lo: comido[medida], semanas: semanasDe(comido[medida], medida, rango, hoy) })), [que, comido, rango, hoy]);
  const alto = useMemo(() => altoDe(valoresQueSeVen(medidas, rango, medidas.length === 1 && !deLejos(lienzo.eje)), ...lugarDeLosValores(lienzo)), [medidas, rango, lienzo]);
  const [primera] = medidas;
  const hay = primera!.lo.puntos.some((p) => p.date >= rango.desde && p.date <= rango.hasta);
  const como = medidas.map((m) => comoComio[m.medida]).find((c) => c.vacio || c.falla) ?? comoComio[primera!.medida];
  const deMacros = que !== 'kcal';
  const ultima = diaDe(loDeCadaArea(tablero).nutricion?.lastIntakeAt, zona);
  return (
    <Banda
      area="nutricion"
      lienzo={lienzo}
      marcas={marcas}
      cursor={cursor}
      como={como}
      lectura={leerLoComido(primera!.lo, primera!.medida, rango, hoy, cursor.dia)}
      arriba={
        <Segmento
          etiqueta="Qué se mira de lo que comió"
          valor={deMacros ? 'macros' : 'kcal'}
          opciones={[
            { valor: 'kcal', texto: 'kcal' },
            { valor: 'macros', texto: 'macros' },
          ]}
          alElegir={(v) => alElegir({ area: 'nutricion', que: v === 'kcal' ? 'kcal' : 'macros' })}
        />
      }
      dicho={deMacros ? medidas.map((m) => `${NOMBRE_DE_LA_MEDIDA[m.medida]}, ${renglonDelMacro(m.lo, m.medida, rango, hoy, cursor.dia).valor}`).join('; ') : null}
      despues={
        deMacros ? (
          <ul className="be-banda__partes" aria-label="Los tres macros o uno solo">
            {MACROS.map((m) => {
              const r = renglonDelMacro(comido[m], m, rango, hoy, cursor.dia);
              const sola = que === m;
              return (
                <li key={m} data-tono={m}>
                  <button type="button" aria-pressed={sola} data-apagada={que !== 'macros' && !sola ? '' : undefined} onClick={() => alElegir({ area: 'nutricion', que: sola ? 'macros' : m })}>
                    <span>{NOMBRE_DE_LA_MEDIDA[m]}</span>
                    <b>{que === 'macros' || sola ? r.valor : ''}</b>
                    <small>{r.objetivo ? `/ ${r.objetivo}` : ''}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null
      }
      dibujo={hay || medidas.some((m) => m.lo.objetivos.length > 0) ? <DibujoDeNutricion lienzo={lienzo} medidas={medidas} alto={alto} /> : null}
      encima={cursor.dia ? <CursorDeNutricion lienzo={lienzo} medidas={medidas} alto={alto} dia={cursor.dia} /> : null}
      sinNada={hay || como.leyendo ? null : <SinNada dice="No hay comidas registradas en estas fechas." ultimo={ultima && ultima < rango.desde ? ultima : null} verDesde={verDesde} />}
    />
  );
}

// ─── Entrenamiento ────────────────────────────────────────────────────────────────────────────

const QUE_DEL_EJERCICIO: Readonly<Record<DelEjercicio, string>> = { carga: 'Carga', rm: '1RM estimado', reps: 'Repeticiones', rir: 'RIR', series: 'Series' };
/** Al lado del nombre del área hay poco lugar. */
const EN_EL_BOTON: Readonly<Partial<Record<DelEjercicio, string>>> = { rm: '1RM', reps: 'Reps' };
const LO_DE_AHORA: Periodo = { tipo: 'semanas', semanas: 12 };
const PREVISTAS_NINGUNA: readonly never[] = [];

export function BandaDeEntrenamiento({ muestra, rango, lienzo, marcas, datos: { sesiones, comoEntreno, agendas, zonas, sinCatalogo }, cursor, alElegir, verDesde }: DeUnaBanda<'entrenamiento'>) {
  const { hoy, zona: horaria, tablero, token, sesionPerdida } = useFicha();
  const suyos = useMemo(() => ejerciciosDe(enEsasFechas(sesiones, rango)), [sesiones, rango]);
  // Uno elegido que en estas fechas no hizo sigue elegido: cambiar las fechas no cambia de ejercicio.
  // Sin elegir va el que más hizo últimamente: tampoco cambia con las fechas, si en ellas lo hizo.
  const elDeSiempre = useMemo(() => ejerciciosDe(enEsasFechas(sesiones, rangoDe(LO_DE_AHORA, hoy)))[0]?.id ?? null, [sesiones, hoy]);
  const elegido = 'ejercicio' in muestra ? (muestra.ejercicio ?? (suyos.some((e) => e.id === elDeSiempre) ? elDeSiempre : (suyos[0]?.id ?? null))) : null;
  const deEse = useMemo(() => (elegido ? suyos.find((e) => e.id === elegido) ?? ejerciciosDe(sesiones).find((e) => e.id === elegido) ?? null : null), [elegido, suyos, sesiones]);
  const indicadas = useMemo(() => indicadasPorSemana(agendas), [agendas]);
  const pedido = muestra.que;
  const zona = muestra.que === 'musculo' ? muestra.zona : null;
  const { q, trabajo, opciones } = useMemo((): { readonly q: QueDelTrabajo; readonly trabajo: ElTrabajo; readonly opciones: readonly DelEjercicio[] } => {
    const armar = (que: QueDelTrabajo) => elTrabajo(sesiones, rango, que, zonas, indicadas);
    if (zona !== null) return { q: { que: 'musculo', zona }, trabajo: armar({ que: 'musculo', zona }), opciones: [] };
    if (pedido === 'todos' || pedido === 'musculo' || !elegido) return { q: { que: 'todos' }, trabajo: armar({ que: 'todos' }), opciones: [] };
    const { veces } = armar({ que: 'series', ejercicio: elegido });
    const seVen = quePuedeVerse(veces);
    const que = seVen.includes(pedido) || veces.length === 0 ? pedido : seVen[0]!;
    return { q: { que, ejercicio: elegido }, trabajo: armar({ que, ejercicio: elegido }), opciones: veces.length === 0 ? [pedido] : seVen };
  }, [sesiones, rango, zonas, indicadas, zona, pedido, elegido]);
  const pie = useMemo(() => alPie(sesiones, agendas.length > 0 ? agendas.flatMap((a) => a.plannedDates) : PREVISTAS_NINGUNA, rango, hoy), [sesiones, agendas, rango, hoy]);
  const alto = useMemo(() => altoDe(valoresDelTrabajo(trabajo.dibujo), ...lugarDelTrabajo(lienzo), trabajo.dibujo.forma === 'columnas'), [trabajo, lienzo]);
  const fichas = useLosEjercicios(token, useMemo(() => (elegido && zona === null ? [elegido] : []), [elegido, zona]), sesionPerdida);
  const ultima = diaDe(loDeCadaArea(tablero).entrenamiento?.lastExecutionAt, horaria);

  const lista: OpcionDelDesplegable<string>[] = [
    { valor: 'todos', texto: 'Todos los ejercicios', detalle: 'Las series de cada semana' },
    ...[...suyos, ...(deEse && !suyos.some((e) => e.id === deEse.id) ? [deEse] : [])].map((e) => ({ valor: `ej.${e.id}`, texto: e.nombre, grupo: 'Un ejercicio', cuantos: { dice: numero(suyos.includes(e) ? e.sesiones : 0), seOye: enSesiones(suyos.includes(e) ? e.sesiones : 0) } })),
    ...(sinCatalogo ? [] : [...ZONAS_MUSCULARES].sort((a, b) => ordenDeZona(a.zoneId) - ordenDeZona(b.zoneId)).map((z) => ({ valor: `m.${z.zoneId}`, texto: nombreDeZona(z.zoneId) ?? z.zoneId, grupo: 'Un músculo' }))),
  ];
  const elegirCual = (v: string): void => {
    if (v === 'todos') return alElegir({ area: 'entrenamiento', que: 'todos' });
    const id = v.slice(v.indexOf('.') + 1);
    alElegir(v.startsWith('m.') ? { area: 'entrenamiento', que: 'musculo', zona: id } : { area: 'entrenamiento', que: 'ejercicio' in q ? q.que : 'carga', ejercicio: id });
  };
  const hay = trabajo.sesiones.length > 0;
  return (
    <Banda
      area="entrenamiento"
      lienzo={lienzo}
      marcas={marcas}
      cursor={cursor}
      como={comoEntreno}
      lectura={leerElTrabajo(q, trabajo, zonas, cursor.dia)}
      arriba={
        'ejercicio' in q ? (
          <Desplegable etiqueta="Qué se mira de ese ejercicio" valor={q.que} opciones={opciones.map((o) => ({ valor: o, texto: QUE_DEL_EJERCICIO[o], enElBoton: EN_EL_BOTON[o] }))} alElegir={(que) => alElegir({ area: 'entrenamiento', que, ejercicio: q.ejercicio })} className="be-desplegable--chico" />
        ) : null
      }
      antes={
        <Desplegable
          etiqueta="De qué ejercicio o músculo"
          valor={'ejercicio' in q ? `ej.${q.ejercicio}` : q.que === 'musculo' ? `m.${q.zona}` : 'todos'}
          opciones={lista}
          alElegir={elegirCual}
          icono={'ejercicio' in q ? <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={fichas.ficha(q.ejercicio)} /> : undefined}
          sinElegir="Un ejercicio"
        />
      }
      dibujo={hay ? <DibujoDeEntrenamiento lienzo={lienzo} que={trabajo.dibujo} alto={alto} pie={pie} /> : null}
      encima={cursor.dia && hay ? <CursorDeEntrenamiento lienzo={lienzo} que={trabajo.dibujo} alto={alto} dia={cursor.dia} pie={pie} /> : null}
      sinNada={hay || comoEntreno.leyendo ? null : <SinNada dice="No hay sesiones registradas en estas fechas." ultimo={ultima && ultima < rango.desde ? ultima : null} verDesde={verDesde} />}
    />
  );
}

// ─── Antropometría ────────────────────────────────────────────────────────────────────────────

export function BandaDeAntropometria({ muestra, rango, lienzo, marcas, datos: { tomas, comoMidio }, cursor, alElegir, verDesde }: DeUnaBanda<'antropometria'>) {
  const { hoy, zona, tablero } = useFicha();
  const suyas = useMemo(() => enEsasFechas(tomas, rango), [tomas, rango]);
  const partes = useMemo(() => pesoEnPartes(tomas), [tomas]);
  const pliegues = useMemo(() => sumaDePliegues(tomas), [tomas]);
  const lista = useMemo(() => medidasDe(tomas), [tomas]);
  const pedida = muestra.que === 'medida' ? muestra.medida : muestra.que === 'pliegues' ? pliegues : null;
  const codigo = pedida && lista.some((m) => m.codigo === pedida) ? pedida : null;
  const enPartes = codigo === null && partes !== null;
  // Sin con qué separar el peso, el peso; sin peso, la primera que haya.
  const laOtra = codigo ?? (enPartes ? null : (lista.find((m) => m.codigo === 'peso') ?? lista[0])?.codigo ?? null);
  const enPorcentaje = muestra.que === 'porcentaje';
  // El peso, si comparte lo que carga cada día, va también con el de su balanza.
  const miraElPeso = !enPartes && (laOtra ?? 'peso') === 'peso';
  const cargado = useLoCargado(miraElPeso ? rango : null);
  const balanza = useMemo(() => deSuBalanza(cargado.dias, rango), [cargado.dias, rango]);
  const que = useMemo((): QueSeMide => {
    if (laOtra !== null || !partes) return { forma: 'medida', codigo: laOtra ?? 'peso', tomas: suyas, balanza: miraElPeso ? balanza : [] };
    const adentro = new Set(suyas.map((t) => t.id));
    return { forma: 'partes', tomas: partes.tomas.filter((t) => adentro.has(t.toma.id)), enPorcentaje };
  }, [laOtra, partes, suyas, enPorcentaje, balanza, miraElPeso]);
  const alto = useMemo(() => altoDe(valoresDeLasTomas(que), ...lugarDeLasTomas(lienzo), que.forma === 'partes'), [que, lienzo]);
  const peso = que.forma === 'partes' && partes ? leerElPeso(partes, suyas, hoy, cursor.dia) : null;
  const una = que.forma === 'medida' ? leerUnaMedida(suyas, que.codigo, hoy, cursor.dia) : null;
  const toma = peso?.de?.toma.id ?? una?.de?.id ?? null;
  const ultima = diaDe(loDeCadaArea(tablero).antropometria?.lastEvaluation?.occurredAt, zona);
  const valor = que.forma === 'partes' ? (enPorcentaje ? 'porcentaje' : 'kilos') : que.codigo === pliegues ? 'pliegues' : `m.${que.codigo}`;
  const opciones: OpcionDelDesplegable<string>[] = [
    ...(partes
      ? [
          { valor: 'kilos', texto: 'Kilos', detalle: 'Grasa, músculo y resto' },
          { valor: 'porcentaje', texto: 'Porcentaje', enElBoton: 'De 100', detalle: 'De cada 100 kilos, cuántos son de cada parte' },
        ]
      : []),
    ...(pliegues ? [{ valor: 'pliegues', texto: 'Suma de pliegues', enElBoton: 'Pliegues' }] : []),
    ...lista.filter((m) => m.codigo !== pliegues).map((m) => ({ valor: `m.${m.codigo}`, texto: m.nombre, enElBoton: nombreCorto(m.codigo), grupo: m.grupo, ...(m.codigo === 'peso' ? { detalle: 'El de las tomas y, si lo comparte, el de su balanza' } : {}) })),
  ];
  const hay = valoresDeLasTomas(que).length > 0;
  return (
    <Banda
      area="antropometria"
      lienzo={lienzo}
      marcas={marcas}
      cursor={cursor}
      como={comoMidio}
      lectura={(peso ?? una)!.lectura}
      arriba={
        opciones.length > 0 ? (
          <Desplegable
            etiqueta="Qué se mira de sus tomas"
            valor={valor}
            opciones={opciones}
            alElegir={(v) => alElegir(v === 'kilos' || v === 'porcentaje' || v === 'pliegues' ? { area: 'antropometria', que: v } : { area: 'antropometria', que: 'medida', medida: v.slice(2) })}
            className="be-desplegable--chico"
          />
        ) : null
      }
      // En el botón no entra el nombre entero.
      antes={que.forma === 'medida' && nombreDeMetrica(que.codigo) !== nombreCorto(que.codigo) ? <p className="be-banda__de-cual">{nombreDeMetrica(que.codigo)}</p> : null}
      despues={peso?.de ? <Partes de={peso.de} /> : null}
      alPie={!miraElPeso ? null : balanza.length > 0 ? <p className="be-banda__balanza">{leerSuBalanza(balanza, hoy, cursor.dia)}</p> : cargado.como.falla ? <Falla texto="No se pudo leer el peso de su balanza." reintentar={cargado.como.reintentar} /> : null}
      dibujo={hay ? <DibujoDeAntropometria lienzo={lienzo} que={que} alto={alto} /> : null}
      encima={cursor.dia ? <CursorDeAntropometria lienzo={lienzo} que={que} alto={alto} toma={toma} dia={cursor.dia} /> : null}
      sinNada={hay || comoMidio.leyendo ? null : <SinNada dice={suyas.length > 0 ? 'En estas fechas no se la tomaron.' : 'No hay tomas en estas fechas.'} ultimo={suyas.length === 0 && ultima && ultima < rango.desde ? ultima : null} verDesde={verDesde} />}
    />
  );
}

function Partes({ de }: { de: NonNullable<ReturnType<typeof leerElPeso>['de']> }): ReactNode {
  return (
    <ul className="be-banda__partes">
      <li className="be-banda__de-que">por ciento del peso</li>
      {PARTES.filter((p) => p !== 'musculo' || de.musculo !== null).map((p) => (
        <li key={p} data-parte={p}>
          <span>{p === 'resto' && de.musculo === null ? 'Músculo y resto' : NOMBRE_DE_LA_PARTE[p]}</span>
          <b>{numero(de[p] ?? 0, 1)} kg</b>
          <small>{numero(((de[p] ?? 0) / de.peso) * 100, 1)}</small>
        </li>
      ))}
    </ul>
  );
}
