'use client';

/**
 * Lo que se leyó de una persona, ya ordenado, para todas las vistas de Antropometría: sus tomas, sus medidas, con qué figura se la
 * mira y qué se está mirando. Se arma una vez (`antropometria.tsx`) y se pasa de vista en vista sin volver a leer.
 */
import type { SexoDeLaLamina } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChequeoDelComparador } from '../../../../../lib/fotos-de-chequeo';
import { figuraDelSexo } from '../../../../pro/advisees/anthropometry/figura-del-sexo';
import { FIGURA_POR_OMISION, figuraElegidaAntes, recordarLaFigura } from '../../../../pro/advisees/anthropometry/figura-elegida';
import type { DatosDeLaEvolucion, LoMedido } from '../../../datos/antropometria';
import type { LosChequeos } from '../../../datos/fotos-de-chequeo';
import { alSalirDeLaSesion } from '../../../../../lib/al-salir-de-la-sesion';
import { useEnLaDireccion, type EnLaDireccion } from '../../../piezas/usar-en-la-direccion';
import { useFicha } from '../usar-ficha';
import { laMasCercana } from './lectura-de-las-fotos';
import { figuraDeLosMetodos, hrefDeMirando, lasMedidas, lasTomas, leerMirando, type Medida, type Mirando, type Toma } from './lectura';

const EN_LA_DIRECCION: EnLaDireccion<Mirando> = { parametro: 'toma', leer: leerMirando, href: hrefDeMirando };
export const useMirando = () => useEnLaDireccion(EN_LA_DIRECCION, useSearchParams());
export type QueSeMira = ReturnType<typeof useMirando>;

export interface LoLeido {
  readonly tomas: readonly Toma[];
  readonly medidas: readonly Medida[];
  readonly evolucion: readonly DatosDeLaEvolucion[];
  /** Hay tomas de otro profesional en ese tiempo, que no se muestran. */
  readonly hayDeOtros: boolean;
  /** Falso si faltan las más viejas. */
  readonly todo: boolean;
  /** Los chequeos que comparte, del más viejo al más nuevo. `null`: no hay ninguno para mostrar, o todavía no se sabe. */
  readonly fotos: { readonly chequeos: readonly ChequeoDelComparador[]; readonly desde: string } | null;
  /** Cada toma con fotos de esos días, y de qué chequeo. */
  readonly conFotos: ReadonlyMap<string, ChequeoDelComparador>;
  readonly figura: SexoDeLaLamina;
  /** Si algo dice cuál es su figura. Si no, la que se ve es la última que se usó en este navegador, o la de la lámina. */
  readonly figuraSabida: boolean;
  readonly alElegirFigura: (sexo: SexoDeLaLamina) => void;
  /** Abre la mesa de la lámina. `null`: con la última toma. */
  readonly armarLaLamina: (toma: string | null) => void;
  /** Volver a leer las tomas sin taparlas: después de corregir algo. */
  readonly releer: () => void;
}

const lasDeCadaToma = (tomas: readonly Toma[], chequeos: readonly ChequeoDelComparador[]): ReadonlyMap<string, ChequeoDelComparador> =>
  new Map(
    tomas.flatMap((t) => {
      const suyo = laMasCercana(chequeos, (c) => c.fecha, t.dia);
      return suyo ? [[t.id, suyo] as const] : [];
    }),
  );

/** La figura que se eligió para cada persona mientras dure la sesión en esta pestaña: al salir de Antropometría y volver no se pregunta otra vez. No se guarda en ningún lado. */
const elegidas = new Map<string, SexoDeLaLamina>();
alSalirDeLaSesion(() => elegidas.clear());

/**
 * La figura con que se mira. Manda la que se elige acá; después, la que la persona dijo en su perfil; si no contestó, la de las
 * ecuaciones con que se hicieron sus cálculos; y al final, la última que se usó en este navegador. «Prefiero no decirlo» se respeta:
 * ahí no se deduce nada. `sabida` es la misma sin la última salida: `null` si nada dice cuál es la suya.
 */
export function useFigura(evolucion: readonly DatosDeLaEvolucion[] | null) {
  const { tablero, id } = useFicha();
  // La elegida se lee de lo anotado para esta persona en cada dibujo: si la ficha pasa a otra sin desarmarse, no arrastra la anterior.
  const [, repintar] = useState(0);
  const elegida = elegidas.get(id) ?? null;
  const [antes, setAntes] = useState<SexoDeLaLamina | null>(null);
  // Lo guardado en el navegador no se sabe hasta que la página ya está dibujada.
  useEffect(() => setAntes(figuraElegidaAntes()), []);
  const declaro = tablero.adviseeProfile?.sex ?? null;
  const deLosMetodos = useMemo(() => (evolucion ? figuraDeLosMetodos(evolucion) : null), [evolucion]);
  const elegir = useCallback(
    (sexo: SexoDeLaLamina) => {
      elegidas.set(id, sexo);
      recordarLaFigura(sexo);
      repintar((n) => n + 1);
    },
    [id],
  );
  const sabida = elegida ?? figuraDelSexo(declaro) ?? (declaro === null ? deLosMetodos : null);
  return { figura: sabida ?? antes ?? FIGURA_POR_OMISION, sabida, elegir };
}

export function useOrdenado(medido: LoMedido | null, fotos: LosChequeos | null, zona: string): Omit<LoLeido, 'figura' | 'figuraSabida' | 'alElegirFigura' | 'armarLaLamina' | 'releer'> | null {
  const deLasTomas = useMemo(() => {
    if (!medido) return null;
    const tomas = lasTomas(medido.tomas, zona);
    return { tomas, medidas: lasMedidas(medido.evolucion, tomas), evolucion: medido.evolucion, hayDeOtros: medido.evolucion.some((r) => r.partialView), todo: medido.completas };
  }, [medido, zona]);
  return useMemo(() => {
    if (!deLasTomas) return null;
    const chequeos = [...(fotos?.chequeos ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
    return { ...deLasTomas, fotos: fotos && chequeos.length > 0 ? { chequeos, desde: fotos.desde } : null, conFotos: lasDeCadaToma(deLasTomas.tomas, chequeos) };
  }, [deLasTomas, fotos]);
}
