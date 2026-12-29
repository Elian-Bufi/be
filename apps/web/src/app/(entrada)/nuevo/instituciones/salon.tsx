'use client';

/** Lo que se puede planificar con las máquinas que hay. Cada punto es un ejercicio de BE. */
import { useMemo, useState } from 'react';
import { laQueMasAgrega, seHacen } from './cuentas';
import { EJERCICIOS, fotoDe, GRUPOS, MAQUINAS, PISO, TIENE_DE_ENTRADA, ZONAS } from './muestra';

const hechosCon = (tiene: ReadonlySet<string>) => seHacen(EJERCICIOS, MAQUINAS, PISO, tiene);

export function Salon() {
  const [tiene, setTiene] = useState<ReadonlySet<string>>(() => new Set(TIENE_DE_ENTRADA));
  const [mirada, setMirada] = useState('poleas');
  const [tocada, setTocada] = useState(false);

  const cambiar = (id: string) => {
    const otro = new Set(tiene);
    if (!otro.delete(id)) otro.add(id);
    setTiene(otro);
    setMirada(id);
    setTocada(true);
  };

  const { si, cambian, mejor } = useMemo(() => {
    const alReves = new Set(tiene);
    if (!alReves.delete(mirada)) alReves.add(mirada);
    const [hoy, sin] = [hechosCon(tiene), hechosCon(alReves)];
    return { si: hoy, cambian: EJERCICIOS.filter((e) => hoy.has(e.nombre) !== sin.has(e.nombre)), mejor: laQueMasAgrega(EJERCICIOS, MAQUINAS, PISO, tiene) };
  }, [tiene, mirada]);

  const puesta = tiene.has(mirada);
  const n = cambian.length;
  const marcados = new Set(cambian.map((e) => e.nombre));
  const conFoto = cambian.filter((e) => e.foto !== null).slice(0, 4);
  const dice =
    n === 0
      ? puesta
        ? 'No suma ejercicios: con lo demás ya se hacen todos.'
        : 'Sin esto no se pierde ninguno: con lo demás se hacen igual.'
      : puesta
        ? `${n === 1 ? 'Un ejercicio depende' : `${n} ejercicios dependen`} de esto. Los demás se hacen también con otra máquina del salón.`
        : `Sin esto, ${n === 1 ? 'un ejercicio no va' : `${n} ejercicios no van`} a aparecer al planificar.`;

  return (
    <section id="salon" className="be-inst__banda" aria-labelledby="salon-titulo">
      <div className="be-inst__cabeza">
        <h2 id="salon-titulo">¿Qué puede planificar tu equipo con <em>lo que tenés?</em></h2>
        <p className="be-inst__bajada">Marcá tus máquinas y mirá qué ejercicios entran. Al armar un plan para alguien del gimnasio, tu equipo va a elegir entre esos.</p>
      </div>
      <div className="be-inst-salon">
        <div className="be-inst-maquinas">
          {/* En el teléfono la cuenta queda lejos de las máquinas: acompaña arriba mientras se marcan. */}
          <p className="be-inst-salon__cuenta" aria-hidden="true">
            <b>{si.size}</b> de {EJERCICIOS.length} ejercicios
            {tocada ? <span>{n ? `${puesta ? '+' : '−'}${n}` : 'igual'}</span> : null}
          </p>
          {GRUPOS.map((g) => (
            <fieldset key={g}>
              <legend>{g}</legend>
              {MAQUINAS.filter((m) => m.grupo === g).map((m) => (
                <button key={m.id} type="button" className="be-inst-ficha" aria-pressed={tiene.has(m.id)} onClick={() => cambiar(m.id)}>
                  {m.nombre}
                </button>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="be-inst-zonas">
          <p className="be-inst__cuantos">
            <b>{si.size}</b>
            <span>de los {EJERCICIOS.length} ejercicios de BE se pueden hacer en este salón</span>
          </p>
          <ul>
            {ZONAS.map((z) => {
              const suyos = EJERCICIOS.filter((e) => e.zona === z);
              return (
                <li key={z}>
                  <span>{z}</span>
                  <span className="be-inst-puntos" aria-hidden="true">
                    {suyos.map((e) => (
                      <i key={e.nombre} data-si={si.has(e.nombre) || undefined} data-cambia={marcados.has(e.nombre) || undefined} />
                    ))}
                  </span>
                  <b>{suyos.filter((e) => si.has(e.nombre)).length} de {suyos.length}</b>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="be-inst-suma">
          <div aria-live="polite">
            <h3>{MAQUINAS.find((m) => m.id === mirada)?.nombre}</h3>
            <p>
              {dice}
              <span className="visualmente-oculto"> En este salón se pueden hacer {si.size} de {EJERCICIOS.length}.</span>
            </p>
          </div>
          {conFoto.length ? (
            <ul>
              {conFoto.map((e) => (
                <li key={e.nombre}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fotoDe(e.foto ?? '')} width={384} height={384} alt="" loading="lazy" decoding="async" />
                  {e.nombre}
                </li>
              ))}
            </ul>
          ) : null}
          {conFoto.length && n > conFoto.length ? <p>y {n - conFoto.length} más</p> : null}
          {mejor ? (
            <div className="be-inst-suma__mejor">
              <p>
                Lo que más agregaría ahora
                <b>{mejor.maquina.nombre}</b>
              </p>
              <button type="button" className="be-boton be-boton--secundario" onClick={() => cambiar(mejor.maquina.id)}>
                Sumar, +{mejor.suma}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
