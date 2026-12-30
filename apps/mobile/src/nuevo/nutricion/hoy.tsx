/**
 * Nutrición, «Hoy»: las comidas de un día y el registro de cada una. Reemplaza las fichas y el carrusel de tarjetas de la
 * versión de siempre (`../../pantallas/nutricion-hoy.tsx`) con las mismas lecturas, las mismas reglas y las mismas claves.
 *
 * - **Arriba, la tira de comidas;** en el medio, el plato de la opción que se mira, con la porción dibujada alrededor;
 *   abajo, el botón que dice exactamente lo que va a quedar guardado («Comí 1 ½ porciones»).
 * - **Lo previsto nunca pasa a consumido por mirar** (DL-121). Pasa cuando la persona dice cuánto: una porción confirma las
 *   del plan, otra porción informa cada ingrediente multiplicado, y «No sé cuánto» guarda la comida sin sumarla.
 * - **También los seis días de atrás:** se ve lo que se anotó y se completa lo que faltó, con su hora.
 * - Las barras de abajo muestran lo que lleva el día y, en claro, lo que sumaría esa porción.
 */
import { COPY, COPY_REGISTRO_DE_COMIDAS, textoDeComidaRegistrada, type ConsumoEntrada, type RegistroDeComida, type Resultado } from '@be/domain';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View, type LayoutChangeEvent } from 'react-native';
import { api } from '../../api';
import { barritasDelDia, objetivoDelDia, type BarritasDelDia } from '../../barritas-del-dia';
import { anuncioDeLaOpcion, indiceDeLaOpcion, indiceValido } from '../../carrusel-de-opciones';
import { comidaQueSeMuestra } from '../../comidas-de-hoy';
import { diaDeLaSemana, fechaCivilDeUnInstante, hora as horaEscrita } from '../../formato';
import { memoria, useLecturaRecordada, useSeleccionRecordada } from '../../lecturas';
import { useAccesoRetirado, type Ir } from '../../navegacion';
import { relojDelServidor } from '../../reloj-del-servidor';
import { useAhora, horaDe } from '../ahora';
import { Boton } from '../boton';
import { COMPU } from '../compu';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import { HojaDeCuando, TEXTOS_DE_LA_COMIDA as TC, useRegistroDesdeInicio, type PlanParaRegistrar } from '../inicio/comida';
import { cuandoDe, textoDeCuando, type Cuando, type CuandoDeUnaComida } from '../inicio/cuando';
import { articuloDe, CERCA_DE_AHORA, conSuRegistro, diasConLaComida, enHora, enMinuscula, horaDeReparto, horasHabituales, instanteDe, loQueDiceElRegistro, sinAdornos, sumarDias } from '../inicio/dia';
import { conLoDeHoy, DIAS_DEL_HISTORIAL, leerHistorialDeComidas, registrosDelDia } from '../inicio/historial';
import { Aporte, enKcal, kcalDe } from '../macros';
import { useAltoDeLaVista } from '../medidas-del-marco';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useColumnas } from '../usar-compu';
import { BarrasDelDia } from './barras';
import { useDeshacerElRegistro } from './deshacer';
import { ElegirPorcion } from './elegir-porcion';
import { EstadoDeNutricion, estadoDeNutricion } from './estado';
import { CadaIngrediente, useCadaIngrediente } from './ingredientes';
import { recordarCuando } from './distinta';
import { PlatosDeLaComida } from './platos';
import { consumoDeLaPorcion, nutrientesDeLaPorcion, porcionDelRegistro, porcionParaLeer, seCuentaEnPorciones, textoDeLaPorcion, UNA_PORCION } from './porcion';
import { avisosDe } from './lo-que-evito';
import { MarcaParaEvitar, useLoQueEvito } from './para-evitar';
import { LaReceta } from './receta';
import { TiraDeComidas, type ComidaDeLaTira } from './tira';
import { Guia, sector } from '../guia/guia';
import { useTipoDeHoy } from './usar-tipo-de-hoy';
import { comidaAbierta, comidasDeUnDia, conElReciente, laQueFalta, tipoDeDiaDeLosRegistros, type ComidaDeUnDia } from './un-dia';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

export const TEXTOS_DE_HOY = {
  comi: (porcion: number) => `Comí ${textoDeLaPorcion(porcion)}`,
  comiParaLeer: (porcion: number, opcion: string, cuando: string) => `Comí ${porcionParaLeer(porcion)}: ${opcion}. ${cuando}`,
  noSeCuanto: 'No sé cuánto',
  receta: 'Receta',
  cadaIngrediente: 'Cada ingrediente',
  comiste: (porcion: number) => `Comiste ${textoDeLaPorcion(porcion)}`,
  porIngrediente: 'Informaste lo que comiste de cada ingrediente',
  cuantoFue: 'Todavía no suma al día. ¿Cuánto comiste?',
  otroPlan: 'Ese día regía otro plan: acá se ve lo que anotaste.',
  sinRegistros: 'Ese día no tiene nada anotado. No quiere decir que no hayas comido.',
  /** De algo diferente no hay cantidades que corregir: se mira, se borra la foto o se deshace. */
  verElRegistro: 'Ver registro',
  opcionDelPlan: (n: number, total: number) => `${n} de ${total} del plan`,
  /** A la vista va corta: con más de mil kcal, la frase entera se cortaba en dos. El lector de pantalla la dice completa. */
  opcionEnCorto: (n: number, total: number) => `${n} de ${total}`,
} as const;

/** Lo que ocupa lo demás de la primera vista: el plato toma el alto que queda, entre estos dos topes. */
const FUERA_DEL_PLATO = 510;
/** Y lo que suma el renglón del tipo de día, si el plan tiene más de uno. */
const EL_TIPO_DE_DIA = 56;
/** Por debajo de este alto, la vista es la de un teléfono chico. */
const VISTA_BAJA = 620;
/** Un aviso arriba («Registro deshecho»), en dos renglones. */
const EL_AVISO = 52;
/** El aviso de que no se pudo guardar: el plato se achica para que se lea entero, con su botón, sin desplazarse. */
const EL_FALLO = 110;
const PLATO_MINIMO = 104;
const PLATO_MAXIMO = 236;
// En la computadora: el plato, el aire que lo rodea, la tira cuando va arriba y la columna de las comidas.
const PLATO_MAXIMO_EN_LA_COMPU = 380;
const FUERA_DEL_PLATO_EN_LA_COMPU = 88;
const LA_TIRA = 116;
const ANCHO_DE_LA_LISTA = 288;

export function HoyNuevo({
  token,
  sesionPerdida,
  ir,
  hoy,
  fecha,
  verElDia,
  pedida,
}: {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
  readonly hoy: string;
  /** El día que se mira. Quien la dibuja la monta de nuevo al cambiar de día (`key`). */
  readonly fecha: string;
  readonly verElDia: (fecha: string) => void;
  /** La comida que se tocó en Inicio: se abre en esa, una vez. */
  readonly pedida: string | null;
}) {
  const esHoy = fecha === hoy;
  const ahora = useAhora();
  const { retirado, accesoRetirado } = useAccesoRetirado();

  // ─── Las lecturas, con las claves de siempre: lo que ya leyó Inicio no se vuelve a esperar ──────────────────────────
  const desde = useMemo(() => sumarDias(hoy, -(DIAS_DEL_HISTORIAL - 1)), [hoy]);
  const pedirHistorial = useCallback(() => leerHistorialDeComidas(api, token, desde, hoy), [token, desde, hoy]);
  const historial = useLecturaRecordada(token, `inicio-historial:${desde}:${hoy}`, pedirHistorial, sesionPerdida);
  const leidos = historial.r?.ok ? historial.r.datos : null;
  const deEseDia = useMemo(() => registrosDelDia(leidos?.registros ?? [], fecha), [leidos, fecha]);

  const [tipoDeHoy, elegirElDeHoy] = useSeleccionRecordada<string | undefined>(token, 'hoy-nutricional:dia', undefined);
  const [tipoDeEseDia, elegirElDeEseDia] = useSeleccionRecordada<string | null>(token, `nutricion:tipo-de-dia:${fecha}`, null);
  const [tipos, setTipos] = useState<readonly string[]>([]);
  // Otro día: el que la persona eligió, el de lo que ya registró esa fecha o, si no hay nada, el de hoy.
  const tipo = esHoy ? tipoDeHoy : (tipoDeEseDia ?? tipoDeDiaDeLosRegistros(deEseDia, tipos) ?? tipoDeHoy);
  const pedirOpciones = useCallback(() => api.hoyConOpciones(token, tipo), [token, tipo]);
  const opciones = useLecturaRecordada(token, `hoy-con-opciones:${hoy}:${tipo ?? ''}`, pedirOpciones, sesionPerdida);
  const datos = opciones.r?.ok ? opciones.r.datos.data : null;
  useEffect(() => {
    if (datos) setTipos((antes) => (antes.length === datos.dayTypes.length && datos.dayTypes.every((d, i) => d.dayTypeId === antes[i]) ? antes : datos.dayTypes.map((d) => d.dayTypeId)));
  }, [datos]);
  const recordado = useTipoDeHoy(esHoy ? datos : null, elegirElDeHoy);
  const [eligiendoElTipo, setEligiendoElTipo] = useState(false);
  const elegirElTipo = (dia: string | undefined) => {
    setEligiendoElTipo(false);
    if (esHoy) recordado.elegir(dia);
    else elegirElDeEseDia(dia ?? null);
  };

  const pedirObjetivo = useCallback(() => api.hoyNutricional(token, tipoDeHoy), [token, tipoDeHoy]);
  const objetivo = useLecturaRecordada(token, `hoy-nutricional:${hoy}:${tipoDeHoy ?? ''}`, pedirObjetivo, sesionPerdida);

  // ─── Lo registrado, con lo recién hecho a la vista mientras llega la lectura nueva ──────────────────────────────────
  const [reciente, setReciente] = useState<RegistroDeComida | null>(null);
  const fuente: unknown = esHoy ? datos : leidos;
  useEffect(() => setReciente(null), [fuente]);
  const registros = useMemo(() => conElReciente(esHoy ? (datos?.records ?? []).filter((r) => r.annulment === null) : deEseDia, reciente, fecha), [esHoy, datos, deEseDia, reciente, fecha]);
  const todos = useMemo(() => conLoDeHoy(leidos?.registros ?? [], hoy, datos?.records ?? null), [leidos, hoy, datos]);
  const habituales = useMemo(() => horasHabituales(todos, horaDe), [todos]);

  const cargarOpciones = opciones.cargar;
  const cargarHistorial = historial.cargar;
  const alCambiar = useCallback(() => {
    void cargarOpciones();
    void cargarHistorial();
  }, [cargarOpciones, cargarHistorial]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [elegida, setElegida] = useSeleccionRecordada<string | null>(token, `nutricion:comida:${fecha}`, null);
  useEffect(() => {
    if (pedida) setElegida(pedida);
    // Solo al abrir: después, la persona elige.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // En un teléfono bajo, el tipo de día va al final: arriba empujaba el botón de anotar fuera de la vista.
  const columnas = useColumnas();
  const compu = columnas > 1;
  const altoDeLaVista = useAltoDeLaVista() ?? VISTA_BAJA;
  const bajo = !compu && altoDeLaVista < VISTA_BAJA;
  const [ancho, setAncho] = useState(0);
  const medir = (e: LayoutChangeEvent) => setAncho(Math.round(e.nativeEvent.layout.width));

  const estado = estadoDeNutricion(opciones.r, datos, retirado, recordado.resolviendo);
  if (estado.tipo !== 'lista' || !datos?.plan || !datos.selectedDayTypeId) return <EstadoDeNutricion completo estado={estado} elegirDia={elegirElTipo} reintentar={() => void cargarOpciones()} ir={ir} />;
  if (eligiendoElTipo) return <EstadoDeNutricion completo estado={{ tipo: 'elegir-dia', dias: datos.dayTypes }} elegirDia={elegirElTipo} reintentar={() => void cargarOpciones()} ir={ir} />;
  // Los registros de otro día salen del historial: sin él no se afirma que ese día está vacío.
  if (!esHoy && !historial.r) return <Verificando />;
  if (!esHoy && historial.r && !historial.r.ok) return <NoSePudo falla={historial.r} reintentar={() => void cargarHistorial()} />;

  const activado = fechaCivilDeUnInstante(datos.plan.activatedAt);
  const plan: PlanParaRegistrar = { planId: datos.plan.planId, diaTipoId: datos.selectedDayTypeId, desde: activado };
  const regiaOtro = fecha < activado;
  const comidas = comidasDeUnDia(regiaOtro ? [] : datos.meals, registros, esHoy, plan.diaTipoId);
  const abierta = comidaAbierta(comidas, elegida, esHoy ? comidaQueSeMuestra(conSuRegistro(datos.meals, registros, plan.diaTipoId), registros, null) : null);
  const habitualDe = (nombre: string): number | null => habituales.get(sinAdornos(nombre))?.hora ?? null;

  const enLaTira = comidas.map((c): ComidaDeLaTira => {
    const kcal = kcalDe(c.registro?.consumed);
    const habitual = habitualDe(c.nombre);
    const elegidaAntes = c.comida ? memoria.leerSeleccion<string | null>(token, `nutricion:opcion:${fecha}:${c.comida.mealId}`) : null;
    const opcion = c.comida ? c.comida.options[indiceDeLaOpcion(c.comida.options, elegidaAntes)] : undefined;
    const dato = c.registro ? (kcal !== null ? `${enKcal(kcal)} kcal` : horaEscrita(c.registro.occurredAt)) : c.registrada || habitual === null ? null : enHora(habitual);
    return {
      clave: c.clave,
      nombre: c.nombre,
      mediaId: c.registro ? (c.registro.option?.image?.mediaId ?? c.registro.evidence[0]?.mediaId ?? null) : (opcion?.image?.mediaId ?? null),
      icono: c.registro?.kind === 'DIFFERENT' ? 'distinto' : 'comida',
      registrada: c.registrada,
      dato,
      paraLeer: c.registrada ? [textoDeComidaRegistrada(c.nombre), dato].filter(Boolean).join(', ') : COPY_REGISTRO_DE_COMIDAS.comidaSinRegistro(c.nombre),
    };
  });

  const activo = objetivo.r?.ok ? objetivo.r.datos.data.activePlan : null;
  const loIndicado = !activo ? null : esHoy ? activo.objective : objetivoDelDia(fecha, registros, { planId: activo.planId, diaDeActivacion: fechaCivilDeUnInstante(activo.activatedAt, objetivo.r?.ok ? objetivo.r.datos.data.timeZone : undefined), objetivo: activo.objective });

  const elTipoDeDia =
    datos.dayTypes.length > 1 && !regiaOtro ? (
      <View style={estilos.fila}>
        {/* En la computadora, el botón va pegado a lo que cambia: contra el otro borde quedaba lejos. */}
        <Texto clase="nota" color="tenue" style={columnas > 1 ? undefined : estilos.crece}>
          {datos.dayTypes.find((d) => d.dayTypeId === plan.diaTipoId)?.label ?? ''}
        </Texto>
        <Boton texto="Cambiar" etiqueta={COPY_REGISTRO_DE_COMIDAS.cambiarElDia} alto="chico" alTocar={() => setEligiendoElTipo(true)} />
      </View>
    ) : null;

  const lasComidas = (suAncho: number) =>
    comidas.length > 0 && suAncho > 0 ? (
      <View ref={sector('nutricion:comidas')} collapsable={false}>
        <TiraDeComidas
          token={token}
          sesionPerdida={sesionPerdida}
          comidas={enLaTira}
          elegida={abierta?.clave ?? null}
          alElegir={(c) => {
            setAviso(null);
            setElegida(c);
          }}
          ancho={suAncho}
          enLista={columnas === 3}
          hastaElBorde={!compu}
        />
      </View>
    ) : null;

  return (
    <View style={estilos.pantalla} onLayout={medir}>
      {esHoy ? <Guia de="nutricion" /> : null}
      <SinActualizar visible={opciones.sinActualizar || historial.sinActualizar} reintentar={alCambiar} />
      {aviso ? (
        <Texto clase="notaFuerte" color="nutricion1" accessibilityLiveRegion="polite">
          {aviso}
        </Texto>
      ) : null}
      {bajo ? null : elTipoDeDia}
      {compu ? null : lasComidas(ancho)}
      {regiaOtro ? (
        <Texto clase="nota" color="tenue">
          {TEXTOS_DE_HOY.otroPlan}
        </Texto>
      ) : null}
      {comidas.length === 0 ? (
        <Texto clase="nota" color="tenue">
          {esHoy || !regiaOtro ? COPY_REGISTRO_DE_COMIDAS.sinComidas : TEXTOS_DE_HOY.sinRegistros}
        </Texto>
      ) : null}
      {abierta ? (
        <ComidaDelDia
          key={`${abierta.clave}:${plan.diaTipoId}`}
          token={token}
          sesionPerdida={sesionPerdida}
          accesoRetirado={accesoRetirado}
          ir={ir}
          hoy={hoy}
          fecha={fecha}
          ahora={ahora}
          ancho={ancho}
          plan={plan}
          item={abierta}
          lugar={{ indice: comidas.indexOf(abierta), total: comidas.length }}
          habitual={habitualDe(abierta.nombre)}
          conLaComida={abierta.comida ? diasConLaComida(todos, abierta.comida, datos.meals) : []}
          lasComidas={lasComidas}
          ocupadoArriba={(elTipoDeDia && !bajo ? EL_TIPO_DE_DIA : 0) + (aviso ? EL_AVISO : 0)}
          barras={(previa) => barritasDelDia(registros, previa, loIndicado)}
          sigue={laQueFalta(comidas, abierta.clave)}
          abrir={setElegida}
          alCambiar={alCambiar}
          alRegistrar={(r, cuando) => {
            setAviso(null);
            AccessibilityInfo.announceForAccessibility(textoDeComidaRegistrada(abierta.nombre));
            if (r.localDate === fecha) return setReciente(r);
            // Se anotó para otro día: la pantalla va a ese día, con esa comida abierta.
            memoria.recordarSeleccion<string | null>(token, `nutricion:comida:${r.localDate}`, abierta.clave);
            if (cuando) verElDia(cuando.fecha);
          }}
          alConfirmar={setReciente}
          volverAHoy={() => verElDia(hoy)}
          alDeshacer={() => {
            setReciente(null);
            setAviso(COPY_REGISTRO_DE_COMIDAS.deshecho);
            void cargarOpciones({ desdeCero: true });
            void cargarHistorial({ desdeCero: true });
          }}
        />
      ) : null}
      {bajo ? elTipoDeDia : null}
    </View>
  );
}

// ─── Una comida, abierta ─────────────────────────────────────────────────────────────────────────────────────────

function ComidaDelDia({
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
  hoy,
  fecha,
  ahora,
  ancho,
  plan,
  item,
  lugar,
  habitual,
  conLaComida,
  ocupadoArriba,
  lasComidas,
  barras,
  sigue,
  abrir,
  alCambiar,
  alRegistrar,
  alConfirmar,
  volverAHoy,
  alDeshacer,
}: {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: AlPerderLaSesion;
  readonly ir: Ir;
  readonly hoy: string;
  readonly fecha: string;
  readonly ahora: number;
  readonly ancho: number;
  readonly plan: PlanParaRegistrar;
  readonly item: ComidaDeUnDia;
  readonly lugar: { readonly indice: number; readonly total: number };
  readonly habitual: number | null;
  /** Los días que ya tienen esta comida anotada. */
  readonly conLaComida: readonly string[];
  /** El alto de lo que hay arriba de la comida y no está siempre: el tipo de día y el aviso. */
  readonly ocupadoArriba: number;
  /** Las comidas del día para elegir, con el ancho que tienen. Solo en la computadora: en el teléfono van arriba. */
  readonly lasComidas: (ancho: number) => ReactNode;
  /** Las cuentas del día, con lo que sumaría la opción a la vista. */
  readonly barras: (previa: Parameters<typeof barritasDelDia>[1]) => BarritasDelDia;
  readonly sigue: ComidaDeUnDia | null;
  readonly abrir: (clave: string) => void;
  readonly alCambiar: () => void;
  readonly alRegistrar: (registro: RegistroDeComida, cuando: Cuando | null) => void;
  readonly alConfirmar: (registro: RegistroDeComida) => void;
  readonly volverAHoy: () => void;
  readonly alDeshacer: () => void;
}) {
  const esHoy = fecha === hoy;
  const { comida, registro } = item;
  const opciones = comida?.options ?? [];
  // La opción a la vista es la misma que recuerdan Inicio y la versión de siempre, con su clave.
  const [recordada, recordar] = useSeleccionRecordada<string | null>(token, `nutricion:opcion:${fecha}:${comida?.mealId ?? ''}`, null);
  const indice = indiceValido(indiceDeLaOpcion(opciones, recordada), opciones.length);
  const opcion = registro ? registro.option : (opciones[indice] ?? null);
  const items = opcion?.items ?? [];
  const evito = useLoQueEvito(token, sesionPerdida);
  const contable = seCuentaEnPorciones(items);

  const [, volverADibujar] = useReducer((n: number) => n + 1, 0);
  const claveDeLaPorcion = `nutricion:porcion:${fecha}:${opcion?.optionId ?? ''}`;
  const porcion = memoria.leerSeleccion<number>(token, claveDeLaPorcion) ?? UNA_PORCION;
  const elegirPorcion = (p: number) => {
    memoria.recordarSeleccion(token, claveDeLaPorcion, p);
    volverADibujar();
  };

  const [elegido, setElegido] = useState<CuandoDeUnaComida | null>(null);
  // En otro día no hay «ahora»: arranca en la hora de siempre de esa comida, a la vista y para corregir.
  const cuando = cuandoDe(elegido, item.clave) ?? (esHoy ? null : { fecha, hora: habitual ?? horaDeReparto(lugar.indice, lugar.total) });
  const textoDelCuando = textoDeCuando(cuando, hoy, ahora, diaDeLaSemana);
  const paraDespues = esHoy && cuando === null && habitual !== null && habitual > ahora + CERCA_DE_AHORA;

  const [hoja, setHoja] = useState<'cuando' | 'receta' | 'ingredientes' | null>(null);
  const escritura = useRegistroDesdeInicio({ token, sesionPerdida, accesoRetirado, alCambiar });
  const deshacer = useDeshacerElRegistro({ token, sesionPerdida, alTerminar: alDeshacer, alActualizar: alCambiar });
  const repetir = useRef<(() => void) | null>(null);
  const sinConfirmar = registro?.kind === 'PLAN_OPTION' && registro.consumption?.status === 'UNCONFIRMED';
  const escrito = useCadaIngrediente({ clave: opcion?.optionId ?? '', items, consumo: registro?.consumption ?? null, comida: item.nombre });

  async function guardar(consumo: ConsumoEntrada) {
    repetir.current = () => void guardar(consumo);
    if (registro) {
      const hecho = await escritura.confirmarPorciones(registro, consumo);
      if (!hecho) return;
      escrito.olvidar();
      setHoja(null);
      return alConfirmar(hecho);
    }
    if (!comida || !opcion) return;
    const momento = cuando ? { fecha: cuando.fecha, instante: instanteDe(cuando.fecha, cuando.hora, new Date(relojDelServidor.ahora()), (d) => d.getTimezoneOffset()) } : null;
    const hecho = await escritura.registrar(plan, comida, opcion, momento, hoy, consumo);
    if (!hecho) return;
    escrito.olvidar();
    setHoja(null);
    alRegistrar(hecho, cuando);
  }

  const vista = useAltoDeLaVista();
  const columnas = useColumnas();
  const compu = columnas > 1;
  const [anchoDelMedio, setAnchoDelMedio] = useState(0);
  const anchoDelPlato = compu ? anchoDelMedio : ancho;
  // En la computadora el plato tiene su columna: lo limitan las flechas, a los costados, y el alto de la ventana.
  const enSuColumna = Math.min(PLATO_MAXIMO_EN_LA_COMPU, anchoDelMedio - 2 * (TOQUE + ESPACIO.grande), (vista ?? 640) - (columnas === 2 ? LA_TIRA : 0) - FUERA_DEL_PLATO_EN_LA_COMPU);
  const diametro = Math.round(compu ? Math.max(PLATO_MINIMO, enSuColumna) : Math.min(PLATO_MAXIMO, ancho * 0.6, Math.max(PLATO_MINIMO, (vista ?? 640) - FUERA_DEL_PLATO - ocupadoArriba - (escritura.fallo ? EL_FALLO : 0))));
  const dicha = registro && !sinConfirmar ? porcionDelRegistro(registro.consumption, items) : null;
  const porcionDibujada = registro && !sinConfirmar ? dicha : contable ? porcion : null;
  const platos = registro
    ? [{ clave: registro.recordId, mediaId: registro.option?.image?.mediaId ?? registro.evidence[0]?.mediaId ?? null, icono: registro.kind === 'DIFFERENT' ? ('distinto' as const) : undefined }]
    : opciones.length > 0
      ? opciones.map((o) => ({ clave: o.optionId, mediaId: o.image?.mediaId ?? null }))
      : [{ clave: 'sin-opciones', mediaId: null }];

  const previa = opcion && (!registro || sinConfirmar) ? nutrientesDeLaPorcion(opcion.planned, contable ? porcion : UNA_PORCION) : null;
  const nombre = registro ? loQueDiceElRegistro(registro) : (opcion?.label ?? null);
  const mirarOtra = (i: number) => {
    const otra = opciones[i];
    if (!otra) return;
    escritura.olvidarElFallo();
    recordar(otra.optionId);
    const dicho = anuncioDeLaOpcion(i, opciones.length);
    if (dicho) AccessibilityInfo.announceForAccessibility(`${dicho}: ${otra.label}`);
  };
  const ocupado = escritura.ocupado !== null;
  const elegirCuanto = opcion !== null && (!registro || sinConfirmar);

  // ─── Los bloques: los mismos en el teléfono y en la computadora, en otro lugar ──────────────────────────────────
  const laFrase = (
    <View style={estilos.fila}>
      <Texto clase={compu ? 'fraseMediana' : 'frase'} accessibilityRole="header" style={[!compu && estilos.frase, estilos.crece]} maxFontSizeMultiplier={1.4} numberOfLines={2}>
        {registro && !registro.meal ? '' : `${articuloDe(item.nombre)} `}
        <Texto clase={compu ? 'realceMediana' : 'realce'} style={!compu && estilos.realce} maxFontSizeMultiplier={1.4}>
          {enMinuscula(item.nombre)}
        </Texto>
      </Texto>
      {registro ? (
        <View style={estilos.anotado} accessible accessibilityLabel={`Anotado a las ${horaEscrita(registro.occurredAt)}`}>
          <Icono nombre="tilde" tamano={16} color="nutricion1" marcado />
          <Texto clase="dato" color="nutricion1">
            {horaEscrita(registro.occurredAt)}
          </Texto>
        </View>
      ) : opcion ? (
        <Boton texto={textoDelCuando} etiqueta={`¿Cuándo fue? ${textoDelCuando}`} alto="chico" icono="reloj" elegido={elegido ? true : undefined} alTocar={() => setHoja('cuando')} deshabilitado={ocupado} />
      ) : null}
    </View>
  );
  const elPlato = anchoDelPlato > 0 ? (
      <PlatosDeLaComida
        token={token}
        sesionPerdida={sesionPerdida}
        opciones={platos}
        indice={registro ? 0 : indice}
        alElegir={mirarOtra}
        alTocarElCentro={opcion ? () => setHoja('receta') : undefined}
        diametro={diametro}
        ancho={compu ? anchoDelPlato : undefined}
        porcion={porcionDibujada}
        textoDeAntes={COPY_REGISTRO_DE_COMIDAS.opcionAnterior}
        textoDeDespues={COPY_REGISTRO_DE_COMIDAS.opcionSiguiente}
      />
    ) : null;
  const loQueEs = (
    <View>
      {nombre ? (
        <Texto clase="nombre" numberOfLines={2}>
          {nombre}
        </Texto>
      ) : null}
      {registro?.approximateQuantity ? (
        <Texto clase="nota" color="tenue">
          {registro.approximateQuantity}
        </Texto>
      ) : null}
      <View style={estilos.filaDelAporte}>
        <View style={estilos.crece}>
          {previa ? (
            <Aporte nutrientes={previa} />
          ) : registro?.consumed && kcalDe(registro.consumed) !== null ? (
            <Aporte nutrientes={registro.consumed} />
          ) : registro ? (
            <Texto clase="nota" color="tenue">
              {COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular}
            </Texto>
          ) : null}
        </View>
        {!registro && opciones.length > 1 ? (
          <Texto clase="nota" color="tenue" numberOfLines={1} style={{ flexShrink: 0 }} accessibilityLabel={TEXTOS_DE_HOY.opcionDelPlan(indice + 1, opciones.length)}>
            {TEXTOS_DE_HOY.opcionEnCorto(indice + 1, opciones.length)}
          </Texto>
        ) : null}
      </View>
      {registro ? null : <MarcaParaEvitar avisos={avisosDe(items.map((i) => i.name), evito)} />}
      {registro && !sinConfirmar && registro.kind === 'PLAN_OPTION' ? (
        <Texto clase="nota" color="tenue">
          {dicha !== null ? TEXTOS_DE_HOY.comiste(dicha) : registro.consumption?.status === 'REPORTED' ? TEXTOS_DE_HOY.porIngrediente : ''}
        </Texto>
      ) : null}
      {!registro && !opcion ? (
        <Texto clase="nota" color="tenue">
          {TC.sinOpciones}
        </Texto>
      ) : null}
      {sinConfirmar ? (
        <Texto clase="nota" color="tenue">
          {TEXTOS_DE_HOY.cuantoFue}
        </Texto>
      ) : null}
    </View>
  );
  const elCuanto = elegirCuanto ? (
      <View style={estilos.filaQueEnvuelve} ref={contable ? sector('nutricion:cuanto') : undefined} collapsable={false}>
        {contable ? <ElegirPorcion porcion={porcion} alCambiar={elegirPorcion} deshabilitado={ocupado} /> : null}
        <Boton texto={TEXTOS_DE_HOY.receta} etiqueta={`${TEXTOS_DE_HOY.receta}: ${nombre ?? ''}`} icono="receta" alTocar={() => setHoja('receta')} style={estilos.crece} />
      </View>
    ) : null;
  const elFallo =
    escritura.fallo && hoja === null ? (
      <Aviso titulo={escritura.fallo.texto} icono="aviso" senal>
        {escritura.fallo.reintentar ? <Boton texto={COPY.reintentar} alTocar={() => repetir.current?.()} ocupado={ocupado} /> : null}
      </Aviso>
    ) : null;
  const losBotones = (
    <View style={estilos.botones} ref={opcion && !registro ? sector('nutricion:registrar') : undefined} collapsable={false}>
      {elegirCuanto && opcion ? (
        <Boton
          texto={contable ? TEXTOS_DE_HOY.comi(porcion) : TC.comiLaPorcion}
          etiqueta={contable ? TEXTOS_DE_HOY.comiParaLeer(porcion, opcion.label, registro ? '' : textoDelCuando) : `${TC.comiLaPorcion}: ${opcion.label}`}
          tipo={paraDespues && !registro ? 'secundario' : 'principal'}
          alto="grande"
          icono="tilde"
          alTocar={() => void guardar(consumoDeLaPorcion(contable ? porcion : UNA_PORCION, items))}
          ocupado={ocupado}
        />
      ) : null}
      {registro && !sinConfirmar ? (
        sigue ? (
          <Boton texto={`Sigue: ${enMinuscula(sigue.nombre)}`} tipo="principal" alto="grande" icono="derecha" iconoAlFinal alTocar={() => abrir(sigue.clave)} />
        ) : !esHoy ? (
          <Boton texto="Volver a hoy" tipo="principal" alto="grande" alTocar={volverAHoy} />
        ) : (
          <Boton texto={COPY_REGISTRO_DE_COMIDAS.seguirConMiDia} tipo="principal" alto="grande" alTocar={() => ir({ nombre: 'inicio' })} />
        )
      ) : null}
      <View style={estilos.filaQueEnvuelve}>
        {!registro && opcion ? <Boton texto={TEXTOS_DE_HOY.noSeCuanto} alto="chico" pista={TC.sinCantidades} alTocar={() => void guardar({ status: 'UNCONFIRMED' })} deshabilitado={ocupado} style={estilos.crece} /> : null}
        {sinConfirmar && items.length > 0 ? <Boton texto={TEXTOS_DE_HOY.cadaIngrediente} alto="chico" alTocar={() => setHoja('ingredientes')} deshabilitado={ocupado} style={estilos.crece} /> : null}
        {!registro && comida ? (
          <Boton
            texto={COPY_REGISTRO_DE_COMIDAS.comiAlgoDiferente}
            alto="chico"
            alTocar={() => {
              recordarCuando(token, fecha, comida.mealId, { cuando, desde: plan.desde, conLaComida });
              ir({ nombre: 'comida-diferente', comidaId: comida.mealId, comida: comida.label, fecha, planId: plan.planId, diaTipoId: plan.diaTipoId });
            }}
            deshabilitado={ocupado}
            style={estilos.crece}
          />
        ) : null}
        {registro ? <Boton texto={registro.kind === 'DIFFERENT' ? TEXTOS_DE_HOY.verElRegistro : TC.corregir} etiqueta={registro.kind === 'DIFFERENT' ? undefined : COPY_REGISTRO_DE_COMIDAS.verOCorregir} alto="chico" alTocar={() => ir({ nombre: 'registro-nutricional', id: registro.recordId })} style={estilos.crece} /> : null}
        {registro ? <Boton texto="Deshacer" etiqueta={COPY_REGISTRO_DE_COMIDAS.deshacer} alto="chico" icono="deshacer" alTocar={() => deshacer.preguntar(registro)} deshabilitado={ocupado} style={estilos.crece} /> : null}
      </View>
    </View>
  );
  const lasBarras = <BarrasDelDia d={barras(previa)} cuando={esHoy ? 'hoy' : 'ese día'} conPrevia={previa !== null} />;
  const lasHojas = (
    <>
      <HojaDeCuando visible={hoja === 'cuando'} hoy={hoy} ahora={ahora} cuando={cuando} habitual={habitual} desde={plan.desde} conLaComida={conLaComida} alElegir={(c) => setElegido(c ? { clave: item.clave, cuando: c } : esHoy ? null : { clave: item.clave, cuando: { fecha: hoy, hora: ahora } })} alCerrar={() => setHoja(null)} />
      {opcion ? (
        <Hoja visible={hoja === 'receta'} titulo={opcion.label} alCerrar={() => setHoja(null)}>
          {contable && elegirCuanto ? (
            <View style={estilos.enLaHoja}>
              <ElegirPorcion porcion={porcion} alCambiar={elegirPorcion} />
            </View>
          ) : null}
          <LaReceta descripcion={opcion.recipe?.description} items={items} pasos={opcion.recipe?.steps ?? null} aporte={opcion.planned} porcion={contable ? (dicha ?? porcion) : UNA_PORCION} evito={evito} />
          {elegirCuanto && items.length > 0 ? <Boton texto="Cargar cada ingrediente" alTocar={() => setHoja('ingredientes')} /> : null}
        </Hoja>
      ) : null}
      {opcion && items.length > 0 ? (
        <Hoja visible={hoja === 'ingredientes'} titulo={COPY_REGISTRO_DE_COMIDAS.cuantoComiste} alCerrar={() => setHoja(null)}>
          <CadaIngrediente items={items} escrito={escrito} textoDeGuardar={registro ? COPY_REGISTRO_DE_COMIDAS.guardarCantidades : 'Comí esto'} ocupado={ocupado} fallo={escritura.fallo} alGuardar={(c) => void guardar(c)} />
        </Hoja>
      ) : null}
      {deshacer.hoja}
    </>
  );

  if (compu) {
    return (
      <View style={estilos.enLaCompu}>
        <View style={[estilos.comida, estilos.decidir]}>
          {laFrase}
          {loQueEs}
          {elCuanto}
          {elFallo}
          {losBotones}
          {lasBarras}
        </View>
        <View style={estilos.medio} onLayout={(e) => setAnchoDelMedio(Math.round(e.nativeEvent.layout.width))}>
          {columnas === 2 ? lasComidas(anchoDelMedio) : null}
          {elPlato}
        </View>
        {columnas === 3 ? <View style={estilos.lista}>{lasComidas(ANCHO_DE_LA_LISTA)}</View> : null}
        {lasHojas}
      </View>
    );
  }

  return (
    <View style={estilos.comida}>
      {laFrase}
      {elPlato}
      {loQueEs}
      {elCuanto}
      {elFallo}
      {losBotones}
      {lasBarras}
      {lasHojas}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.medio },
  comida: { gap: ESPACIO.medio },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  filaDelAporte: { flexDirection: 'row', alignItems: 'baseline', gap: ESPACIO.chico },
  filaQueEnvuelve: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.chico },
  crece: { flexGrow: 1, flexShrink: 1 },
  frase: { fontSize: 27, lineHeight: 34 },
  realce: { fontSize: 31, lineHeight: 34 },
  anotado: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.minimo },
  botones: { gap: ESPACIO.chico },
  enLaHoja: { alignItems: 'flex-start' },
  // En la computadora: lo que se decide, el plato y las comidas del día.
  enLaCompu: { flexDirection: 'row', alignItems: 'flex-start', gap: COMPU.margen },
  decidir: { width: 360 },
  medio: { flex: 1, minWidth: 0, gap: ESPACIO.medio },
  lista: { width: ANCHO_DE_LA_LISTA },
}));
