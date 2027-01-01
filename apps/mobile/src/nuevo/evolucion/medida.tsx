/**
 * Una medida en el año. Va de dos formas con las mismas piezas:
 * - **`ElAnioDeLaMedida`**, debajo de la lámina: el gráfico, el valor de la toma que se mira y su cambio.
 * - **`HojaDeLaMedida`**, con todo: de dónde sale cada valor (medido, reportado o calculado; protocolo y método; si se
 *   corrigió), otro protocolo si lo hubo, y las tomas de a una, también las que no la tienen.
 */
import { cantidad, COPY_ANTROPOMETRIA, diferenciaDescriptiva, ETIQUETA_DE_CLASE_DE_DATO, nombreDelGrupo, nombreDeMetodo, numero, UNIDAD_ADIMENSIONAL, type Observacion } from '@be/domain';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { fechaCivil, fechaCorta, valorConUnDecimal } from '../../formato';
import { diferenciaContraLaPrimera } from '../../mapa-en-carrusel';
import { baseDelPorcentaje } from '../../medidas-en-el-mismo-tiempo';
import { estadoParaElLector } from '../../para-el-lector';
import { indiceDeLaToma, serieDe, serieDeLaMedida, type SerieDeLaMedida } from '../../serie-de-la-medida';
import { Boton, BotonRedondo } from '../boton';
import { Hoja } from '../hoja';
import { sinPartirLaFecha } from '../que-entre';
import { ESPACIO, estilosPorTema } from '../tema';
import { Seccion } from '../tarjeta';
import { Texto } from '../texto';
import type { DatosDeEvolucion } from './anio';
import type { ContraQue } from './comparar';
import { GraficoDeLaMedida } from './grafico';
import type { TomaDelRiel } from './riel';

/** «78,0 cm»: una medición, con un decimal; un resultado, como viene. Sin dimensión, sin unidad. */
export function valorEscrito(o: Pick<Observacion, 'punto'>): { readonly numero: string; readonly unidad: string } {
  const { value, unit, dataClass } = o.punto;
  return { numero: dataClass === 'DERIVED' ? numero(value) : valorConUnDecimal(value), unidad: unit === UNIDAD_ADIMENSIONAL ? '' : unit };
}
export const valorConUnidad = (o: Pick<Observacion, 'punto'>): string => {
  const v = valorEscrito(o);
  return v.unidad ? `${v.numero} ${v.unidad}` : v.numero;
};

const fraseDelGrafico = (nombre: string, serie: SerieDeLaMedida): string => {
  const primera = serie.observaciones[0]!;
  const ultima = serie.observaciones[serie.observaciones.length - 1]!;
  if (serie.observaciones.length === 1) return `${nombre}: una sola toma, el ${fechaCivil(ultima.fecha)}, ${valorConUnidad(ultima)}.`;
  return `${nombre}: ${serie.observaciones.length} tomas, de ${valorConUnidad(primera)} el ${fechaCivil(primera.fecha)} a ${valorConUnidad(ultima)} el ${fechaCivil(ultima.fecha)}. Con los botones se recorre de a una.`;
};

/** El cambio de una observación desde la primera del gráfico o desde la anterior: «−1,2 cm desde el 16 ene». */
function desdeLaOtra(serie: SerieDeLaMedida, indice: number, contra: ContraQue): string {
  const o = serie.observaciones[indice]!;
  const otra = serie.observaciones[contra === 'ANTERIOR' ? Math.max(0, indice - 1) : 0]!;
  if (serie.observaciones.length === 1) return 'Una sola toma con esta medida';
  if (indice === 0) return 'La primera toma con esta medida';
  const delta = Number((o.punto.value - otra.punto.value).toPrecision(12));
  return sinPartirLaFecha(delta === 0 ? `Igual que el ${fechaCorta(otra.fecha)}` : `${diferenciaContraLaPrimera(delta, o.punto.unit)} desde el ${fechaCorta(otra.fecha)}`);
}

function CabezaDeLaMedida({ serie, indice, contra = 'PRIMERA' }: { serie: SerieDeLaMedida; indice: number; contra?: ContraQue }) {
  const o = serie.observaciones[indice]!;
  const valor = valorEscrito(o);
  const base = baseDelPorcentaje(o.punto.unit);
  return (
    <View accessible accessibilityLiveRegion="polite" style={estilos.cabeza}>
      <Texto clase="cifraGrande">
        {valor.numero}
        <Texto clase="nota" color="tenue">{` ${valor.unidad}${base ? ` ${base}` : ''}`}</Texto>
      </Texto>
      <Texto clase="nota" color="tenue">
        {`${fechaCivil(o.fecha)} · ${desdeLaOtra(serie, indice, contra)}`}
      </Texto>
    </View>
  );
}

export function ElAnioDeLaMedida({
  datos,
  metrica,
  nombre,
  evaluacionId,
  contra,
  alElegirLaToma,
  abrir,
}: {
  readonly datos: DatosDeEvolucion;
  readonly metrica: string;
  readonly nombre: string;
  readonly evaluacionId: string;
  /** Lo que se eligió para todas las medidas de la pantalla. */
  readonly contra: ContraQue;
  /** Tocar un punto lleva toda la pantalla a esa toma. */
  readonly alElegirLaToma: (evaluacionId: string) => void;
  readonly abrir: () => void;
}) {
  const grupo = useMemo(() => serieDe(datos, metrica)?.observaciones.find((o) => o.punto.sourceEvaluationId === evaluacionId)?.punto.comparabilityGroup ?? null, [datos, metrica, evaluacionId]);
  const serie = useMemo(() => serieDeLaMedida(datos, metrica, grupo), [datos, metrica, grupo]);
  if (serie.observaciones.length === 0) return null;
  const indice = indiceDeLaToma(serie.observaciones, evaluacionId);
  return (
    <Seccion titulo={nombre} alLado={<Boton texto="Toma por toma" etiqueta={`${nombre}, toma por toma`} alto="chico" alTocar={abrir} />}>
      {indice !== null ? (
        <CabezaDeLaMedida serie={serie} indice={indice} contra={contra} />
      ) : (
        <Texto clase="nota" color="tenue">
          La toma que estás mirando no tiene esta medida.
        </Texto>
      )}
      {serie.observaciones.length > 1 ? (
        <GraficoDeLaMedida
          observaciones={serie.observaciones}
          tramos={serie.tramos}
          periodo={datos.period}
          zonaHoraria={datos.period.timeZone}
          elegida={indice}
          alElegir={(i) => alElegirLaToma(serie.observaciones[i]!.punto.sourceEvaluationId)}
          paraLeer={fraseDelGrafico(nombre, serie)}
          escrito={(v) => valorConUnidad({ punto: { ...serie.observaciones[0]!.punto, value: v } })}
        />
      ) : null}
      {serie.enOtrosGrupos > 0 ? (
        <Texto clase="nota" color="tenue">
          {`${serie.enOtrosGrupos === 1 ? 'Hay una medición más' : `Hay ${serie.enOtrosGrupos} mediciones más`} con otro protocolo, método o unidad. No van en este gráfico: están en «Toma por toma».`}
        </Texto>
      ) : null}
    </Seccion>
  );
}

export function HojaDeLaMedida({
  datos,
  metrica,
  nombre,
  tomas,
  evaluacionId,
  alCerrar,
}: {
  readonly datos: DatosDeEvolucion;
  readonly metrica: string;
  readonly nombre: string;
  readonly tomas: readonly TomaDelRiel[];
  readonly evaluacionId: string;
  readonly alCerrar: () => void;
}) {
  const deLaToma = serieDe(datos, metrica)?.observaciones.find((o) => o.punto.sourceEvaluationId === evaluacionId)?.punto.comparabilityGroup ?? null;
  const [grupo, setGrupo] = useState<string | null>(deLaToma);
  const serie = useMemo(() => serieDeLaMedida(datos, metrica, grupo), [datos, metrica, grupo]);
  const [elegida, setElegida] = useState<string>(evaluacionId);
  const indice = indiceDeLaToma(serie.observaciones, elegida) ?? serie.observaciones.length - 1;
  const o = serie.observaciones[indice];
  if (!o) return null;
  return (
    <Hoja visible titulo={nombre} alCerrar={alCerrar}>
      <CabezaDeLaMedida serie={serie} indice={indice} />
      {serie.observaciones.length > 1 ? (
        <>
          <GraficoDeLaMedida
            observaciones={serie.observaciones}
            tramos={serie.tramos}
            periodo={datos.period}
            zonaHoraria={datos.period.timeZone}
            elegida={indice}
            alElegir={(i) => setElegida(serie.observaciones[i]!.punto.sourceEvaluationId)}
            paraLeer={fraseDelGrafico(nombre, serie)}
            escrito={(v) => valorConUnidad({ punto: { ...o.punto, value: v } })}
          />
          <View style={estilos.pasos}>
            <BotonRedondo icono="izquierda" etiqueta={COPY_ANTROPOMETRIA.observacionAnterior} deshabilitado={indice <= 0} alTocar={() => setElegida(serie.observaciones[indice - 1]!.punto.sourceEvaluationId)} />
            <Procedencia observacion={o} />
            <BotonRedondo
              icono="derecha"
              etiqueta={COPY_ANTROPOMETRIA.observacionSiguiente}
              deshabilitado={indice >= serie.observaciones.length - 1}
              alTocar={() => setElegida(serie.observaciones[indice + 1]!.punto.sourceEvaluationId)}
            />
          </View>
        </>
      ) : (
        <Procedencia observacion={o} />
      )}
      {serie.grupos.length > 1 ? (
        <Seccion titulo={COPY_ANTROPOMETRIA.grupoDeLaMedida}>
          <View style={estilos.grupos} accessibilityRole="radiogroup" accessibilityLabel={COPY_ANTROPOMETRIA.grupoDeLaMedida}>
            {serie.grupos.map((g) => (
              <Boton key={g.comparabilityGroup} texto={nombreDelGrupo(g, serie.grupos)} alto="chico" elegido={g.comparabilityGroup === serie.grupo} alTocar={() => setGrupo(g.comparabilityGroup)} />
            ))}
          </View>
          <Texto clase="nota" color="tenue">
            {COPY_ANTROPOMETRIA.explicacionDeComparabilidad}
          </Texto>
        </Seccion>
      ) : null}
      <Seccion titulo="Toma por toma">
        <View>
          {[...tomas].reverse().map((t) => (
            <RenglonDeLaToma key={t.evaluacionId} toma={t} serie={serie} deOtroGrupo={otraObservacion(datos, metrica, t.evaluacionId, serie)} elegida={t.evaluacionId === o.punto.sourceEvaluationId} alElegir={() => setElegida(t.evaluacionId)} />
          ))}
        </View>
        <Texto clase="nota" color="tenue">
          El cambio de cada renglón es contra la toma anterior que tiene la medida.
        </Texto>
      </Seccion>
    </Hoja>
  );
}

/** La observación de esa toma, si es de otro protocolo, método o unidad que los del gráfico. */
function otraObservacion(datos: DatosDeEvolucion, metrica: string, evaluacionId: string, serie: SerieDeLaMedida): Observacion | null {
  if (indiceDeLaToma(serie.observaciones, evaluacionId) !== null) return null;
  return serieDe(datos, metrica)?.observaciones.find((o) => o.punto.sourceEvaluationId === evaluacionId) ?? null;
}

/** De dónde sale el valor que se mira. */
function Procedencia({ observacion: { punto, grupo, delDia } }: { observacion: Observacion }) {
  const metodo = grupo?.methodVersionId ? (nombreDeMetodo(grupo.methodVersionId) ?? COPY_ANTROPOMETRIA.metodoSinNombre) : null;
  const clase = `${ETIQUETA_DE_CLASE_DE_DATO[punto.dataClass]}${punto.correctionState === 'CORRECTED' ? ` · ${COPY_ANTROPOMETRIA.corregida}` : ''}${delDia.total > 1 ? ` · ${delDia.orden} de ${delDia.total} del día` : ''}`;
  return (
    <View accessible style={estilos.procedencia}>
      <Texto clase="notaFuerte" style={estilos.alMedio}>
        {clase}
      </Texto>
      {grupo ? (
        <Texto clase="nota" color="tenue" style={estilos.alMedio}>
          {metodo ? `${metodo} · ${grupo.protocolName}` : grupo.protocolName}
        </Texto>
      ) : null}
    </View>
  );
}

function RenglonDeLaToma({ toma, serie, deOtroGrupo, elegida, alElegir }: { toma: TomaDelRiel; serie: SerieDeLaMedida; deOtroGrupo: Observacion | null; elegida: boolean; alElegir: () => void }) {
  const i = indiceDeLaToma(serie.observaciones, toma.evaluacionId);
  if (i === null) {
    return (
      <View style={estilos.renglon} accessible>
        <Texto clase="lectura" color="tenue" style={estilos.fechaDelRenglon}>
          {fechaCivil(toma.fecha)}
        </Texto>
        <Texto clase="nota" color="tenue">
          {deOtroGrupo ? `${valorConUnidad(deOtroGrupo)} · con otro método` : 'sin esta medida'}
        </Texto>
      </View>
    );
  }
  const o = serie.observaciones[i]!;
  const anterior = serie.observaciones[i - 1] ?? null;
  const d = anterior ? diferenciaDescriptiva(anterior, o) : null;
  const cambio = !d ? 'la primera' : d.delta === 0 ? 'igual' : diferenciaContraLaPrimera(Number(d.delta.toPrecision(12)), o.punto.unit);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${fechaCivil(toma.fecha)}, ${cantidad(o.punto.value, o.punto.unit)}, ${cambio}`}
      {...estadoParaElLector({ selected: elegida }, 'button')}
      onPress={alElegir}
      style={({ pressed }) => [estilos.renglon, elegida && estilos.renglonElegido, pressed && estilos.apretado]}
    >
      <Texto clase="lectura" style={estilos.fechaDelRenglon}>
        {fechaCivil(toma.fecha)}
      </Texto>
      <Texto clase="nota" color="tenue">
        {cambio}
      </Texto>
      <Texto clase="nombre" style={estilos.valorDelRenglon}>
        {valorConUnidad(o)}
      </Texto>
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  cabeza: { gap: 2 },
  pasos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  procedencia: { flex: 1, gap: 2 },
  alMedio: { textAlign: 'center' },
  grupos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  renglon: { minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: ESPACIO.medio, paddingVertical: 10, paddingHorizontal: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  renglonElegido: { backgroundColor: C.superficieAlta, borderRadius: 12 },
  fechaDelRenglon: { flexGrow: 1 },
  valorDelRenglon: { minWidth: 76, textAlign: 'right' },
  apretado: { opacity: 0.6 },
}));
