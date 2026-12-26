'use client';

/**
 * Lo que se vio en una revisión. Con informe, cada hallazgo va con su prueba: el gráfico como quedó guardado, las dos tomas o las dos
 * fotos. Sin informe, el texto como se escribió.
 * - **El texto está desde el primer momento:** viene con la revisión. La prueba se lee aparte y, si no se pudo, se dice sin taparlo.
 * - **Lo que se dibuja es lo de ese día** (`informe.ts`), y se dice de qué día: lo de «qué pasaba», arriba, es con lo registrado hoy.
 * - **Las fotos, con su permiso de hoy:** una que retiró se dice en su lugar, nunca otra.
 */
import { NOMBRE_DE_LA_POSE } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { Icono } from '../../../../../components/icono';
import { useLasFotos, useLosChequeos } from '../../../datos/fotos-de-chequeo';
import { useSuInforme, type DeQuien } from '../../../datos/revisiones';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Parte } from '../../../piezas/parte';
import '../antropometria/antropometria.css';
import { UnaFoto } from '../antropometria/una-foto';
import { GraficoGuardado } from './grafico-guardado';
import { conDibujosGuardados, elInforme, EN_LUGAR_DEL_GRAFICO, type HallazgoDelInforme, type InformeLeido, type LoQueSeVio } from './informe';
import { enParrafos, loQueVio, type RevisionHecha } from './lectura';
import { losLados } from './mesa/dos-tomas-y-dos-fotos';
import { elDiaCorto } from './tiempo';

export function LosHallazgos({ quien, revision: r, hoy, enGrande = false }: { quien: DeQuien; revision: RevisionHecha; hoy: string; enGrande?: boolean }) {
  const vio = loQueVio(r);
  const { lectura, releer } = useSuInforme(quien, r.informe ? r.id : null, r.informe?.version ?? 0);
  const informe = useMemo(() => (lectura.tipo === 'lista' ? elInforme(lectura.valor) : null), [lectura]);
  if (!('hallazgos' in vio)) {
    return (
      <Parte titulo={enGrande ? 'Lo que se vio' : 'Lo que viste'}>
        {vio.parrafos.map((p, i) => (
          <p key={i} className="be-rev-texto">
            {p}
          </p>
        ))}
      </Parte>
    );
  }
  const guardados = informe && informe.datosAl && conDibujosGuardados(informe) ? `Los gráficos, como quedaron guardados el ${elDiaCorto(informe.datosAl, hoy)}.` : null;
  return (
    <Parte titulo={enGrande ? 'Lo que se vio' : 'Lo que viste'} bajada={guardados}>
      {lectura.tipo === 'falla' ? (
        lectura.motivo === 'NO_ESTA' || lectura.motivo === 'SIN_AREA' ? (
          <p className="be-nota">Los gráficos de este informe ahora no se pueden ver.</p>
        ) : (
          <Falla texto={textoDelPorQue(lectura.motivo, 'los gráficos de este informe')} reintentar={releer} />
        )
      ) : null}
      <ol className="be-rev-hallazgos" data-grande={enGrande ? '' : undefined}>
        {informe
          ? informe.hallazgos.map((h) => <UnHallazgo key={h.numero} quien={quien} informe={informe} hallazgo={h} hoy={hoy} enGrande={enGrande} />)
          : vio.hallazgos.map((h) => (
              <li key={h.numero}>
                <strong>{h.titulo}</strong>
                {lectura.tipo === 'cargando' ? <span className="be-espera be-rev-prueba--que-viene" aria-hidden="true" /> : null}
                {enParrafos(h.explicacion).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </li>
            ))}
      </ol>
    </Parte>
  );
}

/** Un hallazgo entero: su título, su prueba, lo que se señaló y lo que se escribió. */
export function UnHallazgo({ quien, informe, hallazgo: h, hoy, enGrande = false }: { quien: DeQuien; informe: InformeLeido; hallazgo: HallazgoDelInforme; hoy: string; enGrande?: boolean }) {
  return (
    <li>
      <strong>{h.titulo}</strong>
      <LaPrueba quien={quien} informe={informe} hallazgo={h} hoy={hoy} enGrande={enGrande} />
      {h.senales.length > 0 && h.vio.tipo !== 'tomas' ? (
        <ul className="be-rev-senales">
          {h.senales.map((s) => (
            <li key={s.letra}>
              <Letra>{s.letra}</Letra>
              <span>
                <span className="visualmente-oculto">Señal {s.letra}: </span>
                {s.texto}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {h.parrafos.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </li>
  );
}

const Letra = ({ children }: { children: ReactNode }) => (
  <i className="be-rev-letra" aria-hidden="true">
    {children}
  </i>
);

export function LaPrueba({ quien, informe, hallazgo: h, hoy, enGrande }: { quien: DeQuien; informe: InformeLeido; hallazgo: HallazgoDelInforme; hoy: string; enGrande: boolean }) {
  const { vio } = h;
  if (vio.tipo === 'graficos') {
    return (
      <div className="be-rev-prueba">
        {vio.graficos.map((g, k) =>
          g.como === 'guardado' ? (
            <GraficoGuardado key={g.clave} grafico={g.guardado} senales={h.sobreElDibujo} datosAl={informe.datosAl} revision={informe.periodo} primero={k} enGrande={enGrande} />
          ) : (
            <p key={g.clave} className="be-nota">
              <b>{g.titulo}.</b> {EN_LUGAR_DEL_GRAFICO[g.como]}
            </p>
          ),
        )}
      </div>
    );
  }
  if (vio.tipo === 'tomas') return <DosTomas vio={vio} hoy={hoy} />;
  return <DosFotos quien={quien} vio={vio} hoy={hoy} enGrande={enGrande} />;
}

function DosTomas({ vio, hoy }: { vio: Extract<LoQueSeVio, { tipo: 'tomas' }>; hoy: string }) {
  if (!vio.seVe) return <p className="be-nota">Las dos tomas: con tu acceso de hoy no se pueden mostrar.</p>;
  return (
    <div className="be-rev-prueba">
      <table className="be-rev-tomas">
        <caption className="visualmente-oculto">Sus medidas en las dos tomas</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visualmente-oculto">Medida</span>
            </th>
            <th scope="col">{vio.antes ? elDiaCorto(vio.antes, hoy) : 'Antes'}</th>
            <th scope="col">{vio.ahora ? elDiaCorto(vio.ahora, hoy) : 'Ahora'}</th>
            <th scope="col">Cambio</th>
          </tr>
        </thead>
        <tbody>
          {vio.filas.map((m) => (
            <tr key={m.clave}>
              <th scope="row">
                {m.letras.map((l) => (
                  <Letra key={l}>{l}</Letra>
                ))}
                <span>
                  {m.letras.length > 0 ? <span className="visualmente-oculto">Señalada: </span> : null}
                  {m.nombre}
                </span>
              </th>
              <td>{m.antes}</td>
              <td>
                <strong>{m.ahora}</strong>
              </td>
              <td>{m.cambio}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DosFotos({ quien, vio, hoy, enGrande }: { quien: DeQuien; vio: Extract<LoQueSeVio, { tipo: 'fotos' }>; hoy: string; enGrande: boolean }) {
  const [a, b] = vio.lados;
  const hayAlguna = a.como === 'se-ve' || b.como === 'se-ve';
  const { lectura, releer } = useLosChequeos(quien.token, quien.id, quien.sesionPerdida, hayAlguna);
  const chequeos = lectura.tipo === 'lista' ? lectura.valor.chequeos : null;
  const suyas = useMemo(() => (chequeos ? losLados({ kind: 'PHOTOS', pose: vio.pose, mode: vio.como === 'cortina' ? 'CURTAIN' : 'SIDE_BY_SIDE', checkAId: a.chequeoId, checkBId: b.chequeoId }, chequeos) : null), [chequeos, vio.pose, vio.como, a.chequeoId, b.chequeoId]);
  const ids = useMemo(() => vio.lados.flatMap((l, i) => (l.como === 'se-ve' ? (suyas?.[i]?.foto ?? []) : [])), [vio.lados, suyas]);
  const { foto, reintentar } = useLasFotos(quien.token, quien.id, ids, quien.sesionPerdida);
  const pose = NOMBRE_DE_LA_POSE[vio.pose];
  const sinLeer = hayAlguna && lectura.tipo === 'falla' && lectura.motivo !== 'NO_ESTA' && lectura.motivo !== 'SIN_AREA';
  return (
    <div className="be-rev-prueba">
      {sinLeer ? <Falla texto={textoDelPorQue(lectura.motivo, 'sus fotos')} reintentar={releer} /> : null}
      <div className="be-rev-fotos">
        {vio.lados.map((l, i) => {
          const dia = l.dia ? elDiaCorto(l.dia, hoy) : null;
          const id = l.como === 'se-ve' ? (suyas?.[i]?.foto ?? null) : null;
          // Lo que dice el informe manda: una que retiró o que hoy no se ve no se busca en otro lado.
          const noSeVe = l.como === 'no-se-ve' || (l.como === 'se-ve' && !id && lectura.tipo !== 'cargando');
          // El motivo se dice solo si se sabe: si lo que falló fue la lectura, no es «tu acceso».
          const porAcceso = l.como === 'no-se-ve' || (lectura.tipo === 'falla' && !sinLeer);
          return (
            <figure key={i}>
              <div>
                {noSeVe ? (
                  <span className="be-antropo-foto" data-falta="">
                    <Icono nombre="candado" />
                    <span className="visualmente-oculto">
                      {dia ? `${pose}, ${dia}` : pose}:{' '}
                    </span>
                    <strong>{sinLeer && l.como === 'se-ve' ? 'No se pudo cargar' : 'No se puede ver'}</strong>
                    {porAcceso ? <small>Con tu acceso de hoy.</small> : null}
                  </span>
                ) : (
                  <UnaFoto foto={l.como === 'retirada' ? { estado: 'retirada' } : id ? foto(id) : { estado: 'cargando' }} pose={vio.pose} que={dia ? `${pose}, ${dia}` : pose} reintentar={reintentar} />
                )}
              </div>
              {dia ? <figcaption>{dia}</figcaption> : null}
            </figure>
          );
        })}
      </div>
      <p className="be-nota">
        {pose}.{enGrande ? null : ` En la presentación de esta revisión ${vio.como === 'cortina' ? 'se comparan con la cortina' : 'van lado a lado'}.`}
      </p>
    </div>
  );
}
