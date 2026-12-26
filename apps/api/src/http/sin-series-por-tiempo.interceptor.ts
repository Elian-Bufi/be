import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { CAPACIDAD_SERIES_POR_TIEMPO, capacidadesDeclaradas, HEADER_DE_CAPACIDADES, tiempoDeLaSerie } from '@be/domain';
import type { Request } from 'express';
import { map, type Observable } from 'rxjs';

/**
 * DL-263 · una serie por tiempo (`repetitions: { seconds }`) sale así solo para quien la sabe leer.
 *
 * Un cliente que no declara `training-timed-sets-1` en `X-BE-Capabilities` —la APK instalada hasta la candidata que lo
 * declare— valida las repeticiones con una unión estricta y rechazaría el plan entero. A él, en el borde y en ningún otro
 * lado, esa serie le llega sin repeticiones fijadas y con el tiempo al principio de su nota («40 s · codos bajo los
 * hombros»), que esa app ya muestra: la indicación llega igual. No se retiene nada.
 *
 * `seconds` adentro de `repetitions` es una forma propia de DL-263: ninguna otra respuesta la usa.
 */
@Injectable()
export class SinSeriesPorTiempoInterceptor implements NestInterceptor {
  intercept(contexto: ExecutionContext, siguiente: CallHandler): Observable<unknown> {
    const req = contexto.switchToHttp().getRequest<Request>();
    if (capacidadesDeclaradas(req.get(HEADER_DE_CAPACIDADES)).has(CAPACIDAD_SERIES_POR_TIEMPO)) return siguiente.handle();
    return siguiente.handle().pipe(map(sinSeriesPorTiempo));
  }
}

const segundosDe = (v: unknown): number | null => {
  if (v === null || typeof v !== 'object') return null;
  const s = (v as { seconds?: unknown }).seconds;
  return typeof s === 'number' ? s : null;
};

/**
 * Una copia del cuerpo con cada serie por tiempo sin repeticiones y con su tiempo en la nota. La nota es de la serie: en
 * API-SER-01 el objetivo va adentro, en `target`. Lo que no es objeto ni lista queda igual.
 */
export function sinSeriesPorTiempo(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(sinSeriesPorTiempo);
  if (valor === null || typeof valor !== 'object' || valor instanceof Date || Buffer.isBuffer(valor)) return valor;
  const o = valor as Record<string, unknown>;
  const r: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) r[k] = k === 'repetitions' && segundosDe(v) !== null ? null : sinSeriesPorTiempo(v);
  const segundos = segundosDe(o.repetitions) ?? segundosDe((o.target as { repetitions?: unknown } | null | undefined)?.repetitions);
  if (segundos !== null && 'note' in o) r.note = o.note ? `${tiempoDeLaSerie(segundos)} · ${String(o.note)}` : tiempoDeLaSerie(segundos);
  return r;
}
