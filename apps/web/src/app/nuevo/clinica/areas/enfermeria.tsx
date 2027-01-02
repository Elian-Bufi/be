'use client';

/**
 * La mesa de Enfermería.
 * Lo que se pregunta al abrir: ¿cómo viene la presión, cómo se tomó, y qué hay que tener listo antes del quirófano?
 * Lo contesta una barra por control, de la baja a la alta, arriba de cómo se tomó cada uno: lo que ningún papel dice queda vacío, y el
 * lugar de hoy también, hasta que ella la tome.
 * - Dice contra qué corte se compara y no dice qué tiene: eso lo decide quien la atiende.
 * - Del análisis ve que hay uno para avisar, y nada más. Los estudios por imágenes no los ve.
 */
import { consultorioYCasa, presionEnCasa, queVe, serieDe, tomaDeHoy, type Presion } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Campo, Casilla } from '../../piezas/campo';
import { Segmento } from '../../piezas/segmento';
import { conVariables } from '../../piezas/variables';
import { DATOS, HOY, VIENE } from '../caso';
import { cuando, escrito, fuentesDe } from '../lectura';
import { EN_EL_CONSULTORIO as CONSULTORIO } from '../caso-seguimiento';
import { EN_CASA } from './caso-areas';
import { conSigno, diasDesde, diaYMes, enAniosYMeses, fuentesDeAreas, laPresion, numero } from './lectura-areas';
import { guardarElControl, historiaDeHoy, tenerListo, useLoDeHoy, type LoDeHoy } from './memoria';
import { Bloque, DeDonde, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

const YO = profesional('enfermeria');
/** Cómo pide tomarla la guía. De lo que ya está en los papeles, solo se sabe cuántas veces se tomó en casa. */
export const COMO_SE_TOMA = [
  { id: 'reposo', corto: 'Cinco minutos sentada', dice: 'Cinco minutos sentada, tranquila y en silencio' },
  { id: 'postura', corto: 'Espalda y pies apoyados', dice: 'Espalda apoyada, los dos pies en el piso, sin cruzar las piernas' },
  { id: 'manguito', corto: 'Brazo desnudo', dice: 'Brazo desnudo, el manguito 2 cm arriba del codo' },
  { id: 'brazo', corto: 'Qué brazo', dice: 'Qué brazo' },
  { id: 'dos', corto: 'Dos tomas o más', dice: 'Dos tomas o más' },
] as const;
type IdDeComo = (typeof COMO_SE_TOMA)[number]['id'];

export interface Control {
  readonly id: string;
  readonly cuando: string;
  readonly donde: string;
  readonly corte: Presion;
  /** `null`: todavía no se tomó. */
  readonly vale: Presion | null;
  /** Lo que se sabe de cómo se tomó. */
  readonly sabe: readonly IdDeComo[];
}
const CORTE_EN_CASA: Presion = { alta: 135, baja: 85 };
const CORTE_ACA: Presion = { alta: 140, baja: 90 };
export function losControles({ control }: Pick<LoDeHoy, 'control'>): readonly Control[] {
  const casa = EN_CASA.map((s): Control => {
    const p = presionEnCasa(s.tomas);
    return { id: s.desde, cuando: s.desde, donde: 'En casa', corte: CORTE_EN_CASA, vale: p.ok ? p.promedio : null, sabe: p.ok && p.diasCompletos === p.dias ? ['dos'] : [] };
  });
  const aca: Control = { id: 'consultorio', cuando: CONSULTORIO.fecha, donde: 'Con\u00adsul\u00adto\u00adrio', corte: CORTE_ACA, vale: CONSULTORIO, sabe: [] };
  return [...[...casa, aca].sort((a, b) => (a.cuando < b.cuando ? -1 : 1)), { id: 'hoy', cuando: HOY, donde: 'Hoy', corte: CORTE_ACA, vale: control?.presion ?? null, sabe: control ? (['brazo', 'dos', ...control.como] as IdDeComo[]) : [] }];
}

/** Lo que hay que tener antes de entrar. `hay`: lo que ya dice un papel. */
const ANTES = [
  { id: 'consentimiento', que: 'El consentimiento firmado', falta: 'No está cargado' },
  { id: 'estudios', que: 'Los estudios del hombro, para tenerlos a la vista en el quirófano', falta: 'Pedírselos a Traumatología' },
  { id: 'ayuno', que: 'El ayuno, explicado', falta: 'Desde qué hora, lo dice Anestesia' },
  { id: 'banio', que: 'El baño previo, explicado', falta: 'Según el protocolo del centro' },
] as const;
const ESE_DIA = ['Preguntarle su nombre, qué le operan y de qué lado', 'El lado marcado en la piel', 'Preguntarle a qué es alérgica, aunque esté anotado', 'Las uñas sin esmalte'] as const;
/** Más abajo o más arriba de esto, la barra toca el borde. */
const [PISO, TECHO] = [60, 165];
const alto = (n: number): number => Math.min(1, Math.max(0, (n - PISO) / (TECHO - PISO)));

export function Enfermeria({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const controles = losControles(hoy);
  const [cual, setCual] = useState('hoy');
  const elegido = controles.find((c) => c.id === cual)!;
  const casa = controles.filter((c) => c.donde === 'En casa');
  const [primera, ultima] = [casa[0].vale!, casa.at(-1)!.vale!];
  const contra = consultorioYCasa({ consultorio: CONSULTORIO, casa: ultima });
  const pesos = serieDe(historia, 'peso');
  const peso = hoy.control?.peso ?? null;
  const tuyo = DATOS.filter((d) => d.id === 'creatinina' || d.id === 'alergia' || d.id === 'ibuprofeno').flatMap((d) => {
    const v = queVe(YO.quien, d, HOY);
    return v.nivel === 'todo' || v.nivel === 'su-parte' ? [{ id: d.id, ...v }] : [];
  });
  const faltan = ANTES.filter((a) => !hoy.listo.includes(a.id));
  const operacion = VIENE[1].fecha;
  return (
    <Mesa
      quien={YO}
      alVolver={alVolver}
      dice={hoy.control ? `Hoy, ${laPresion(hoy.control.presion)}. En casa venía de ${laPresion(primera)} a ${laPresion(ultima)}.` : `En casa pasó de ${laPresion(primera)} a ${laPresion(ultima)} en ocho meses. Hoy falta tomarla.`}
      dibujo={<LaPresion controles={controles} cual={cual} alElegir={setCual} />}
      costado={
        <>
          {elegido.id === 'hoy' ? <TomarLaPresion /> : <UnControl c={elegido} />}
          <Bloque titulo="Para hoy">
            <ul className="be-mesa__lista">
              <LoQueLeDejaronHoy para="enfermeria" />
              {tuyo.map((p) => (
                <li key={p.id}>
                  <strong>{p.titulo}.</strong> {p.detalle}
                </li>
              ))}
            </ul>
          </Bloque>
        </>
      }
    >
      <Bloque titulo={`Antes de la operación, en ${-diasDesde(operacion)} días`} cuidado="La lista es la de verificación del Ministerio de Salud. Cada centro le suma su protocolo." fuentes={fuentesDeAreas('quirofanoConsentimiento')}>
        <ul className="be-preguntas">
          <li data-ya="">
            Hombro derecho, el {cuando(operacion)}
            <small>Lo anotó Traumatología</small>
          </li>
          {ANTES.map((a) => {
            const ya = hoy.listo.includes(a.id);
            return (
              <li key={a.id} data-ya={ya ? '' : undefined}>
                <button type="button" aria-pressed={ya} onClick={() => tenerListo(a.id, !ya)}>
                  {a.que}
                  <small>{ya ? 'Listo, de hoy' : a.falta}</small>
                </button>
              </li>
            );
          })}
        </ul>
      </Bloque>
      <Bloque titulo="Ese mismo día" fuentes={fuentesDeAreas('quirofanoAlergias', 'quirofanoUnias')}>
        <ul className="be-mesa__alarmas be-hilos__preguntas">
          {ESE_DIA.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Sus cuentas, ya cargadas" cuidado={contra.ok ? contra.noDice : undefined} fuentes={contra.ok ? fuentesDe(...contra.fuentes) : undefined}>
        <dl className="be-datos">
          <div>
            <dt>Peso</dt>
            <dd>
              {peso === null ? escrito('peso', pesos.at(-1)!) : numero(peso)} kg
              <small>
                {conSigno((peso ?? pesos.at(-1)!.valor) - pesos[0].valor, 1)} kg en {enAniosYMeses(pesos[0].fecha, peso === null ? pesos.at(-1)!.fecha : HOY)}. Ningún papel dice con qué balanza
              </small>
            </dd>
          </div>
          <div>
            <dt>Dónde está alta</dt>
            <dd>
              {contra.ok ? { 'en-los-dos': 'En los dos lados', 'solo-en-el-consultorio': 'Solo en el consultorio', 'solo-en-casa': 'Solo en casa', 'en-ninguno': 'En ninguno' }[contra.donde] : contra.motivo}
              <small>Consultorio, {laPresion(CONSULTORIO)}. Casa, {laPresion(ultima)}</small>
            </dd>
          </div>
        </dl>
      </Bloque>
      <Bloque titulo="Lo que le pasa al siguiente">
        <Dejar
          aviso={{
            id: 'enfermeria-turno',
            de: 'enfermeria',
            para: 'enfermeria',
            dice: `${hoy.control ? `Presión de hoy, ${laPresion(hoy.control.presion)}, en el brazo ${hoy.control.brazo}.` : 'La presión de hoy queda sin tomar.'} ${faltan.length ? `Para la operación ${faltan.length === 1 ? 'falta una cosa' : `faltan ${faltan.length} cosas`}: ${faltan.map((f) => f.que.toLowerCase().split(',')[0]).join(', ')}.` : 'Para la operación ya está todo lo de antes.'}`,
          }}
          texto="Dejárselo al turno siguiente"
        />
        <Dejar aviso={{ id: 'enfermeria-presion', de: 'enfermeria', para: 'cardiologia', dice: `En casa la presión pasó de ${laPresion(primera)} en abril a ${laPresion(ultima)} en diciembre.${hoy.control ? ` Hoy, ${laPresion(hoy.control.presion)}.` : ''}` }} texto="Dejárselo a Cardiología" />
        <Dejar aviso={{ id: 'enfermeria-analisis', de: 'enfermeria', para: 'clinica', dice: 'El análisis del 24 de noviembre sigue esperando que alguien lo lea.' }} texto="Dejárselo a Clínica médica" />
      </Bloque>
    </Mesa>
  );
}

function LaPresion({ controles, cual, alElegir }: { controles: readonly Control[]; cual: string; alElegir: (id: string) => void }) {
  return (
    <>
      <div className="be-controles">
        <div className="be-controles__nombres" aria-hidden="true">
          <span />
          {COMO_SE_TOMA.map((x) => (
            <span key={x.id}>{x.corto}</span>
          ))}
        </div>
        {controles.map((c) => (
          <button key={c.id} type="button" className="be-controles__uno" aria-pressed={cual === c.id} data-vacio={c.vale ? undefined : ''} onClick={() => alElegir(c.id)}>
            <span className="be-controles__cuando">
              <strong>{c.donde}</strong>
              <small>{diaYMes(c.cuando)}</small>
            </span>
            <span className="be-controles__barra" style={conVariables({ '--corte-alta': alto(c.corte.alta), '--corte-baja': alto(c.corte.baja), ...(c.vale ? { '--alta': alto(c.vale.alta), '--baja': alto(c.vale.baja) } : {}) })}>
              <i />
              <i />
              {c.vale ? (
                <b data-pasa={c.vale.alta >= c.corte.alta || c.vale.baja >= c.corte.baja ? '' : undefined}>
                  <span>{numero(c.vale.alta)}</span>
                  <span className="visualmente-oculto"> / </span>
                  <span>{numero(c.vale.baja)}</span>
                </b>
              ) : (
                <em>Falta</em>
              )}
            </span>
            {COMO_SE_TOMA.map((x) => (
              <span key={x.id} className="be-controles__como" data-esta={c.sabe.includes(x.id) ? '' : undefined}>
                <span className="visualmente-oculto">
                  {x.corto}: {c.sabe.includes(x.id) ? 'anotado' : 'no lo dice ningún papel'}.
                </span>
              </span>
            ))}
          </button>
        ))}
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="corte">El corte: 135/85 en casa, 140/90 en el consultorio</span>
        <span data-como="lleno">Anotado</span>
        <span data-como="no-dice">No lo dice ningún papel</span>
      </p>
    </>
  );
}

function UnControl({ c }: { c: Control }) {
  const semana = EN_CASA.find((s) => s.desde === c.id);
  const p = semana ? presionEnCasa(semana.tomas) : null;
  const dias = semana ? [...new Set(semana.tomas.map((t) => t.fecha))] : [];
  return (
    <section className="be-mesa__elegido" aria-live="polite">
      <h3>
        {c.donde === 'En casa' ? 'En casa' : 'En el consultorio'} <small>{semana ? `del ${diaYMes(dias[0])} al ${cuando(dias.at(-1)!)}` : cuando(c.cuando)}</small>
      </h3>
      {semana && p?.ok ? (
        <>
          <p>
            <strong>{laPresion(p.promedio)}</strong> de promedio. El primer día no cuenta.
          </p>
          <table className="be-tomas">
            <thead>
              <tr>
                <th scope="col">Día</th>
                <th scope="col">A la mañana</th>
                <th scope="col">A la noche</th>
              </tr>
            </thead>
            <tbody>
              {dias.map((d, i) => (
                <tr key={d} data-no={i ? undefined : ''}>
                  <th scope="row">{diaYMes(d)}</th>
                  {(['manana', 'noche'] as const).map((m) => (
                    <td key={m}>
                      {semana.tomas
                        .filter((t) => t.fecha === d && t.momento === m)
                        .map(laPresion)
                        .join(' · ')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p>
          <strong>{laPresion(CONSULTORIO)}</strong>, {CONSULTORIO.quien}. Hay un solo número: el papel no dice cuántas veces se tomó ni en qué brazo.
        </p>
      )}
    </section>
  );
}

const SOLO_NUMEROS = /^\d{2,3}$/;
function TomarLaPresion() {
  const { control } = useLoDeHoy();
  const [van, setVan] = useState<readonly (readonly [string, string])[]>([['', ''], ['', ''], ['', '']]);
  const [como, setComo] = useState<readonly string[]>([]);
  const [brazo, setBrazo] = useState<'derecho' | 'izquierdo' | null>(null);
  const [peso, setPeso] = useState('');
  const [error, setError] = useState<string | null>(null);
  const tomas = van.filter((v) => v.every((x) => SOLO_NUMEROS.test(x))).map(([a, b]) => ({ alta: Number(a), baja: Number(b) }));
  const cuenta = tomaDeHoy(tomas);
  const otra = cuenta.ok && cuenta.faltaOtra;
  if (control)
    return (
      <section className="be-mesa__elegido" aria-live="polite">
        <h3>La toma de hoy</h3>
        <p>
          <strong>{laPresion(control.presion)}</strong>, promedio de {control.tomas} tomas en el brazo {control.brazo}.
        </p>
        <p>{COMO_SE_TOMA.filter((x) => control.como.includes(x.id)).map((x) => x.dice).join('. ') || 'No se anotó cómo estaba sentada'}.</p>
        <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => guardarElControl(null)}>
          Tomarla de nuevo
        </button>
      </section>
    );
  const poner = (i: number, j: 0 | 1, v: string) => {
    setError(null);
    setVan(van.map((t, k) => (k === i ? (j ? [t[0], v.trim()] : [v.trim(), t[1]]) : t)));
  };
  const guardar = () => {
    const kilos = peso.trim() ? Number(peso.replace(',', '.')) : null;
    if (!cuenta.ok) return setError(cuenta.motivo);
    if (otra) return setError('Las dos dieron distinto: falta una tercera.');
    if (!brazo) return setError('Falta decir en qué brazo.');
    if (kilos !== null && !(kilos >= 20 && kilos <= 350)) return setError('Ese peso no se entiende.');
    guardarElControl({ presion: cuenta.promedio, tomas: tomas.length, brazo, como, peso: kilos });
  };
  const filas = otra || van[2].some(Boolean) ? 3 : 2;
  return (
    <section className="be-mesa__elegido be-tomarla">
      <h3>Tomarle la presión a {NOMBRE_DE_ELLA}</h3>
      {COMO_SE_TOMA.slice(0, 3).map((x) => (
        <Casilla key={x.id} marcada={como.includes(x.id)} alCambiar={(va) => setComo(va ? [...como, x.id] : como.filter((y) => y !== x.id))}>
          {x.dice}
        </Casilla>
      ))}
      <p className="be-tomarla__brazo" aria-hidden="true">
        En qué brazo
      </p>
      <Segmento etiqueta="En qué brazo" valor={brazo} opciones={[{ valor: 'derecho', texto: 'Derecho' }, { valor: 'izquierdo', texto: 'Izquierdo' }]} alElegir={setBrazo} />
      <div className="be-tomarla__tomas">
        {van.slice(0, filas).map((t, i) => (
          <fieldset key={i}>
            <legend>{['Primera', 'Segunda', 'Tercera'][i]}</legend>
            <Campo etiqueta="Alta" soloCifras maximo={3} valor={t[0]} alCambiar={(v) => poner(i, 0, v)} />
            <Campo etiqueta="Baja" soloCifras maximo={3} valor={t[1]} alCambiar={(v) => poner(i, 1, v)} />
          </fieldset>
        ))}
      </div>
      {otra && !error ? <p role="status">Las dos dieron distinto: la guía pide una tercera.</p> : null}
      <Campo etiqueta="Peso" opcional unidad="kg" maximo={6} valor={peso} alCambiar={(v) => { setError(null); setPeso(v); }} />
      {error ? (
        <p className="be-mesa__ojo" role="alert">
          {error}
        </p>
      ) : null}
      <button type="button" className="be-boton be-boton--compacto" onClick={guardar}>
        Guardar la toma
      </button>
      <DeDonde ids={['presionReposo', 'presionPostura', 'presionManguito', 'presionOtra']} />
    </section>
  );
}
