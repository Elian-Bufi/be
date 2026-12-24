/**
 * APK · «Mi evolución» → Mapa corporal, en carrusel (maqueta de la app aprobada por Dirección el 2026-12-03, sección 5).
 * La lógica y la geometría, en `mapa-en-carrusel.ts`.
 *
 * - **La figura grande**, desde el renglón Perímetros/Pliegues hasta casi la barra de abajo.
 * - **Dos páginas, Miembros y Tronco.** El cuerpo siempre a la vista: al deslizar (o al tocar «Miembros» o «Tronco»),
 *   se corre de un lado al otro y cambian las medidas. Con el movimiento reducido, cambia sin animación.
 * - **Cada medida en una tarjeta**, una debajo de la otra a la altura de su sitio, unida por su guía: el valor y su
 *   cambio contra la primera toma, con una flecha del mismo color para subir y para bajar. Tocar una tarjeta abre su
 *   progreso.
 * - **En Pliegues**, puntos en vez de anillos; los de la cara posterior, con el aro punteado y «· posterior». Arriba a la
 *   derecha, la suma de los 6 pliegues de ISAK con su cambio.
 * - **TalkBack no recorre la figura**: tiene la lista completa debajo (`ListaDelMapa`), que solo se dibuja con el lector
 *   prendido. Los controles (la familia y las páginas) sí se leen.
 * - Con la letra desde ×1,3, o en una lámina demasiado angosta, las tarjetas no entran: va la figura con números de
 *   siempre (`FiguraDeLaToma`), que crece sin tope.
 * Los colores son los de la lámina en cada tema (Claro y Azul noche); ninguno juzga.
 */
import { COLORES_DE_LA_FIGURA, COPY_ANTROPOMETRIA, esPliegueDeLaCaraPosterior, ROTULO_EN_LA_LAMINA, TARJETAS_DE_PERIMETROS, TARJETAS_DE_PLIEGUES, type ClaveDeLaLamina, type MedidaDeLaToma, type SexoDeLaLamina, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useApariencia } from '../apariencia';
import { ESCALA_DESDE_LA_QUE_VAN_NUMEROS, familiaQueSeVe, type FamiliaDeLaFigura } from '../composicion-de-la-figura';
import { GUIA_EN_EL_TELEFONO, trazoDeLaGuia } from '../dibujo-de-la-figura';
import { medidaConUnDecimal } from '../formato';
import { Icono } from '../icono';
import { useLectorDePantalla } from '../lector-de-pantalla';
import {
  altoDeLaLamina,
  cambioContraLaPrimera,
  componerElCarrusel,
  flechaDelCambio,
  lecturaDeLaMedida,
  lineaDeLaComparacion,
  NOMBRE_DE_LA_PAGINA,
  repartirEnPaginas,
  sumaDePliegues,
  textoCortoDelCambio,
  textoLargoDelCambio,
  type PaginaCompuesta,
  type PrimeraToma,
  type TarjetaDelCarrusel,
} from '../mapa-en-carrusel';
import { useMovimientoReducido } from '../movimiento-reducido';
import { estilosPorTema, Rotulo, Segmentos } from '../ui';
import { sombraDeVidrio } from '../vidrio';
import { CapasDelSitio, CORRIMIENTOS_DEL_CONTORNO, FiguraDeLaToma, IMAGEN, laminaDe, OPACIDAD_DEL_CUERPO, TEMA_DE_LA_LAMINA, useSexoDeLaFigura } from './figura-de-la-toma';
import { estadoParaElLector } from '../para-el-lector';

/** Lo que dura el corrimiento del cuerpo de una página a la otra, en ms. */
const DURACION = 280;
/** Cuánto hay que deslizar para pasar de página, en dp. */
const UMBRAL_DEL_DESLIZ = 40;

export function MapaEnCarrusel({
  token,
  sexoDelPerfil,
  sexoDeLaToma,
  toma,
  primera,
  elegida,
  alElegir,
  verSuProgreso,
}: {
  token: string;
  sexoDelPerfil: SexoParaLosCalculos | null | undefined;
  sexoDeLaToma: SexoDeLaLamina | null;
  toma: UltimaToma;
  /** La primera toma del período: el cambio de cada medida es contra ella (decisión de Dirección del 2026-12-03). */
  primera: PrimeraToma;
  /** La medida elegida, la misma de Progreso y de los indicadores (solo para la figura con números). */
  elegida: string | null;
  alElegir: (metrica: string | null) => void;
  verSuProgreso: (m: MedidaDeLaToma) => void;
}) {
  const { fontScale, height } = useWindowDimensions();
  const { tema } = useApariencia();
  const lector = useLectorDePantalla();
  const sexo = useSexoDeLaFigura(sexoDelPerfil, sexoDeLaToma);
  const conValor = new Set(toma.medidas.map((m) => m.metrica));
  const hayPerimetros = TARJETAS_DE_PERIMETROS.ENTERO.flat().some((c) => conValor.has(c));
  const hayPliegues = TARJETAS_DE_PLIEGUES.ENTERO.flat().some((c) => conValor.has(c));
  const [familiaPedida, setFamilia] = useState<FamiliaDeLaFigura>(() =>
    elegida !== null && (TARJETAS_DE_PLIEGUES.ENTERO.flat() as readonly string[]).includes(elegida) ? 'PLIEGUES' : hayPerimetros ? 'PERIMETROS' : 'PLIEGUES',
  );
  const familia = familiaQueSeVe(familiaPedida, hayPerimetros, hayPliegues);
  const [ancho, setAncho] = useState(0);
  const alto = altoDeLaLamina(height);
  const carrusel = useMemo(
    () => (ancho > 0 && sexo ? componerElCarrusel({ ancho, alto, sexo: sexo.sexo, familia, toma, primera, escalaDeLetra: fontScale }) : null),
    [ancho, alto, sexo, familia, toma, primera, fontScale],
  );

  if (!hayPerimetros && !hayPliegues) return null;
  // Con la letra grande (o si las tarjetas no entran), la figura con números de siempre, con su lista.
  if (fontScale >= ESCALA_DESDE_LA_QUE_VAN_NUMEROS || (ancho > 0 && sexo && !carrusel)) {
    return (
      <>
        <FiguraDeLaToma token={token} sexoDelPerfil={sexoDelPerfil} sexoDeLaToma={sexoDeLaToma} medidas={toma.medidas} elegida={elegida} alElegir={alElegir} verSuProgreso={verSuProgreso} />
        {lector ? <ListaDelMapa toma={toma} primera={primera} verSuProgreso={verSuProgreso} /> : null}
      </>
    );
  }
  const suma = familia === 'PLIEGUES' ? sumaDePliegues(toma, primera) : null;
  const lamina = laminaDe(tema);
  return (
    <View>
      {/* El renglón de los controles: la familia y, con Pliegues, la suma de los 6 a la derecha. */}
      <View style={estilos.controles}>
        {hayPerimetros && hayPliegues ? (
          <Segmentos
            compactos
            etiqueta={COPY_ANTROPOMETRIA.medidasDeLaFigura}
            opciones={[
              { valor: 'PERIMETROS', texto: COPY_ANTROPOMETRIA.perimetrosEnLaFigura },
              { valor: 'PLIEGUES', texto: COPY_ANTROPOMETRIA.plieguesEnLaFigura },
            ]}
            valor={familia}
            alElegir={setFamilia}
          />
        ) : null}
        {suma ? (
          <View style={estilos.suma} accessible accessibilityLabel={`Suma de 6 pliegues, ${suma.valor}. ${textoLargoDelCambio(suma.cambio)}.`}>
            <Text style={estilos.textoDeLaSuma}>
              {'Suma de 6: '}
              <Text style={estilos.valorDeLaSuma}>{suma.valor}</Text>
            </Text>
            <LineaDelCambio cambio={suma.cambio} texto={textoCortoDelCambio(suma.cambio)} color={lamina.detalle} />
          </View>
        ) : null}
      </View>
      <Text style={estilos.comparacion}>{lineaDeLaComparacion(primera, primera.evaluacionId === toma.evaluacionId)}</Text>
      <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} style={[estilos.lugarDeLaLamina, { minHeight: carrusel ? carrusel.alto : alto }]}>
        {carrusel && sexo ? <Lamina key={`${familia}-${carrusel.paginas.map((p) => p.pagina).join('-')}`} paginas={carrusel.paginas} ancho={carrusel.ancho} alto={carrusel.alto} sexo={sexo.sexo} verSuProgreso={verSuProgreso} /> : null}
      </View>
      {lector ? <ListaDelMapa toma={toma} primera={primera} verSuProgreso={verSuProgreso} /> : null}
    </View>
  );
}

/** La flecha (si hay cambio) y el texto del cambio, en una línea. */
function LineaDelCambio({ cambio, texto, color, lineas = 1 }: { cambio: ReturnType<typeof cambioContraLaPrimera>; texto: string; color: string; lineas?: 1 | 2 }) {
  const flecha = flechaDelCambio(cambio);
  return (
    <View style={estilos.lineaDelCambio}>
      {flecha ? <Icono nombre={flecha} tamano={15} tono="acento" /> : null}
      <Text style={[estilos.textoDelCambio, { color }]} numberOfLines={lineas}>
        {texto}
      </Text>
    </View>
  );
}

/**
 * La lámina: el cuerpo, que se corre entre las páginas, y encima, las tarjetas y las guías de cada página, que se
 * funden de una a la otra. Se desliza con el dedo; también se cambia con el paginador de abajo.
 */
function Lamina({ paginas, ancho, alto, sexo, verSuProgreso }: { paginas: readonly PaginaCompuesta[]; ancho: number; alto: number; sexo: SexoDeLaLamina; verSuProgreso: (m: MedidaDeLaToma) => void }) {
  const { tema } = useApariencia();
  const lamina = laminaDe(tema);
  const colores = COLORES_DE_LA_FIGURA[TEMA_DE_LA_LAMINA[tema]];
  const reducido = useMovimientoReducido();
  const [actual, setActual] = useState(0);
  const posicion = useRef(new Animated.Value(0)).current;
  const dosPaginas = paginas.length > 1;
  const primera = paginas[0]!;
  // Cuánto se corre el cuerpo de la primera página a la segunda.
  const corrimiento = dosPaginas ? paginas[1]!.imagen.x - primera.imagen.x : 0;

  const ir = (indice: number) => {
    setActual(indice);
    Animated.timing(posicion, { toValue: indice, duration: reducido ? 0 : DURACION, useNativeDriver: true }).start();
  };
  const irRef = useRef(ir);
  irRef.current = ir;
  const actualRef = useRef(actual);
  actualRef.current = actual;
  useEffect(() => {
    posicion.setValue(0);
  }, [posicion]);

  const deslizar = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => dosPaginas && Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => {
          const base = actualRef.current;
          posicion.setValue(Math.min(1, Math.max(0, base - g.dx / Math.max(1, ancho * 0.7))));
        },
        onPanResponderRelease: (_, g) => {
          const base = actualRef.current;
          const hacia = g.dx < -UMBRAL_DEL_DESLIZ || g.vx < -0.5 ? 1 : g.dx > UMBRAL_DEL_DESLIZ || g.vx > 0.5 ? 0 : base;
          irRef.current(hacia);
        },
        onPanResponderTerminate: () => irRef.current(actualRef.current),
      }),
    [dosPaginas, ancho, posicion],
  );

  const cuerpo = primera.imagen;
  const lugar = (dx = 0, dy = 0) => ({ position: 'absolute' as const, left: cuerpo.x + dx, top: cuerpo.y + dy, width: cuerpo.ancho, height: cuerpo.alto });
  const correrElCuerpo = dosPaginas ? { transform: [{ translateX: posicion.interpolate({ inputRange: [0, 1], outputRange: [0, corrimiento] }) }] } : null;
  const opacidadDe = (i: number) => (dosPaginas ? posicion.interpolate({ inputRange: [0, 1], outputRange: i === 0 ? [1, 0] : [0, 1] }) : 1);
  const entradaDe = (i: number) => (dosPaginas ? [{ translateX: posicion.interpolate({ inputRange: [0, 1], outputRange: i === 0 ? [0, -24] : [24, 0] }) }] : []);

  return (
    <View>
      <View
        {...deslizar.panHandlers}
        style={[estilos.lamina, { height: alto, backgroundColor: lamina.fondo }]}
        // La figura no se recorre con el lector: la lista de debajo dice lo mismo, completo.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, correrElCuerpo]}>
          {CORRIMIENTOS_DEL_CONTORNO.map(([dx, dy]) => (
            <Image key={`${dx},${dy}`} source={IMAGEN[sexo]} style={[lugar(dx, dy), { tintColor: lamina.contorno }]} resizeMode="stretch" />
          ))}
          <Image source={IMAGEN[sexo]} style={[lugar(), { opacity: OPACIDAD_DEL_CUERPO[tema] }]} resizeMode="stretch" />
          {/* Los sitios de cada página van con el cuerpo: se dibujan en el lugar de la primera página. */}
          {paginas.map((p, i) => {
            const dx = p.imagen.x - primera.imagen.x;
            return (
              <Animated.View key={`sitios-${p.pagina}`} style={[StyleSheet.absoluteFill, { opacity: opacidadDe(i) }]}>
                <Svg width={ancho} height={alto}>
                  {p.sitios.map((s) => (
                    <CapasDelSitio key={s.clave} sitio={{ cx: s.cx - dx, cy: s.cy, anillo: s.anillo, posterior: s.posterior }} colores={colores} />
                  ))}
                </Svg>
              </Animated.View>
            );
          })}
        </Animated.View>
        {paginas.map((p, i) => (
          <Animated.View key={`tarjetas-${p.pagina}`} pointerEvents={i === actual ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, { opacity: opacidadDe(i) }]}>
            <Svg width={ancho} height={alto} style={StyleSheet.absoluteFill} pointerEvents="none">
              {p.guias.map((g) => {
                const t = g.posterior ? GUIA_EN_EL_TELEFONO.posterior : GUIA_EN_EL_TELEFONO.normal;
                return (
                  <G key={`guia-${g.clave}`}>
                    <Path d={trazoDeLaGuia(g.desde, g.quiebre, g.hasta)} fill="none" stroke={colores[t.color]} strokeWidth={t.grosor} strokeDasharray={[...t.guiones]} />
                    <Circle cx={g.desde.x} cy={g.desde.y} r={t.radioDelPunto} fill={colores[t.colorDelPunto]} />
                  </G>
                );
              })}
            </Svg>
            <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { transform: entradaDe(i) }]}>
              {p.tarjetas.map((t) => (
                <TarjetaDelMapa key={t.clave} tarjeta={t} verSuProgreso={verSuProgreso} />
              ))}
            </Animated.View>
          </Animated.View>
        ))}
      </View>
      {dosPaginas ? (
        <View style={estilos.paginador} accessibilityRole="tablist" accessibilityLabel="Qué parte del cuerpo ver">
          {paginas.map((p, i) => (
            <Pressable
              key={p.pagina}
              accessibilityRole="tab"
              {...estadoParaElLector({ selected: i === actual })}
              accessibilityLabel={`${NOMBRE_DE_LA_PAGINA[p.pagina]}, ${i + 1} de ${paginas.length}`}
              onPress={() => ir(i)}
              style={({ pressed }) => [estilos.pagina, i === actual && estilos.paginaElegida, pressed && estilos.presionado]}
            >
              <View style={[estilos.puntoDeLaPagina, i === actual && estilos.puntoDeLaPaginaElegida]} />
              <Text style={[estilos.textoDeLaPagina, i === actual && estilos.textoDeLaPaginaElegida]}>{NOMBRE_DE_LA_PAGINA[p.pagina]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Una medida en la lámina: el nombre, el valor con la unidad más chica y el cambio contra la primera toma. */
function TarjetaDelMapa({ tarjeta: t, verSuProgreso }: { tarjeta: TarjetaDelCarrusel; verSuProgreso: (m: MedidaDeLaToma) => void }) {
  const { tema } = useApariencia();
  const lamina = laminaDe(tema);
  return (
    <Pressable
      onPress={() => verSuProgreso(t.medida)}
      style={({ pressed }) => ({
        position: 'absolute',
        left: t.x,
        top: t.y,
        width: t.ancho,
        height: t.alto,
        justifyContent: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: lamina.filo,
        backgroundColor: lamina.tarjeta,
        opacity: pressed ? 0.8 : 1,
        ...sombraDeVidrio(lamina.sombra),
      })}
    >
      <Text style={{ fontSize: t.letraDelNombre, lineHeight: 15, fontWeight: '500', color: lamina.detalle }} numberOfLines={t.lineasDelNombre} textBreakStrategy="balanced" android_hyphenationFrequency="normal">
        {t.rotulo}
      </Text>
      <Text style={{ fontSize: 16.5, lineHeight: 21, fontWeight: '800', color: lamina.nombre, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
        {t.numero}
        {t.unidad ? <Text style={{ fontSize: 12, fontWeight: '600', color: lamina.detalle }}>{` ${t.unidad}`}</Text> : null}
      </Text>
      <LineaDelCambio cambio={t.cambio} texto={t.textoDelCambio} color={lamina.detalle} lineas={t.lineasDelCambio} />
    </Pressable>
  );
}

/**
 * La figura, en lista, para TalkBack: cada medida de la figura con su valor y su cambio contra la primera toma, por
 * familia. Cada fila abre su progreso. Solo se dibuja con el lector prendido: a la vista, la figura ya lo dice.
 */
function ListaDelMapa({ toma, primera, verSuProgreso }: { toma: UltimaToma; primera: PrimeraToma; verSuProgreso: (m: MedidaDeLaToma) => void }) {
  const familias: readonly { readonly familia: FamiliaDeLaFigura; readonly titulo: string }[] = [
    { familia: 'PERIMETROS', titulo: COPY_ANTROPOMETRIA.perimetrosEnLaFigura },
    { familia: 'PLIEGUES', titulo: COPY_ANTROPOMETRIA.plieguesEnLaFigura },
  ];
  const porClave = new Map(toma.medidas.map((m) => [m.metrica, m]));
  return (
    <View style={estilos.lista}>
      <Rotulo>La figura, en lista</Rotulo>
      {familias.map(({ familia, titulo }) => {
        const reparto = repartirEnPaginas(familia, toma.medidas);
        const claves: readonly ClaveDeLaLamina[] = [...reparto.MIEMBROS, ...reparto.TRONCO];
        if (claves.length === 0) return null;
        return (
          <View key={familia}>
            <Text style={estilos.tituloDeLaLista} accessibilityRole="header">
              {titulo}
            </Text>
            {claves.map((clave) => {
              const m = porClave.get(clave)!;
              const cambio = cambioContraLaPrimera(m, toma.evaluacionId, primera);
              const lectura = lecturaDeLaMedida(ROTULO_EN_LA_LAMINA[clave], medidaConUnDecimal(m.actual.punto.value, m.actual.punto.unit), cambio, esPliegueDeLaCaraPosterior(clave));
              return (
                <Pressable key={clave} accessibilityRole="button" accessibilityLabel={lectura} accessibilityHint="Abre su progreso" onPress={() => verSuProgreso(m)} style={estilos.filaDeLaLista}>
                  <Text style={estilos.textoDeLaLista}>{lectura}</Text>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  controles: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 6, marginTop: 6 },
  suma: { marginLeft: 'auto', alignItems: 'flex-end' },
  textoDeLaSuma: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue, textAlign: 'right' },
  valorDeLaSuma: { fontWeight: '800', color: COLOR.texto },
  comparacion: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue, marginTop: 4 },
  lugarDeLaLamina: { marginTop: 8 },
  lamina: { borderRadius: 20, overflow: 'hidden' },
  lineaDelCambio: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  textoDelCambio: { flexShrink: 1, fontSize: 11.5, lineHeight: 15, fontVariant: ['tabular-nums'] },
  paginador: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 4, marginBottom: 4 },
  pagina: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 24 },
  paginaElegida: { backgroundColor: COLOR.superficieElevada },
  presionado: { opacity: 0.7 },
  puntoDeLaPagina: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLOR.borde },
  puntoDeLaPaginaElegida: { width: 18, backgroundColor: COLOR.acento },
  textoDeLaPagina: { fontSize: 14, fontWeight: '600', color: COLOR.tenue },
  textoDeLaPaginaElegida: { color: COLOR.texto },
  lista: { marginTop: 8 },
  tituloDeLaLista: { fontSize: 15, lineHeight: 21, fontWeight: '800', color: COLOR.texto, marginTop: 6 },
  filaDeLaLista: { minHeight: 48, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLOR.borde, paddingVertical: 6 },
  textoDeLaLista: { fontSize: 15, lineHeight: 21, color: COLOR.texto },
}));
