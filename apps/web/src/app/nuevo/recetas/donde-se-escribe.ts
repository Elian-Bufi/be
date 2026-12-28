'use client';

/**
 * Dónde queda la receta que se escribe, y de dónde salen sus alimentos y su cuenta. El editor es uno solo: entre las tuyas usa tu
 * sesión; en el Recetario de BE, la de Administración, con los alimentos verificados (`administracion/recetas/en-el-recetario.ts`).
 */
import { origenEnElCatalogo, type AlimentoConsultado, type CalcularRecetaRequest, type CalculoDeRecetaResponse, type Composicion, type GrupoDeAlimento, type Resultado } from '@be/domain';
import { useMemo } from 'react';
import { api } from '../../../lib/api';
import { dia } from '../../../lib/formato';
import { useLosAlimentos } from '../datos/comidas';
import { useEscribirReceta, useSuFoto } from '../datos/recetas';
import type { SesionPerdida } from '../datos/usar-estante';

/** Un alimento que se puede sumar a la receta. */
export interface Elegible {
  readonly catalogItemId: string;
  readonly versionId: string;
  readonly name: string;
  readonly composition: Composicion;
  readonly foodGroup: GrupoDeAlimento | null;
  /** Por cuál otro nombre apareció, si fue por uno. */
  readonly otroNombre: string | null;
  readonly origen: string | null;
}

/** Lo que se sabe de uno que la receta ya lleva. `null`: ya no está. `undefined`: no se sabe, y no se dice nada. */
export type LoQueSeSabeDeUno = Pick<AlimentoConsultado, 'versionId' | 'composition' | 'foodGroup' | 'householdMeasures' | 'retired'> | null | undefined;

export interface DondeSeEscribe extends Pick<ReturnType<typeof useEscribirReceta>, 'crear' | 'corregir' | 'alIrse'> {
  /** Lo que se dice arriba de una nueva. */
  readonly alEmpezar: string;
  /** Qué hacer si el buscador no encuentra el alimento. */
  readonly siNoHay: string;
  readonly sesionPerdida: SesionPerdida;
  readonly calcular: (pedido: CalcularRecetaRequest) => Promise<Resultado<CalculoDeRecetaResponse>>;
  readonly buscar: (texto: string) => Promise<Resultado<{ readonly data: readonly Elegible[] }>>;
  readonly useAlimentos: (ids: readonly string[]) => (catalogItemId: string) => LoQueSeSabeDeUno;
  readonly ponerLaFoto: ReturnType<typeof useSuFoto>['poner'];
}

const deTuSesion = (token: string, sesionPerdida: SesionPerdida) => ({
  alEmpezar: 'Queda entre las tuyas, para ofrecerla en tus planes.',
  siNoHay: 'Podés cargarlo en Alimentos y volver a buscarlo acá.',
  sesionPerdida,
  calcular: (pedido: CalcularRecetaRequest) => api.calcularReceta(token, pedido),
  buscar: async (texto: string): Promise<Resultado<{ readonly data: readonly Elegible[] }>> => {
    const r = await api.buscarEnCatalogo(token, texto);
    return r.ok ? { ...r, datos: { data: r.datos.data.filter((a) => a.available).map((a) => ({ ...a, foodGroup: a.foodGroup ?? null, otroNombre: a.matchedAlternativeName ?? null, origen: origenEnElCatalogo(a, dia).breve })) } } : r;
  },
  useAlimentos: function useAlimentos(ids: readonly string[]) {
    return useLosAlimentos(token, ids, sesionPerdida).delCatalogo;
  },
});

export function useEnTusRecetas(token: string, sesionPerdida: SesionPerdida): DondeSeEscribe {
  const deAca = useMemo(() => deTuSesion(token, sesionPerdida), [token, sesionPerdida]);
  const { crear, corregir, alIrse } = useEscribirReceta(token, sesionPerdida);
  const { poner: ponerLaFoto } = useSuFoto(token, sesionPerdida);
  return { ...deAca, crear, corregir, alIrse, ponerLaFoto };
}
