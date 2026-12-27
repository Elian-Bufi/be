'use client';

/**
 * Fijar un objetivo nuevo: las calorías, los tres macros y el porqué, con el cálculo al lado para quien lo quiera. No depende de la ficha:
 * recibe de quién es y el objetivo de hoy, y avisa cuando quedó guardado. Así se abre igual desde la mesa de un plan.
 * - **El anterior no se pierde:** cada objetivo es una versión, y las que ya rigieron quedan con su porqué.
 * - **El plan activo no cambia:** sigue con el objetivo del que salió hasta que se arma una versión nueva.
 */
import { datosDelCalculoEnLaEvaluacion, fechaCivil, leerNumero, numero, type CrearObjetivoRequest, type VersionDeObjetivo } from '@be/domain';
import { useMemo, useState } from 'react';
import { CampoDeFecha } from '../../../../../../components/campo-de-fecha';
import { api, type Resultado } from '../../../../../../lib/api';
import { esIncierto, mensajeDeFallo } from '../../../../../../lib/intento';
import { calculadorInicial, calculoEnVivo, datosUsados, declaracionParaElObjetivo, falloDeLaReferencia, fuenteEnPalabras, parametrosDelCalculador, pedidoConReferencia, type ValoresDelCalculador } from '../../../../../pro/advisees/nutrition/calculador-del-objetivo';
import { altasDeCadaPersona, useAlta } from '../../../../datos/altas';
import { olvidarSusObjetivos } from '../../../../datos/comidas';
import { useEvaluacionesDeNutricion, useTomasParaCalcular } from '../../../../datos/objetivo-de-comidas';
import type { DeQuien } from '../../../../datos/revisiones';
import { porQueNo, textoDelPorQue } from '../../../../datos/usar-estante';
import { Campo } from '../../../../piezas/campo';
import { Desplegable } from '../../../../piezas/desplegable';
import { Falla } from '../../../../piezas/falla';
import { Segmento } from '../../../../piezas/segmento';
import { Novedad } from '../../../../piezas/novedad';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { BarraDeMacros } from '../../../../plantillas/comidas/instrumentos';
import { elObjetivoNuevo, enNumeros, laCuenta, laEvaluacion, loQueLeFaltaAlObjetivo, LUGAR_DEL_OBJETIVO, MAXIMO_DEL_OBJETIVO, NUMEROS, SIN_OBJETIVO_NUEVO, type ObjetivoEscrito } from '../../revisiones/mesa/objetivo';
import { elDiaLargo, lasEvaluacionesPorSuDia } from '../../revisiones/tiempo';
import type { FichaAbierta } from '../../usar-ficha';
import { SIN_VINCULAR } from '../evaluacion/anotar';
import { VentanaDeLaEvaluacion } from '../evaluacion/evaluacion';
import { ElCalculo } from './calculo';
import { conSusMacros, enGramos, escribirEn, escribirUno, loQueDice, losMacrosEnTexto, paraEmpezar, porDiferencia, sobreLasFechas, type EnQueSeEscribe, type Kilos, type MacroEscrito, type PorDiferencia } from './escribir';
import { TusRepartos } from './repartos';
import './objetivo.css';

export interface DeQuienEsElObjetivo extends DeQuien {
  readonly nombre: string;
  readonly hoy: string;
  readonly avisarSinAcceso: () => void;
  /** Para pedir o cargar información sin salir. En la mesa de un plan no está. */
  readonly abrir?: FichaAbierta['abrir'];
}
const MAXIMO_DEL_PORQUE = 4000;
const LUGAR_DEL_PORQUE = 'objetivo-porque';
const KCAL_DE: Readonly<Record<MacroEscrito, number>> = { proteinas: 4, carbohidratos: 4, grasas: 9 };
const LOS_MACROS = NUMEROS.filter((n): n is Extract<(typeof NUMEROS)[number], { campo: MacroEscrito }> => n.campo !== 'kcal');

/** Con el cálculo del que salió, si lo tiene. */
interface Alta {
  readonly objetivo: CrearObjetivoRequest;
  readonly conReferencia: ReturnType<typeof pedidoConReferencia>;
}
const altas = altasDeCadaPersona<Alta>();

export function VentanaDelObjetivo({ quien, vigente, alGuardar, alCerrar }: { quien: DeQuienEsElObjetivo; vigente: VersionDeObjetivo | null; alGuardar: (version: VersionDeObjetivo) => void; /** `puedeHaberQuedado`: se mandó y no se supo la respuesta. */ alCerrar: (puedeHaberQuedado: boolean) => void }) {
  const { token, id, zona, hoy, nombre, sesionPerdida, avisarSinAcceso } = quien;
  const registrar = useAlta(altas, id);
  const tomasLeidas = useTomasParaCalcular(quien);
  const evaluacionesLeidas = useEvaluacionesDeNutricion(quien);
  const deHoy = useMemo(() => (vigente ? enNumeros(vigente) : null), [vigente]);
  const alEmpezar = useMemo(() => paraEmpezar({ ...SIN_OBJETIVO_NUEVO, ...deHoy, porComida: vigente?.mealDistribution ?? '' }), [deHoy, vigente]);
  const [f, setF] = useState(alEmpezar);
  const [porQue, setPorQue] = useState('');
  const [escrito, setEscrito] = useState<ValoresDelCalculador | null>(null);
  /** El cálculo del que salieron las calorías: queda guardado con el objetivo. */
  const [usado, setUsado] = useState<ValoresDelCalculador | null>(null);
  const [evaluando, setEvaluando] = useState(false);
  const [sinVincular, setSinVincular] = useState(false);
  const [revisado, setRevisado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ readonly texto: string; readonly duda: boolean } | null>(null);
  /** Quedó el de antes de un corte, y no lo que está escrito. */
  const [quedo, setQuedo] = useState<string | null>(null);

  const tomas = tomasLeidas.lectura.tipo === 'lista' ? tomasLeidas.lectura.valor : null;
  const evaluaciones = evaluacionesLeidas.lectura.tipo === 'lista' ? evaluacionesLeidas.lectura.valor : null;
  const paraApoyarse = useMemo(() => evaluaciones?.map((e) => ({ id: e.evaluationId, instante: e.occurredAt, dia: fechaCivil(e.occurredAt, zona) })) ?? null, [evaluaciones, zona]);
  const seApoya = laEvaluacion(f.o, paraApoyarse ?? []);
  const yaSeLeyo = tomasLeidas.lectura.tipo !== 'cargando' && evaluacionesLeidas.lectura.tipo !== 'cargando';
  const inicial = useMemo(() => {
    const e = evaluaciones?.find((x) => x.evaluationId === laEvaluacion(SIN_OBJETIVO_NUEVO, paraApoyarse ?? [])?.id);
    // Los macros se escriben a la izquierda: esta cuenta es solo de las calorías.
    return { ...calculadorInicial(tomas?.tomas ?? [], hoy, e ? datosDelCalculoEnLaEvaluacion(e) : null), conMacros: false };
  }, [tomas, evaluaciones, paraApoyarse, hoy]);
  const v = escrito ?? inicial;
  const conQue = datosUsados(usado ?? v, tomas?.tomas ?? []);
  const kilos: Kilos = { peso: conQue.weightKg?.value ?? null, magra: conQue.leanMassKg?.value ?? null };

  const o = enGramos(f, kilos);
  const kcal = leerNumero(o.kcal);
  const cuenta = laCuenta(o);
  const cambio = f !== alEmpezar || porQue !== '' || escrito !== null;
  const noAlcanza = f.diferencia !== 'ninguno' && leerNumero(o[f.diferencia]) === 0;
  /** Se escribe por kilo y no se sabe de cuántos: el número está, lo que falta es con qué contarlo. */
  const sinLosKilos = f.en !== 'gramos' && kilos[f.en] === null ? `Falta ${f.en === 'peso' ? 'el peso' : 'la masa libre de grasa'} en «Calcularlo» para pasarlo a gramos.` : null;
  const esMacroPorKilo = (lugar: string): boolean => LOS_MACROS.some(({ campo }) => LUGAR_DEL_OBJETIVO[campo] === lugar && (campo === f.diferencia || f.porKilo[campo].trim() !== ''));
  const falta = [...loQueLeFaltaAlObjetivo(o, 'nutricion', paraApoyarse).map((x) => (sinLosKilos && esMacroPorKilo(x.lugar) ? { ...x, texto: sinLosKilos } : x)), ...(porQue.trim() === '' ? [{ lugar: LUGAR_DEL_PORQUE, texto: 'Falta el porqué: queda con el objetivo para cuando lo revises.' }] : [])];
  const queFalta = (lugar: string): string | null => (revisado ? (falta.find((x) => x.lugar === lugar)?.texto ?? null) : null);
  const pone = (parte: Partial<ObjetivoEscrito>) => setF((x) => ({ ...x, o: { ...x.o, ...parte } }));

  /** El método que BE escribe solo al usar un cálculo. */
  const comoSeDeclara = (con: ValoresDelCalculador | null): string | null => {
    const parametros = con && parametrosDelCalculador(con, hoy);
    return parametros ? declaracionParaElObjetivo(parametros) : null;
  };
  const usar = (con: ValoresDelCalculador, cuantas: number) => {
    const nuevo = comoSeDeclara(con);
    if (nuevo === null) return;
    const deAntes = comoSeDeclara(usado);
    setUsado(con);
    // Lo escrito a mano en «Método o referencia» no se pisa.
    setF((x) => ({ ...x, o: { ...x.o, kcal: String(cuantas), metodo: x.o.metodo.trim() === '' || x.o.metodo === deAntes ? nuevo : x.o.metodo } }));
  };
  const soltarElCalculo = () => {
    // Lo escrito por kilo se contaba con el peso de ese cálculo: queda en los gramos que ya se veían.
    const deAntes = comoSeDeclara(usado);
    setF((x) => {
      const enSusGramos = escribirEn(x, 'gramos', kilos);
      return { ...enSusGramos, o: { ...enSusGramos.o, metodo: x.o.metodo === deAntes ? '' : x.o.metodo } };
    });
    setUsado(null);
  };

  const guardar = async () => {
    if (enviando) return;
    if (falta.length > 0) {
      setRevisado(true);
      requestAnimationFrame(() => document.getElementById(falta[0]!.lugar)?.focus());
      return;
    }
    const conCalculo = usado && conSusMacros(usado, f, hoy);
    const que = JSON.stringify([o, porQue, seApoya?.id, conCalculo]);
    const objetivo = elObjetivoNuevo(o, { area: 'nutricion', evaluaciones: paraApoyarse ?? [], porQue, hoy, zona, ahora: new Date().toISOString() }) as CrearObjetivoRequest | null;
    const pedido = objetivo && conCalculo ? pedidoConReferencia(objetivo, conCalculo, hoy, true) : null;
    if (!objetivo || (conCalculo && !pedido)) return setError({ texto: 'El cálculo que usaste ya no se puede guardar así. Tocá «Usar» de nuevo, o guardá el objetivo sin el cálculo.', duda: false });
    setEnviando(true);
    setError(null);
    setQuedo(null);
    const { r, conLoDeAntes } = await registrar(que, { objetivo, conReferencia: pedido }, async (lo, clave): Promise<Resultado<{ readonly data: unknown }>> => (lo.conReferencia ? api.crearObjetivoConReferencia(token, id, lo.conReferencia, clave) : api.crearObjetivo(token, id, lo.objetivo, clave)));
    if (sesionPerdida(r)) return;
    setEnviando(false);
    if (!r.ok) {
      if (porQueNo(r) === 'NO_ESTA') return avisarSinAcceso();
      return setError({ texto: falloDeLaReferencia(r) ?? mensajeDeFallo(r), duda: esIncierto(r) });
    }
    olvidarSusObjetivos();
    if (conLoDeAntes) return setQuedo('Quedó guardado el que habías mandado antes del corte. Lo que cambiaste después sigue acá: si lo guardás, pasa a ser el de hoy y el otro queda en su historia.');
    alGuardar(r.datos.data as VersionDeObjetivo);
  };

  const debajoDe = (m: MacroEscrito): string => {
    const g = leerNumero(o[m]);
    const hoyEran = deHoy?.[m] ? `hoy, ${numero(leerNumero(deHoy[m]) ?? 0, 0)} g` : null;
    if (g === null) return hoyEran ? `H${hoyEran.slice(1)}` : 'Gramos por día';
    const partes = [
      f.en === 'gramos' ? (kilos.peso ? `${numero(g / kilos.peso, 1)} g por kilo` : null) : `${numero(g, 0)} g por día`,
      kcal ? `${numero((g * KCAL_DE[m] * 100) / kcal, 0)} % de las ${numero(kcal, 0)} kcal` : null,
      hoyEran,
    ].filter(Boolean);
    return partes.join(' · ');
  };
  const antes = vigente ? vigente.estimatedEnergyRequirement.value : null;
  const deMas = antes !== null && kcal !== null ? Math.round(kcal - antes) : null;
  const enQue: { valor: EnQueSeEscribe; texto: string }[] = [{ valor: 'gramos', texto: 'Gramos' }, ...(kilos.peso || f.en === 'peso' ? [{ valor: 'peso' as const, texto: 'Por kilo' }] : []), ...(kilos.magra || f.en === 'magra' ? [{ valor: 'magra' as const, texto: 'Por kilo magro' }] : [])];

  const deLasFechas = sobreLasFechas({ desde: f.o.desde ?? hoy, elDeHoyDesde: vigente && fechaCivil(vigente.effectiveFrom, zona), evaluacionDel: seApoya?.dia ?? null, enPalabras: (d) => elDiaLargo(d, hoy) });
  // Con otra actividad para el descanso y los macros por kilo, ese día tiene sus propios gramos: quedan guardados con la cuenta.
  const enDescanso = usado ? calculoEnVivo(conSusMacros(usado, f, hoy), tomas?.tomas ?? [], hoy)?.resultado : null;

  return (
    <Ventana
      titulo={vigente ? 'Un objetivo nuevo' : 'Su objetivo'}
      bajada={vigente ? `${nombre} lo ve en su app apenas lo guardes. El plan activo sigue igual hasta que armes una versión nueva.` : 'De acá sale su plan.'}
      ancho="grande"
      enviando={enviando}
      enDuda={error?.duda ?? false}
      sinGuardar={cambio ? 'el objetivo nuevo' : null}
      alCerrar={() => {
        if (error?.duda) olvidarSusObjetivos();
        alCerrar(quedo !== null || (error?.duda ?? false));
      }}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(enviando, () => void guardar())}>
            {enviando ? 'Guardando…' : 'Guardar el objetivo'}
          </button>
        </>
      }
    >
      <div className="be-objetivo">
        <div className="be-objetivo__que">
          {paraApoyarse?.length === 0 ? (
            <div className="be-aparte">
              <p>
                <strong>Primero hace falta una evaluación.</strong> Un objetivo se apoya en una, y {nombre} todavía no tiene ninguna de Nutrición.
              </p>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setEvaluando(true)}>
                Registrar la evaluación
              </button>
            </div>
          ) : null}
          <Campo
            id={LUGAR_DEL_OBJETIVO.kcal}
            etiqueta="Calorías por día"
            unidad="kcal"
            valor={f.o.kcal}
            maximo={MAXIMO_DEL_OBJETIVO.cantidad}
            deshabilitado={enviando}
            error={queFalta(LUGAR_DEL_OBJETIVO.kcal)}
            ayuda={antes === null ? null : deMas ? `${numero(Math.abs(deMas), 0)} ${deMas > 0 ? 'más' : 'menos'} que hoy, que son ${numero(antes, 0)}` : `Las de hoy: ${numero(antes, 0)}`}
            alCambiar={(x) => pone({ kcal: x })}
          />
          {usado ? (
            <div className="be-objetivo__usado">
              <p className="be-nota">Se guarda con su cálculo, {fuenteEnPalabras(usado, tomas?.tomas ?? [])}.</p>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(enviando, soltarElCalculo)}>
                Guardarlo sin el cálculo
              </button>
            </div>
          ) : null}

          <div className="be-objetivo__como">
            {enQue.length > 1 ? <Segmento etiqueta="En qué se escriben los macros" valor={f.en} opciones={enQue} alElegir={(en) => setF((x) => escribirEn(x, en, kilos))} /> : null}
            <div className="be-campo">
              <span aria-hidden="true">Se completa solo</span>
              <Desplegable<PorDiferencia>
                etiqueta="Qué macro se completa solo, con lo que falta para las calorías"
                valor={f.diferencia}
                opciones={[
                  { valor: 'carbohidratos', texto: 'Carbohidratos' },
                  { valor: 'grasas', texto: 'Grasas' },
                  { valor: 'ninguno', texto: 'Ninguno', detalle: 'Se escriben los tres' },
                ]}
                deshabilitado={enviando}
                alElegir={(d) => setF((x) => porDiferencia(x, d, kilos))}
              />
            </div>
          </div>
          <div className="be-objetivo__macros">
            {LOS_MACROS.map(({ campo, nombre: comoSeLlama, tono }) => (
              <div key={campo} data-tono={tono}>
                <Campo
                  id={LUGAR_DEL_OBJETIVO[campo]}
                  etiqueta={<span className="be-objetivo__cual">{comoSeLlama}</span>}
                  unidad={f.en === 'gramos' ? 'g' : 'g/kg'}
                  valor={loQueDice(f, campo, kilos)}
                  maximo={MAXIMO_DEL_OBJETIVO.cantidad}
                  deshabilitado={enviando || f.diferencia === campo}
                  error={queFalta(LUGAR_DEL_OBJETIVO[campo])}
                  ayuda={debajoDe(campo)}
                  alCambiar={(x) => setF((y) => escribirUno(y, campo, x))}
                />
              </div>
            ))}
          </div>
          {sinLosKilos ? (
            <p className="be-nota" role="status">
              {sinLosKilos}
            </p>
          ) : null}
          {enDescanso?.energy?.restDay != null ? (
            <p className="be-nota">
              El día de descanso, {numero(enDescanso.energy.restDay, 0)} kcal{enDescanso.macros?.restDay ? `: ${losMacrosEnTexto(enDescanso.macros.restDay)}` : ''}. Queda guardado con la cuenta.
            </p>
          ) : null}
          <TusRepartos quien={quien} f={f} o={o} kilos={kilos} quieto={enviando} alCambiar={setF} />
          {cuenta && cuenta.partes.length > 0 ? <BarraDeMacros partes={cuenta.partes.map((p) => ({ clave: p.campo, parte: p.parte }))} /> : null}
          {cuenta && (f.diferencia === 'ninguno' || noAlcanza) ? (
            <p className="be-nota" aria-live="polite">
              {cuenta.texto}
            </p>
          ) : null}

          <Campo
            id={LUGAR_DEL_PORQUE}
            etiqueta="Por qué"
            renglones={3}
            valor={porQue}
            maximo={MAXIMO_DEL_PORQUE}
            deshabilitado={enviando}
            error={queFalta(LUGAR_DEL_PORQUE)}
            ayuda={vigente?.rationale ? `El de hoy dice: «${vigente.rationale}»` : null}
            alCambiar={setPorQue}
          />
          <Campo etiqueta="Cómo se reparte entre las comidas" opcional renglones={2} valor={f.o.porComida} maximo={MAXIMO_DEL_OBJETIVO.porComida} deshabilitado={enviando} ayuda="Por ejemplo, un cuarto en el desayuno y las proteínas parejas en las cuatro comidas." alCambiar={(porComida) => pone({ porComida })} />
          <Campo etiqueta="Método o referencia" opcional valor={f.o.metodo} maximo={MAXIMO_DEL_OBJETIVO.metodo} deshabilitado={enviando} alCambiar={(metodo) => pone({ metodo })} />
          <div className="be-objetivo__mas">
            {/* El que se guarda pasa a ser el de hoy en el momento: una fecha que todavía no llegó diría otra cosa. */}
            <CampoDeFecha id="objetivo-desde" etiqueta="Rige desde" value={f.o.desde ?? hoy} hoy={hoy} max={hoy} onChange={(desde) => pone({ desde: desde === hoy ? null : desde })} />
            {paraApoyarse && paraApoyarse.length > 1 ? (
              <div className="be-campo">
                <span aria-hidden="true">Se apoya en</span>
                <Desplegable etiqueta="En qué evaluación se apoya" valor={seApoya?.id ?? null} opciones={lasEvaluacionesPorSuDia(paraApoyarse, hoy, zona).map((e) => ({ valor: e.id, texto: `La del ${e.dice}` }))} deshabilitado={enviando} alElegir={(evaluacion) => pone({ evaluacion })} />
              </div>
            ) : null}
          </div>
          {paraApoyarse?.length === 1 && seApoya ? <p className="be-nota">Se apoya en la evaluación del {elDiaLargo(seApoya.dia, hoy)}.</p> : null}
          {deLasFechas.map((t) => (
            <p key={t} className="be-aparte" role="status">
              {t}
            </p>
          ))}
          {sinVincular ? <Falla texto={`${SIN_VINCULAR} Los vinculás después en Cómo viene, desde «Su última evaluación».`} alCerrar={() => setSinVincular(false)} /> : null}
          {evaluacionesLeidas.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(evaluacionesLeidas.lectura.motivo, 'en qué evaluación se apoya')} reintentar={() => evaluacionesLeidas.releer(true)} /> : null}
          {queFalta(LUGAR_DEL_OBJETIVO.titulo) ? (
            <p id={LUGAR_DEL_OBJETIVO.titulo} tabIndex={-1} className="be-campo__error" role="alert">
              {queFalta(LUGAR_DEL_OBJETIVO.titulo)}
            </p>
          ) : null}
          {error ? <Falla texto={error.texto} alCerrar={() => setError(null)} /> : null}
          <Novedad dice={quedo} />
        </div>
        <div className="be-objetivo__calculo">
          {tomasLeidas.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(tomasLeidas.lectura.motivo, 'sus tomas')} reintentar={() => tomasLeidas.releer(true)} /> : null}
          {evaluando ? (
            <VentanaDeLaEvaluacion
              quien={quien}
              alCerrar={() => {
                setEvaluando(false);
                evaluacionesLeidas.releer(true);
              }}
              alGuardar={(quedo) => {
                setEvaluando(false);
                setSinVincular(quedo.sinVincular);
                evaluacionesLeidas.releer(true);
              }}
            />
          ) : null}
          {yaSeLeyo ? <ElCalculo v={v} tomas={tomas?.tomas ?? []} compartida={tomas?.compartida ?? true} conMagra={f.en === 'magra'} hoy={hoy} quieto={enviando} alCambiar={setEscrito} alUsar={usar} /> : <span className="be-espera be-objetivo__espera" role="status" aria-label="Leyendo sus datos para calcular" />}
        </div>
      </div>
    </Ventana>
  );
}
