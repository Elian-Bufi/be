'use client';

/**
 * Qué comparte la persona con quien mira: cada área, desde cuándo y si hoy se la puede ver; y sus hábitos, que son un permiso aparte.
 * - Una que se dejó de compartir sigue acá, con lo que se sabe: nunca quién lo decidió ni por qué, si BE no lo dice.
 * - Pausar un vínculo o terminarlo se hace en la cuenta, como siempre: pide un motivo.
 */
import { COPY_VINCULO, type Vinculo } from '@be/domain';
import { useMemo } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { DOMINIO_DEL_ALCANCE, estadoDelArea, pistaDelAcceso } from '../../../../pro/advisees/acceso-por-area';
import { useSusHabitos } from '../../../datos/contexto';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../../marco/secciones';
import { Falla } from '../../../piezas/falla';
import { Ventana } from '../../../piezas/ventana';
import { AREA, AREAS, elDiaDe } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { useFicha } from '../usar-ficha';
import { nombreDePila } from './mensajes';

const hrefDelVinculo = (v: Vinculo): string => `/account/relationships/detail?id=${encodeURIComponent(v.relationshipId)}`;

export function VentanaDeAcceso({ alCerrar }: { alCerrar: () => void }) {
  const { nombre, vinculos, areas, hoy, zona } = useFicha();
  const quien = nombreDePila(nombre) ?? nombre;
  // De cada área, el vínculo de ahora: uno que terminó y se volvió a pedir deja el anterior en la lista.
  const filas = useMemo(
    () =>
      AREAS.flatMap((area) => {
        const suyos = vinculos.filter((v) => v.scope.code === AREA[area].alcance).sort((a, b) => Number(b.relationshipState !== 'FINALIZADO') - Number(a.relationshipState !== 'FINALIZADO') || b.acceptedAt.localeCompare(a.acceptedAt));
        const vinculo = suyos[0];
        if (!vinculo) return [];
        const e = estadoDelArea(vinculo, (dominio) => areas.some((a) => DOMINIO_DEL_ALCANCE[AREA[a].alcance] === dominio));
        return [{ area, vinculo, seVe: e.estado === COPY_VINCULO.accesoContextual, dice: e.estado === COPY_VINCULO.accesoContextual ? 'La comparte con vos' : [e.estado, e.detalle].filter(Boolean).join(' · '), porQue: pistaDelAcceso(e) }];
      }),
    [vinculos, areas],
  );
  return (
    <Ventana titulo={`Qué comparte ${quien} con vos`} bajada="Lo decide en su app, y lo puede cambiar cuando quiera." ancho="chica" alCerrar={alCerrar}>
      <ul className="be-ficha__acceso">
        {filas.map(({ area, vinculo, seVe, dice, porQue }) => (
          <li key={area} data-sin-ver={seVe ? undefined : ''}>
            <IconoDelArea area={area} tamano={20} apagada={!seVe} />
            <p>
              <strong>{AREA[area].nombre}</strong>
              <small>{seVe ? `Desde el ${elDiaDe(vinculo.acceptedAt, hoy, zona)}` : porQue}</small>
            </p>
            <span className="be-ficha__estado" data-si={seVe ? '' : undefined}>
              {seVe ? <Icono nombre="tilde" tamano={15} /> : null}
              {dice}
            </span>
            <Enlace href={hrefDelVinculo(vinculo)} className="be-redondo" aria-label={`Pausar o terminar ${AREA[area].nombre}. ${SE_ABRE_EN_LA_ANTERIOR}`}>
              <Icono nombre="engranaje" tamano={18} />
            </Enlace>
          </li>
        ))}
        <SusHabitos />
      </ul>
      <p className="be-nota">Si pausás un área, dejás de ver y de escribir ahí hasta que la reanudes. Lo guardado no se borra.</p>
    </Ventana>
  );
}

function SusHabitos() {
  const ficha = useFicha();
  const { hoy, zona, abrir } = ficha;
  const { lectura, releer } = useSusHabitos(ficha);
  if (lectura.tipo === 'falla') {
    return (
      <li>
        <Falla texto={textoDelPorQue(lectura.motivo, 'si comparte sus hábitos')} reintentar={releer} />
      </li>
    );
  }
  const h = lectura.tipo === 'lista' ? lectura.valor.sabe : null;
  return (
    <li data-sin-ver={h?.receives ? undefined : ''}>
      <span className="be-ficha__de-habitos">
        <Icono nombre="habitos" tamano={20} />
      </span>
      <p>
        <strong>Sus hábitos</strong>
        <small>
          {!h
            ? 'Leyendo…'
            : h.receives
              ? h.sharedSince
                ? `Desde el ${elDiaDe(h.sharedSince, hoy, zona)}`
                : 'Su sueño, sus horarios y su semana'
              : h.accessRequest?.status === 'PENDING'
                ? `Se lo pediste el ${elDiaDe(h.accessRequest.requestedAt, hoy, zona)}; lo decide en su app`
                : 'Su sueño, sus horarios y su semana. Es un permiso aparte.'}
        </small>
      </p>
      {h?.receives ? (
        <span className="be-ficha__estado" data-si="">
          <Icono nombre="tilde" tamano={15} />
          Los comparte con vos
        </span>
      ) : h?.canRequestAccess ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => abrir({ que: 'habitos' })}>
          Pedírselos
        </button>
      ) : null}
    </li>
  );
}
