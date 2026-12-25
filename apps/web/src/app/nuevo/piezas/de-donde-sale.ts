/** De dónde vino algo que no cargó BE, dicho una sola vez. */
import { COPY_INTEGRACIONES as COPY, ETIQUETA_DE_PROVEEDOR, type ProveedorDeAlimento } from '@be/domain';
import { dia } from '../../../lib/formato';

interface Fuente {
  readonly provider: ProveedorDeAlimento;
  readonly receivedAt: string;
  readonly license: { readonly label: string };
}
/** «Importado de wger el 24 sept 2026. Licencia: CC BY-SA 4.0.» */
export const importadoDe = ({ provider, receivedAt, license }: Fuente): string => `${COPY.importadoDe} ${ETIQUETA_DE_PROVEEDOR[provider]} el ${dia(receivedAt)}. ${COPY.licencia}: ${license.label}.`;

interface Candidato {
  readonly provider: ProveedorDeAlimento;
  readonly externalId: string;
  readonly receivedAt: string;
  readonly expiresAt: string;
  readonly provenance: { readonly license: { readonly label: string; readonly attribution: string | null } };
}
/**
 * El pie de un candidato: «Fuente: wger, ejercicio 56. Licencia: CC BY-SA 4.0 (wger.de). Recibido el…». `entro`: si ya está en el
 * catálogo, cuándo lo importaron; entonces no vence.
 */
export function deQueFuente({ provider, externalId, receivedAt, expiresAt, provenance: { license } }: Candidato, que: 'ejercicio' | 'producto', yaEsta: { readonly entro: string | null } | null): string {
  const cuando = yaEsta ? (yaEsta.entro ? [`Importado el ${dia(yaEsta.entro)}`] : []) : [`${COPY.recibido} ${dia(receivedAt)}`, `${COPY.vence} ${dia(expiresAt)}`];
  const dicho = [`${COPY.fuente}: ${ETIQUETA_DE_PROVEEDOR[provider]}, ${que} ${externalId}`, `${COPY.licencia}: ${license.label}${license.attribution ? ` (${license.attribution})` : ''}`, ...cuando];
  return `${dicho.join('. ')}. ${COPY.noVerificadoPorBe}`;
}
