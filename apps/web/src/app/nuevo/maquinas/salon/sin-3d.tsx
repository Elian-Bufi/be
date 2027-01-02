'use client';

/**
 * El salón cuando el navegador no puede dibujar en 3D: el mismo plano que ve quien escanea, con todas las máquinas, y la lista. Desde
 * cualquiera de los dos se abre una, con su código. Armar y mover piden el 3D, y se dice.
 */
import { type Maquina, type Salon } from '@be/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { dondeQueda, elPisoEntero, nombreDelPiso } from '../../../abrir/maquina/donde';
import { LaEntrada, PisoDelPlano, puntos } from '../../../abrir/maquina/piso';
import { Segmento } from '../../piezas/segmento';
import { enOrden, queSeHace } from '../lectura';
import { comoEstan, cuantosSinMaquina } from './reglas';

const CON_CUAL = 'con Chrome, Edge o Safari al día';

export function SalonSin3D({ plan, maquinas, pedida, alAbrir, alProbar }: { plan: Salon | null; maquinas: readonly Maquina[]; /** La que se vino a ver. */ pedida: string | null; alAbrir: (m: Maquina) => void; alProbar: () => void }) {
  const estan = useMemo(() => comoEstan(plan, maquinas), [plan, maquinas]);
  const suya = plan?.eq.find((q) => pedida !== null && q.maq === pedida) ?? null;
  const [elegido, setElegido] = useState<string | null>(null);
  const piso = Number(elegido ?? suya?.p ?? 0);
  /** El equipo que se mira desde la lista: se prende en el plano. */
  const [mirada, setMirada] = useState<number | null>(null);
  const prendida = mirada ?? suya?.id ?? null;
  const deAca = useMemo(() => {
    const aca = new Set(plan?.eq.filter((q) => q.p === piso).map((q) => q.id));
    const { enUso, retiradas } = enOrden(maquinas.filter((m) => aca.has(estan.equipoDe.get(m.machineId) ?? -1)));
    return [...enUso, ...retiradas];
  }, [plan, piso, maquinas, estan]);
  const marcada = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Con llaves: en los navegadores nuevos correr la página devuelve una promesa, y React la tomaría por la limpieza.
    marcada.current?.scrollIntoView({ block: 'nearest' });
  }, [deAca]);
  const sinLugar = enOrden(estan.porUbicar).enUso;
  return (
    <div className="be-plano" data-sin-armar={plan ? undefined : ''}>
      <div className="be-salon__mio" role="status">
        <p>
          {plan
            ? `Este navegador no puede mostrarlo en 3D: acá está en plano. Para mover o sumar equipos, abrilo ${CON_CUAL}.`
            : `Todavía no armaste el salón. Se arma en 3D y este navegador no puede: abrilo ${CON_CUAL}.`}
        </p>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={alProbar}>
          Probar de nuevo
        </button>
      </div>
      {plan ? (
        <section className="be-plano__dibujo" aria-label="El plano">
          {plan.pisos.length > 1 ? <Segmento etiqueta="Qué piso" valor={String(piso)} opciones={plan.pisos.map((_, p) => ({ valor: String(p), texto: nombreDelPiso(plan, p), cuantas: plan.eq.filter((q) => q.p === p && q.maq).length }))} alElegir={setElegido} /> : null}
          <ElPlano plan={plan} piso={piso} maquinas={maquinas} prendida={prendida} alMirar={setMirada} alAbrir={alAbrir} />
        </section>
      ) : null}
      <section className="be-plano__lista" aria-label="Las máquinas">
        {plan && deAca.length === 0 ? <p className="be-nota">{plan.pisos.length > 1 ? 'En este piso no hay máquinas ubicadas.' : 'Todavía no hay máquinas ubicadas en el salón.'}</p> : null}
        {deAca.length > 0 ? (
          <ul>
            {deAca.map((m) => {
              const equipo = estan.equipoDe.get(m.machineId)!;
              return (
                <li key={m.machineId}>
                  <Una m={m} dice={[m.state === 'RETIRED' ? 'Fuera de uso' : null, m.spot, dondeQueda(plan!, equipo)]} ref={equipo === suya?.id ? marcada : null} prendida={equipo === prendida} alAbrir={alAbrir} alMirar={(si) => setMirada(si ? equipo : null)} />
                </li>
              );
            })}
          </ul>
        ) : null}
        {sinLugar.length > 0 ? (
          <>
            {plan ? <h2>Sin ubicar</h2> : <h2>Tus máquinas</h2>}
            <ul>
              {sinLugar.map((m) => (
                <li key={m.machineId}>
                  <Una m={m} dice={[m.spot, queSeHace(m)]} alAbrir={alAbrir} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {estan.sinMaquina.length > 0 ? <p className="be-nota">{cuantosSinMaquina(estan.sinMaquina.length)}: se {estan.sinMaquina.length === 1 ? 'la pone' : 'les pone'} en el salón en 3D.</p> : null}
      </section>
    </div>
  );
}

function Una({ m, dice, prendida = false, alAbrir, alMirar, ref = null }: { m: Maquina; dice: readonly (string | null)[]; prendida?: boolean; alAbrir: (m: Maquina) => void; alMirar?: (si: boolean) => void; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      className="be-opcion be-unir__una"
      aria-haspopup="dialog"
      data-prendida={prendida ? '' : undefined}
      onClick={() => alAbrir(m)}
      onPointerEnter={() => alMirar?.(true)}
      onPointerLeave={() => alMirar?.(false)}
      onFocus={() => alMirar?.(true)}
      onBlur={() => alMirar?.(false)}
    >
      <span>
        <strong>{m.name}</strong>
        <small>{dice.filter(Boolean).join(' · ')}</small>
      </span>
      <Icono nombre="derecha" tamano={15} />
    </button>
  );
}

/** El piso con sus máquinas prendidas. Con el puntero se toca ahí mismo; con el teclado y el lector de pantalla está la lista, que dice lo mismo. */
export function ElPlano({ plan, piso, maquinas, prendida, alMirar, alAbrir }: { plan: Salon; piso: number; maquinas: readonly Maquina[]; prendida: number | null; alMirar: (equipo: number | null) => void; alAbrir: (m: Maquina) => void }) {
  const { piso: q, entrada, marco: m } = useMemo(() => elPisoEntero(plan, piso), [plan, piso]);
  const unidad = Math.max(m.ancho, m.alto);
  const deCual = new Map(plan.eq.flatMap((x) => { const suya = x.maq ? maquinas.find((y) => y.machineId === x.maq) : undefined; return suya ? [[x.id, suya] as const] : []; }));
  const conMaquina = q.equipos.filter((x) => deCual.has(x.id));
  const nombre = prendida === null ? null : deCual.get(prendida)?.name;
  return (
    <figure className="be-plano__plano">
      <svg viewBox={`${m.x} ${m.z} ${m.ancho} ${m.alto}`} aria-hidden="true">
        <PisoDelPlano piso={{ ...q, equipos: q.equipos.filter((x) => !deCual.has(x.id)) }} unidad={unidad} />
        {conMaquina.map((x) => (
          <polygon key={x.id} className="be-plano__maquina" data-prendida={x.id === prendida ? '' : undefined} points={puntos(x.puntas)} strokeWidth={unidad * 0.006} onPointerEnter={() => alMirar(x.id)} onPointerLeave={() => alMirar(null)} onClick={() => alAbrir(deCual.get(x.id)!)} />
        ))}
        {entrada ? <LaEntrada en={entrada} unidad={unidad} /> : null}
      </svg>
      <figcaption aria-hidden="true">{nombre ?? (conMaquina.length > 0 ? 'Tocá una máquina y se abre con su código' : '')}</figcaption>
    </figure>
  );
}
