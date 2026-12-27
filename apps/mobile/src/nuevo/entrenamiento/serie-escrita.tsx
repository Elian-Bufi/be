/**
 * Una serie que se anota a mano, en las dos pantallas donde pasa: «Ya la hice» y la corrección.
 *
 * - **`FilaDeSerie`**: la casilla («la hice»), su nombre, lo que queda y la flecha que la abre.
 * - **`EditorDeSerie`**: los mismos dos números de la sesión, con menos y más a los lados, y el esfuerzo debajo. Una
 *   serie por tiempo lleva solo cuánto duró. Lo que se ve grande es lo que se registra: si el plan da un rango, no elige por
 *   la persona.
 */
import type { PrescripcionConObjetivos } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { accesibilidadDelDesplegable } from '../../desplegable';
import { textosDelEsfuerzo, type NotacionDelEsfuerzo } from '../../esfuerzo-en-la-app';
import { estadoParaElLector } from '../../para-el-lector';
import { TEXTOS_DEL_REGISTRO_RAPIDO as TR } from '../../registro-rapido';
import { basesDeLaPrescripcion, type ErroresDeFila, type FilaDeLaTabla, type FilaEscrita, type Unidad } from '../../series-de-la-sesion';
import { Boton, type ConPuntero } from '../boton';
import { Campo } from '../campo';
import { Icono } from '../icono';
import { NumeroConPasos } from '../sesion/numero';
import { cargaALaVista, conQueSeHace, conSuBase, filaDelEsfuerzo, moverLaCarga, moverLasRepeticiones, opcionesDelEsfuerzo, repeticionesALaVista, type OpcionDelEsfuerzo } from '../sesion/serie';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';

const ENTRE_COLUMNAS = 14;
const EN_PALABRAS: Readonly<Record<Unidad, string>> = { kg: 'kilos', lb: 'libras' };

/** La casilla redonda: llena si va, punteada si no. Se lee «Serie 2 de Sentadilla, marcada». */
export function CasillaRedonda({ marcada, etiqueta, pista, alTocar }: { readonly marcada: boolean; readonly etiqueta: string; readonly pista?: string; readonly alTocar: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={etiqueta} accessibilityHint={pista} {...estadoParaElLector({ checked: marcada })} onPress={alTocar} style={({ pressed }) => [estilos.toqueDeLaCasilla, pressed && estilos.apretado]}>
      <DibujoDeLaCasilla marcada={marcada} />
    </Pressable>
  );
}

export function DibujoDeLaCasilla({ marcada }: { readonly marcada: boolean }) {
  return <View style={[estilos.casilla, marcada && estilos.marcada]}>{marcada ? <Icono nombre="tilde" tamano={18} color="sobreAccion" /> : null}</View>;
}

export function FilaDeSerie({
  nombre,
  ejercicio,
  queda,
  marca,
  error,
  marcada,
  pista,
  tachada = false,
  abierta,
  alMarcar,
  alAbrir,
  children,
}: {
  readonly nombre: string;
  readonly ejercicio: string;
  /** Lo que se registra de esta serie, con lo que hay hasta ahora. */
  readonly queda: string;
  /** Un renglón más: «Como el plan», «Antes: 60 kg · 8 reps». */
  readonly marca?: string | null;
  readonly error?: string | null;
  readonly marcada: boolean;
  readonly pista?: string;
  readonly tachada?: boolean;
  /** Si se abre acá mismo. Sin esto, se abre en una hoja. */
  readonly abierta?: boolean;
  readonly alMarcar: () => void;
  readonly alAbrir: () => void;
  readonly children?: ReactNode;
}) {
  const paraLeer = [`${nombre} de ${ejercicio}`, tachada ? 'Se quita' : null, queda, marca, error].filter(Boolean).join('. ');
  return (
    <View style={estilos.fila}>
      <View style={estilos.renglon}>
        <CasillaRedonda marcada={marcada} etiqueta={`${nombre} de ${ejercicio}`} pista={pista} alTocar={alMarcar} />
        <Pressable
          accessibilityRole="button"
          {...(abierta === undefined ? { accessibilityLabel: paraLeer, accessibilityHint: 'Abre la serie para cambiarla' } : accesibilidadDelDesplegable(abierta, paraLeer))}
          onPress={alAbrir}
          style={({ pressed, hovered }: ConPuntero) => [estilos.textos, hovered && estilos.encima, pressed && estilos.apretado]}
        >
          <View style={estilos.dosRenglones}>
            <Texto clase="nota" color="tenue">
              {[nombre, marca].filter(Boolean).join(' · ')}
            </Texto>
            <Texto clase="nombre" color={marcada ? 'tinta' : 'tenue'} style={tachada && estilos.tachado}>
              {queda}
            </Texto>
          </View>
          <Icono nombre={abierta === undefined ? 'derecha' : abierta ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
        </Pressable>
      </View>
      {error ? (
        <Texto clase="nota" color="error" accessibilityRole="alert" accessibilityLiveRegion="polite" style={estilos.debajo}>
          {error}
        </Texto>
      ) : null}
      {abierta ? <View style={estilos.adentro}>{children}</View> : null}
    </View>
  );
}

export function EditorDeSerie({
  fila,
  nombre,
  ejercicio,
  escrita,
  unidad,
  notacion,
  conEsfuerzo,
  tiempo,
  errores,
  alEscribir,
}: {
  readonly fila: FilaDeLaTabla;
  /** «Serie 2»: cómo la nombra el lector en cada campo. */
  readonly nombre: string;
  readonly ejercicio: Pick<PrescripcionConObjetivos, 'exerciseName' | 'loadBasis' | 'repetitionBasis'>;
  readonly escrita: FilaEscrita;
  readonly unidad: Unidad;
  readonly notacion: NotacionDelEsfuerzo;
  readonly conEsfuerzo: boolean;
  /** En una serie por tiempo: lo escrito y lo que pide el plan, si se sabe. `null` en las demás. */
  readonly tiempo: { readonly valor: string; readonly delPlan: string } | null;
  readonly errores?: ErroresDeFila;
  readonly alEscribir: (campo: keyof FilaEscrita, texto: string) => void;
}) {
  const [ancho, setAncho] = useState(0);
  const medir = (e: LayoutChangeEvent) => setAncho(Math.floor(e.nativeEvent.layout.width));
  if (tiempo) {
    return (
      <View style={estilos.editor}>
        <Campo
          etiqueta={TR.cuantoDuro}
          accessibilityLabel={`${TR.cuantoDuro}, ${nombre.toLowerCase()}`}
          ayuda={TR.ayudaDeCuantoDuro}
          value={tiempo.valor}
          placeholder={tiempo.delPlan}
          keyboardType="numbers-and-punctuation"
          error={errores?.tiempo ?? errores?.fila ?? null}
          onChangeText={(t) => alEscribir('tiempo', t)}
        />
        {/* Lo que duró siempre se anota (DL-223). Si fue lo del plan, alcanza con decirlo. */}
        {tiempo.delPlan && tiempo.valor.trim() === '' ? <Boton texto={`Duró lo del plan: ${tiempo.delPlan}`} alto="chico" alTocar={() => alEscribir('tiempo', tiempo.delPlan)} /> : null}
      </View>
    );
  }
  const carga = cargaALaVista({ fila, filas: [fila], escrita, antes: [], unidad });
  const reps = repeticionesALaVista({ fila, escrita });
  const conQue = conQueSeHace(ejercicio);
  const bases = basesDeLaPrescripcion(ejercicio);
  const cual = nombre.toLowerCase();
  const mitad = (ancho - ENTRE_COLUMNAS) / 2;
  const tocar = (campo: 'carga' | 'repeticiones', nuevo: string | null) => (nuevo === null ? null : () => alEscribir(campo, nuevo));
  const moverCarga = (hacia: -1 | 1) => tocar('carga', moverLaCarga(carga, hacia, unidad, conQue));
  const moverReps = (hacia: -1 | 1) => tocar('repeticiones', moverLasRepeticiones(reps, hacia, null));
  return (
    <View style={estilos.editor} onLayout={medir}>
      {ancho > 0 ? (
        <View style={estilos.columnas}>
          <View style={estilos.columna}>
            <NumeroConPasos
              que="carga"
              texto={carga.texto}
              escrito={carga.deDonde === 'nada' ? '' : carga.texto}
              sinElegir={carga.valor === null}
              rotulo={conSuBase(carga.unidad, bases.carga)}
              etiqueta={`Carga, ${cual}, en ${EN_PALABRAS[carga.unidad]}${bases.carga ? `, ${bases.carga}` : ''}`}
              error={errores?.carga ?? null}
              ancho={mitad}
              maximo={38}
              alEscribir={(t) => alEscribir('carga', t)}
              menos={moverCarga(-1)}
              mas={moverCarga(1)}
            />
          </View>
          <View style={estilos.columna}>
            <NumeroConPasos
              que="repeticiones"
              texto={reps.texto}
              escrito={reps.valor === null ? '' : reps.texto}
              sinElegir={reps.valor === null}
              rotulo={conSuBase('reps', bases.repeticiones)}
              etiqueta={`Repeticiones, ${cual}${bases.repeticiones ? `, ${bases.repeticiones}` : ''}`}
              error={errores?.repeticiones ?? null}
              ancho={mitad}
              maximo={38}
              teclado="number-pad"
              alEscribir={(t) => alEscribir('repeticiones', t)}
              menos={moverReps(-1)}
              mas={moverReps(1)}
            />
          </View>
        </View>
      ) : null}
      {conEsfuerzo ? <Esfuerzo fila={fila} escrita={escrita} notacion={notacion} alElegir={(t) => alEscribir('rir', t)} /> : null}
      {errores?.rir || errores?.fila ? (
        <Texto clase="nota" color="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {errores.rir ?? errores.fila}
        </Texto>
      ) : null}
    </View>
  );
}

/** El esfuerzo: los valores de siempre a un toque y, con el último botón, todos. Se abren acá: ya estamos en una hoja. */
function Esfuerzo({ fila, escrita, notacion, alElegir }: { readonly fila: FilaDeLaTabla; readonly escrita: FilaEscrita; readonly notacion: NotacionDelEsfuerzo; readonly alElegir: (texto: string) => void }) {
  const [todos, setTodos] = useState(false);
  const corto = filaDelEsfuerzo(fila, escrita, notacion, true);
  if (!corto) return null;
  const t = textosDelEsfuerzo(notacion);
  const opcion = (o: OpcionDelEsfuerzo) => (
    <Pressable
      key={o.valor}
      accessibilityRole="button"
      accessibilityLabel={`${corto.rotulo} ${o.texto}${o.pedida ? ', el que pide el plan' : ''}`}
      {...estadoParaElLector({ selected: o.elegida }, 'button')}
      onPress={() => alElegir(o.elegida ? '' : o.valor)}
      style={({ pressed }) => [estilos.opcion, o.pedida && estilos.pedida, o.elegida && estilos.elegida, pressed && estilos.apretado]}
    >
      <Texto clase="botonChico" color={o.elegida ? 'fondo' : 'tinta'} maxFontSizeMultiplier={1.15}>
        {o.texto}
      </Texto>
    </Pressable>
  );
  const pedida = opcionesDelEsfuerzo(fila, escrita, notacion).find((o) => o.pedida);
  return (
    <View style={estilos.esfuerzo}>
      <Texto clase="notaFuerte" color="tenue">
        {`${corto.rotulo} (opcional)`}
      </Texto>
      {todos ? (
        <>
          <Texto clase="nota" color="tenue">
            {`${t.ayuda}. ${t.ejemplo}.`}
          </Texto>
          <View style={estilos.opciones}>{opcionesDelEsfuerzo(fila, escrita, notacion).map(opcion)}</View>
        </>
      ) : (
        <View style={estilos.opciones}>
          {corto.opciones.map(opcion)}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Más opciones de ${corto.rotulo}${corto.mas.elegida ? `: elegiste ${corto.mas.texto}` : ''}`}
            {...estadoParaElLector({ selected: corto.mas.elegida }, 'button')}
            onPress={() => setTodos(true)}
            style={({ pressed }) => [estilos.opcion, corto.mas.pedida && estilos.pedida, corto.mas.elegida && estilos.elegida, pressed && estilos.apretado]}
          >
            <Texto clase="botonChico" color={corto.mas.elegida ? 'fondo' : 'tinta'} maxFontSizeMultiplier={1.15}>
              {corto.mas.texto}
            </Texto>
          </Pressable>
        </View>
      )}
      {pedida ? (
        <Texto clase="nota" color="tenue">
          {`El de borde punteado (${pedida.texto}) es el que pide el plan. Si no elegís ninguno, queda ese.`}
        </Texto>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  toqueDeLaCasilla: { width: TOQUE, height: TOQUE, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  casilla: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.bordeControl, alignItems: 'center', justifyContent: 'center' },
  marcada: { borderStyle: 'solid', borderColor: C.accion, backgroundColor: C.accion },
  fila: { borderTopWidth: 1, borderTopColor: C.suave, paddingVertical: 6 },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.minimo },
  textos: { flex: 1, minWidth: 0, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, paddingHorizontal: ESPACIO.chico, borderRadius: RADIO.control },
  dosRenglones: { flex: 1, minWidth: 0 },
  tachado: { textDecorationLine: 'line-through' },
  debajo: { paddingLeft: 44 },
  adentro: { gap: ESPACIO.medio, paddingTop: ESPACIO.chico, paddingBottom: ESPACIO.medio },
  editor: { gap: ESPACIO.medio },
  columnas: { flexDirection: 'row', gap: ENTRE_COLUMNAS },
  columna: { flex: 1, minWidth: 0, gap: ESPACIO.chico, justifyContent: 'space-between' },
  esfuerzo: { gap: ESPACIO.chico },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  opcion: { flexGrow: 1, flexShrink: 1, flexBasis: 48, maxWidth: 88, minHeight: TOQUE, borderRadius: RADIO.pildora, borderWidth: 1, borderColor: C.bordeBoton, alignItems: 'center', justifyContent: 'center' },
  pedida: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.tinta },
  elegida: { backgroundColor: C.tinta, borderColor: C.tinta, borderStyle: 'solid' },
  encima: { backgroundColor: C.velo },
  apretado: { opacity: 0.6 },
}));
