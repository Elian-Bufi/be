'use client';

/**
 * Decir qué músculos trabaja un ejercicio, tocándolos en el cuerpo o en la lista. El primero queda como principal y los demás
 * acompañan; con otro toque cambia de papel, y con otro se saca (`lectura.ts`, `tocarUnMusculo`). El color es el mismo que
 * después muestra su ficha: fuerte, los principales; suave, los que acompañan.
 */
import { nombreDeZona, ZONAS_MUSCULARES } from '@be/domain';
import { useState } from 'react';
import { CuerpoQueSeToca } from '../piezas/cuerpo-que-se-toca';
import { Pastillas } from '../piezas/pastillas';
import { porPapel } from '../plantillas/habituales/lectura';
import { nivelesDe, QueMusculos } from '../plantillas/lamina';
import { papelDe, tocarUnMusculo, type Eleccion } from './lectura';

const NINGUNA: ReadonlySet<string> = new Set();
const EN_PALABRAS = { PRIMARY: 'principal', SECONDARY: 'acompaña' } as const;
const ENCENDIDA = { PRIMARY: 'principal', SECONDARY: 'acompana' } as const;

export function ElegirMusculos({ eleccion, alCambiar, deshabilitado = false }: { eleccion: Eleccion; alCambiar: (e: Eleccion) => void; deshabilitado?: boolean }) {
  const [senalada, setSenalada] = useState<string | null>(null);
  const papeles = porPapel(eleccion);
  const papel = (zona: string) => papelDe({ muscleZones: eleccion }, zona);
  const tocar = (zona: string) => (deshabilitado ? undefined : alCambiar(tocarUnMusculo(eleccion, zona)));
  return (
    <div className="be-elegir-musculos">
      <CuerpoQueSeToca
        niveles={nivelesDe(papeles)}
        elegidas={NINGUNA}
        senalada={senalada}
        alSenalar={setSenalada}
        alTocar={tocar}
        seToca={() => !deshabilitado}
        dice={(z) => {
          const p = papel(z);
          return p ? `${nombreDeZona(z)} · ${EN_PALABRAS[p]}` : (nombreDeZona(z) ?? z);
        }}
      />
      <div>
        <Pastillas
          etiqueta="Qué músculos trabaja"
          aLaVista
          ayuda="El primero que tocás queda como principal y los demás acompañan. Otro toque le cambia el papel, y otro más lo saca."
          opciones={ZONAS_MUSCULARES.map((z) => {
            const p = papel(z.zoneId);
            return { valor: z.zoneId as string, texto: z.name, dice: p ? EN_PALABRAS[p] : undefined, encendida: p ? ENCENDIDA[p] : undefined, apagada: deshabilitado };
          })}
          elegidas={eleccion.map((m) => m.zoneId)}
          alTocar={tocar}
          alSenalar={setSenalada}
          senalada={senalada}
        />
        <p className="be-elegir-musculos__queda" role="status">
          {eleccion.length > 0 ? <QueMusculos {...papeles} /> : 'Todavía ninguno. Se puede guardar igual: no suma en las cuentas por músculo.'}
        </p>
      </div>
    </div>
  );
}
