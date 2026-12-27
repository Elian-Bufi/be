'use client';

/**
 * Una foto de chequeo en su recuadro, o lo que pasa con ella: que está llegando, que no se pudo cargar o que la persona la retiró.
 * Nunca otra foto en su lugar: si falta, va la figura de BE, apagada, y escrito qué pasó.
 */
import { COPY_FOTOS_DE_CHEQUEO, type PoseDeChequeo, type SexoDeLaLamina } from '@be/domain';
import { createContext, useContext, type CSSProperties } from 'react';
import { Icono } from '../../../../../components/icono';
import type { FotoDelComparador } from '../../../../../lib/fotos-de-chequeo';
import { figuraDelSexo } from '../../../../pro/advisees/anthropometry/figura-del-sexo';
import { FiguraDeBe } from '../../../piezas/figura-de-be';
import { useFicha } from '../usar-ficha';

const DICE = COPY_FOTOS_DE_CHEQUEO.comparar;

/** Con qué figura se la mira, si se sabe (`useFigura`). Donde nadie lo dice, vale lo que la persona declaró. */
export const LaFiguraSabida = createContext<SexoDeLaLamina | null>(null);

/** Donde no hay foto: la figura de BE en esa pose. Si no se sabe cuál es la suya, ninguna. */
export function EnLugarDeLaFoto({ pose }: { pose: PoseDeChequeo }) {
  const { tablero } = useFicha();
  const sabida = useContext(LaFiguraSabida);
  return <FiguraDeBe sexo={sabida ?? figuraDelSexo(tablero.adviseeProfile?.sex)} pose={pose} />;
}

export function UnaFoto({ foto, pose, que, estilo, reintentar }: { foto: FotoDelComparador; pose: PoseDeChequeo; que: string; estilo?: CSSProperties; reintentar?: () => void }) {
  if (foto.estado === 'disponible') return <img className="be-antropo-foto" src={foto.url} alt={que} width={foto.ancho} height={foto.alto} draggable={false} style={estilo} />;
  if (foto.estado === 'cargando') {
    return (
      <span className="be-antropo-foto be-espera" role="status">
        <span className="visualmente-oculto">
          {que}: {DICE.cargando}
        </span>
      </span>
    );
  }
  const retirada = foto.estado !== 'error';
  return (
    <span className="be-antropo-foto" data-falta="">
      {retirada ? <EnLugarDeLaFoto pose={pose} /> : null}
      <Icono nombre={retirada ? 'candado' : 'aviso'} />
      <span className="visualmente-oculto">{que}: </span>
      <strong>{retirada ? DICE.fotoRetirada : 'No se pudo cargar'}</strong>
      {retirada ? <small>{DICE.fotoRetiradaDetalle}</small> : null}
      {!retirada && reintentar ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={reintentar}>
          Reintentar
        </button>
      ) : null}
    </span>
  );
}
