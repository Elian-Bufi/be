/**
 * La cuenta, una parte por pantalla (DL-166): mis datos, los avisos, la sesión y el cierre. App.tsx dice cuál (`seccion`), y
 * cada una vive en su archivo.
 */
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useSesionPerdida, type Ir, type Salida, type SeccionDeCuenta } from '../../navegacion';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Avisos } from './avisos';
import { Cierre } from './cierre';
import { MisDatos } from './mis-datos';
import { Sesion } from './sesion';

/** El mismo nombre que tiene su fila en Perfil. */
const TITULO: Readonly<Record<SeccionDeCuenta, string>> = { datos: T.misDatos, avisos: T.avisos, sesion: T.sesionYEsteTelefono, cierre: T.cerrarMiCuenta };

export function PantallaDeCuentaNueva({
  token,
  identidadId,
  salir,
  ir,
  seccion = 'datos',
  sesionRecordada = null,
  sesionRenovable = false,
}: {
  token: string;
  identidadId: string;
  salir: (motivo: Salida) => void;
  ir: Ir;
  seccion?: SeccionDeCuenta;
  sesionRecordada?: boolean | null;
  sesionRenovable?: boolean;
}) {
  const sesionPerdida = useSesionPerdida(salir);
  useTituloFijo(TITULO[seccion], true);
  useAyudaDeLaPantalla(null);
  if (seccion === 'avisos') return <Avisos token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />;
  if (seccion === 'sesion') return <Sesion token={token} identidadId={identidadId} salir={salir} sesionPerdida={sesionPerdida} recordada={sesionRecordada} renovable={sesionRenovable} />;
  if (seccion === 'cierre') return <Cierre token={token} identidadId={identidadId} salir={salir} ir={ir} sesionPerdida={sesionPerdida} />;
  return <MisDatos token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} sesionRenovable={sesionRenovable} ir={ir} />;
}
