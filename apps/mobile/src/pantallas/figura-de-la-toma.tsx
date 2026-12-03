/**
 * APK · el mapa corporal: la figura de la lámina de Dirección con la toma elegida (DL-111; DL-117).
 *
 * Es el modo «Medición» del compositor (docs/direccion/LAMINA-DEL-COMPOSITOR.md) llevado al teléfono: la figura a la
 * derecha y, a la izquierda, las tarjetas del compositor con una fila por sitio medido —su valor y la diferencia con la
 * toma anterior comparable—, cada fila unida a su sitio por una guía. Perímetros y pliegues van por separado, como
 * Circunferencias y Pliegues en el compositor. Las posiciones, los rótulos, el orden de las tarjetas y el apilado son
 * los del compositor (`figura-de-lamina.ts`, en @be/domain); lo que cambia es la escala, para que el texto se lea.
 *
 * Dónde va cada cosa lo decide `composicion-de-la-figura.ts`, que también usa la maqueta del navegador. Con la letra de
 * la persona, si las tarjetas no entran, la figura pasa a números y los valores van en una lista debajo, que crece con
 * la letra sin tope (prueba de la 0.13.1: con la letra al máximo, los rótulos se cortaban).
 *
 * Anillos, puntos y guías se dibujan en SVG, con la receta de `dibujo-de-la-figura.ts`: cada anillo es una elipse de
 * verdad, con la mitad trasera punteada y la delantera llena (Dirección, 2026-10-01).
 *
 * **Selección coordinada** (tanda del 2026-10-03; cierre del 2026-10-04). Tocar una fila, un número o el sitio en la
 * figura elige esa medida: su guía y su sitio se resaltan, las demás guías se atenúan, y abajo aparece su detalle con
 * «Ver su progreso». Volver a tocarla la suelta. La relación no depende solo del color: la fila elegida lleva borde y
 * negrita, y su sitio, un aro propio. La medida elegida es la misma de Progreso y de los indicadores
 * (`mi-evolucion:medida`).
 *
 * **Los últimos datos** (DL-118, Dirección 2026-10-05). El mapa responde «¿cuáles son mis medidas más recientes?»: cada
 * fila lleva el nombre y el valor con su unidad, sin gráfico chico ni diferencia. El cambio y el progreso aparecen al
 * tocar, y en la vista Progreso, por zonas (`FiguraDeZona`, abajo). En Azul noche el cuerpo va atenuado, para que el
 * foco caiga en los valores y en los sitios.
 *
 * **Objetivos de 48 dp.** Las filas miden al menos 48 dp. En la figura, cada sitio responde hasta 24 dp de su dibujo,
 * sin agrandar lo que se ve (`sitioTocado`). Donde dos sitios quedan casi juntos, el toque no adivina: lo dice, y la
 * fila elige sin ambigüedad.
 *
 * **El mapa** (propuesta de Antropometría del 2026-12-02, A1). El cuerpo mide 286 dp (eran unos 432), centrado, y una
 * tarjeta de 96 × 56 dp por sitio lo rodea: los miembros a la izquierda y el tronco a la derecha. Con la toma de siempre,
 * la figura y sus valores entran en la primera pantalla de un teléfono de 360 × 800. Con la letra grande, la figura pasa
 * a números, como antes.
 *
 * **La figura sigue el sexo declarado** (DL-208, `figura-de-la-persona.ts`): lo elegido en la vista, después el sexo del
 * perfil, después lo último elegido en el teléfono y, si no hay nada, Hombre con el aviso «elegila». Se resuelve antes
 * del primer dibujo: no aparece un hombre que después cambia. Es solo el dibujo: no cambia ningún dato. Ubica, nunca
 * califica (RF-048; INV-06-06; DL-073): los colores distinguen capas del dibujo, nunca rangos, y la diferencia es un
 * número con signo. El lector de pantalla no recorre la figura: los mismos datos, completos, están en la lista de la
 * toma, en la pantalla que la contiene.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  colorDeLaCapa,
  COLORES_DE_LA_FIGURA,
  COPY_ANTROPOMETRIA,
  opacidadDeLaCapa,
  TARJETAS_DE_PERIMETROS,
  TARJETAS_DE_PLIEGUES,
  type ClaveDeLaLamina,
  type ColoresDeLaFigura,
  type MedidaDeLaToma,
  type SexoDeLaLamina,
  type SexoParaLosCalculos,
} from '@be/domain';
import { medidaConUnDecimal } from '../formato';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as TextoSvg } from 'react-native-svg';
import { useApariencia } from '../apariencia';
import { componerLaFigura, componerLaFiguraDeZona, familiaQueSeVe, MAPA, partesDelValor, sitioTocado, type ComposicionDeLaFigura, type FamiliaDeLaFigura, type FiguraDeLaZona, type SitioDeLaFigura, type TarjetaDeLaFigura } from '../composicion-de-la-figura';
import { ANILLO_EN_EL_TELEFONO, arcoDeLaElipse, GUIA_EN_EL_TELEFONO, PLIEGUE_EN_EL_TELEFONO, PLIEGUE_POSTERIOR_EN_EL_TELEFONO, trazoDeLaGuia } from '../dibujo-de-la-figura';
import { figuraGuardada, figuraQueSeDibuja, textosDeLaFigura, type FiguraDeLaPersona } from '../figura-de-la-persona';
import { useSeleccionRecordada } from '../lecturas';
import { PALETAS, type Tema } from '../tema';
import { esSitioDeLaFigura } from '../disposicion-de-la-toma';
import { Boton, Segmentos } from '../ui';
import { sombraDeVidrio } from '../vidrio';
import { textoDeLaClase, textoDelCambio } from './progreso-de-una-medida';

const IMAGEN: Readonly<Record<SexoDeLaLamina, ImageSourcePropType>> = {
  HOMBRE: require('../../assets/figura/hombre-entero.png') as ImageSourcePropType,
  MUJER: require('../../assets/figura/mujer-entero.png') as ImageSourcePropType,
};
/** Las figuras de cada tren, para Progreso (DL-118): las del compositor, con los mismos bytes que en @be/domain. */
const IMAGEN_DE_LA_ZONA: Readonly<Record<SexoDeLaLamina, Readonly<Record<'TREN_SUPERIOR' | 'TREN_INFERIOR', ImageSourcePropType>>>> = {
  HOMBRE: {
    TREN_SUPERIOR: require('../../assets/figura/hombre-tren-superior.png') as ImageSourcePropType,
    TREN_INFERIOR: require('../../assets/figura/hombre-tren-inferior.png') as ImageSourcePropType,
  },
  MUJER: {
    TREN_SUPERIOR: require('../../assets/figura/mujer-tren-superior.png') as ImageSourcePropType,
    TREN_INFERIOR: require('../../assets/figura/mujer-tren-inferior.png') as ImageSourcePropType,
  },
};
const CLAVE_DE_LA_FIGURA = 'be-figura-de-la-toma';

/**
 * Cuánto se ve el cuerpo (DL-118): en Azul noche, el blanco del cuerpo competía con los valores y el cian; atenuado, los
 * sitios conservan su contraste y la figura sigue siendo la de la marca. En Claro, el contorno ya lo separa del fondo.
 */
const OPACIDAD_DEL_CUERPO: Readonly<Record<Tema, number>> = { 'azul-noche': 0.8, claro: 1 };
/** Lo que mide el desvanecido donde la franja de una zona corta el cuerpo, en dp. */
const ALTO_DEL_DESVANECIDO = 28;

/** Si una medida de la toma se dibuja en la figura: un perímetro o un pliegue con sitio en la lámina. */
/** Si una medida tiene sitio en la figura (un perímetro o un pliegue que la lámina ubica). */
export const estaEnLaFigura = esSitioDeLaFigura;

/** El tema de la lámina que corresponde a cada apariencia de la APK (compositor: `light` y `blue`). */
const TEMA_DE_LA_LAMINA = { claro: 'CLARO', 'azul-noche': 'AZUL' } as const satisfies Readonly<Record<Tema, 'CLARO' | 'AZUL'>>;

/** Los colores de la lámina fuera del dibujo: tokens de cada tema (tema.ts), medidos por la prueba de contraste. */
const laminaDe = (tema: Tema) => {
  const p = PALETAS[tema];
  return {
    fondo: p.laminaFondo,
    tarjeta: p.laminaTarjeta,
    borde: p.laminaBorde,
    filo: p.laminaFilo,
    sombra: p.sombra,
    nombre: p.laminaNombre,
    valor: p.laminaValor,
    detalle: p.laminaDetalle,
    contorno: p.laminaContorno,
  };
};
type ColoresDeLamina = ReturnType<typeof laminaDe>;

/**
 * El contorno de la silueta: la misma imagen, teñida y corrida 1,25 dp en ocho direcciones, debajo del cuerpo. En Claro
 * separa el cuerpo blanco del fondo (medido: de 1,01:1 a 1,19:1 sin contorno; el contorno llega a 4:1).
 */
const CORRIMIENTOS_DEL_CONTORNO: readonly (readonly [number, number])[] = [
  [-1.25, 0],
  [1.25, 0],
  [0, -1.25],
  [0, 1.25],
  [-0.9, -0.9],
  [0.9, -0.9],
  [-0.9, 0.9],
  [0.9, 0.9],
];

export function FiguraDeLaToma({
  token,
  sexoDelPerfil,
  medidas,
  elegida,
  alElegir,
  verSuProgreso,
}: {
  token: string;
  /** DL-208: el sexo del perfil; `undefined` mientras se lee, `null` si no lo dijo o no se pudo leer. */
  sexoDelPerfil: SexoParaLosCalculos | null | undefined;
  medidas: readonly MedidaDeLaToma[];
  /** La medida elegida, la misma de Progreso y de los indicadores; `null` sin elección. */
  elegida: string | null;
  alElegir: (metrica: string | null) => void;
  verSuProgreso: (m: MedidaDeLaToma) => void;
}) {
  const { tema } = useApariencia();
  const { fontScale } = useWindowDimensions();
  const [sexo, setSexo] = useSexoDeLaFigura(token, sexoDelPerfil);
  const conValor = new Set(medidas.map((m) => m.metrica));
  const hayPerimetros = TARJETAS_DE_PERIMETROS.ENTERO.flat().some((c) => conValor.has(c));
  const hayPliegues = TARJETAS_DE_PLIEGUES.ENTERO.flat().some((c) => conValor.has(c));
  // Al entrar con una medida elegida en otra vista, se ve su familia.
  const [familia, setFamilia] = useState<FamiliaDeLaFigura>(() =>
    elegida !== null && (TARJETAS_DE_PLIEGUES.ENTERO.flat() as readonly string[]).includes(elegida) ? 'PLIEGUES' : hayPerimetros ? 'PERIMETROS' : 'PLIEGUES',
  );
  const familiaVisible = familiaQueSeVe(familia, hayPerimetros, hayPliegues);
  const [ancho, setAncho] = useState(0);
  // Los sitios que quedaron casi juntos bajo el último toque: la pantalla lo dice en vez de elegir uno al azar.
  const [juntos, setJuntos] = useState<readonly ClaveDeLaLamina[] | null>(null);

  if (!hayPerimetros && !hayPliegues) return null;

  // El mapa lleva el nombre y el valor: ni gráfico chico ni diferencia en las tarjetas. Sin la figura resuelta (DL-208),
  // todavía no se dibuja: así no aparece una y después la otra.
  const composicion = ancho > 0 && sexo ? componerLaFigura({ ancho, sexo: sexo.sexo, familia: familiaVisible, medidas, escalaDeLetra: fontScale, diferencias: false }) : null;
  const lamina = laminaDe(tema);
  // La elegida vale solo si está en la familia que se ve.
  const sitioElegido = composicion?.sitios.find((x) => x.clave === elegida) ?? null;
  const alternar = (clave: ClaveDeLaLamina) => {
    setJuntos(null);
    alElegir(elegida === clave ? null : clave);
  };
  const tocar = (x: number, y: number) => {
    if (!composicion) return;
    const toque = sitioTocado(composicion.sitios, x, y);
    if (toque?.tipo === 'sitio') alternar(toque.clave);
    else if (toque?.tipo === 'ambiguo') setJuntos(toque.claves);
  };
  const rotulosJuntos = juntos ? (composicion?.sitios ?? []).filter((s) => juntos.includes(s.clave)).map((s) => s.rotulo) : [];

  return (
    <View>
      {/* Una sola fila de controles arriba de la figura (AV2-20): la familia y, al lado, «Figura: Hombre | Mujer», con el
          rótulo a la vista. Debajo, la lámina, con la figura entera desde AV2-19 (ENCUADRE, en composicion-de-la-figura.ts). */}
      <ControlesDeLaFigura>
        {hayPerimetros && hayPliegues ? (
          <Segmentos
            compactos
            etiqueta={COPY_ANTROPOMETRIA.medidasDeLaFigura}
            opciones={[
              { valor: 'PERIMETROS', texto: COPY_ANTROPOMETRIA.perimetrosEnLaFigura },
              { valor: 'PLIEGUES', texto: COPY_ANTROPOMETRIA.plieguesEnLaFigura },
            ]}
            valor={familiaVisible}
            alElegir={setFamilia}
          />
        ) : null}
        <ElegirLaFigura sexo={sexo} alElegir={setSexo} />
      </ControlesDeLaFigura>
      <View style={{ backgroundColor: lamina.fondo, borderRadius: 18, overflow: 'hidden', marginTop: 6, marginBottom: 8 }}>
        {/* Mientras se resuelve la figura, la lámina guarda su lugar: lo de abajo no salta. */}
        <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} style={composicion ? null : { minHeight: MAPA.altoDelCuerpo + 20 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {composicion && sexo ? <Lamina composicion={composicion} sexo={sexo.sexo} tema={tema} elegida={sitioElegido?.clave ?? null} alternar={alternar} tocar={tocar} /> : null}
        </View>
      </View>
      {/* Con números, los valores van acá abajo y crecen con la letra. El lector de pantalla tiene la lista completa de la
          toma, más abajo en la pantalla, y no recorre esta. */}
      {composicion?.modo === 'NUMEROS' ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ListaDeNumeros sitios={composicion.sitios} ficha={composicion.ficha} lamina={lamina} elegida={sitioElegido?.clave ?? null} alternar={alternar} />
        </View>
      ) : null}
      {rotulosJuntos.length > 1 ? (
        <Text style={{ fontSize: 14, lineHeight: 20, color: lamina.detalle, marginBottom: 6 }} accessibilityLiveRegion="polite">
          {`Ahí quedan juntos ${rotulosJuntos.join(' y ')}: tocá su fila para elegir uno.`}
        </Text>
      ) : null}
      {sitioElegido ? <DetalleDelSitio medida={sitioElegido.medida} rotulo={sitioElegido.rotulo} lamina={lamina} verSuProgreso={verSuProgreso} /> : null}
    </View>
  );
}

/**
 * La figura de la persona, la misma en el mapa y en Progreso (DL-208, `figura-de-la-persona.ts`): lo elegido en la vista
 * (se recuerda mientras dure la sesión), el sexo del perfil, lo último elegido en este teléfono o, si no hay nada, Hombre
 * con «elegila». Es `null` hasta que se sabe todo eso: la pantalla no dibuja una figura y después la otra. Elegir una
 * vale para la vista y queda como «lo último elegido». Es solo el dibujo: no cambia ningún dato.
 */
export function useSexoDeLaFigura(token: string, sexoDelPerfil: SexoParaLosCalculos | null | undefined): readonly [FiguraDeLaPersona | null, (s: SexoDeLaLamina) => void] {
  const [enLaVista, setEnLaVista] = useSeleccionRecordada<SexoDeLaLamina | null>(token, 'mi-evolucion:figura', null);
  // `undefined` mientras se lee lo guardado.
  const [ultima, setUltima] = useState<SexoDeLaLamina | null | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    AsyncStorage.getItem(CLAVE_DE_LA_FIGURA)
      .then((v) => {
        if (vigente) setUltima(figuraGuardada(v));
      })
      .catch(() => {
        if (vigente) setUltima(null);
      });
    return () => {
      vigente = false;
    };
  }, []);
  const elegir = useCallback(
    (s: SexoDeLaLamina) => {
      setEnLaVista(s);
      setUltima(s);
      AsyncStorage.setItem(CLAVE_DE_LA_FIGURA, s).catch(() => undefined);
    },
    [setEnLaVista],
  );
  const resuelta = enLaVista !== null || (sexoDelPerfil !== undefined && ultima !== undefined);
  const figura = resuelta ? figuraQueSeDibuja({ enLaVista, delPerfil: sexoDelPerfil ?? null, ultima: ultima ?? null }) : null;
  return [figura, elegir] as const;
}

/**
 * La fila de controles de la figura (AV2-20), en el mapa y en Progreso: los controles juntos, arriba, y si no entran en
 * una línea (letra grande, 360 dp), el segundo baja.
 */
export function ControlesDeLaFigura({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6, marginTop: 6 }}>{children}</View>;
}

/**
 * El control de la figura, arriba del dibujo y con su rótulo a la vista (AV2-20): «Figura: Mujer», un solo toque de
 * 48 dp que pasa a la otra figura (propuesta del 2026-12-02: entra en la misma fila que «Perímetros | Pliegues»). Con la
 * figura por omisión dice además «· elegila». TalkBack lee de dónde sale («según tu perfil») y que es solo el dibujo.
 * Mientras la figura se resuelve, guarda su lugar.
 */
export function ElegirLaFigura({ sexo, alElegir }: { sexo: FiguraDeLaPersona | null; alElegir: (s: SexoDeLaLamina) => void }) {
  const { tema } = useApariencia();
  const paleta = PALETAS[tema];
  if (!sexo) return <View style={{ minHeight: 48, minWidth: 112 }} />;
  const textos = textosDeLaFigura(sexo);
  return (
    <Pressable
      onPress={() => alElegir(textos.otra)}
      accessibilityRole="button"
      accessibilityLabel={textos.paraLeer}
      accessibilityHint={textos.pista}
      style={({ pressed }) => [{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 4 }, pressed && { opacity: 0.7 }]}
    >
      <Text style={{ fontSize: 14, lineHeight: 20, color: paleta.tenue }}>
        <Text style={{ fontWeight: '700' }}>{`${COPY_ANTROPOMETRIA.figura}:`}</Text>
        <Text style={{ fontWeight: '800', color: paleta.acento }}>{` ${textos.nombre}`}</Text>
        {textos.aviso ? <Text>{` · ${textos.aviso}`}</Text> : null}
      </Text>
    </Pressable>
  );
}

/**
 * El detalle de un sitio del mapa, al tocarlo: el valor, el cambio respecto de la anterior comparable con su fecha, la
 * clase del dato si no es medido, y «Ver su progreso», que abre la vista Progreso en su zona.
 */
function DetalleDelSitio({ medida, rotulo, lamina, verSuProgreso }: { medida: MedidaDeLaToma; rotulo: string; lamina: ColoresDeLamina; verSuProgreso: (m: MedidaDeLaToma) => void }) {
  const clase = textoDeLaClase(medida);
  return (
    <View style={{ borderRadius: 14, borderWidth: 1, borderColor: lamina.valor, backgroundColor: lamina.tarjeta, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8 }}>
      <View accessible accessibilityLiveRegion="polite">
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '800', color: lamina.nombre }}>{`${rotulo}: ${medidaConUnDecimal(medida.actual.punto.value, medida.actual.punto.unit)}`}</Text>
        <Text style={{ fontSize: 14, lineHeight: 20, color: lamina.detalle, marginTop: 2 }}>{textoDelCambio(medida)}</Text>
        {clase ? <Text style={{ fontSize: 14, lineHeight: 20, color: lamina.detalle, marginTop: 2 }}>{clase}</Text> : null}
      </View>
      <Boton texto="Ver su progreso" tipo="enlace" onPress={() => verSuProgreso(medida)} />
    </View>
  );
}

function Lamina({
  composicion,
  sexo,
  tema,
  elegida,
  alternar,
  tocar,
}: {
  composicion: ComposicionDeLaFigura;
  sexo: SexoDeLaLamina;
  tema: Tema;
  elegida: ClaveDeLaLamina | null;
  alternar: (clave: ClaveDeLaLamina) => void;
  tocar: (x: number, y: number) => void;
}) {
  const colores = COLORES_DE_LA_FIGURA[TEMA_DE_LA_LAMINA[tema]];
  const lamina = laminaDe(tema);
  const { ancho, alto, imagen, tarjetas, guias, sitios, modo, ficha } = composicion;
  const lugar = (dx = 0, dy = 0) => ({ position: 'absolute' as const, left: imagen.x + dx, top: imagen.y + dy, width: imagen.ancho, height: imagen.alto });

  return (
    <View style={{ height: alto, overflow: 'hidden' }}>
      {CORRIMIENTOS_DEL_CONTORNO.map(([dx, dy]) => (
        <Image key={`${dx},${dy}`} source={IMAGEN[sexo]} style={[lugar(dx, dy), { tintColor: lamina.contorno }]} resizeMode="stretch" />
      ))}
      <Image source={IMAGEN[sexo]} style={[lugar(), { opacity: OPACIDAD_DEL_CUERPO[tema] }]} resizeMode="stretch" />
      {/* Un solo dibujo encima del cuerpo, con las guías y los sitios; las tarjetas van encima de todo. Los sitios van
          después de las guías: alguna guía pasa junto al punto de otro sitio y así pasa por detrás, sin taparlo. */}
      <Svg width={ancho} height={alto} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        {guias.map((g) => {
          const t = g.posterior ? GUIA_EN_EL_TELEFONO.posterior : GUIA_EN_EL_TELEFONO.normal;
          // Con una medida elegida, su guía se resalta y las demás se atenúan; sin elección, todas igual.
          const opacidad = elegida === null ? 1 : g.clave === elegida ? 1 : 0.2;
          const grosor = g.clave === elegida ? t.grosor + 0.9 : t.grosor;
          return (
            <G key={`guia-${g.clave}`} opacity={opacidad}>
              <Path d={trazoDeLaGuia(g.desde, g.quiebre, g.hasta)} fill="none" stroke={colores[t.color]} strokeWidth={grosor} strokeDasharray={[...t.guiones]} />
              <Circle cx={g.desde.x + 0.5} cy={g.desde.y} r={t.radioDelPunto} fill={colores[t.colorDelPunto]} />
            </G>
          );
        })}
        {sitios.map((s) => (
          <CapasDelSitio key={s.clave} sitio={s} colores={colores} />
        ))}
        {/* El aro de la elegida: una forma propia, no solo un color. */}
        {sitios
          .filter((s) => s.clave === elegida)
          .map((s) =>
            s.anillo ? (
              <Ellipse key={`elegida-${s.clave}`} cx={s.cx} cy={s.cy} rx={s.anillo.rx + 5} ry={s.anillo.ry + 5} fill="none" stroke={lamina.valor} strokeWidth={2} />
            ) : (
              <Circle key={`elegida-${s.clave}`} cx={s.cx} cy={s.cy} r={11} fill="none" stroke={lamina.valor} strokeWidth={2} />
            ),
          )}
        {modo === 'NUMEROS'
          ? tarjetas.map((t) => {
              const f = t.filas[0]!;
              return <Ficha key={`ficha-${f.sitio.clave}`} x={t.x + 2 + ficha / 2} y={f.y} diametro={ficha} numero={f.sitio.numero} lamina={lamina} />;
            })
          : null}
      </Svg>
      {/* Tocar la figura elige el sitio más cercano, hasta 24 dp de su dibujo: un objetivo de 48 dp sin agrandar lo que se
          ve. Donde dos sitios quedan casi juntos, no elige ninguno (sitioTocado). Las tarjetas van después, encima: sus
          filas reciben su propio toque. */}
      <Pressable onPress={(e) => tocar(e.nativeEvent.locationX, e.nativeEvent.locationY)} style={{ position: 'absolute', left: 0, top: 0, width: ancho, height: alto }} accessible={false} />
      {modo === 'TARJETAS'
        ? tarjetas.map((t) => <TarjetaDelMapa key={`tarjeta-${t.filas[0]!.sitio.clave}`} tarjeta={t} lamina={lamina} elegida={t.filas[0]!.sitio.clave === elegida} alternar={alternar} />)
        : null}
    </View>
  );
}

/**
 * La tarjeta de un sitio en el mapa (A1): 96 × 56 dp o más, el nombre arriba y el valor abajo, con la unidad más chica.
 * Toda la tarjeta es el objetivo táctil de su sitio. La elegida lleva un borde propio y el nombre en negrita, no solo un
 * color. La composición fijó su lugar y su alto, y cuántas líneas lleva el nombre: nunca se corta con «…».
 */
function TarjetaDelMapa({
  tarjeta,
  lamina,
  elegida,
  alternar,
}: {
  tarjeta: TarjetaDeLaFigura;
  lamina: ColoresDeLamina;
  elegida: boolean;
  alternar: (clave: ClaveDeLaLamina) => void;
}) {
  const fila = tarjeta.filas[0]!;
  const { sitio } = fila;
  const { numero: cifra, unidad } = partesDelValor(sitio.valor);
  return (
    <Pressable
      onPress={() => alternar(sitio.clave)}
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      style={({ pressed }) => ({
        position: 'absolute',
        left: tarjeta.x,
        top: tarjeta.y,
        width: tarjeta.ancho,
        height: tarjeta.alto,
        justifyContent: 'center',
        paddingHorizontal: MAPA.relleno.horizontal - (elegida ? 1.5 : 0),
        paddingVertical: MAPA.relleno.vertical - (elegida ? 1.5 : 0),
        borderRadius: 12,
        borderWidth: elegida ? 2 : StyleSheet.hairlineWidth,
        borderColor: elegida ? lamina.valor : lamina.filo,
        backgroundColor: lamina.tarjeta,
        opacity: pressed ? 0.8 : 1,
        ...sombraDeVidrio(lamina.sombra),
      })}
    >
      <Text style={{ fontSize: MAPA.letra.nombre, lineHeight: MAPA.interlinea.nombre, color: lamina.nombre, fontWeight: elegida ? '800' : '600' }} numberOfLines={fila.lineasDelRotulo}>
        {sitio.rotulo}
      </Text>
      <Text style={{ fontSize: MAPA.letra.valor, lineHeight: MAPA.interlinea.valor, fontWeight: '800', color: lamina.valor, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
        {cifra}
        {unidad ? <Text style={{ fontSize: MAPA.letra.unidad, fontWeight: '600', color: lamina.detalle }}>{` ${unidad}`}</Text> : null}
      </Text>
      {/* La diferencia, si la composición la pide; el mapa de DL-118 no la pide. */}
      {sitio.diferencia ? <Text style={{ fontSize: MAPA.letra.diferencia, lineHeight: MAPA.interlinea.diferencia, color: lamina.detalle }}>{sitio.diferencia}</Text> : null}
    </Pressable>
  );
}

/** La ficha de un número, en la columna de la izquierda: el mismo número que en la lista de abajo. */
function Ficha({ x, y, diametro, numero, lamina }: { x: number; y: number; diametro: number; numero: number; lamina: ColoresDeLamina }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={diametro / 2} fill={lamina.tarjeta} stroke={lamina.borde} strokeWidth={1} />
      <TextoSvg x={x} y={y + diametro * 0.18} fontSize={diametro * 0.5} fontWeight="700" fill={lamina.valor} textAnchor="middle">
        {String(numero)}
      </TextoSvg>
    </G>
  );
}

/**
 * Con números, los valores de la figura: el número, el rótulo y el valor (y la diferencia, si la composición la pide). Es
 * texto común, que crece con la letra sin tope; si el valor no entra al lado del rótulo, baja a la línea siguiente.
 */
function ListaDeNumeros({
  sitios,
  ficha,
  lamina,
  elegida,
  alternar,
}: {
  sitios: readonly SitioDeLaFigura[];
  ficha: number;
  lamina: ColoresDeLamina;
  elegida: ClaveDeLaLamina | null;
  alternar: (clave: ClaveDeLaLamina) => void;
}) {
  return (
    <View style={{ backgroundColor: lamina.fondo, borderRadius: 16, padding: 10, marginBottom: 8 }}>
      <Text style={{ fontSize: 14, fontWeight: '700', color: lamina.nombre, marginBottom: 6 }}>{COPY_ANTROPOMETRIA.numerosDeLaFigura}</Text>
      {sitios.map((s) => (
        <Pressable
          key={s.clave}
          onPress={() => alternar(s.clave)}
          accessibilityRole="button"
          accessibilityState={{ selected: s.clave === elegida }}
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 48, paddingVertical: 6, paddingHorizontal: 4, borderTopWidth: s.numero === 1 ? 0 : 1, borderTopColor: lamina.borde, borderRadius: 8, borderWidth: s.clave === elegida ? 1 : 0, borderColor: lamina.valor }}
        >
          <View style={{ width: ficha, height: ficha, borderRadius: ficha / 2, borderWidth: 1, borderColor: lamina.borde, backgroundColor: lamina.tarjeta, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: lamina.valor }} maxFontSizeMultiplier={1.6}>
              {String(s.numero)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 10 }}>
              <Text style={{ fontSize: 15, color: lamina.nombre, flexShrink: 1 }}>{s.rotulo}</Text>
              <Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: lamina.valor }}>{s.valor}</Text>
                {s.diferencia ? <Text style={{ fontSize: 14, color: lamina.detalle }}>{`  ${s.diferencia}`}</Text> : null}
              </Text>
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Las capas de un sitio (`dibujo-de-la-figura.ts`), de abajo hacia arriba: un anillo es una elipse partida en su mitad
 * trasera y su mitad delantera; un punto, círculos concéntricos. Una capa sin color en el tema no se dibuja.
 */
function CapasDelSitio({ sitio, colores }: { sitio: Pick<SitioDeLaFigura, 'cx' | 'cy' | 'anillo' | 'posterior'>; colores: ColoresDeLaFigura }) {
  const capas = sitio.anillo ? ANILLO_EN_EL_TELEFONO : sitio.posterior ? PLIEGUE_POSTERIOR_EN_EL_TELEFONO : PLIEGUE_EN_EL_TELEFONO;
  return (
    <G>
      {capas.map((capa, i) => {
        const color = colorDeLaCapa(capa, colores);
        if (!color) return null;
        const opacidad = opacidadDeLaCapa(capa, colores);
        // Un trazo punteado termina en recto; uno lleno, redondeado, así el resplandor se cierra suave en las puntas.
        const pintura =
          capa.grosor === undefined
            ? { fill: color }
            : capa.guiones
              ? { fill: 'none', stroke: color, strokeWidth: capa.grosor, strokeDasharray: [...capa.guiones] }
              : { fill: 'none', stroke: color, strokeWidth: capa.grosor, strokeLinecap: 'round' as const };
        if (sitio.anillo && capa.tramo && capa.tramo !== 'COMPLETO') {
          return <Path key={i} d={arcoDeLaElipse({ cx: sitio.cx, cy: sitio.cy, rx: sitio.anillo.rx, ry: sitio.anillo.ry }, capa.tramo)} opacity={opacidad} {...pintura} />;
        }
        if (capa.radio !== undefined) return <Circle key={i} cx={sitio.cx} cy={sitio.cy} r={capa.radio} opacity={opacidad} {...pintura} />;
        return null;
      })}
    </G>
  );
}

// ─── La figura de una zona, en Progreso (DL-118) ─────────────────────────────────────────────────────────────────────

/**
 * La figura de una zona: el tren del compositor (superior para el torso, inferior para las piernas), con un número por
 * sitio en una columna a la izquierda, unido por su guía. Las tarjetas de Progreso, debajo, llevan los mismos números.
 * Tocar un sitio o su número lo elige; donde dos sitios quedan casi juntos, el toque no adivina y lo dice. Es el mismo
 * dibujo del mapa: los mismos anillos, puntos y guías, y el cuerpo atenuado en Azul noche.
 */
export function FiguraDeZona({
  familia,
  encuadre,
  claves,
  clavesDeLaZona,
  maximoDeNumeros,
  sexo,
  elegida,
  alElegir,
}: {
  familia: FamiliaDeLaFigura;
  encuadre: 'TREN_SUPERIOR' | 'TREN_INFERIOR';
  claves: readonly ClaveDeLaLamina[];
  clavesDeLaZona: readonly ClaveDeLaLamina[];
  /** Cuántos números tiene el panel más largo de la zona: el cuerpo no se mueve al cambiar de panel. */
  maximoDeNumeros: number;
  sexo: SexoDeLaLamina;
  elegida: string | null;
  alElegir: (clave: ClaveDeLaLamina | null) => void;
}) {
  const { tema } = useApariencia();
  const { fontScale, height } = useWindowDimensions();
  const [ancho, setAncho] = useState(0);
  const [juntos, setJuntos] = useState<readonly ClaveDeLaLamina[] | null>(null);
  // La franja mide hasta un 30 % del alto de la pantalla, entre 200 y 280 dp: con ella se ven las primeras tarjetas
  // (ajuste de Dirección del 2026-10-05).
  const altoMaximo = Math.min(280, Math.max(200, Math.round(height * 0.3)));
  const figura: FiguraDeLaZona | null = ancho > 0 ? componerLaFiguraDeZona({ ancho, sexo, familia, encuadre, claves, clavesDeLaZona, escalaDeLetra: fontScale, altoMaximo, maximoDeNumeros }) : null;
  const colores = COLORES_DE_LA_FIGURA[TEMA_DE_LA_LAMINA[tema]];
  const lamina = laminaDe(tema);
  const alternar = (clave: ClaveDeLaLamina) => {
    setJuntos(null);
    alElegir(elegida === clave ? null : clave);
  };
  const tocar = (x: number, y: number) => {
    if (!figura) return;
    // Un número elige su sitio sin ambigüedad.
    const ficha = figura.fichas.find((f) => Math.hypot(x - f.x, y - f.y) <= figura.ficha / 2 + 12);
    if (ficha) return alternar(ficha.clave);
    const toque = sitioTocado(figura.sitios, x, y);
    if (toque?.tipo === 'sitio') alternar(toque.clave);
    else if (toque?.tipo === 'ambiguo') setJuntos(toque.claves);
  };
  const rotulosJuntos = juntos && figura ? figura.sitios.filter((s) => juntos.includes(s.clave)).map((s) => `${s.numero} (${s.rotulo})`) : [];
  return (
    <View>
      <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {figura ? (
          <View style={{ height: figura.alto, overflow: 'hidden' }}>
            {CORRIMIENTOS_DEL_CONTORNO.map(([dx, dy]) => (
              <Image
                key={`${dx},${dy}`}
                source={IMAGEN_DE_LA_ZONA[sexo][encuadre]}
                style={{ position: 'absolute', left: figura.imagen.x + dx, top: figura.imagen.y + dy, width: figura.imagen.ancho, height: figura.imagen.alto, tintColor: lamina.contorno }}
                resizeMode="stretch"
              />
            ))}
            <Image
              source={IMAGEN_DE_LA_ZONA[sexo][encuadre]}
              style={{ position: 'absolute', left: figura.imagen.x, top: figura.imagen.y, width: figura.imagen.ancho, height: figura.imagen.alto, opacity: OPACIDAD_DEL_CUERPO[tema] }}
              resizeMode="stretch"
            />
            {/* Donde la franja corta el cuerpo, se desvanece en el fondo de la lámina: no es un borde del cuerpo. Va debajo de
                los sitios, las guías y los números, que no se atenúan. */}
            {figura.cortadaArriba || figura.cortadaAbajo ? (
              <Svg width={ancho} height={figura.alto} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
                <Defs>
                  <LinearGradient id={`franja-arriba-${tema}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={lamina.fondo} stopOpacity={1} />
                    <Stop offset="1" stopColor={lamina.fondo} stopOpacity={0} />
                  </LinearGradient>
                  <LinearGradient id={`franja-abajo-${tema}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={lamina.fondo} stopOpacity={0} />
                    <Stop offset="1" stopColor={lamina.fondo} stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                {figura.cortadaArriba ? <Rect x={0} y={0} width={ancho} height={ALTO_DEL_DESVANECIDO} fill={`url(#franja-arriba-${tema})`} /> : null}
                {figura.cortadaAbajo ? <Rect x={0} y={figura.alto - ALTO_DEL_DESVANECIDO} width={ancho} height={ALTO_DEL_DESVANECIDO} fill={`url(#franja-abajo-${tema})`} /> : null}
              </Svg>
            ) : null}
            <Svg width={ancho} height={figura.alto} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
              {figura.guias.map((g) => {
                const t = g.posterior ? GUIA_EN_EL_TELEFONO.posterior : GUIA_EN_EL_TELEFONO.normal;
                const opacidad = elegida === null ? 1 : g.clave === elegida ? 1 : 0.25;
                const grosor = g.clave === elegida ? t.grosor + 0.9 : t.grosor;
                return (
                  <G key={`guia-${g.clave}`} opacity={opacidad}>
                    <Path d={trazoDeLaGuia(g.desde, g.quiebre, g.hasta)} fill="none" stroke={colores[t.color]} strokeWidth={grosor} strokeDasharray={[...t.guiones]} />
                  </G>
                );
              })}
              {figura.sitios.map((s) => (
                <CapasDelSitio key={s.clave} sitio={s} colores={colores} />
              ))}
              {figura.sitios
                .filter((s) => s.clave === elegida)
                .map((s) =>
                  s.anillo ? (
                    <Ellipse key={`elegida-${s.clave}`} cx={s.cx} cy={s.cy} rx={s.anillo.rx + 5} ry={s.anillo.ry + 5} fill="none" stroke={lamina.valor} strokeWidth={2} />
                  ) : (
                    <Circle key={`elegida-${s.clave}`} cx={s.cx} cy={s.cy} r={11} fill="none" stroke={lamina.valor} strokeWidth={2} />
                  ),
                )}
              {figura.fichas.map((f) => (
                <G key={`ficha-${f.clave}`}>
                  <Ficha x={f.x} y={f.y} diametro={figura.ficha} numero={f.numero} lamina={lamina} />
                  {f.clave === elegida ? <Circle cx={f.x} cy={f.y} r={figura.ficha / 2 + 3} fill="none" stroke={lamina.valor} strokeWidth={2} /> : null}
                </G>
              ))}
            </Svg>
            <Pressable onPress={(e) => tocar(e.nativeEvent.locationX, e.nativeEvent.locationY)} style={{ position: 'absolute', left: 0, top: 0, width: ancho, height: figura.alto }} accessible={false} />
          </View>
        ) : null}
      </View>
      {rotulosJuntos.length > 1 ? (
        <Text style={{ fontSize: 14, lineHeight: 20, color: lamina.detalle, marginHorizontal: 10, marginBottom: 6 }} accessibilityLiveRegion="polite">
          {`Ahí quedan juntos ${rotulosJuntos.join(' y ')}: tocá su número o su tarjeta para elegir uno.`}
        </Text>
      ) : null}
    </View>
  );
}

