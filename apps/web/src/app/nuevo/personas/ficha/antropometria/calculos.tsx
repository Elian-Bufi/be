'use client';

/**
 * Los cálculos: de qué está hecho el peso en cada toma, qué cambió entre dos, qué dice cada ecuación de grasa, la forma del cuerpo y
 * todo lo demás que sale de lo que se midió.
 * - **Se calcula acá, de todas las tomas y con las mismas ecuaciones,** y se elige con cuáles. Lo que se quiere seguir en el tiempo se
 *   guarda en la historia de la persona con «Seguir»: ahí lo calcula BE, y la persona lo ve en su app.
 * - **Una toma a la vez.** Tocar una columna la elige, y lo de abajo habla de esa. Sin elegir, la última que se puede repartir: si después
 *   hubo una solo de peso, está en las columnas y no es la que abre.
 * - **Para mujeres o para hombres** no lo dice la toma: sale de los cálculos que ya se guardaron o del perfil. Si no hay de dónde, se
 *   pregunta, y hasta que se conteste no se guarda nada que dependa de eso.
 */
import { numeroConPrecision, pasosDelResultado, type MetodoApi, type ResultadoDelMetodo } from '@be/domain';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { figuraDelSexo } from '../../../../pro/advisees/anthropometry/figura-del-sexo';
import { porcentajeEnPalabras } from '../../../../pro/advisees/seguimiento/composicion';
import { useLaToma, useLosCalculos } from '../../../datos/antropometria';
import { loQueSePuedeSeguir, useLosMetodos, useSeguirCalculos } from '../../../datos/calculos';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Novedad } from '../../../piezas/novedad';
import { Segmento } from '../../../piezas/segmento';
import { conVariables } from '../../../piezas/variables';
import { useFicha } from '../usar-ficha';
import { Columnas, ColumnasEnNumeros } from './columnas';
import { DE_GRASA, ejeDeLaGrasa, enKilos, entreDos, enUnRenglon, kilos, lasFormas, lasTomasMedidas, loQueFaltaEnCada, losRepartos, loSuyo, MUSCULOS, NOMBRE_DEL_MUSCULO, porOmision, porQueNoEstan, quienDaLaGrasa, segunCadaUna, todoLoQueSale, type DosTomas, type Ecuaciones, type LoQueFalta, type Reparto, type Sale, type SegunUna, type Sexo, type TomaMedida } from './cuentas';
import { DesdeCuando } from './desde-cuando';
import { ElegirEcuaciones, porQueNoSale } from './elegir-ecuaciones';
import { cuandoFue, elEje, elTiempo, enElTiempo, figuraDeLosMetodos, lasDe, lugarDelDia, type Mirando } from './lectura';
import { MetodoAbierto } from './metodo-abierto';
import { Somatocarta } from './somatocarta';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

/** Con qué ecuaciones se mira, y si el sexo está dicho o es solo para leer. */
function lasEcuaciones(tomas: readonly TomaMedida[], guardadas: readonly string[], { grasa, musculo, conversion, ecuaciones }: Mirando, sexo: Sexo): Ecuaciones {
  const deSiempre = porOmision(tomas, guardadas, sexo);
  return {
    grasa: DE_GRASA.find((c) => c === grasa) ?? deSiempre.grasa,
    musculo: MUSCULOS.find((m) => m === musculo) ?? deSiempre.musculo,
    conversion: conversion === 'brozek' ? 'BROZEK' : 'SIRI',
    sexo: ecuaciones === null ? sexo : ecuaciones === 'mujer' ? 'MUJER' : 'HOMBRE',
  };
}

export function Calculos({ leido, mira }: { leido: LoLeido; mira: QueSeMira }) {
  const { hoy, tablero } = useFicha();
  const { filtros, filtrar } = mira;
  const [eligiendo, setEligiendo] = useState(false);
  const medidas = useMemo(() => lasTomasMedidas(leido.evolucion, leido.tomas), [leido.evolucion, leido.tomas]);
  const guardadas = useMemo(() => lasDe(leido.medidas, 'calculos').map((m) => m.clave), [leido.medidas]);
  // El de los cálculos que ya se guardaron y, si no hay, el que la persona dijo en su perfil.
  const sabido = useMemo(() => figuraDeLosMetodos(leido.evolucion) ?? figuraDelSexo(tablero.adviseeProfile?.sex ?? null), [leido.evolucion, tablero]);
  const sexoElegido = filtros.ecuaciones !== null || sabido !== null;
  const e = useMemo(() => lasEcuaciones(medidas, guardadas, filtros, sabido ?? leido.figura), [medidas, guardadas, filtros, sabido, leido.figura]);
  const todos = useMemo(() => losRepartos(medidas, e), [medidas, e]);

  const { desde, hasta } = elTiempo(leido.tomas, filtros);
  const repartos = useMemo(() => todos.filter((r) => enElTiempo({ desde, hasta }, r.toma.dia)), [todos, desde, hasta]);
  const laQueAbre = [...repartos].reverse().find((r) => r.grasa !== null) ?? repartos[repartos.length - 1];
  const vista = repartos.find((r) => r.toma.id === filtros.mirada) ?? laQueAbre;
  const alElegir = (toma: string) => filtrar((f) => ({ ...f, mirada: toma === laQueAbre?.toma.id ? null : toma }));
  const elegirElSexo = (s: Sexo) => filtrar((f) => ({ ...f, ecuaciones: s === 'MUJER' ? 'mujer' : 'hombre' }));

  if (!vista) {
    return (
      <div className="be-vacio">
        <p>En {todos.length > 0 ? 'las tomas de esas fechas' : leido.tomas.length === 1 ? 'la toma que hay' : 'las tomas que hay'} no se midió el peso: sin él no se puede decir de qué está hecho.</p>
        {todos.length > 0 ? <DesdeCuando tomas={leido.tomas} mira={mira} /> : null}
      </div>
    );
  }
  const esLaUltima = vista === repartos[repartos.length - 1] && vista.toma.id === medidas[medidas.length - 1]?.id;
  return (
    <div className="be-calculos">
      <div className="be-calculos__arriba">
        <LaFrase vista={vista} esLaUltima={esLaUltima} ecuaciones={e} hoy={hoy} />
        <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setEligiendo(true)}>
          Elegir las ecuaciones
        </button>
      </div>
      {sexoElegido ? null : (
        <div className="be-aparte">
          <p>Hay ecuaciones distintas para mujeres y para hombres, y todavía no se eligió cuáles van con esta persona. Por ahora se lee con las de {e.sexo === 'MUJER' ? 'mujeres' : 'hombres'}, y lo que depende de eso no se guarda.</p>
          {(['MUJER', 'HOMBRE'] as const).map((s) => (
            <button key={s} type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => elegirElSexo(s)}>
              {s === 'MUJER' ? 'Las de mujeres' : 'Las de hombres'}
            </button>
          ))}
        </div>
      )}
      <section className="be-calculos__composicion" aria-label="De qué está hecho el peso">
        <div className="be-calculos__barra">
          <ul className="be-calculos__clave">
            <li data-parte="grasa">grasa</li>
            <li data-parte="musculo">músculo</li>
            <li data-parte="resto">resto: huesos, órganos, agua</li>
          </ul>
          <DesdeCuando tomas={leido.tomas} mira={mira} />
          <Segmento
            etiqueta="Cómo se lee"
            valor={filtros.en}
            opciones={[
              { valor: 'kilos', texto: 'En kilos' },
              { valor: 'porcentaje', texto: 'En porcentaje' },
              { valor: 'numeros', texto: 'En números' },
            ]}
            alElegir={(en) => filtrar((f) => ({ ...f, en }))}
          />
        </div>
        {filtros.en === 'numeros' ? <ColumnasEnNumeros repartos={repartos} mirada={vista.toma.id} alElegir={alElegir} /> : <Columnas repartos={repartos} en={filtros.en} mirada={vista.toma.id} alElegir={alElegir} />}
        <LoQueFaltaEnLasTomas falta={loQueFaltaEnCada(repartos)} cuantas={repartos.length} />
      </section>
      <div className="be-calculos__dos">
        <div>
          <QueCambio repartos={repartos} vista={vista} mira={mira} />
          <SegunCadaUna tomas={medidas.filter((t) => repartos.some((r) => r.toma.id === t.id))} ecuaciones={e} />
        </div>
        <LaForma tomas={medidas.filter((t) => enElTiempo({ desde, hasta }, t.dia))} vista={vista} sexo={e.sexo} />
      </div>
      <TodoLoQueSale key={vista.toma.id} leido={leido} toma={vista.toma} esLaUltima={esLaUltima} ecuaciones={e} sexoElegido={sexoElegido} />
      {eligiendo ? (
        <ElegirEcuaciones
          tomas={medidas}
          toma={vista.toma}
          ecuaciones={e}
          sexoElegido={sexoElegido}
          alCerrar={() => setEligiendo(false)}
          alUsar={(n, eligioElSexo) => {
            setEligiendo(false);
            filtrar((f) => ({ ...f, grasa: n.grasa, musculo: n.musculo, conversion: n.conversion === 'BROZEK' ? 'brozek' : null, ecuaciones: eligioElSexo ? (n.sexo === 'MUJER' ? 'mujer' : 'hombre') : f.ecuaciones }));
          }}
        />
      ) : null}
    </div>
  );
}

// ─── La frase ─────────────────────────────────────────────────────────────────────────────────

function LaFrase({ vista, esLaUltima, ecuaciones, hoy }: { vista: Reparto; esLaUltima: boolean; ecuaciones: Ecuaciones; hoy: string }) {
  const { grasa, musculo, peso, toma } = vista;
  const de = esLaUltima ? 'de la última toma' : `del ${cuandoFue(toma, hoy)}`;
  if (!grasa) return <p className="be-frase">Los {kilos(peso)} {de} no se pueden repartir con {quienDaLaGrasa(ecuaciones)}. {vista.sinGrasa ? porQueNoSale(vista.sinGrasa) : ''}</p>;
  return (
    <p className="be-frase">
      De los {kilos(peso)} {de}, <strong>{sinUnidad(grasa.kg)} son grasa</strong>
      {musculo ? ` y ${sinUnidad(musculo.kg)} músculo` : ''}, según {quienDaLaGrasa(ecuaciones)}
      {musculo ? (ecuaciones.musculo === 'cuatro-componentes' ? ' y las de los huesos y los órganos' : ` y ${NOMBRE_DEL_MUSCULO[ecuaciones.musculo].nombre}`) : ''}.
    </p>
  );
}

const sinUnidad = (kg: number): string => numeroConPrecision(kg, 1);

/** Por qué hay columnas sin alguna parte: si a casi todas les falta lo mismo, no se nombran los días uno por uno. */
function LoQueFaltaEnLasTomas({ falta, cuantas }: { falta: readonly LoQueFalta[]; cuantas: number }) {
  const { hoy } = useFicha();
  if (falta.length === 0) return null;
  const seguidas = (dichas: readonly string[]): string => [dichas.slice(0, -1).join(', '), dichas[dichas.length - 1]!].filter(Boolean).join(' y ');
  const cuales = (f: LoQueFalta): string => (f.tomas.length === cuantas ? (cuantas === 1 ? 'En la toma' : 'En todas las tomas') : f.tomas.length > 4 ? `En ${f.tomas.length} tomas` : `En ${f.tomas.length === 1 ? 'la toma' : 'las tomas'} del ${seguidas(f.tomas.map((t) => cuandoFue(t, hoy)))}`);
  return (
    <ul className="be-calculos__falta">
      {falta.map((f) => (
        <li key={`${f.de}${f.tomas[0]!.dia}${f.tomas[0]!.hora ?? ''}`} className="be-nota">
          <Icono nombre="info" tamano={15} />
          <span>
            {cuales(f)} no se sabe cuánto es {f.de === 'grasa' ? 'grasa' : 'músculo'}
            {f.porQue.faltan.length > 0 ? `: ${porQueNoEstan(f.porQue.faltan, f.anuladas)}.` : `. ${porQueNoSale(f.porQue)}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ─── Qué cambió ───────────────────────────────────────────────────────────────────────────────

/** La toma que se mira contra la primera o la de al lado: cuánto cambió cada parte, en kilos y en qué parte del peso es. */
function QueCambio({ repartos, vista, mira }: { repartos: readonly Reparto[]; vista: Reparto; mira: QueSeMira }) {
  const { hoy } = useFicha();
  const lugar = repartos.indexOf(vista);
  if (lugar <= 0) {
    return (
      <section>
        <h2>De qué está hecho el cambio</h2>
        <p className="be-nota">{repartos.length === 1 ? 'Con otra toma se ve qué parte del cambio es grasa y qué parte, músculo.' : 'Esta es la primera de este tiempo: no hay una anterior con qué compararla. Elegí otra columna.'}</p>
      </section>
    );
  }
  const conLaDeAlLado = mira.filtros.contra === 'anterior' && lugar > 1;
  const antes = repartos[conLaDeAlLado ? lugar - 1 : 0]!;
  const dos = entreDos(antes, vista);
  return (
    <section>
      <div className="be-calculos__cabeza">
        <h2>De qué está hecho el cambio</h2>
        {lugar > 1 ? (
          <Segmento
            etiqueta="Con cuál se compara"
            valor={conLaDeAlLado ? 'anterior' : 'primera'}
            opciones={[
              { valor: 'primera', texto: 'Con la primera' },
              { valor: 'anterior', texto: 'Con la anterior' },
            ]}
            alElegir={(v) => mira.filtrar((f) => ({ ...f, contra: v === 'anterior' ? 'anterior' : null }))}
          />
        ) : null}
      </div>
      <p className="be-nota">Es una estimación: sale de una ecuación, no de una balanza.{dos && dos.peso === null ? ' Las dos se tomaron con otro protocolo: se muestran, y no se restan.' : ''}</p>
      {dos ? <LasDos dos={dos} antes={antes} ahora={vista} /> : <p>A una de las dos le falta la grasa: no hay qué comparar. {[antes, vista].map((r) => (r.sinGrasa ? `El ${cuandoFue(r.toma, hoy)}: ${porQueNoSale(r.sinGrasa)}` : '')).join(' ')}</p>}
    </section>
  );
}

function LasDos({ dos, antes, ahora }: { dos: DosTomas; antes: Reparto; ahora: Reparto }) {
  const { hoy } = useFicha();
  const tope = Math.max(0.1, ...dos.partes.map((p) => Math.abs(p.cambio ?? 0)), Math.abs(dos.peso ?? 0));
  const barra = (cual: 'antes' | 'ahora') => (
    <div className="be-calculos-dos__barra" data-cual={cual}>
      {dos.partes.map((p) => (
        <i key={p.clave} className="be-en-punta" data-hacia="derecha" data-parte={p.clave} style={conVariables({ '--cuanto': `${(p[cual].kg / Math.max(antes.peso, ahora.peso)) * 100}%` })} />
      ))}
    </div>
  );
  const elCambio = (cambio: number | null) =>
    cambio === null ? (
      <td data-falta="">no se resta</td>
    ) : (
      <td className="be-calculos-dos__cambio">
        <i aria-hidden="true" data-hacia={cambio < 0 ? 'menos' : 'mas'} style={conVariables({ '--cuanto': `${(Math.abs(cambio) / tope) * 50}%` })} />
        <strong>{enKilos(cambio)}</strong>
      </td>
    );
  return (
    <>
      <div className="be-calculos-dos__barras" aria-hidden="true">
        {barra('antes')}
        {barra('ahora')}
      </div>
      <table className="be-calculos-dos">
        <caption className="visualmente-oculto">Cada parte del peso en las dos tomas, y cuánto cambió</caption>
        <thead>
          <tr>
            <td />
            <th scope="col">{cuandoFue(antes.toma, hoy)}</th>
            <th scope="col">{cuandoFue(ahora.toma, hoy)}</th>
            <th scope="col">Cambio</th>
          </tr>
        </thead>
        <tbody>
          {dos.partes.map((p) => (
            <tr key={p.clave} data-parte={p.clave}>
              <th scope="row">{p.nombre}</th>
              {[p.antes, p.ahora].map((c, i) => (
                <td key={i}>
                  {kilos(c.kg)} <small>{porcentajeEnPalabras(c.parte)}</small>
                </td>
              ))}
              {elCambio(p.cambio)}
            </tr>
          ))}
          <tr data-peso="">
            <th scope="row">Peso</th>
            <td>{kilos(antes.peso)}</td>
            <td>{kilos(ahora.peso)}</td>
            {elCambio(dos.peso)}
          </tr>
        </tbody>
      </table>
    </>
  );
}

// ─── La grasa, según cada una ─────────────────────────────────────────────────────────────────

function SegunCadaUna({ tomas, ecuaciones }: { tomas: readonly TomaMedida[]; ecuaciones: Ecuaciones }) {
  const { hoy } = useFicha();
  const { dan } = useMemo(() => segunCadaUna(tomas, ecuaciones), [tomas, ecuaciones]);
  if (dan.length < 2) return null;
  const { abajo, arriba } = ejeDeLaGrasa(dan.flatMap((d) => d.puntos.map((p) => p.valor)));
  const eje = elEje(tomas);
  return (
    <section>
      <h2>La grasa, según cada ecuación</h2>
      <p className="be-nota">Dan números distintos con las mismas medidas, y casi siempre cuentan el mismo camino. Todas en la misma escala, de {abajo} a {arriba} % del peso.</p>
      <ul className="be-calculos-segun">
        {dan.map((d) => (
          <li key={d.clave} data-elegida={d.clave === ecuaciones.grasa ? '' : undefined}>
            <span className="be-calculos-segun__nombre">
              {d.nombre} <small>{d.clave === ecuaciones.grasa ? 'la que usás' : d.detalle}</small>
            </span>
            <svg viewBox="0 0 120 26" preserveAspectRatio="none" aria-hidden="true">
              <path d={d.puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${3 + lugarDelDia(eje, p.dia) * 114} ${23 - ((p.valor - abajo) / (arriba - abajo)) * 20}`).join('')} />
            </svg>
            <LoQueCambio de={d} hoy={hoy} />
          </li>
        ))}
      </ul>
    </section>
  );
}
function LoQueCambio({ de: d, hoy }: { de: SegunUna; hoy: string }) {
  const delta = Math.round((d.ultima.valor - d.primera.valor) * 10) / 10;
  const puntos = Math.abs(delta) < 0.05 ? 'igual' : `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString('es-AR', { minimumFractionDigits: 1 })} puntos`;
  return (
    <>
      <strong>
        <span className="visualmente-oculto">el {cuandoFue(d.ultima, hoy)}, </span>
        {porcentajeEnPalabras(d.ultima.valor)}
      </strong>
      <small>{d.primera === d.ultima ? 'una sola toma' : <>{puntos}<span className="visualmente-oculto"> desde el {cuandoFue(d.primera, hoy)}</span></>}</small>
    </>
  );
}

// ─── La forma ─────────────────────────────────────────────────────────────────────────────────

function LaForma({ tomas, vista, sexo }: { tomas: readonly TomaMedida[]; vista: Reparto; sexo: Sexo }) {
  const { hoy } = useFicha();
  const formas = useMemo(() => lasFormas(tomas, sexo), [tomas, sexo]);
  const falta = useMemo(() => todoLoQueSale(vista.toma, { sexo, conversion: 'SIRI' }).noSalen.find((n) => n.clave === 'somatotipo') ?? null, [vista.toma, sexo]);
  const hastaAca = formas.filter((f) => tomas.findIndex((t) => t.id === f.toma) <= tomas.findIndex((t) => t.id === vista.toma.id));
  const suya = formas.find((f) => f.toma === vista.toma.id) ?? hastaAca[hastaAca.length - 1] ?? null;
  return (
    <section>
      <h2>{hastaAca.length > 1 ? 'La forma, y hacia dónde fue' : 'La forma'}</h2>
      <p className="be-nota">El somatotipo de Heath y Carter: tres números que describen la forma del cuerpo, no cuánto pesa. Ninguna es mejor que otra.</p>
      {falta ? <p className="be-nota">En la toma del {cuandoFue(vista.toma, hoy)} no se puede calcular. {porQueNoSale(falta.porQue)}{suya ? ` Se ve hasta la del ${cuandoFue(suya, hoy)}.` : ''}</p> : null}
      {suya ? <Somatocarta formas={formas} mirada={suya.toma} hoy={hoy} /> : null}
    </section>
  );
}

// ─── Todo lo que sale ─────────────────────────────────────────────────────────────────────────

function TodoLoQueSale({ leido, toma, esLaUltima, ecuaciones, sexoElegido }: { leido: LoLeido; toma: TomaMedida; esLaUltima: boolean; ecuaciones: Ecuaciones; sexoElegido: boolean }) {
  const { token, id, sesionPerdida, hoy } = useFicha();
  const detalle = useLaToma(token, toma.id, sesionPerdida);
  const catalogo = useLosMetodos(token, sesionPerdida);
  const guardados = useLosCalculos(token, id, sesionPerdida, true);
  const { guardando, seguir } = useSeguirCalculos(token, id, sesionPerdida);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [en, setEn] = useState<string | null>(null);
  const [quedo, setQuedo] = useState<{ readonly de: string; readonly dice: string } | null>(null);
  const [error, setError] = useState<{ readonly de: string; readonly dice: string } | null>(null);
  const { grupos, noSalen } = useMemo(() => todoLoQueSale(toma, ecuaciones), [toma, ecuaciones]);
  const { enSilencio: releerGuardados } = guardados;
  const { releer: releerLasTomas } = leido;
  const releer = useCallback(() => {
    releerGuardados();
    releerLasTomas();
  }, [releerGuardados, releerLasTomas]);
  // Lo que se cuenta de una ecuación se va al abrir otra.
  useEffect(() => {
    if (abierto) {
      setQuedo((q) => (q?.de === abierto ? q : null));
      setError((e) => (e?.de === abierto ? e : null));
    }
  }, [abierto]);

  const [deLaToma, metodos, corridas] = [detalle.lectura.tipo === 'lista' ? detalle.lectura.valor : null, catalogo.lectura.tipo === 'lista' ? catalogo.lectura.valor : null, guardados.lectura.tipo === 'lista' ? guardados.lectura.valor : null];
  const falla = [detalle, catalogo, guardados].find((x) => x.lectura.tipo === 'falla');
  const estadoDe = (r: ResultadoDelMetodo): { readonly pendientes: readonly MetodoApi[]; readonly sigue: boolean; readonly esperaElSexo: boolean } => {
    if (!deLaToma || !metodos || !corridas) return { pendientes: [], sigue: false, esperaElSexo: false };
    const suyo = loSuyo(r);
    const pendientes = loQueSePuedeSeguir([suyo], deLaToma, metodos, corridas, sexoElegido);
    const claves = pasosDelResultado(suyo).map((p) => p.metodoDelCatalogo);
    const suyos = new Set(metodos.filter((m) => claves.includes(m.key)).map((m) => m.methodId));
    return { pendientes, sigue: corridas.some((c) => c.evaluationId === toma.id && c.effective && suyos.has(c.methodId)), esperaElSexo: !sexoElegido && loQueSePuedeSeguir([suyo], deLaToma, metodos, corridas, true).length > pendientes.length };
  };
  const alSeguir = async (s: Sale, pendientes: readonly MetodoApi[]) => {
    if (guardando || !deLaToma) return;
    setEn(s.clave);
    setError(null);
    setQuedo(null);
    const r = await seguir(deLaToma, pendientes);
    setEn(null);
    if (!r) return;
    if (r.quedaron > 0) setQuedo({ de: s.clave, dice: `${enUnRenglon(s)}: quedó en su historia, y se sigue en el tiempo.` });
    if (r.fallidos.length > 0) setError({ de: s.clave, dice: `No pudimos confirmar si quedó: ${r.fallidos.join(', ')}. Se volvió a leer su historia: si no aparece, probá de nuevo.` });
    releer();
  };
  const cual = abierto ? (grupos.flatMap((g) => g.salen).find((s) => s.clave === abierto) ?? null) : null;
  const suEstado = cual ? estadoDe(cual.resultado) : null;
  return (
    <section className="be-calculos-todo">
      <h2>Todo lo que sale de la {esLaUltima ? 'última toma' : `toma del ${cuandoFue(toma, hoy)}`}</h2>
      <p className="be-nota">Cada número con su ecuación: tocalo para ver cómo se calcula. Los que sigas quedan en su historia, y la persona los ve en su app. «Solo acá»: BE lo calcula y no lo guarda.</p>
      <Novedad dice={abierto ? null : (quedo?.dice ?? null)} />
      {error && !abierto ? <Falla texto={error.dice} alCerrar={() => setError(null)} /> : null}
      {falla?.lectura.tipo === 'falla' ? (
        <Falla texto={`${textoDelPorQue(falla.lectura.motivo, 'los cálculos guardados')} Los números se ven igual.`} reintentar={() => [detalle, catalogo, guardados].forEach((x) => x.releer())} />
      ) : null}
      <div className="be-calculos-todo__grupos">
        {grupos.map((g) => (
          <section key={g.titulo} aria-label={g.titulo}>
            <h3>{g.titulo}</h3>
            <ul>
              {g.salen.map((s) => (
                <Renglon key={s.clave} sale={s} estado={estadoDe(s.resultado)} cargando={!deLaToma || !metodos || !corridas} guardando={en === s.clave} espera={guardando} alAbrir={() => setAbierto(s.clave)} alSeguir={(p) => void alSeguir(s, p)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {noSalen.length > 0 ? <LosQueNoSalen cuales={noSalen.map((n) => ({ clave: n.clave, nombre: enUnRenglon(n), porQue: porQueNoSale(n.porQue) }))} /> : null}
      {cual ? (
        <MetodoAbierto
          key={cual.clave}
          clave={cual.clave}
          toma={toma}
          ecuaciones={ecuaciones}
          catalogo={metodos ?? []}
          corridas={corridas ?? []}
          seguir={suEstado && (suEstado.pendientes.length > 0 || en === cual.clave) ? { cuantos: suEstado.pendientes.length, guardando: en === cual.clave, alSeguir: () => void alSeguir(cual, suEstado.pendientes) } : null}
          novedad={quedo?.de === cual.clave ? quedo.dice : null}
          error={error?.de === cual.clave ? error.dice : null}
          releer={releer}
          alCerrar={() => setAbierto(null)}
        />
      ) : null}
    </section>
  );
}

function Renglon({ sale: s, estado, cargando, guardando, espera, alAbrir, alSeguir }: { sale: Sale; estado: { readonly pendientes: readonly MetodoApi[]; readonly sigue: boolean; readonly esperaElSexo: boolean }; cargando: boolean; guardando: boolean; espera: boolean; alAbrir: () => void; alSeguir: (cuales: readonly MetodoApi[]) => void }) {
  let lado: ReactNode = null;
  if (guardando || estado.pendientes.length > 0) {
    lado = (
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={espera || undefined} onClick={() => (espera ? undefined : alSeguir(estado.pendientes))}>
        {guardando ? 'Guardando…' : 'Seguir'}
        <span className="visualmente-oculto"> en el tiempo: {enUnRenglon(s)}</span>
      </button>
    );
  } else if (estado.sigue) {
    lado = (
      <span className="be-calculos-todo__sigue">
        <Icono nombre="tilde" tamano={18} />
        <span>se sigue</span>
      </span>
    );
  } else if (!cargando) lado = <small>{estado.esperaElSexo ? 'falta elegir para quién' : 'solo acá'}</small>;
  return (
    <li>
      <button type="button" className="be-calculos-todo__que" aria-haspopup="dialog" onClick={alAbrir}>
        <span>
          {s.nombre}
          {s.detalle ? <small>{s.detalle}</small> : null}
        </span>
        <strong>{s.valor}</strong>
      </button>
      <span className="be-calculos-todo__lado" data-espera={cargando ? '' : undefined}>
        {lado}
      </span>
    </li>
  );
}

function LosQueNoSalen({ cuales }: { cuales: readonly { readonly clave: string; readonly nombre: string; readonly porQue: string }[] }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="be-calculos-todo__no-salen">
      <button type="button" className="be-boton be-boton--quieto be-boton--compacto" aria-expanded={ver} onClick={() => setVer((x) => !x)}>
        {ver ? 'Ocultar los que no salen' : `${cuales.length === 1 ? 'Uno que no sale' : `${cuales.length} que no salen`} con esta toma`}
        <Icono nombre={ver ? 'arriba' : 'abajo'} tamano={18} />
      </button>
      {ver ? (
        <ul>
          {cuales.map((c) => (
            <li key={c.clave}>
              <strong>{c.nombre}.</strong> {c.porQue}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
