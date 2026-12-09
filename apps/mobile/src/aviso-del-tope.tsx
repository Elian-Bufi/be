/**
 * DL-230 · el aviso de una sesión de entrenamiento que se cerró sola al llegar a las 12 horas: «Cerramos tu sesión de
 * entrenamiento: una sesión dura como máximo 12 horas. Quedó guardado lo que registraste.»
 *
 * Va la próxima vez que la persona ve su entrenamiento: en Inicio, en Entrenamiento y en la sesión misma (ahí, solo el de
 * esa sesión). La cerró la app (con la app abierta, al volver o al abrirla después de un rato sin red) o la API (al empezar
 * otra sesión desde otro dispositivo). Queda a la vista hasta «Entendido»; el lector de pantalla lo anuncia al aparecer.
 */
import { useEntrenamientoLocal } from './entrenamiento-en-curso';
import { TEXTOS_DE_LA_SESION as T } from './textos-de-la-sesion';
import { Aviso, Boton } from './ui';

export function AvisoDelTope({ draftId }: { draftId?: string }) {
  const almacen = useEntrenamientoLocal();
  const pendientes = almacen.cerradasPorElTopeSinAvisar().filter((s) => draftId === undefined || s.draftId === draftId);
  if (pendientes.length === 0) return null;
  return (
    <Aviso tipo="info" titulo={T.cierrePorTope}>
      <Boton
        texto={T.entendido}
        tipo="secundario"
        onPress={() => {
          for (const s of pendientes) almacen.marcarAvisoDelTope(s.draftId);
        }}
      />
    </Aviso>
  );
}
