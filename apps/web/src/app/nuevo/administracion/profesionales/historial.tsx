'use client';

/** Lo que pasó con un profesional en BE, de lo último a lo primero: qué se decidió, quién, por qué y qué se le dijo. */
import { ALCANCES, COPY_ADMINISTRACION, ETIQUETA_DE_ALCANCE, type Alcance, type EntradaDelHistorialAdministrativo } from '@be/domain';
import { useState } from 'react';
import { fecha } from '../../../../lib/formato';
import { useHistorial } from '../../datos/administracion';
import { Parte } from '../../piezas/parte';
import { Segmento } from '../../piezas/segmento';
import { Cita, ListaLeida } from '../piezas';
import { areaDelAlcance, IconoDelAlcance } from '../situacion';

const F = COPY_ADMINISTRACION.ficha;
const TODAS = 'todas';

/** Un estado, en palabras. Uno que no se conoce no se muestra: sería un código. */
function enPalabras(estado: string | null): string | null {
  if (estado === null || estado === 'ninguno') return null;
  const dichos: Readonly<Record<string, string>> = { ...COPY_ADMINISTRACION.estadoDeVerificacion, ...COPY_ADMINISTRACION.estadoDeHabilitacion };
  return dichos[estado] ?? null;
}

export function Historial({ profesionalId }: { profesionalId: string }) {
  const [area, setArea] = useState<Alcance | null>(null);
  const lista = useHistorial(profesionalId, area);
  return (
    <Parte titulo={F.historial}>
      <Segmento
        etiqueta={F.historialDelArea}
        valor={area ?? TODAS}
        opciones={[{ valor: TODAS as Alcance | typeof TODAS, texto: 'Todo' }, ...ALCANCES.map((a) => ({ valor: a, texto: ETIQUETA_DE_ALCANCE[a], icono: <IconoDelAlcance alcance={a} /> }))]}
        alElegir={(a) => setArea(a === TODAS ? null : a)}
      />
      <ListaLeida lista={lista} que={F.historialNoLeido} vacio={<p className="be-nota">{area ? F.historialVacioDelArea : F.historialVacio}</p>} mientras={<span className="be-espera be-admin-que-viene" />}>
        {(hechos) => (
          <ol className="be-admin-historia">
            {hechos.map((e) => (
              <Hecho key={e.eventId} hecho={e} conArea={area === null} />
            ))}
          </ol>
        )}
      </ListaLeida>
    </Parte>
  );
}

function Hecho({ hecho: e, conArea }: { hecho: EntradaDelHistorialAdministrativo; conArea: boolean }) {
  const [antes, despues] = [enPalabras(e.previousState), enPalabras(e.newState)];
  const paso = !despues ? null : antes === despues ? F.sinCambioDeEstado(despues) : F.transicion(antes, despues);
  return (
    <li data-tono={e.scope ? areaDelAlcance(e.scope) : undefined}>
      <p>
        <strong>{COPY_ADMINISTRACION.hecho[e.kind] ?? 'Otro cambio'}</strong>
        {conArea ? ` · ${e.scope ? ETIQUETA_DE_ALCANCE[e.scope] : F.perfil}` : ''}
      </p>
      <p className="be-nota">
        {fecha(e.occurredAt ?? e.recordedAt)} · {e.actor.type === 'ADMINISTRATOR' ? COPY_ADMINISTRACION.deAdministracion(e.actor.displayName) : COPY_ADMINISTRACION.automatico}
      </p>
      {paso ? (
        <p className="be-nota">
          {paso}
          {e.reviewedVersion !== null ? ` Se decidió sobre la ${COPY_ADMINISTRACION.versionRevisada(e.reviewedVersion)}.` : ''}
        </p>
      ) : null}
      {e.rationale ? <Cita de={COPY_ADMINISTRACION.fundamentoInterno}>{e.rationale}</Cita> : null}
      {e.messageToProfessional ? <Cita de={COPY_ADMINISTRACION.textoAlProfesional}>{e.messageToProfessional}</Cita> : null}
    </li>
  );
}
