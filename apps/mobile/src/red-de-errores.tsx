/**
 * DL-226 (pedido de Dirección del 2026-12-06: «se me cerró toda la app sin ningún aviso», usando Entrenamiento en la APK
 * 0.37) · la red de errores de la APK, con React y el teléfono. La lógica (qué se guarda, qué se tapa, el tope y el
 * manejador global) está en `ultimo-problema.ts`, que se prueba sin teléfono.
 *
 * - **La barrera** (`BarreraDeErrores`), en la raíz (App.tsx): si una pantalla falla al dibujarse, en lugar de cerrarse
 *   la app muestra «Algo salió mal», guarda el problema y ofrece volver a Inicio (o al principio, sin sesión). Volver
 *   monta la raíz de nuevo con la sesión del proceso (`sesion-en-memoria.ts`), en Inicio.
 * - **Lo anotado del entrenamiento en curso no se pierde**: vive en el almacén del teléfono, fuera del árbol de React
 *   (`entrenamiento-en-curso.ts`), así que volver a montar la raíz no lo toca. Al atajar el problema, lo escrito que
 *   esperaba su demora se guarda ya, por si después la app se cierra igual.
 * - **El manejador global** (`ErrorUtils.setGlobalHandler`): un error fatal de JavaScript (por ejemplo, en un toque, que
 *   la barrera no ve) se guarda, junto con lo escrito del entrenamiento, y recién después pasa al manejador anterior, que
 *   en el build de release cierra la app. No espera más de `ESPERA_ANTES_DE_CERRAR_MS`.
 * - **El último problema** queda en AsyncStorage (`be-ultimo-problema`), sin datos de la persona, y se ve, se copia y se
 *   borra en Perfil → Ayuda y contacto.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, Text, View, type ErrorUtils } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { extra } from './api';
import { useApariencia } from './apariencia';
import { entrenamientoLocal } from './entrenamiento-en-curso';
import { enCursoEnElTelefono } from './sesion-en-curso';
import { hayUnaSesionRecordada, volverAlInicioAlMontar } from './sesion-en-memoria';
import { BARRA_DEL_SISTEMA, estilosPorTema } from './tema';
import { armarElProblema, crearManejadorGlobal, crearRegistroDelProblema, textosDeLaPantallaDelProblema, type OrigenDelProblema } from './ultimo-problema';

/** El último problema en AsyncStorage: una clave fija, sin cifrar, porque no lleva nada de la persona. */
export const ultimoProblema = crearRegistroDelProblema({
  leer: (clave) => AsyncStorage.getItem(clave),
  guardar: (clave, valor) => AsyncStorage.setItem(clave, valor),
  borrar: (clave) => AsyncStorage.removeItem(clave),
});

/** El nombre de la pantalla vigente, que la raíz anota al navegar: el manejador global no tiene otra forma de saberlo. */
let rutaVigente: string | null = null;
export function anotarLaPantalla(nombre: string): void {
  rutaVigente = nombre;
}

/** Guarda el problema. Nunca tira: si no se puede guardar, no se guarda. */
function guardarElProblema(error: unknown, origen: OrigenDelProblema, componentes?: string | null): Promise<boolean> {
  try {
    const p = armarElProblema({ error, origen, ruta: rutaVigente, version: Constants.expoConfig?.version ?? null, commit: extra.commit ? extra.commit.slice(0, 7) : null, ahora: Date.now(), componentes });
    return ultimoProblema.guardar(p);
  } catch {
    return Promise.resolve(false);
  }
}

/** Lo escrito del entrenamiento en curso que esperaba su demora, al teléfono ya. Nunca tira. */
function guardarLoEscrito(): Promise<unknown> {
  try {
    return entrenamientoLocal.guardarYa().catch(() => undefined);
  } catch {
    return Promise.resolve();
  }
}

let instalada = false;

/** Pone el manejador global, una sola vez por proceso. Sin `ErrorUtils` (fuera de React Native), no hace nada. */
export function instalarLaRedDeErrores(): void {
  if (instalada) return;
  const utilidades = (globalThis as { ErrorUtils?: ErrorUtils }).ErrorUtils;
  if (!utilidades) return;
  instalada = true;
  utilidades.setGlobalHandler(
    crearManejadorGlobal({
      anterior: utilidades.getGlobalHandler(),
      alFallar: (error) => Promise.all([guardarElProblema(error, 'fatal'), guardarLoEscrito()]),
      esperar: (ms, listo) => {
        setTimeout(listo, ms);
      },
    }),
  );
}

interface EstadoDeLaBarrera {
  readonly conProblema: boolean;
  /** Cuántas veces se volvió: cambia la clave del contenido, que se monta de nuevo desde cero. */
  readonly vuelta: number;
}

/** La barrera de la raíz: si algo falla al dibujarse, «Algo salió mal» en lugar de cerrar la app. */
export class BarreraDeErrores extends Component<{ readonly children: ReactNode }, EstadoDeLaBarrera> {
  override state: EstadoDeLaBarrera = { conProblema: false, vuelta: 0 };

  static getDerivedStateFromError(): Partial<EstadoDeLaBarrera> {
    return { conProblema: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    void guardarElProblema(error, 'pantalla', info.componentStack ?? null);
    void guardarLoEscrito();
  }

  private readonly volver = () => {
    volverAlInicioAlMontar();
    this.setState((e) => ({ conProblema: false, vuelta: e.vuelta + 1 }));
  };

  override render(): ReactNode {
    if (this.state.conProblema) return <PantallaDelProblema volver={this.volver} />;
    return <Fragment key={this.state.vuelta}>{this.props.children}</Fragment>;
  }
}

/** Si hay un entrenamiento en curso en este teléfono. Si no se puede saber, no se promete nada. */
function hayEntrenamientoEnCurso(): boolean {
  try {
    return enCursoEnElTelefono(entrenamientoLocal.sesiones()) !== null;
  } catch {
    return false;
  }
}

/**
 * «Algo salió mal»: a propósito, con piezas de React Native y los colores del tema, sin las piezas de la app (el vidrio,
 * la cabecera, `ui.tsx`), por si el problema está en una de ellas.
 */
function PantallaDelProblema({ volver }: { volver: () => void }) {
  const { tema } = useApariencia();
  const insets = useSafeAreaInsets();
  const textos = textosDeLaPantallaDelProblema({ conSesion: hayUnaSesionRecordada(), conEntrenamiento: hayEntrenamientoEnCurso() });
  return (
    <View style={[estilos.pantalla, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}>
      <Text style={estilos.titulo} accessibilityRole="header">
        {textos.titulo}
      </Text>
      {textos.parrafos.map((p) => (
        <Text key={p} style={estilos.parrafo}>
          {p}
        </Text>
      ))}
      <Pressable accessibilityRole="button" onPress={volver} style={({ pressed }) => [estilos.boton, pressed && estilos.botonApretado]}>
        <Text style={estilos.textoDelBoton}>{textos.boton}</Text>
      </Pressable>
      <StatusBar style={BARRA_DEL_SISTEMA[tema]} />
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  pantalla: { flex: 1, backgroundColor: COLOR.fondo, paddingHorizontal: 24, gap: 16 },
  titulo: { fontSize: 26, fontWeight: '700', color: COLOR.texto },
  parrafo: { fontSize: 16, lineHeight: 23, color: COLOR.texto },
  // Los colores del botón primario de `ui.tsx` (botonFondo y botonTexto), que ya mide la prueba de contraste.
  boton: { minHeight: 48, borderRadius: 8, backgroundColor: COLOR.botonFondo, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 8 },
  botonApretado: { opacity: 0.85 },
  textoDelBoton: { fontSize: 16, fontWeight: '700', color: COLOR.botonTexto, textAlign: 'center' },
}));
