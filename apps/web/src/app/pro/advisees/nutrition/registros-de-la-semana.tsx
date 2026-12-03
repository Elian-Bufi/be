'use client';

/**
 * RR-03 (WP-RESUMEN-Y-REVISIONES): en el Resumen de Nutrición, los registros de comida de los últimos 7 días.
 * - Es la misma lectura y la misma cuenta que la ficha (API-PRJ-01, `coverage`): con «Últimos 7 días» elegido, la ficha
 *   dice lo mismo, y «Ver en la ficha» la abre así (`p=7`, el mismo rango: de hoy menos 6 a hoy, en la zona de BE).
 * - Sin porcentaje (una cobertura no lleva, GUIA-UX-UI). Las comidas del plan, sin contar hoy, que sigue en curso.
 * - Si la lectura falla, lo dice y se puede reintentar: nunca «Sin registros». Sin acceso a Nutrición, tampoco.
 */
import { type ResultadoDeProyeccionNutricional } from '@be/domain';
import { losRegistrosDelPeriodo, textoDeLasComidas, textoDeLosRectificados } from '../seguimiento/piezas-del-area';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { api } from '../../../../lib/api';
import { textoDeLaCobertura } from '../seguimiento/cobertura-en-palabras';
import { hoyEn, restarDias } from '../seguimiento/estado';
import { useNutricion } from './nutricion';

type Cobertura = ResultadoDeProyeccionNutricional['coverage'];
type Estado = { readonly tipo: 'cargando' } | { readonly tipo: 'falla' } | { readonly tipo: 'sin-acceso' } | { readonly tipo: 'lista'; readonly cobertura: Cobertura | null };

export const DIAS_DE_LA_SEMANA_DEL_RESUMEN = 7;

/**
 * Lo leído: la frase de la cobertura (la de «La información disponible») y debajo la barra partida con sus cuentas y las
 * comidas del plan, las de la tarjeta «Registros del período» de la ficha (`losRegistrosDelPeriodo`): el mismo dibujo.
 */
function Semana({ cobertura, enLaFicha }: { cobertura: Cobertura | null; enLaFicha: string }) {
  const r = losRegistrosDelPeriodo(cobertura);
  const enlace = (
    <Enlace className="boton boton--discreto boton--con-flecha" href={enLaFicha}>
      Ver en la ficha<span className="visualmente-oculto">, con los últimos 7 días</span>
    </Enlace>
  );
  if (!cobertura || cobertura.records === 0 || !r) {
    return (
      <>
        Sin registros en los últimos 7 días. {enlace}
      </>
    );
  }
  return (
    <>
      {textoDeLaCobertura(cobertura)}. {enlace}
      <span className="registros-de-la-semana">
        <span className="barra-partida" aria-hidden="true">
          {r.tramos.map((t) => (
            <span key={t.clave} className="barra-partida__tramo" data-tramo={t.clave} style={{ flexGrow: t.fraccion }} />
          ))}
        </span>
        <span className="barra-partida__cuentas" role="list">
          {r.tramos.map((t) => (
            <span key={t.clave} role="listitem">
              <span className="barra-partida__muestra" data-tramo={t.clave} aria-hidden="true" />
              <strong className="cifra">{t.cifra}</strong> {t.texto}
            </span>
          ))}
          {r.rectificados > 0 ? <span role="listitem">{textoDeLosRectificados(r.rectificados)}</span> : null}
        </span>
      </span>
      {r.comidas ? <span className="nota datos__periodo">{textoDeLasComidas(r.comidas)}.</span> : null}
    </>
  );
}

export function RegistrosDeLaSemana() {
  const { token, asesoradoId, sesionPerdida } = useNutricion();
  const [estado, setEstado] = useState<Estado>({ tipo: 'cargando' });
  const turno = useRef(0);
  const leer = useCallback(async () => {
    const este = ++turno.current;
    setEstado({ tipo: 'cargando' });
    const hasta = hoyEn();
    const desde = restarDias(hasta, DIAS_DE_LA_SEMANA_DEL_RESUMEN - 1);
    const r = await api.proyeccion(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED', { periodStart: desde, periodEnd: hasta, metric: 'RECORDS' });
    if (sesionPerdida(r) || este !== turno.current) return;
    if (!r.ok) {
      // Un 404 es «sin acceso» (anti-enumeración); cualquier otra falla se declara.
      setEstado(r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'falla' });
      return;
    }
    if (r.datos.data.dataState === 'NOT_AVAILABLE_TO_VIEW') return setEstado({ tipo: 'sin-acceso' });
    const resultado = r.datos.data.result;
    setEstado({ tipo: 'lista', cobertura: resultado?.kind === 'NUTRITION_PRESCRIBED_VS_RECORDED' ? resultado.coverage : null });
  }, [token, asesoradoId, sesionPerdida]);

  useEffect(() => {
    void leer();
  }, [leer]);

  const enLaFicha = `/pro/advisees?id=${encodeURIComponent(asesoradoId)}&p=${DIAS_DE_LA_SEMANA_DEL_RESUMEN}`;
  return (
    <div data-registros-de-la-semana={estado.tipo} data-recorrido="registros-de-la-semana">
      <dt>Registros, últimos 7 días</dt>
      <dd aria-busy={estado.tipo === 'cargando' ? true : undefined}>
        {estado.tipo === 'cargando' ? <span className="tenue">…</span> : null}
        {estado.tipo === 'falla' ? (
          <>
            <span className="tenue">No se pudo leer: no quiere decir que no haya.</span>{' '}
            <button type="button" className="boton boton--discreto" onClick={() => void leer()}>
              Reintentar<span className="visualmente-oculto"> los registros de los últimos 7 días</span>
            </button>
          </>
        ) : null}
        {estado.tipo === 'sin-acceso' ? <span className="tenue">No disponible con tu acceso actual.</span> : null}
        {estado.tipo === 'lista' ? <Semana cobertura={estado.cobertura} enLaFicha={enLaFicha} /> : null}
      </dd>
    </div>
  );
}
