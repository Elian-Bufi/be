import Link from 'next/link';
import { Encabezado } from '../../components/encabezado';
import { Pie } from '../../components/pie';

/** A qué pantalla de la app lleva el botón: la raíz de `/abrir` es Inicio; `/abrir/nutricion` y `/abrir/entrenamiento`, el área. */
export type AreaParaAbrir = 'nutricion' | 'entrenamiento';

const FRASE: Record<AreaParaAbrir | 'inicio', string> = {
  inicio: 'Tocá el botón para abrir la app de BE.',
  nutricion: 'Tocá el botón para abrir tus comidas de hoy en la app de BE.',
  entrenamiento: 'Tocá el botón para abrir tu entrenamiento de hoy en la app de BE.',
};

/** El enlace de la app (`be://abrir`, `be://abrir/nutricion`, `be://abrir/entrenamiento`) que usa el botón «Abrir BE». */
export const enlaceDeLaAppParaAbrir = (area?: AreaParaAbrir): string => `be://abrir${area ? `/${area}` : ''}`;

/**
 * El cuerpo de las páginas `/abrir`, `/abrir/nutricion` y `/abrir/entrenamiento` (el sitio es estático: cada ruta es su
 * página). Pública y liviana: sin datos ni sesión, sin llamar a la API.
 */
export function AbrirBe({ area }: { area?: AreaParaAbrir }) {
  return (
    <div className="cara-publica">
      <Encabezado />
      <main id="contenido" className="contenido acceso">
        <h1>Abrí BE en tu teléfono</h1>
        <p>{FRASE[area ?? 'inicio']}</p>
        <p>
          <a className="boton boton--primario" href={enlaceDeLaAppParaAbrir(area)} data-abrir-be>
            Abrir BE
          </a>
        </p>
        <p className="nota">
          ¿Todavía no la tenés?{' '}
          <Link href="/#la-app" data-bajar-la-app-desde-abrir>
            Bajá la app para Android
          </Link>
          .
        </p>
      </main>
      <Pie />
    </div>
  );
}