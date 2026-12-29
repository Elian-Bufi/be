'use client';

/**
 * El cuerpo para elegir músculos tocándolos. El puntero cae justo en el músculo que se ve (`que-musculo.ts`), que se aclara, y
 * una etiqueta a su lado lo nombra: nada de la página se mueve.
 *
 * Para el teclado y el lector de pantalla no existe: quien lo usa pone al lado los mismos músculos como botones
 * (`pastillas.tsx`), que hacen lo mismo.
 */
import { ZONAS_MUSCULARES, type VistaAnatomica } from '@be/domain';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { puntosDeLaMascara } from '../../../components/figura-de-calor';
import { ANCLAS, ANCLAS_DE_MUJER, VISTAS } from '../plantillas/rotulos';
import { ARCHIVO, VistaDelCuerpo, type NivelesPorZona } from './cuerpo';
import { useFiguraDelCuerpo, type FiguraDelCuerpo } from './figura-del-cuerpo';
import { armarElMapa, musculoEn, type CapaDeMusculo, type MapaDeMusculos } from './que-musculo';

type Mapas = Readonly<Record<VistaAnatomica, MapaDeMusculos | null>>;
/** Cuánto se perdona de la puntería, en píxeles de la pantalla. */
const PERDON = { puntero: 7, dedo: 14 } as const;

/** Los de cada figura se arman una vez por pestaña: son 19 máscaras. Si alguna no llegó, la próxima vez se prueba de nuevo. */
const armados = new Map<FiguraDelCuerpo, Promise<Mapas>>();
async function armar(figura: FiguraDelCuerpo): Promise<Mapas> {
  let enteros = true;
  const deUna = async (vista: VistaAnatomica): Promise<MapaDeMusculos | null> => {
    const suyas = ZONAS_MUSCULARES.filter((z) => (z.anatomicalViews as readonly VistaAnatomica[]).includes(vista));
    const capas = await Promise.all(
      suyas.map(async ({ zoneId }): Promise<CapaDeMusculo | null> => {
        const leida = await puntosDeLaMascara(`/zonas/be-mask-${figura}-${ARCHIVO[vista]}-${zoneId}.png`);
        if (!leida) enteros = false;
        return leida && { zona: zoneId, ancho: leida.width, alto: leida.height, puntos: leida.data };
      }),
    );
    return armarElMapa(capas.filter((c): c is CapaDeMusculo => c !== null));
  };
  const [ANTERIOR, POSTERIOR] = await Promise.all(VISTAS.map(deUna));
  if (!enteros) armados.delete(figura);
  return { ANTERIOR, POSTERIOR };
}

const anclaDe = (figura: FiguraDelCuerpo | null, vista: VistaAnatomica, zona: string) => ((figura === 'f' ? ANCLAS_DE_MUJER : ANCLAS)[vista] as Readonly<Record<string, readonly [number, number] | undefined>>)[zona];

interface Apuntado {
  readonly vista: VistaAnatomica;
  readonly zona: string;
  /** Del otro lado del dibujo que su punto de referencia: la etiqueta va espejada. */
  readonly espejado: boolean;
}

export function CuerpoQueSeToca({
  niveles,
  elegidas,
  senalada,
  alSenalar,
  alTocar,
  seToca,
  dice,
  className = '',
}: {
  niveles: NivelesPorZona;
  elegidas: ReadonlySet<string>;
  /** La que se señala desde acá o desde su botón. */
  senalada: string | null;
  alSenalar: (zona: string | null) => void;
  alTocar: (zona: string) => void;
  /** Si tocarla hace algo: una que no lleva a ningún lado se nombra igual, sin la mano. */
  seToca: (zona: string) => boolean;
  /** Lo que dice la etiqueta. */
  dice: (zona: string) => string;
  className?: string;
}) {
  const figura = useFiguraDelCuerpo();
  const mapas = useRef<Mapas | null>(null);
  const [apuntado, setApuntado] = useState<Apuntado | null>(null);
  useEffect(() => {
    let sigue = true;
    mapas.current = null;
    if (!figura) return;
    const suyos = armados.get(figura) ?? armar(figura);
    armados.set(figura, suyos);
    void suyos.then((m) => {
      if (sigue) mapas.current = m;
    });
    return () => {
      sigue = false;
    };
  }, [figura]);

  const queHay = (e: MouseEvent<HTMLElement>, vista: VistaAnatomica, perdon: number): Apuntado | null => {
    const mapa = mapas.current?.[vista];
    if (!mapa) return null;
    const caja = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - caja.left) / caja.width;
    const zona = musculoEn(mapa, x, (e.clientY - caja.top) / caja.height, (perdon * mapa.alto) / caja.height);
    if (!zona) return null;
    const ancla = anclaDe(figura, vista, zona);
    return { vista, zona, espejado: ancla !== undefined && x > 0.5 !== ancla[0] > 50 };
  };
  const apuntar = (a: Apuntado | null) => {
    if (a?.vista === apuntado?.vista && a?.zona === apuntado?.zona && a?.espejado === apuntado?.espejado) return;
    setApuntado(a);
    alSenalar(a?.zona ?? null);
  };
  const alMover = (e: PointerEvent<HTMLElement>, vista: VistaAnatomica) => {
    if (e.pointerType !== 'touch') apuntar(queHay(e, vista, PERDON.puntero));
  };

  return (
    <div className={`be-cuerpo be-cuerpo--se-toca ${className}`} aria-hidden="true">
      {VISTAS.map((vista) => {
        const suyo = apuntado?.vista === vista ? apuntado : null;
        return (
          <div
            key={vista}
            className="be-cuerpo__lado"
            data-se-toca={suyo && seToca(suyo.zona) ? '' : undefined}
            onPointerMove={(e) => alMover(e, vista)}
            onPointerLeave={() => apuntar(null)}
            onClick={(e) => {
              const a = queHay(e, vista, (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch' ? PERDON.dedo : PERDON.puntero);
              if (a) alTocar(a.zona);
            }}
          >
            <VistaDelCuerpo vista={vista} niveles={niveles} elegidas={elegidas} senalada={senalada} />
            {suyo ? <Etiqueta {...suyo} dice={dice(suyo.zona)} /> : null}
          </div>
        );
      })}
    </div>
  );
}

function Etiqueta({ vista, zona, espejado, dice }: Apuntado & { dice: string }) {
  const ancla = anclaDe(useFiguraDelCuerpo(), vista, zona);
  if (!ancla) return null;
  return (
    <span className="be-cuerpo__etiqueta" style={{ '--x': `${espejado ? 100 - ancla[0] : ancla[0]}%`, '--y': `${ancla[1]}%` } as CSSProperties}>
      {dice}
    </span>
  );
}
