/**
 * Lo que una toma dice y no tiene lugar en el cuerpo: la composición (si la toma tiene las cinco masas), el peso y la talla,
 * lo que calculan las fórmulas y, plegado, lo demás (diámetros, edad). Cada renglón lleva su cambio y su línea del año, y al
 * tocarlo abre la medida entera.
 *
 * Lo que sale de una fórmula va marcado «Estimación» y con su método: no es una medición, y dos métodos no se comparan.
 */
import { cantidad, COPY_ANTROPOMETRIA, numero, type MedidaDeLaToma, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';
import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { composicionDeLaToma, fraseDelTotal, lecturaDeLaComposicion, lineaDeOrigen, type ParteDeLaComposicion } from '../../composicion-en-el-telefono';
import { bloquesDeIndicadores } from '../../disposicion-de-la-toma';
import { accesibilidadDelDesplegable } from '../../desplegable';
import { fechaCorta } from '../../formato';
import type { PrimeraToma } from '../../mapa-en-carrusel';
import { baseDelPorcentaje, filaDeLaMedida, masasEnElTiempo, rotuloDeLaFila, tomasSinLaMedida } from '../../medidas-en-el-mismo-tiempo';
import { Icono } from '../icono';
import { Seccion } from '../tarjeta';
import { COLOR, ESPACIO, estilosPorTema, RADIO, type PaletaNueva } from '../tema';
import { Texto } from '../texto';
import type { DatosDeEvolucion } from './anio';
import { cambioDeLaMedida, metodoSinElNombre, type ContraQue } from './comparar';
import { LineaChica } from './linea-chica';
import { valorEscrito } from './medida';
import type { TomaDelRiel } from './riel';

export interface LoQueSeMira {
  readonly datos: DatosDeEvolucion;
  readonly toma: UltimaToma;
  readonly tomas: readonly TomaDelRiel[];
  readonly indice: number;
  readonly primera: PrimeraToma;
  readonly contra: ContraQue;
  readonly abrir: (metrica: string) => void;
}

export function LoCalculado({ sexoDelPerfil, ...m }: LoQueSeMira & { readonly sexoDelPerfil: SexoParaLosCalculos | null | undefined }) {
  const bloques = bloquesDeIndicadores(m.toma);
  const masDatos = [...bloques.contexto, ...bloques.masDatos];
  return (
    <>
      <Composicion {...m} sexoDelPerfil={sexoDelPerfil} />
      {bloques.mediciones.length > 0 ? (
        <Seccion titulo={bloques.mediciones.every((x) => x.metrica === 'peso' || x.metrica === 'talla') ? 'Peso y talla' : 'Otras medidas'}>
          <Renglones medidas={bloques.mediciones} {...m} />
        </Seccion>
      ) : null}
      {bloques.resultados.length > 0 ? (
        <Seccion titulo="Lo que calculan las fórmulas" alLado={<Marca texto="Estimación" />}>
          <Renglones medidas={bloques.resultados} {...m} />
          <Texto clase="nota" color="tenue">
            {COPY_ANTROPOMETRIA.explicacionDeResultados}
          </Texto>
        </Seccion>
      ) : null}
      {masDatos.length > 0 ? <MasDatos medidas={masDatos} {...m} /> : null}
    </>
  );
}

const Marca = ({ texto }: { readonly texto: string }) => (
  <View style={estilos.marca}>
    <Texto clase="datoChico" color="tenue">
      {texto}
    </Texto>
  </View>
);

function MasDatos({ medidas, ...m }: LoQueSeMira & { readonly medidas: readonly MedidaDeLaToma[] }) {
  const [abierto, setAbierto] = useState(false);
  const cuantas = medidas.length === 1 ? '1 dato' : `${medidas.length} datos`;
  return (
    <View style={estilos.masDatos}>
      <Pressable {...accesibilidadDelDesplegable(abierto, `Más datos de esta toma, ${cuantas}`)} onPress={() => setAbierto((a) => !a)} style={({ pressed }) => [estilos.cabezaPlegada, pressed && estilos.apretado]}>
        <Texto clase="nombre" style={estilos.crece}>
          Más datos de esta toma
        </Texto>
        <Texto clase="nota" color="tenue">
          {cuantas}
        </Texto>
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
      </Pressable>
      {abierto ? <Renglones medidas={medidas} {...m} /> : null}
    </View>
  );
}

function Renglones({ medidas, ...m }: LoQueSeMira & { readonly medidas: readonly MedidaDeLaToma[] }) {
  return (
    <View>
      {medidas.map((medida) => (
        <RenglonDelDato key={`${medida.metrica}-${medida.actual.punto.comparabilityGroup}`} medida={medida} {...m} />
      ))}
    </View>
  );
}

function RenglonDelDato({ medida, datos, toma, tomas, indice, primera, contra, abrir }: LoQueSeMira & { readonly medida: MedidaDeLaToma }) {
  const { fontScale } = useWindowDimensions();
  const fila = useMemo(() => filaDeLaMedida(datos, medida.metrica, tomas), [datos, medida.metrica, tomas]);
  const rotulo = rotuloDeLaFila(fila ?? { nombre: medida.nombre, metodo: null });
  const { nombre } = rotulo;
  const detalle = rotulo.detalle ? metodoSinElNombre(nombre, rotulo.detalle) || null : null;
  const valor = valorEscrito(medida.actual);
  const base = baseDelPorcentaje(medida.actual.punto.unit);
  const cambio = cambioDeLaMedida(medida, toma.evaluacionId, contra, primera, null);
  const conLinea = fontScale < 1.3 && fila !== null && fila.desdeLaPrimera !== null;
  const corregida = medida.actual.punto.correctionState === 'CORRECTED' ? COPY_ANTROPOMETRIA.corregida : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[nombre, detalle, `${valor.numero} ${valor.unidad}${base ? ` ${base}` : ''}`, cambio.largo, corregida].filter(Boolean).join('. ')}
      accessibilityHint="Abre la medida, toma por toma"
      onPress={() => abrir(medida.metrica)}
      style={({ pressed }) => [estilos.renglon, pressed && estilos.apretado]}
    >
      <View style={estilos.crece}>
        <Texto clase="nombre">{nombre}</Texto>
        {detalle || corregida || base ? (
          <Texto clase="nota" color="tenue">
            {[base, detalle, corregida].filter(Boolean).join(' · ')}
          </Texto>
        ) : null}
      </View>
      {conLinea ? (
        <View style={estilos.linea}>
          <LineaChica fila={fila} tomas={tomas} elegida={indice} ancho={ANCHO_DE_LA_LINEA} alto={32} />
        </View>
      ) : null}
      <View style={estilos.valor}>
        <Texto clase="nombre" style={estilos.aLaDerecha}>
          {valor.numero}
          {valor.unidad ? <Texto clase="nota" color="tenue">{` ${valor.unidad}`}</Texto> : null}
        </Texto>
        <View style={estilos.cambio}>
          {cambio.flecha ? <Icono nombre={cambio.flecha} tamano={13} color="antropometria2" /> : null}
          <Texto clase="datoChico" color="tenue" style={estilos.aLaDerecha}>
            {cambio.corto}
          </Texto>
        </View>
      </View>
    </Pressable>
  );
}

// ─── La composición ─────────────────────────────────────────────────────────────────────────────────────────────────

const COLOR_DE_LA_PARTE: Readonly<Record<ParteDeLaComposicion, keyof PaletaNueva>> = { ADIPOSA: 'antropometria1', MUSCULAR: 'antropometria3', RESTO: 'antropometria4' };

function Composicion({ datos, toma, tomas, indice, sexoDelPerfil }: LoQueSeMira & { readonly sexoDelPerfil: SexoParaLosCalculos | null | undefined }) {
  const c = useMemo(() => composicionDeLaToma(toma), [toma]);
  const enElTiempo = useMemo(() => masasEnElTiempo(datos), [datos]);
  if (!c) return null;
  const origen = lineaDeOrigen(c.ecuaciones, sexoDelPerfil);
  const sin = enElTiempo.filas[0] ? tomasSinLaMedida(enElTiempo.filas[0], enElTiempo.tomas) : [];
  return (
    <Seccion titulo="De qué está hecho el peso" alLado={<Marca texto="Estimación" />}>
      <View accessible accessibilityLabel={lecturaDeLaComposicion(c, fechaCorta(c.fecha), origen)} style={estilos.composicion}>
        <Texto clase="nota" color="tenue">
          {[fraseDelTotal(c), origen].filter(Boolean).join(' ')}
        </Texto>
        <View style={estilos.barra}>
          {c.masas.map((p) => (
            <View key={p.parte} style={{ flex: Math.max(0.001, p.kg), backgroundColor: COLOR[COLOR_DE_LA_PARTE[p.parte]] }} />
          ))}
        </View>
        {c.masas.map((p) => (
          <View key={p.parte} style={estilos.parte}>
            <View style={[estilos.muestra, { backgroundColor: COLOR[COLOR_DE_LA_PARTE[p.parte]] }]} />
            <Texto clase="lectura" style={estilos.crece}>
              {p.nombre}
            </Texto>
            <Texto clase="nombre">
              {cantidad(p.kg, 'kg')}
              <Texto clase="nota" color="tenue">{`  ${numero(p.porcentaje)} %`}</Texto>
            </Texto>
          </View>
        ))}
      </View>
      {enElTiempo.tomas.length > 1
        ? enElTiempo.filas.map((fila) => (
            <View key={fila.metrica} style={estilos.parte}>
              <Texto clase="nota" color="tenue" style={estilos.crece}>
                {fila.nombre}
              </Texto>
              <LineaChica fila={fila} tomas={tomas} elegida={indice} ancho={180} alto={36} color={fila.metrica === 'masa-adiposa-kerr' ? 'antropometria1' : 'antropometria3'} />
            </View>
          ))
        : null}
      <Texto clase="nota" color="tenue">
        {sin.length > 0
          ? `Cada línea tiene su escala. ${sin.length === 1 ? `La toma del ${sin[0]} no tiene` : `Las tomas del ${sin.join(', ')} no tienen`} composición: ahí la línea se corta.`
          : 'Es la suma de las masas que calculan las fórmulas: no tiene por qué dar justo lo que marcó la balanza.'}
      </Texto>
    </Seccion>
  );
}

const ANCHO_DE_LA_LINEA = 84;

const estilos = estilosPorTema((C) => ({
  crece: { flex: 1 },
  marca: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: RADIO.pildora, borderWidth: 1, borderColor: C.lineaFuerte },
  masDatos: { borderTopWidth: 1, borderTopColor: C.suave },
  cabezaPlegada: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  apretado: { opacity: 0.6 },
  renglon: { minHeight: 64, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.suave },
  linea: { width: ANCHO_DE_LA_LINEA },
  valor: { minWidth: 82, alignItems: 'flex-end' },
  aLaDerecha: { textAlign: 'right' },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  composicion: { gap: ESPACIO.chico },
  // Cada parte, separada de la otra por el fondo: se distinguen sin depender del color.
  barra: { flexDirection: 'row', gap: 2, height: 18, borderRadius: 6, overflow: 'hidden', marginVertical: ESPACIO.minimo },
  parte: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, minHeight: 32 },
  muestra: { width: 12, height: 12, borderRadius: 3 },
}));
