/**
 * Rediseño de Entrenamiento (maqueta aprobada por Dirección el 2026-12-03) · Historial, arriba: las últimas 8 semanas.
 * - **Un casillero por sesión**: con agenda, uno por cada prevista, y los llenos son las hechas; sin agenda, solo las
 *   hechas. Arriba de cada columna, el número escrito («2/3», o «2» sin agenda), así no depende del color.
 * - **La semana en curso** lleva el borde punteado en lo que todavía puede pasar: no cuenta como «no hecha».
 * - **Sin juicio**: lleno con el acento, vacío con el borde de los controles; nada en rojo ni en verde. Una semana sin nada
 *   registrado y sin previstas no dibuja un cero: queda vacía, y TalkBack dice «sin sesiones registradas».
 * - **TalkBack lee el gráfico entero** como una imagen con su texto equivalente, semana por semana.
 * Las cuentas son de `semanas-de-entrenamiento.ts`.
 */
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { semanasParaLeer, TEXTOS_DE_LAS_SEMANAS as T, type SemanaDelHistorial } from '../semanas-de-entrenamiento';
import { estilosPorTema } from '../ui';

/** El alto disponible para la pila de casilleros: con muchas sesiones por semana, los casilleros se achican. */
const ALTO_DE_LA_PILA = 96;
const ALTO_DEL_CASILLERO = 15;
const ESPACIO = 3;

export function GraficoDeSemanas({ semanas }: { semanas: readonly SemanaDelHistorial[] }) {
  const conAgenda = semanas.some((s) => s.previstas !== null);
  const casilleros = (s: SemanaDelHistorial) => Math.max(s.hechas, s.previstas ?? 0);
  const mayor = Math.max(1, ...semanas.map(casilleros));
  const alto = Math.max(6, Math.min(ALTO_DEL_CASILLERO, Math.floor((ALTO_DE_LA_PILA - ESPACIO * (mayor - 1)) / mayor)));
  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.bajada}>{conAgenda ? T.conAgenda(semanas.length) : T.sinAgenda(semanas.length)}</Text>
      <View style={estilos.semanas} accessible accessibilityRole="image" accessibilityLabel={semanasParaLeer(semanas, conAgenda)}>
        {semanas.map((s) => {
          const n = casilleros(s);
          return (
            <View key={s.lunes} style={estilos.columna} importantForAccessibility="no-hide-descendants">
              <Text style={estilos.cuenta}>{s.cuenta ?? ' '}</Text>
              <View style={[estilos.pila, { gap: ESPACIO }]}>
                {Array.from({ length: n }, (_, i) => {
                  // De abajo hacia arriba: primero las hechas; lo que falta, vacío (punteado en la semana en curso).
                  const desdeAbajo = n - 1 - i;
                  const hecha = desdeAbajo < s.hechas;
                  return <View key={i} style={[estilos.casillero, { height: alto }, hecha ? estilos.hecha : s.actual ? estilos.pendiente : null]} />;
                })}
              </View>
              <Text style={[estilos.fecha, s.actual && estilos.fechaActual]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {s.rotulo}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={estilos.leyenda} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Muestra estilo={estilos.hecha} texto={T.hecha} />
        {conAgenda ? <Muestra estilo={null} texto={T.prevista} /> : null}
        {conAgenda ? <Muestra estilo={estilos.pendiente} texto={T.todaviaEstaSemana} /> : null}
      </View>
    </View>
  );
}

function Muestra({ estilo, texto }: { estilo: StyleProp<ViewStyle>; texto: string }) {
  return (
    <View style={estilos.muestra}>
      <View style={[estilos.casilleroDeLaLeyenda, estilo]} />
      <Text style={estilos.textoDeLaLeyenda}>{texto}</Text>
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  contenedor: { gap: 10 },
  bajada: { fontSize: 13.5, lineHeight: 19, color: COLOR.tenue },
  semanas: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  columna: { flex: 1, alignItems: 'center', gap: 5 },
  cuenta: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  pila: { alignItems: 'center' },
  casillero: { width: 24, borderRadius: 4, borderWidth: 1.5, borderColor: COLOR.bordeControl },
  hecha: { backgroundColor: COLOR.acento, borderColor: COLOR.acento },
  pendiente: { borderStyle: 'dashed' },
  fecha: { fontSize: 11, lineHeight: 15, color: COLOR.tenue },
  fechaActual: { color: COLOR.texto, fontWeight: '700' },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  muestra: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  casilleroDeLaLeyenda: { width: 14, height: 10, borderRadius: 3, borderWidth: 1.5, borderColor: COLOR.bordeControl },
  textoDeLaLeyenda: { fontSize: 12.5, lineHeight: 17, color: COLOR.tenue },
}));
