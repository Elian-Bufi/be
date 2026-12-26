/**
 * Las revisiones en la app de la persona: el único interruptor.
 *
 * **En la versión nueva se ven siempre** (Dirección, 2026-12-25); en la de siempre, según `REVISIONES_EN_LA_APP`, que queda
 * apagado. Lo que sigue cuenta cómo es la de siempre.
 *
 * Con `false`, la persona no ve sus revisiones en la app. La profesional se las comparte por fuera: le manda el informe en
 * PDF por correo, le muestra la presentación del website en una reunión (presencial o virtual) y, si la persona quiere,
 * le pasa las imágenes del recap por WhatsApp. Todo sale de la revisión registrada en el website.
 *
 * Lo que mira este interruptor:
 * - el botón «Ver las revisiones de tu profesional» de Nutrición y de Entrenamiento;
 * - adónde lleva la novedad de una revisión (`rutaDeNovedad`): con `false` se queda en Novedades, y su texto suma cómo
 *   le llega la revisión (`cuerpoDeNovedad`). Tocar el aviso del teléfono abre Novedades, como siempre;
 * - la ruta misma (`rutaQueSePuedeMostrar`, que App.tsx aplica a cada pantalla que muestra): si igual se llega a «Tus
 *   revisiones» o a una revisión (al navegar o con «Atrás»), se muestra Inicio. Los enlaces que abren la app no llevan a las revisiones.
 * La prueba que recorre esas entradas con el interruptor apagado y prendido es `revisiones-en-la-app.test.ts`.
 *
 * Las pantallas (`pantallas/revisiones.tsx`), el informe en la app y la API siguen como están: con `true` vuelve todo.
 * La fecha de la próxima revisión solo se mostraba dentro de la revisión: la persona la recibe en el informe.
 */
import type { Ruta } from './navegacion';
import type { Version } from './version';

export const REVISIONES_EN_LA_APP = false;

let laVersion: Version | null = null;

/** Qué versión se está viendo. Lo dice quien elige el marco (`nuevo/marco.ts`), cada vez que se dibuja la app. */
export function anotarLaVersionALaVista(version: Version): void {
  laVersion = version;
}

/** Si la persona ve sus revisiones en la app: con la versión nueva a la vista, sí. */
export const seVenLasRevisiones = (): boolean => REVISIONES_EN_LA_APP || laVersion === 'nueva';

/** Lo que suma la novedad de una revisión cuando la persona no la ve en la app. */
export const LA_REVISION_LLEGA_POR_FUERA = 'Te la comparte por fuera de la app: el informe por correo y la presentación en una reunión.';

/**
 * La pantalla que se puede mostrar. Sin las revisiones en la app, «Tus revisiones» y una revisión llevan a Inicio: ni una
 * pantalla vacía ni un error, venga de donde venga (un botón, una novedad o «Atrás»). Vive acá y no en `navegacion.ts`,
 * que las pruebas de `scripts/` importan con Node sin resolver módulos sin extensión.
 */
export function rutaQueSePuedeMostrar(ruta: Ruta, revisionesEnLaApp: boolean = seVenLasRevisiones()): Ruta {
  return !revisionesEnLaApp && (ruta.nombre === 'revisiones' || ruta.nombre === 'revision') ? { nombre: 'inicio' } : ruta;
}