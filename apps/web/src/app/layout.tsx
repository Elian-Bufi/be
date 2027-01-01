import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SCRIPT_DE_INICIO, TEMA_PREDETERMINADO } from '../lib/apariencia';
import { SCRIPT_DE_ATRAS } from '../lib/ir-atras';
import { direccionDelWebsite, tarjeta } from '../lib/tarjeta';
import { ProveedorDeSesion } from '../lib/sesion';
import { letraDeMarca, letraDeTexto } from '../letra/letra';
import './tokens.css';
import './globals.css';
// WP-GRAFICOS fase 2 (DL-174): la base de los gráficos y una hoja por rama, para que nadie toque globals.css.
import './pro/advisees/graficos/estilos/base.css';
import './pro/advisees/graficos/estilos/entrenamiento.css';
import './pro/advisees/graficos/estilos/nutricion-y-cuerpo.css';
import './pro/advisees/graficos/estilos/cruces.css';
import './pro/advisees/graficos/estilos/patrones.css';
import './pro/advisees/graficos/estilos/chequeo-semanal.css';
// Propuestas del 2026-12-02: «Todas las medidas», la balanza frente a la toma y el registro diario en la ficha.
import './pro/advisees/graficos/estilos/evolucion-y-registro-diario.css';
import './pro/advisees/graficos/estilos/vista-general.css';
// El Resumen de cada área (aprobado por Elián el 2026-12-03).
import './pro/advisees/graficos/estilos/resumen-del-area.css';
// DL-211: los ejemplos de los vacíos y los esqueletos de carga, en su hoja.
import './ejemplos-y-esqueletos.css';
import './cuenta-y-roles.css';
// Crítica del 2026-12-10: los campos decimales, con coma al salir.
import { ComaDecimalAlSalir } from '../components/coma-decimal';

const DESCRIPCION = 'Nutrición, Entrenamiento y Antropometría en un mismo lugar, para profesionales y las personas que acompañan.';

export const metadata: Metadata = {
  metadataBase: direccionDelWebsite(process.env.BE_DIRECCION_WEB),
  title: 'BE',
  description: DESCRIPCION,
  ...tarjeta('BE', DESCRIPCION),
  robots: { index: false, follow: false },
};

/**
 * `interactive-widget=resizes-content`: con el teclado del teléfono abierto, la ventana se achica en vez de quedar tapada.
 * Así una barra fija abajo, como la de «Guardar» de la preparación, queda arriba del teclado y no detrás. En la prueba de
 * Dirección con la 0.13.1, «Guardar» no siempre se veía con el teclado abierto. El navegador que no lo conoce lo ignora.
 */
export const viewport: Viewport = { width: 'device-width', initialScale: 1, interactiveWidget: 'resizes-content' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // El atributo lo pone el script de inicio antes del primer dibujo con la preferencia guardada; el valor del HTML
    // servido es el predeterminado, y `suppressHydrationWarning` cubre la diferencia solo en este atributo.
    <html lang="es-AR" data-tema={TEMA_PREDETERMINADO} className={`${letraDeTexto.variable} ${letraDeMarca.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DE_INICIO }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DE_ATRAS }} />
      </head>
      <body>
        <ProveedorDeSesion>{children}</ProveedorDeSesion>
        <ComaDecimalAlSalir />
      </body>
    </html>
  );
}
