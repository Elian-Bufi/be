/**
 * «En el tiempo»: el aro del año con cada toma en su fecha y, en el centro, la medida elegida. Abajo, las cuatro que resumen
 * (peso, cintura, pliegues y % de grasa), con su valor en esa toma y su línea del año: tocar una la lleva al centro.
 *
 * Todas van en las mismas fechas. Que dos cambien juntas no dice que una cause la otra, y la pantalla lo dice.
 */
import { cantidad, numero } from '@be/domain';
import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { fechaCivil, fechaCorta, valorConUnDecimal } from '../../formato';
import { baseDelPorcentaje, diferenciaConUnidad, filaDeLaMedida, medidasEnElMismoTiempo, nombreEnElSelector, rotuloDeLaFila, type FilaDelMismoTiempo } from '../../medidas-en-el-mismo-tiempo';
import { estadoParaElLector } from '../../para-el-lector';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { sector } from '../guia/guia';
import { useAltoDeLaVista } from '../medidas-del-marco';
import { sinPartirLaFecha } from '../que-entre';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Seccion } from '../tarjeta';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import type { DatosDeEvolucion } from './anio';
import { AnilloDelAnio } from './anillo-del-anio';
import { LineaChica } from './linea-chica';
import { cualEsLaToma, QueToma, type TomaDelRiel } from './riel';

/** En la computadora, lo que ocupan los meses y la fecha alrededor del aro, con las flechas de la toma debajo. */
const FUERA_DEL_ARO = 178;

const escrito = (fila: FilaDelMismoTiempo, valor: number): string => (fila.medida ? valorConUnDecimal(valor) : numero(valor));

/** El cambio de la fila en la toma que se mira, desde la primera que la tiene. */
function cambioEnLaToma(fila: FilaDelMismoTiempo, indice: number): string {
  const valor = fila.valores[indice] ?? null;
  if (valor === null) return 'Esa toma no la tiene';
  if (fila.desdeLaPrimera === null) return 'Una sola toma con esta medida';
  if (indice === fila.primera.indice) return 'La primera del año';
  const delta = Number((valor - fila.primera.valor).toPrecision(12));
  return sinPartirLaFecha(delta === 0 ? `Igual que el ${fechaCorta(fila.primera.fecha)}` : `${diferenciaConUnidad(delta, fila.unidad)} desde el ${fechaCorta(fila.primera.fecha)}`);
}

export function EnElTiempo({
  datos,
  tomas,
  indice,
  alElegirLaToma,
  medida,
  alElegirLaMedida,
  abrir,
}: {
  readonly datos: DatosDeEvolucion;
  readonly tomas: readonly TomaDelRiel[];
  readonly indice: number;
  readonly alElegirLaToma: (evaluacionId: string) => void;
  readonly medida: string | null;
  readonly alElegirLaMedida: (metrica: string) => void;
  readonly abrir: (metrica: string) => void;
}) {
  const [ancho, setAncho] = useState(0);
  const { filas } = useMemo(() => medidasEnElMismoTiempo(datos), [datos]);
  // La que llegó pedida desde Inicio, si no es una de las cuatro, se suma a la lista.
  const pedida = useMemo(() => (medida && !filas.some((f) => f.metrica === medida) ? filaDeLaMedida(datos, medida, tomas) : null), [datos, medida, filas, tomas]);
  const todas = pedida ? [...filas, pedida] : filas;
  const elegida = todas.find((f) => f.metrica === medida) ?? todas[0] ?? null;
  const toma = tomas[indice]!;
  const valor = elegida ? (elegida.valores[indice] ?? null) : null;
  const nombre = elegida ? rotuloDeLaFila(elegida).nombre : null;
  const compu = useEsCompu();
  // El aro y sus flechas entran enteros en la ventana: elegir una medida y verla en el centro es un solo vistazo.
  const vista = useAltoDeLaVista();
  const tope = compu ? Math.round(Math.max(120, Math.min(200, ((vista ?? 640) - FUERA_DEL_ARO) / 2))) : undefined;
  const elAnio = (
    <>
      <View ref={sector('evolucion:anio')} collapsable={false} onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))} style={ancho === 0 && estilos.sinMedir}>
        {ancho > 0 ? (
          <AnilloDelAnio
            ancho={ancho}
            tope={tope}
            periodo={datos.period}
            tomas={tomas}
            indice={indice}
            alElegir={alElegirLaToma}
            paraLeer={`${tomas.length === 1 ? 'Una toma' : `${tomas.length} tomas`} en el año. Se mira la del ${fechaCivil(toma.fecha)}${elegida ? `: ${nombre}, ${valor === null ? 'sin dato' : cantidad(valor, elegida.unidad)}` : ''}.`}
          >
            {elegida ? (
              <>
                <Texto clase="nota" color="tenue" numberOfLines={2} style={estilos.alMedio} maxFontSizeMultiplier={1.4}>
                  {nombre}
                </Texto>
                {valor === null ? (
                  <Texto clase="seccion" color="tenue" maxFontSizeMultiplier={1.4}>
                    sin dato
                  </Texto>
                ) : (
                  <Texto clase="cifraGrande" numberOfLines={1} maxFontSizeMultiplier={1.4}>
                    {escrito(elegida, valor)}
                    <Texto clase="nota" color="tenue">{` ${elegida.unidad}`}</Texto>
                  </Texto>
                )}
                {valor !== null && baseDelPorcentaje(elegida.unidad) ? (
                  <Texto clase="nota" color="tenue" maxFontSizeMultiplier={1.4}>
                    {baseDelPorcentaje(elegida.unidad)}
                  </Texto>
                ) : null}
                <Texto clase="nota" color="tenue" numberOfLines={2} style={estilos.alMedio} maxFontSizeMultiplier={1.4}>
                  {cambioEnLaToma(elegida, indice)}
                </Texto>
              </>
            ) : null}
          </AnilloDelAnio>
        ) : null}
      </View>
      <View ref={tomas.length > 1 ? sector('evolucion:toma') : undefined} collapsable={false}>
        <QueToma tomas={tomas} indice={indice} alElegir={alElegirLaToma} titulo={cualEsLaToma(indice, tomas.length)} />
      </View>
    </>
  );
  const lasMedidas = (
    <Seccion titulo="En las mismas fechas" primera={compu} alLado={elegida ? <Boton texto="Toma por toma" etiqueta={`${nombre}, toma por toma`} alto="chico" alTocar={() => abrir(elegida.metrica)} /> : null}>
      <View ref={sector('evolucion:medidas')} collapsable={false} accessibilityRole="radiogroup" accessibilityLabel="Qué medida va en el centro">
        {todas.map((f) => (
          <FilaDeLaMedida key={f.metrica} fila={f} tomas={tomas} indice={indice} elegida={f === elegida} alTocar={() => alElegirLaMedida(f.metrica)} />
        ))}
      </View>
      <Texto clase="nota" color="tenue">
        Tocá una para verla en el centro. Que dos cambien juntas no dice que una cause la otra.
      </Texto>
    </Seccion>
  );
  return <Columnas primera={elAnio} segunda={lasMedidas} parte="50%" separacion={ESPACIO.normal} />;
}

function FilaDeLaMedida({ fila, tomas, indice, elegida, alTocar }: { fila: FilaDelMismoTiempo; tomas: readonly TomaDelRiel[]; indice: number; elegida: boolean; alTocar: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const valor = fila.valores[indice] ?? null;
  const nombre = nombreEnElSelector(fila.metrica);
  // La línea va si el nombre, ella y el número entran en un renglón: con la letra grande, no.
  const anchoDeLaLinea = Math.min(160, Math.round((width - 40) * 0.34));
  const conLinea = fontScale < 1.3;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${nombre}: ${valor === null ? 'sin dato en esta toma' : cantidad(valor, fila.unidad)}. ${cambioEnLaToma(fila, indice)}`}
      {...estadoParaElLector({ checked: elegida })}
      onPress={alTocar}
      style={({ pressed }) => [estilos.fila, elegida && estilos.filaElegida, pressed && estilos.apretada]}
    >
      <Texto clase="nombre" color={elegida ? 'tinta' : 'tenue'} style={estilos.nombre}>
        {nombre}
      </Texto>
      {conLinea ? (
        <View style={{ width: anchoDeLaLinea }}>
          <LineaChica fila={fila} tomas={tomas} elegida={indice} ancho={anchoDeLaLinea} alto={34} />
        </View>
      ) : null}
      <Texto clase="nombre" color={valor === null ? 'tenue' : 'tinta'} style={estilos.valor}>
        {valor === null ? 'sin dato' : escrito(fila, valor)}
        {valor === null ? null : <Texto clase="nota" color="tenue">{` ${fila.unidad}`}</Texto>}
      </Texto>
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  sinMedir: { height: 340 },
  alMedio: { textAlign: 'center' },
  fila: { minHeight: 56, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.chico, paddingVertical: ESPACIO.chico, paddingHorizontal: ESPACIO.medio, borderRadius: RADIO.control, borderWidth: 1, borderColor: 'transparent' },
  filaElegida: { borderColor: C.lineaFuerte, backgroundColor: C.superficieAlta },
  apretada: { opacity: 0.7 },
  nombre: { flex: 1, minWidth: 84 },
  valor: { minWidth: 84, textAlign: 'right' },
}));
