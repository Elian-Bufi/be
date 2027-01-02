'use client';

/**
 * La mesa de Traumatología.
 * Lo que se pregunta al abrir: ¿qué vio cada estudio del hombro, y qué falta para el día de la operación?
 * Lo contesta un solo hombro mirado con tres aparatos: la radiografía enciende los huesos; la ecografía, un tendón; la resonancia, los
 * cuatro. La rotura va encima, en su lugar y a la escala del cuerpo, con las medidas del informe y nada más.
 * - No dice si operar ni cómo: eso lo decide quien la opera. Tampoco clasifica la rotura.
 * - La ecografía y la resonancia no se restan: son dos métodos distintos.
 */
import { FRASES } from '@be/domain/dist/clinica';
import { useCallback, useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { Segmento } from '../../piezas/segmento';
import { useMedida } from '../../piezas/usar-medida';
import { Ventana } from '../../piezas/ventana';
import { DEL_HOMBRO } from '../caso';
import type { CuerpoVivo } from '../cuerpo';
import { Papel } from '../historia';
import { cuando } from '../lectura';
import { cuantasSonTuyas, LA_OPERACION, losQueLaPreparan, unaDeEllas, type EnLaMano } from './antes-de-operar';
import { BRAZO_MEDIDO, EL_OTRO_BRAZO } from './caso-areas';
import { diasDesde, enAniosYMeses, fuentesDeAreas, lasFrasesDe, sinMirar } from './lectura-areas';
import { dondeSeVe, Lienzo, type LoQueSeVe } from './lienzo';
import { historiaDeHoy, loMiroHoy, mirarUnResultado, useLoDeHoy, type ValorQueSeMiraHoy } from './memoria';
import { Bloque, Dejar, Firmas, Frases, LoQueLeDejaronHoy, Mesa } from './mesa';
import { profesional } from './sistemas';

const HUESOS = ['h_humero-', 'h_escapula-', 'h_clavicula-'];
const TENDONES = ['m_supraes-', 'm_infraes-', 'm_subesc-', 'm_redmenor-'];
/** De atrás y de arriba: el único lado desde el que se ve la punta del tendón. Los tres estudios, desde el mismo lugar. */
const VISTA = { foco: ['m_supraes-'], alto: 0.185, giro: -2.75, arriba: 0.62 };
export const ESTUDIOS = [
  { id: 'rx', nombre: 'Radiografía', dice: 'La radiografía muestra los huesos: no hay ninguno roto.', luz: HUESOS, loza: ['h_costillas'], mm: null, corrida: null },
  { id: 'eco-hombro', nombre: 'Ecografía', dice: 'La ecografía muestra un tendón: está cortado.', luz: ['m_supraes-'], loza: [...HUESOS, 'h_costillas'], mm: DEL_HOMBRO[0].mm, corrida: DEL_HOMBRO[0].corrida },
  { id: 'resonancia', nombre: 'Resonancia', dice: 'La resonancia muestra los cuatro tendones: uno está cortado y se corrió hacia adentro.', luz: TENDONES, loza: [...HUESOS, 'h_costillas'], mm: DEL_HOMBRO[1].mm, corrida: DEL_HOMBRO[1].corrida },
] as const;
type IdDeEstudio = (typeof ESTUDIOS)[number]['id'];
/** Los tres valores del análisis que pidió esta mesa. */
const LOS_QUE_PIDIO: readonly ValorQueSeMiraHoy[] = ['creatinina', 'hemoglobina', 'potasio'];

export function Traumatologia({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const [cual, setCual] = useState<IdDeEstudio>('resonancia');
  const [papel, setPapel] = useState<LosPapeles | null>(null);
  const estudio = ESTUDIOS.find((e) => e.id === cual)!;
  const delGimnasio = useMemo(() => lasFrasesDe(profesional('entrenador').quien, hoy), [hoy]);
  const suyas = (l: typeof delGimnasio.puede) => l.filter((f) => !f.nueva);
  const medido = BRAZO_MEDIDO.at(-1)!;
  return (
    <>
      <Mesa
        quien={profesional('traumatologia')}
        alVolver={alVolver}
        dice={estudio.dice}
        dibujo={
          <>
            <Segmento etiqueta="El estudio" valor={cual} opciones={ESTUDIOS.map((e) => ({ valor: e.id, texto: e.nombre }))} alElegir={setCual} />
            <ElHombro estudio={estudio} />
          </>
        }
        costado={
          <>
            <ElCamino historia={historia} alAbrir={setPapel} />
            {hoy.avisos.some((a) => a.para === 'traumatologia') ? (
              <Bloque titulo="Para hoy">
                <ul className="be-mesa__lista">
                  <LoQueLeDejaronHoy para="traumatologia" />
                </ul>
              </Bloque>
            ) : null}
          </>
        }
      >
        <Bloque titulo="Lo que los informes no dicen" cuidado="No hay una clasificación de estas roturas que acepten todos: BE muestra las medidas y no le pone una categoría." fuentes={fuentesDeAreas('tendonGrasa', 'tendonSinAcuerdo', 'estudiosDelHombro')}>
          <ul className="be-mesa__lista">
            <li>
              <strong>Cuánta grasa hay en el músculo.</strong> La resonancia no lo nombra, y pesa en cómo puede andar el hombro después.
            </li>
            <li>
              <strong>Si creció.</strong> {DEL_HOMBRO[0].mm} y {DEL_HOMBRO[1].mm} mm son de dos métodos distintos: no se restan.
            </li>
          </ul>
        </Bloque>
        <Bloque titulo="Cuánto pasó">
          <dl className="be-datos">
            <div>
              <dt>Desde la caída</dt>
              <dd>{enAniosYMeses('2026-03-02')}</dd>
            </div>
            <div>
              <dt>De la resonancia a la operación</dt>
              <dd>{enAniosYMeses(DEL_HOMBRO[1].fecha, LA_OPERACION)}</dd>
            </div>
            <div>
              <dt>Cuánto levanta el brazo</dt>
              <dd>
                {hoy.grados ?? medido.grados}°
                <small>{hoy.grados === null ? `Medido el ${cuando(medido.fecha)}` : 'Medido hoy'}. El otro, {EL_OTRO_BRAZO}°</small>
              </dd>
            </div>
          </dl>
        </Bloque>
        <Bloque titulo="Lo que firmaste para el gimnasio">
          <div className="be-mesa__par">
            <Frases titulo="Puede" frases={suyas(delGimnasio.puede)} />
            <Frases titulo="Todavía no" frases={suyas(delGimnasio.todaviaNo)} no />
          </div>
          <Firmas frases={suyas(delGimnasio.puede)} />
          <p>Vence el día antes de operarla. Para después, todavía no hay nada firmado.</p>
        </Bloque>
        <Bloque titulo="Cuándo avisar" fuentes={fuentesDeAreas('articulacion')}>
          <ul className="be-mesa__alarmas">
            <li>Fiebre, con el hombro hinchado y un dolor fuerte que empeora al moverlo</li>
            <li>{FRASES.avisarFuerza.dice}</li>
            <li>{FRASES.avisarDolor.dice}</li>
          </ul>
        </Bloque>
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={{ id: 'traumatologia-analisis', de: 'traumatologia', para: 'anestesia', dice: 'Los análisis de antes de operar son del 24 de noviembre: creatinina 1,24 y hemoglobina 11,7, las dos fuera de su rango. La consulta de Cardiología no los nombra.' }} texto="Dejárselo a Anestesia" />
          <Dejar aviso={{ id: 'traumatologia-ibuprofeno', de: 'traumatologia', para: 'clinica', dice: 'El ibuprofeno de la guardia era por 7 días y lo sigue tomando los días de dolor. Falta que una consulta lo revise con toda la lista.' }} texto="Dejárselo a Clínica médica" />
          <Dejar aviso={{ id: 'traumatologia-brazo', de: 'traumatologia', para: 'kinesiologia', dice: `Volver a medir el brazo antes de la operación: la última medida es del ${cuando(medido.fecha)}.` }} texto="Dejárselo a Kinesiología" />
        </Bloque>
      </Mesa>
      {papel ? (
        <Ventana ancho="cajon" titulo={papel.titulo} bajada="De dónde sale" queMuestra={papel.titulo} alCerrar={() => setPapel(null)}>
          {papel.ids.map((id) => (
            <Papel key={id} historia={historia} id={id} />
          ))}
        </Ventana>
      ) : null}
    </>
  );
}

interface LosPapeles {
  readonly titulo: string;
  readonly ids: readonly string[];
}
/** Lo suyo de la lista de antes de operar y, aparte, lo de otras áreas que quien opera espera ver. Lleno lo que está; vacío lo que falta. */
function ElCamino({ historia, alAbrir }: { historia: ReturnType<typeof historiaDeHoy>; alAbrir: (p: LosPapeles) => void }) {
  const hoy = useLoDeHoy();
  const van = losQueLaPreparan(historia, hoy);
  const suyos = LOS_QUE_PIDIO.filter((v) => loMiroHoy(hoy, v) === 'traumatologia');
  const mirar = (va: boolean) => LOS_QUE_PIDIO.filter((v) => !va || !loMiroHoy(hoy, v)).forEach((v) => mirarUnResultado(v, va, 'traumatologia'));
  const uno = (p: EnLaMano, que: string = p.que) => {
    const seMira = p.id === 'analisis' && (!p.esta || suyos.length > 0);
    return (
      <li key={p.id} data-esta={p.esta ? '' : undefined}>
        <strong>{que}</strong>
        <span>{seMira && suyos.length ? 'Los miraste hoy.' : p.dice}</span>
        {p.de ? (
          <span className="be-mesa__acciones">
            {seMira ? (
              <button type="button" className={`be-boton be-boton--compacto ${suyos.length ? 'be-boton--quieto' : ''}`} onClick={() => mirar(!suyos.length)}>
                {suyos.length ? null : <Icono nombre="tilde" tamano={18} />}
                {suyos.length ? 'Deshacer' : 'Los miré'}
              </button>
            ) : null}
            <button type="button" className={`be-boton be-boton--compacto ${seMira ? 'be-boton--secundario' : 'be-boton--quieto'}`} aria-haspopup="dialog" onClick={() => alAbrir({ ids: p.de!, titulo: que })}>
              Ver<span className="visualmente-oculto">: {que}</span>
            </button>
          </span>
        ) : null}
      </li>
    );
  };
  return (
    <Bloque titulo={`Faltan ${-diasDesde(LA_OPERACION)} días para la operación`} cuidado="La ley 26.529 pide que el consentimiento para una operación sea por escrito y firmado." fuentes={fuentesDeAreas('consentimiento')}>
      <p>{cuantasSonTuyas(van, 'traumatologia')}</p>
      <ol className="be-camino">{van.find((a) => a.id === 'traumatologia')!.tiene.map((p) => uno(p))}</ol>
      <h4>De otras áreas</h4>
      <ol className="be-camino">
        {uno(unaDeEllas(van, 'analisis'), 'Los análisis que pediste')}
        {uno(unaDeEllas(van, 'electro'))}
        {uno(unaDeEllas(van, 'consulta-cardiologia'), 'La consulta de Cardiología')}
        {uno(unaDeEllas(van, 'consulta-anestesia'), 'La consulta de Anestesia')}
        <li data-fin="">
          <strong>{cuando(LA_OPERACION)}</strong>
          <span>La operación. La lista entera está en la mesa de Cirugía.</span>
        </li>
      </ol>
    </Bloque>
  );
}

/** Dónde se agarra al hueso la punta del supraespinoso, desde el centro del músculo: se midió sobre la malla, en metros. */
const LA_PUNTA = [-0.0575, 0.0, 0.0085] as const;
/** Hacia dónde tira el músculo (de la punta a su raíz) y de adelante atrás, sobre el hueso. */
const ADENTRO = [0.985, 0.0, -0.17] as const;
const DE_LADO = [0.17, 0.0, 0.985] as const;
type Tres = readonly [number, number, number];
/** De metros en el cuerpo a metros en la pantalla, para esta vista. */
const seVe = ([x, y, z]: Tres): readonly [number, number] => {
  const [a, e] = [VISTA.giro, VISTA.arriba];
  return [x * Math.cos(a) - z * Math.sin(a), -(-x * Math.sin(a) * Math.sin(e) + y * Math.cos(e) - z * Math.cos(a) * Math.sin(e))];
};

function ElHombro({ estudio }: { estudio: (typeof ESTUDIOS)[number] }) {
  const [caja, { ancho, alto }] = useMedida<HTMLDivElement>(true);
  const mira = useMemo((): LoQueSeVe => ({ ...VISTA, luz: estudio.luz, loza: estudio.loza, dicho: estudio.dice }), [estudio]);
  const [l, setL] = useState<{ readonly x: number; readonly y: number; readonly m: number } | null>(null);
  const seguir = useCallback((c: CuerpoVivo) => {
    const d = dondeSeVe(c, 'm_supraes-');
    // `porMetro` sale del alto de la pieza sin la inclinación: a esta distancia es la misma medida para los tres ejes.
    if (Number.isFinite(d.x + d.y + d.porMetro)) setL((v) => (v && Math.abs(v.x - d.x) + Math.abs(v.y - d.y) + Math.abs(v.m - d.porMetro) < 0.5 ? v : { x: d.x, y: d.y, m: d.porMetro }));
  }, []);
  const en = (haciaAdentro: number, deLado: number): readonly [number, number] => {
    const p = [0, 1, 2].map((i) => LA_PUNTA[i] + (ADENTRO[i] * haciaAdentro + DE_LADO[i] * deLado) / 1000) as unknown as Tres;
    const [x, y] = seVe(p);
    return [l!.x + x * l!.m, l!.y + y * l!.m];
  };
  const q = ([x, y]: readonly [number, number]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const mitad = (estudio.mm ?? 0) / 2;
  const fondo = estudio.corrida ?? 0;
  return (
    <div ref={caja} className="be-hombro">
      <Lienzo mira={mira} fijo alDibujar={seguir} dicho={`El hombro derecho, de atrás y de arriba. ${estudio.dice}`} />
      {l && estudio.mm && ancho ? (
        <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
          {fondo ? <path className="be-hombro__hueco" d={`M${q(en(0, -mitad))}C${q(en(fondo * 1.33, -mitad))} ${q(en(fondo * 1.33, mitad))} ${q(en(0, mitad))}Z`} /> : null}
          <path className="be-hombro__medida" d={`M${q(en(0, -mitad))}L${q(en(0, mitad))}`} />
          <LaMedida desde={en(0, mitad)} numero={estudio.mm} dice="mide el corte" ancho={ancho} />
          {fondo ? <LaMedida desde={en(fondo / 2, -mitad)} numero={fondo} dice="se corrió" abajo ancho={ancho} /> : null}
        </svg>
      ) : null}
      <p className="be-mesa__leyenda">
        <span data-como="nombrada">Lo que ve este estudio</span>
        {estudio.mm ? <span data-como="medida">La rotura, a escala</span> : null}
      </p>
      {estudio.mm ? <p className="be-nota">El informe no dice hacia qué lado van los {estudio.mm} mm: acá van de adelante hacia atrás.</p> : null}
    </div>
  );
}
/** El número, afuera del dibujo y con su línea. */
function LaMedida({ desde: [x, y], numero, dice, abajo = false, ancho }: { desde: readonly [number, number]; numero: number; dice: string; abajo?: boolean; ancho: number }) {
  const [tx, ty] = [Math.min(ancho - 48, x + 96), y + (abajo ? 78 : -78)];
  return (
    <>
      <path className="be-hombro__linea" d={`M${x} ${y}L${tx} ${ty + (abajo ? -24 : 24)}`} />
      <text x={tx} y={ty} textAnchor="middle">
        {numero} mm
        <tspan x={tx} dy="1.25em">
          {dice}
        </tspan>
      </text>
    </>
  );
}
