'use client';

/**
 * Poner, cambiar o retirar la imagen de un ejercicio de BE. Son dos pasos (subirla y decir de quién es): si el segundo no sale, el
 * reintento no la vuelve a subir. Si otra persona lo cambió en el medio, se lee cómo está y se dice antes de pisarlo.
 */
import { COPY_EJERCICIOS_PROPIOS, type EjercicioDeAdministracion, type ImagenDeEjercicioDeTodosRequest } from '@be/domain';
import { useRef } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { esIncierto } from '../../../../lib/intento';
import { subirConIntencion, type ImagenElegida } from '../../../../lib/medios';
import { algoCambio } from '../../datos/administracion';
import type { LoQueSeDeclara } from '../../datos/ejercicios';
import { QUEDO, useGuardar, type Quedo } from '../../datos/guardar';
import type { NoSePudo } from '../../datos/habituales';
import type { ComoSeGuarda } from '../../ejercicios/imagen';
import { porQueNoSeHizo, useMandar } from '../usar-mandar';

const NO_SIRVE = ['FILE_TYPE_NOT_ALLOWED', 'FILE_SIZE_NOT_ALLOWED', 'FILE_CONTENT_INVALID'];

export function useSuImagenDeBe(e: EjercicioDeAdministracion): ComoSeGuarda {
  const { guardando, guardar } = useGuardar();
  const { mandar } = useMandar({ puedeCambiar: true });
  /** La versión que se vio: la del ejercicio abierto, o la que se leyó después de que lo cambiara otra persona. */
  const version = useRef(e.version);
  const subida = useRef<{ readonly imagen: ImagenElegida; readonly de: string; readonly mediaId: string } | null>(null);
  const enDuda = useRef(false);
  const id = e.exerciseId;

  async function asociar(lo: Omit<ImagenDeEjercicioDeTodosRequest, 'expectedVersion'>, cambio: string): Promise<Quedo | NoSePudo | null> {
    const pedido = { expectedVersion: version.current, ...lo };
    const r = await mandar([id, pedido], (token, clave) => apiAdministrativa.imagenDeEjercicioDeTodos(token, id, pedido, clave));
    if (!r) return null;
    enDuda.current = !r.ok && esIncierto(r);
    if (r.ok) {
      algoCambio();
      return QUEDO;
    }
    if (r.tipo !== 'API' || r.codigo !== 'VERSION_CONFLICT') return { noSePudo: porQueNoSeHizo(r), enDuda: enDuda.current };
    const ahora = await mandar(['leer', id], (token) => apiAdministrativa.ejercicioDeTodos(token, id));
    if (!ahora) return null;
    if (!ahora.ok) return { noSePudo: porQueNoSeHizo(ahora) };
    algoCambio();
    if ((ahora.datos.data.image?.mediaId ?? null) === lo.mediaId) return QUEDO;
    version.current = ahora.datos.data.version;
    return { noSePudo: cambio };
  }

  const poner = (imagen: ImagenElegida, lo: LoQueSeDeclara) =>
    guardar(async (): Promise<Quedo | NoSePudo | null> => {
      const de = JSON.stringify([lo.procedencia, lo.autoria]);
      if (subida.current?.imagen !== imagen || subida.current.de !== de) {
        subida.current = null;
        const { name, size, lastModified } = imagen.archivo;
        const r = await mandar(['subir', id, name, size, lastModified, de], (token, clave) =>
          subirConIntencion(imagen, (contentType, byteSize) => apiAdministrativa.intencionDeImagenDeEjercicioDeTodos(token, id, { contentType, byteSize, provenance: lo.procedencia, authorship: lo.autoria }, clave)),
        );
        if (!r) return null;
        if (!r.ok) return { noSePudo: r.tipo === 'API' && NO_SIRVE.includes(r.codigo) ? COPY_EJERCICIOS_PROPIOS.imagenInvalida : COPY_EJERCICIOS_PROPIOS.imagenNoGuardada };
        subida.current = { imagen, de, mediaId: r.datos.data.mediaId };
      }
      return asociar({ mediaId: subida.current.mediaId, altText: lo.alternativo, license: lo.licencia, technicalReview: lo.revision }, 'Otra persona cambió este ejercicio mientras cargabas la imagen. Si guardás de nuevo, queda la tuya.');
    });
  const retirar = () => guardar(() => asociar({ mediaId: null }, 'Otra persona cambió este ejercicio mientras lo mirabas. Si seguís, se retira la imagen que tiene ahora.'));
  const alIrse = () => {
    if (enDuda.current) algoCambio();
  };
  return { guardando, poner, retirar, alIrse };
}
