'use client';

/**
 * La historia anterior a BE con quien mira: planes, registros, tomas y decisiones de otro profesional, de un área y de a un tramo. Se ve
 * si la persona lo autorizó, y solo se lee.
 * - **Se abre en la que tenga.** Sin elegir ninguna, si el área por la que se entró no tiene historia autorizada se prueba con las otras.
 * - Sin autorización no se dice si hubo alguien antes: se dice cómo pedírsela, que lo hace ella desde su app.
 */
import { COPY_HISTORIA_ANTERIOR as C, type TramoDeFechas } from '@be/domain';
import { useEffect, useState, type ReactNode } from 'react';
import { decisionesEnPantalla, navegacionDelTramo, seccionesDeLaHistoria, semanasEnPantalla, sinAutorizacion, tomasEnPantalla, versionesEnPantalla, type HistoriaAnterior } from '../../../../pro/advisees/previous-history/historia-anterior';
import { olvidarLaHistoria, useHistoriaAnterior } from '../../../datos/historia-anterior';
import { Segmento } from '../../../piezas/segmento';
import { Ventana } from '../../../piezas/ventana';
import { AREA, elDiaCivil, type Area } from '../../lectura';
import { MientrasLlega } from '../contexto/piezas';
import { useFicha } from '../usar-ficha';
import './historia.css';

export function VentanaDeHistoria({ area: desde, alCerrar }: { area: Area | null; alCerrar: () => void }) {
  const ficha = useFicha();
  const { areas, hoy } = ficha;
  const [enOrden] = useState(() => (desde && areas.includes(desde) ? [desde, ...areas.filter((a) => a !== desde)] : areas));
  /** La que eligió quien mira; `null`: se busca la primera que la tenga. */
  const [elegida, setElegida] = useState<Area | null>(null);
  const [probando, setProbando] = useState(0);
  const [tramo, setTramo] = useState<TramoDeFechas | null>(null);
  const area = elegida ?? enOrden[probando] ?? enOrden[0] ?? null;
  const { lectura, releer } = useHistoriaAnterior(ficha, area ? AREA[area].alcance : null, tramo);
  useEffect(() => olvidarLaHistoria, []);

  const noLaTiene = lectura.tipo === 'falla' && lectura.motivo === 'NO_ESTA';
  const quedanPorProbar = elegida === null && probando < enOrden.length - 1;
  useEffect(() => {
    if (noLaTiene && quedanPorProbar) setProbando((n) => n + 1);
  }, [noLaTiene, quedanPorProbar]);
  // Ninguna la tiene: se vuelve a la primera, que es por la que se entró.
  const enNinguna = noLaTiene && elegida === null && !quedanPorProbar;
  const seVe = enNinguna ? (enOrden[0] ?? null) : area;
  const dia = (d: string) => elDiaCivil(d, hoy);
  return (
    <Ventana titulo="Su historia anterior" bajada="Lo que hizo con otro profesional, si te autoriza a verlo." ancho="grande" queMuestra={`${seVe ?? ''}|${tramo?.desde ?? ''}`} alCerrar={alCerrar}>
      <div className="be-historia">
        {seVe && areas.length > 1 ? (
          <Segmento
            etiqueta="De qué área"
            valor={seVe}
            opciones={areas.map((a) => ({ valor: a, texto: AREA[a].nombre }))}
            alElegir={(a) => {
              setElegida(a);
              setTramo(null);
            }}
          />
        ) : null}
        {!seVe ? (
          <p className="be-vacio">Hoy no ves ninguna de sus áreas.</p>
        ) : noLaTiene && !quedanPorProbar ? (
          <ComoPedirla area={seVe} />
        ) : (
          <MientrasLlega lectura={noLaTiene ? { tipo: 'cargando' } : lectura} que="su historia anterior" releer={releer}>
            {(h) => <LaHistoria historia={h} dia={dia} alElegirTramo={setTramo} />}
          </MientrasLlega>
        )}
      </div>
    </Ventana>
  );
}

function ComoPedirla({ area }: { area: Area }) {
  const s = sinAutorizacion(AREA[area].alcance);
  return (
    <section className="be-historia__como">
      <h3>{s.titulo}</h3>
      <p>{s.cuerpo}</p>
      <p className="be-nota">{s.donde}</p>
    </section>
  );
}

function LaHistoria({ historia: h, dia, alElegirTramo }: { historia: HistoriaAnterior; dia: (d: string) => string; alElegirTramo: (t: TramoDeFechas) => void }) {
  if (h.extent === null) return <p className="be-vacio">{C.sinHistoria}</p>;
  const nav = navegacionDelTramo(h, dia);
  const versiones = versionesEnPantalla(h, dia);
  const semanas = semanasEnPantalla(h, dia, dia);
  const tomas = tomasEnPantalla(h, dia);
  const decisiones = decisionesEnPantalla(h, dia);
  const autores = new Set([...versiones, ...semanas.flatMap((s) => s.registros), ...tomas, ...decisiones].map((x) => x.autor));
  /** Con uno solo lo dice el aviso de arriba; con más, cada cosa. */
  const de = (autor: string): string | null => (autores.size > 1 ? autor : null);
  const { anterior, siguiente } = nav;
  return (
    <>
      <p className="be-aparte">{C.aviso}</p>
      <nav aria-label={C.tramosParaLeer} className="be-historia__tramo">
        <p>
          <strong>{nav.tramo}</strong>
          {nav.extension ? <small>{nav.extension}</small> : null}
        </p>
        {anterior ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alElegirTramo(anterior)}>
            {C.tramoAnterior}
          </button>
        ) : null}
        {siguiente ? (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alElegirTramo(siguiente)}>
            {C.tramoSiguiente}
          </button>
        ) : null}
      </nav>
      {seccionesDeLaHistoria(h).map((s) => (
        <section key={s.parte} className="be-historia__parte">
          <h3>{s.titulo}</h3>
          {s.cuantas === 0 ? <p className="be-nota">{s.vacio}</p> : null}
          {s.parte === 'PLANS' ? (
            <ul>
              {versiones.map((v) => (
                <Cosa key={v.id} titulo={v.titulo} notas={[v.vigencia, v.corte, de(v.autor)]}>
                  <Renglones de={v.contenido} />
                </Cosa>
              ))}
            </ul>
          ) : null}
          {s.parte === 'RECORDS'
            ? semanas.map((x) => (
                <section key={x.clave}>
                  <h4>
                    {x.titulo}
                    {x.cuenta ? <small>{x.cuenta}</small> : null}
                  </h4>
                  <ul>
                    {x.registros.map((r) => (
                      <Cosa key={r.id} titulo={r.fecha} notas={[...r.marcas, de(r.autor)]}>
                        <p>{r.texto}</p>
                      </Cosa>
                    ))}
                  </ul>
                </section>
              ))
            : null}
          {s.parte === 'MEASUREMENTS' ? (
            <ul>
              {tomas.map((t) => (
                <Cosa key={t.id} titulo={t.titulo} notas={[...t.protocolos, de(t.autor)]}>
                  <Renglones de={t.mediciones} />
                  {t.calculos.length > 0 ? (
                    <>
                      <p className="be-nota">{C.calculado}</p>
                      <Renglones de={t.calculos} />
                    </>
                  ) : null}
                </Cosa>
              ))}
            </ul>
          ) : null}
          {s.parte === 'DECISIONS' ? (
            <ul>
              {decisiones.map((x) => (
                <Cosa key={x.id} titulo={x.titulo} notas={[x.periodo, de(x.autor), x.proximaRevision]}>
                  <dl className="be-contexto__datos">
                    <div>
                      <dt>{C.resultado}</dt>
                      <dd>{x.resultado}</dd>
                    </div>
                    <div>
                      <dt>{C.fundamento}</dt>
                      <dd>{x.fundamento}</dd>
                    </div>
                    <div>
                      <dt>{C.proximaAccion}</dt>
                      <dd>{x.proximaAccion}</dd>
                    </div>
                  </dl>
                </Cosa>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </>
  );
}

/** Un plan, un registro, una toma o una decisión: qué fue a la izquierda, lo que tiene a la derecha. */
function Cosa({ titulo, notas, children }: { titulo: string; notas: readonly (string | null)[]; children: ReactNode }) {
  return (
    <li>
      <p>
        <strong>{titulo}</strong>
        {notas.filter(Boolean).map((n) => (
          <small key={n}>{n}</small>
        ))}
      </p>
      <div>{children}</div>
    </li>
  );
}

function Renglones({ de }: { de: readonly string[] }) {
  if (de.length === 0) return null;
  return (
    <ul>
      {de.map((r, i) => (
        <li key={`${i}-${r}`}>{r}</li>
      ))}
    </ul>
  );
}
