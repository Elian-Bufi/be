/**
 * «Medidas»: el cuerpo en el medio y cada medida al costado, atada a su cinta o a su punto. Es la lámina de Dirección, viva:
 * se cambia de toma y cada número cambia con ella; se toca una medida y abajo sale su año.
 *
 * De arriba a abajo: qué toma se mira · Circunferencias o Pliegues · el peso y la suma de los pliegues, de la primera toma a
 * esta · la lámina · contra qué toma es cada cambio · el año de la medida elegida · lo que calculan las fórmulas.
 */
import { numero, type MedidaDeLaToma, type SexoDeLaLamina, type SexoParaLosCalculos, type UltimaToma } from '@be/domain';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { familiaQueSeVe, type FamiliaDeLaFigura } from '../../composicion-de-la-figura';
import { fechaCorta, valorConUnDecimal } from '../../formato';
import { SUMA_DEL_MAPA } from '../../mapa-en-carrusel';
import { filaDeLaMedida } from '../../medidas-en-el-mismo-tiempo';
import { CambiarLaFigura, ElegirLaFigura, useFiguraDeLasMedidas } from './elegir-figura';
import { resumenDe } from '../../serie-de-la-medida';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import type { DatosDeEvolucion } from './anio';
import { LoCalculado } from './calculadas';
import { cambioDeLaMedida, contraQueToma, type ContraQue } from './comparar';
import { lugaresDeLaFamilia } from './lamina';
import { Lamina, type MedidaDeLaLamina } from './lamina-dibujada';
import { ElAnioDeLaMedida } from './medida';
import { RielDeTomas, type TomaDelRiel } from './riel';

const FAMILIAS: readonly { readonly valor: FamiliaDeLaFigura; readonly texto: string }[] = [
  { valor: 'PERIMETROS', texto: 'Circunferencias' },
  { valor: 'PLIEGUES', texto: 'Pliegues' },
];
/** La que se ve primero de cada familia, si la persona no eligió otra. */
const PRIMERA_DE_LA_FAMILIA: Readonly<Record<FamiliaDeLaFigura, string>> = { PERIMETROS: 'perimetro-cintura', PLIEGUES: 'pliegue-abdominal' };

export function MedidasDelCuerpo({
  datos,
  tomas,
  indice,
  alElegirLaToma,
  familia,
  alElegirLaFamilia,
  sitio,
  alElegirElSitio,
  contra,
  alElegirContraQue,
  sexoDelPerfil,
  sexoDeLasTomas,
  abrir,
}: {
  readonly datos: DatosDeEvolucion;
  readonly tomas: readonly TomaDelRiel[];
  readonly indice: number;
  readonly alElegirLaToma: (evaluacionId: string) => void;
  readonly familia: FamiliaDeLaFigura;
  readonly alElegirLaFamilia: (familia: FamiliaDeLaFigura) => void;
  readonly sitio: string | null;
  readonly alElegirElSitio: (metrica: string) => void;
  readonly contra: ContraQue;
  readonly alElegirContraQue: (contra: ContraQue) => void;
  readonly sexoDelPerfil: SexoParaLosCalculos | null | undefined;
  readonly sexoDeLasTomas: SexoDeLaLamina | null;
  readonly abrir: (metrica: string) => void;
}) {
  const figura = useFiguraDeLasMedidas(sexoDelPerfil, sexoDeLasTomas);
  const compu = useEsCompu();
  const { evaluacionId } = tomas[indice]!;
  const toma = useMemo(() => resumenDe(datos, evaluacionId), [datos, evaluacionId]);
  const primera = useMemo(() => resumenDe(datos, tomas[0]!.evaluacionId), [datos, tomas]);
  if (!toma || !primera) return null;
  // Las familias que tiene alguna toma del año: si esta no tiene una, el botón queda y se dice que falta.
  const [conPerimetros, conPliegues] = (['PERIMETROS', 'PLIEGUES'] as const).map((f) => lugaresDeLaFamilia(f, datos.metrics.filter((m) => m.series.length > 0).map((m) => ({ metrica: m.metricCode }))).length > 0) as [boolean, boolean];
  const visible = familiaQueSeVe(familia, conPerimetros, conPliegues);
  const claves = lugaresDeLaFamilia(visible, toma.medidas);
  const elegida = sitio !== null && (claves as readonly string[]).includes(sitio) ? sitio : ((claves as readonly string[]).includes(PRIMERA_DE_LA_FAMILIA[visible]) ? PRIMERA_DE_LA_FAMILIA[visible] : (claves[0] ?? null));
  const anterior = tomas[indice - 1] ?? null;
  const laElegida = toma.medidas.find((m) => m.metrica === elegida) ?? null;
  const loQueSeMira = { datos, toma, tomas, indice, primera, contra, abrir };
  const deLaPrimeraAEsta = (
    <View style={estilos.botones}>
      <DeLaPrimeraAEsta nombre="Peso" medida={toma.medidas.find((m) => m.metrica === 'peso')} primera={primera} abrir={abrir} />
      <DeLaPrimeraAEsta nombre="Seis pliegues" medida={toma.derivadas.find((m) => m.metrica === SUMA_DEL_MAPA)} primera={primera} abrir={abrir} />
    </View>
  );
  const elCuerpo = (
    <>
      <RielDeTomas tomas={tomas} indice={indice} alElegir={alElegirLaToma} />
      <PuedeEstarIncompleta toma={toma} otras={tomas.filter((t) => t.evaluacionId !== evaluacionId && t.fecha === toma.fecha)} />
      {conPerimetros && conPliegues ? (
        <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Qué medidas ver en el cuerpo">
          {FAMILIAS.map((f) => (
            <Boton key={f.valor} texto={f.texto} alto="chico" elegido={f.valor === visible} alTocar={() => alElegirLaFamilia(f.valor)} style={estilos.mitad} />
          ))}
        </View>
      ) : null}
      {compu ? null : deLaPrimeraAEsta}
      {claves.length === 0 && (conPerimetros || conPliegues) ? (
        <Aviso titulo={`La toma del ${fechaCorta(toma.fecha)} no tiene ${visible === 'PERIMETROS' ? 'circunferencias' : 'pliegues'}`} texto="Con las flechas de arriba podés ver otra." icono="antropometria" />
      ) : null}
      {claves.length > 0 && figura.falta ? <ElegirLaFigura /> : null}
      {claves.length > 0 && figura.sexo ? (
        <>
          <LaminaDeLaToma datos={datos} toma={toma} tomas={tomas} indice={indice} primera={primera} contra={contra} anterior={anterior} familia={visible} sexo={figura.sexo} elegida={elegida} alElegir={alElegirElSitio} />
          <View style={estilos.contra}>
            <Texto clase="nota" color="tenue">
              {contraQueToma(contra, toma, primera, anterior)}
            </Texto>
            {tomas.length > 2 ? (
              <View style={estilos.botones} accessibilityRole="radiogroup" accessibilityLabel="Contra qué toma va cada cambio">
                <Boton texto="Contra la primera" alto="chico" elegido={contra === 'PRIMERA'} alTocar={() => alElegirContraQue('PRIMERA')} style={estilos.mitad} />
                <Boton texto="Contra la anterior" alto="chico" elegido={contra === 'ANTERIOR'} alTocar={() => alElegirContraQue('ANTERIOR')} style={estilos.mitad} />
              </View>
            ) : null}
            {figura.laEligio ? <CambiarLaFigura /> : null}
          </View>
        </>
      ) : null}
    </>
  );
  const losNumeros = (
    <>
      {compu ? deLaPrimeraAEsta : null}
      {elegida && laElegida ? <ElAnioDeLaMedida datos={datos} metrica={elegida} nombre={laElegida.nombre} evaluacionId={evaluacionId} contra={contra} alElegirLaToma={alElegirLaToma} abrir={() => abrir(elegida)} /> : null}
      <LoCalculado {...loQueSeMira} sexoDelPerfil={sexoDelPerfil} />
    </>
  );
  // En la computadora, tocar un lugar del cuerpo cambia lo de al lado: no hay que bajar a buscarlo.
  return <Columnas primera={elCuerpo} segunda={losNumeros} parte="50%" tope={600} separacion={ESPACIO.normal} />;
}

/** El cuerpo con las medidas de una toma en su lugar. `solo`: las que se muestran (una revisión muestra las que miró el profesional). */
export function LaminaDeLaToma({
  datos,
  toma,
  tomas,
  indice,
  primera,
  contra,
  anterior,
  familia,
  sexo,
  elegida,
  alElegir,
  solo,
  tope,
}: {
  datos: DatosDeEvolucion;
  toma: UltimaToma;
  tomas: readonly TomaDelRiel[];
  indice: number;
  primera: UltimaToma;
  contra: ContraQue;
  anterior: TomaDelRiel | null;
  familia: FamiliaDeLaFigura;
  sexo: SexoDeLaLamina;
  elegida: string | null;
  alElegir: (metrica: string) => void;
  solo?: readonly string[];
  tope?: number;
}) {
  const medidas = useMemo((): MedidaDeLaLamina[] => {
    const claves = new Set<string>(lugaresDeLaFamilia(familia, toma.medidas));
    return toma.medidas
      .filter((m) => claves.has(m.metrica) && (!solo || solo.includes(m.metrica)))
      .map((medida) => ({ medida, cambio: cambioDeLaMedida(medida, toma.evaluacionId, contra, primera, contra === 'ANTERIOR' ? (anterior?.fecha ?? null) : null), fila: filaDeLaMedida(datos, medida.metrica, tomas) }));
  }, [datos, toma, tomas, primera, contra, anterior, familia, solo]);
  return <Lamina sexo={sexo} familia={familia} medidas={medidas} tomas={tomas} indice={indice} elegida={elegida} alElegir={alElegir} tope={tope} />;
}

/** «Peso · 61,2 → 61,9 kg»: de la primera toma a la que se mira. Sin la primera, solo el valor. */
function DeLaPrimeraAEsta({ nombre, medida, primera, abrir }: { nombre: string; medida: MedidaDeLaToma | undefined; primera: UltimaToma; abrir: (metrica: string) => void }) {
  if (!medida) return null;
  const { punto } = medida.actual;
  const antes = [...primera.medidas, ...primera.derivadas].find((m) => m.metrica === medida.metrica && m.actual.punto.comparabilityGroup === punto.comparabilityGroup && m.actual.punto.sourceEvaluationId !== punto.sourceEvaluationId);
  const escrito = (v: number): string => (punto.dataClass === 'DERIVED' ? numero(v) : valorConUnDecimal(v));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nombre}: ${escrito(punto.value)} ${punto.unit}${antes ? `. El ${fechaCorta(primera.fecha)} era ${escrito(antes.actual.punto.value)}` : ''}`}
      accessibilityHint="Abre la medida, toma por toma"
      onPress={() => abrir(medida.metrica)}
      style={({ pressed }) => [estilos.cifra, pressed && estilos.apretada]}
    >
      <Texto clase="nota" color="tenue">
        {nombre}
      </Texto>
      <Texto clase="nombre">
        {antes ? <Texto clase="nota" color="tenue">{`${escrito(antes.actual.punto.value)} → `}</Texto> : null}
        {escrito(punto.value)}
        <Texto clase="nota" color="tenue">{` ${punto.unit}`}</Texto>
      </Texto>
    </Pressable>
  );
}

/** D-3 · si ese día hubo otra evaluación, esta toma puede estar incompleta, y la pantalla no la muestra como completa. */
function PuedeEstarIncompleta({ toma, otras }: { toma: UltimaToma; otras: readonly TomaDelRiel[] }) {
  const [abierto, setAbierto] = useState(false);
  if (otras.length === 0) return null;
  const medidas = toma.medidas.length;
  const resultados = toma.derivadas.length;
  const seVen = `${numero(medidas)} ${medidas === 1 ? 'medida' : 'medidas'}${resultados > 0 ? ` y ${numero(resultados)} ${resultados === 1 ? 'resultado de fórmula' : 'resultados de fórmulas'}` : ''}`;
  return (
    <Aviso titulo="Esta toma puede estar incompleta" texto={`El ${fechaCorta(toma.fecha)} también hubo ${otras.length === 1 ? 'otra evaluación' : 'otras evaluaciones'} (${otras.map((t) => t.etiqueta).join(', ')}).`} icono="informacion">
      {abierto ? (
        <Texto clase="nota" color="tenue">
          {`BE muestra una sola medición por día y por medida: si dos evaluaciones de ese día tomaron la misma medida, se ve una. De esta toma se ${medidas + resultados === 1 ? 've' : 'ven'} ${seVen}; lo que no se ve sigue registrado en su evaluación.`}
        </Texto>
      ) : null}
      <Boton texto={abierto ? 'Menos detalle' : 'Por qué'} alto="chico" alTocar={() => setAbierto((a) => !a)} />
    </Aviso>
  );
}

const estilos = estilosPorTema((C) => ({
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  // Dos en la fila, del mismo ancho; con la letra grande, cada uno toma la suya.
  mitad: { flexGrow: 1, flexBasis: 140 },
  contra: { gap: ESPACIO.chico },
  cifra: { flexGrow: 1, flexBasis: 140, minHeight: 60, justifyContent: 'center', gap: 2, paddingHorizontal: ESPACIO.medio, paddingVertical: ESPACIO.chico, borderRadius: RADIO.control, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  apretada: { opacity: 0.7 },
}));
