'use client';

/**
 * Una opción de una comida: qué plato es, qué pone y qué se puede hacer con ella. Tocarla la marca: el dibujo del día pasa por ahí.
 * Se arrastra desde cualquier parte, y con Alt y las flechas se ordena o pasa a la comida de al lado.
 */
import type { KeyboardEvent, PointerEvent } from 'react';
import { Icono } from '../../../../components/icono';
import type { FotoDelPlato } from '../../piezas/foto';
import { DibujoDelPlato } from '../../plantillas/comidas/instrumentos';
import { enEnteros, MACROS } from '../../plantillas/comidas/lectura';
import type { Cuidado } from './cuidado';
import { noEntraOtraOpcion, unPaso, type Estructura, type LugarDeLaOpcion } from './estructura';
import type { OpcionDeLaMesa } from './lectura';
import { MenuDeLaMesa } from './menu';
import type { Acciones } from './usar-acciones';

const FLECHAS = { ArrowUp: 'arriba', ArrowDown: 'abajo', ArrowLeft: 'izquierda', ArrowRight: 'derecha' } as const;

export interface QueAbre {
  /** Cambiarle el nombre a esta opción. */
  readonly nombrar: (l: LugarDeLaOpcion) => void;
  /** Elegir a qué comida llevarla. */
  readonly llevar: (l: LugarDeLaOpcion) => void;
  /** Elegir otra que se le parezca. */
  readonly cambiar: (l: LugarDeLaOpcion) => void;
  /** Guardarla entre tus recetas. */
  readonly aReceta: (l: LugarDeLaOpcion) => void;
}

export function Opcion({
  opcion,
  lugar,
  estructura,
  elegida,
  foto,
  lleva,
  seLleva,
  suelta,
  alElegir,
  alApretar,
  acciones,
  abrir,
  susAlimentos,
}: {
  opcion: OpcionDeLaMesa;
  lugar: LugarDeLaOpcion;
  estructura: Estructura;
  /** El dibujo del día pasa por ella. */
  elegida: boolean;
  foto: FotoDelPlato | null;
  /** «Alergia: tiene maní», «Tiene carne»: lo que lleva de lo que no puede o no come. */
  lleva: Cuidado | null;
  /** Se la está arrastrando. */
  seLleva: boolean;
  /** Lo que se arrastra quedaría de este lado. */
  suelta: 'antes' | 'despues' | undefined;
  alElegir: () => void;
  alApretar: (e: PointerEvent<HTMLElement>) => void;
  acciones: Acciones;
  abrir: QueAbre;
  /** Lo de adentro del plato. */
  susAlimentos: () => void;
}) {
  const { i, j, k } = lugar;
  const comida = estructura[i]!.meals[j]!;
  const conFlechas = (e: KeyboardEvent) => {
    const tecla = FLECHAS[e.key as keyof typeof FLECHAS];
    if (!e.altKey || !tecla) return;
    // También en el borde: Alt y la flecha izquierda es «atrás» en el navegador, y se iría de la mesa.
    e.preventDefault();
    const hacia = unPaso(estructura, lugar, tecla);
    if (hacia) acciones.llevarLaOpcion(lugar, hacia, false);
  };
  const { total } = opcion;
  const kcal = enEnteros(total.energyKcal.exacto);
  const vacia = total.energyKcal.faltan.some((f) => f.motivo === 'SIN_ALIMENTOS');
  const sinArmar = total.energyKcal.faltan.some((f) => f.motivo === 'RECETA_SIN_GUARDAR');
  const sinNumeros = total.energyKcal.exacto === null || MACROS.some((m) => total[m.nutriente].exacto === null);
  const leyendo = total.energyKcal.faltan.some((f) => f.motivo === 'LEYENDO');
  return (
    <li className="be-mesacom-opcion" data-opcion={`${i}-${j}-${k}`} data-elegida={elegida ? '' : undefined} data-se-lleva={seLleva ? '' : undefined} data-suelta={suelta}>
      <button type="button" className="be-mesacom-opcion__elegir" aria-pressed={elegida} onClick={alElegir} onKeyDown={conFlechas} onPointerDown={alApretar}>
        <DibujoDelPlato opcion={opcion} foto={foto} />
        <span className="be-mesacom-opcion__datos">
          <strong>{opcion.nombre}</strong>
          {vacia ? (
            <small>Todavía sin alimentos</small>
          ) : sinArmar ? (
            <small>Al guardar se arma su porción</small>
          ) : leyendo ? (
            <i className="be-espera" aria-hidden="true" />
          ) : (
            <span className="be-mesacom-opcion__cuanto">
              {kcal === null ? (
                <span>calorías sin dato</span>
              ) : (
                <span>
                  <b>{kcal}</b> kcal
                </span>
              )}
              {MACROS.map((m) => (
                <span key={m.clave} data-tono={m.clave}>
                  <span className="visualmente-oculto">{m.nombre}: </span>
                  {enEnteros(total[m.nutriente].exacto) ?? '—'}
                  <span className="visualmente-oculto"> g</span>
                </span>
              ))}
            </span>
          )}
          {opcion.peso || opcion.adaptada || lleva ? (
            <span className="be-mesacom-opcion__notas">
              {opcion.peso ? <span>{opcion.peso}</span> : null}
              {opcion.adaptada ? <span className="be-mesacom-opcion__sello">adaptada</span> : null}
              {lleva ? (
                <span className="be-mesacom-cuidado" data-serio={lleva.serio ? '' : undefined}>
                  <Icono nombre={lleva.serio ? 'aviso' : 'info'} tamano={15} />
                  {lleva.texto}
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
      </button>
      <MenuDeLaMesa
        titulo={opcion.nombre}
        de={`Qué hacer con ${opcion.nombre}`}
        grupos={[
          [
            { texto: 'Cambiar sus alimentos…', icono: 'alimento', alElegir: susAlimentos },
            { texto: 'Cambiarla por una parecida…', icono: 'comparar', noSePuede: vacia ? 'Primero cargale los alimentos' : sinNumeros ? 'Le falta un dato para compararla' : null, alElegir: () => abrir.cambiar(lugar) },
            { texto: 'Cambiar el nombre…', icono: 'texto', alElegir: () => abrir.nombrar(lugar) },
          ],
          [
            { texto: 'Subirla', icono: 'arriba', atajo: 'Alt ↑', noSePuede: k === 0 ? 'Ya es la primera' : null, alElegir: () => acciones.llevarLaOpcion(lugar, unPaso(estructura, lugar, 'arriba')!, false) },
            { texto: 'Bajarla', icono: 'abajo', atajo: 'Alt ↓', noSePuede: k === comida.options.length - 1 ? 'Ya es la última' : null, alElegir: () => acciones.llevarLaOpcion(lugar, unPaso(estructura, lugar, 'abajo')!, false) },
            { texto: 'Llevarla a otra comida…', icono: 'derecha', atajo: 'Alt →', alElegir: () => abrir.llevar(lugar) },
            { texto: 'Duplicarla', icono: 'duplicar', noSePuede: noEntraOtraOpcion(comida), alElegir: () => acciones.duplicarLaOpcion(lugar) },
          ],
          [{ texto: 'Guardarla como receta…', icono: 'receta', noSePuede: opcion.receta ? 'Ya es una receta' : vacia ? 'Primero cargale los alimentos' : null, alElegir: () => abrir.aReceta(lugar) }],
          [{ texto: 'Quitarla', icono: 'cerrar', alElegir: () => acciones.quitarLaOpcion(lugar) }],
        ]}
      />
    </li>
  );
}
