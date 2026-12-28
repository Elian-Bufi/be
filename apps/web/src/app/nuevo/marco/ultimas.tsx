'use client';

/** Las últimas personas que se abrieron, en la barra: para volver a una sin buscarla. Hasta abrir la primera, no hay nada. */
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useMemo } from 'react';
import { Enlace } from '../../../components/enlace';
import { Retrato } from '../../../components/retrato';
import { useNombres } from '../../../lib/nombres-ocultos';
import { useSesion } from '../../../lib/sesion';
import { useSesionPerdida } from '../../../lib/sesion-requerida';
import { armarElDirectorio } from '../../pro/directorio';
import { useLosVinculos } from '../datos/personas';
import { useLasUltimasQueSeAbrieron } from '../datos/ultimas-personas';
import type { SesionPerdida } from '../datos/usar-estante';
import { hrefDeFicha, RUTA_DE_LA_FICHA } from '../personas/ficha/rutas';

/** Las que entran sin empujar a las secciones. */
const EN_LA_BARRA = 3;

export function UltimasPersonas() {
  const { sesion } = useSesion();
  const { sesionPerdida } = useSesionPerdida('/nuevo/semana');
  const ultimas = useLasUltimasQueSeAbrieron();
  if (!sesion || ultimas.length === 0) return null;
  return (
    <Suspense fallback={null}>
      <Las token={sesion.token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} ultimas={ultimas} />
    </Suspense>
  );
}

function Las({ token, identidadId, sesionPerdida, ultimas }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; ultimas: readonly string[] }) {
  const { delAsesorado } = useNombres();
  const { lectura } = useLosVinculos(token, sesionPerdida);
  const ruta = usePathname();
  const id = useSearchParams().get('id');
  const personas = useMemo(() => (lectura.tipo === 'lista' ? armarElDirectorio(lectura.valor.vinculos, identidadId, delAsesorado).filter((p) => p.conAcceso.length > 0) : []), [lectura, identidadId, delAsesorado]);
  const van = ultimas.flatMap((u) => personas.filter((p) => p.identityId === u)).slice(0, EN_LA_BARRA);
  if (van.length === 0) return null;
  return (
    <div className="be-lado__ultimas">
      <h2 className="be-lado__titulo">
        <span>Las últimas que abriste</span>
      </h2>
      <ul>
        {van.map((p) => (
          <li key={p.identityId}>
            <Enlace href={hrefDeFicha(p.identityId)} className="be-lado__fila" aria-current={ruta.startsWith(RUTA_DE_LA_FICHA) && id === p.identityId ? 'page' : undefined}>
              <Retrato nombre={p.nombre} identidad={p.identityId} />
              <span className="be-lado__nombre">{p.nombre}</span>
            </Enlace>
          </li>
        ))}
      </ul>
    </div>
  );
}
