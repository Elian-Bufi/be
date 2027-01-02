'use client';

/**
 * La mesa de Enfermería.
 * Lo que se pregunta al abrir: ¿cómo viene la presión, cómo se tomó, y qué hay que tener listo antes del quirófano?
 * Lo contesta una barra por control, de la baja a la alta, arriba de cómo se tomó cada uno: lo que ningún papel dice queda vacío, y el
 * lugar de hoy también, hasta que ella la tome.
 * - **Una toma muy alta no espera:** apenas se escribe dice qué hacer, sigue a la vista después de guardar y ningún promedio la esconde.
 * - Dice contra qué corte se compara y no dice qué tiene: eso lo decide quien la atiende.
 * - Del análisis ve que hay uno para avisar, y nada más. Los estudios por imágenes no los ve.
 */
import { consultorioYCasa, esMuyAlta, presionEnCasa, presionQueNoEntra, queVe, serieDe, SI_ES_MUY_ALTA, tomaDeHoy, type Presion, type Tanda } from '@be/domain/dist/clinica';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { Campo, Casilla } from '../../piezas/campo';
import { Segmento } from '../../piezas/segmento';
import { conVariables } from '../../piezas/variables';
import { DATOS, HOY } from '../caso';
import { Fuentes } from '../comunes';
import { cuando, escrito, fuentesDe } from '../lectura';
import { EN_EL_CONSULTORIO as CONSULTORIO } from '../caso-seguimiento';
import { cuantasSonTuyas, faltanDe, LA_OPERACION, losQueLaPreparan, unaDeEllas } from './antes-de-operar';
import { conSigno, diasDesde, diaYMes, enAniosYMeses, enLista, fuentesDeAreas, laPresion, numero, sinMirar } from './lectura-areas';
import { useLoDeBe } from './lo-de-be';
import { corregirElControl, escribirElControl, guardarElControl, historiaDeHoy, lasMuyAltas, tenerListo, tomarlaDeNuevo, useLoDeHoy, type Aviso, type LoDeHoy, type LoQueSeEscribe } from './memoria';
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
export function losControles({ control }: Pick<LoDeHoy, 'control'>, enCasa: readonly Tanda[]): readonly Control[] {
  const casa = enCasa.map((s): Control => {
    const p = presionEnCasa(s.tomas);
    return { id: s.desde, cuando: s.desde, donde: 'En casa', corte: CORTE_EN_CASA, vale: p.ok ? p.promedio : null, sabe: p.ok && p.diasCompletos === p.dias ? ['dos'] : [] };
  });
  const aca: Control = { id: 'consultorio', cuando: CONSULTORIO.fecha, donde: 'Con\u00adsul\u00adto\u00adrio', corte: CORTE_ACA, vale: CONSULTORIO, sabe: [] };
  return [...[...casa, aca].sort((a, b) => (a.cuando < b.cuando ? -1 : 1)), { id: 'hoy', cuando: HOY, donde: 'Hoy', corte: CORTE_ACA, vale: control?.presion ?? null, sabe: control ? (['brazo', 'dos', ...control.como] as IdDeComo[]) : [] }];
}

const ESE_DIA = ['Preguntarle su nombre, qué le operan y de qué lado', 'El lado marcado en la piel', 'Preguntarle a qué es alérgica, aunque esté anotado', 'Las uñas sin esmalte'] as const;
/** La escala de siempre. Si un valor no entra con su número, se agranda. */
const [PISO, TECHO] = [60, 165];
/** Lo que ocupa un número arriba o abajo de su barra, en partes del alto. */
const SU_NUMERO = 0.17;
export function laEscala(controles: readonly Pick<Control, 'vale'>[]): (n: number) => number {
  const van = controles.flatMap(({ vale }) => (vale ? [vale] : []));
  const [menor, mayor] = [Math.min(...van.map((p) => p.baja)), Math.max(...van.map((p) => p.alta))];
  const aire = ((mayor - menor) / (1 - 2 * SU_NUMERO)) * SU_NUMERO;
  // Lo segundo es cuando se agranda de un solo lado: el otro borde queda donde siempre.
  const piso = Math.min(PISO, menor - aire, (menor - SU_NUMERO * TECHO) / (1 - SU_NUMERO));
  const techo = Math.max(TECHO, mayor + aire, (mayor - SU_NUMERO * PISO) / (1 - SU_NUMERO));
  return (n) => (n - piso) / (techo - piso);
}

const SOLO_NUMEROS = /^\d{2,3}$/;
/** Las tomas escritas enteras, con la alta y la baja. */
const lasEscritas = (van: LoQueSeEscribe['van']): readonly Presion[] => van.filter((v) => v.every((x) => SOLO_NUMEROS.test(x))).map(([a, b]) => ({ alta: Number(a), baja: Number(b) }));
/** Lo muy alto de lo que se va escribiendo, sin esperar a que se guarde. Con la alta sola ya se sabe. */
export const loMuyAltoEscrito = (van: LoQueSeEscribe['van']): readonly string[] =>
  van.flatMap((v) => {
    const [p] = lasEscritas([v]);
    if (p && presionQueNoEntra(p) === null) return esMuyAlta(p) ? [laPresion(p)] : [];
    const sola = { alta: SOLO_NUMEROS.test(v[0]) ? Number(v[0]) : 0, baja: 0 };
    return esMuyAlta(sola) && sola.alta <= 300 ? [`${sola.alta} de alta`] : [];
  });

export function Enfermeria({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const { enCasa } = useLoDeBe();
  const controles = losControles(hoy, enCasa);
  const [cual, setCual] = useState('hoy');
  const elegido = controles.find((c) => c.id === cual) ?? controles.at(-1)!;
  const casa = controles.flatMap((c) => (c.donde === 'En casa' && c.vale ? [{ cuando: c.cuando, vale: c.vale }] : []));
  const [primera, ultima] = [casa[0], casa.at(-1)];
  const enElConsultorio = hoy.control?.presion ?? CONSULTORIO;
  const contra = ultima ? consultorioYCasa({ consultorio: enElConsultorio, casa: ultima.vale }) : null;
  const escritas = hoy.control ? [] : loMuyAltoEscrito(hoy.escribe.van);
  const muyAltas = [...lasMuyAltas(hoy).map(laPresion), ...escritas];
  const alEscribir = cual === 'hoy' && escritas.length > 0;
  const avisados = hoy.avisos.filter((a) => a.urgente && a.de === 'enfermeria');
  const alerta = muyAltas.length || avisados.length ? <EsMuyAlta cuales={muyAltas} brazo={(hoy.control ?? hoy.escribe).brazo} avisados={avisados} alEscribir={alEscribir} /> : null;
  const pesos = serieDe(historia, 'peso');
  const peso = hoy.control?.peso ?? null;
  const espera = sinMirar(historia, 'creatinina');
  const tuyo = DATOS.filter((d) => (d.id === 'creatinina' && espera) || d.id === 'alergia' || d.id === 'ibuprofeno').flatMap((d) => {
    const v = queVe(YO.quien, d, HOY);
    return v.nivel === 'todo' || v.nivel === 'su-parte' ? [{ id: d.id, ...v }] : [];
  });
  const laPreparan = losQueLaPreparan(historia, hoy);
  const lasMias = laPreparan.find((a) => a.id === 'enfermeria')!;
  const consentimiento = unaDeEllas(laPreparan, 'consentimiento');
  const faltan = faltanDe(lasMias);
  return (
    <Mesa
      quien={YO}
      alVolver={alVolver}
      dice={muyAltas.length ? `Hoy le dio ${enLista(muyAltas)}: es muy alta. ${avisados.length ? `Ya le avisaste a ${enLista(avisados.map((a) => profesional(a.para).nombre))}.` : 'Se avisa hoy.'}` : hoy.control ? `Hoy, ${laPresion(hoy.control.presion)}. ${primera && ultima ? `En casa venía de ${laPresion(primera.vale)} a ${laPresion(ultima.vale)}` : `En el consultorio, ${laPresion(CONSULTORIO)} el ${cuando(CONSULTORIO.fecha)}`}.` : `${primera && ultima ? `En casa pasó de ${laPresion(primera.vale)} a ${laPresion(ultima.vale)} en ${enAniosYMeses(primera.cuando, ultima.cuando)}` : `En el consultorio dio ${laPresion(CONSULTORIO)} el ${cuando(CONSULTORIO.fecha)}`}. Hoy falta tomarla.`}
      dibujo={<LaPresion controles={controles} cual={cual} alElegir={setCual} seEscribe={!hoy.control && hoy.escribe.van.flat().some(Boolean)} />}
      costado={
        <>
          {alEscribir ? null : alerta}
          {elegido.id === 'hoy' ? <TomarLaPresion alerta={alEscribir ? alerta : null} pesoDeAntes={pesos.at(-1)!} /> : <UnControl c={elegido} semana={enCasa.find((s) => s.desde === elegido.id)} />}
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
      <Bloque titulo={`Antes de la operación, en ${-diasDesde(LA_OPERACION)} días`} cuidado="La lista es la de verificación del Ministerio de Salud. Cada centro le suma su protocolo." fuentes={fuentesDeAreas('quirofanoConsentimiento')}>
        <p>{cuantasSonTuyas(laPreparan, 'enfermeria')}</p>
        <ul className="be-preguntas">
          <li data-ya="">
            Hombro derecho, el {cuando(LA_OPERACION)}
            <small>Lo anotó Traumatología</small>
          </li>
          {[...lasMias.tiene, consentimiento].map((a) => (
            <li key={a.id} data-ya={a.esta ? '' : undefined}>
              <button type="button" aria-pressed={a.esta} onClick={() => tenerListo(a.id, !a.esta)}>
                {a.que}
                <small>{a.esta ? 'Listo, de hoy' : a === consentimiento ? `${a.dice} Lo trae Traumatología` : a.dice}</small>
              </button>
            </li>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Ese mismo día" fuentes={fuentesDeAreas('quirofanoAlergias', 'quirofanoUnias')}>
        <ul className="be-mesa__alarmas be-hilos__preguntas">
          {ESE_DIA.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Bloque>
      <Bloque titulo="Sus cuentas, ya cargadas" cuidado={contra?.ok ? contra.noDice : undefined} fuentes={contra?.ok ? fuentesDe(...contra.fuentes) : undefined}>
        <dl className="be-datos">
          <div>
            <dt>Peso</dt>
            <dd>
              {peso === null ? escrito('peso', pesos.at(-1)!) : numero(peso)} kg
              <small>
                {peso === null ? '' : `${conSigno(peso - pesos.at(-1)!.valor, 1)} kg desde el ${cuando(pesos.at(-1)!.fecha)}. `}
                {conSigno((peso ?? pesos.at(-1)!.valor) - pesos[0].valor, 1)} kg en {enAniosYMeses(pesos[0].fecha, peso === null ? pesos.at(-1)!.fecha : HOY)}. Ningún papel dice con qué balanza
              </small>
            </dd>
          </div>
          {contra && ultima ? (
            <div>
              <dt>Dónde está alta</dt>
              <dd>
                {contra.ok ? { 'en-los-dos': 'En los dos lados', 'solo-en-el-consultorio': 'Solo en el consultorio', 'solo-en-casa': 'Solo en casa', 'en-ninguno': 'En ninguno' }[contra.donde] : contra.motivo}
                <small>
                  Consultorio, {laPresion(enElConsultorio)}, {hoy.control ? 'hoy' : `el ${cuando(CONSULTORIO.fecha)}`}. Casa, {laPresion(ultima.vale)}, la semana del {cuando(ultima.cuando)}
                </small>
              </dd>
            </div>
          ) : null}
        </dl>
      </Bloque>
      <Bloque titulo="Lo que le pasa al siguiente">
        <Dejar
          aviso={{
            id: 'enfermeria-turno',
            de: 'enfermeria',
            para: 'enfermeria',
            dice: `${hoy.control ? `Presión de hoy, ${laPresion(hoy.control.presion)}, en el brazo ${hoy.control.brazo}.${muyAltas.length ? ` Le dio ${enLista(muyAltas)}, muy alta.` : ''}` : 'La presión de hoy queda sin tomar.'} ${faltan.length ? `Para la operación, a Enfermería le falta ${enLista(faltan.map((f) => f.que.toLowerCase()))}.` : 'Para la operación, lo de Enfermería ya está.'}${consentimiento.esta ? '' : ' El consentimiento, de Traumatología, todavía no está cargado.'}`,
          }}
          texto="Dejárselo al turno siguiente"
        />
        {primera && ultima ? <Dejar aviso={{ id: 'enfermeria-presion', de: 'enfermeria', para: 'cardiologia', dice: `En casa la presión pasó de ${laPresion(primera.vale)} el ${cuando(primera.cuando)} a ${laPresion(ultima.vale)} el ${cuando(ultima.cuando)}.${hoy.control ? ` Hoy, ${laPresion(hoy.control.presion)}.` : ''}` }} texto="Dejárselo a Cardiología" /> : null}
        {espera ? <Dejar aviso={{ id: 'enfermeria-analisis', de: 'enfermeria', para: 'clinica', dice: 'Hay un análisis del 24 de noviembre que tenés que ver.' }} texto="Dejárselo a Clínica médica" /> : null}
      </Bloque>
    </Mesa>
  );
}

function LaPresion({ controles, cual, alElegir, seEscribe }: { controles: readonly Control[]; cual: string; alElegir: (id: string) => void; seEscribe: boolean }) {
  const alto = laEscala(controles);
  return (
    <>
      <div className="be-controles" style={conVariables({ '--cuantos': controles.length })}>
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
                <em>{seEscribe ? 'Sin guardar' : 'Falta'}</em>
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
        <span data-como="corte">
          El corte: {controles.some((c) => c.donde === 'En casa') ? `${laPresion(CORTE_EN_CASA)} en casa, ` : ''}
          {laPresion(CORTE_ACA)} en el consultorio
        </span>
        <span data-como="lleno">Anotado</span>
        <span data-como="no-dice">No lo dice ningún papel</span>
      </p>
    </>
  );
}

function UnControl({ c, semana }: { c: Control; semana?: Tanda }) {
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

/** A quién se le avisa, en este orden. */
const A_QUIEN = ['cardiologia', 'clinica'] as const;
/** Qué hacer con una toma muy alta y a quién avisarle. Si después se corrigió, queda cómo retirar lo que ya se avisó. */
function EsMuyAlta({ cuales, brazo, avisados, alEscribir }: { cuales: readonly string[]; brazo: LoQueSeEscribe['brazo']; avisados: readonly Aviso[]; alEscribir: boolean }) {
  // Al escribirla en un teléfono puede quedar abajo de lo que se ve: se corre hasta que se vea.
  const caja = useRef<HTMLElement>(null);
  useEffect(() => void (alEscribir && caja.current?.scrollIntoView({ block: 'nearest' })), [alEscribir]);
  const dice = `Hoy la presión le dio ${enLista(cuales)}${brazo ? `, en el brazo ${brazo}` : ''}. Es muy alta: hay que verla hoy, no espera al turno.`;
  return (
    <section ref={caja} className="be-mesa__urgente" aria-label="Presión muy alta">
      {cuales.length ? (
        <>
          <div role="alert">
            <p>
              <Icono nombre="aviso" tamano={18} /> <strong>
                {enLista(cuales)} {cuales.length > 1 ? 'son muy altas' : 'es muy alta'}.
              </strong>
            </p>
            <p>{SI_ES_MUY_ALTA}</p>
          </div>
          {A_QUIEN.map((para) => (
            <Dejar key={para} yaSeLee aviso={{ id: `enfermeria-muy-alta-${para}`, de: 'enfermeria', para, dice, urgente: true }} texto={`Avisarle ahora a ${profesional(para).nombre}`} />
          ))}
          <Fuentes fuentes={fuentesDe('hta26Urgente', 'hta26Sintomas')} />
        </>
      ) : (
        <>
          <p>
            <strong>Avisaste de una presión muy alta que ya no está anotada.</strong>
          </p>
          {avisados.map((a) => (
            <Dejar key={a.id} aviso={a} texto="" />
          ))}
        </>
      )}
    </section>
  );
}

function TomarLaPresion({ alerta, pesoDeAntes }: { alerta: ReactNode; pesoDeAntes: { readonly fecha: string; readonly valor: number } }) {
  const { control, antes, escribe } = useLoDeHoy();
  const { van, como, brazo, peso } = escribe;
  const [error, setError] = useState<string | null>(null);
  const tomas = lasEscritas(van);
  const cuenta = tomaDeHoy(tomas);
  const otra = cuenta.ok && cuenta.faltaOtra;
  const kilos = peso.trim() ? Number(peso.trim().replace(',', '.')) : null;
  const contraElDeAntes = (n: number) => `${conSigno(n - pesoDeAntes.valor, 1) || 'Igual,'} kg contra los ${numero(pesoDeAntes.valor)} del ${cuando(pesoDeAntes.fecha)}`;
  if (control)
    return (
      <section className="be-mesa__elegido" aria-live="polite">
        <h3>La toma de hoy</h3>
        <p>
          <strong>{laPresion(control.presion)}</strong>, promedio de {control.tomas.length} tomas en el brazo {control.brazo}: {enLista(control.tomas.map(laPresion))}.
        </p>
        {antes.length ? <p>Antes, también hoy: {enLista(antes.map(laPresion))}.</p> : null}
        <p>{COMO_SE_TOMA.filter((x) => control.como.includes(x.id)).map((x) => x.dice).join('. ') || 'No se anotó cómo estaba sentada'}.</p>
        {control.peso === null ? null : (
          <p>
            Peso, <strong>{numero(control.peso)} kg</strong>: {contraElDeAntes(control.peso)}.
          </p>
        )}
        <div className="be-mesa__acciones">
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={tomarlaDeNuevo}>
            Tomarla de nuevo
          </button>
          <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={corregirElControl}>
            Corregir lo escrito
          </button>
        </div>
      </section>
    );
  const poner = (i: number, j: 0 | 1, v: string) => {
    setError(null);
    escribirElControl({ van: van.map((t, k) => (k === i ? (j ? [t[0], v.trim()] : [v.trim(), t[1]]) : t)) });
  };
  const seEntiende = kilos === null || (kilos >= 20 && kilos <= 350);
  const guardar = () => {
    if (cuenta.ok && !otra && !brazo) return setError('Falta decir en qué brazo.');
    if (!seEntiende) return setError('Ese peso no se entiende.');
    setError(guardarElControl({ tomas, brazo: brazo!, como, peso: kilos }));
  };
  const filas = otra || van[2].some(Boolean) ? 3 : 2;
  return (
    <section className="be-mesa__elegido be-tomarla">
      <h3>Tomarle la presión a {NOMBRE_DE_ELLA}</h3>
      {COMO_SE_TOMA.slice(0, 3).map((x) => (
        <Casilla key={x.id} marcada={como.includes(x.id)} alCambiar={(va) => escribirElControl({ como: va ? [...como, x.id] : como.filter((y) => y !== x.id) })}>
          {x.dice}
        </Casilla>
      ))}
      <p className="be-tomarla__brazo" aria-hidden="true">
        En qué brazo
      </p>
      <Segmento etiqueta="En qué brazo" valor={brazo} opciones={[{ valor: 'derecho', texto: 'Derecho' }, { valor: 'izquierdo', texto: 'Izquierdo' }]} alElegir={(v) => escribirElControl({ brazo: v })} />
      <div className="be-tomarla__tomas">
        {van.slice(0, filas).map((t, i) => (
          <fieldset key={i}>
            <legend>{['Primera', 'Segunda', 'Tercera'][i]}</legend>
            <Campo etiqueta="Alta" soloCifras maximo={3} valor={t[0]} alCambiar={(v) => poner(i, 0, v)} />
            <Campo etiqueta="Baja" soloCifras maximo={3} valor={t[1]} alCambiar={(v) => poner(i, 1, v)} />
          </fieldset>
        ))}
      </div>
      {alerta}
      {antes.length ? <p>Antes, también hoy: {enLista(antes.map(laPresion))}.</p> : null}
      {otra && !error ? <p role="status">Las dos dieron distinto: la guía pide una tercera.</p> : null}
      <Campo etiqueta="Peso" opcional unidad="kg" maximo={6} valor={peso} ayuda={kilos !== null && seEntiende ? `${contraElDeAntes(kilos)}.` : null} alCambiar={(v) => { setError(null); escribirElControl({ peso: v }); }} />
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
