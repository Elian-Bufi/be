'use client';

/**
 * Los ejercicios con que se dibuja y se arma una Plantilla de BE. Del lado de Administración no hay fichas de profesional: su foto y sus
 * músculos vienen con el catálogo, que se lee entero una vez.
 */
import type { EjercicioDeAdministracion } from '@be/domain';
import { useMemo } from 'react';
import { useEjerciciosDeBe } from '../../datos/administracion';
import type { ParaDibujar } from '../../datos/plantillas';
import { conSuFoto } from '../ejercicios/su-foto';

const NINGUNO: readonly EjercicioDeAdministracion[] = [];

export interface DelCatalogo {
  readonly todos: readonly EjercicioDeAdministracion[];
  readonly paraDibujar: ParaDibujar;
}

export function useElCatalogo(): DelCatalogo {
  const { lectura, releer } = useEjerciciosDeBe('ALL', '', true);
  return useMemo(() => {
    const todos = lectura.tipo === 'lista' ? lectura.valor.filas : NINGUNO;
    const porId = new Map(todos.map((e) => [e.exerciseId, e]));
    return {
      todos,
      paraDibujar: {
        estado: lectura.tipo,
        motivo: lectura.tipo === 'falla' ? lectura.motivo : null,
        ficha: (id) => {
          const e = id ? porId.get(id) : undefined;
          return e ? conSuFoto(e, releer) : id && lectura.tipo === 'cargando' ? undefined : null;
        },
        zonas: new Map(todos.map((e) => [e.exerciseId, e.muscleZones])),
        releer,
      },
    };
  }, [lectura, releer]);
}
