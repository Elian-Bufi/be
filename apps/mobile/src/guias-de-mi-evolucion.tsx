/**
 * Las guías de la primera vez de «Mi evolución», una por pestaña (maqueta de la app aprobada por Dirección el
 * 2026-12-03, sección 8). Cada una muestra un ejemplo con datos genéricos —no son de ninguna persona— y sus pasos; el
 * último, el del (?) de la cabecera, lo suma `pasosConElFinal`. La pieza que las muestra es `guia-en-la-pantalla.tsx`.
 *
 * Los ejemplos se dibujan con las mismas formas de la pantalla (el recuadro con su selector, las zonas, las tarjetas del
 * mapa, los indicadores), sin tocar la API. Ubican, no califican: el cambio es un número con signo y una flecha del mismo
 * color para subir y para bajar.
 */
import { COPY_ANTROPOMETRIA } from '@be/domain';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { VistaVisible } from './disposicion-de-la-toma';
import { ObjetivoDeLaGuia, type DefinicionDeGuia } from './guia-en-la-pantalla';
import { Icono } from './icono';
import { VISTAS_DE_MI_EVOLUCION } from './pasos-de-las-ayudas';
import { COLOR, estilosPorTema, Segmentos } from './ui';
import { sombraDeVidrio } from './vidrio';

const nada = () => undefined;

/** Un gráfico de ejemplo: seis tomas, la línea y el último punto más grande. */
function GraficoDeEjemplo({ valores, ancho = 280, alto = 70 }: { valores: readonly number[]; ancho?: number; alto?: number }) {
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const x = (i: number) => 8 + (i * (ancho - 16)) / (valores.length - 1);
  const y = (v: number) => 8 + (alto - 16) * (1 - (v - min) / Math.max(0.0001, max - min));
  const trazo = valores.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <Svg width="100%" height={alto} viewBox={`0 0 ${ancho} ${alto}`} preserveAspectRatio="none">
      <Path d={trazo} fill="none" stroke={COLOR.acento} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {valores.map((v, i) => (
        <Circle key={i} cx={x(i)} cy={y(v)} r={i === valores.length - 1 ? 5 : 3.5} fill={COLOR.acento} />
      ))}
    </Svg>
  );
}

/** Una línea de cambio de ejemplo: la flecha y el texto. */
function Cambio({ flecha, texto }: { flecha: 'sube' | 'baja'; texto: string }) {
  return (
    <View style={estilos.cambio}>
      <Icono nombre={flecha} tamano={15} tono="acento" />
      <Text style={estilos.textoTenue}>{texto}</Text>
    </View>
  );
}

function EjemploDeProgreso() {
  return (
    <View style={estilos.columna}>
      <View style={estilos.tarjeta}>
        <ObjetivoDeLaGuia clave="selector">
          <Segmentos
            compactos
            etiqueta="Qué medida ver en el gráfico"
            opciones={[
              { valor: 'peso', texto: 'Peso' },
              { valor: 'cintura', texto: 'Cintura' },
              { valor: 'pliegues', texto: 'Pliegues' },
            ]}
            valor="peso"
            alElegir={nada}
          />
        </ObjetivoDeLaGuia>
        <ObjetivoDeLaGuia clave="cifra">
          <Text style={estilos.nombre}>Peso</Text>
          <View style={estilos.cifra}>
            <Text style={estilos.valorGrande}>
              70,6<Text style={estilos.unidad}> kg</Text>
            </Text>
            <Cambio flecha="baja" texto="−1,8 kg desde la primera toma" />
          </View>
        </ObjetivoDeLaGuia>
        <GraficoDeEjemplo valores={[72.4, 72.0, 71.6, 71.5, 71.0, 70.6]} />
      </View>
      <ObjetivoDeLaGuia clave="zonas">
        <Text style={estilos.titulo}>Por zona, en el tiempo</Text>
        {[
          ['1', 'Cintura', '78,2 cm', 'baja', '−2,1 cm'],
          ['2', 'Cadera', '96,0 cm', 'sube', '+0,4 cm'],
        ].map(([n, nombre, valor, flecha, cambio]) => (
          <View key={n} style={estilos.zona}>
            <View style={estilos.numero}>
              <Text style={estilos.textoDelNumero}>{n}</Text>
            </View>
            <Text style={estilos.nombreDeLaZona}>{nombre}</Text>
            <View style={estilos.alFinal}>
              <Text style={estilos.valorChico}>{valor}</Text>
              <Cambio flecha={flecha as 'sube' | 'baja'} texto={cambio!} />
            </View>
          </View>
        ))}
      </ObjetivoDeLaGuia>
    </View>
  );
}

const FIGURA = require('../assets/figura/mujer-entero.png');

function EjemploDelMapa() {
  return (
    <View style={estilos.columna}>
      <ObjetivoDeLaGuia clave="familia">
        <Segmentos
          compactos
          etiqueta={COPY_ANTROPOMETRIA.medidasDeLaFigura}
          opciones={[
            { valor: 'PERIMETROS', texto: COPY_ANTROPOMETRIA.perimetrosEnLaFigura },
            { valor: 'PLIEGUES', texto: COPY_ANTROPOMETRIA.plieguesEnLaFigura },
          ]}
          valor="PERIMETROS"
          alElegir={nada}
        />
      </ObjetivoDeLaGuia>
      <View style={estilos.laminaDeEjemplo}>
        <ObjetivoDeLaGuia clave="tarjetas">
          <View style={estilos.columnaDeTarjetas}>
            {[
              ['Brazo contraído', '30,1', 'sube', '+1,2 cm'],
              ['Muslo medio', '55,6', 'sube', '+1,4 cm'],
              ['Pantorrilla', '35,6', 'sube', '+0,6 cm'],
            ].map(([nombre, valor, flecha, cambio]) => (
              <View key={nombre} style={estilos.tarjetaDelMapa}>
                <Text style={estilos.textoTenue}>{nombre}</Text>
                <Text style={estilos.valorChico}>
                  {valor}
                  <Text style={estilos.unidad}> cm</Text>
                </Text>
                <Cambio flecha={flecha as 'sube' | 'baja'} texto={cambio!} />
              </View>
            ))}
          </View>
        </ObjetivoDeLaGuia>
        <Image source={FIGURA} style={estilos.figura} resizeMode="contain" />
      </View>
      <ObjetivoDeLaGuia clave="paginas">
        <View style={estilos.paginador}>
          <View style={[estilos.pagina, estilos.paginaElegida]}>
            <Text style={estilos.textoDeLaPagina}>Miembros</Text>
          </View>
          <View style={estilos.pagina}>
            <Text style={estilos.textoTenue}>Tronco</Text>
          </View>
        </View>
      </ObjetivoDeLaGuia>
    </View>
  );
}

function EjemploDeIndicadores() {
  return (
    <View style={estilos.columna}>
      <ObjetivoDeLaGuia clave="mediciones">
        <Text style={estilos.rotulo}>MEDICIONES</Text>
        <View style={estilos.tarjeta}>
          <Text style={estilos.nombre}>Peso</Text>
          <Text style={estilos.valorGrande}>
            70,6<Text style={estilos.unidad}> kg</Text>
          </Text>
          <Cambio flecha="baja" texto="−1,8 kg desde la primera toma" />
        </View>
      </ObjetivoDeLaGuia>
      <ObjetivoDeLaGuia clave="resultados">
        <Text style={estilos.rotulo}>RESULTADOS DE LAS FÓRMULAS</Text>
        <View style={estilos.tarjeta}>
          <Text style={estilos.nombre}>Índice de masa corporal</Text>
          <Text style={estilos.valorGrande}>
            23,1<Text style={estilos.unidad}> kg/m²</Text>
          </Text>
          <Cambio flecha="baja" texto="−0,6 desde la primera toma" />
          <View style={estilos.estimacion}>
            <Text style={estilos.textoTenue}>Estimación</Text>
          </View>
        </View>
      </ObjetivoDeLaGuia>
    </View>
  );
}

/** La guía de cada pestaña de «Mi evolución». Las claves se guardan en el teléfono: no se cambian. */
export const GUIAS_DE_MI_EVOLUCION: Readonly<Record<VistaVisible, DefinicionDeGuia>> = {
  MAPA: {
    clave: 'mi-evolucion:mapa',
    Ejemplo: () => <EjemploDelMapa />,
    pasos: [
      { objetivo: 'familia', titulo: 'Perímetros o pliegues', texto: 'Elegí qué medidas ver sobre la figura.' },
      { objetivo: 'tarjetas', titulo: 'Cada medida, junto a su sitio', texto: 'Cada tarjeta dice el valor de la toma y cuánto cambió desde la primera. Tocala para ver su progreso.' },
      { objetivo: 'paginas', titulo: 'Miembros y tronco', texto: 'Deslizá la figura o tocá «Miembros» y «Tronco»: el cuerpo se corre y cambian las medidas.' },
    ],
  },
  PROGRESO: {
    clave: 'mi-evolucion:progreso',
    Ejemplo: () => <EjemploDeProgreso />,
    pasos: [
      { objetivo: 'selector', titulo: 'Elegí qué mirar', texto: 'Tocá Peso, Cintura, Pliegues o el de grasa. El gráfico cambia y muestra cada toma, con la última escrita.' },
      { objetivo: 'cifra', titulo: 'El valor y su cambio', texto: 'El valor de la última toma y cuánto cambió desde la primera. La flecha dice para dónde, nada más.' },
      { objetivo: 'zonas', titulo: 'Cada zona, en el tiempo', texto: 'Debajo, cada zona del cuerpo con su valor y su cambio. Tocala para ver su recorrido.' },
    ],
  },
  INDICADORES: {
    clave: 'mi-evolucion:indicadores',
    Ejemplo: () => <EjemploDeIndicadores />,
    pasos: [
      { objetivo: 'mediciones', titulo: 'Lo que se midió', texto: 'El peso y la talla, como se midieron, con su cambio desde la primera toma.' },
      {
        objetivo: 'resultados',
        titulo: 'Lo que sale de una fórmula',
        texto: `Cada resultado dice su fórmula y lleva la marca «Estimación». Tocá una tarjeta para ver su gráfico. Las otras vistas: «${VISTAS_DE_MI_EVOLUCION.mapa}» y «${VISTAS_DE_MI_EVOLUCION.progreso}».`,
      },
    ],
  },
};

const estilos = estilosPorTema((COLOR) => ({
  columna: { gap: 10 },
  tarjeta: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLOR.vidrioFilo,
    backgroundColor: COLOR.superficie,
    padding: 12,
    gap: 6,
    ...sombraDeVidrio(COLOR.sombra),
  },
  titulo: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: COLOR.texto, marginBottom: 4 },
  rotulo: { fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 1, color: COLOR.tenue, marginBottom: 4 },
  nombre: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: COLOR.texto },
  cifra: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
  valorGrande: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: COLOR.texto },
  valorChico: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: COLOR.texto },
  unidad: { fontSize: 13, fontWeight: '600', color: COLOR.tenue },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  textoTenue: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue },
  zona: { flexDirection: 'row', alignItems: 'center', columnGap: 10, minHeight: 48, paddingHorizontal: 12, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: COLOR.vidrioFilo, backgroundColor: COLOR.superficie, marginBottom: 6 },
  numero: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: COLOR.acento, alignItems: 'center', justifyContent: 'center' },
  textoDelNumero: { fontSize: 12, fontWeight: '800', color: COLOR.acento },
  nombreDeLaZona: { flex: 1, fontSize: 14.5, fontWeight: '600', color: COLOR.texto },
  alFinal: { alignItems: 'flex-end' },
  laminaDeEjemplo: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, backgroundColor: COLOR.superficieElevada, padding: 10, gap: 8 },
  columnaDeTarjetas: { gap: 8, width: 140 },
  tarjetaDelMapa: { borderRadius: 12, backgroundColor: COLOR.superficie, paddingVertical: 6, paddingHorizontal: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: COLOR.vidrioFilo },
  figura: { flex: 1, height: 230 },
  paginador: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  pagina: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20 },
  paginaElegida: { backgroundColor: COLOR.superficieElevada },
  textoDeLaPagina: { fontSize: 14, fontWeight: '600', color: COLOR.texto },
  estimacion: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1, backgroundColor: COLOR.superficieElevada },
}));
