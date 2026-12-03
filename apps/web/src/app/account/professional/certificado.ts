'use client';

import { abrirEnOtraPestana } from '../../../lib/abrir-en-otra-pestana';
import { api } from '../../../lib/api';

/**
 * DL-218 · quien pidió ser profesional ve su certificado: el acceso firmado (API-MED-03, que solo se lo da a quien lo subió)
 * y el archivo en una pestaña nueva. Devuelve si se pudo abrir.
 */
export function abrirElCertificado(token: string, mediaId: string): Promise<boolean> {
  return abrirEnOtraPestana(async () => {
    const r = await api.accederAMedio(token, mediaId);
    return r.ok ? api.urlDe(r.datos.data.path) : null;
  });
}
