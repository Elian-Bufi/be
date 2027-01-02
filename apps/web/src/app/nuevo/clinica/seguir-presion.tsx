'use client';

/** La presión en casa: cada semana que se midió, con su promedio y los dos cortes. Cada raya va de la baja a la alta. */
import { consultorioYCasa, esMuyAlta, losQueCruzan, SI_ES_MUY_ALTA, tandasDePresion, type DondeEstaAlta, type Tanda } from '@be/domain/dist/clinica';
import { useState } from 'react';
import { Icono } from '../../../components/icono';
import { Segmento } from '../piezas/segmento';
import { laPresion, laPresionDeHoy } from './areas/lectura-areas';
import { lasMuyAltas, useLoDeHoy } from './areas/memoria';
import { HOY, PERSONA } from './caso';
import { EN_EL_CONSULTORIO, PRESION_EN_CASA } from './caso-seguimiento';
import { Fecha, Fuentes } from './comunes';
import { Cuerpo } from './cuerpo';
import { cuando, fuentesDe, type EnElCuerpo } from './lectura';
import { loApago, usePermisosDeNora } from './permisos-de-nora';
import { escala, sinAnio } from './seguir';
import { Grafico, Punto, type Caja } from './seguir-grafico';

const [MIN, MAX] = [55, 165];
const CORTE = { alta: 135, baja: 85 } as const;
const EL_BRAZO: EnElCuerpo = { luz: ['corazon_d', 'corazon_i', 'aorta', 'art_brazos'], foco: ['corazon_d', 'h_humero+', 'h_humero-'], alto: 0.72, giro: 0.35, manguito: true, dicho: 'El manguito, dos centímetros por encima del codo' };
const COMO_SE_TOMA = [
  'Media hora antes, nada de mate, café, cigarrillo ni ejercicio.',
  'Cinco minutos sentada, en silencio, con la espalda apoyada y los pies en el piso.',
  'El brazo sin ropa que apriete, apoyado en la mesa a la altura del corazón, con la palma para abajo.',
  'El borde del manguito, dos centímetros por encima del pliegue del codo.',
  'Dos veces, con 30 segundos en el medio. Se anotan las dos como salieron, sin redondear.',
  'Antes del desayuno y antes de la cena, por lo menos cuatro días de la misma semana.',
] as const;
const DONDE_ESTA: Readonly<Record<DondeEstaAlta, string>> = {
  'en-los-dos': 'Llega al corte en los dos lugares.',
  'solo-en-el-consultorio': 'Llega al corte solo en el consultorio.',
  'solo-en-casa': 'En el consultorio no llega al corte. En casa, sí.',
  'en-ninguno': 'No llega al corte en ninguno de los dos.',
};

/** La que se tomó hoy en Enfermería. No entra en las semanas de casa: se midió en otro lugar y tiene otro corte. */
function LaDeHoy() {
  const hoy = useLoDeHoy();
  const esta = laPresionDeHoy(hoy);
  if (!esta) return null;
  const muyAlta = lasMuyAltas(hoy).length > 0;
  return (
    <section className={muyAlta ? 'be-mesa__urgente' : undefined} aria-labelledby="seguir-hoy">
      <h2 id="seguir-hoy">Hoy, en el consultorio</h2>
      <p>
        {muyAlta ? <Icono nombre="aviso" tamano={18} /> : null} <strong>{muyAlta ? `${esta.dato.titulo}.` : laPresion(hoy.control!.presion)}</strong> {esta.dato.detalle}
      </p>
      {muyAlta ? <p>{SI_ES_MUY_ALTA}</p> : null}
    </section>
  );
}

export function SeguirPresion() {
  const permisos = usePermisosDeNora();
  const tandas = tandasDePresion(losQueCruzan(permisos, 'presion', PRESION_EN_CASA, HOY));
  const apago = loApago(permisos, 'presion');
  if (tandas.length) return <LaDeCasa tandas={tandas} />;
  return (
    <section className="be-seguir__lee" aria-labelledby="seguir-presion">
      <LaDeHoy />
      <h2 id="seguir-presion">La presión de casa no se ve</h2>
      <p>{apago ? `${PERSONA.nombre} dejó de compartirla el ${cuando(apago)}. Lo elige ella, en «Con BE».` : `${PERSONA.nombre} no la comparte. Lo elige ella, en «Con BE».`}</p>
      <h3>La del {cuando(EN_EL_CONSULTORIO.fecha)}, en el consultorio</h3>
      <p className="be-seguir__grande">
        <strong>
          {EN_EL_CONSULTORIO.alta}
          <i>/</i>
          {EN_EL_CONSULTORIO.baja}
        </strong>
        <span>
          La tomó {EN_EL_CONSULTORIO.quien}.
        </span>
      </p>
    </section>
  );
}

function LaDeCasa({ tandas }: { tandas: readonly Tanda[] }) {
  const tomas = tandas.flatMap((t, tanda) => t.tomas.map((toma) => ({ ...toma, tanda, primerDia: toma.fecha === t.desde })));
  const [cual, setCual] = useState(tomas.length - 1);
  const [mira, setMira] = useState<'tiempo' | 'como'>('tiempo');
  const esta = tomas[cual]!;
  const tanda = tandas[esta.tanda]!;
  const cuenta = tanda.cuenta;
  const juntos = cuenta.ok ? consultorioYCasa({ consultorio: EN_EL_CONSULTORIO, casa: cuenta.promedio }) : null;
  const esLaUltima = esta.tanda === tandas.length - 1;
  const momento = esta.momento === 'manana' ? 'a la mañana' : 'a la noche';
  const X = (i: number, { w }: Caja) => {
    const t = tomas[i]!;
    const ancho = (w - 44) / tandas.length;
    const suyas = tandas[t.tanda]!.tomas.length;
    const orden = i - tomas.findIndex((o) => o.tanda === t.tanda);
    return 36 + ancho * t.tanda + 10 + ((ancho - 28) * (orden + 0.5)) / suyas;
  };
  return (
    <div className="be-seguir__dos">
      <div className={mira === 'como' ? 'be-seguir__mira be-clinica__suelto' : 'be-seguir__mira'}>
        {mira === 'tiempo' ? (
          <Grafico etiqueta="Las tomas de presión" cuantos={tomas.length} cual={cual} alMover={setCual} xDe={X} dice={`${cuando(esta.fecha)}, ${momento}: ${esta.alta} ${esta.baja}`}>
            {(caja) => {
              const Y = escala(MIN, MAX, caja.h - 44, 20);
              const ancho = (caja.w - 44) / tandas.length;
              return (
                <>
                  {[CORTE.alta, CORTE.baja].map((c) => (
                    <g key={c}>
                      <line className="be-seguir__corte" x1="36" x2={caja.w - 8} y1={Y(c)} y2={Y(c)} />
                      <text className="be-seguir__eje" x="30" y={Y(c) + 4} textAnchor="end">
                        {c}
                      </text>
                    </g>
                  ))}
                  {tandas.map((t, i) => {
                    const x0 = 36 + ancho * i;
                    return (
                      <g key={t.desde} data-va={i === esta.tanda ? '' : undefined} className="be-seguir__tanda">
                        <rect x={x0 + 4} width={ancho - 12} y="8" height={caja.h - 42} rx="12" />
                        {t.cuenta.ok
                          ? [t.cuenta.promedio.alta, t.cuenta.promedio.baja].map((v, k) => (
                              <g key={k}>
                                <line className="be-seguir__promedio" x1={x0 + 10} x2={x0 + ancho - 14} y1={Y(v)} y2={Y(v)} />
                              </g>
                            ))
                          : null}
                        <text className="be-seguir__eje" x={x0 + ancho / 2 - 2} y={caja.h - 12} textAnchor="middle">
                          {ancho > 130 ? `${sinAnio(t.desde)} al ${sinAnio(t.hasta)}` : sinAnio(t.desde)}
                        </text>
                      </g>
                    );
                  })}
                  {tomas.map((t, i) => (
                    <line key={i} className="be-seguir__toma" data-va={i === cual ? '' : undefined} data-nocuenta={t.primerDia ? '' : undefined} data-noche={t.momento === 'noche' ? '' : undefined} x1={X(i, caja)} x2={X(i, caja)} y1={Y(t.alta)} y2={Y(t.baja)} />
                  ))}
                  <Punto x={X(cual, caja)} y={Y(esta.alta)} />
                  <Punto x={X(cual, caja)} y={Y(esta.baja)} hueco />
                </>
              );
            }}
          </Grafico>
        ) : (
          <Cuerpo mira={EL_BRAZO}>
            <p className="be-clinica__donde">{EL_BRAZO.dicho}</p>
          </Cuerpo>
        )}
        {mira === 'tiempo' ? (
          <ul className="be-seguir__claves" aria-label="Cómo se lee">
            <li data-de="manana">A la mañana</li>
            <li data-de="noche">A la noche</li>
            <li data-de="primero">Primer día: no cuenta</li>
            <li data-de="promedio">Promedio</li>
          </ul>
        ) : null}
        <Segmento
          etiqueta="Qué se ve"
          valor={mira}
          opciones={[
            { valor: 'tiempo', texto: 'Cómo viene' },
            { valor: 'como', texto: 'Cómo se toma' },
          ]}
          alElegir={setMira}
        />
      </div>
      <div className="be-seguir__lee">
        <LaDeHoy />
        {mira === 'como' ? (
          <section aria-labelledby="seguir-como">
            <h2 id="seguir-como">Cómo se la toma en casa</h2>
            <ol className="be-clinica__pasos">
              {COMO_SE_TOMA.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
            <p className="be-nota">Con un tensiómetro automático de brazo, validado. El primer día no entra en el promedio.</p>
            <Fuentes fuentes={fuentesDe('hta26Toma', 'hta26Dias', 'hta26Casa')} />
          </section>
        ) : (
          <section aria-labelledby="seguir-presion">
            <h2 id="seguir-presion">
              Semana del {sinAnio(tanda.desde)} al {cuando(tanda.hasta)}
            </h2>
            {cuenta.ok ? (
              <>
                <p className="be-seguir__grande">
                  <strong>
                    {cuenta.promedio.alta}
                    <i>/</i>
                    {cuenta.promedio.baja}
                  </strong>
                  <span>
                    El promedio, sin el primer día.
                    <br />
                    {cuenta.llegaAlCorte ? 'Llega al corte de casa: 135/85.' : 'Por debajo del corte de casa: 135/85.'}
                  </span>
                </p>
                <p className="be-seguir__toma-dicha" aria-live="polite">
                  <strong>
                    {esta.alta}/{esta.baja}
                  </strong>{' '}
                  {cuando(esta.fecha)}, {momento}
                  {esta.primerDia ? '. Primer día: no entra en el promedio' : ''}
                </p>
                {esMuyAlta(esta) ? <p>{SI_ES_MUY_ALTA}</p> : null}
                <h3>De una semana a la otra</h3>
                <ol className="be-seguir__semanas">
                  {tandas.map((t, i) => (
                    <li key={t.desde}>
                      <button type="button" aria-pressed={i === esta.tanda} onClick={() => setCual(tomas.findLastIndex((o) => o.tanda === i))}>
                        <span>{cuando(t.hasta).replace(/^\d+\s/, '')}</span>
                        <strong>{t.cuenta.ok ? `${t.cuenta.promedio.alta}/${t.cuenta.promedio.baja}` : 'No alcanza'}</strong>
                        <small>{t.cuenta.ok ? `${t.cuenta.diasCompletos} días completos` : t.cuenta.motivo}</small>
                      </button>
                    </li>
                  ))}
                </ol>
                {juntos?.ok && esLaUltima ? (
                  <>
                    <h3>En el consultorio y en casa</h3>
                    <p>{DONDE_ESTA[juntos.donde]}</p>
                    <p className="be-nota">
                      {EN_EL_CONSULTORIO.alta}/{EN_EL_CONSULTORIO.baja} la tomó {EN_EL_CONSULTORIO.quien}, el <Fecha fecha={EN_EL_CONSULTORIO.fecha} />. El corte del consultorio es 140/90. {juntos.noDice}
                    </p>
                  </>
                ) : null}
                <h3>Para contárselo a {PERSONA.nombre}</h3>
                <p>La presión es la fuerza con que la sangre empuja las paredes de las arterias, como el agua en una manguera. El número grande es cuando el corazón aprieta; el chico, cuando afloja.</p>
                <h3>Si un día sale muy alta</h3>
                <p>{SI_ES_MUY_ALTA}</p>
                <p className="be-nota">{cuenta.noDice}</p>
                <Fuentes fuentes={fuentesDe('hta26CasaCorte', 'hta26Corte', 'hta26Urgente', 'hta26Sintomas', 'cons25Casa')} />
              </>
            ) : (
              <p>{cuenta.motivo}</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
