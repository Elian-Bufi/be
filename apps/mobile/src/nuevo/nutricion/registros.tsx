/**
 * Nutrición, «Registros»: el recorrido de un período en un gráfico y, abajo, cada día con lo que se anotó.
 *
 * - **El gráfico** lee todos los registros del período (API-ING-04, de a páginas) y no afirma nada de lo que no llegó a leer.
 *   Se mira en kcal, en los tres macros juntos o en uno solo (Dirección, 2026-12-22).
 * - **La lista** es la de siempre, con su paginación, sus etiquetas y sus reglas (`../../registros-por-dia.ts`): un día sin
 *   registros se dice, sin barras; el día más viejo a la vista puede estar incompleto hasta «Ver más», y se avisa.
 * - Los últimos siete días se pueden completar: el botón lleva a ese día en Hoy.
 */
import { COPY_REGISTRO_DE_COMIDAS, numero, type RegistroDeComida, type Resultado } from '@be/domain';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../api';
import { barritasDelDia, objetivoDelDia, type ObjetivoDelDia } from '../../barritas-del-dia';
import { accesibilidadDelDesplegable } from '../../desplegable';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { diaDeLaSemana, fechaCivil, fechaCivilDeUnInstante, fechaCorta, hora as horaEscrita } from '../../formato';
import { memoria, useLecturaRecordada, useSeleccionRecordada } from '../../lecturas';
import { useListaPaginada } from '../../lista';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useLecturaDeHoyConOpciones } from '../../pantallas/nutricion-hoy';
import { comidasQueFaltan, correrDias, etiquetaDelRegistro, kcalDelRegistro, miniaturaDelRegistro, tramosDeLaLista } from '../../registros-por-dia';
import { TEXTOS_DE_LA_VUELTA } from '../../textos-de-la-vuelta';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { VISTA_RECORDADA } from '../../volver-a-hoy';
import { Boton, BotonRedondo } from '../boton';
import { Columnas } from '../columnas';
import { Icono } from '../icono';
import { ImagenRedonda } from '../imagen-redonda';
import { NoSePudo, Verificando } from '../inicio/bloques';
import { DIAS_PARA_ELEGIR, enMayuscula } from '../inicio/cuando';
import { conSuRegistro, nombreDelRegistro, sumarDias } from '../inicio/dia';
import { leerHistorialDeComidas } from '../inicio/historial';
import { enKcal, LosMacros, MACROS, NOMBRE_DEL_MACRO, RELLENO_DEL_MACRO, type Macro } from '../macros';
import { Aviso, Seccion } from '../tarjeta';
import { COLOR, ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { BarrasDelDia } from './barras';
import { GraficoDeRegistros, type LineaDelGrafico } from './grafico';
import { diasDeLaSerie, mediaDe, moverPorLosDias, type DiaDeLaSerie, type NutrienteDeLaSerie } from './serie';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

const PERIODOS = [
  { dias: 14, texto: '2 semanas' },
  { dias: 42, texto: '6 semanas' },
  { dias: 91, texto: '3 meses' },
] as const;
/** Tres meses con cinco comidas por día entran en diez páginas de cincuenta. */
const PAGINAS_DEL_GRAFICO = 10;

/** Las calorías; o los macros, los tres juntos o de a uno. */
type QueSeMira = 'energyKcal' | 'macros' | Macro;
const DE_LOS_MACROS: readonly { readonly valor: QueSeMira; readonly texto: string; readonly nombre: string }[] = [
  { valor: 'macros', texto: 'Los tres', nombre: 'Los tres macronutrientes' },
  // «Carbos» entra en un renglón con los otros; el lector lo dice entero.
  ...MACROS.map((m) => ({ valor: m, texto: m === 'carbohydrateG' ? 'Carbos' : NOMBRE_DEL_MACRO[m], nombre: NOMBRE_DEL_MACRO[m] })),
];

/** La pantalla suelta («registros-nutricionales»), a la que se llega desde otras zonas. */
export function PantallaDeRegistrosNueva({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const hoy = useDiaDeLaApi();
  useTituloFijo('Tus registros', true);
  return (
    <RegistrosDeNutricion
      token={token}
      sesionPerdida={sesionPerdida}
      ir={ir}
      primerDiaParaCompletar={sumarDias(hoy, -(DIAS_PARA_ELEGIR - 1))}
      verElDia={(dia) => {
        memoria.recordarSeleccion(token, VISTA_RECORDADA.nutricion, 'HOY');
        memoria.recordarSeleccion(token, `nutricion:lugar:${hoy}`, { dia: dia === hoy ? null : dia, clave: null, cuando: null, guardado: Date.now() });
        ir({ nombre: 'hoy' });
      }}
    />
  );
}

interface Entrada {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
  /** El primer día que todavía se puede completar desde Hoy. */
  readonly primerDiaParaCompletar: string;
  readonly verElDia: (dia: string) => void;
}

export function RegistrosDeNutricion({ token, sesionPerdida, ir, primerDiaParaCompletar, verElDia }: Entrada) {
  const hoy = useDiaDeLaApi();
  const lista = useListaPaginada(
    useCallback((cursor?: string) => api.listarMisRegistrosDeComida(token, { cursor }), [token]),
    sesionPerdida,
  );
  const [tipoDeHoy] = useSeleccionRecordada<string | undefined>(token, 'hoy-nutricional:dia', undefined);
  const objetivo = useLecturaRecordada(token, `hoy-nutricional:${hoy}:${tipoDeHoy ?? ''}`, useCallback(() => api.hoyNutricional(token, tipoDeHoy), [token, tipoDeHoy]), sesionPerdida).r;
  const deHoy = useLecturaDeHoyConOpciones(token, sesionPerdida).r;
  const plan = objetivo?.ok ? objetivo.datos.data.activePlan : null;
  const planQueRige = useMemo(
    () => (plan && objetivo?.ok ? { planId: plan.planId, diaDeActivacion: fechaCivilDeUnInstante(plan.activatedAt, objetivo.datos.data.timeZone), objetivo: plan.objective } : null),
    // `objetivo` es un objeto nuevo en cada dibujo; el plan que trae, no.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan],
  );
  const faltan = deHoy?.ok && deHoy.datos.data.selectedDayTypeId ? comidasQueFaltan(conSuRegistro(deHoy.datos.data.meals, deHoy.datos.data.records, deHoy.datos.data.selectedDayTypeId), deHoy.datos.data.records) : [];

  const compu = useEsCompu();
  const [eleccion, setEleccion] = useState<Readonly<Record<string, boolean>>>({});
  const estado = lista.estado;
  if (estado.tipo === 'cargando') return <Verificando />;
  if (estado.tipo === 'error')
    return (
      <Aviso titulo={estado.sinConexion ? 'Sin conexión: no pudimos traer tus registros.' : 'No pudimos traer tus registros.'} icono="aviso">
        <Boton texto="Reintentar" alTocar={() => void lista.recargar()} />
      </Aviso>
    );
  if (estado.items.length === 0) {
    const t = TEXTOS_DE_LA_VUELTA.vacios.sinComidasRegistradas;
    return (
      <Aviso titulo={t.titulo} texto={t.queAparece} icono="comida">
        <Texto clase="nota" color="tenue">
          Para registrar una, andá a Hoy y elegí la comida.
        </Texto>
        <Boton texto={t.accion} alTocar={() => verElDia(hoy)} style={estilos.suelto} />
      </Aviso>
    );
  }
  const tramos = tramosDeLaLista(estado.items, hoy);
  // Con más páginas por leer, el día más viejo a la vista puede tener registros en la siguiente: sus totales serían
  // parciales, y se dice hasta «Ver más».
  const ultimoDia = [...tramos].reverse().find((t) => t.tipo === 'dia');
  const diaParcial = estado.siguiente !== null && ultimoDia?.tipo === 'dia' ? ultimoDia.fecha : null;
  return (
    <Columnas
      primera={<ElPeriodo token={token} sesionPerdida={sesionPerdida} hoy={hoy} objetivo={planQueRige} primerDiaParaCompletar={primerDiaParaCompletar} verElDia={verElDia} />}
      parte="52%"
      segunda={
        <Seccion titulo="Día por día" primera={compu}>
          <View>
            {tramos.map((t) =>
              t.tipo === 'dia' ? (
                <UnDia
                  key={t.fecha}
                  token={token}
                  sesionPerdida={sesionPerdida}
                  ir={ir}
                  fecha={t.fecha}
                  hoy={hoy}
                  registros={t.registros}
                  objetivo={objetivoDelDia(t.fecha, t.registros, planQueRige)}
                  faltan={t.fecha === hoy ? faltan : []}
                  parcial={t.fecha === diaParcial}
                  abierto={eleccion[t.fecha] ?? t.fecha === hoy}
                  alAlternar={() => setEleccion((e) => ({ ...e, [t.fecha]: !(e[t.fecha] ?? t.fecha === hoy) }))}
                  completar={t.fecha >= primerDiaParaCompletar ? () => verElDia(t.fecha) : null}
                  deOtroPlan={planQueRige !== null && t.fecha < planQueRige.diaDeActivacion}
                />
              ) : (
                <SinRegistros key={`sin-${t.desde}`} desde={t.desde} hasta={t.hasta} hoy={hoy} faltan={t.desde === hoy ? faltan : []} completar={t.desde === t.hasta && t.desde >= primerDiaParaCompletar && planQueRige !== null && t.desde >= planQueRige.diaDeActivacion ? () => verElDia(t.desde) : null} />
              ),
            )}
          </View>
          {estado.mas === 'error' || estado.mas === 'sin-conexion' ? (
            <Texto clase="nota" color="error" accessibilityRole="alert">
              {estado.mas === 'sin-conexion' ? 'Sin conexión: no pudimos traer más días.' : 'No pudimos traer más días.'}
            </Texto>
          ) : null}
          {estado.siguiente !== null ? <Boton texto={estado.mas === 'error' || estado.mas === 'sin-conexion' ? 'Reintentar' : 'Ver más días'} alTocar={() => void lista.verMas()} ocupado={estado.mas === 'cargando'} /> : null}
        </Seccion>
      }
    />
  );
}

// ─── El período, en un gráfico ───────────────────────────────────────────────────────────────────────────────────

type PlanQueRige = NonNullable<Parameters<typeof objetivoDelDia>[2]>;

function ElPeriodo({
  token,
  sesionPerdida,
  hoy,
  objetivo,
  primerDiaParaCompletar,
  verElDia,
}: {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly hoy: string;
  readonly objetivo: PlanQueRige | null;
  readonly primerDiaParaCompletar: string;
  readonly verElDia: (dia: string) => void;
}) {
  const [cuantos, setCuantos] = useSeleccionRecordada<number>(token, 'nutricion:registros:periodo', PERIODOS[0].dias);
  const [mira, setMira] = useSeleccionRecordada<QueSeMira>(token, 'nutricion:registros:mira', 'energyKcal');
  const [ancho, setAncho] = useState(0);
  const [elegida, setElegida] = useState<string | null>(null);
  const desde = sumarDias(hoy, -(cuantos - 1));
  const pedir = useCallback(() => leerHistorialDeComidas(api, token, desde, hoy, PAGINAS_DEL_GRAFICO), [token, desde, hoy]);
  const { r, cargar } = useLecturaRecordada(token, `nutricion:serie:${desde}:${hoy}`, pedir, sesionPerdida);
  const leido = r?.ok ? r.datos : null;
  const dias = useMemo(() => {
    if (!leido) return [];
    // La API trae lo más nuevo primero: si se cortó, el día más viejo que llegó puede estar por la mitad, y no va.
    const masViejo = leido.registros.reduce((a, x) => (x.localDate < a ? x.localDate : a), hoy);
    return diasDeLaSerie(leido.registros, leido.completo ? desde : sumarDias(masViejo, 1), hoy);
  }, [leido, desde, hoy]);
  const lineas = useMemo((): readonly LineaDelGrafico[] => {
    const indicadoDe = (n: NutrienteDeLaSerie): number | null => barritasDelDia([], null, objetivo?.objetivo ?? null).barritas.find((b) => b.nutriente === n)?.objetivo ?? null;
    const cuales: readonly NutrienteDeLaSerie[] = mira === 'macros' ? MACROS : [mira];
    return cuales.map((n) => ({ nutriente: n, color: n === 'energyKcal' ? 'nutricion1' : RELLENO_DEL_MACRO[n], indicado: indicadoDe(n) }));
  }, [mira, objetivo]);

  const indice = elegida === null ? null : dias.findIndex((d) => d.fecha === elegida);
  const elegido = indice !== null && indice >= 0 ? indice : null;
  const conPuntos = dias.some((d) => lineas.some((l) => d.valores[l.nutriente] !== null));
  const planEnElPeriodo = objetivo !== null && dias.length > 0 && objetivo.diaDeActivacion > dias[0]!.fecha;
  return (
    <View style={estilos.columna}>
      <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Período">
        {PERIODOS.map((p) => (
          <Boton
            key={p.dias}
            texto={p.texto}
            alto="chico"
            elegido={cuantos === p.dias}
            alTocar={() => {
              setCuantos(p.dias);
              setElegida(null);
            }}
            style={estilos.crece}
          />
        ))}
      </View>
      <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Qué ver en el gráfico">
        <Boton texto="Calorías" alto="chico" elegido={mira === 'energyKcal'} alTocar={() => setMira('energyKcal')} style={estilos.crece} />
        <Boton texto="Macronutrientes" alto="chico" elegido={mira !== 'energyKcal'} alTocar={() => (mira === 'energyKcal' ? setMira('macros') : undefined)} style={estilos.crece} />
      </View>
      {mira !== 'energyKcal' ? (
        <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Qué macronutrientes ver">
          {DE_LOS_MACROS.map((m) => (
            <Boton key={m.valor} texto={m.texto} etiqueta={m.nombre} alto="chico" elegido={mira === m.valor} alTocar={() => setMira(m.valor)} style={estilos.macro} />
          ))}
        </View>
      ) : null}
      <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} style={estilos.columna}>
        {!r ? <Verificando /> : null}
        {r && !r.ok ? <NoSePudo falla={r} reintentar={() => void cargar()} /> : null}
        {leido && !conPuntos ? (
          <Texto clase="nota" color="tenue">
            En estas fechas no hay días con cantidades para dibujar. No quiere decir que no hayas comido.
          </Texto>
        ) : null}
        {leido && conPuntos && ancho > 0 ? (
          <>
            <GraficoDeRegistros
              dias={dias}
              lineas={lineas}
              hoy={hoy}
              indicadoDesde={objetivo?.diaDeActivacion ?? null}
              ancho={ancho}
              elegido={elegido}
              alElegir={(i) => setElegida(dias[i]!.fecha)}
              paraLeer={paraLeerElGrafico(dias, lineas, hoy)}
            />
            <ElDiaElegido dias={dias} indice={elegido} alElegir={(i) => setElegida(dias[i]!.fecha)} abrir={elegido !== null && dias[elegido]!.fecha >= primerDiaParaCompletar ? () => verElDia(dias[elegido]!.fecha) : null} />
            <LasMedias dias={dias} lineas={lineas} hoy={hoy} deAhora={planEnElPeriodo} />
            <View style={estilos.leyenda}>
              <Leyenda texto="Punto hueco: falta la cantidad de algún registro de ese día." />
              <Leyenda texto="Franja: la media de esa semana." />
              {lineas.some((l) => l.indicado !== null) ? <Leyenda texto={planEnElPeriodo ? `Línea cortada: lo que indica tu plan de ahora, desde el ${fechaCorta(objetivo!.diaDeActivacion)}.` : 'Línea cortada: lo que indica tu plan.'} /> : null}
              {!leido.completo ? <Leyenda texto={`Se ven los registros desde el ${fechaCorta(dias[0]!.fecha)}: son muchos para traerlos todos juntos.`} /> : null}
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const Leyenda = ({ texto }: { readonly texto: string }) => (
  <Texto clase="nota" color="tenue">
    {texto}
  </Texto>
);

const conUnidad = (v: number, n: NutrienteDeLaSerie): string => (n === 'energyKcal' ? `${enKcal(v)} kcal` : `${numero(Math.round(v), 0)} g`);
const nombreDe = (n: NutrienteDeLaSerie): string => (n === 'energyKcal' ? 'Calorías' : NOMBRE_DEL_MACRO[n]);
const diaConFecha = (f: string): string => `${enMayuscula(diaDeLaSemana(f)).slice(0, 3)} ${fechaCorta(f)}`;

function paraLeerElGrafico(dias: readonly DiaDeLaSerie[], lineas: readonly LineaDelGrafico[], hoy: string): string {
  const partes = lineas.map((l) => {
    const m = mediaDe(dias, l.nutriente, hoy);
    return `${nombreDe(l.nutriente)}: ${m ? `media de ${conUnidad(m.media, l.nutriente)}` : 'sin media'}${l.indicado !== null ? `, indicado ${conUnidad(l.indicado, l.nutriente)}` : ''}`;
  });
  return `Gráfico de ${dias.length} días. ${partes.join('. ')}. Con los botones de abajo se recorre día por día.`;
}

/** Lo que dice el punto elegido, con flechas para pasar al día anterior o al siguiente que tenga algo. */
function ElDiaElegido({ dias, indice, alElegir, abrir }: { readonly dias: readonly DiaDeLaSerie[]; readonly indice: number | null; readonly alElegir: (i: number) => void; readonly abrir: (() => void) | null }) {
  const d = indice === null ? null : dias[indice]!;
  const antes = moverPorLosDias(dias, indice ?? dias.length, -1);
  const despues = indice === null ? null : moverPorLosDias(dias, indice, 1);
  const escrito = (m: Macro): string | null => (d?.valores[m] === null || d?.valores[m] === undefined ? null : numero(Math.round(d.valores[m]), 0));
  return (
    <View style={estilos.elegido}>
      <BotonRedondo icono="izquierda" borde={false} etiqueta="Ver el día anterior con registros" alTocar={() => (antes !== null ? alElegir(antes) : undefined)} deshabilitado={antes === null} />
      <View style={estilos.crece} accessible accessibilityLiveRegion="polite">
        {d ? (
          <>
            <Texto clase="notaFuerte">{diaConFecha(d.fecha)}</Texto>
            {d.suman > 0 ? (
              <View style={estilos.valores}>
                <Texto clase="nombre">{d.valores.energyKcal === null ? '— kcal' : `${enKcal(d.valores.energyKcal)} kcal`}</Texto>
                <LosMacros valores={{ proteinG: escrito('proteinG'), carbohydrateG: escrito('carbohydrateG'), fatG: escrito('fatG') }} />
              </View>
            ) : null}
            <Texto clase="nota" color="tenue">
              {d.entero ? `${d.registros} ${d.registros === 1 ? 'registro' : 'registros'}, con cantidades` : `${d.suman} de ${d.registros} con cantidades`}
            </Texto>
          </>
        ) : (
          <Texto clase="nota" color="tenue">
            Tocá el gráfico para ver un día.
          </Texto>
        )}
      </View>
      {abrir ? <Boton texto="Abrir" etiqueta={`Abrir el ${d ? diaConFecha(d.fecha) : 'día'} en Hoy`} alto="chico" alTocar={abrir} /> : null}
      <BotonRedondo icono="derecha" borde={false} etiqueta="Ver el día siguiente con registros" alTocar={() => (despues !== null ? alElegir(despues) : undefined)} deshabilitado={despues === null} />
    </View>
  );
}

/** La media de cada cosa que se mira, al lado de lo indicado: dos números, sin juicio. */
function LasMedias({ dias, lineas, hoy, deAhora }: { /** El plan empezó a mitad del período: la media también toma días de antes, y lo indicado se nombra como lo de ahora. */ readonly deAhora: boolean; readonly dias: readonly DiaDeLaSerie[]; readonly lineas: readonly LineaDelGrafico[]; readonly hoy: string }) {
  const medias = lineas.map((l) => ({ ...l, m: mediaDe(dias, l.nutriente, hoy) }));
  const cuantos = Math.max(0, ...medias.map((x) => x.m?.dias ?? 0));
  return (
    <View style={estilos.medias}>
      {medias.map((x) => (
        <View key={x.nutriente} style={estilos.media} accessible>
          <View style={[estilos.punto, { backgroundColor: COLOR[x.color] }]} />
          <Texto clase="lectura" style={estilos.crece}>
            {nombreDe(x.nutriente)}
          </Texto>
          <Texto clase="nombre">{x.m ? conUnidad(x.m.media, x.nutriente) : '—'}</Texto>
          {x.indicado !== null ? (
            <Texto clase="nota" color="tenue">
              {`${deAhora ? 'indicado ahora' : 'indicado'} ${conUnidad(x.indicado, x.nutriente)}`}
            </Texto>
          ) : null}
        </View>
      ))}
      <Texto clase="nota" color="tenue">
        {cuantos > 0
          ? `Es la media de ${cuantos === 1 ? 'un día' : `los ${cuantos} días`} con todos sus registros con cantidades. Hoy no entra: sigue en curso.`
          : 'Todavía no hay un día terminado con todos sus registros con cantidades: por eso no hay media.'}
      </Texto>
    </View>
  );
}

// ─── Los días ────────────────────────────────────────────────────────────────────────────────────────────────────

function nombreDelDia(f: string, hoy: string): string {
  const semana = `${diaDeLaSemana(f).slice(0, 3)} ${fechaCivil(f)}`;
  if (f === hoy) return `${COPY_REGISTRO_DE_COMIDAS.hoy}, ${semana}`;
  if (f === correrDias(hoy, -1)) return `${COPY_REGISTRO_DE_COMIDAS.ayer}, ${semana}`;
  return `${enMayuscula(diaDeLaSemana(f))} ${fechaCivil(f)}`;
}

const listaDe = (nombres: readonly string[]): string => (nombres.length <= 1 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`);

function SinRegistros({ desde, hasta, hoy, faltan, completar }: { readonly desde: string; readonly hasta: string; readonly hoy: string; readonly faltan: readonly string[]; readonly completar: (() => void) | null }) {
  const texto = desde === hasta ? nombreDelDia(desde, hoy) : `Del ${fechaCivil(desde)} al ${fechaCivil(hasta)}`;
  return (
    <View style={[estilos.dia, estilos.vacio]}>
      <View style={estilos.crece} accessible>
        <Texto clase="lectura" color="tenue">
          {texto}
        </Texto>
        <Texto clase="nota" color="tenue">
          {faltan.length > 0 ? COPY_REGISTRO_DE_COMIDAS.faltanRegistrar(listaDe(faltan)) : COPY_REGISTRO_DE_COMIDAS.sinRegistrosEseDia}
        </Texto>
      </View>
      {completar ? <Boton texto={desde === hoy ? 'Registrar' : 'Completar'} etiqueta={`${desde === hoy ? 'Registrar' : 'Completar'}: ${texto}`} alto="chico" alTocar={completar} /> : null}
    </View>
  );
}

const MINIATURAS_EN_LA_TIRA = 5;

function UnDia({
  token,
  sesionPerdida,
  ir,
  fecha: f,
  hoy,
  registros,
  objetivo,
  faltan,
  parcial,
  abierto,
  alAlternar,
  completar,
  deOtroPlan,
}: {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
  readonly fecha: string;
  readonly hoy: string;
  readonly registros: readonly RegistroDeComida[];
  readonly objetivo: ObjetivoDelDia | null;
  readonly faltan: readonly string[];
  readonly parcial: boolean;
  readonly abierto: boolean;
  readonly alAlternar: () => void;
  readonly completar: (() => void) | null;
  /** Ese día regía un plan anterior: se mira, pero no se le suma nada. */
  readonly deOtroPlan: boolean;
}) {
  const d = barritasDelDia(registros, null, objetivo);
  const kcal = d.barritas.find((b) => b.nutriente === 'energyKcal')?.registrado ?? null;
  const nombre = nombreDelDia(f, hoy);
  const suma = parcial ? COPY_REGISTRO_DE_COMIDAS.puedeHaberMas : d.registros > 0 ? COPY_REGISTRO_DE_COMIDAS.sumaDe(d.suman, d.registros) : COPY_REGISTRO_DE_COMIDAS.sinRegistrosEseDia;
  return (
    <View style={estilos.dia}>
      <Pressable
        {...accesibilidadDelDesplegable(abierto, `${nombre}. ${kcal !== null && !parcial ? `${enKcal(kcal)} kilocalorías. ` : ''}${suma}`)}
        onPress={alAlternar}
        style={({ pressed }) => [estilos.cabezaDelDia, pressed && estilos.apretada]}
      >
        <View style={estilos.crece}>
          <Texto clase="nombre">{nombre}</Texto>
          {parcial || d.suman < d.registros || d.registros === 0 ? (
            <Texto clase="nota" color="tenue">
              {suma}
            </Texto>
          ) : null}
        </View>
        {!parcial && kcal !== null ? (
          <Texto clase="dato">
            {enKcal(kcal)}
            <Texto clase="datoChico" color="tenue">
              {' kcal'}
            </Texto>
          </Texto>
        ) : null}
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
      </Pressable>
      {abierto ? (
        <View style={estilos.adentro}>
          {d.registros > 0 && !parcial ? <BarrasDelDia d={d} cuando={f === hoy ? 'hoy' : 'ese día'} conPrevia={false} /> : null}
          {registros.map((r) => (
            <UnRegistro key={r.recordId} token={token} registro={r} sesionPerdida={sesionPerdida} ir={ir} />
          ))}
          {faltan.length > 0 ? (
            <Texto clase="nota" color="tenue">
              {COPY_REGISTRO_DE_COMIDAS.faltanRegistrar(listaDe(faltan))}
            </Texto>
          ) : null}
          {completar ? <Boton texto={f === hoy ? 'Ir a hoy' : deOtroPlan ? 'Ver este día' : 'Ver o completar este día'} alto="chico" alTocar={completar} style={estilos.suelto} /> : null}
        </View>
      ) : (
        <View style={estilos.tira} accessible={false} importantForAccessibility="no-hide-descendants">
          {registros.slice(0, MINIATURAS_EN_LA_TIRA).map((r) => (
            <ImagenRedonda key={r.recordId} token={token} mediaId={miniaturaDelRegistro(r)?.mediaId ?? null} icono={r.kind === 'DIFFERENT' ? 'distinto' : 'comida'} sesionPerdida={sesionPerdida} diametro={36} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Un registro: su foto, la hora y la comida, qué fue y cuánto suma. Entero lleva a su detalle. */
function UnRegistro({ token, registro: r, sesionPerdida, ir }: { readonly token: string; readonly registro: RegistroDeComida; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir }) {
  const etiqueta = etiquetaDelRegistro(r);
  const kcal = kcalDelRegistro(r);
  const foto = miniaturaDelRegistro(r);
  const cuando = [horaEscrita(r.occurredAt), r.meal?.label ?? null].filter(Boolean).join(' · ');
  const nombre = r.kind === 'PLAN_OPTION' ? (r.option?.label ?? nombreDelRegistro(r)) : r.description ? `«${r.description}»` : COPY_REGISTRO_DE_COMIDAS.comisteAlgoDiferente;
  const dicho = etiqueta === 'deshecho' ? COPY_REGISTRO_DE_COMIDAS.deshechoInsignia : etiqueta === 'diferente' ? COPY_REGISTRO_DE_COMIDAS.algoDiferente : etiqueta === 'sin-confirmar' ? COPY_REGISTRO_DE_COMIDAS.sinConfirmar : null;
  const sinKcal = etiqueta === 'deshecho' ? COPY_REGISTRO_DE_COMIDAS.noSuma : COPY_REGISTRO_DE_COMIDAS.sinCalcular;
  return (
    <View style={estilos.registro}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[cuando, nombre, dicho, kcal ? `${kcal} kilocalorías` : sinKcal, foto?.propia ? COPY_REGISTRO_DE_COMIDAS.tuFotoDeLaComida : null].filter(Boolean).join('. ')}
        onPress={() => ir({ nombre: 'registro-nutricional', id: r.recordId })}
        style={({ pressed }) => [estilos.filaDelRegistro, pressed && estilos.apretada]}
      >
        <View style={etiqueta === 'deshecho' ? estilos.atenuada : null}>
          <ImagenRedonda token={token} mediaId={foto?.mediaId ?? null} icono={r.kind === 'DIFFERENT' ? 'distinto' : 'comida'} sesionPerdida={sesionPerdida} diametro={48} />
          {foto?.propia ? (
            <View style={estilos.camarita}>
              <Icono nombre="camara" tamano={12} color="tinta" />
            </View>
          ) : null}
        </View>
        <View style={estilos.crece}>
          <Texto clase="nota" color="tenue">
            {cuando}
          </Texto>
          <Texto clase="lectura" color={etiqueta === 'deshecho' ? 'tenue' : 'tinta'} style={etiqueta === 'deshecho' ? estilos.tachado : null}>
            {nombre}
          </Texto>
          {dicho && etiqueta !== 'sin-confirmar' ? (
            <Texto clase="nota" color="tenue">
              {dicho}
            </Texto>
          ) : null}
        </View>
        <View style={estilos.kcal}>
          <Texto clase="dato">{kcal ?? '—'}</Texto>
          <Texto clase="datoChico" color="tenue">
            {kcal ? 'kcal' : sinKcal}
          </Texto>
        </View>
      </Pressable>
      {etiqueta === 'sin-confirmar' && r.option ? (
        <Boton texto="Decir cuánto comiste" etiqueta={`${COPY_REGISTRO_DE_COMIDAS.completarCantidades}: ${nombre}`} alto="chico" alTocar={() => ir({ nombre: 'opcion-de-comida', id: r.option!.optionId, comidaId: r.meal?.mealId, registroId: r.recordId })} style={estilos.completar} />
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  columna: { gap: ESPACIO.medio },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  macro: { flexGrow: 1, paddingHorizontal: 10 },
  crece: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  suelto: { alignSelf: 'flex-start' },
  elegido: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.minimo, minHeight: 72, marginHorizontal: -ESPACIO.medio },
  valores: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: ESPACIO.medio },
  leyenda: { gap: 2 },
  medias: { gap: ESPACIO.chico },
  media: { flexDirection: 'row', alignItems: 'baseline', gap: ESPACIO.chico },
  punto: { width: 8, height: 8, borderRadius: RADIO.pildora },
  dia: { borderTopWidth: 1, borderTopColor: C.suave, paddingVertical: ESPACIO.chico },
  vacio: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, minHeight: 60 },
  cabezaDelDia: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  adentro: { gap: ESPACIO.medio, paddingBottom: ESPACIO.chico },
  tira: { flexDirection: 'row', gap: ESPACIO.chico, paddingBottom: ESPACIO.minimo },
  registro: { gap: ESPACIO.minimo },
  filaDelRegistro: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  completar: { alignSelf: 'flex-start', marginLeft: 48 + ESPACIO.medio },
  atenuada: { opacity: 0.5 },
  tachado: { textDecorationLine: 'line-through' },
  camarita: { position: 'absolute', right: -3, bottom: -3, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: C.superficieAlta, borderWidth: 1, borderColor: C.linea },
  kcal: { alignItems: 'flex-end' },
  apretada: { opacity: 0.6 },
}));
