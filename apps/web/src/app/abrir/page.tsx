import type { Metadata } from 'next';
import { AbrirBe } from './abrir-be';

export const metadata: Metadata = { title: 'Abrí BE en tu teléfono · BE', robots: { index: false, follow: false } };

/**
 * Website `/abrir`: donde cae el enlace del recordatorio que un profesional manda por WhatsApp (pedido de Dirección del
 * 2026-12-02). Con los App Links verificados, el teléfono abre la APK directo y esta página ni se ve; si no, ofrece abrir
 * BE (esquema `be://abrir`) o bajarla (el ancla de descarga de la portada). `/abrir/nutricion` y `/abrir/entrenamiento`
 * son lo mismo con el área: abren la app en su pantalla principal.
 */
export default function Abrir() {
  return <AbrirBe />;
}