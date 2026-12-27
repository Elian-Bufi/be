/**
 * APK · Nutrición del asesorado (docs/paquetes/WP-04.md §5; B10-05 NUT-08 a NUT-11; WP-NUTRICION-RECETAS §9).
 *
 * Desde WP-NUTRICION-RECETAS, la raíz de Nutrición tiene tres pestañas, que conservan su función:
 * - **Hoy** (`nutricion-hoy.tsx`, API-ING-01): las comidas del plan, el carrusel de opciones y el registro.
 * - **Plan**: el plan vigente con su objetivo y todos sus días (API-NUT-14), como antes. Muestra exactamente la
 *   instantánea vigente, nunca un borrador ni el catálogo actual (REG-06-105).
 * - **Registros** (API-ING-04): todos los registros, agrupados por día, con el estado de sus cantidades, sus fotos y lo
 *   deshecho marcado. El detalle (API-ING-03) muestra la opción, lo informado, la estimación de lo consumido cuando se
 *   puede calcular, las fotos y la estimación del profesional de una comida descrita (API-NUT-16), y deja completar,
 *   corregir o deshacer.
 * «Plan actual» y «Registros» siguen siendo pantallas propias desde Inicio y desde el menú.
 *
 * Sin puntajes, porcentajes ni juicios (REG-06-125). Un registro dice «Registrado», nunca «Cumplido» (B05:836-846).
 * Si el consentimiento o la A3 están revocados, el plan no está disponible (UC-P12 E06).
 * Toda cantidad se muestra con `cantidad`/`numero` y todo nutriente con `nutrienteParaMostrar` (`@be/domain`), con la
 * coma del país. La pestaña elegida se recuerda mientras dure la sesión.
 */
import {
  cantidad,
  COPY_EVIDENCIA_VISUAL,
  COPY_NUTRICION,
  COPY_REGISTRO_DE_COMIDAS,
  COPY_REVISIONES_PROPIAS,
  ETIQUETA_DE_PREPARACION,
  ETIQUETA_DE_UNIDAD,
  numero,
  type HoyConOpcionesResponse,
  type HoyResponse,
  type Ingesta,
  type Nutrientes,
  type RegistroDeComida,
  type Resultado,
} from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../api';
import { barritasDelDia, objetivoDelDia, type ObjetivoDelDia } from '../barritas-del-dia';
import { accesibilidadDelDesplegable } from '../desplegable';
import { useDiaDeLaApi } from '../dia-de-la-api';
import { Cargando, ErrorConReintento, EstadoDeCarga, VerMas } from '../estados';
import { useBorrarFoto } from '../evidencia-visual';
import { dia, diaDeLaSemana, fecha, fechaCivil, fechaCivilDeUnInstante, hora } from '../formato';
import { celdasDeLaFranja, ICONO_DEL_NUTRIENTE } from '../franja-de-macros';
import { CajaDelIcono, Icono } from '../icono';
import { Flecha, IconoDeCamara, IconoDePlato, IconoSinRegistro } from '../iconos-de-nutricion';
import { ImagenDeMedio } from '../imagen-de-medio';
import { falloDe } from '../intento';
import { memoria, useLecturaRecordada, useSeleccionRecordada } from '../lecturas';
import { useAlPedirHoy, VISTA_RECORDADA, volverAHoy, type DondeSeVe } from '../volver-a-hoy';
import { useListaPaginada } from '../lista';
import { useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { CajaInformativa, FilaQueAbre, FranjaDeMacros, LineaDeFibra } from '../piezas-de-nutricion';
import { autorDelPlan, opcionesDelPlan, type OpcionDelPlan } from '../plan-de-nutricion';
import { useDeshacer } from '../registro-de-comidas';
import { comidasQueFaltan, correrDias, etiquetaDelRegistro, kcalDelRegistro, miniaturaDelRegistro, tramosDeLaLista } from '../registros-por-dia';
import { TEXTOS_DE_LA_VUELTA } from '../textos-de-la-vuelta';
import { Aviso, Boton, COLOR, Dato, EstadoVacio, estilosPorTema, Insignia, Parrafo, Pestanas, Seccion, Segmentos, Superficie, Titulo, TituloSoloEnLaCabecera } from '../ui';
import { REVISIONES_EN_LA_APP } from '../revisiones-en-la-app';
import { GuiaDeLaPrimeraVez } from '../guia-en-la-pantalla';
import { GUIA_DE_NUTRICION_HOY } from '../guias-de-nutricion-e-inicio';
import { TEXTOS_DE_LAS_BARRITAS, VistaDeLasBarritas } from './barritas-del-dia';
import { HoyDeNutricion, useLecturaDeHoyConOpciones } from './nutricion-hoy';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

// ─── La raíz: Hoy · Plan · Registros ────────────────────────────────────────────────────────────

type VistaDeNutricion = 'HOY' | 'PLAN' | 'REGISTROS';
const VISTAS: readonly { readonly valor: VistaDeNutricion; readonly texto: string }[] = [
  { valor: 'HOY', texto: COPY_REGISTRO_DE_COMIDAS.hoy },
  { valor: 'PLAN', texto: COPY_REGISTRO_DE_COMIDAS.plan },
  { valor: 'REGISTROS', texto: COPY_REGISTRO_DE_COMIDAS.registros },
];

export function PantallaDeHoy({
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
  subir: () => void;
  /** Desde Inicio, «Registrar» abre Hoy en las comidas, o en la elección del día si hace falta (DL-117). */
  accion?: 'registrar';
  /** La comida de la ficha que se tocó en Inicio (DL-170, AV2-14): Hoy abre en esa comida. */
  comida?: string;
  /** Lleva la pantalla a una altura, medida desde el principio del contenido. */
  llevarA?: (y: number) => void;
}) {
  const [vista, setVista] = useSeleccionRecordada<VistaDeNutricion>(token, VISTA_RECORDADA.nutricion, 'HOY');
  // 12/12 (Elián): tocar otra vez «Nutrición» en la barra vuelve a Hoy, arriba de todo.
  useAlPedirHoy(
    'nutricion',
    useCallback(() => {
      setVista('HOY');
      llevarA?.(0);
    }, [setVista, llevarA]),
  );
  // El pedido de Inicio abre Hoy una vez, en la comida que se tocó; después, las pestañas mandan.
  const pedido = useRef(accion);
  const comidaPedida = useRef(comida);
  useEffect(() => {
    if (pedido.current === 'registrar') setVista('HOY');
  }, [setVista]);
  const visible: VistaDeNutricion = pedido.current === 'registrar' ? 'HOY' : vista;
  const yDeLaPantalla = useRef(0);
  const yDeLaVista = useRef(0);
  return (
    <View onLayout={(e) => (yDeLaPantalla.current = e.nativeEvent.layout.y)}>
      {/* DL-194 (A32-03): el título, solo en la cabecera; sin desplazar se ven la opción, sus macros y la comida diferente. */}
      <TituloSoloEnLaCabecera>{COPY_NUTRICION.pestana}</TituloSoloEnLaCabecera>
      {/* Crítica de Dirección a la 0.36 (2026-12-04): sin el renglón «Al día, 12:25» y con las pestañas finas, como en
          Entrenamiento. */}
      <Pestanas
        etiqueta={COPY_REGISTRO_DE_COMIDAS.queVer}
        opciones={VISTAS}
        valor={visible}
        fina
        alElegir={(v) => {
          pedido.current = undefined;
          comidaPedida.current = undefined;
          setVista(v);
        }}
      />
      {/* La guía de la primera vez de Hoy (maqueta del 2026-12-03): un ejemplo y sus pasos, una sola vez. */}
      {visible === 'HOY' ? <GuiaDeLaPrimeraVez guia={GUIA_DE_NUTRICION_HOY} /> : null}
      <View onLayout={(e) => (yDeLaVista.current = e.nativeEvent.layout.y)}>
        {visible === 'HOY' ? (
          <HoyDeNutricion token={token} salir={salir} ir={ir} subir={subir} accion={pedido.current} comida={comidaPedida.current} llevarA={(y) => llevarA?.(yDeLaPantalla.current + yDeLaVista.current + y)} />
        ) : null}
        {visible === 'PLAN' ? <ContenidoDelPlan token={token} salir={salir} ir={ir} /> : null}
        {visible === 'REGISTROS' ? <ListaDeRegistros token={token} salir={salir} ir={ir} hoy={{ en: 'pestana', elegir: setVista }} /> : null}
      </View>
    </View>
  );
}

// ─── Plan actual ─────────────────────────────────────────────────────────────────────────────────

/** Carga «Hoy» (API-NUT-14) con el día tipo elegido: la misma lectura y la misma clave que la tarjeta de Inicio. */
function useHoy(token: string, salir: (m: Salida) => void) {
  const sesionPerdida = useSesionPerdida(salir);
  // El día del plan elegido se recuerda al volver a la zona, mientras dure la sesión.
  const [diaTipo, setDiaTipo] = useSeleccionRecordada<string | undefined>(token, 'hoy-nutricional:dia', undefined);
  const pedir = useCallback((): Promise<Resultado<HoyResponse>> => api.hoyNutricional(token, diaTipo), [token, diaTipo]);
  // Al entrar se verifica antes de mostrar (src/ciclo-de-lectura.ts). La clave nombra el día civil (en la zona con la que
  // la API resuelve «hoy») y el día del plan elegido. A la medianoche cambia, y se vuelve a leer.
  const hoyDeLaApi = useDiaDeLaApi();
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, `hoy-nutricional:${hoyDeLaApi}:${diaTipo ?? ''}`, pedir, sesionPerdida);
  return { r, cargar, sinActualizar, setDiaTipo, sesionPerdida };
}

export function PantallaDePlanActual({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir; /** De la lista de compras, que es de la versión nueva. */ identidadId?: string; compras?: boolean }) {
  return (
    <View>
      <Titulo>{COPY_NUTRICION.planActual}</Titulo>
      <ContenidoDelPlan token={token} salir={salir} ir={ir} />
      {/* REV-A (DL-134): las revisiones de tu profesional, completas, si se ven en la app (revisiones-en-la-app.ts). */}
      {REVISIONES_EN_LA_APP ? <Boton texto={COPY_REVISIONES_PROPIAS.entrada} tipo="secundario" onPress={() => ir({ nombre: 'revisiones', area: 'NUTRICION' })} /> : null}
    </View>
  );
}

/**
 * El plan vigente (API-NUT-14), con la maqueta aprobada de Nutrición (2026-12-04): un renglón chico con de quién es, desde
 * cuándo y cuántas comidas; «Lo indicado por día» en cuatro casillas con su ícono; con más de un tipo de día, el selector;
 * y una tarjeta por comida, con un renglón por opción (`plan-de-nutricion.ts`).
 */
function ContenidoDelPlan({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  const { r, cargar, sesionPerdida } = useHoy(token, salir);
  if (!r) return <Cargando forma="lista" />;
  if (!r.ok) return <ErrorConReintento sinConexion={r.tipo === 'RED'} onReintentar={() => void cargar()} />;
  const datos = r.datos.data;
  const plan = datos.activePlan;
  if (!plan) return <Aviso tipo="info" titulo={datos.planState === 'NOT_AVAILABLE' ? COPY_NUTRICION.planNoDisponible : COPY_NUTRICION.sinPlanAsesorado} />;
  return <PlanVigente token={token} plan={plan} zona={datos.timeZone} diaDeHoy={datos.selectedDayTypeId} sesionPerdida={sesionPerdida} ir={ir} />;
}

type PlanDeNut14 = NonNullable<HoyResponse['data']['activePlan']>;

function PlanVigente({ token, plan, zona, diaDeHoy, sesionPerdida, ir }: { token: string; plan: PlanDeNut14; zona: string; diaDeHoy: string | null; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const tipos = [...plan.dayTypes].sort((a, b) => a.order - b.order);
  // El tipo de día que se mira: se elige acá y no cambia el de Hoy. Al abrir, el de hoy si ya se eligió.
  const [elegido, setElegido] = useSeleccionRecordada<string | null>(token, 'nutricion:plan:dia', null);
  const visto = tipos.find((d) => d.dayTypeId === elegido) ?? tipos.find((d) => d.dayTypeId === diaDeHoy) ?? tipos[0] ?? null;
  // De quién es el plan: la misma lectura de los vínculos que Perfil (la misma clave).
  const vinculos = useLecturaRecordada(token, 'perfil-vinculos', useCallback(() => api.consultarVinculos(token), [token]), sesionPerdida);
  const autor = autorDelPlan(vinculos.r?.ok ? vinculos.r.datos.data : null);
  // La foto, los macros y la receta de cada opción: «Hoy con opciones» (API-ING-01) para el tipo de día que se mira.
  const hoyDeLaApi = useDiaDeLaApi();
  const diaTipoId = visto?.dayTypeId;
  const pedirOpciones = useCallback((): Promise<Resultado<HoyConOpcionesResponse>> => api.hoyConOpciones(token, diaTipoId), [token, diaTipoId]);
  const conOpciones = useLecturaRecordada(token, `hoy-con-opciones:${hoyDeLaApi}:${diaTipoId ?? ''}`, pedirOpciones, sesionPerdida);
  const ing01 = conOpciones.r?.ok ? conOpciones.r.datos.data : null;
  const [abierta, setAbierta] = useState<string | null>(null);
  const renglon = COPY_REGISTRO_DE_COMIDAS.renglonDelPlan({ autor, desde: dia(plan.activatedAt, zona), comidas: visto?.meals.length ?? null, dias: tipos.length });
  return (
    <View>
      <Text style={s.renglonDelPlan}>{renglon}</Text>
      {tipos.length > 1 && visto ? (
        <Segmentos etiqueta={COPY_REGISTRO_DE_COMIDAS.tiposDeDia} opciones={tipos.map((d) => ({ valor: d.dayTypeId, texto: d.label }))} valor={visto.dayTypeId} alElegir={setElegido} compactos />
      ) : null}
      <LoIndicadoPorDia objetivo={plan.objective} />
      {visto?.meals.length === 0 ? <Parrafo tenue>{COPY_REGISTRO_DE_COMIDAS.sinComidas}</Parrafo> : null}
      {visto
        ? [...visto.meals]
            .sort((a, b) => a.order - b.order)
            .map((m) => (
              <ComidaDelPlan
                key={m.mealId}
                token={token}
                comida={m}
                opciones={opcionesDelPlan(m, plan, ing01)}
                abierta={abierta}
                alAbrir={(id) => setAbierta((a) => (a === id ? null : id))}
                // El detalle de una opción lee el día de Hoy: el enlace va solo si se mira ese mismo tipo de día.
                verReceta={visto.dayTypeId === diaDeHoy ? (optionId) => ir({ nombre: 'opcion-de-comida', id: optionId, comidaId: m.mealId }) : null}
                sesionPerdida={sesionPerdida}
              />
            ))
        : null}
    </View>
  );
}

const MACROS_DEL_OBJETIVO = [
  { nutriente: 'energyKcal', macro: null, nombre: 'Energía' },
  { nutriente: 'proteinG', macro: 'protein', nombre: 'Proteínas' },
  { nutriente: 'carbohydrateG', macro: 'carbohydrate', nombre: 'Carbohidratos' },
  { nutriente: 'fatG', macro: 'fat', nombre: 'Grasas' },
] as const;

/**
 * «Lo indicado por día» en cuatro casillas de 2 × 2, cada una con su ícono, su número y su nombre entero. Un macro que el
 * profesional indicó como parte de la energía no se convierte a gramos: la casilla lo dice, sin número.
 */
function LoIndicadoPorDia({ objetivo }: { objetivo: PlanDeNut14['objective'] }) {
  return (
    <Superficie style={s.tarjeta}>
      <Text style={s.tituloDeTarjeta} accessibilityRole="header">
        {COPY_REGISTRO_DE_COMIDAS.loIndicadoPorDia}
      </Text>
      <View style={s.casillas}>
        {[MACROS_DEL_OBJETIVO.slice(0, 2), MACROS_DEL_OBJETIVO.slice(2)].map((par, fila) => (
          <View key={fila} style={s.filaDeCasillas}>
            {par.map((m) => {
              const valor = m.macro === null ? { value: objetivo.estimatedEnergyRequirement.value, unit: 'g/day' as const } : objetivo.macronutrientDistribution[m.macro];
              const unidad = m.macro === null ? 'kcal' : 'g';
              const enGramos = valor.unit === 'g/day';
              const paraLeer = enGramos ? `${m.nombre}: ${cantidad(valor.value, unidad)} por día` : `${m.nombre}: ${PARTE_DE_LA_ENERGIA}`;
              return (
                <View key={m.nutriente} style={s.casilla} accessible accessibilityLabel={paraLeer}>
                  <CajaDelIcono>
                    <Icono nombre={ICONO_DEL_NUTRIENTE[m.nutriente]} tamano={18} tono="azul" />
                  </CajaDelIcono>
                  <View style={s.textosDeCasilla}>
                    {enGramos ? (
                      <Text style={s.valorDeCasilla}>
                        {numero(Math.round(valor.value), 0)}
                        <Text style={s.unidadDeCasilla}>{` ${unidad}`}</Text>
                      </Text>
                    ) : (
                      <Text style={s.parteDeLaEnergia}>{PARTE_DE_LA_ENERGIA}</Text>
                    )}
                    <Text style={s.nombreDeCasilla}>{m.nombre}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
      {objetivo.mealDistribution ? <Parrafo tenue>{objetivo.mealDistribution}</Parrafo> : null}
    </Superficie>
  );
}

const PARTE_DE_LA_ENERGIA = 'Parte de la energía';

/** Una comida del plan: su nombre, cuántas opciones tiene y un renglón por opción. */
function ComidaDelPlan({
  token,
  comida,
  opciones,
  abierta,
  alAbrir,
  verReceta,
  sesionPerdida,
}: {
  token: string;
  comida: { readonly mealId: string; readonly label: string };
  opciones: readonly OpcionDelPlan<Nutrientes>[];
  abierta: string | null;
  alAbrir: (optionId: string) => void;
  verReceta: ((optionId: string) => void) | null;
  sesionPerdida: AlPerderLaSesion;
}) {
  return (
    <Superficie style={[s.tarjeta, s.tarjetaDeComida]}>
      <View style={s.cabezaDeComida}>
        <Text style={s.nombreDeComida} accessibilityRole="header">
          {comida.label}
        </Text>
        <Text style={s.cuantas}>{COPY_REGISTRO_DE_COMIDAS.opciones(opciones.length)}</Text>
      </View>
      {opciones.map((o) => (
        <OpcionDelPlanEnRenglon key={o.optionId} token={token} opcion={o} abierta={abierta === o.optionId} alAbrir={() => alAbrir(o.optionId)} verReceta={verReceta} sesionPerdida={sesionPerdida} />
      ))}
    </Superficie>
  );
}

/**
 * Un renglón por opción: la foto de 56 (respuesta 5 de la maqueta), el nombre y los macros en chico, con la flecha del
 * desplegable. Adentro, los alimentos con la cantidad a la derecha y el estado de preparación debajo («crudo», «cocido»;
 * «tal como se adquiere» no se muestra: no aporta). Si la opción nació de una receta, «Ver la receta y cómo se prepara».
 */
function OpcionDelPlanEnRenglon({
  token,
  opcion,
  abierta,
  alAbrir,
  verReceta,
  sesionPerdida,
}: {
  token: string;
  opcion: OpcionDelPlan<Nutrientes>;
  abierta: boolean;
  alAbrir: () => void;
  verReceta: ((optionId: string) => void) | null;
  sesionPerdida: AlPerderLaSesion;
}) {
  const celdas = opcion.macros ? celdasDeLaFranja(opcion.macros) : null;
  const paraLeer = [opcion.label, celdas ? celdas.map((c) => c.paraLeer).join(', ') : null].filter((t): t is string => t !== null).join('. ');
  return (
    <View style={s.renglonDeOpcion}>
      <Pressable {...accesibilidadDelDesplegable(abierta, paraLeer)} onPress={alAbrir} style={({ pressed }) => [s.cabezaDeOpcion, pressed && s.presionada]}>
        <Miniatura token={token} mediaId={opcion.imagen ?? null} tamano={56} sesionPerdida={sesionPerdida} />
        <View style={s.textosDeOpcion}>
          <Text style={s.nombreDeOpcion}>{opcion.label}</Text>
          {celdas ? (
            <View style={s.miniMacros}>
              {celdas.map((c) => (
                <View key={c.nutriente} style={s.miniMacro}>
                  {c.icono ? <Icono nombre={c.icono} tamano={15} tono="tenue" /> : null}
                  <Text style={s.textoMiniMacro}>
                    <Text style={s.valorMiniMacro}>{c.valor ?? '—'}</Text>
                    {c.valor !== null ? ` ${c.unidad}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        <View style={{ transform: [{ rotate: abierta ? '-90deg' : '90deg' }] }}>
          <Flecha color={COLOR.tenue} hacia="derecha" tamano={18} />
        </View>
      </Pressable>
      {abierta ? (
        <View style={s.alimentos} accessibilityLabel={COPY_REGISTRO_DE_COMIDAS.alimentosDe(opcion.label)}>
          {opcion.items.map((i, k) => {
            const preparacion = i.preparationState && i.preparationState !== 'AS_PURCHASED' ? ETIQUETA_DE_PREPARACION[i.preparationState].toLocaleLowerCase('es-AR') : null;
            const cuanto = i.quantity ? cantidad(i.quantity.value, ETIQUETA_DE_UNIDAD[i.quantity.unit]) : null;
            return (
              <View key={i.itemId} style={[s.alimento, k > 0 && s.lineaArriba]} accessible accessibilityLabel={[i.name, cuanto, preparacion, i.note].filter((t): t is string => !!t).join(', ')}>
                <View style={s.filaDeAlimento}>
                  <Text style={s.nombreDeAlimento}>{i.name}</Text>
                  {cuanto ? <Text style={s.cantidadDeAlimento}>{cuanto}</Text> : null}
                </View>
                {preparacion || i.note ? <Text style={s.detalleDeAlimento}>{[preparacion, i.note].filter(Boolean).join(' · ')}</Text> : null}
              </View>
            );
          })}
          {opcion.pasos !== null && verReceta ? <FilaQueAbre texto={COPY_REGISTRO_DE_COMIDAS.verLaReceta} acento onPress={() => verReceta(opcion.optionId)} /> : null}
          {opcion.pasos !== null && opcion.pasos.length > 0 && !verReceta ? (
            <View style={s.pasos}>
              <Text style={s.tituloDePasos}>{COPY_REGISTRO_DE_COMIDAS.preparacion}</Text>
              {opcion.pasos.map((p, k) => (
                <Text key={k} style={s.paso}>{`${k + 1}. ${p}`}</Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * La miniatura de una opción o de un registro: la foto (liviana: la variante chica) o, sin foto, el plato en una caja con el
 * tinte del tema. Con `propia`, la camarita en la esquina: es la foto de la persona, no la de la receta.
 */
function Miniatura({ token, mediaId, tamano, sesionPerdida, propia = false, cargar = true }: { token: string; mediaId: string | null; tamano: number; sesionPerdida: AlPerderLaSesion; propia?: boolean; cargar?: boolean }) {
  return (
    <View style={{ width: tamano, height: tamano }}>
      {mediaId ? (
        <ImagenDeMedio token={token} mediaId={mediaId} cargar={cargar} sesionPerdida={sesionPerdida} rotulo={propia ? COPY_REGISTRO_DE_COMIDAS.tuFoto : COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia} tamano={tamano} respaldoCompacto rotuloVisible={false} liviana />
      ) : (
        <View style={[s.sinFoto, { width: tamano, height: tamano }]} accessible={false} importantForAccessibility="no-hide-descendants">
          <IconoDePlato color={COLOR.azul} tamano={Math.round(tamano * 0.55)} />
        </View>
      )}
      {propia ? (
        <View style={s.camarita} accessible={false} importantForAccessibility="no-hide-descendants">
          <IconoDeCamara color={COLOR.acento} tamano={13} />
        </View>
      ) : null}
    </View>
  );
}

// ─── Registros (API-ING-04) ─────────────────────────────────────────────────────────────────────

export function PantallaDeRegistros({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  return (
    <View>
      <Titulo>{COPY_NUTRICION.registros}</Titulo>
      <ListaDeRegistros token={token} salir={salir} ir={ir} hoy={{ en: 'pantalla', recordar: (clave, vista) => memoria.recordarSeleccion(token, clave, vista), ir }} />
    </View>
  );
}


/**
 * B10-05 NUT-11, con la maqueta aprobada de Nutrición (2026-12-04): cada día es una tarjeta con las barritas de ese día
 * («Suma N de M registros») y un renglón por registro (`registros-por-dia.ts`). Hoy va abierto y dice qué comidas faltan;
 * los días anteriores van cerrados, con la tira de miniaturas, y se abren al tocarlos. Un día sin registros dice «Sin
 * registros», sin barras. La lista es la de API-ING-04, con su paginación y su «Ver más». Las etiquetas no dependen del
 * color (B05:968-983).
 */
function ListaDeRegistros({ token, salir, ir, hoy: dondeSeVe }: { token: string; salir: (m: Salida) => void; ir: Ir; hoy: DondeSeVe }) {
  const sesionPerdida = useSesionPerdida(salir);
  const lista = useListaPaginada(
    useCallback((cursor?: string) => api.listarMisRegistrosDeComida(token, { cursor }), [token]),
    sesionPerdida,
  );
  // «Hoy» es el día de la API, no el del teléfono.
  const hoy = useDiaDeLaApi();
  // Lo indicado (API-NUT-14, la misma lectura de Plan) y las comidas de hoy que faltan (API-ING-01, la misma de Hoy).
  const objetivo = useHoy(token, salir).r;
  const deHoy = useLecturaDeHoyConOpciones(token, sesionPerdida).r;
  const plan = objetivo?.ok && objetivo.datos.data.activePlan ? objetivo.datos.data.activePlan : null;
  const planQueRige = plan && objetivo?.ok ? { planId: plan.planId, diaDeActivacion: fechaCivilDeUnInstante(plan.activatedAt, objetivo.datos.data.timeZone), objetivo: plan.objective } : null;
  const faltan = deHoy?.ok && deHoy.datos.data.selectedDayTypeId ? comidasQueFaltan(deHoy.datos.data.meals, deHoy.datos.data.records) : [];
  // Lo que la persona abrió o cerró; lo demás, como viene: hoy abierto. Se decide con el «hoy» de cada momento, así que
  // si el día de la API cambia (la medianoche, o el reloj del servidor que llega después), el día nuevo aparece abierto.
  const [eleccion, setEleccion] = useState<Readonly<Record<string, boolean>>>({});
  const estaAbierto = (f: string) => eleccion[f] ?? f === hoy;
  const alternar = (f: string) => setEleccion((e) => ({ ...e, [f]: !(e[f] ?? f === hoy) }));
  const tramos = lista.estado.tipo === 'listo' ? tramosDeLaLista(lista.estado.items, hoy) : [];
  // Con más páginas por leer, el día más viejo a la vista puede tener registros en la página siguiente: sus totales
  // serían parciales (auditoría del 4/12), así que va sin barritas y lo dice, hasta «Ver más».
  const hayMas = lista.estado.tipo === 'listo' && lista.estado.siguiente !== null;
  const ultimoDia = [...tramos].reverse().find((t) => t.tipo === 'dia');
  const diaParcial = hayMas && ultimoDia?.tipo === 'dia' ? ultimoDia.fecha : null;
  return (
    <View>
      <EstadoDeCarga estado={lista.estado} onReintentar={() => void lista.recargar()} />
      {lista.estado.tipo === 'listo' && lista.estado.items.length === 0 ? <EstadoVacio icono="comida" {...TEXTOS_DE_LA_VUELTA.vacios.sinComidasRegistradas} accion={{ texto: TEXTOS_DE_LA_VUELTA.vacios.sinComidasRegistradas.accion, onPress: () => volverAHoy('nutricion', dondeSeVe) }} /> : null}
      {tramos.map((t) =>
        t.tipo === 'dia' ? (
          <DiaDeRegistros
            key={t.fecha}
            token={token}
            fecha={t.fecha}
            hoy={hoy}
            registros={t.registros}
            objetivo={objetivoDelDia(t.fecha, t.registros, planQueRige)}
            faltan={t.fecha === hoy ? faltan : []}
            abierto={estaAbierto(t.fecha)}
            parcial={t.fecha === diaParcial}
            alAlternar={() => alternar(t.fecha)}
            sesionPerdida={sesionPerdida}
            ir={ir}
          />
        ) : (
          <SinRegistros key={`sin-${t.desde}`} desde={t.desde} hasta={t.hasta} hoy={hoy} faltan={t.desde === hoy ? faltan : []} />
        ),
      )}
      <VerMas estado={lista.estado} onVerMas={() => void lista.verMas()} />
    </View>
  );
}

/** El nombre de un día en la lista: «Hoy», «Ayer» o el día de la semana; y su fecha corta: «vie 4 dic», «2 dic». */
function nombreDelDia(f: string, hoy: string): { readonly titulo: string; readonly fecha: string } {
  const semana = diaDeLaSemana(f);
  if (f === hoy) return { titulo: COPY_REGISTRO_DE_COMIDAS.hoy, fecha: `${semana.slice(0, 3)} ${fechaCivil(f)}` };
  if (f === correrDias(hoy, -1)) return { titulo: COPY_REGISTRO_DE_COMIDAS.ayer, fecha: `${semana.slice(0, 3)} ${fechaCivil(f)}` };
  return { titulo: `${semana.charAt(0).toLocaleUpperCase('es-AR')}${semana.slice(1)}`, fecha: fechaCivil(f) };
}

/** Días sin registros: «Martes · 1 dic · Sin registros», o «Del 2 al 20 nov · Sin registros». Sin barras. */
function SinRegistros({ desde, hasta, hoy, faltan }: { desde: string; hasta: string; hoy: string; faltan: readonly string[] }) {
  const unDia = nombreDelDia(desde, hoy);
  const texto = desde === hasta ? `${unDia.titulo} · ${unDia.fecha}` : `Del ${fechaCivil(desde)} al ${fechaCivil(hasta)}`;
  return (
    <View style={s.sinRegistros} accessible accessibilityLabel={[`${texto}: ${COPY_REGISTRO_DE_COMIDAS.sinRegistrosEseDia}`, faltan.length > 0 ? COPY_REGISTRO_DE_COMIDAS.faltanRegistrar(TEXTOS_DE_LAS_BARRITAS.lista(faltan)) : null].filter(Boolean).join('. ')}>
      <IconoSinRegistro color={COLOR.tenue} tamano={18} />
      <Text style={s.textoSinRegistros}>
        <Text style={s.negrita}>{texto}</Text>
        {` · ${COPY_REGISTRO_DE_COMIDAS.sinRegistrosEseDia}`}
        {faltan.length > 0 ? `\n${COPY_REGISTRO_DE_COMIDAS.faltanRegistrar(TEXTOS_DE_LAS_BARRITAS.lista(faltan))}` : ''}
      </Text>
    </View>
  );
}

/** Un día con registros: la cabecera que abre y cierra, las barritas, cuántos suman y los registros (o su tira). */
function DiaDeRegistros({
  token,
  fecha: f,
  hoy,
  registros,
  objetivo,
  faltan,
  abierto,
  parcial = false,
  alAlternar,
  sesionPerdida,
  ir,
}: {
  token: string;
  fecha: string;
  hoy: string;
  registros: readonly RegistroDeComida[];
  objetivo: ObjetivoDelDia | null;
  faltan: readonly string[];
  abierto: boolean;
  /** Puede tener más registros en la página siguiente: sin barritas ni «Suma N de M», hasta «Ver más». */
  parcial?: boolean;
  alAlternar: () => void;
  sesionPerdida: AlPerderLaSesion;
  ir: Ir;
}) {
  const { titulo, fecha: corta } = nombreDelDia(f, hoy);
  const d = barritasDelDia(registros, null, objetivo);
  const suma = parcial ? COPY_REGISTRO_DE_COMIDAS.puedeHaberMas : d.registros > 0 ? COPY_REGISTRO_DE_COMIDAS.sumaDe(d.suman, d.registros) : COPY_REGISTRO_DE_COMIDAS.sinRegistrosEseDia;
  return (
    <Superficie style={[s.tarjeta, s.tarjetaDelDia]}>
      <Pressable
        {...accesibilidadDelDesplegable(abierto, `${titulo}, ${corta}. ${suma}`)}
        onPress={alAlternar}
        style={({ pressed }) => [s.cabezaDelDia, pressed && s.presionada]}
      >
        <Text style={s.tituloDelDia}>{titulo}</Text>
        <Text style={s.fechaDelDia}>{corta}</Text>
        <View style={{ transform: [{ rotate: abierto ? '-90deg' : '90deg' }] }}>
          <Flecha color={COLOR.tenue} hacia="derecha" tamano={18} />
        </View>
      </Pressable>
      {d.registros > 0 && !parcial ? <VistaDeLasBarritas d={d} cuando={f === hoy ? 'hoy' : 'ese día'} /> : null}
      {abierto ? (
        <>
          <Text style={s.suma}>{d.registros > 0 && !parcial ? `${suma} · kcal y g` : suma}</Text>
          {registros.map((r) => (
            <RenglonDeRegistro key={r.recordId} token={token} registro={r} sesionPerdida={sesionPerdida} ir={ir} />
          ))}
          {faltan.length > 0 ? (
            <View style={s.faltan}>
              <IconoSinRegistro color={COLOR.tenue} tamano={18} />
              <Text style={s.textoFaltan}>{COPY_REGISTRO_DE_COMIDAS.faltanRegistrar(TEXTOS_DE_LAS_BARRITAS.lista(faltan))}</Text>
            </View>
          ) : null}
        </>
      ) : (
        <View style={s.tiraYSuma}>
          <View style={s.tira} accessible={false} importantForAccessibility="no-hide-descendants">
            {registros.slice(0, MINIATURAS_EN_LA_TIRA).map((r) => (
              <Miniatura key={r.recordId} token={token} mediaId={miniaturaDelRegistro(r)?.mediaId ?? null} tamano={40} sesionPerdida={sesionPerdida} />
            ))}
          </View>
          <Text style={s.sumaCerrada}>{d.registros > 0 && !parcial ? `${suma}\nkcal y g` : suma}</Text>
        </View>
      )}
    </Superficie>
  );
}

/** Cuántas miniaturas lleva la tira de un día cerrado: las que entran en un teléfono de 360 dp al lado del total. */
const MINIATURAS_EN_LA_TIRA = 5;

/**
 * Un registro: la miniatura (la foto de la opción, o la propia con la camarita), «13:20 · Almuerzo», el nombre y las kcal a
 * la derecha, o «—» con «sin calcular». La etiqueta corta va solo si hay algo que saber; «Sin confirmar · Completar» lleva a
 * completar las cantidades. Un registro deshecho va tachado y no suma. Se toca entero para ver el detalle.
 */
function RenglonDeRegistro({ token, registro: r, sesionPerdida, ir }: { token: string; registro: RegistroDeComida; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const etiqueta = etiquetaDelRegistro(r);
  const kcal = kcalDelRegistro(r);
  const miniatura = miniaturaDelRegistro(r);
  const cuando = [hora(r.occurredAt), r.meal?.label ?? null].filter((t): t is string => t !== null).join(' · ');
  const nombre = r.kind === 'PLAN_OPTION' ? (r.option?.label ?? COPY_NUTRICION.delPlan) : r.description ? `«${r.description}»` : COPY_REGISTRO_DE_COMIDAS.comisteAlgoDiferente;
  const textoDeEtiqueta = etiqueta === 'deshecho' ? COPY_REGISTRO_DE_COMIDAS.deshechoInsignia : etiqueta === 'diferente' ? COPY_REGISTRO_DE_COMIDAS.algoDiferente : etiqueta === 'sin-confirmar' ? COPY_REGISTRO_DE_COMIDAS.sinConfirmarCompletar : null;
  const sinKcal = etiqueta === 'deshecho' ? COPY_REGISTRO_DE_COMIDAS.noSuma : COPY_REGISTRO_DE_COMIDAS.sinCalcular;
  const paraLeer = [cuando, nombre, etiqueta === 'sin-confirmar' ? COPY_REGISTRO_DE_COMIDAS.cantidadesSinConfirmar : textoDeEtiqueta, kcal ? `${kcal} kcal` : sinKcal, miniatura?.propia ? COPY_REGISTRO_DE_COMIDAS.tuFotoDeLaComida : null]
    .filter((t): t is string => !!t)
    .join('. ');
  const completar = etiqueta === 'sin-confirmar' && r.option ? () => ir({ nombre: 'opcion-de-comida', id: r.option!.optionId, comidaId: r.meal?.mealId, registroId: r.recordId }) : null;
  return (
    <View style={s.renglonDeRegistro}>
      <Pressable accessibilityRole="button" accessibilityLabel={paraLeer} onPress={() => ir({ nombre: 'registro-nutricional', id: r.recordId })} style={({ pressed }) => [s.filaDeRegistro, pressed && s.presionada]}>
        <View style={etiqueta === 'deshecho' ? s.atenuada : null}>
          <Miniatura token={token} mediaId={miniatura?.mediaId ?? null} tamano={52} sesionPerdida={sesionPerdida} propia={miniatura?.propia ?? false} />
        </View>
        <View style={s.textosDeRegistro}>
          <Text style={s.cuando}>{cuando}</Text>
          <Text style={[s.nombreDeRegistro, etiqueta === 'deshecho' && s.deshecho]}>{nombre}</Text>
          {textoDeEtiqueta && etiqueta !== 'sin-confirmar' ? (
            <View style={s.etiqueta}>
              {etiqueta === 'deshecho' ? <Icono nombre="deshacer" tamano={15} tono="tenue" /> : null}
              <Text style={s.textoDeEtiqueta}>{textoDeEtiqueta}</Text>
            </View>
          ) : null}
        </View>
        <View style={s.kcal}>
          <Text style={s.valorKcal}>{kcal ?? '—'}</Text>
          <Text style={s.unidadKcal}>{kcal ? 'kcal' : sinKcal}</Text>
        </View>
      </Pressable>
      {/* «Sin confirmar · Completar»: una acción aparte, con su propio toque de 48 dp, debajo del nombre. */}
      {completar ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${COPY_REGISTRO_DE_COMIDAS.completarCantidades}: ${nombre}`} onPress={completar} hitSlop={{ top: 14, bottom: 14, left: 4, right: 4 }} style={({ pressed }) => [s.etiqueta, s.etiquetaAccion, pressed && s.presionada]}>
          <Text style={[s.textoDeEtiqueta, s.textoDeEtiquetaAccion]}>{COPY_REGISTRO_DE_COMIDAS.sinConfirmarCompletar}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ─── El detalle de un registro (API-ING-03) ─────────────────────────────────────────────────────

export function PantallaDeRegistroNutricional({ token, id, salir, ir }: { token: string; id: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const pedir = useCallback(() => api.consultarRegistroDeComida(token, id), [token, id]);
  const { r, cargar } = useLecturaRecordada(token, `registro-de-comida:${id}`, pedir, sesionPerdida);
  const [aviso, setAviso] = useState<string | null>(null);
  if (!r) {
    return (
      <View>
        <Titulo>{COPY_REGISTRO_DE_COMIDAS.detalleDeRegistro}</Titulo>
        <Cargando forma="lista" />
      </View>
    );
  }
  if (!r.ok) {
    const f = falloDe(r);
    return f.tipo === 'no-revelable' ? <Aviso tipo="info" titulo={f.mensaje} /> : <ErrorConReintento sinConexion={r.tipo === 'RED'} onReintentar={() => void cargar()} />;
  }
  return (
    <DetalleDeRegistro
      token={token}
      registro={r.datos.data}
      aviso={aviso}
      sesionPerdida={sesionPerdida}
      ir={ir}
      alDeshacer={() => {
        setAviso(COPY_REGISTRO_DE_COMIDAS.deshecho);
        void cargar({ desdeCero: true });
      }}
      alBorrarFoto={() => {
        setAviso(COPY_EVIDENCIA_VISUAL.fotoBorrada);
        void cargar({ desdeCero: true });
      }}
      alActualizar={() => void cargar({ desdeCero: true })}
    />
  );
}

function DetalleDeRegistro({
  token,
  registro,
  aviso,
  sesionPerdida,
  ir,
  alDeshacer,
  alBorrarFoto,
  alActualizar,
}: {
  token: string;
  registro: RegistroDeComida;
  aviso: string | null;
  sesionPerdida: AlPerderLaSesion;
  ir: Ir;
  alDeshacer: () => void;
  alBorrarFoto: () => void;
  alActualizar: () => void;
}) {
  const vigente = registro.annulment === null;
  const deshacer = useDeshacer({ token, registro: vigente ? registro : null, sesionPerdida, alDeshacer, alActualizar });
  const borrarFoto = useBorrarFoto({ token, sesionPerdida, alBorrar: alBorrarFoto, alActualizar });
  const deUnaOpcion = registro.kind === 'PLAN_OPTION';
  return (
    <View>
      <Titulo>{COPY_REGISTRO_DE_COMIDAS.detalleDeRegistro}</Titulo>
      {aviso ? <Aviso tipo="exito" titulo={aviso} /> : null}
      <View style={s.insignias}>
        <Insignia texto={deUnaOpcion ? COPY_NUTRICION.delPlan : COPY_REGISTRO_DE_COMIDAS.algoDiferente} />
        {vigente ? null : <Insignia texto={COPY_REGISTRO_DE_COMIDAS.deshechoInsignia} />}
      </View>
      {registro.annulment ? <Aviso tipo="info" titulo={COPY_REGISTRO_DE_COMIDAS.deshechoEl(fecha(registro.annulment.annulledAt))} /> : null}
      {registro.meal ? <Dato etiqueta={COPY_REGISTRO_DE_COMIDAS.comida} valor={registro.meal.label} /> : null}
      <Dato etiqueta={COPY_REGISTRO_DE_COMIDAS.cuando} valor={fecha(registro.occurredAt)} />
      <Dato etiqueta={COPY_REGISTRO_DE_COMIDAS.registrado} valor={fecha(registro.recordedAt)} />
      {registro.observation ? <Dato etiqueta={COPY_REGISTRO_DE_COMIDAS.observacion} valor={registro.observation} apilado /> : null}
      {deUnaOpcion ? (
        <OpcionRegistrada token={token} registro={registro} sesionPerdida={sesionPerdida} />
      ) : (
        <ComidaDiferenteRegistrada token={token} registro={registro} sesionPerdida={sesionPerdida} onBorrarFoto={borrarFoto.abrir} />
      )}
      {vigente && deUnaOpcion && registro.option ? (
        <Boton
          texto={registro.consumption?.status === 'UNCONFIRMED' ? COPY_REGISTRO_DE_COMIDAS.completarCantidades : COPY_REGISTRO_DE_COMIDAS.corregirCantidades}
          tipo={registro.consumption?.status === 'UNCONFIRMED' ? 'primario' : 'secundario'}
          onPress={() => ir({ nombre: 'opcion-de-comida', id: registro.option!.optionId, comidaId: registro.meal?.mealId, registroId: registro.recordId })}
        />
      ) : null}
      {vigente ? <Boton texto={COPY_REGISTRO_DE_COMIDAS.deshacer} tipo="peligroSecundario" onPress={deshacer.abrir} /> : null}
      {deshacer.dialogo}
      {borrarFoto.dialogo}
    </View>
  );
}

/** Una opción registrada: la opción tal como estaba en el plan, lo que se informó y lo consumido si se puede calcular. */
function OpcionRegistrada({ token, registro, sesionPerdida }: { token: string; registro: RegistroDeComida; sesionPerdida: AlPerderLaSesion }) {
  const opcion = registro.option;
  const consumo = registro.consumption;
  const nombres = new Map((opcion?.items ?? []).map((i) => [i.itemId, i] as const));
  return (
    <View>
      {opcion ? (
        <Seccion titulo={opcion.label}>
          <ImagenDeMedio token={token} mediaId={opcion.image?.mediaId ?? null} sesionPerdida={sesionPerdida} rotulo={COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia} liviana />
        </Seccion>
      ) : null}
      {consumo ? (
        <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.cuantoComiste}>
          <CajaInformativa
            titulo={COPY_REGISTRO_DE_COMIDAS.estadoDeCantidades[consumo.status]}
            texto={consumo.status === 'UNCONFIRMED' ? COPY_REGISTRO_DE_COMIDAS.cantidadesSinConfirmarDetalle : undefined}
          />
          {consumo.items.map((i) => {
            const item = nombres.get(i.itemId);
            const valor = i.notEaten ? COPY_REGISTRO_DE_COMIDAS.noLoComi : i.quantity ? cantidad(i.quantity.value, ETIQUETA_DE_UNIDAD[i.quantity.unit]) : COPY_REGISTRO_DE_COMIDAS.sinConfirmar;
            return <Dato key={i.itemId} etiqueta={item?.name ?? COPY_REGISTRO_DE_COMIDAS.ingredienteDelPlan} valor={valor} />;
          })}
          {consumo.source === 'RECTIFIED' && consumo.rectifiedAt ? <Parrafo tenue>{COPY_REGISTRO_DE_COMIDAS.rectificadoEl(fecha(consumo.rectifiedAt))}</Parrafo> : null}
        </Seccion>
      ) : null}
      {registro.consumed ? (
        <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.estimacionDeLoQueComiste}>
          <FranjaDeMacros nutrientes={registro.consumed} />
          <LineaDeFibra nutrientes={registro.consumed} />
        </Seccion>
      ) : (
        <CajaInformativa titulo={COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular} texto={COPY_REGISTRO_DE_COMIDAS.seCalculanAlConfirmar} />
      )}
    </View>
  );
}

/**
 * Una comida diferente: el texto original, la cantidad aproximada y las fotos. Los macros quedan sin calcular. Cada foto se
 * puede borrar (API-MED-05; 08:451): se borra la imagen, queda la constancia y el registro sigue, sin esa foto.
 */
function ComidaDiferenteRegistrada({
  token,
  registro,
  sesionPerdida,
  onBorrarFoto,
}: {
  token: string;
  registro: RegistroDeComida;
  sesionPerdida: AlPerderLaSesion;
  onBorrarFoto: (mediaId: string) => void;
}) {
  return (
    <View>
      <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.comisteAlgoDiferente}>
        {registro.description ? <Parrafo>{registro.description}</Parrafo> : null}
        {registro.approximateQuantity ? <Dato etiqueta={COPY_REGISTRO_DE_COMIDAS.cantidadAproximadaInformada} valor={registro.approximateQuantity} apilado /> : null}
        {registro.evidence.map((foto) => (
          <View key={foto.mediaId} style={s.foto}>
            <ImagenDeMedio token={token} mediaId={foto.mediaId} sesionPerdida={sesionPerdida} rotulo={COPY_REGISTRO_DE_COMIDAS.tuFoto} proporcion={4 / 3} liviana />
            <Boton texto={COPY_EVIDENCIA_VISUAL.borrarFoto} tipo="peligroSecundario" onPress={() => onBorrarFoto(foto.mediaId)} />
          </View>
        ))}
        {registro.evidence.length > 0 ? <Parrafo tenue>{COPY_REGISTRO_DE_COMIDAS.fotoPrivada}</Parrafo> : null}
      </Seccion>
      <CajaInformativa titulo={COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular} />
      {registro.annulment === null ? <EstimacionDelProfesional token={token} id={registro.recordId} sesionPerdida={sesionPerdida} /> : null}
    </View>
  );
}

/**
 * La estimación que el profesional hizo de una comida descrita (API-NUT-21), que conserva el texto original. Se lee
 * aparte, en API-NUT-16, porque el registro v2 no la trae: si no hay o no se puede leer, no se muestra nada.
 */
function EstimacionDelProfesional({ token, id, sesionPerdida }: { token: string; id: string; sesionPerdida: AlPerderLaSesion }) {
  const [ingesta, setIngesta] = useState<Ingesta | null>(null);
  useEffect(() => {
    let vigente = true;
    void api.consultarIngesta(token, id).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      if (r.ok) setIngesta(r.datos.data);
    });
    return () => {
      vigente = false;
    };
  }, [token, id, sesionPerdida]);
  if (!ingesta || ingesta.effectiveView.kind !== 'CORRECTED') return null;
  const correccionId = ingesta.effectiveView.correctionId;
  const efectiva = ingesta.corrections.find((c) => c.correctionId === correccionId);
  if (!efectiva) return null;
  return (
    <Seccion titulo={COPY_NUTRICION.estimacionProfesional}>
      {efectiva.structuredEstimate.items.map((e, k) => (
        <Text key={k} style={s.item}>
          • {e.description}
          {e.quantity ? ` · ${cantidad(e.quantity.value, ETIQUETA_DE_UNIDAD[e.quantity.unit])}` : ''}
        </Text>
      ))}
      <Parrafo tenue>{COPY_REGISTRO_DE_COMIDAS.estimacionDelProfesionalDe(efectiva.author.displayName, fecha(efectiva.recordedAt))}</Parrafo>
    </Seccion>
  );
}

const s = estilosPorTema((COLOR) => ({
  negrita: { fontWeight: '700', color: COLOR.texto },
  item: { fontSize: 16, color: COLOR.texto, lineHeight: 23 },
  insignias: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  foto: { marginVertical: 6 },
  presionada: { opacity: 0.8 },
  deshecho: { color: COLOR.tenue, textDecorationLine: 'line-through' },
  lineaArriba: { borderTopWidth: 1, borderTopColor: COLOR.borde },
  // ─── Plan (maqueta aprobada, 2026-12-04) ───
  renglonDelPlan: { fontSize: 13.5, lineHeight: 19, color: COLOR.tenue, marginBottom: 8 },
  tarjeta: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 20, padding: 14, marginTop: 10, gap: 10 },
  tituloDeTarjeta: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: COLOR.texto },
  casillas: { gap: 8 },
  filaDeCasillas: { flexDirection: 'row', gap: 8 },
  casilla: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COLOR.borde, backgroundColor: COLOR.superficieElevada, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 10 },
  textosDeCasilla: { flexShrink: 1 },
  valorDeCasilla: { fontSize: 17, lineHeight: 21, fontWeight: '800', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  unidadDeCasilla: { fontSize: 12.5, fontWeight: '600', color: COLOR.tenue },
  parteDeLaEnergia: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: COLOR.texto },
  nombreDeCasilla: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue },
  tarjetaDeComida: { gap: 0, paddingBottom: 6 },
  cabezaDeComida: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingBottom: 10 },
  nombreDeComida: { flex: 1, fontSize: 17, lineHeight: 23, fontWeight: '700', color: COLOR.texto },
  cuantas: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  renglonDeOpcion: { borderTopWidth: 1, borderTopColor: COLOR.borde },
  cabezaDeOpcion: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 10 },
  textosDeOpcion: { flex: 1, gap: 3 },
  nombreDeOpcion: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: COLOR.texto },
  miniMacros: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2 },
  miniMacro: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  textoMiniMacro: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue, fontVariant: ['tabular-nums'] },
  valorMiniMacro: { fontWeight: '600', color: COLOR.texto },
  alimentos: { marginBottom: 10, borderRadius: 12, backgroundColor: COLOR.superficieElevada, borderWidth: 1, borderColor: COLOR.borde, paddingHorizontal: 12, paddingVertical: 4 },
  alimento: { paddingVertical: 8 },
  filaDeAlimento: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  nombreDeAlimento: { flex: 1, fontSize: 14, lineHeight: 19, color: COLOR.texto },
  cantidadDeAlimento: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: COLOR.texto, textAlign: 'right', fontVariant: ['tabular-nums'] },
  detalleDeAlimento: { fontSize: 12, lineHeight: 16, color: COLOR.tenue },
  pasos: { paddingVertical: 8, gap: 4, borderTopWidth: 1, borderTopColor: COLOR.borde },
  tituloDePasos: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: COLOR.texto },
  paso: { fontSize: 14, lineHeight: 20, color: COLOR.texto },
  sinFoto: { borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.iconoFondo, borderWidth: 1, borderColor: COLOR.borde },
  camarita: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.superficieElevada, borderWidth: 1, borderColor: COLOR.borde },
  // ─── Registros (maqueta aprobada, 2026-12-04) ───
  tarjetaDelDia: { gap: 8 },
  cabezaDelDia: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, marginVertical: -6 },
  tituloDelDia: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: COLOR.texto },
  fechaDelDia: { flex: 1, fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  suma: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue },
  tiraYSuma: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tira: { flexDirection: 'row', gap: 6 },
  sumaCerrada: { flex: 1, fontSize: 12.5, lineHeight: 17, color: COLOR.tenue, textAlign: 'right' },
  renglonDeRegistro: { borderTopWidth: 1, borderTopColor: COLOR.borde, paddingVertical: 10 },
  filaDeRegistro: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  atenuada: { opacity: 0.5 },
  textosDeRegistro: { flex: 1, gap: 1 },
  cuando: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue, fontVariant: ['tabular-nums'] },
  nombreDeRegistro: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: COLOR.texto },
  kcal: { alignItems: 'flex-end' },
  valorKcal: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  unidadKcal: { fontSize: 11.5, lineHeight: 15, color: COLOR.tenue },
  etiqueta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2, marginTop: 2, backgroundColor: COLOR.etiquetaFondo },
  etiquetaAccion: { marginLeft: 64, marginTop: 4, backgroundColor: COLOR.destacadaFondo },
  textoDeEtiqueta: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: COLOR.tenue },
  textoDeEtiquetaAccion: { color: COLOR.acento },
  faltan: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLOR.borde },
  textoFaltan: { flex: 1, fontSize: 13.5, lineHeight: 19, color: COLOR.tenue },
  sinRegistros: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 4, paddingVertical: 12 },
  textoSinRegistros: { flex: 1, fontSize: 14, lineHeight: 20, color: COLOR.tenue },
}));
