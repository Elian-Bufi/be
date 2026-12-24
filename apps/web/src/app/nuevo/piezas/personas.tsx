'use client';

/**
 * Elegir con quién: se busca por el nombre, sin importar las tildes ni las mayúsculas, entre las personas que acompañás en
 * esa área. La elegida queda arriba, sola, con «Cambiar»: lo que sigue se lee debajo.
 */
import { normalizarTexto } from '@be/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { usePersonasDelArea, type AreaDeTrabajo, type UnaPersona } from '../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Falla } from './falla';

export const NO_HAY_NADIE: Readonly<Record<AreaDeTrabajo, string>> = {
  ENTRENAMIENTO: 'Todavía no acompañás el entrenamiento de nadie.',
  NUTRICION: 'Todavía no acompañás la alimentación de nadie.',
};

export function ElegirPersona({
  token,
  identidadId,
  sesionPerdida,
  area,
  etiqueta,
  elegida,
  alElegir,
  deshabilitado = false,
}: {
  token: string;
  identidadId: string;
  sesionPerdida: SesionPerdida;
  area: AreaDeTrabajo;
  /** Para qué se elige: «Con quién», «Del plan de quién». */
  etiqueta: string;
  elegida: UnaPersona | null;
  alElegir: (p: UnaPersona | null) => void;
  deshabilitado?: boolean;
}) {
  const id = useId();
  const { lectura, releer } = usePersonasDelArea(area, token, identidadId, sesionPerdida, true);
  const [busca, setBusca] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  const cambiar = useRef<HTMLButtonElement>(null);
  // El foco sigue a lo que se hizo: al elegir va a «Cambiar», y al cambiar, a la búsqueda. Al abrir la ventana no se mueve.
  const seToco = useRef(false);
  useEffect(() => {
    if (seToco.current) (elegida ? cambiar.current : campo.current)?.focus();
  }, [elegida]);
  const elegir = (p: UnaPersona | null) => {
    seToco.current = true;
    alElegir(p);
  };

  if (elegida) {
    return (
      <div className="be-elegida" role="group" aria-label={etiqueta}>
        <Retrato nombre={elegida.nombre} identidad={elegida.id} tamano="medio" />
        <p>
          <small>{etiqueta}</small>
          <strong>{elegida.nombre}</strong>
        </p>
        <button ref={cambiar} type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={deshabilitado} onClick={() => elegir(null)}>
          Cambiar<span className="visualmente-oculto"> de persona</span>
        </button>
      </div>
    );
  }
  if (lectura.tipo === 'falla') return <Falla texto={textoDelPorQue(lectura.motivo, 'las personas que acompañás')} reintentar={lectura.motivo === 'SIN_AREA' ? undefined : releer} />;
  const todas = lectura.tipo === 'lista' ? lectura.valor : [];
  const buscado = normalizarTexto(busca);
  const seVen = buscado ? todas.filter((p) => normalizarTexto(p.nombre).includes(buscado)) : todas;
  return (
    <div className="be-elegir-persona">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="be-buscar">
        <Icono nombre="buscar" tamano={18} />
        <input ref={campo} id={id} type="text" inputMode="search" autoComplete="off" spellCheck={false} placeholder="Buscá por nombre" value={busca} onChange={(e) => setBusca(e.target.value)} />
        {busca ? (
          <button
            type="button"
            aria-label="Borrar la búsqueda"
            onClick={() => {
              setBusca('');
              campo.current?.focus();
            }}
          >
            <Icono nombre="cerrar" tamano={18} />
          </button>
        ) : null}
      </div>
      <p className="visualmente-oculto" role="status">
        {lectura.tipo === 'cargando' ? 'Leyendo…' : buscado ? `${seVen.length} de ${todas.length}` : ''}
      </p>
      {lectura.tipo === 'cargando' ? (
        <ul className="be-personas" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i}>
              <span className="be-espera" />
            </li>
          ))}
        </ul>
      ) : seVen.length > 0 ? (
        <ul className="be-personas" aria-label={etiqueta}>
          {seVen.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => elegir(p)}>
                <Retrato nombre={p.nombre} identidad={p.id} tamano="medio" />
                <span>{p.nombre}</span>
                <Icono nombre="derecha" tamano={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="be-nota">{todas.length === 0 ? NO_HAY_NADIE[area] : `Nadie coincide con «${busca.trim()}».`}</p>
      )}
    </div>
  );
}
