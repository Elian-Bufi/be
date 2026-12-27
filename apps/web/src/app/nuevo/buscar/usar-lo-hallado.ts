'use client';

/**
 * Lo que lee el buscador: las personas, siempre; las bibliotecas, recién cuando se escribe algo. Son las mismas lecturas que las de cada
 * pantalla, con lo que ya se tenía a la vista. Una biblioteca de un área que la cuenta no tiene no está; una que no se pudo leer se dice.
 */
import { ICONO_DEL_GRUPO, type EjercicioEncontrado, type ElementoEncontrado } from '@be/domain';
import { useMemo, useState } from 'react';
import { useNombres } from '../../../lib/nombres-ocultos';
import { armarElDirectorio } from '../../pro/directorio';
import { cadaCuanto, encontrar as encontrarAlimentos, enUnaFrase, hrefDeAlimentos, juntar as juntarAlimentos, MACROS, NUTRIENTE, conSuUnidad, SIN_FILTROS as TODOS_LOS_ALIMENTOS } from '../alimentos/lectura';
import { useElCatalogoDeAlimentos, useLosQueEncuentraBe as useLosAlimentosQueEncuentraBe, useTusAlimentos } from '../datos/alimentos';
import { useElCatalogo } from '../datos/catalogo';
import { useLasTuyasDeComidas } from '../datos/comidas';
import { useLosQueEncuentraBe as useLosEjerciciosQueEncuentraBe, useTusEjercicios } from '../datos/ejercicios';
import { useLasTuyas } from '../datos/las-tuyas';
import { useLosVinculos } from '../datos/personas';
import { useLasDeBe } from '../datos/plantillas';
import { useElRecetario, useTusRecetas } from '../datos/recetas';
import { lasUltimasQueSeAbrieron } from '../datos/ultimas-personas';
import type { PorQueNo, SesionPerdida } from '../datos/usar-estante';
import { encontrar as encontrarEjercicios, hrefDeEjercicios, juntar as juntarEjercicios, SIN_FILTROS as TODOS_LOS_EJERCICIOS } from '../ejercicios/lectura';
import { encontrarEn, type LoEncontrado } from '../piezas/como-se-busca';
import { useLoEscrito } from '../piezas/usar-lo-escrito';
import { hrefDeUnaDeBe, hrefDeUnaDeComidas, hrefDeUnaPropia } from '../plantillas/rutas';
import { encontrar as encontrarRecetas, hrefDeRecetas, juntar as juntarRecetas, SIN_FILTROS as TODAS_LAS_RECETAS, type UnaReceta } from '../recetas/lectura';
import { deEntrada, lasPersonas, lasUltimasPersonas, loHallado, porCercania, type EnLaBiblioteca, type GrupoHallado, type Hallado } from './lectura';

const NINGUN_EJERCICIO: readonly EjercicioEncontrado[] = [];
const NINGUN_ALIMENTO: readonly ElementoEncontrado[] = [];

interface UnaLectura {
  readonly lectura: { readonly tipo: 'cargando' } | { readonly tipo: 'falla'; readonly motivo: PorQueNo } | { readonly tipo: 'lista' };
  readonly releer: (deNuevo?: boolean) => void;
}

const comoHallados = <E extends { readonly name: string }>({ encontrados, sonParecidos }: LoEncontrado<E>, texto: string, armar: (e: E) => Hallado): EnLaBiblioteca => ({ encontrados: (sonParecidos ? [...encontrados] : porCercania(encontrados, texto, (e) => e.name)).map(armar), sonParecidos });

/** Dos pueden llamarse igual: la que es de quien mira, lo dice. */
const loQueTraeUna = ({ de, porcion }: UnaReceta): string => `${de === 'TUYA' ? 'Tuya · ' : ''}${conSuUnidad(porcion.kcal, 'kcal')} por porción · ${MACROS.map((m) => `${conSuUnidad(porcion[m], m)} de ${NUTRIENTE[m].nombre.toLowerCase()}`).join(', ')}`;

export interface LoQueSeHallo {
  readonly texto: string;
  readonly alEscribir: (texto: string) => void;
  readonly grupos: readonly GrupoHallado[];
  readonly buscando: boolean;
  /** Lo que no se pudo leer: «los ejercicios». */
  readonly sinLeer: readonly string[];
  /** Una lista se cortó a mitad: puede haber más de lo que se encuentra. */
  readonly aMedias: boolean;
  readonly reintentar: () => void;
}

export function useLoHallado(token: string, identidadId: string, sesionPerdida: SesionPerdida): LoQueSeHallo {
  const { delAsesorado } = useNombres();
  const [ultimas] = useState(lasUltimasQueSeAbrieron);
  const [haceFalta, setHaceFalta] = useState(false);

  const vinculos = useLosVinculos(token, sesionPerdida);
  const ejercicios = useElCatalogo(token, sesionPerdida, haceFalta);
  const tusEjercicios = useTusEjercicios(token, sesionPerdida, haceFalta);
  const alimentos = useElCatalogoDeAlimentos(token, sesionPerdida, haceFalta);
  const tusAlimentos = useTusAlimentos(token, sesionPerdida, haceFalta);
  const recetario = useElRecetario(token, sesionPerdida, haceFalta);
  const tusRecetas = useTusRecetas(token, sesionPerdida, haceFalta);
  const deBe = useLasDeBe(token, sesionPerdida, haceFalta);
  const deEntrenamiento = useLasTuyas(token, sesionPerdida, haceFalta);
  const deComidas = useLasTuyasDeComidas(token, sesionPerdida, haceFalta);

  const { texto, setTexto, buscado, paraPreguntar, loQueContesto } = useLoEscrito(ejercicios.lectura.tipo === 'cargando' || alimentos.lectura.tipo === 'cargando');
  const otrosEjercicios = useLosEjerciciosQueEncuentraBe(token, ejercicios.lectura.tipo === 'lista' ? paraPreguntar : null, sesionPerdida);
  const otrosAlimentos = useLosAlimentosQueEncuentraBe(token, alimentos.lectura.tipo === 'lista' ? paraPreguntar : null, sesionPerdida);
  const ejerciciosDeBe = loQueContesto(otrosEjercicios.lectura, NINGUN_EJERCICIO).contesto;
  const alimentosDeBe = loQueContesto(otrosAlimentos.lectura, NINGUN_ALIMENTO).contesto;

  const personas = useMemo(() => (vinculos.lectura.tipo === 'lista' ? armarElDirectorio(vinculos.lectura.valor.vinculos, identidadId, delAsesorado) : []), [vinculos.lectura, identidadId, delAsesorado]);
  const todosLosEjercicios = useMemo(
    () => juntarEjercicios(ejercicios.lectura.tipo === 'lista' ? ejercicios.lectura.valor.ejercicios : [], tusEjercicios.lectura.tipo === 'lista' ? tusEjercicios.lectura.valor : []).filter((e) => e.available),
    [ejercicios.lectura, tusEjercicios.lectura],
  );
  const todosLosAlimentos = useMemo(
    () => juntarAlimentos(alimentos.lectura.tipo === 'lista' ? alimentos.lectura.valor.alimentos : [], tusAlimentos.lectura.tipo === 'lista' ? tusAlimentos.lectura.valor : []).filter((a) => a.available),
    [alimentos.lectura, tusAlimentos.lectura],
  );
  const todasLasRecetas = useMemo(
    () => juntarRecetas(recetario.lectura.tipo === 'lista' ? recetario.lectura.valor.recetas : [], tusRecetas.lectura.tipo === 'lista' ? tusRecetas.lectura.valor.recetas : []),
    [recetario.lectura, tusRecetas.lectura],
  );
  const todasLasPlantillas = useMemo(() => {
    const tuyas = deEntrenamiento.estado.tipo === 'listo' ? deEntrenamiento.estado.items.filter((p) => p.state === 'ACTIVE') : [];
    const comidas = deComidas.estado.tipo === 'listo' ? deComidas.estado.items.filter((p) => p.state === 'ACTIVE') : [];
    return [
      ...tuyas.map((p) => ({ name: p.name, clave: p.templateId, detalle: 'Tuya, de Entrenamiento', icono: 'entrenamiento' as const, href: hrefDeUnaPropia(p.templateId) })),
      ...comidas.map((p) => ({ name: p.name, clave: p.templateId, detalle: 'Tuya, de Nutrición', icono: 'nutricion' as const, href: hrefDeUnaDeComidas(p.templateId) })),
      ...(deBe.lectura.tipo === 'lista' ? deBe.lectura.valor : []).map((p) => ({ name: p.name, clave: p.key, detalle: 'De BE, de Entrenamiento', icono: 'entrenamiento' as const, href: hrefDeUnaDeBe(p.key) })),
    ];
  }, [deEntrenamiento.estado, deComidas.estado, deBe.lectura]);

  const grupos = useMemo(() => {
    if (!buscado) return deEntrada(lasUltimasPersonas(personas, ultimas));
    return loHallado(buscado, lasPersonas(personas, buscado), {
      plantillas: comoHallados(encontrarEn(todasLasPlantillas, buscado, [], { cual: (x) => ('clave' in x ? x.clave : ''), donde: (p) => p.name }), buscado, (p) => ({ clave: `plantilla-${p.clave}`, texto: p.name, detalle: p.detalle, seVe: { que: 'icono', icono: p.icono }, va: { href: p.href } })),
      ejercicios: comoHallados(encontrarEjercicios(todosLosEjercicios, buscado, ejerciciosDeBe), buscado, (e) => ({ clave: `ejercicio-${e.exerciseId}`, texto: e.name, detalle: e.de === 'TUYO' ? 'Tuyo' : null, seVe: { que: 'ejercicio', exerciseId: e.exerciseId }, va: { href: hrefDeEjercicios(TODOS_LOS_EJERCICIOS, e.exerciseId) } })),
      recetas: comoHallados(encontrarRecetas(todasLasRecetas, buscado), buscado, (r) => ({ clave: `receta-${r.recipeId}`, texto: r.name, detalle: loQueTraeUna(r), seVe: { que: 'receta', receta: r }, va: { href: hrefDeRecetas(TODAS_LAS_RECETAS, r.recipeId) } })),
      alimentos: comoHallados(encontrarAlimentos(todosLosAlimentos, buscado, alimentosDeBe), buscado, (a) => ({
        clave: `alimento-${a.catalogItemId}`,
        texto: a.name,
        detalle: `${a.de === 'TUYO' ? 'Tuyo · ' : ''}${enUnaFrase(a.composition)}, ${cadaCuanto(a.composition)}`,
        seVe: { que: 'icono', icono: a.grupo ? ICONO_DEL_GRUPO[a.grupo] : 'alimento' },
        va: { href: hrefDeAlimentos(TODOS_LOS_ALIMENTOS, a.catalogItemId) },
      })),
    });
  }, [buscado, personas, ultimas, todasLasPlantillas, todosLosEjercicios, ejerciciosDeBe, todasLasRecetas, todosLosAlimentos, alimentosDeBe]);

  const lecturas: readonly (readonly [string, UnaLectura])[] = [
    ['las personas', vinculos],
    ...(haceFalta
      ? ([
          ['los ejercicios', ejercicios],
          ['tus ejercicios', tusEjercicios],
          ['los alimentos', alimentos],
          ['tus alimentos', tusAlimentos],
          ['las recetas', recetario],
          ['tus recetas', tusRecetas],
          ['las plantillas de BE', deBe],
        ] as const)
      : []),
  ];
  const listas = haceFalta ? ([['tus plantillas de Entrenamiento', deEntrenamiento], ['tus plantillas de comidas', deComidas]] as const) : [];
  const fallaron = lecturas.filter(([, l]) => l.lectura.tipo === 'falla' && l.lectura.motivo !== 'SIN_AREA');
  const listasQueFallaron = listas.filter(([, l]) => l.estado.tipo === 'error' && !l.sinArea);
  const incompleto = [
    vinculos.lectura.tipo === 'lista' && !vinculos.lectura.valor.completos,
    ejercicios.lectura.tipo === 'lista' && !ejercicios.lectura.valor.completo,
    alimentos.lectura.tipo === 'lista' && !alimentos.lectura.valor.completo,
    ...listas.map(([, l]) => l.estado.tipo === 'listo' && !l.estado.completa),
  ].some(Boolean);
  return {
    texto,
    alEscribir: (t) => {
      if (t.trim()) setHaceFalta(true);
      setTexto(t);
    },
    grupos,
    buscando: lecturas.some(([, l]) => l.lectura.tipo === 'cargando') || listas.some(([, l]) => l.estado.tipo === 'cargando'),
    sinLeer: [...fallaron, ...listasQueFallaron].map(([que]) => que),
    aMedias: incompleto,
    reintentar: () => {
      for (const [, l] of fallaron) l.releer();
      for (const [, l] of listasQueFallaron) void l.recargar();
    },
  };
}
