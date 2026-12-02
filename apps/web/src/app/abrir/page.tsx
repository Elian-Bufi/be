import type { Metadata } from 'next';
import Link from 'next/link';
import { Encabezado } from '../../components/encabezado';
import { Pie } from '../../components/pie';

export const metadata: Metadata = { title: 'Abrí BE en tu teléfono · BE', robots: { index: false, follow: false } };

/**
 * Website `/abrir`: donde cae el enlace del recordatorio que un profesional manda por WhatsApp (pedido de Dirección del
 * 2026-12-02). Con los App Links verificados, el teléfono abre la APK directo y esta página ni se ve; si no, ofrece abrir
 * BE (esquema `be://`) o bajarla (el ancla de descarga de la portada). Pública y liviana: sin datos ni sesión, sin llamar
 * a la API.
 */
export default function Abrir() {
  return (
    <div className="cara-publica">
      <Encabezado />
      <main id="contenido" className="contenido acceso">
        <h1>Abrí BE en tu teléfono</h1>
        <p>Tocá el botón para abrir la app de BE.</p>
        <p>
          <a className="boton boton--primario" href="be://" data-abrir-be>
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
