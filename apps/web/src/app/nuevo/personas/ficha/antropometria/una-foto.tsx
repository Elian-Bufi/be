'use client';

/**
 * Una foto de chequeo en su recuadro, o lo que pasa con ella: que está llegando, que no se pudo cargar o que la persona la retiró.
 * Nunca otra foto en su lugar.
 */
import { COPY_FOTOS_DE_CHEQUEO } from '@be/domain';
import type { CSSProperties } from 'react';
import { Icono } from '../../../../../components/icono';
import type { FotoDelComparador } from '../../../../../lib/fotos-de-chequeo';

const DICE = COPY_FOTOS_DE_CHEQUEO.comparar;

export function UnaFoto({ foto, que, estilo, reintentar }: { foto: FotoDelComparador; que: string; estilo?: CSSProperties; reintentar?: () => void }) {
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
