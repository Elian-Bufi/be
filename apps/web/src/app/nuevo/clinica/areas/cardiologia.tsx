'use client';

/**
 * La mesa de Cardiología.
 * Lo que se pregunta al abrir: ¿con qué dije que podía operarse, y qué me faltó mirar?
 * Lo contesta el circuito: el corazón, las arterias y los riñones adentro del aro, con cada estudio en su lugar. Lleno, lo que nombró
 * la consulta del 3 de diciembre o se miró hoy; punteado, lo que todavía no.
 * - Qué nombró lo lee del papel de esa consulta: acá no se decide.
 * - «Lo miré» entra en la historia como un hecho. No dice que esté bien: dice quién lo vio y cuándo.
 */
import { cambioReal, conComa, crucesDeRemedios, FRASES, qtCorregido, serieDe, vigentes, type IdDeFrase } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { Ventana } from '../../piezas/ventana';
import { useMedida } from '../../piezas/usar-medida';
import { PERSONA, VIENE } from '../caso';
import { Papel } from '../historia';
import { cuando, escrito, filtradoDe, fuentesDe, NOMBRE_DEL_AREA, pasoMasDeUnAnio, VALORES, type EnElCuerpo } from '../lectura';
import { conSigno, fuentesDeAreas, ultimoDe } from './lectura-areas';
import { Lienzo } from './lienzo';
import { avisar, firmarUnaFrase, historiaDeHoy, loMiroHoy, mirarUnResultado, retirarElAviso, useLoDeHoy, type LoDeHoy, type ValorQueSeMiraHoy } from './memoria';
import { arco, Bloque, Dejar, enElAro, LoQueLeDejaronHoy, marcasDelAro, Mesa } from './mesa';
import { profesional, SISTEMAS } from './sistemas';

const CORAZON = ['corazon_d', 'corazon_i'];
const ARTERIAS = SISTEMAS.find((s) => s.id === 'corazon')!.luz;
const FONDO = ['corazon_d', 'corazon_i', 'aorta', 'rinones'];
const mira = (luz: readonly string[], dicho: string): EnElCuerpo => ({ luz, loza: FONDO, foco: ['corazon_d', 'rinones'], alto: 0.62, dicho });

export interface Estacion {
  readonly id: string;
  readonly nombre: string;
  /** Cómo la tendría que nombrar el papel. */
  readonly palabra: string;
  /** Dónde va en el aro, en grados. */
  readonly grados: number;
  readonly vale: string;
  readonly fecha: string | null;
  readonly mira: EnElCuerpo;
  readonly de: readonly string[];
  readonly valor?: ValorQueSeMiraHoy;
}
export const LA_CONSULTA = 'antes-de-operar';
export function lasEstaciones(historia: ReturnType<typeof historiaDeHoy>): readonly Estacion[] {
  const analisis = (valor: ValorQueSeMiraHoy, grados: number, donde: EnElCuerpo): Estacion => {
    const u = ultimoDe(historia, valor);
    return { id: valor, valor, nombre: VALORES[valor].nombre, palabra: VALORES[valor].nombre, grados, vale: `${escrito(valor, u)} ${VALORES[valor].unidad}`, fecha: u.fecha, mira: donde, de: serieDe(historia, valor).map((p) => p.hecho.id).slice(-2).reverse() };
  };
  return [
    { id: 'electro', nombre: 'Electro\u00adcardio\u00adgrama', palabra: 'electrocardiograma', grados: 33, vale: 'Sin alteraciones', fecha: '2026-11-26', mira: mira(CORAZON, 'el corazón'), de: ['electro'] },
    { id: 'ecocardio', nombre: 'Eco\u00adcardio\u00adgrama', palabra: 'ecocardiograma', grados: 72, vale: 'De mayo de 2025', fecha: '2025-05-20', mira: mira(CORAZON, 'el corazón'), de: ['ecocardio'] },
    { id: 'losartan', nombre: 'Losartán', palabra: 'losartán', grados: 110, vale: '50 mg por día', fecha: '2019-04-02', mira: mira(ARTERIAS, 'el corazón y las arterias'), de: ['hta', LA_CONSULTA] },
    // No señala el riñón: ponerlo ahí sería decir qué dañó.
    { id: 'ibuprofeno', nombre: 'Ibuprofeno', palabra: 'ibuprofeno', grados: 213, vale: 'Los días de dolor', fecha: '2026-03-02', mira: mira([], 'nada: un remedio no señala un lugar'), de: ['kine-2', 'guardia'] },
    analisis('potasio', 250, mira([...CORAZON, 'rinones'], 'el corazón y los riñones')),
    analisis('creatinina', 288, mira(['rinones'], 'los riñones')),
    analisis('hemoglobina', 327, mira(ARTERIAS, 'el corazón y las arterias')),
  ];
}
/** La nombró la consulta, la miró hoy o se la dejó a quien le toca. */
export function comoEsta(e: Estacion, texto: string, hoy: LoDeHoy): 'nombrada' | 'hoy' | 'falta' {
  if (texto.toLowerCase().includes(e.palabra.toLowerCase())) return 'nombrada';
  return (e.valor && loMiroHoy(hoy, e.valor)) || (e.id === 'ibuprofeno' && hoy.avisos.some((a) => a.id === DEL_IBUPROFENO.id)) ? 'hoy' : 'falta';
}
export const DEL_IBUPROFENO = { id: 'cardiologia-ibuprofeno', de: 'cardiologia', para: 'clinica', dice: 'Toma ibuprofeno los días de dolor, junto con el losartán. Revisar la lista de lo que toma antes de la operación.' } as const;
const DEL_RINON = { id: 'cardiologia-creatinina', de: 'cardiologia', para: 'anestesia', dice: 'Los análisis del 24 de noviembre llegaron después de pedir la operación: creatinina 1,24 y hemoglobina 11,7, las dos fuera de su rango.' } as const;
const NUMERO = ['Ninguna', 'Una', 'Dos', 'Tres', 'Cuatro', 'Cinco'];

export function Cardiologia({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const estaciones = useMemo(() => lasEstaciones(historia), [historia]);
  const [cual, setCual] = useState('creatinina');
  const [papel, setPapel] = useState<Estacion | null>(null);
  const consulta = vigentes(historia).find((h) => h.id === LA_CONSULTA)!;
  const texto = consulta.texto ?? '';
  const nuevos = vigentes(historia).filter((h) => h.fecha > consulta.fecha && h.clase !== 'anotacion');
  const faltan = estaciones.filter((e) => comoEsta(e, texto, hoy) === 'falta');
  const elegida = estaciones.find((e) => e.id === cual)!;
  return (
    <>
      <Mesa
        quien={profesional('cardiologia')}
        alVolver={alVolver}
        dice={faltan.length ? `El ${cuando(consulta.fecha)} dijo que puede operarse. ${NUMERO[faltan.length]} ${faltan.length === 1 ? 'cosa quedó' : 'cosas quedaron'} sin nombrar.` : 'Ya no queda nada sin mirar antes de la operación.'}
        dibujo={<Circuito estaciones={estaciones} como={(e) => comoEsta(e, texto, hoy)} elegida={elegida} alElegir={setCual} />}
        costado={
          <>
            <UnaEstacion e={elegida} como={comoEsta(elegida, texto, hoy)} historia={historia} alAbrir={() => setPapel(elegida)} />
            <Bloque titulo="Para hoy">
              <ul className="be-mesa__lista">
                <LoQueLeDejaronHoy para="cardiologia" />
                {nuevos.length ? null : (
                  <li>
                    <strong>Desde esa consulta no llegó nada nuevo.</strong> Los análisis del 24 de noviembre ya estaban.
                  </li>
                )}
                <li>
                  <strong>Traumatología la opera el 11 feb.</strong> Antes la ve Anestesia, el {cuando(VIENE[0].fecha)}.
                </li>
                <li>
                  <strong>Anotó levotiroxina 50 µg.</strong> Endocrinología la había pasado a 75 en junio.
                </li>
                <li>
                  <strong>Albúmina en orina:</strong> no hay ninguna cargada.
                </li>
              </ul>
            </Bloque>
          </>
        }
      >
        <Cuentas historia={historia} />
        <Bloque titulo="La presión y el electro, de cerca">
          <p>La presión en casa, día por día, y el electrocardiograma explicado onda por onda.</p>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => cambiarLaDireccion('/nuevo/clinica?ver=seguimiento', { agregarAlHistorial: true })}>
            Abrir el seguimiento
            <Icono nombre="derecha" tamano={18} />
          </button>
        </Bloque>
        <Bloque titulo="A la guardia, sin esperar" cuidado="La guía pide evaluarla en una guardia más allá del número de la presión." fuentes={fuentesDeAreas('htaPecho')}>
          <ul className="be-mesa__alarmas">
            <li>Dolor en el pecho o falta de aire</li>
            <li>Dolor de cabeza fuerte o cambios en la vista</li>
            <li>Confusión, o un lado del cuerpo que no responde</li>
          </ul>
        </Bloque>
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={DEL_RINON} texto="Dejárselo a Anestesia" />
          <Firmar frase="avisarMareo" para="Le llega a Entrenamiento y a Kinesiología" />
          <Firmar frase="suplementos" para="Le llega a Nutrición" />
          <p className="be-nota">Al gimnasio y a la mesa les llega la frase y el nombre de quien firma. Nunca el motivo.</p>
        </Bloque>
      </Mesa>
      {papel ? (
        <Ventana ancho="cajon" titulo={papel.nombre} bajada="De dónde sale" queMuestra={papel.nombre} alCerrar={() => setPapel(null)}>
          {papel.de.map((id) => (
            <Papel key={id} historia={historia} id={id} />
          ))}
        </Ventana>
      ) : null}
    </>
  );
}

function Firmar({ frase, para }: { frase: IdDeFrase; para: string }) {
  const va = useLoDeHoy().frases.includes(frase);
  return (
    <div className="be-mesa__dejar">
      <p>
        «{FRASES[frase].dice}» <small>{para}</small>
      </p>
      <button type="button" className={`be-boton be-boton--compacto ${va ? 'be-boton--quieto' : 'be-boton--secundario'}`} aria-pressed={va} onClick={() => firmarUnaFrase(frase, !va)}>
        {va ? <Icono nombre="tilde" tamano={18} /> : null}
        {va ? 'Firmada' : 'Firmar'}
      </button>
    </div>
  );
}

const ESTADO = { nombrada: 'La nombró en su consulta', hoy: 'Lo miró hoy', falta: 'Sin nombrar' } as const;
function Circuito({ estaciones, como, elegida, alElegir }: { estaciones: readonly Estacion[]; como: (e: Estacion) => keyof typeof ESTADO; elegida: Estacion; alElegir: (id: string) => void }) {
  const [ref, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const conNombres = w >= rem * 31;
  const r = Math.max(0, Math.min(h / 2 - 14, conNombres ? w / 2 - rem * 9.5 : w / 2 - 14));
  const [cx, cy] = [w / 2, h / 2];
  const ANCHO_DEL_TRAMO = 16;
  return (
    <div className="be-circuito">
      <div ref={ref} className="be-circuito__aro" data-nombres={conNombres ? '' : undefined}>
        <div className="be-circuito__cuerpo" style={{ width: r * 1.84, height: r * 1.84 }}>
          <Lienzo mira={elegida.mira} dicho={`El corazón, las arterias y los riñones. Encendido: ${elegida.mira.dicho}.`} />
        </div>
        {r > 0 ? (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            <circle className="be-aro__fino" cx={cx} cy={cy} r={r} />
            <path className="be-aro__fino" d={marcasDelAro(cx, cy, r)} />
            {estaciones.map((e) => {
              const [x, y] = enElAro(cx, cy, r, e.grados);
              return (
                <g key={e.id} data-como={como(e)} data-elegida={e === elegida ? '' : undefined}>
                  <path className="be-circuito__tramo" d={arco(cx, cy, r, e.grados - ANCHO_DEL_TRAMO, e.grados + ANCHO_DEL_TRAMO)} />
                  <circle className="be-circuito__punto" cx={x} cy={y} r={e === elegida ? 8 : 5.5} />
                </g>
              );
            })}
          </svg>
        ) : null}
        {conNombres ? estaciones.map((e) => <Boton key={e.id} e={e} como={como(e)} elegida={e === elegida} alElegir={alElegir} en={enElAro(cx, cy, r, e.grados)} />) : null}
      </div>
      {conNombres ? null : (
        <div className="be-circuito__nombres">
          {estaciones.map((e) => (
            <Boton key={e.id} e={e} como={como(e)} elegida={e === elegida} alElegir={alElegir} />
          ))}
        </div>
      )}
      <p className="be-mesa__leyenda">
        <span data-como="nombrada">Nombrado o mirado</span>
        <span data-como="falta">Sin nombrar</span>
      </p>
    </div>
  );
}
function Boton({ e, como, elegida, alElegir, en }: { e: Estacion; como: keyof typeof ESTADO; elegida: boolean; alElegir: (id: string) => void; en?: readonly [number, number] }) {
  return (
    <button type="button" className="be-circuito__estacion" data-como={como} data-lado={e.grados < 180 ? 'derecha' : 'izquierda'} data-alto={Math.cos((e.grados * Math.PI) / 180) > 0.7 ? 'arriba' : Math.cos((e.grados * Math.PI) / 180) < -0.7 ? 'abajo' : undefined} aria-pressed={elegida} style={en ? { left: en[0], top: en[1] } : undefined} onClick={() => alElegir(e.id)}>
      <strong>{e.nombre}</strong>
      <span>{e.vale}</span>
      <span className="visualmente-oculto">. {ESTADO[como]}</span>
    </button>
  );
}

/** Lo que cambió contra el análisis que pidió ella misma, en mayo de 2025. */
const EL_SUYO = 'l4';
function UnaEstacion({ e, como, historia, alAbrir }: { e: Estacion; como: keyof typeof ESTADO; historia: ReturnType<typeof historiaDeHoy>; alAbrir: () => void }) {
  const serie = e.valor ? serieDe(historia, e.valor) : [];
  const [antes, ahora] = [serie.find((p) => p.hecho.id === EL_SUYO), serie.at(-1)];
  const c = e.valor && antes && ahora ? cambioReal({ analisis: e.valor, antes, ahora }) : null;
  const cruce = e.id === 'ibuprofeno' || e.id === 'losartan' ? crucesDeRemedios(['Losartán', 'Ibuprofeno']) : null;
  const quien = loMiroHoy(useLoDeHoy(), e.id);
  const filtrado = e.valor === 'creatinina' && ahora ? filtradoDe(ahora) : null;
  return (
    <section className="be-mesa__elegido" aria-live="polite">
      <p className="be-mesa__numero">
        <span>{e.nombre}</span>
        <strong>{e.vale}</strong>
        {e.fecha ? (
          <small>
            {e.id === 'losartan' || e.id === 'ibuprofeno' ? 'Desde el ' : 'Del '}
            {cuando(e.fecha)}
            {e.id === 'ecocardio' && pasoMasDeUnAnio(e.fecha) ? <em>Más de un año</em> : null}
          </small>
        ) : null}
      </p>
      {antes && ahora && e.valor ? (
        <p>
          En su análisis de mayo de 2025 era {escrito(e.valor, antes)}
          {c?.ok ? `: cambió ${conSigno(c.cambio, 1)} por ciento, ${c.esMasDeLoQueVariaSolo ? 'más de' : 'dentro de'} lo que este análisis se mueve solo.` : '.'}
          {filtrado ? ` Filtrado estimado: ${filtrado.texto}.` : ''}
        </p>
      ) : null}
      {cruce?.ok ? (
        <p>
          Los dos juntos: {cruce.cruces[0].cruce.pasa.charAt(0).toLowerCase()}
          {cruce.cruces[0].cruce.pasa.slice(1)}
        </p>
      ) : null}
      {e.id === 'electro' || e.id === 'ecocardio' ? <p>{historia.find((h) => h.id === e.id)?.texto}</p> : null}
      <div className="be-mesa__acciones">
        {e.valor && quien && quien !== 'cardiologia' ? <p>Lo miró {NOMBRE_DEL_AREA[quien]} hoy.</p> : null}
        {e.valor && como !== 'nombrada' && (!quien || quien === 'cardiologia') ? (
          <button type="button" className={`be-boton be-boton--compacto ${como === 'hoy' ? 'be-boton--quieto' : ''}`} aria-pressed={como === 'hoy'} onClick={() => mirarUnResultado(e.valor!, como !== 'hoy')}>
            <Icono nombre="tilde" tamano={18} />
            {como === 'hoy' ? 'Mirado hoy' : 'Lo miré'}
          </button>
        ) : null}
        {e.id === 'ibuprofeno' ? (
          <button type="button" className={`be-boton be-boton--compacto ${como === 'hoy' ? 'be-boton--quieto' : ''}`} aria-pressed={como === 'hoy'} onClick={() => (como === 'hoy' ? retirarElAviso(DEL_IBUPROFENO.id) : avisar(DEL_IBUPROFENO))}>
            {como === 'hoy' ? 'Ya lo tiene Clínica médica' : 'Dejárselo a Clínica médica'}
          </button>
        ) : null}
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={alAbrir}>
          Ver el papel
        </button>
      </div>
    </section>
  );
}

function Cuentas({ historia }: { historia: ReturnType<typeof historiaDeHoy> }) {
  const qt = qtCorregido({ qt: 390, latidos: 72, sexo: PERSONA.sexo });
  const creatinina = ultimoDe(historia, 'creatinina');
  const f = filtradoDe(creatinina);
  return (
    <Bloque
      titulo="Sus cuentas, ya cargadas"
      cuidado={[qt.ok ? `QT: ${qt.noDice}` : '', f ? `Filtrado: ${f.noDice}` : '', 'Albúmina en orina: la guía la repite cada 1 a 3 años, y una vez al año si hay daño en un órgano.'].filter(Boolean).join(' ')}
      fuentes={[...(qt.ok ? fuentesDe(...qt.fuentes) : []), ...(f?.fuentes ?? []), ...fuentesDeAreas('htaOrina')]}
    >
      <dl className="be-datos">
        <div>
          <dt>QT corregido, del 26 nov</dt>
          <dd>
            {qt.ok ? `${qt.fridericia} ms` : qt.motivo}
            {qt.ok ? <small>Con Bazett, {qt.bazett}. {qt.lugar === 'dentro' ? 'Dentro de lo habitual' : 'Fuera de lo habitual'}</small> : null}
          </dd>
        </div>
        <div>
          <dt>Filtrado, del {cuando(creatinina.fecha)}</dt>
          <dd>
            {f ? f.texto : 'Falta un dato'}
            <small>ml/min/1,73 m², con creatinina {conComa(creatinina.valor, 2)}</small>
          </dd>
        </div>
      </dl>
    </Bloque>
  );
}
