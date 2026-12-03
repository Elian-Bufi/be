/**
 * APK · «Mi evolución» → Progreso (DL-118, Dirección 2026-10-05): «¿qué cambió en esta parte del cuerpo?».
 *
 * - **Dos elecciones claras.** La familia (Perímetros o Pliegues) y la zona (Torso o Piernas), como las láminas de tren
 *   superior e inferior del compositor. Solo aparecen las que tienen datos en el período. Si el torso tiene más de cinco
 *   sitios con datos, se reparte en dos paneles fijos (`progreso-por-zonas.ts`): la misma toma, la misma fecha, la misma
 *   familia y la misma medida elegida.
 * - **La figura de la zona** es la del compositor para ese tren, con un número por sitio (`FiguraDeZona`). Ningún punto
 *   se mueve. Es una franja del cuerpo con los sitios de la zona, y las tarjetas la siguen sin un título en el medio:
 *   se ven juntas (ajuste de Dirección del 2026-10-05).
 * - **Una tarjeta por sitio**, en una columna ancha y con el número de su sitio: el valor de la toma elegida con su unidad,
 *   el cambio respecto de la anterior comparable con su fecha, y los puntos de la medida sobre las fechas reales del
 *   período, del grupo comparable de esa toma. La tarjeta de un sitio sin dato en esta toma lo dice, y sus puntos siguen.
 *   Tocarla abre su detalle con el gráfico grande (`ProgresoDeUnaMedida`).
 * Todo sale de la misma lectura de la pantalla: cambiar de familia, zona o panel no hace pedidos.
 */
import { cantidad, COPY_ANTROPOMETRIA, numero, type ClaveDeLaLamina, type EvolucionResponse, type MedidaDeLaToma, type SexoDeLaLamina, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApariencia } from '../apariencia';
import { numerosDeLaZona, rotuloDelSitio } from '../composicion-de-la-figura';
import { familiaDelSitio } from '../disposicion-de-la-toma';
import { useSeleccionRecordada } from '../lecturas';
import { ENCUADRE_DE_LA_ZONA, NOMBRE_DE_LA_ZONA, panelesDeProgreso, panelQueSeVe, type FamiliaDeProgreso, type ZonaDelCuerpo } from '../progreso-por-zonas';
import { indiceDeLaToma, serieDe, serieDeLaMedida } from '../serie-de-la-medida';
import { PALETAS } from '../tema';
import { COLOR, Desplegable, estilosPorTema, Segmentos } from '../ui';
import { accesibilidadDelDesplegable } from '../desplegable';
import { sombraDeVidrio } from '../vidrio';
import { AlFinalDeLaFila, ControlesDeLaFigura, FiguraDeZona, useSexoDeLaFigura } from './figura-de-la-toma';
import { RecuadroDeProgreso } from './recuadro-de-progreso';
import { cambioContraLaPrimera, flechaDelCambio, textoCortoDelCambio, textoLargoDelCambio, type PrimeraToma } from '../mapa-en-carrusel';
import { Icono } from '../icono';
import { fraseDeLaSerie, GraficoCompacto, ProgresoDeUnaMedida, textoDeLaClase } from './progreso-de-una-medida';

type Datos = EvolucionResponse['data'];

const FAMILIAS: readonly FamiliaDeProgreso[] = ['PERIMETROS', 'PLIEGUES'];
const ZONAS: readonly ZonaDelCuerpo[] = ['TORSO', 'PIERNAS'];

export function Progreso({
  datos,
  token,
  sexoDelPerfil,
  toma,
  medida,
  alElegir,
  ayuda,
  sexoDeLaToma,
  primera,
}: {
  datos: Datos;
  token: string;
  /** DL-208: el sexo del perfil, para la figura; `undefined` mientras se lee. */
  sexoDelPerfil: SexoParaLosCalculos | null | undefined;
  /** La toma que muestra la vista: tiene perímetros o pliegues. */
  toma: UltimaToma;
  /** La medida elegida, la misma del mapa y de los indicadores. */
  medida: string | null;
  alElegir: (metrica: string | null) => void;
  /** El (?) de la ayuda de «Mi evolución», a la derecha de la fila de controles (2026-12-03). */
  ayuda?: ReactNode;
  /** 2026-12-03: el sexo de las fórmulas de las tomas, para la figura si el perfil no lo dice. */
  sexoDeLaToma: SexoDeLaLamina | null;
  /** La primera toma del período: el cambio de cada zona es contra ella (maqueta del 2026-12-03). */
  primera: PrimeraToma;
}) {
  const { tema } = useApariencia();
  const sexo = useSexoDeLaFigura(sexoDelPerfil, sexoDeLaToma);
  const [familiaPedida, setFamilia] = useSeleccionRecordada<FamiliaDeProgreso | null>(token, 'mi-evolucion:familia', null);
  const [panelPedido, setPanel] = useSeleccionRecordada<string | null>(token, 'mi-evolucion:panel', null);
  // Los paneles salen de los sitios con alguna medición en el período, no de la toma: no cambian al pasar de una toma a otra.
  const panelesPorFamilia = useMemo(() => {
    const conDatos = (clave: string) => (serieDe(datos, clave)?.observaciones.length ?? 0) > 0;
    return { PERIMETROS: panelesDeProgreso('PERIMETROS', conDatos), PLIEGUES: panelesDeProgreso('PLIEGUES', conDatos) };
  }, [datos]);
  const familias = FAMILIAS.filter((f) => panelesPorFamilia[f].length > 0);
  const deLaMedida = medida ? familiaDelSitio(medida) : null;
  const familia = familias.find((f) => f === familiaPedida) ?? familias.find((f) => f === deLaMedida) ?? familias[0];
  if (!familia) return null;
  // DL-208: hasta que se sabe qué figura va, nada: los números de las tarjetas dependen de la figura.
  if (!sexo) return <View style={estilos.sinFigura} />;
  const paneles = panelesPorFamilia[familia];
  const panel = panelQueSeVe(paneles, panelPedido, medida)!;
  const zonas = ZONAS.filter((z) => paneles.some((p) => p.zona === z));
  const panelesDeLaZona = paneles.filter((p) => p.zona === panel.zona);
  const encuadre = ENCUADRE_DE_LA_ZONA[panel.zona];
  const numeros = numerosDeLaZona(sexo.sexo, familia, encuadre, panel.sitios);
  const sitios = [...panel.sitios].sort((a, b) => (numeros.get(a) ?? 0) - (numeros.get(b) ?? 0));
  const deLaToma = new Map(toma.medidas.map((m) => [m.metrica, m]));
  const paleta = PALETAS[tema];
  const insignia = { fondo: paleta.laminaTarjeta, borde: paleta.laminaBorde, numero: paleta.laminaValor };

  return (
    <View>
      {/* Maqueta del 2026-12-03: arriba, UN recuadro con selector (Peso · Cintura · Pliegues · % grasa); justo debajo, la
          comparación por zona, con renglones bajos que abren su gráfico al tocarlos. */}
      <RecuadroDeProgreso datos={datos} token={token} />
      <Text style={estilos.tituloDeLasZonas} accessibilityRole="header">
        Por zona, en el tiempo
      </Text>
      <Text style={estilos.bajadaDeLasZonas}>Tocá una zona y mirá su recorrido.</Text>
      {/* Las elecciones de Progreso, compactas y juntas, arriba (AV2-20): la familia, la zona y la figura. */}
      <ControlesDeLaFigura>
        {familias.length > 1 ? (
          <Segmentos
            compactos
            etiqueta={COPY_ANTROPOMETRIA.medidasDeLaFigura}
            opciones={[
              { valor: 'PERIMETROS', texto: COPY_ANTROPOMETRIA.perimetrosEnLaFigura },
              { valor: 'PLIEGUES', texto: COPY_ANTROPOMETRIA.plieguesEnLaFigura },
            ]}
            valor={familia}
            alElegir={(f) => setFamilia(f)}
          />
        ) : null}
        {zonas.length > 1 ? (
          <Segmentos
            compactos
            etiqueta="Zona del cuerpo"
            opciones={zonas.map((z) => ({ valor: z, texto: NOMBRE_DE_LA_ZONA[z] }))}
            valor={panel.zona}
            alElegir={(z) => setPanel(paneles.find((p) => p.zona === z)?.clave ?? null)}
          />
        ) : null}
        {/* 2026-12-03: sin «Figura: Mujer» (sale del sexo registrado); a la derecha, el (?) de la ayuda. */}
        <AlFinalDeLaFila>{ayuda}</AlFinalDeLaFila>
      </ControlesDeLaFigura>
      <View style={[estilos.lamina, { backgroundColor: paleta.laminaFondo }]}>
        {panelesDeLaZona.length > 1 ? (
          <View style={estilos.panelesDelTorso}>
            <Segmentos compactos etiqueta="Parte del torso" opciones={panelesDeLaZona.map((p) => ({ valor: p.clave, texto: p.nombre }))} valor={panel.clave} alElegir={(p) => setPanel(p)} />
          </View>
        ) : null}
        <FiguraDeZona familia={familia} encuadre={encuadre} claves={panel.sitios} clavesDeLaZona={panel.sitiosDeLaZona} maximoDeNumeros={Math.max(...panelesDeLaZona.map((p) => p.sitios.length))} sexo={sexo.sexo} elegida={medida} alElegir={alElegir} />
      </View>
      {/* Las tarjetas siguen a la figura, sin un título en el medio: la familia, la zona y la parte del torso se leen en
          los controles elegidos (ajuste de Dirección del 2026-10-05). */}
      {sitios.map((clave) => (
        <TarjetaDeProgreso
          key={clave}
          numero={numeros.get(clave) ?? 0}
          clave={clave}
          medida={deLaToma.get(clave) ?? null}
          datos={datos}
          evaluacionId={toma.evaluacionId}
          primera={primera}
          elegida={medida === clave}
          alTocar={() => alElegir(medida === clave ? null : clave)}
          insignia={insignia}
        />
      ))}
    </View>
  );
}

/**
 * Una zona, en un renglón bajo (maqueta del 2026-12-03): su número (el de su sitio en la figura), su nombre y, a la
 * derecha, su valor en la toma elegida con su cambio contra la primera toma. Tocarlo abre su gráfico compacto y, debajo,
 * «Ver cada medición» con el detalle de siempre (`ProgresoDeUnaMedida`), que es también la lista para el lector. Todo el
 * renglón es el objetivo del toque, de 48 dp o más.
 */
function TarjetaDeProgreso({
  numero: n,
  clave,
  medida,
  datos,
  evaluacionId,
  primera,
  elegida,
  alTocar,
  insignia,
}: {
  numero: number;
  clave: ClaveDeLaLamina;
  medida: MedidaDeLaToma | null;
  datos: Datos;
  evaluacionId: string;
  primera: PrimeraToma;
  elegida: boolean;
  alTocar: () => void;
  insignia: { fondo: string; borde: string; numero: string };
}) {
  const rotulo = rotuloDelSitio(clave);
  const grupoDeLaToma = medida?.actual.punto.comparabilityGroup ?? null;
  const serie = useMemo(() => serieDeLaMedida(datos, clave, grupoDeLaToma), [datos, clave, grupoDeLaToma]);
  const indice = indiceDeLaToma(serie.observaciones, evaluacionId);
  const valor = medida ? cantidad(medida.actual.punto.value, medida.actual.punto.unit) : null;
  const cambio = medida ? cambioContraLaPrimera(medida, evaluacionId, primera) : null;
  const flecha = cambio ? flechaDelCambio(cambio) : null;
  const clase = medida ? textoDeLaClase(medida) : null;
  const otros = serie.enOtrosGrupos > 0 ? (serie.enOtrosGrupos === 1 ? '1 medición con otro protocolo o método: no va en este gráfico.' : `${numero(serie.enOtrosGrupos)} mediciones con otro protocolo o método: no van en este gráfico.`) : null;
  const frase = [`${n}. ${rotulo}`, valor ?? 'sin dato en esta toma', cambio ? textoLargoDelCambio(cambio) : null, clase, fraseDeLaSerie(serie.observaciones, indice), otros].filter(Boolean).join('. ');
  return (
    <View style={[estilos.tarjeta, elegida && estilos.tarjetaElegida]}>
      <Pressable onPress={alTocar} {...accesibilidadDelDesplegable(elegida, frase, elegida)} style={({ pressed }) => [estilos.toque, pressed && estilos.presionado]}>
        <View style={[estilos.insignia, { backgroundColor: insignia.fondo, borderColor: insignia.borde }]}>
          <Text style={[estilos.numeroDeLaInsignia, { color: insignia.numero }]} maxFontSizeMultiplier={1.6}>
            {String(n)}
          </Text>
        </View>
        {/* 2026-12-03: el nombre corta entre palabras y, si una no entra, con guion; nunca la parte sin él. */}
        <Text style={[estilos.nombre, elegida && estilos.nombreElegido]} textBreakStrategy="balanced" android_hyphenationFrequency="normal">
          {rotulo}
        </Text>
        <View style={estilos.valorDeLaZona}>
          <Text style={valor ? estilos.valor : estilos.sinDato}>{valor ?? 'Sin dato en esta toma'}</Text>
          {cambio ? (
            <View style={estilos.cambio}>
              {flecha ? <Icono nombre={flecha} tamano={15} tono="acento" /> : null}
              <Text style={estilos.textoDelCambio}>{textoCortoDelCambio(cambio)}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      {elegida ? (
        <View style={estilos.abierta}>
          {clase ? <Text style={estilos.nota}>{clase}</Text> : null}
          <GraficoCompacto observaciones={serie.observaciones} tomas={serie.tomas} tramos={serie.tramos} periodo={datos.period} zonaHoraria={datos.period.timeZone} elegida={indice} />
          {serie.observaciones.length === 1 ? <Text style={estilos.nota}>Una sola medición comparable en el período.</Text> : null}
          {otros ? <Text style={estilos.nota}>{otros}</Text> : null}
          <Desplegable titulo="Ver cada medición" variante="enlace">
            <ProgresoDeUnaMedida datos={datos} metrica={clave} grupoInicial={grupoDeLaToma} evaluacionId={evaluacionId} nombre={rotulo} />
          </Desplegable>
        </View>
      ) : null}
    </View>
  );
}
const estilos = estilosPorTema((COLOR) => ({
  lamina: { borderRadius: 18, overflow: 'hidden', marginTop: 8, marginBottom: 8 },
  // El lugar de los controles y de la figura de la zona mientras se resuelve la figura (DL-208): lo de abajo no salta.
  sinFigura: { minHeight: 300 },
  panelesDelTorso: { paddingHorizontal: 8, paddingTop: 8 },
  tituloDeLasZonas: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: COLOR.texto, marginTop: 4 },
  bajadaDeLasZonas: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginBottom: 2 },
  tarjeta: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLOR.vidrioFilo,
    backgroundColor: COLOR.superficie,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 6,
    ...sombraDeVidrio(COLOR.sombra),
  },
  tarjetaElegida: { borderColor: COLOR.acento, borderWidth: 1.5, paddingHorizontal: 11, paddingVertical: 3 },
  toque: { minHeight: 48, flexDirection: 'row', alignItems: 'center', columnGap: 10 },
  presionado: { opacity: 0.8 },
  insignia: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  numeroDeLaInsignia: { fontSize: 12, fontWeight: '800' },
  nombre: { flex: 1, fontSize: 14.5, lineHeight: 20, fontWeight: '600', color: COLOR.texto },
  nombreElegido: { fontWeight: '800' },
  valorDeLaZona: { alignItems: 'flex-end' },
  valor: { fontSize: 14.5, lineHeight: 20, fontWeight: '700', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  textoDelCambio: { fontSize: 11.5, lineHeight: 15, color: COLOR.tenue, fontVariant: ['tabular-nums'] },
  sinDato: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  abierta: { paddingBottom: 6 },
  nota: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginTop: 2 },
}));