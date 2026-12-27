'use client';

/** Las áreas que se le piden compartir a alguien, con lo que trae cada una. Antropometría va siempre con alguna de las otras dos. */
import { areasMarcadasAlInvitar, COPY_INVITACION, type Alcance } from '@be/domain';
import { AREA, AREAS } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { Casilla } from '../piezas/campo';
import type { ComoQuedo } from './lectura';
import { QUE_COMPARTE } from './lectura';

export function AreasParaElegir({
  titulo,
  areas,
  marcadas,
  alTocar,
  quietas,
  solaAntropometria = false,
  quedaron,
}: {
  titulo: string;
  areas: readonly { readonly area: Alcance; readonly nombre: string }[];
  marcadas: readonly Alcance[];
  alTocar: (area: Alcance) => void;
  /** Mientras se manda. */
  quietas: boolean;
  /** Un pedido de Antropometría puede ir solo; una invitación, no. */
  solaAntropometria?: boolean;
  /** Lo que ya se pidió: esas no se vuelven a mandar. */
  quedaron?: ReadonlyMap<Alcance, ComoQuedo>;
}) {
  const habilitadas = new Set(
    areasMarcadasAlInvitar(
      areas.map((a) => a.area),
      marcadas,
    )
      .filter((c) => c.habilitada)
      .map((c) => c.area),
  );
  return (
    <fieldset className="be-invitar-areas">
      <legend>{titulo}</legend>
      {areas.map(({ area, nombre }) => {
        const cual = AREAS.find((a) => AREA[a].alcance === area);
        const quedo = quedaron?.get(area);
        const seToca = solaAntropometria || habilitadas.has(area);
        return (
          <div key={area} className="be-invitar-area" data-marcada={marcadas.includes(area) ? '' : undefined}>
            <Casilla marcada={marcadas.includes(area)} deshabilitada={quietas || !seToca || quedo?.quedo === true} alCambiar={() => alTocar(area)} detalle={quedo ? quedo.dice : seToca ? QUE_COMPARTE[area] : COPY_INVITACION.antropometriaAcompaniada}>
              {nombre}
            </Casilla>
            {cual ? <IconoDelArea area={cual} tamano={20} /> : null}
          </div>
        );
      })}
    </fieldset>
  );
}
