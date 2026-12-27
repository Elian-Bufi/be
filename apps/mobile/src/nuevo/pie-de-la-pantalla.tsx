/**
 * El pie de una pantalla que se recorre de a pasos (un formulario): los botones de lo que sigue, siempre en el mismo lugar,
 * abajo, donde llega el pulgar. Mientras está, ocupa el lugar de los cinco destinos: se sale con la flecha de arriba.
 *
 * La pantalla lo publica y la barra lo dibuja, como en la sesión de entrenamiento (`sesion/marco-de-la-sesion.ts`): ninguna
 * de las dos conoce a la otra. Avisa solo si cambia lo que se ve; las acciones van por una referencia, así un toque nunca usa
 * una vieja. Con el teclado abierto sigue a la vista, arriba del teclado.
 */
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Boton, type TipoDeBoton } from './boton';
import type { NombreDeIconoNuevo } from './icono';
import { COMPU } from './compu';
import { medidasDelMarco } from './medidas-del-marco';
import { ESPACIO, estilosPorTema, MARGEN } from './tema';
import { Texto } from './texto';
import { useAireAlCostado, useEsCompu } from './usar-compu';

export interface BotonDelPie {
  readonly texto: string;
  readonly etiqueta?: string;
  readonly tipo?: TipoDeBoton;
  readonly icono?: NombreDeIconoNuevo;
  readonly ocupado?: boolean;
  readonly deshabilitado?: boolean;
}

export interface PieDeLaPantalla {
  /** Una línea arriba de los botones. */
  readonly nota?: string | null;
  /** La nota dice por qué no se pudo: va en rojo y el lector la anuncia. */
  readonly conError?: boolean;
  /** De izquierda a derecha; el último es el principal. */
  readonly botones: readonly BotonDelPie[];
}

interface Publicado {
  readonly pie: PieDeLaPantalla;
  readonly acciones: { readonly current: readonly (() => void)[] };
}

let vigente: Publicado | null = null;
let huella = '';
const oyentes = new Set<() => void>();

function poner(nuevo: Publicado | null): void {
  const nueva = nuevo ? JSON.stringify(nuevo.pie) : '';
  if (nueva === huella && vigente?.acciones === nuevo?.acciones) return;
  vigente = nuevo;
  huella = nueva;
  for (const o of [...oyentes]) o();
}

const suscribir = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};

/** Para la pantalla: su pie, con una acción por botón, o `null` si no lleva. Antes de pintar, para que no parpadee. */
export function usePieDeLaPantalla(pie: PieDeLaPantalla | null, acciones: readonly (() => void)[]): void {
  const ref = useRef(acciones);
  ref.current = acciones;
  useLayoutEffect(() => {
    if (pie) poner({ pie, acciones: ref });
    else if (vigente?.acciones === ref) poner(null);
  });
  useEffect(
    () => () => {
      if (vigente?.acciones === ref) poner(null);
    },
    [],
  );
}

/** Para la barra. */
export const usePieVigente = (): Publicado | null => useSyncExternalStore(suscribir, () => vigente, () => vigente);

/** Lo que tarda en aceptar otro toque: un doble toque es uno solo. Debajo del dedo, el botón ya es el de la pregunta siguiente. */
const ESPERA_ENTRE_TOQUES_MS = 350;

export function PieDeLaPantallaEnLaBarra({ publicado, conTeclado, alMedir }: { readonly publicado: Publicado; readonly conTeclado: boolean; readonly alMedir: (alto: number) => void }) {
  const insets = useSafeAreaInsets();
  const ultimo = useRef(0);
  const compu = useEsCompu();
  const aire = useAireAlCostado();
  const { pie, acciones } = publicado;
  return (
    <View
      onLayout={(e) => {
        const alto = Math.ceil(e.nativeEvent.layout.height);
        alMedir(alto);
        if (!conTeclado) medidasDelMarco.medirLaBarra(alto);
      }}
      style={[estilos.pie, compu && [estilos.pieEnLaCompu, { paddingLeft: COMPU.margen + aire }], { paddingBottom: (conTeclado ? 0 : insets.bottom) + (compu ? ESPACIO.normal : 10) }]}
    >
      {pie.nota ? (
        <Texto clase="nota" color={pie.conError ? 'error' : 'tenue'} style={compu ? estilos.enLaCompu : estilos.nota} accessibilityLiveRegion="polite" accessibilityRole={pie.conError ? 'alert' : undefined}>
          {pie.nota}
        </Texto>
      ) : null}
      <View style={[estilos.botones, compu && estilos.enLaCompu]}>
        {pie.botones.map((b, i) => (
          <Boton
            key={i}
            texto={b.texto}
            etiqueta={b.etiqueta}
            tipo={b.tipo ?? (i === pie.botones.length - 1 ? 'principal' : 'secundario')}
            icono={b.icono}
            alto="grande"
            ocupado={b.ocupado}
            deshabilitado={b.deshabilitado}
            alTocar={() => {
              const ahora = Date.now();
              if (ahora - ultimo.current < ESPERA_ENTRE_TOQUES_MS) return;
              ultimo.current = ahora;
              acciones.current[i]?.();
            }}
            style={i === pie.botones.length - 1 ? estilos.principal : estilos.otro}
          />
        ))}
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pie: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: ESPACIO.chico, paddingTop: 10, paddingHorizontal: MARGEN, backgroundColor: C.fondo, borderTopWidth: 1, borderTopColor: C.suave },
  // El principal se lleva el resto del renglón; con la letra grande, uno debajo del otro.
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  principal: { flexGrow: 3, flexShrink: 1, flexBasis: 'auto' },
  otro: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  nota: { textAlign: 'center' },
  // Al lado de los destinos y alineado con la pregunta: un botón de punta a punta de la ventana no se lee como botón.
  pieEnLaCompu: { left: COMPU.costado, paddingHorizontal: 0, paddingRight: COMPU.margen },
  enLaCompu: { maxWidth: COMPU.pie },
}));
