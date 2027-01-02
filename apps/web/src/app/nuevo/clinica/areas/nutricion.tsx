'use client';

/**
 * La mesa de Nutrición.
 * Lo que se pregunta al abrir: ¿qué le doy de comer hoy, y qué respeto mientras tanto?
 * Lo contesta la mesa del día: los platos del plan sobre un aro de 24 horas, con lo que suman en el medio y la noche a la vista.
 * - **No recibe qué tiene, ni un análisis, ni un remedio, ni que la operan.** Recibe frases firmadas, que salen de `queVe`, y lo que ya es
 *   suyo en BE: el plan y lo que ella anota que come.
 * - Un día sin anotar no es un día sin comer.
 * - Lo que comió llega por `useLoDeBe`: si ella lo apaga, queda el plan, sin nada con qué compararlo.
 */
import { diasComiendoMenosDeLaMitad, DIAS_PARA_AVISAR, FRASES, ratoSinComer } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { useMedida } from '../../piezas/usar-medida';
import { conVariables } from '../../piezas/variables';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';
import { PLAN, type Plato } from './caso-areas';
import { conSigno, diaYMes, enHoras, lasFrasesDe } from './lectura-areas';
import { unDiaComun, useLoDeBe, type LoDeBe } from './lo-de-be';
import { useLoDeHoy } from './memoria';
import { arco, Bloque, Dejar, enElAro, Firmas, Frases, LoQueLeDejaronHoy, marcasDelAro, Mesa } from './mesa';

const YO = profesional('nutricion');
export type Elegidos = Readonly<Record<string, number>>;
const MACROS = [
  { clave: 'proteinas', nombre: 'Proteínas', corto: 'P', kcal: 4 },
  { clave: 'carbohidratos', nombre: 'Carbohidratos', corto: 'C', kcal: 4 },
  { clave: 'grasas', nombre: 'Grasas', corto: 'G', kcal: 9 },
] as const;
export const loQueSuma = (platos: readonly Plato[]) => platos.reduce((s, p) => ({ kcal: s.kcal + p.kcal, proteinas: s.proteinas + p.proteinas, carbohidratos: s.carbohidratos + p.carbohidratos, grasas: s.grasas + p.grasas }), { kcal: 0, proteinas: 0, carbohidratos: 0, grasas: 0 });
const losTres = (p: Pick<Plato, 'proteinas' | 'carbohidratos' | 'grasas'>): string => MACROS.map((m) => `${m.corto}\u00a0${p[m.clave]}`).join(' · ');
/** La hora, en grados del aro: la medianoche va arriba. */
const enGrados = (hora: string): number => {
  const [h, m] = hora.split(':').map(Number);
  return ((h * 60 + m) / 1440) * 360;
};
const foto = (p: Plato): string => `/clinica-3d/platos/${p.receta}.webp`;

export function Nutricion({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const [elegidos, setElegidos] = useState<Elegidos>({});
  const [cual, setCual] = useState('almuerzo');
  const frases = useMemo(() => lasFrasesDe(YO.quien, hoy), [hoy]);
  const van = PLAN.map((c) => ({ comida: c, plato: c.platos[elegidos[c.id] ?? 0] }));
  const suma = loQueSuma(van.map((v) => v.plato));
  const comida = PLAN.find((c) => c.id === cual)!;
  const { comio } = useLoDeBe();
  const comun = useMemo(() => unDiaComun(comio), [comio]);
  const ultimos = comio.slice(-14);
  const corta = comun !== null && suma.kcal < comun.kcal && frases.todaviaNo.some((f) => f.dice === FRASES.dietaCorta.dice);
  const rato = ratoSinComer(PLAN.map((c) => c.hora));
  const menos = comun ? diasComiendoMenosDeLaMitad({ dias: ultimos, habitual: comun.kcal }) : null;
  const pocos = comun ? ultimos.filter((d) => d.kcal !== null && d.kcal < comun.kcal / 2) : [];
  return (
    <Mesa
      quien={YO}
      alVolver={alVolver}
      dice={corta ? `Este plan queda ${comun.kcal - suma.kcal} kcal por debajo de lo que come en un día común.` : `El plan de hoy: ${PLAN.length} comidas${comun ? ', y no menos de lo que come en un día común' : ` y ${suma.kcal} kcal`}.`}
      dibujo={<LaMesaDelDia van={van} suma={suma} corta={corta} cual={cual} alElegir={setCual} noche={rato.ok ? rato : null} />}
      costado={
        <>
          <section className="be-mesa__elegido">
            <h3>
              {comida.nombre} <small>{comida.hora}</small>
            </h3>
            <div className="be-dia24__platos" role="group" aria-label={`Qué va en ${comida.nombre.toLowerCase()}`}>
              {comida.platos.map((p, i) => (
                <button key={p.receta} type="button" aria-pressed={(elegidos[comida.id] ?? 0) === i} onClick={() => setElegidos({ ...elegidos, [comida.id]: i })}>
                  <img src={foto(p)} alt="" width={56} height={56} />
                  <span>
                    <strong>{p.nombre}</strong>
                    <small>
                      {p.kcal} kcal · {losTres(p)}
                    </small>
                  </span>
                  {(elegidos[comida.id] ?? 0) === i ? <Icono nombre="tilde" tamano={18} /> : null}
                </button>
              ))}
            </div>
            {corta ? (
              <p className="be-mesa__ojo" role="status">
                <Icono nombre="aviso" tamano={18} /> Por ahora, un plan con menos comida que la habitual no va. Lo pidió quien firma.
              </p>
            ) : null}
          </section>
          <Bloque titulo={comun ? 'Los últimos 14 días' : 'Para hoy'}>
            {comun ? <LosDias dias={ultimos} comun={comun.kcal} /> : null}
            <ul className="be-mesa__lista">
              <LoQueLeDejaronHoy para="nutricion" />
              {menos?.ok && pocos.length ? (
                <li>
                  <strong>Comió menos de la mitad el {pocos.map((d) => diaYMes(d.fecha)).join(' y el ')}.</strong> {menos.avisar ? 'Ya hay que avisar.' : `Se avisa si pasa de ${DIAS_PARA_AVISAR} días seguidos.`}
                </li>
              ) : null}
              {menos?.ok && menos.sinAnotar ? (
                <li>
                  <strong>El {ultimos.filter((d) => d.kcal === null).map((d) => diaYMes(d.fecha)).join(', ')} no anotó.</strong> No es un día sin comer: falta preguntarle.
                </li>
              ) : null}
              {comun ? null : (
                <li>
                  <strong>Preguntarle qué come en un día común.</strong> Con eso se compara el plan.
                </li>
              )}
            </ul>
          </Bloque>
        </>
      }
    >
      <Bloque titulo="Qué respeta">
        <div className="be-mesa__par">
          <Frases titulo="Puede" frases={frases.puede} />
          <Frases titulo="Todavía no" frases={frases.todaviaNo} no />
          <Frases titulo="Cuándo avisar" frases={frases.avisar} />
        </div>
        <Firmas frases={[...frases.puede, ...frases.todaviaNo, ...frases.avisar]} />
      </Bloque>
      <Bloque titulo="Sus cuentas, ya cargadas" cuidado={comun ? 'Un día común es un promedio de lo que ella anotó. No es lo que necesita: eso lo define quien la atiende.' : undefined}>
        <dl className="be-datos">
          {comun ? (
            <>
              <div>
                <dt>Un día común</dt>
                <dd>
                  {comun.kcal} kcal
                  <small>{comun.de}</small>
                </dd>
              </div>
              <div>
                <dt>La mitad de un día común</dt>
                <dd>{comun.kcal / 2} kcal</dd>
              </div>
            </>
          ) : null}
          <div>
            <dt>{comun ? 'El plan contra un día común' : 'El plan'}</dt>
            <dd>
              {comun ? conSigno(suma.kcal - comun.kcal) || 'Igual' : suma.kcal} kcal
              <small>{losTres(suma)} gramos</small>
            </dd>
          </div>
          <div>
            <dt>Lo más largo sin comer</dt>
            <dd>
              {rato.ok ? enHoras(rato.minutos) : rato.motivo}
              {rato.ok ? (
                <small>
                  De {rato.desde} a {rato.hasta}
                </small>
              ) : null}
            </dd>
          </div>
        </dl>
      </Bloque>
      {pocos.length ? (
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={{ id: 'nutricion-comio-menos', de: 'nutricion', para: 'clinica', dice: `${NOMBRE_DE_ELLA} comió menos de la mitad el ${pocos.map((d) => diaYMes(d.fecha)).join(' y el ')}. Después volvió a comer como siempre.` }} texto="Dejárselo a Clínica médica" />
        </Bloque>
      ) : null}
    </Mesa>
  );
}

function LaMesaDelDia({ van, suma, corta, cual, alElegir, noche }: { van: readonly { readonly comida: (typeof PLAN)[number]; readonly plato: Plato }[]; suma: ReturnType<typeof loQueSuma>; corta: boolean; cual: string; alElegir: (id: string) => void; noche: { readonly desde: string; readonly hasta: string; readonly minutos: number } | null }) {
  const [ref, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const conNombres = w >= rem * 31;
  const plato = conNombres ? rem * 5.25 : w < rem * 19 ? rem * 3.25 : rem * 3.75;
  // Arriba va la noche, sin platos: el aro puede llegar más cerca del borde.
  const r = Math.max(0, Math.min((h - plato / 2 - 20) / 2, w / 2 - (conNombres ? rem * 7.75 : plato / 2 + 2)));
  const [cx, cy] = [w / 2, conNombres ? r + 8 : h / 2 - plato / 4];
  const gramos = MACROS.map((m) => suma[m.clave] * m.kcal);
  const total = gramos.reduce((a, b) => a + b, 0);
  return (
    <div ref={ref} className="be-dia24">
      {r > 0 ? (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <circle className="be-aro__fino" cx={cx} cy={cy} r={r} />
          <path className="be-aro__fino" d={marcasDelAro(cx, cy, r, 0, 359, 3.75)} />
          {noche ? <path className="be-dia24__noche" d={arco(cx, cy, r, enGrados(noche.desde) - 360, enGrados(noche.hasta))} /> : null}
          {noche ? <path className="be-dia24__come" d={arco(cx, cy, r, enGrados(noche.hasta), enGrados(noche.desde))} /> : null}
        </svg>
      ) : null}
      {noche && r > 0 && conNombres ? (
        <p className="be-dia24__rato" style={{ left: cx, top: cy - r + 34 }}>
          {enHoras(noche.minutos)} sin comer
        </p>
      ) : null}
      <div className="be-dia24__suma" data-corta={corta ? '' : undefined} data-chica={conNombres ? undefined : ''} style={{ left: cx, top: conNombres ? cy + 12 : cy - 4 }}>
        <strong>{suma.kcal}</strong>
        <span>kcal</span>
        <i aria-hidden="true">
          {MACROS.map((m, i) => (
            <b key={m.clave} data-tono={m.clave} style={conVariables({ '--parte': gramos[i] / total })} />
          ))}
        </i>
        <small>
          {MACROS.map((m) => (
            <span key={m.clave} data-tono={m.clave}>
              <b aria-hidden="true">{m.corto}</b>
              <span className="visualmente-oculto">{m.nombre}</span> {suma[m.clave]}{conNombres ? ' g' : ''}
            </span>
          ))}
        </small>
      </div>
      {r > 0
        ? van.map(({ comida: c, plato: p }) => {
            const [x, y] = enElAro(cx, cy, r, enGrados(c.hora));
            return (
              <button key={c.id} type="button" className="be-dia24__plato" data-lado={x > cx + 1 ? 'derecha' : 'izquierda'} data-nombres={conNombres ? '' : undefined} aria-pressed={c.id === cual} style={conVariables({ '--x': `${x}px`, '--y': `${y}px`, '--plato': `${plato}px` })} onClick={() => alElegir(c.id)}>
                <img src={foto(p)} alt="" width={112} height={112} />
                <span>
                  <strong>{c.hora}</strong> {c.nombre}
                  <span className="visualmente-oculto">: {p.nombre}</span>
                </span>
              </button>
            );
          })
        : null}
    </div>
  );
}

/** Catorce días, con la línea de la mitad. El que no anotó queda vacío, con borde de puntos. */
function LosDias({ dias, comun }: { dias: LoDeBe['comio']; comun: number }) {
  const tope = Math.max(comun, ...dias.map((d) => d.kcal ?? 0));
  return (
    <div className="be-catorce" role="img" aria-label={`Lo que comió por día, del ${diaYMes(dias[0].fecha)} al ${diaYMes(dias.at(-1)!.fecha)}: ${dias.map((d) => d.kcal ?? 'sin anotar').join(', ')}.`} style={conVariables({ '--mitad': comun / 2 / tope, '--comun': comun / tope })}>
      {dias.map((d) => (
        <span key={d.fecha} data-sin={d.kcal === null ? '' : undefined} data-poco={d.kcal !== null && d.kcal < comun / 2 ? '' : undefined}>
          <i style={conVariables({ '--alto': (d.kcal ?? tope * 0.5) / tope })} />
          <small>{Number(d.fecha.slice(8))}</small>
        </span>
      ))}
    </div>
  );
}
