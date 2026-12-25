/**
 * El pie de la sesión, en el lugar de la barra de destinos: un tramo por cada serie de la sesión y, debajo, el botón de lo
 * que toca ahora. Durante la sesión no hay destinos a mano: se sale con la flecha de arriba, y lo registrado queda.
 *
 * Con el teclado abierto sigue a la vista, arriba del teclado: se escribe la carga y se registra sin cerrarlo.
 */
import { useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Boton } from '../boton';
import { medidasDelMarco } from '../medidas-del-marco';
import { COMPU } from '../compu';
import { ESPACIO, estilosPorTema, MARGEN } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import type { LoPublicado, PieDeLaSesion } from './marco-de-la-sesion';

/** Lo que tarda en aceptar otro toque: un doble toque es una sola acción. Debajo del dedo, el botón ya es otro. */
const ESPERA_ENTRE_TOQUES_MS = 500;

export function PieEnLaBarra({ pie, acciones, conTeclado, alMedir }: { readonly pie: PieDeLaSesion; readonly acciones: LoPublicado['acciones']; readonly conTeclado: boolean; readonly alMedir: (alto: number) => void }) {
  const insets = useSafeAreaInsets();
  const ultimo = useRef(0);
  const compu = useEsCompu();
  return (
    <View
      onLayout={(e) => {
        const alto = Math.ceil(e.nativeEvent.layout.height);
        alMedir(alto);
        // Con el teclado, el pie es más bajo y la vista no cambia de alto: la escena no se achica al escribir.
        if (!conTeclado) medidasDelMarco.medirLaBarra(alto);
      }}
      style={[estilos.pie, compu && estilos.enSuPanel, { paddingBottom: (conTeclado ? 0 : insets.bottom) + (compu ? ESPACIO.grande : 10) }]}
    >
      <View style={estilos.tramos} accessible accessibilityLabel={pie.cuenta}>
        {pie.tramos.map((t, i) => (
          <View key={i} style={[estilos.tramo, estilos[t]]} />
        ))}
      </View>
      {pie.nota ? (
        <Texto clase="nota" color="tenue" style={estilos.nota} accessibilityLiveRegion="polite">
          {pie.nota}
        </Texto>
      ) : null}
      <Boton
        texto={pie.boton.texto}
        etiqueta={pie.boton.etiqueta}
        icono={pie.boton.icono}
        tipo="principal"
        alto="grande"
        ocupado={pie.ocupado}
        deshabilitado={pie.deshabilitado}
        alTocar={() => {
          const ahora = Date.now();
          if (ahora - ultimo.current < ESPERA_ENTRE_TOQUES_MS) return;
          ultimo.current = ahora;
          acciones.current.principal();
        }}
      />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pie: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 9, paddingTop: 8, paddingHorizontal: MARGEN, backgroundColor: C.fondo },
  // En la computadora, debajo del panel de la serie: la mano que escribe la carga está al lado del botón.
  enSuPanel: { left: 'auto', right: COMPU.margen, width: COMPU.pie, paddingHorizontal: 0, backgroundColor: 'transparent' },
  tramos: { flexDirection: 'row', gap: 4, height: 5, alignItems: 'center' },
  // Lo hecho y lo que toca se distinguen también por el alto; lo que falta es una línea fina y apagada.
  tramo: { flex: 1, borderRadius: 3 },
  hecha: { height: 4, backgroundColor: C.entrenamiento2 },
  actual: { height: 5, backgroundColor: C.accion },
  falta: { height: 2, backgroundColor: C.lineaFuerte },
  nota: { textAlign: 'center' },
}));
