/**
 * Una pregunta con todo lo suyo, menos su texto: la ayuda, cómo se responde (`pregunta.tsx`), «Quitar respuesta» y para qué
 * se usa. La misma en la pantalla de a una y en la hoja que cambia una respuesta.
 */
import {
  COPY_FORMULARIOS_V2 as V,
  seOfreceQuitarRespuesta,
  topeDesdeLaTabla,
  type CampoDePlantillaV2,
  type ParteDelFormulario,
  type RespuestaDeCampoV2Entrada,
  type SeccionDePlantillaV2,
  type SolicitudAValidar,
} from '@be/domain';
import { View } from 'react-native';
import { tieneAlgo, valorDe, type Borrador, type EventoDeBorrador } from '../../formulario-v2';
import { Boton } from '../boton';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { RespuestaDeLaPregunta } from './pregunta';
import { ayudaDeLosAlimentos, diceLosLimites, numerosParaTocar } from './recorrido';

export interface FormularioEnCurso {
  readonly secciones: readonly SeccionDePlantillaV2[];
  readonly solicitud: SolicitudAValidar;
  readonly partes: readonly ParteDelFormulario[];
  readonly borrador: Borrador;
  /** Lo que se mandaría hoy. */
  readonly respuestas: readonly RespuestaDeCampoV2Entrada[];
  readonly errores: Readonly<Record<string, string>>;
  readonly editar: (ev: EventoDeBorrador) => void;
  readonly limpiarError: (fieldCode: string) => void;
  readonly ponerErrores: (errores: Record<string, string>) => void;
}

/** La pregunta con todo lo suyo, menos su texto: la ayuda, cómo se responde, «Quitar respuesta» y para qué se usa. */
export function LaPregunta({ campo, f, alCompletar }: { readonly campo: CampoDePlantillaV2; readonly f: FormularioEnCurso; readonly alCompletar?: () => void }) {
  const respondida = tieneAlgo(valorDe(f.borrador, campo));
  // En un texto, el ejemplo se lee donde se escribe. Y con los números a la vista para tocarlos, «un número entero entre 1
  // y 7» ya se ve.
  const yaSeVe = campo.dataType === 'TEXT' || (campo.dataType === 'NUMBER' && numerosParaTocar(campo.limits) !== null && diceLosLimites(campo.helpText, campo.limits));
  const ayuda = yaSeVe ? null : campo.dataType === 'FOODS' ? ayudaDeLosAlimentos(campo.helpText) : campo.helpText;
  return (
    <View style={estilos.pregunta}>
      {ayuda ? (
        <Texto clase="lectura" color="tenue">
          {ayuda}
        </Texto>
      ) : null}
      <RespuestaDeLaPregunta campo={campo} borrador={f.borrador} errores={f.errores} tope={topeDesdeLaTabla(campo, f.secciones, f.respuestas)} editar={f.editar} alTocar={f.limpiarError} alCompletar={alCompletar} />
      {seOfreceQuitarRespuesta(campo, f.solicitud, respondida) ? (
        <Boton
          texto={V.quitarRespuesta}
          etiqueta={V.quitarRespuestaDe(campo.label)}
          icono="deshacer"
          alto="chico"
          alTocar={() => {
            f.editar({ tipo: 'quitar', fieldCode: campo.fieldCode });
            f.limpiarError(campo.fieldCode);
          }}
          style={estilos.suelto}
        />
      ) : null}
      {campo.purpose ? (
        <Texto clase="nota" color="tenue">
          {`Para qué: ${campo.purpose.charAt(0).toLocaleLowerCase('es-AR')}${campo.purpose.slice(1)}`}
        </Texto>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pregunta: { gap: ESPACIO.normal },
  suelto: { alignSelf: 'flex-start' },
}));
