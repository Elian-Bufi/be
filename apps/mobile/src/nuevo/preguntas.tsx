/**
 * Las preguntas de la app («¿Salir sin guardar?», «No pude realizarla») con el diseño nuevo. Son las mismas de
 * `preguntas.ts` y contestan igual: «atrás», Escape, cerrar y tocar afuera son la salida segura, que no cambia nada.
 *
 * Van en una hoja desde abajo, como toda decisión corta de la versión nueva. Lo que descarta algo va primero, con el color
 * de peligro y no lleno; la salida segura queda abajo, donde llega el pulgar.
 */
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { preguntas, type PreguntaAbierta, type TipoDeOpcion } from '../preguntas';
import { Boton, type TipoDeBoton } from './boton';
import { Hoja } from './hoja';
import { ESPACIO, estilosPorTema } from './tema';
import { Texto } from './texto';

const TIPO: Readonly<Record<TipoDeOpcion, TipoDeBoton>> = { primario: 'principal', secundario: 'secundario', peligro: 'peligro' };

export function AnfitrionDePreguntasNuevo() {
  const abierta = useSyncExternalStore(preguntas.suscribir, preguntas.abierta, preguntas.abierta);
  // Se monta con cada pregunta: en la web la última hoja que se monta es la que queda arriba.
  return abierta ? <HojaDeLaPregunta key={abierta.id} pregunta={abierta} /> : null;
}

function HojaDeLaPregunta({ pregunta }: { readonly pregunta: PreguntaAbierta }) {
  const cancelar = () => preguntas.contestar(pregunta.id, pregunta.cancelar.valor);
  return (
    <Hoja visible titulo={pregunta.titulo} paraLeer={`${pregunta.titulo} ${pregunta.detalle}`} alCerrar={cancelar} textoDeCerrar={pregunta.cancelar.texto}>
      <Texto clase="lectura">{pregunta.detalle}</Texto>
      <View style={estilos.opciones}>
        {pregunta.opciones.map((o) => (
          <Boton key={o.texto} texto={o.texto} tipo={TIPO[o.tipo ?? 'primario']} alto="grande" alTocar={() => preguntas.contestar(pregunta.id, o.valor)} />
        ))}
        <Boton texto={pregunta.cancelar.texto} alto="grande" alTocar={cancelar} />
      </View>
    </Hoja>
  );
}

const estilos = estilosPorTema(() => ({
  opciones: { gap: ESPACIO.chico, marginTop: ESPACIO.chico },
}));
