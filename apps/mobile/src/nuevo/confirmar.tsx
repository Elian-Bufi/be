/**
 * La confirmación de algo que cambia lo guardado (deshacer un registro, borrar una foto): una hoja que dice qué va a pasar,
 * con la salida segura siempre a la vista. La lógica del intento (la misma clave si la respuesta no llegó, actualizar si lo
 * que se veía quedó viejo) es la de siempre: `useAccionConfirmada`, en `../dialogo.tsx`.
 */
import { COPY, COPY_VINCULO } from '@be/domain';
import { View } from 'react-native';
import type { Fallo } from '../intento';
import { Boton } from './boton';
import { Hoja } from './hoja';
import { ESPACIO, estilosPorTema } from './tema';
import { Texto } from './texto';

export function HojaDeConfirmacion({
  visible,
  titulo,
  texto,
  textoDeConfirmar,
  textoMientras,
  enviando,
  fallo,
  alVolver,
  alConfirmar,
  alActualizar,
}: {
  readonly visible: boolean;
  readonly titulo: string;
  /** Qué pasa si se confirma, en una o dos frases. */
  readonly texto: string;
  readonly textoDeConfirmar: string;
  readonly textoMientras: string;
  readonly enviando: boolean;
  readonly fallo: Fallo | null;
  readonly alVolver: () => void;
  readonly alConfirmar: () => void;
  readonly alActualizar: () => void;
}) {
  // Con lo que se veía viejo, confirmar de nuevo fallaría igual: primero se actualiza.
  const puedeConfirmar = !fallo || fallo.tipo === 'incierto' || fallo.tipo === 'otro';
  return (
    <Hoja visible={visible} titulo={titulo} alCerrar={() => (enviando ? undefined : alVolver())} textoDeCerrar={COPY_VINCULO.volver}>
      <Texto clase="lectura" color="tenue">
        {texto}
      </Texto>
      {fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {fallo.mensaje}
        </Texto>
      ) : null}
      <View style={estilos.botones}>
        {puedeConfirmar ? <Boton texto={enviando ? textoMientras : fallo?.tipo === 'incierto' ? COPY.reintentar : textoDeConfirmar} tipo="peligro" alto="grande" alTocar={alConfirmar} ocupado={enviando} /> : null}
        {fallo?.tipo === 'actualizar' ? <Boton texto="Actualizar" tipo="principal" alto="grande" alTocar={alActualizar} /> : null}
        <Boton texto={COPY_VINCULO.volver} alto="grande" alTocar={alVolver} deshabilitado={enviando} />
      </View>
    </Hoja>
  );
}

const estilos = estilosPorTema(() => ({
  botones: { gap: ESPACIO.chico, marginTop: ESPACIO.chico },
}));
