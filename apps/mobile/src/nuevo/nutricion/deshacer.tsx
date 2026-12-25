/**
 * Las dos acciones que sacan algo de un registro, con su confirmación nueva y las reglas de siempre:
 * - **Deshacer un registro** (API-ING-06): nada se borra; queda anotado que se deshizo y la comida se puede registrar otra
 *   vez. Se manda la versión del registro que se está viendo.
 * - **Borrar una foto propia** (API-MED-05): se borra la imagen y queda la constancia; el registro sigue, sin esa foto.
 */
import { COPY_EVIDENCIA_VISUAL, COPY_REGISTRO_DE_COMIDAS, type RegistroDeComida, type Resultado } from '@be/domain';
import { useState } from 'react';
import { api } from '../../api';
import { useAccionConfirmada } from '../../dialogo';
import { tocarTrasLaRespuesta } from '../../haptica';
import { HojaDeConfirmacion } from '../confirmar';

interface Entrada {
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly alTerminar: () => void;
  readonly alActualizar: () => void;
}

export function useDeshacerElRegistro({ token, sesionPerdida, alTerminar, alActualizar }: Entrada) {
  const [registro, setRegistro] = useState<Pick<RegistroDeComida, 'recordId' | 'version'> | null>(null);
  const accion = useAccionConfirmada({ sesionPerdida, alTerminar, alRecargar: alActualizar });
  const hoja = (
    <HojaDeConfirmacion
      visible={accion.visible && registro !== null}
      titulo={COPY_REGISTRO_DE_COMIDAS.deshacer}
      texto={COPY_REGISTRO_DE_COMIDAS.deshacerPregunta}
      textoDeConfirmar={COPY_REGISTRO_DE_COMIDAS.deshacer}
      textoMientras={COPY_REGISTRO_DE_COMIDAS.deshaciendo}
      enviando={accion.enviando}
      fallo={accion.fallo}
      alVolver={accion.volver}
      alActualizar={accion.actualizar}
      alConfirmar={() =>
        void accion.ejecutar(async (clave) => {
          const r = await api.deshacerRegistroDeComida(token, registro!.recordId, { reason: null, expectedVersion: registro!.version }, clave);
          tocarTrasLaRespuesta(r, 'deshacer');
          return r;
        })
      }
    />
  );
  return {
    preguntar: (r: Pick<RegistroDeComida, 'recordId' | 'version'>) => {
      setRegistro(r);
      accion.abrir();
    },
    hoja,
  } as const;
}

export function useBorrarLaFoto({ token, sesionPerdida, alTerminar, alActualizar }: Entrada) {
  const [mediaId, setMediaId] = useState<string | null>(null);
  const accion = useAccionConfirmada({ sesionPerdida, alTerminar, alRecargar: alActualizar });
  const hoja = (
    <HojaDeConfirmacion
      visible={accion.visible && mediaId !== null}
      titulo={COPY_EVIDENCIA_VISUAL.borrarFoto}
      texto={COPY_EVIDENCIA_VISUAL.queImplicaBorrar}
      textoDeConfirmar={COPY_EVIDENCIA_VISUAL.borrar}
      textoMientras={COPY_EVIDENCIA_VISUAL.borrando}
      enviando={accion.enviando}
      fallo={accion.fallo}
      alVolver={accion.volver}
      alActualizar={accion.actualizar}
      alConfirmar={() => void accion.ejecutar((clave) => api.suprimirMedio(token, mediaId!, clave))}
    />
  );
  return {
    preguntar: (id: string) => {
      setMediaId(id);
      accion.abrir();
    },
    hoja,
  } as const;
}
