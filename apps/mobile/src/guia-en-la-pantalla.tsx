/**
 * La guía de la primera vez, como pieza (maqueta de la app aprobada por Dirección el 2026-12-03, sección 8). La lógica,
 * los textos y lo guardado, en `guia-de-la-primera-vez.ts`.
 *
 * Cada pantalla principal la pone donde empieza su contenido, debajo de sus pestañas: `<GuiaDeLaPrimeraVez guia={…} />`.
 * La pieza no dibuja nada en la pantalla; mide ese lugar y, la primera vez, abre encima una capa con:
 * - **el ejemplo**, en ese mismo lugar y a lo ancho del contenido, dentro de la pieza «Ejemplo» de DL-211 con el aviso
 *   «Estos no son tus datos: así se trabaja en esta pantalla». No se toca ni se recorre con el lector;
 * - **el velo**, que oscurece todo menos el sector del paso, con un borde en el acento alrededor;
 * - **el globo** del paso: «Paso 2 de 4», el título, el texto, «Saltear» y «Siguiente» (en el último, «Entendido»).
 *   TalkBack lo lee entero y otra vez al cambiar; cada botón mide al menos 48 dp.
 * El último paso señala el (?) de la cabecera. Terminar o saltear la guarda como vista en el teléfono; el (?) tiene «Ver la
 * guía de nuevo». Mientras la guía está abierta, la pantalla de abajo no recibe toques.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Modal, Text, useWindowDimensions, View } from 'react-native';
import { medirElBotonDeAyuda, useAyudaDeLaPantalla, type AyudaDeLaPantalla } from './ayuda-en-la-cabecera';
import { Ejemplo } from './ejemplo';
import {
  controlesDeLaGuia,
  crearRegistroDeGuias,
  etiquetaDelPasoDeLaGuia,
  GUIA_AL_EMPEZAR,
  guiaTras,
  guiaVigente,
  lugarDelGlobo,
  OBJETIVO_DE_LA_AYUDA,
  pasosConElFinal,
  registrarGuiaDeLaPantalla,
  suscribirseALaGuiaVigente,
  TEXTOS_DE_LA_GUIA,
  versionDeLaGuiaVigente,
  type EstadoDeLaGuia,
  type PasoDeLaGuia,
  type Rectangulo,
} from './guia-de-la-primera-vez';
import { Boton, estilosPorTema } from './ui';

export const registroDeGuias = crearRegistroDeGuias(AsyncStorage);
void registroDeGuias.leer();

/** La guía de una pantalla: su clave (la que se guarda), sus pasos sin el del (?) y el ejemplo que se muestra. */
export interface DefinicionDeGuia {
  readonly clave: string;
  readonly pasos: readonly PasoDeLaGuia[];
  /** El ejemplo, con datos genéricos; marca cada sector de un paso con `ObjetivoDeLaGuia`. */
  readonly Ejemplo: () => ReactNode;
  /** Si la pantalla no registra su propia ayuda, la de la guía: así el (?) del último paso existe. */
  readonly ayuda?: AyudaDeLaPantalla;
}

/** Si la guía de esa pantalla está pendiente: `false` mientras se lee lo guardado. */
export function useGuiaPendiente(clave: string): boolean {
  useSyncExternalStore(registroDeGuias.suscribir, registroDeGuias.version, registroDeGuias.version);
  return registroDeGuias.vista(clave) === false;
}

/** Para la cabecera: la guía de la pantalla que se ve, para «Ver la guía de nuevo»; `null` si no tiene. */
export function useGuiaVigente(): { readonly texto: string; readonly alTocar: () => void } | undefined {
  useSyncExternalStore(suscribirseALaGuiaVigente, versionDeLaGuiaVigente, versionDeLaGuiaVigente);
  const clave = guiaVigente();
  if (!clave) return undefined;
  return { texto: TEXTOS_DE_LA_GUIA.verDeNuevo, alTocar: () => void registroDeGuias.olvidar(clave) };
}

type Medible = View;
const ContextoDeObjetivos = createContext<Map<string, Medible> | null>(null);

/** Un sector del ejemplo que un paso resalta. Fuera de la guía, solo dibuja lo de adentro. */
export function ObjetivoDeLaGuia({ clave, children }: { clave: string; children: ReactNode }) {
  const objetivos = useContext(ContextoDeObjetivos);
  return (
    <View
      collapsable={false}
      ref={(v) => {
        if (!objetivos) return;
        if (v) objetivos.set(clave, v);
        else objetivos.delete(clave);
      }}
    >
      {children}
    </View>
  );
}

const medir = (v: Medible): Promise<Rectangulo | null> =>
  new Promise((resolver) => v.measureInWindow((x, y, ancho, alto) => resolver(ancho > 0 && alto > 0 ? { x, y, ancho, alto } : null)));

/** Cuánto aire deja el resaltado alrededor del sector. */
const AIRE_DEL_FOCO = 6;

export function GuiaDeLaPrimeraVez({ guia }: { guia: DefinicionDeGuia }) {
  useEffect(() => registrarGuiaDeLaPantalla(guia.clave), [guia.clave]);
  useAyudaDeLaPantalla(guia.ayuda ?? null);
  const pendiente = useGuiaPendiente(guia.clave);
  const lugar = useRef<View>(null);
  const [contenido, setContenido] = useState<Rectangulo | null>(null);
  // El lugar del contenido se mide al quedar pendiente: la pantalla ya está dibujada arriba de todo.
  const medirElLugar = useCallback(() => {
    if (!lugar.current) return;
    void medir(lugar.current).then((r) => {
      if (r) setContenido(r);
      // Sin alto (la pieza no tiene contenido), se mide igual el borde de arriba y el ancho.
      else lugar.current?.measureInWindow((x, y, ancho) => setContenido({ x, y, ancho: ancho > 0 ? ancho : 0, alto: 0 }));
    });
  }, []);
  useEffect(() => {
    if (pendiente) {
      const t = setTimeout(medirElLugar, 120);
      return () => clearTimeout(t);
    }
    setContenido(null);
    return undefined;
  }, [pendiente, medirElLugar]);
  return (
    <>
      <View ref={lugar} collapsable={false} style={estilos.lugar} accessible={false} importantForAccessibility="no-hide-descendants" />
      {pendiente && contenido && contenido.ancho > 0 ? <CapaDeLaGuia guia={guia} contenido={contenido} alTerminar={() => void registroDeGuias.marcarVista(guia.clave)} /> : null}
    </>
  );
}

function CapaDeLaGuia({ guia, contenido, alTerminar }: { guia: DefinicionDeGuia; contenido: Rectangulo; alTerminar: () => void }) {
  const { height: altoDeLaPantalla, width: anchoDeLaPantalla } = useWindowDimensions();
  const pasos = useMemo(() => pasosConElFinal(guia.pasos), [guia.pasos]);
  const [estado, setEstado] = useState<EstadoDeLaGuia>(GUIA_AL_EMPEZAR);
  const objetivos = useRef(new Map<string, Medible>()).current;
  const [foco, setFoco] = useState<Rectangulo | null>(null);
  const [altoDelGlobo, setAltoDelGlobo] = useState(0);
  const [listo, setListo] = useState(false);
  const indice = estado.tipo === 'EN_CURSO' ? estado.indice : 0;
  const paso = pasos[indice];

  useEffect(() => {
    if (estado.tipo === 'TERMINADA') alTerminar();
  }, [estado, alTerminar]);

  // Al cambiar de paso (y cuando el ejemplo ya se dibujó), se mide el sector que resalta.
  useEffect(() => {
    if (!listo || !paso) return;
    let vigente = true;
    const objetivo = paso.objetivo === OBJETIVO_DE_LA_AYUDA ? null : objetivos.get(paso.objetivo);
    const medicion = paso.objetivo === OBJETIVO_DE_LA_AYUDA ? medirElBotonDeAyuda() : objetivo ? medir(objetivo) : Promise.resolve(null);
    void medicion.then((r) => {
      if (vigente) setFoco(r);
    });
    return () => {
      vigente = false;
    };
  }, [listo, indice, pasos, objetivos]); // eslint-disable-line react-hooks/exhaustive-deps

  if (estado.tipo === 'TERMINADA' || !paso) return null;
  const controles = controlesDeLaGuia(indice, pasos.length);
  const avanzar = () => setEstado((e) => guiaTras(e, 'siguiente', pasos.length));
  const saltear = () => setEstado((e) => guiaTras(e, 'saltear', pasos.length));
  const hueco = foco ? { x: foco.x - AIRE_DEL_FOCO, y: foco.y - AIRE_DEL_FOCO, ancho: foco.ancho + 2 * AIRE_DEL_FOCO, alto: foco.alto + 2 * AIRE_DEL_FOCO } : null;
  const arribaDelGlobo = lugarDelGlobo(hueco, altoDelGlobo, altoDeLaPantalla);

  return (
    <Modal visible transparent statusBarTranslucent animationType="fade" onRequestClose={saltear}>
      <View style={estilos.capa}>
        {/* El ejemplo, en el lugar del contenido de la pantalla. */}
        <View style={[estilos.panel, { top: contenido.y }]} pointerEvents="none">
          <View style={{ marginLeft: contenido.x, width: contenido.ancho }} onLayout={() => setTimeout(() => setListo(true), 60)}>
            <ContextoDeObjetivos.Provider value={objetivos}>
              <Ejemplo cuando="" aviso={TEXTOS_DE_LA_GUIA.aviso}>
                {guia.Ejemplo()}
              </Ejemplo>
            </ContextoDeObjetivos.Provider>
          </View>
        </View>
        {/* El velo, en cuatro partes alrededor del sector; sin sector, entero. */}
        <Velo hueco={hueco} ancho={anchoDeLaPantalla} alto={altoDeLaPantalla} />
        {hueco ? <View pointerEvents="none" style={[estilos.borde, { left: hueco.x, top: hueco.y, width: hueco.ancho, height: hueco.alto, borderRadius: paso.objetivo === OBJETIVO_DE_LA_AYUDA ? hueco.alto / 2 : 18 }]} /> : null}
        {/* El tope de ancho es el mismo que dan los márgenes de 16 en el teléfono; en la web hace falta decirlo: sin él, el
            texto estira el globo fuera de la pantalla (PLAN-APP-WEB §2.1). */}
        <View style={[estilos.globo, { top: arribaDelGlobo, opacity: altoDelGlobo > 0 ? 1 : 0, maxWidth: Math.max(0, anchoDeLaPantalla - 32) }]} onLayout={(e) => setAltoDelGlobo(Math.ceil(e.nativeEvent.layout.height))} accessibilityViewIsModal>
          <View accessible accessibilityLabel={etiquetaDelPasoDeLaGuia(indice, pasos)} accessibilityLiveRegion="polite">
            <Text style={estilos.contador}>{controles.contador}</Text>
            <Text style={estilos.titulo} android_hyphenationFrequency="normal">
              {paso.titulo}
            </Text>
            <Text style={estilos.texto} android_hyphenationFrequency="normal">
              {paso.texto}
            </Text>
          </View>
          <View style={estilos.pie}>
            <View style={estilos.saltear}>{controles.conSaltear ? <Boton texto={TEXTOS_DE_LA_GUIA.saltear} tipo="enlace" onPress={saltear} /> : null}</View>
            <View style={estilos.puntos} accessible={false} importantForAccessibility="no-hide-descendants">
              {controles.puntos.map((lleno, k) => (
                <View key={k} style={[estilos.punto, lleno && estilos.puntoActual]} />
              ))}
            </View>
            <View style={estilos.avanzar}>
              <Boton texto={controles.avanzar} onPress={avanzar} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Velo({ hueco, ancho, alto }: { hueco: Rectangulo | null; ancho: number; alto: number }) {
  if (!hueco) return <View pointerEvents="none" style={[estilos.velo, { left: 0, top: 0, width: ancho, height: alto }]} />;
  const derecha = hueco.x + hueco.ancho;
  const abajo = hueco.y + hueco.alto;
  return (
    <>
      <View pointerEvents="none" style={[estilos.velo, { left: 0, top: 0, width: ancho, height: Math.max(0, hueco.y) }]} />
      <View pointerEvents="none" style={[estilos.velo, { left: 0, top: abajo, width: ancho, height: Math.max(0, alto - abajo) }]} />
      <View pointerEvents="none" style={[estilos.velo, { left: 0, top: hueco.y, width: Math.max(0, hueco.x), height: hueco.alto }]} />
      <View pointerEvents="none" style={[estilos.velo, { left: derecha, top: hueco.y, width: Math.max(0, ancho - derecha), height: hueco.alto }]} />
    </>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  lugar: { height: 0 },
  capa: { flex: 1 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: COLOR.fondo },
  velo: { position: 'absolute', backgroundColor: COLOR.velo },
  borde: { position: 'absolute', borderWidth: 2, borderColor: COLOR.acento },
  globo: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLOR.borde,
    backgroundColor: COLOR.superficieElevada,
  },
  contador: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: COLOR.tenue },
  titulo: { fontSize: 17, lineHeight: 23, fontWeight: '800', color: COLOR.texto, marginTop: 2 },
  texto: { fontSize: 15, lineHeight: 21, color: COLOR.texto, marginTop: 4 },
  pie: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, columnGap: 8 },
  saltear: { minWidth: 72 },
  puntos: { flexDirection: 'row', gap: 6 },
  punto: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLOR.borde },
  puntoActual: { width: 18, backgroundColor: COLOR.acento },
  avanzar: { minWidth: 120 },
}));

