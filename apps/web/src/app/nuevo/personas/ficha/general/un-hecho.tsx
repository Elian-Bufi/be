'use client';

/** Un hecho de la línea de tiempo: en un renglón, qué fue; al tocarlo, todo lo que se sabe de él y a dónde lleva. */
import { NOMBRE_DEL_RASGO, rasgosDeUnHecho, type EntradaDeLineaDeTiempo, type RasgoDeUnHecho } from '@be/domain';
import { useId, useState } from 'react';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { horaEnZona } from '../../../../../lib/formato';
import { useNombres } from '../../../../../lib/nombres-ocultos';
import { rolDe } from '../../../../../lib/retrato';
import { cambiosDelRegistro, dondeCoincide, ICONO_DEL_RASGO, relacionesEnPalabras, renglonDelHecho } from '../../../../pro/advisees/seguimiento/hecho-en-un-renglon';
import { elDiaDe } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { conMiles } from './dia';
import { areaDelHecho, destinoDe, versionDe, type FiltrosDeLaHistoria } from './linea';

export function Rasgo({ rasgo, children }: { rasgo: RasgoDeUnHecho; children?: string }) {
  return (
    <small className="be-hecho__rasgo">
      <Icono nombre={ICONO_DEL_RASGO[rasgo]} tamano={15} />
      {children ?? NOMBRE_DEL_RASGO[rasgo]}
    </small>
  );
}

export function UnHecho({
  hecho: e,
  buscado = '',
  destacado = false,
  alSalir,
  verSoloEsa,
}: {
  hecho: EntradaDeLineaDeTiempo;
  buscado?: string;
  /** Un hito, entre lo de todos los días. */
  destacado?: boolean;
  /** Antes de abrir otra ventana de la ficha. */
  alSalir: () => void;
  verSoloEsa?: (version: NonNullable<FiltrosDeLaHistoria['version']>) => void;
}) {
  const { id, hoy, abrir, tablero } = useFicha();
  const { deQuien, enElTexto } = useNombres();
  const [abierto, setAbierto] = useState(false);
  const adentro = useId();
  const r = renglonDelHecho(e, (a) => deQuien(a, id));
  const coincide = buscado ? dondeCoincide(e, buscado) : null;
  const destino = destinoDe(id, e);
  // «Corregida por …» lo arma la API con un nombre adentro: con «Ocultar nombres» va la referencia.
  const relaciones = abierto ? relacionesEnPalabras(e).map((t) => enElTexto(t, [{ actor: tablero.advisee, rol: 'asesorado' }, ...(e.author ? [{ actor: e.author, rol: rolDe(e.author, id) }] : [])])) : [];
  const version = verSoloEsa ? versionDe(e) : null;
  const cuando = (instante: string): string => `${elDiaDe(instante, hoy, e.timeZone)}, ${horaEnZona(instante, e.timeZone)}`;
  return (
    <div className="be-hecho" data-tono={areaDelHecho(e)} data-destacado={destacado ? '' : undefined} data-anulado={e.state === 'ANNULLED' ? '' : undefined}>
      <button type="button" aria-expanded={abierto} aria-controls={adentro} onClick={() => setAbierto(!abierto)}>
        <Icono nombre={r.icono} tamano={18} />
        <span>
          {r.nombre}
          {r.dato ? <small>{conMiles(r.dato)}</small> : null}
          {coincide ? <small>{coincide}</small> : null}
          {rasgosDeUnHecho(e).map((x) => (
            <Rasgo key={x} rasgo={x} />
          ))}
        </span>
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} />
      </button>
      <div id={adentro} hidden={!abierto} className="be-hecho__adentro">
        {abierto ? (
          <>
            <dl>
              {e.occurredAt ? (
                <div>
                  <dt>Hora</dt>
                  <dd>{horaEnZona(e.occurredAt, e.timeZone)}</dd>
                </div>
              ) : null}
              {e.details.map((d, i) => (
                <div key={`${d.label}-${i}`}>
                  <dt>{d.label}</dt>
                  <dd>{conMiles(d.value)}</dd>
                </div>
              ))}
              {cambiosDelRegistro(e).map((c) => (
                <div key={c.clase}>
                  <dt>{c.verbo}</dt>
                  <dd>{cuando(c.instante)}</dd>
                </div>
              ))}
              {e.recordedAt ? (
                <div>
                  <dt>Se cargó</dt>
                  <dd>
                    {cuando(e.recordedAt)}
                    {e.author ? `, ${deQuien(e.author, id)}` : ''}
                  </dd>
                </div>
              ) : null}
              {relaciones.length > 0 ? (
                <div>
                  <dt>Con qué se relaciona</dt>
                  <dd>{relaciones.join('; ')}</dd>
                </div>
              ) : null}
            </dl>
            {destino || version ? (
              <div className="be-hecho__que-hacer">
                {destino && 'href' in destino ? (
                  <Enlace href={destino.href} className="be-boton be-boton--secundario be-boton--compacto">
                    {destino.texto}
                  </Enlace>
                ) : destino ? (
                  <button
                    type="button"
                    className="be-boton be-boton--secundario be-boton--compacto"
                    aria-haspopup="dialog"
                    onClick={() => {
                      alSalir();
                      abrir({ que: 'contexto', ver: destino.abre });
                    }}
                  >
                    {destino.texto}
                  </button>
                ) : null}
                {version && verSoloEsa ? (
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => verSoloEsa(version)}>
                    Lo registrado con este plan
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
