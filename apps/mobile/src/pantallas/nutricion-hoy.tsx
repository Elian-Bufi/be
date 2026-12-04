/**
 * Nutrición · Hoy (WP-NUTRICION-RECETAS §9; DL-121; encargo de Dirección del 2026-10-05, §3 y §4), sobre API-ING-01.
 *
 * - **La fecha civil es la de la API**, y las comidas son las del plan, en fichas, con lo registrado marcado
 *   (`comidas-de-hoy.ts`). Si el plan tiene varios días, la persona elige cuál es hoy: BE no elige en silencio (DL-049).
 *   La elección es la misma de Inicio y de «Plan».
 * - **Por comida, el carrusel de sus opciones** (`carrusel-de-opciones.ts`; DL-194, A32-01, que vuelve sobre los
 *   segmentos de AV2-21): se desliza con imán y también con flechas, con «Opción n de m» y los puntitos; cada tarjeta, a
 *   todo el ancho, sin la vecina asomando. Con una sola opción, sin controles.
 * - **La opción** (A32-02): la foto grande a todo el ancho (sin foto, la miniatura de reemplazo de 72 dp al lado del
 *   nombre: el plato en una caja con el tinte del tema), el nombre con «Ver detalle», la franja de macros con sus íconos
 *   (A32-04; de las porciones del plan, una estimación, no lo consumido) y «Comí esta opción». Elegir no registra.
 * - **«Comí esta opción»** registra con el comando único (`registro-de-comidas.tsx`), con las cantidades sin confirmar:
 *   lo previsto nunca se convierte en consumido. Un doble toque o un reintento no duplican.
 * - **Con la comida registrada**, en lugar del carrusel: «Almuerzo registrado», la opción con su foto, «Cantidades sin
 *   confirmar» cuando corresponde, «Completar cantidades», «Ver o corregir registro», «Deshacer registro» y «Seguir con mi
 *   día».
 * - **«Comí algo diferente»** va debajo del carrusel, con la fecha y la comida.
 * - La opción a la vista, la comida y la altura se recuerdan al ir al detalle y volver (`useSeleccionRecordada`; la altura
 *   de las raíces, en App.tsx).
 * - Una escritura denegada retira el contenido (B10-06:1145-1148), como en el resto de la APK.
 */
import { AyudaEnLaCabecera } from '../ayuda-en-la-cabecera';
import {
  COPY,
  COPY_ANTROPOMETRIA,
  COPY_NUTRICION,
  COPY_REGISTRO_DE_COMIDAS,
  CUANDO_EN_LA_APP,
  hoyDeNutricionDeEjemplo,
  textoDeComidaRegistrada,
  type HoyConOpcionesResponse,
  type OpcionConMacros,
  type RegistrarComidaRequest,
  type RegistroDeComida,
  type Resultado,
} from '@be/domain';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { api } from '../api';
import { anuncioDeLaOpcion, controlesDelCarrusel, desplazamientoDe, indiceDeLaOpcion, indiceDesdeDesplazamiento, indiceValido, medidasDelCarrusel, opcionesVistas, posicionDeLaOpcion, SEPARACION_ENTRE_TARJETAS } from '../carrusel-de-opciones';
import { intentoDeLaComida } from '../comando-de-registro';
import { anchoDeLaFichaDeComida, comidaPedidaOElegida, comidaQueSeMuestra, comidaRegistrada, desplazamientoDelRenglon, etiquetaDeLaComida, LETRA_DE_LA_FICHA, registroDeLaComida, RELLENO_DE_LA_FICHA, SEPARACION_DE_LAS_FICHAS } from '../comidas-de-hoy';
import { useDiaDeLaApi } from '../dia-de-la-api';
import { Ejemplo, useEjemplosVisibles } from '../ejemplo';
import { seMuestraElEjemplo, vacioDelPlan } from '../ejemplos-en-el-telefono';
import { Cargando, ErrorConReintento, SinActualizar } from '../estados';
import { hora } from '../formato';
import { Flecha, IconoDeCamara, IconoDePlato, IconoDeRegistrado, IconoSinRegistro } from '../iconos-de-nutricion';
import { ImagenDeMedio } from '../imagen-de-medio';
import { esIncierto, falloDe } from '../intento';
import { useLecturaRecordada, useSeleccionRecordada } from '../lecturas';
import { useMovimientoReducido } from '../movimiento-reducido';
import { useAccesoRetirado, useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { CajaInformativa, FilaQueAbre, FranjaDeMacros } from '../piezas-de-nutricion';
import { BarritasDelDia } from './barritas-del-dia';
import { ahoraEnElServidor, rectificarCantidades, registrarComida, useDeshacer } from '../registro-de-comidas';
import { AYUDA_DE_LA_COMIDA_DEL_PLAN } from '../pasos-de-las-ayudas';
import { TEXTOS_DE_LA_VUELTA } from '../textos-de-la-vuelta';
import { Aviso, Boton, COLOR, EstadoVacio, estilosPorTema, Insignia, Parrafo, Superficie } from '../ui';

export type HoyConOpciones = HoyConOpcionesResponse['data'];
type Comida = HoyConOpciones['meals'][number];
type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type AvisoDeHoy = { readonly tipo: 'exito' | 'error' | 'info'; readonly texto: string };

/**
 * «Hoy» con opciones (API-ING-01), con el día del plan elegido. La clave nombra el día civil de la API y el día del plan:
 * a la medianoche cambia y se vuelve a leer. La usan esta pestaña, el detalle de una opción y, desde DL-170 (AV2-13), las
 * comidas de Inicio: la misma lectura y la misma clave, así Inicio ve lo que se registró acá sin recargar.
 */
export function useLecturaDeHoyConOpciones(token: string, sesionPerdida: AlPerderLaSesion) {
  // El día del plan es la misma elección de Inicio y de «Plan» (API-NUT-14): se recuerda mientras dure la sesión.
  const [diaTipo, setDiaTipo] = useSeleccionRecordada<string | undefined>(token, 'hoy-nutricional:dia', undefined);
  const pedir = useCallback((): Promise<Resultado<HoyConOpcionesResponse>> => api.hoyConOpciones(token, diaTipo), [token, diaTipo]);
  const hoyDeLaApi = useDiaDeLaApi();
  const lectura = useLecturaRecordada(token, `hoy-con-opciones:${hoyDeLaApi}:${diaTipo ?? ''}`, pedir, sesionPerdida);
  return { ...lectura, setDiaTipo };
}

/** La lectura de «Hoy» para las pantallas de Nutrición, que reciben cómo salir si la sesión ya no sirve. */
export function useHoyConOpciones(token: string, salir: (m: Salida) => void) {
  const sesionPerdida = useSesionPerdida(salir);
  return { ...useLecturaDeHoyConOpciones(token, sesionPerdida), sesionPerdida };
}

export function HoyDeNutricion({
  token,
  salir,
  ir,
  subir,
  accion,
  comida,
  llevarA,
}: {
  token: string;
  salir: (m: Salida) => void;
  ir: Ir;
  /** Lleva la pantalla arriba, donde queda el aviso de una acción. */
  subir: () => void;
  /** Desde Inicio, «Registrar» abre Hoy en las comidas, o en la elección del día si hace falta (DL-117). */
  accion?: 'registrar';
  /** La comida de la ficha que se tocó en Inicio (AV2-14). */
  comida?: string;
  /** Lleva la pantalla a una altura medida desde el principio de esta pestaña. */
  llevarA?: (y: number) => void;
}) {
  const { r, cargar, sinActualizar, setDiaTipo, sesionPerdida } = useHoyConOpciones(token, salir);
  const { retirado, accesoRetirado } = useAccesoRetirado();
  // El aviso de una acción (deshacer, un plan que cambió) vive acá: sobrevive a que el día se vuelva a leer desde cero.
  const [aviso, setAviso] = useState<AvisoDeHoy | null>(null);
  const avisar = useCallback(
    (nuevo: AvisoDeHoy | null) => {
      setAviso(nuevo);
      if (nuevo) subir();
    },
    [subir],
  );

  // Una escritura denegada retira el contenido entero: queda el mismo estado neutral que con el acceso suspendido.
  if (retirado) {
    return (
      <Aviso tipo="info" titulo={COPY_NUTRICION.planNoDisponible}>
        <Boton texto={COPY_REGISTRO_DE_COMIDAS.irAVinculos} tipo="secundario" onPress={() => ir({ nombre: 'vinculos' })} />
      </Aviso>
    );
  }
  // Mientras la API confirma el acceso, la estructura sin valores.
  if (!r) return <Cargando forma="lista" />;
  // DL-115 · sin A3, «Hoy» no se lee: el aviso con el camino a Privacidad, no un error. Los registros siguen guardados.
  if (!r.ok && r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN') {
    return (
      <Aviso tipo="info" titulo={COPY_NUTRICION.hoyNecesitaA3}>
        <Boton texto={COPY_ANTROPOMETRIA.irAPrivacidad} tipo="secundario" onPress={() => ir({ nombre: 'privacidad' })} />
      </Aviso>
    );
  }
  if (!r.ok) return <ErrorConReintento sinConexion={r.tipo === 'RED'} onReintentar={() => void cargar()} />;
  return (
    <>
      <SinActualizar visible={sinActualizar} onReintentar={() => void cargar()} />
      {aviso ? <Aviso tipo={aviso.tipo} titulo={aviso.texto} /> : null}
      <DiaDeNutricion
        key={r.datos.data.date}
        hoy={r.datos.data}
        token={token}
        ir={ir}
        sesionPerdida={sesionPerdida}
        accesoRetirado={accesoRetirado}
        elegirDia={setDiaTipo}
        avisar={avisar}
        actualizar={(desdeCero) => void cargar(desdeCero ? { desdeCero: true } : undefined)}
        accion={accion}
        comidaPedida={comida}
        llevarA={llevarA}
      />
    </>
  );
}

function DiaDeNutricion({
  hoy,
  token,
  ir,
  sesionPerdida,
  accesoRetirado,
  elegirDia,
  avisar,
  actualizar,
  accion,
  comidaPedida,
  llevarA,
}: {
  hoy: HoyConOpciones;
  token: string;
  ir: Ir;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: AlPerderLaSesion;
  elegirDia: (dia: string | undefined) => void;
  avisar: (aviso: AvisoDeHoy | null) => void;
  actualizar: (desdeCero: boolean) => void;
  accion?: 'registrar';
  comidaPedida?: string;
  llevarA?: (y: number) => void;
}) {
  const [elegida, setElegida] = useSeleccionRecordada<string | null>(token, `nutricion:comida:${hoy.date}`, null);
  // AV2-14: la comida que se tocó en Inicio, una vez. Si está en el plan de hoy, pasa a ser la elegida (y queda recordada).
  const pedida = useRef(comidaPedida ?? null);
  const elegidaAhora = comidaPedidaOElegida(pedida.current, elegida, hoy.meals);
  useEffect(() => {
    if (pedida.current && elegidaAhora === pedida.current && elegida !== pedida.current) setElegida(pedida.current);
    pedida.current = null;
    // Solo al abrir: después, la persona elige.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Lo registrado en esta pantalla se muestra enseguida, con lo que respondió la API, mientras «Hoy» se vuelve a leer.
  // Cuando llega la lectura nueva, manda la API: lo de acá se olvida (si se deshizo en otro lado, no queda a la vista).
  const [recientes, setRecientes] = useState<Readonly<Record<string, RegistroDeComida>>>({});
  useEffect(() => {
    setRecientes({});
  }, [hoy]);
  const registros = [...Object.values(recientes), ...hoy.records];
  const comidaId = comidaQueSeMuestra(hoy.meals, registros, elegidaAhora);
  const comida = hoy.meals.find((m) => m.mealId === comidaId) ?? null;

  // El pedido de Inicio se atiende una vez, cuando aparece dónde se registra.
  const pedidoAtendido = useRef(accion !== 'registrar');
  const alUbicarLasComidas = (y: number) => {
    if (pedidoAtendido.current) return;
    pedidoAtendido.current = true;
    setTimeout(() => llevarA?.(y - 8), 0);
  };

  const alRegistrar = (mealId: string, registro: RegistroDeComida, nombre: string) => {
    setRecientes((r) => ({ ...r, [mealId]: registro }));
    setElegida(mealId);
    avisar(null);
    AccessibilityInfo.announceForAccessibility(textoDeComidaRegistrada(nombre));
    actualizar(false);
  };
  // Las porciones del plan confirmadas desde Hoy: el registro nuevo suma enseguida en las barritas, y se vuelve a leer.
  const alConfirmar = (mealId: string, registro: RegistroDeComida) => {
    setRecientes((r) => ({ ...r, [mealId]: registro }));
    actualizar(false);
  };
  const alDeshacer = (mealId: string) => {
    setRecientes((r) => Object.fromEntries(Object.entries(r).filter(([id]) => id !== mealId)));
    avisar({ tipo: 'exito', texto: COPY_REGISTRO_DE_COMIDAS.deshecho });
    actualizar(true);
  };

  const plan = hoy.plan;
  const visibles = useEjemplosVisibles();
  // La opción que se está mirando de la comida sin registrar: suma en claro en las barritas (vista previa).
  const [mirada, setMirada] = useState<OpcionConMacros | null>(null);
  const alMirar = useCallback((o: OpcionConMacros | null) => setMirada(o), []);
  const sinRegistro = comida !== null && !registroDeLaComida(comida, registros) && !comida.recordId;
  const vistaPrevia = sinRegistro && mirada && comida.options.some((o) => o.optionId === mirada.optionId) ? mirada.planned : null;
  return (
    <View>
      {/* Crítica de Dirección a la 0.36 (2026-12-04): sin la fecha («Viernes 4 de diciembre»): se entiende en Inicio y
          acá robaba lugar. La fecha civil sigue siendo la de la API. Arriba, las barritas del día. */}
      {plan && hoy.selectedDayTypeId ? <BarritasDelDia token={token} sesionPerdida={sesionPerdida} registros={registros} vistaPrevia={vistaPrevia} /> : null}
      {/* Vacía: qué va a aparecer acá y el siguiente paso (vuelta 2), no solo que no hay plan. */}
      {hoy.planState === 'NO_ACTIVE_PLAN' ? <EstadoVacio icono="nutricion" {...TEXTOS_DE_LA_VUELTA.vacios.nutricionSinPlan} accion={{ texto: TEXTOS_DE_LA_VUELTA.vacios.nutricionSinPlan.accion, onPress: () => ir({ nombre: 'vinculos' }) }} /> : null}
      {/* DL-211: debajo del vacío, cómo se va a ver el día con un plan. */}
      {seMuestraElEjemplo(vacioDelPlan(hoy.planState), visibles) ? <EjemploDeNutricionHoy hoy={hoy.date} /> : null}
      {hoy.planState === 'NOT_AVAILABLE' ? (
        <Aviso tipo="info" titulo={COPY_NUTRICION.planNoDisponible}>
          <Boton texto={COPY_REGISTRO_DE_COMIDAS.irAVinculos} tipo="secundario" onPress={() => ir({ nombre: 'vinculos' })} />
        </Aviso>
      ) : null}

      {plan && !hoy.selectedDayTypeId ? (
        <View onLayout={(e) => alUbicarLasComidas(e.nativeEvent.layout.y)}>
          <Text style={estilos.pregunta} accessibilityRole="header">
            {COPY_NUTRICION.elegiDiaTipo}
          </Text>
          {hoy.dayTypes.map((d) => (
            <Boton key={d.dayTypeId} texto={d.label} tipo="secundario" onPress={() => elegirDia(d.dayTypeId)} />
          ))}
        </View>
      ) : null}

      {plan && hoy.selectedDayTypeId ? (
        <View onLayout={(e) => alUbicarLasComidas(e.nativeEvent.layout.y)}>
          {hoy.dayTypes.length > 1 ? (
            <View style={estilos.diaDelPlan}>
              <Text style={estilos.textoDelDia}>{COPY_REGISTRO_DE_COMIDAS.diaDelPlan(hoy.dayTypes.find((d) => d.dayTypeId === hoy.selectedDayTypeId)?.label ?? '')}</Text>
              <Boton texto={COPY_REGISTRO_DE_COMIDAS.cambiarElDia} tipo="enlace" onPress={() => elegirDia(undefined)} />
            </View>
          ) : null}
          {hoy.meals.length === 0 ? <Parrafo tenue>{COPY_REGISTRO_DE_COMIDAS.sinComidas}</Parrafo> : null}
          {hoy.meals.length > 0 ? <FichasDeComidas comidas={hoy.meals} registros={registros} elegida={comidaId} alElegir={setElegida} /> : null}
          {/* Cómo se registra, en pasos y plegado debajo de las fichas (Dirección, 2026-12-01). */}
          {hoy.meals.length > 0 ? <AyudaEnLaCabecera titulo={AYUDA_DE_LA_COMIDA_DEL_PLAN.titulo} pasos={AYUDA_DE_LA_COMIDA_DEL_PLAN.pasos} /> : null}
          {comida ? (
            <ComidaDeHoy
              key={comida.mealId}
              hoy={hoy}
              planId={plan.planId}
              diaTipoId={hoy.selectedDayTypeId}
              comida={comida}
              registro={registroDeLaComida(comida, registros)}
              token={token}
              ir={ir}
              sesionPerdida={sesionPerdida}
              accesoRetirado={accesoRetirado}
              alRegistrar={(registro) => alRegistrar(comida.mealId, registro, comida.label)}
              alConfirmar={(registro) => alConfirmar(comida.mealId, registro)}
              alDeshacer={() => alDeshacer(comida.mealId)}
              alPlanCambio={() => {
                avisar({ tipo: 'info', texto: COPY_NUTRICION.planCambio });
                actualizar(false);
              }}
              alActualizar={() => actualizar(true)}
              alMirar={alMirar}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * DL-211 · el ejemplo de Nutrición hoy, sin plan: las cuatro comidas del plan de ejemplo en sus fichas de siempre, con el
 * desayuno y el almuerzo registrados, y debajo las opciones de la merienda, que son recetas del Recetario de BE.
 */
function EjemploDeNutricionHoy({ hoy }: { hoy: string }) {
  const { data } = hoyDeNutricionDeEjemplo(hoy);
  const merienda = data.meals.find((m) => m.recordId === null)!;
  return (
    <Ejemplo cuando={CUANDO_EN_LA_APP.nutricion}>
      <FichasDeComidas comidas={data.meals} registros={data.records} elegida={merienda.mealId} alElegir={() => undefined} />
      <Text style={estilos.pregunta}>{merienda.label}</Text>
      {merienda.options.map((o) => (
        <Parrafo key={o.optionId}>{`Opción ${o.order}: ${o.label}`}</Parrafo>
      ))}
    </Ejemplo>
  );
}

/** Las comidas del día, en fichas: la elegida, llena; la registrada, con su tilde. El lector dice cuál y si tiene registro. */
/**
 * Crítica de Dirección a la 0.36 (2026-12-04): las comidas en UN renglón, con fichas del mismo tamaño. Entran tres; si hay
 * más, la cuarta asoma y el renglón se desliza. Al elegir una (o al registrarla), el renglón se corre para dejar a la vista
 * la elegida y la siguiente. Antes iban en dos filas de dos, y con cinco comidas eran tres filas.
 */
function FichasDeComidas({ comidas, registros, elegida, alElegir }: { comidas: readonly Comida[]; registros: readonly RegistroDeComida[]; elegida: string | null; alElegir: (mealId: string) => void }) {
  const [ancho, setAncho] = useState(0);
  const movimientoReducido = useMovimientoReducido();
  const renglon = useRef<ScrollView>(null);
  const anchoDeFicha = ancho > 0 ? anchoDeLaFichaDeComida(ancho, comidas.length) : undefined;
  const indice = comidas.findIndex((c) => c.mealId === elegida);
  useEffect(() => {
    if (!anchoDeFicha || indice < 0) return;
    renglon.current?.scrollTo({ x: desplazamientoDelRenglon(indice, anchoDeFicha), animated: !movimientoReducido });
  }, [indice, anchoDeFicha, movimientoReducido]);
  return (
    <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} accessibilityRole="tablist" accessibilityLabel={COPY_REGISTRO_DE_COMIDAS.comidasDelDia}>
      <ScrollView ref={renglon} horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled contentContainerStyle={estilos.fichas}>
      {comidas.map((c) => {
        const registrada = comidaRegistrada(c, registros);
        const laElegida = c.mealId === elegida;
        return (
          <Pressable
            key={c.mealId}
            accessibilityRole="tab"
            accessibilityState={{ selected: laElegida }}
            accessibilityLabel={etiquetaDeLaComida(c.label, registrada)}
            onPress={() => alElegir(c.mealId)}
            style={({ pressed }) => [estilos.ficha, { width: anchoDeFicha }, laElegida && estilos.fichaElegida, pressed && estilos.presionada]}
          >
            <Text style={[estilos.textoDeFicha, laElegida && estilos.textoDeFichaElegida]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {c.label}
            </Text>
            {/* Lo registrado, con un tilde en la esquina: no le quita lugar al nombre. El lector lo dice en la etiqueta. */}
            {registrada ? (
              <View style={estilos.marcaDeFicha}>
                <IconoDeRegistrado color={COLOR.botonTexto} fondo={COLOR.acento} tamano={18} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
      </ScrollView>
    </View>
  );
}

function ComidaDeHoy({
  hoy,
  planId,
  diaTipoId,
  comida,
  registro,
  token,
  ir,
  sesionPerdida,
  accesoRetirado,
  alRegistrar,
  alConfirmar,
  alDeshacer,
  alPlanCambio,
  alActualizar,
  alMirar,
}: {
  hoy: HoyConOpciones;
  planId: string;
  diaTipoId: string;
  comida: Comida;
  registro: RegistroDeComida | null;
  token: string;
  ir: Ir;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: AlPerderLaSesion;
  alRegistrar: (registro: RegistroDeComida) => void;
  alConfirmar: (registro: RegistroDeComida) => void;
  alDeshacer: () => void;
  alPlanCambio: () => void;
  alActualizar: () => void;
  alMirar?: (opcion: OpcionConMacros | null) => void;
}) {
  if (registro || comida.recordId) {
    return (
      <ComidaRegistrada
        token={token}
        comida={comida}
        registro={registro}
        sesionPerdida={sesionPerdida}
        accesoRetirado={accesoRetirado}
        ir={ir}
        alDeshacer={alDeshacer}
        alActualizar={alActualizar}
        alConfirmar={alConfirmar}
      />
    );
  }
  return (
    <OpcionesDeLaComida
      fecha={hoy.date}
      planId={planId}
      diaTipoId={diaTipoId}
      comida={comida}
      token={token}
      ir={ir}
      sesionPerdida={sesionPerdida}
      accesoRetirado={accesoRetirado}
      alRegistrar={alRegistrar}
      alPlanCambio={alPlanCambio}
      alActualizar={alActualizar}
      alMirar={alMirar}
    />
  );
}

// ─── Sin registro: el carrusel ───────────────────────────────────────────────────────────────────

function OpcionesDeLaComida({
  fecha,
  planId,
  diaTipoId,
  comida,
  token,
  ir,
  sesionPerdida,
  accesoRetirado,
  alRegistrar,
  alPlanCambio,
  alActualizar,
  alMirar,
}: {
  fecha: string;
  planId: string;
  diaTipoId: string;
  comida: Comida;
  token: string;
  ir: Ir;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: AlPerderLaSesion;
  alRegistrar: (registro: RegistroDeComida) => void;
  alPlanCambio: () => void;
  alActualizar: () => void;
  alMirar?: (opcion: OpcionConMacros | null) => void;
}) {
  const [registrando, setRegistrando] = useState<string | null>(null);
  const [fallo, setFallo] = useState<{ readonly texto: string; readonly opcion: OpcionConMacros | null } | null>(null);
  // Una respuesta que llega después de irse de la pantalla no la toca: el comando conserva el intento.
  const montada = useRef(true);
  useEffect(
    () => () => {
      montada.current = false;
    },
    [],
  );

  async function comi(opcion: OpcionConMacros) {
    const cuerpo: RegistrarComidaRequest = {
      kind: 'PLAN_OPTION',
      activePlanId: planId,
      dayTypeId: diaTipoId,
      mealId: comida.mealId,
      optionId: opcion.optionId,
      occurredAt: ahoraEnElServidor(),
      // El registro rápido: la persona dijo qué opción comió, no cuánto. Lo previsto no pasa a consumido.
      consumption: { status: 'UNCONFIRMED' },
      observation: null,
    };
    setRegistrando(opcion.optionId);
    setFallo(null);
    const r = await registrarComida(token, intentoDeLaComida(token, fecha, comida.mealId), cuerpo);
    if (!montada.current) return;
    setRegistrando(null);
    if (sesionPerdida(r)) return;
    if (r.ok) return alRegistrar(r.datos.data);
    // 404 no revelador a una escritura: la pestaña entera retira el contenido.
    if (accesoRetirado(r)) return;
    if (esIncierto(r)) return setFallo({ texto: COPY_NUTRICION.noPudimosConfirmar, opcion });
    if (r.tipo === 'API' && r.codigo === 'EXECUTION_ALREADY_REGISTERED_INCOMPATIBLY') {
      setFallo({ texto: COPY_NUTRICION.yaRegistrada, opcion: null });
      return alActualizar();
    }
    if (r.tipo === 'API' && r.codigo === 'ACTIVE_PLAN_REQUIRED') return alPlanCambio();
    setFallo({ texto: falloDe(r).mensaje, opcion: null });
  }

  return (
    <View>
      <Superficie style={estilos.panel}>
        <View style={estilos.cabezaDeComida}>
          <Text style={estilos.nombreDeComida} accessibilityRole="header">
            {comida.label}
          </Text>
          <View style={estilos.estadoDeComida}>
            <IconoSinRegistro color={COLOR.tenue} />
            <Text style={estilos.textoDeEstado}>{COPY_REGISTRO_DE_COMIDAS.sinRegistro}</Text>
          </View>
        </View>
        {comida.options.length === 0 ? (
          <Parrafo tenue>{COPY_REGISTRO_DE_COMIDAS.sinOpciones}</Parrafo>
        ) : (
          <CarruselDeOpciones
            token={token}
            fecha={fecha}
            comida={comida}
            registrando={registrando}
            sesionPerdida={sesionPerdida}
            alVerDetalle={(o) => ir({ nombre: 'opcion-de-comida', id: o.optionId, comidaId: comida.mealId })}
            alComer={(o) => void comi(o)}
            alMirar={alMirar}
          />
        )}
        {fallo ? (
          <Aviso tipo="error" titulo={fallo.texto}>
            {fallo.opcion ? <Boton texto={COPY.reintentar} tipo="secundario" onPress={() => fallo.opcion && void comi(fallo.opcion)} ocupado={registrando !== null} /> : null}
          </Aviso>
        ) : null}
      </Superficie>
      <FilaQueAbre
        destacada
        texto={COPY_REGISTRO_DE_COMIDAS.comiAlgoDiferente}
        detalle={COPY_REGISTRO_DE_COMIDAS.agregarFotoODescribir}
        icono={<IconoDeCamara color={COLOR.acento} />}
        onPress={() => ir({ nombre: 'comida-diferente', comidaId: comida.mealId, comida: comida.label, fecha, planId, diaTipoId })}
      />
    </View>
  );
}

/** La proporción de la foto de una opción: a todo el ancho, como antes de AV2-21 (A32-02, con A32-D03). */
const PROPORCION_DE_LA_FOTO = 16 / 10;

/**
 * El carrusel de las opciones de una comida (DL-194, A32-01; la lógica, en `carrusel-de-opciones.ts`). Cada tarjeta ocupa
 * todo el ancho y se detiene entera con el imán (`snapToInterval`): la vecina no asoma (la queja del 2026-10-29). Arriba,
 * las flechas «Opción anterior» y «Opción siguiente», «Opción n de m» y los puntitos, para quien no descubre el gesto.
 * Cambiar de opción no registra. La opción a la vista se recuerda por su identidad, se anuncia «Opción n de m» al
 * cambiar y solo ella pide su imagen. Con una sola opción, ningún control y sin desplazar.
 */
function CarruselDeOpciones({
  token,
  fecha,
  comida,
  registrando,
  sesionPerdida,
  alVerDetalle,
  alComer,
  alMirar,
}: {
  token: string;
  fecha: string;
  comida: Comida;
  registrando: string | null;
  sesionPerdida: AlPerderLaSesion;
  alVerDetalle: (opcion: OpcionConMacros) => void;
  alComer: (opcion: OpcionConMacros) => void;
  alMirar?: (opcion: OpcionConMacros | null) => void;
}) {
  const opciones = comida.options;
  const total = opciones.length;
  const movimientoReducido = useMovimientoReducido();
  const [recordada, setRecordada] = useSeleccionRecordada<string | null>(token, `nutricion:opcion:${fecha}:${comida.mealId}`, null);
  const indice = indiceValido(indiceDeLaOpcion(opciones, recordada), total);
  const [ancho, setAncho] = useState(0);
  const lista = useRef<ScrollView>(null);
  const medidas = medidasDelCarrusel(ancho, total);
  // Solo la opción a la vista pide su imagen; la que ya estuvo a la vista la conserva (cada acceso queda en la API).
  const vistas = useRef<ReadonlySet<string>>(new Set());
  vistas.current = opcionesVistas(vistas.current, opciones[indice]?.optionId);
  // Donde empieza el carrusel: la opción recordada, sin animación. Se fija una vez, al medir.
  const inicio = useRef<number | null>(null);
  if (ancho > 0 && inicio.current === null) inicio.current = desplazamientoDe(indice, medidas.paso, total);
  const indiceActual = useRef(indice);
  indiceActual.current = indice;
  // La tarjeta que el carrusel muestra, o hacia la que va: la del gesto o la de la flecha. Si la opción cambia sin eso (el
  // plan se reordenó o sacó una opción), el carrusel se alinea con ella: el contador, la tarjeta que recorre el lector y la
  // imagen que se pide son siempre los de la tarjeta a la vista.
  const destino = useRef(indice);

  // La opción a la vista, para la vista previa de las barritas del día (crítica del 4/12).
  useEffect(() => {
    alMirar?.(opciones[indice] ?? null);
  }, [alMirar, opciones, indice]);

  const elegir = (i: number, desplazar: boolean) => {
    const j = indiceValido(i, total);
    destino.current = j;
    if (j !== indiceActual.current) {
      setRecordada(opciones[j]?.optionId ?? null);
      const anuncio = anuncioDeLaOpcion(j, total);
      if (anuncio) AccessibilityInfo.announceForAccessibility(anuncio);
    }
    if (desplazar) lista.current?.scrollTo({ x: desplazamientoDe(j, medidas.paso, total), animated: !movimientoReducido });
  };

  // Al medir (y si cambia el ancho), la tarjeta elegida queda alineada, sin animación.
  useEffect(() => {
    if (!(medidas.paso > 0)) return;
    destino.current = indiceActual.current;
    lista.current?.scrollTo({ x: desplazamientoDe(indiceActual.current, medidas.paso, total), animated: false });
  }, [medidas.paso, total]);

  // La opción cambió sin un gesto ni una flecha (el plan cambió de orden): la tarjeta a la vista pasa a ser la suya.
  useEffect(() => {
    if (!(medidas.paso > 0) || destino.current === indice) return;
    destino.current = indice;
    lista.current?.scrollTo({ x: desplazamientoDe(indice, medidas.paso, total), animated: false });
  }, [indice, medidas.paso, total]);

  // La opción cambia cuando el imán dejó una tarjeta entera a la vista: mientras se desliza, ni el contador ni el anuncio.
  const alDetenerse = (e: NativeSyntheticEvent<NativeScrollEvent>) => elegir(indiceDesdeDesplazamiento(e.nativeEvent.contentOffset.x, medidas.paso, total), false);

  if (total === 0) return null;
  return (
    <View>
      <View onLayout={(e) => setAncho(Math.floor(e.nativeEvent.layout.width))}>
        {ancho > 0 ? (
          <ScrollView
            ref={lista}
            horizontal
            accessibilityLabel={COPY_REGISTRO_DE_COMIDAS.opcionesDe(comida.label)}
            showsHorizontalScrollIndicator={false}
            scrollEnabled={total > 1}
            snapToInterval={total > 1 ? medidas.paso : undefined}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            nestedScrollEnabled
            contentOffset={{ x: inicio.current ?? 0, y: 0 }}
            onMomentumScrollEnd={alDetenerse}
          >
            {opciones.map((o, i) => {
              // Maqueta aprobada (2026-12-04): las flechas y los puntitos van sobre la foto de cada tarjeta, y «1 de 3» al
              // lado del nombre. Cada tarjeta lleva los de su lugar: en la primera, «Opción anterior» deshabilitada.
              const controles = controlesDelCarrusel(i, total);
              return (
                <View
                  key={o.optionId}
                  style={[estilos.lugarDeTarjeta, { width: medidas.anchoDeTarjeta, marginRight: i < total - 1 ? SEPARACION_ENTRE_TARJETAS : 0 }]}
                  // Solo la tarjeta a la vista la recorre el lector: las otras se alcanzan con las flechas.
                  importantForAccessibility={i === indice ? 'auto' : 'no-hide-descendants'}
                  accessibilityElementsHidden={i !== indice}
                >
                  <TarjetaDeOpcion
                    token={token}
                    opcion={o}
                    posicion={posicionDeLaOpcion(i, total)}
                    contador={controles.contador}
                    cargarImagen={vistas.current.has(o.optionId)}
                    sesionPerdida={sesionPerdida}
                    registrando={registrando === o.optionId}
                    otraRegistrando={registrando !== null && registrando !== o.optionId}
                    alVerDetalle={() => alVerDetalle(o)}
                    alComer={() => alComer(o)}
                  >
                    {controles.contador && controles.anterior && controles.siguiente ? (
                      <>
                        <View style={estilos.capaDeFlechas} pointerEvents="box-none">
                          <BotonDeFlecha hacia="izquierda" texto={controles.anterior.etiqueta} habilitado={controles.anterior.habilitada} onPress={() => elegir(i - 1, true)} />
                          <BotonDeFlecha hacia="derecha" texto={controles.siguiente.etiqueta} habilitado={controles.siguiente.habilitada} onPress={() => elegir(i + 1, true)} />
                        </View>
                        <View style={estilos.puntos} accessible={false} importantForAccessibility="no-hide-descendants">
                          {controles.puntos.map((lleno, k) => (
                            <View key={opciones[k]?.optionId ?? k} style={[estilos.punto, lleno && estilos.puntoElegido]} />
                          ))}
                        </View>
                      </>
                    ) : null}
                  </TarjetaDeOpcion>
                </View>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Una opción del carrusel (A32-02): la foto grande a todo el ancho, «como estaba antes», que TalkBack llama «Imagen de
 * referencia». Sin foto, la miniatura de reemplazo de 72 dp al lado del nombre (hallazgo 13 de la 0.26), no un marco
 * grande vacío: el «hueco enorme» del 2026-10-29 era eso. Debajo, el nombre con «Ver detalle» al lado, «Estimación del plan» en `tenue` (no se toca), los macros con
 * sus íconos y «Comí esta opción».
 */
function TarjetaDeOpcion({
  token,
  opcion,
  posicion,
  contador,
  cargarImagen,
  sesionPerdida,
  registrando,
  otraRegistrando,
  alVerDetalle,
  alComer,
  children,
}: {
  token: string;
  opcion: OpcionConMacros;
  /** «1 de 3» al lado del nombre, o `null` con una sola opción. */
  posicion: string | null;
  /** «Opción 1 de 3», lo que lee TalkBack en lugar de «1 de 3». */
  contador: string | null;
  cargarImagen: boolean;
  sesionPerdida: AlPerderLaSesion;
  registrando: boolean;
  otraRegistrando: boolean;
  alVerDetalle: () => void;
  alComer: () => void;
  /** Las flechas y los puntitos, que van sobre la foto. */
  children?: ReactNode;
}) {
  const mediaId = opcion.image?.mediaId ?? null;
  // Crítica de Dirección a la 0.36 (2026-12-04): el nombre arriba y la foto a todo el ancho de la tarjeta; «Ver detalle»
  // pasa a un botoncito sobre la foto, en la esquina de abajo a la derecha (antes se comía un tercio del renglón). Sin
  // foto, una caja del mismo tamaño con el plato: la tarjeta no cambia de forma. Con la maqueta aprobada, «1 de 3» va a la
  // derecha del nombre y las flechas y los puntitos, sobre la foto.
  return (
    <View style={estilos.opcion}>
      <View style={estilos.cabezaDeOpcion}>
        <Text style={estilos.nombreDeOpcion} numberOfLines={2}>
          {opcion.label}
        </Text>
        {posicion ? (
          <Text style={estilos.posicion} accessibilityLabel={contador ?? posicion}>
            {posicion}
          </Text>
        ) : null}
      </View>
      <View style={estilos.marcoDeLaFoto}>
        {mediaId ? (
          <ImagenDeMedio token={token} mediaId={mediaId} cargar={cargarImagen} sesionPerdida={sesionPerdida} rotulo={COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia} proporcion={PROPORCION_DE_LA_FOTO} rotuloVisible={false} liviana />
        ) : (
          <View style={estilos.fotoVacia} accessible={false} importantForAccessibility="no-hide-descendants">
            <IconoDePlato color={COLOR.azul} tamano={48} />
          </View>
        )}
        {children}
        <Pressable accessibilityRole="button" accessibilityLabel={`${COPY_REGISTRO_DE_COMIDAS.verDetalle}: ${opcion.label}`} onPress={alVerDetalle} hitSlop={6} style={({ pressed }) => [estilos.verDetalle, pressed && estilos.presionada]}>
          <Text style={estilos.textoVerDetalle}>{COPY_REGISTRO_DE_COMIDAS.verDetalle}</Text>
          <Flecha color={COLOR.acento} hacia="derecha" tamano={16} />
        </Pressable>
      </View>
      {/* Las tarjetas miden lo mismo: lo que sobra va antes de los macros, que quedan alineados abajo con el botón. */}
      <View style={estilos.empuje} />
      <Text style={estilos.estimacion}>{COPY_REGISTRO_DE_COMIDAS.estimacionDelPlan}</Text>
      <FranjaDeMacros nutrientes={opcion.planned} />
      <Boton texto={registrando ? COPY_REGISTRO_DE_COMIDAS.guardando : COPY_REGISTRO_DE_COMIDAS.comiEstaOpcion} onPress={alComer} ocupado={registrando} deshabilitado={otraRegistrando} />
    </View>
  );
}

/**
 * Una flecha del carrusel, sobre la foto (maqueta aprobada, 2026-12-04): 48 dp de toque, centrada a un costado, con un
 * círculo de 34 dp opaco que se lee sobre cualquier foto; con su nombre para el lector y deshabilitada en el extremo.
 */
function BotonDeFlecha({ hacia, texto, habilitado, onPress }: { hacia: 'izquierda' | 'derecha'; texto: string; habilitado: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: !habilitado }}
      disabled={!habilitado}
      onPress={onPress}
      style={({ pressed }) => [estilos.flecha, !habilitado && estilos.flechaDeshabilitada, pressed && estilos.presionada]}
    >
      <View style={estilos.circuloDeFlecha}>
        <Flecha color={habilitado ? COLOR.texto : COLOR.tenue} hacia={hacia} tamano={18} />
      </View>
    </Pressable>
  );
}

/** El lado de la miniatura de reemplazo de una opción sin foto, en dp (AV2-21). */
const TAMANO_DE_LA_MINIATURA = 72;

/**
 * La miniatura de una opción sin foto (hallazgo 13 de la 0.26): el plato en `azul` dentro de una caja con el tinte
 * `iconoFondo` del tema, como la caja del ícono de las tarjetas (AV2-T25), con el radio del marco de la foto. Es
 * decoración: el lector de pantalla no la recorre, y no dice «sin imagen» (el nombre de la opción alcanza).
 */
function MiniaturaSinFoto() {
  return (
    <View style={estilos.miniaturaSinFoto} accessible={false} importantForAccessibility="no-hide-descendants">
      <IconoDePlato color={COLOR.azul} tamano={36} />
    </View>
  );
}

// ─── Con registro ────────────────────────────────────────────────────────────────────────────────

/**
 * La comida registrada (maqueta aprobada, 2026-12-04): una tarjeta con «Merienda registrada · 16:08», el nombre y la foto
 * a todo el ancho. Los macros previstos no se muestran como consumidos.
 * - **Sin confirmar** (lo que deja «Comí esta opción»): «Cantidades sin confirmar. Así no suma a lo de hoy», y justo
 *   después «Comí las porciones del plan» con un toque (API-ING-05 con `PLAN_PORTIONS`, la rectificación que ya existe;
 *   respuesta 1 de la maqueta) e «Informar otra cantidad», que lleva a completar las cantidades por ingrediente.
 * - **Con lo consumido calculado**, sus macros, con el rótulo de que es lo que comió (una estimación).
 * - **Una comida diferente** dice «Macros sin calcular».
 */
function ComidaRegistrada({
  token,
  comida,
  registro,
  sesionPerdida,
  accesoRetirado,
  ir,
  alDeshacer,
  alActualizar,
  alConfirmar,
}: {
  token: string;
  comida: Comida;
  registro: RegistroDeComida | null;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: AlPerderLaSesion;
  ir: Ir;
  alDeshacer: () => void;
  alActualizar: () => void;
  /** Las porciones del plan quedaron confirmadas: el registro nuevo, para que sume enseguida. */
  alConfirmar: (registro: RegistroDeComida) => void;
}) {
  const deshacer = useDeshacer({ token, registro, sesionPerdida, alDeshacer, alActualizar });
  const [confirmando, setConfirmando] = useState(false);
  const [fallo, setFallo] = useState<{ readonly texto: string; readonly reintentar: boolean } | null>(null);
  const montada = useRef(true);
  useEffect(
    () => () => {
      montada.current = false;
    },
    [],
  );
  const deUnaOpcion = registro?.kind === 'PLAN_OPTION';
  const opcion = registro?.option ?? null;
  const fotoId = deUnaOpcion ? (opcion?.image?.mediaId ?? null) : (registro?.evidence[0]?.mediaId ?? null);
  // La opción muestra su imagen o el respaldo; una comida diferente sin foto no muestra un marco vacío.
  const conImagen = deUnaOpcion || fotoId !== null;
  const estado = registro?.consumption?.status ?? null;
  const registroId = registro?.recordId ?? comida.recordId;
  const titular = registro ? COPY_REGISTRO_DE_COMIDAS.registradaALas(comida.label, hora(registro.occurredAt)) : textoDeComidaRegistrada(comida.label);

  // «Comí las porciones del plan», con un toque: la misma rectificación que «Completar cantidades», con su propio intento.
  async function confirmarLasPorciones() {
    if (!registro) return;
    setConfirmando(true);
    setFallo(null);
    const r = await rectificarCantidades(token, registro, { consumption: { status: 'PLAN_PORTIONS' }, expectedVersion: registro.version });
    if (!montada.current) return;
    setConfirmando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      AccessibilityInfo.announceForAccessibility(COPY_REGISTRO_DE_COMIDAS.estadoDeCantidades.PLAN_PORTIONS);
      return alConfirmar(r.datos.data);
    }
    if (accesoRetirado(r)) return;
    if (esIncierto(r)) return setFallo({ texto: COPY_NUTRICION.noPudimosConfirmar, reintentar: true });
    const f = falloDe(r);
    setFallo({ texto: f.mensaje, reintentar: false });
    if (f.tipo === 'actualizar') alActualizar();
  }

  return (
    <View>
      <Superficie style={estilos.tarjetaRegistrada}>
        <View style={estilos.titular} accessible accessibilityRole="header" accessibilityLabel={titular}>
          <IconoDeRegistrado color={COLOR.botonTexto} fondo={COLOR.acento} tamano={22} />
          <Text style={estilos.textoDelTitular}>{titular}</Text>
        </View>
        {registro ? (
          <>
            <Text style={estilos.nombreRegistrado}>{deUnaOpcion ? (opcion?.label ?? comida.label) : COPY_REGISTRO_DE_COMIDAS.comisteAlgoDiferente}</Text>
            {!deUnaOpcion && registro.description ? <Text style={estilos.descripcion}>{registro.description}</Text> : null}
            {!deUnaOpcion && registro.approximateQuantity ? (
              <Text style={estilos.cantidadInformada}>{`${COPY_REGISTRO_DE_COMIDAS.cantidadAproximadaInformada}: ${registro.approximateQuantity}`}</Text>
            ) : null}
            {conImagen ? (
              <ImagenDeMedio
                token={token}
                mediaId={fotoId}
                sesionPerdida={sesionPerdida}
                rotulo={deUnaOpcion ? COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia : COPY_REGISTRO_DE_COMIDAS.tuFoto}
                proporcion={2}
                rotuloVisible={false}
                liviana
              />
            ) : null}
            {deUnaOpcion && estado === 'UNCONFIRMED' && opcion ? (
              <>
                <CajaInformativa titulo={COPY_REGISTRO_DE_COMIDAS.cantidadesSinConfirmar} texto={COPY_REGISTRO_DE_COMIDAS.asiNoSuma} />
                <Boton
                  texto={confirmando ? COPY_REGISTRO_DE_COMIDAS.guardando : fallo?.reintentar ? COPY.reintentar : COPY_REGISTRO_DE_COMIDAS.comiLasPorcionesDelPlan}
                  onPress={() => void confirmarLasPorciones()}
                  ocupado={confirmando}
                />
                <Boton
                  texto={COPY_REGISTRO_DE_COMIDAS.informarOtraCantidad}
                  tipo="secundario"
                  deshabilitado={confirmando}
                  onPress={() => ir({ nombre: 'opcion-de-comida', id: opcion.optionId, comidaId: comida.mealId, registroId: registro.recordId })}
                />
                {fallo ? <Aviso tipo="error" titulo={fallo.texto} /> : null}
              </>
            ) : null}
            {registro.consumed ? (
              <>
                <Text style={estilos.estimacion}>{COPY_REGISTRO_DE_COMIDAS.estimacionDeLoQueComiste}</Text>
                <FranjaDeMacros nutrientes={registro.consumed} />
              </>
            ) : null}
            {!registro.consumed && (!deUnaOpcion || estado !== 'UNCONFIRMED') ? <CajaInformativa titulo={COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular} /> : null}
          </>
        ) : null}
      </Superficie>
      {registroId ? <FilaQueAbre texto={COPY_REGISTRO_DE_COMIDAS.verOCorregir} onPress={() => ir({ nombre: 'registro-nutricional', id: registroId })} /> : null}
      {registro ? <Boton texto={COPY_REGISTRO_DE_COMIDAS.deshacer} tipo="enlace" icono="deshacer" onPress={deshacer.abrir} /> : null}
      <View style={estilos.separador} />
      <FilaQueAbre texto={COPY_REGISTRO_DE_COMIDAS.seguirConMiDia} onPress={() => ir({ nombre: 'inicio' })} />
      {deshacer.dialogo}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  // La fecha con el calendario al lado (PA-06): el margen va en la fila.
  pregunta: { fontSize: 16, fontWeight: '700', color: COLOR.texto, marginTop: 4 },
  diaDelPlan: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
  textoDelDia: { fontSize: 15, lineHeight: 21, color: COLOR.tenue },
  // El margen de arriba deja lugar al tilde de la esquina.
  // El tilde de una ficha registrada sale 7 dp por arriba y por la derecha: el renglón deja ese lugar para no recortarlo.
  fichas: { flexDirection: 'row', gap: SEPARACION_DE_LAS_FICHAS, paddingTop: 8, paddingRight: 8, marginBottom: 8 },
  ficha: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: RELLENO_DE_LA_FICHA / 2,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOR.borde,
    backgroundColor: COLOR.superficie,
  },
  fichaElegida: { backgroundColor: COLOR.botonFondo, borderColor: COLOR.botonFondo },
  textoDeFicha: { fontSize: LETRA_DE_LA_FICHA, lineHeight: 19, fontWeight: '700', color: COLOR.texto, textAlign: 'center' },
  textoDeFichaElegida: { color: COLOR.botonTexto, fontWeight: '800' },
  // Sobre la esquina, con un aro del color del fondo que la separa de la ficha.
  marcaDeFicha: { position: 'absolute', top: -7, right: -7, borderRadius: 11, borderWidth: 2, borderColor: COLOR.fondo, backgroundColor: COLOR.fondo },
  presionada: { opacity: 0.8 },
  panel: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 16, padding: 10, marginTop: 6 },
  cabezaDeComida: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, marginBottom: 8, paddingHorizontal: 4 },
  nombreDeComida: { fontSize: 19, lineHeight: 25, fontWeight: '800', color: COLOR.texto },
  estadoDeComida: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoDeEstado: { fontSize: 14, lineHeight: 19, color: COLOR.tenue },
  // Maqueta aprobada (2026-12-04): las flechas, sobre la foto, a los costados y a media altura (48 dp de toque, con un
  // círculo opaco de 34 que se lee sobre cualquier foto); los puntitos, en una pastilla abajo a la izquierda.
  capaDeFlechas: { position: 'absolute', left: 2, right: 2, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flecha: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  circuloDeFlecha: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.superficie, borderWidth: 1, borderColor: COLOR.borde },
  flechaDeshabilitada: { opacity: 0.45 },
  puntos: { position: 'absolute', left: 12, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 999, backgroundColor: COLOR.superficie },
  punto: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLOR.bordeControl },
  puntoElegido: { width: 16, backgroundColor: COLOR.acento },
  cabezaDeOpcion: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 4, marginBottom: 8 },
  posicion: { fontSize: 13, lineHeight: 24, color: COLOR.tenue, fontVariant: ['tabular-nums'] },
  // Cada tarjeta, a todo el ancho y del alto de la más alta: lo que sobra va antes de los macros (`empuje`).
  lugarDeTarjeta: { alignSelf: 'stretch' },
  // La opción va directo en la tarjeta de la comida (AV2-21): sin otra tarjeta adentro.
  opcion: { flex: 1, paddingHorizontal: 4 },
  empuje: { flexGrow: 1 },
  // Del radio del marco de la foto (`imagen-de-medio.tsx`), con el tinte de la caja del ícono.
  miniaturaSinFoto: { width: TAMANO_DE_LA_MINIATURA, height: TAMANO_DE_LA_MINIATURA, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.iconoFondo },
  nombreDeOpcion: { flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLOR.texto },
  // La foto (o su caja del mismo tamaño) a todo el ancho, con «Ver detalle» encima, abajo a la derecha.
  marcoDeLaFoto: { alignSelf: 'stretch' },
  fotoVacia: { alignSelf: 'stretch', aspectRatio: PROPORCION_DE_LA_FOTO, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.iconoFondo },
  // «Estimación del plan» no se toca: en `tenue`, no en el cian de lo que se toca (AV2-21).
  estimacion: { fontSize: 12.5, lineHeight: 17, fontWeight: '600', color: COLOR.tenue, marginTop: 8 },
  // «Ver detalle», una pastilla chica sobre la foto: el área táctil llega a 48 dp con `hitSlop`.
  verDetalle: { position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 36, paddingLeft: 12, paddingRight: 8, borderRadius: 18, backgroundColor: COLOR.superficie, borderWidth: 1, borderColor: COLOR.borde },
  textoVerDetalle: { fontSize: 13.5, lineHeight: 18, fontWeight: '700', color: COLOR.acento },
  // La comida registrada, en una tarjeta (maqueta aprobada): el renglón «Merienda registrada · 16:08», el nombre y la foto.
  titular: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textoDelTitular: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '700', color: COLOR.texto },
  tarjetaRegistrada: { gap: 10, borderWidth: 1, borderColor: COLOR.borde, borderRadius: 16, padding: 14, marginTop: 6 },
  nombreRegistrado: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLOR.texto },
  cantidadInformada: { fontSize: 15, lineHeight: 21, color: COLOR.tenue },
  descripcion: { fontSize: 16, lineHeight: 22, color: COLOR.texto },
  separador: { height: 1, backgroundColor: COLOR.borde, marginVertical: 6 },
}));
