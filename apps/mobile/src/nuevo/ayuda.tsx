/**
 * La ayuda de una pantalla, en una hoja: la abre el (?) de la cabecera (`../ayuda-en-la-cabecera.ts`).
 *
 * - **Los pasos se ven todos juntos**, numerados. Son dos o tres y muy cortos: entran en la hoja, y leerlos no pide tocar
 *   «Siguiente». El contenido y sus reglas son los de siempre (`../ayuda-por-pasos.ts`).
 * - El lector dice cada paso entero, con su número («Paso 1 de 3: …»).
 * - Lo que explica de más va plegado en «Más detalle». Abrirla no escribe nada.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { etiquetaDelPaso, TEXTOS_DE_LA_AYUDA_POR_PASOS, type PasoDeAyuda } from '../ayuda-por-pasos';
import { Boton } from './boton';
import { Hoja } from './hoja';
import { Plegable } from './plegable';
import { ESPACIO, estilosPorTema } from './tema';
import { Texto } from './texto';

export function HojaDeAyuda({
  titulo,
  pasos,
  detalle,
  visible,
  alCerrar,
  verLaGuia,
}: {
  readonly titulo: string;
  readonly pasos: readonly PasoDeAyuda[];
  readonly detalle?: ReactNode;
  readonly visible: boolean;
  readonly alCerrar: () => void;
  /** La guía de la primera vez, si la pantalla la tiene: cierra la hoja y la vuelve a mostrar. */
  readonly verLaGuia?: { readonly texto: string; readonly alTocar: () => void };
}) {
  return (
    <Hoja
      visible={visible}
      titulo={titulo}
      alCerrar={alCerrar}
      pie={
        <View style={estilos.botones}>
          {verLaGuia ? (
            <Boton
              texto={verLaGuia.texto}
              alto="grande"
              alTocar={() => {
                alCerrar();
                verLaGuia.alTocar();
              }}
              style={estilos.parejo}
            />
          ) : null}
          <Boton texto={TEXTOS_DE_LA_AYUDA_POR_PASOS.listo} tipo="principal" alto="grande" alTocar={alCerrar} style={estilos.parejo} />
        </View>
      }
    >
      <View style={estilos.pasos}>
        {pasos.map((paso, i) => (
          <View key={paso.titulo} style={estilos.paso} accessible accessibilityLabel={etiquetaDelPaso(i, pasos)}>
            <View style={estilos.numero}>
              <Texto clase="dato">{String(i + 1)}</Texto>
            </View>
            <View style={estilos.texto}>
              <Texto clase="nombre">{paso.titulo}</Texto>
              <Texto clase="lectura" color="tenue">
                {paso.texto}
              </Texto>
            </View>
          </View>
        ))}
      </View>
      {detalle ? <Plegable titulo="Más detalle">{detalle}</Plegable> : null}
    </Hoja>
  );
}

const estilos = estilosPorTema((C) => ({
  pasos: { gap: 20, paddingVertical: ESPACIO.chico },
  paso: { flexDirection: 'row', gap: ESPACIO.medio, alignItems: 'flex-start' },
  numero: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: C.lineaFuerte, alignItems: 'center', justifyContent: 'center' },
  texto: { flex: 1, minWidth: 0, gap: 2, paddingTop: 4 },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
}));
