/**
 * El marco de la versión nueva: las piezas que App.tsx pone alrededor de cada pantalla (el fondo, la cabecera, la barra de
 * abajo y dónde termina el contenido) y las pantallas que ya se pasaron (Inicio, la sesión, Nutrición, Evolución, las
 * revisiones, Perfil, los formularios y la cuenta). Llevan los mismos nombres que las de siempre y reciben lo mismo, así el
 * armado de App.tsx es uno solo para las dos versiones y lo que se cambia es el juego de piezas.
 *
 * El marco nuevo no tiene el desvanecido debajo de la cabecera ni el fundido arriba de la barra: la cabecera marca su
 * borde con una línea fina y la barra no flota. Durante una sesión no hay fila fija arriba de la barra: el botón de lo que
 * toca está en la barra misma (`sesion/pie.tsx`).
 */
import { createElement, Fragment, useEffect, useState } from 'react';
import { anotarLaVersionALaVista } from '../revisiones-en-la-app';
import { versionALaVista, type Version } from '../version';
import { AnchoNuevo } from './ancho';
import { PantallaDeAprenderNueva } from './aprender/pantalla';
import { BarraNueva } from './barra';
import { CabeceraNueva } from './cabecera';
import { PantallaDeAyudaYContactoNueva } from './cuenta/ayuda';
import { PantallaDeNotasDeCoordinacionNueva } from './cuenta/notas';
import { PantallaDeNovedadesNueva } from './cuenta/novedades';
import { PantallaDeCuentaNueva } from './cuenta/pantalla';
import { PantallaDePrivacidadNueva } from './cuenta/privacidad';
import { PantallaDeTusDatosNueva } from './cuenta/tus-datos';
import { CorreccionNueva } from './entrenamiento/corregir';
import { PantallaDeEntrenamientoNueva, PantallaDeHistorialNueva } from './entrenamiento/pantalla';
import { PantallaDePlanDeEntrenamientoNueva } from './entrenamiento/plan-anterior';
import { YaLaHiceNueva } from './entrenamiento/ya-la-hice';
import { PantallaDeEvolucionNueva, PantallaDeFotosNueva } from './evolucion/pantalla';
import { FondoNuevo } from './fondo';
import { PantallaDeFormulariosNueva } from './formularios/bandeja';
import { PantallaDeMisHabitosNueva } from './formularios/habitos';
import { PantallaDeMiSolicitudNueva } from './formularios/solicitud';
import { PantallaDeInicioNueva } from './inicio/pantalla';
import { PantallaDeUltimosDiasNueva } from './inicio/ultimos-dias';
import { useLetrasDeLaVersionNueva } from './letra';
import { lugarDelContenidoNuevo } from './lugar';
import { ComidaDiferenteNueva } from './nutricion/distinta';
import { PantallaDeOpcionNueva } from './nutricion/opcion';
import { PantallaDeNutricionNueva } from './nutricion/pantalla';
import { PantallaDelPlanNueva } from './nutricion/plan';
import { PantallaDelRegistroNueva } from './nutricion/registro';
import { PantallaDeRegistrosNueva } from './nutricion/registros';
import { PantallaDeInvitacionNueva } from './perfil/invitacion';
import { PantallaDePerfilNueva } from './perfil/pantalla';
import { PantallaDePermisosDelVinculo } from './perfil/permisos-del-vinculo';
import { PantallaDeUnProfesional } from './perfil/profesional';
import { PantallaDeQuienVeQueNueva } from './perfil/quien-ve-que';
import { PantallaDeVinculosNueva } from './perfil/vinculos';
import { AnfitrionDePreguntasNuevo } from './preguntas';
import { PantallaDeRevisionesNueva } from './revisiones/lista';
import { BienvenidaNueva } from './acceso/bienvenida';
import { EsperaNueva } from './acceso/espera';
import { PresentacionNueva } from './acceso/presentacion';
import { PantallaDeRevisionNueva } from './revisiones/una';
import { PantallaDeSesionNueva } from './sesion/pantalla';
import { SesionRegistradaNueva } from './sesion/registrada';

/** Una pieza que el marco nuevo no tiene: no dibuja nada. */
const SinDibujo = () => createElement(Fragment);

/** La fila fija de la sesión no va en el marco nuevo: ocupa cero, y así lo dice. */
function SinFilaFija({ alMedir }: { readonly alMedir: (alto: number) => void }) {
  useEffect(() => alMedir(0), [alMedir]);
  return createElement(Fragment);
}

export const MARCO_NUEVO = {
  AnfitrionDePreguntas: AnfitrionDePreguntasNuevo,
  Cabecera: CabeceraNueva,
  DesvanecidoDeLaCabecera: SinDibujo,
  FondoDeLaApp: FondoNuevo,
  BarraDeZonas: BarraNueva,
  FundidoSobreLaBarra: SinDibujo,
  FilaFijaDeLaSesion: SinFilaFija,
  lugarDelContenido: lugarDelContenidoNuevo,
  AnchoDeLaPantalla: AnchoNuevo,
  PantallaDeInicio: PantallaDeInicioNueva,
  PantallaDeSesion: PantallaDeSesionNueva,
  PantallaDeEjecucionDeEntrenamiento: SesionRegistradaNueva,
  PantallaDeHoy: PantallaDeNutricionNueva,
  PantallaDePlanActual: PantallaDelPlanNueva,
  PantallaDeRevisiones: PantallaDeRevisionesNueva,
  PantallaDeRevision: PantallaDeRevisionNueva,
  PantallaDeRegistros: PantallaDeRegistrosNueva,
  PantallaDeRegistroNutricional: PantallaDelRegistroNueva,
  PantallaDeOpcionDeComida: PantallaDeOpcionNueva,
  PantallaDeComidaDiferente: ComidaDiferenteNueva,
  PantallaDeMiEvolucion: PantallaDeEvolucionNueva,
  PantallaDeFotosDeChequeo: PantallaDeFotosNueva,
  PantallaDePerfil: PantallaDePerfilNueva,
  PantallaDeQuienVeQue: PantallaDeQuienVeQueNueva,
  PantallaDeVinculo: PantallaDeUnProfesional,
  PantallaDeVinculos: PantallaDeVinculosNueva,
  PantallaDeInvitacion: PantallaDeInvitacionNueva,
  PantallaDeConsentimiento: PantallaDePermisosDelVinculo,
  PantallaDeFormularios: PantallaDeFormulariosNueva,
  PantallaDeMiSolicitud: PantallaDeMiSolicitudNueva,
  PantallaDeMisHabitos: PantallaDeMisHabitosNueva,
  PantallaDeCuenta: PantallaDeCuentaNueva,
  PantallaDePrivacidad: PantallaDePrivacidadNueva,
  PantallaDeTusDatos: PantallaDeTusDatosNueva,
  PantallaDeAyudaYContacto: PantallaDeAyudaYContactoNueva,
  PantallaDeAprender: PantallaDeAprenderNueva,
  PantallaDeNovedades: PantallaDeNovedadesNueva,
  PantallaDeNotasDeCoordinacion: PantallaDeNotasDeCoordinacionNueva,
  PantallaDeEntrenamiento: PantallaDeEntrenamientoNueva,
  PantallaDeHistorial: PantallaDeHistorialNueva,
  PantallaDePlanDeEntrenamiento: PantallaDePlanDeEntrenamientoNueva,
  PantallaDeCorreccion: CorreccionNueva,
  PantallaDeRegistroRapido: YaLaHiceNueva,
  PantallaDeMiRegistroDiario: PantallaDeUltimosDiasNueva,
  PantallaDeBienvenida: BienvenidaNueva,
  PantallaDeRecuperacion: EsperaNueva,
  PantallaDePresentacion: PresentacionNueva,
} as const;

/**
 * Qué versión se dibuja y si ya se puede dibujar. La nueva necesita sus letras:
 * - **al abrir la app** con la nueva elegida, se las espera con el fondo liso (como a la apariencia), para que la app no
 *   aparezca con una letra y cambie a la otra;
 * - **al cambiar de versión con la app abierta**, sigue a la vista la de siempre hasta que estén: la pantalla en la que
 *   está la persona no se desarma.
 * La espera tiene un máximo (`letra.ts`): si las letras no cargan, la versión nueva se ve con la letra del teléfono.
 */
export function useVersionALaVista(elegida: Version, leida: boolean): { readonly lista: boolean; readonly version: Version } {
  const letrasListas = useLetrasDeLaVersionNueva(leida && elegida === 'nueva');
  const lista = leida && (elegida !== 'nueva' || letrasListas);
  const [abrio, setAbrio] = useState(false);
  useEffect(() => {
    if (lista) setAbrio(true);
  }, [lista]);
  // Las revisiones se ven en la nueva: la ruta y las novedades lo preguntan ahí.
  anotarLaVersionALaVista(versionALaVista(elegida, letrasListas));
  return { lista: lista || abrio, version: versionALaVista(elegida, letrasListas) };
}
