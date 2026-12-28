'use client';

/**
 * La ficha de un profesional, al costado de la lista: quién es, cómo está cada área y qué se puede decidir, y su historial.
 * - **Se decide por área,** y cada decisión se explica antes de confirmarla (`decidir.tsx`). Los botones son los que BE admite hoy para
 *   ese estado, con el paso que sigue primero.
 * - **Lo que se acaba de hacer** se dice arriba, y la ficha, la lista y la barra se vuelven a leer.
 */
import { COPY_ADMINISTRACION, ETIQUETA_DE_ALCANCE, operacionEnPalabras, type AreaDeLaFicha, type DecisionAdministrativa } from '@be/domain';
import { useState } from 'react';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';
import { Retrato } from '../../../../components/retrato';
import { dia } from '../../../../lib/formato';
import { useFicha, type Ficha } from '../../datos/administracion';
import { textoDelPorQue } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Novedad } from '../../piezas/novedad';
import { Dato } from '../../piezas/parte';
import { Ventana } from '../../piezas/ventana';
import { Cita } from '../piezas';
import { PROFESIONALES } from '../secciones';
import { IconoDelAlcance, Situacion } from '../situacion';
import { Decidir } from './decidir';
import { CORTA, enOrden, estadoDe, pasoQueSigue } from './decisiones';
import { Historial } from './historial';
import { CambiarElNombre } from './nombre';

const F = COPY_ADMINISTRACION.ficha;
type Encima = { readonly que: 'nombre' } | { readonly que: 'decidir'; readonly alcance: AreaDeLaFicha['scope']; readonly decision: DecisionAdministrativa };

export function FichaAbierta({ id, alCerrar }: { id: string; alCerrar: () => void }) {
  const { lectura, releer } = useFicha(id);
  const [encima, setEncima] = useState<Encima | null>(null);
  const [quedo, setQuedo] = useState<string | null>(null);
  if (lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA') return <NoEsta que="a ese profesional" puedeSer="que el enlace sea viejo" todos={PROFESIONALES} reintentar={null} alCerrar={alCerrar} />;
  const ficha = lectura.tipo === 'lista' ? lectura.valor : null;
  const p = ficha?.professional ?? null;
  const area = encima?.que === 'decidir' ? ficha?.scopes.find((a) => a.scope === encima.alcance) : undefined;
  const hecho = (dice: string) => {
    setQuedo(dice);
    setEncima(null);
  };
  return (
    <>
      <Ventana titulo={p?.displayName ?? 'Profesional'} retrato={p ? <Retrato nombre={p.displayName} identidad={p.professionalId} tamano="grande" /> : null} bajada={p ? F.tipoDePerfil[p.profileType] : null} ancho="cajon" queMuestra={id} enLaDireccion alCerrar={alCerrar}>
        <Novedad dice={quedo} />
        {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, F.noLeida)} reintentar={() => releer(true)} /> : null}
        {lectura.tipo === 'lista' && lectura.sinActualizar ? <Falla texto="No se pudo actualizar la ficha: puede haber cambiado." reintentar={() => releer(true)} /> : null}
        {ficha ? (
          <>
            <QuienEs ficha={ficha} alCambiarElNombre={() => setEncima({ que: 'nombre' })} />
            <p className="be-aparte be-admin-no-certifica">{COPY_ADMINISTRACION.noCertifica}</p>
            <section className="be-parte" aria-label={F.areas}>
              <div className="be-parte__cabeza">
                <h3>{F.areas}</h3>
                <ExplicacionAPedido nombre="En qué se diferencian Suspender y Retirar habilitación" como="div" lugar="esquina" conCartel={false}>
                  <p>Suspender: {COPY_ADMINISTRACION.diferenciaDeLasDecisiones.SUSPEND}</p>
                  <p>Retirar habilitación: {COPY_ADMINISTRACION.diferenciaDeLasDecisiones.WITHDRAW_ENABLEMENT}</p>
                  <p>{COPY_ADMINISTRACION.diferenciaDeLasDecisiones.lasDos}</p>
                </ExplicacionAPedido>
              </div>
              {ficha.scopes.map((a) => (
                <UnArea key={a.scope} area={a} alDecidir={(decision) => setEncima({ que: 'decidir', alcance: a.scope, decision })} />
              ))}
            </section>
            <Historial profesionalId={id} />
          </>
        ) : lectura.tipo === 'cargando' ? (
          <span className="be-espera be-admin-que-viene" />
        ) : null}
      </Ventana>
      {p && encima?.que === 'nombre' ? <CambiarElNombre profesionalId={id} nombre={p.displayName} alCerrar={() => setEncima(null)} alCambiar={hecho} /> : null}
      {p && area && encima?.que === 'decidir' ? <Decidir key={`${encima.alcance}-${encima.decision}`} profesionalId={id} profesional={p.displayName} area={area} decision={encima.decision} alCerrar={() => setEncima(null)} alDecidir={hecho} /> : null}
    </>
  );
}

function QuienEs({ ficha: { professional: p }, alCambiarElNombre }: { ficha: Ficha; alCambiarElNombre: () => void }) {
  return (
    <>
      <dl className="be-datos be-admin-datos">
        <Dato nombre={F.correo} valor={p.email} falta="Sin correo" />
        <Dato nombre="Matrícula" valor={p.license ? `${p.license.number} · ${p.license.jurisdiction}` : null} falta={p.profileType === 'HEALTH_PROFESSIONAL' ? 'Sin cargar' : 'No lleva'} />
        <Dato nombre={F.desde} valor={p.profileSince ? dia(p.profileSince) : null} />
        {/* En uso es lo normal: se dice solo cuando no lo está. */}
        {p.accountState === 'OPERATIVA' ? null : <Dato nombre={F.cuenta} valor={COPY_ADMINISTRACION.cuentaEnPalabras[p.accountState]} />}
      </dl>
      <div className="be-abierto__acciones">
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={alCambiarElNombre}>
          Cambiar el nombre
        </button>
      </div>
    </>
  );
}

function UnArea({ area: a, alDecidir }: { area: AreaDeLaFicha; alDecidir: (d: DecisionAdministrativa) => void }) {
  const nombre = ETIQUETA_DE_ALCANCE[a.scope];
  const sigue = pasoQueSigue(a.availableDecisions);
  const personas = a.linkedPeople.active + a.linkedPeople.paused;
  // La pendiente y la que no se presentó ya lo dicen con su nombre.
  const explicada = a.situation !== 'PENDING_REVIEW' && a.situation !== 'NOT_PRESENTED' && a.situation !== 'CAN_OPERATE';
  const desde = a.situation === 'CAN_OPERATE' || a.enablement.state === 'RETIRADA' ? (a.enablement.since ?? a.verification.since) : a.verification.since;
  return (
    <article className="be-admin-area" aria-label={nombre}>
      <div className="be-admin-area__cabeza">
        <h4>
          <IconoDelAlcance alcance={a.scope} tamano={20} />
          {nombre}
        </h4>
        <Situacion situacion={a.situation} />
      </div>
      {explicada ? <p>{operacionEnPalabras(a.scope, estadoDe(a))}</p> : null}
      <p className="be-nota">
        {[desde ? `Desde el ${dia(desde)}.` : null, personas > 0 || a.situation === 'CAN_OPERATE' ? F.personas(a.linkedPeople.active, a.linkedPeople.paused) : null].filter(Boolean).join(' ')}
      </p>
      {a.lastObservation ? <Cita de={`Lo que se le observó el ${dia(a.lastObservation.at)}`}>{a.lastObservation.messageToProfessional ?? 'Sin texto para el profesional.'}</Cita> : null}
      {a.availableDecisions.length === 0 ? (
        <p className="be-nota">{a.situation === 'NOT_PRESENTED' ? F.sinAccionesPorque.NOT_PRESENTED : a.situation === 'REJECTED' ? F.sinAccionesPorque.REJECTED : F.sinAcciones}</p>
      ) : (
        <div className="be-admin-area__decisiones">
          {enOrden(a.availableDecisions).map((d) => (
            <button key={d} type="button" className={`be-boton be-boton--compacto${d === sigue ? '' : ' be-boton--secundario'}${CORTA.has(d) ? ' be-admin-corta' : ''}`} aria-haspopup="dialog" onClick={() => alDecidir(d)}>
              {COPY_ADMINISTRACION.nombreDeLaDecision[d]}
              <span className="visualmente-oculto">: {nombre}</span>
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
