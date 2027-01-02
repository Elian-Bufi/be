'use client';

/**
 * La mesa de Anestesia.
 * Lo que se pregunta al abrir: para la consulta del 14 de enero, ¿qué tengo, qué falta y qué se contradice?
 * Lo contesta el cuerpo de perfil, de la cabeza a los riñones, con cada cosa en su lugar: lleno si hay papel, vacío si no hay nada. Lo
 * que se contradice no señala un lugar: son dos papeles enfrentados.
 * - No pone un puntaje de riesgo, ni dice si se puede operar, ni qué remedio dejar: eso lo decide quien la duerme.
 * - Si otra mesa ya preguntó algo hoy, se ve acá.
 */
import { presionEnCasa, type IdFuenteDeLasAreas } from '@be/domain/dist/clinica';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { useMedida } from '../../piezas/usar-medida';
import { Ventana } from '../../piezas/ventana';
import { VIENE } from '../caso';
import { EN_EL_CONSULTORIO } from '../caso-seguimiento';
import { Papel } from '../historia';
import { cuando, escrito, filtradoDe, NOMBRE_DEL_AREA, VALORES } from '../lectura';
import { DIAS, LISTA } from './caso-areas';
import { diasDesde, enLista, fuentesDeAreas, laPresion, numero, sinMirar, ultimoDe } from './lectura-areas';
import { useLoDeBe } from './lo-de-be';
import { Lienzo, useLugares, type LoQueSeVe } from './lienzo';
import { historiaDeHoy, lasMuyAltas, loMiroHoy, mirarUnResultado, useLoDeHoy, type LoDeHoy } from './memoria';
import { Bloque, DeDonde, Dejar, LoQueLeDejaronHoy, Mesa } from './mesa';
import { NOMBRE_DE_ELLA, profesional } from './sistemas';

const LA_CONSULTA = VIENE[0].fecha;
type Como = 'esta' | 'sin-leer' | 'falta';
export interface Punto {
  readonly id: 'via' | 'pulmon' | 'estomago' | 'corazon' | 'sangre' | 'rinon';
  readonly nombre: string;
  /** Como va en una frase: «los riñones». */
  readonly enFrase: string;
  readonly lado: 'izquierda' | 'derecha';
  /** La pieza de donde sale la línea y lo que se enciende. */
  readonly pieza: string;
  readonly luz: readonly string[];
  readonly como: Como;
  readonly vale: string;
  readonly dice: string;
  readonly papeles: readonly string[];
  readonly valor?: 'creatinina' | 'hemoglobina';
  readonly fuentes?: readonly IdFuenteDeLasAreas[];
}
export function losPuntos(historia: ReturnType<typeof historiaDeHoy>, hoy: Pick<LoDeHoy, 'listo' | 'mirados'>): readonly Punto[] {
  const analisis = (valor: 'creatinina' | 'hemoglobina'): Pick<Punto, 'como' | 'vale' | 'dice' | 'papeles' | 'valor'> => {
    const u = ultimoDe(historia, valor);
    const area = loMiroHoy(hoy, valor);
    const rango = u.rango ? `El rango del informe va de ${escrito(valor, u.rango.desde!)} a ${escrito(valor, u.rango.hasta!)}.` : '';
    return { valor, como: sinMirar(historia, valor) ? 'sin-leer' : 'esta', vale: `${VALORES[valor].nombre} ${escrito(valor, u)}`, dice: `Del ${cuando(u.fecha)}, en ${VALORES[valor].unidad}. ${rango} ${area ? `La miró ${NOMBRE_DEL_AREA[area]} hoy.` : 'Ninguna consulta la nombra.'}`, papeles: [u.hecho.id] };
  };
  const ayuno = hoy.listo.includes('ayuno');
  return [
    { id: 'via', nombre: 'Boca y cuello', enFrase: 'la boca', lado: 'izquierda', pieza: 'laringe', luz: ['laringe', 'traquea', 'lengua'], como: 'falta', vale: 'Sin evaluar', dice: 'Falta mirarle la boca, los dientes y el cuello. La lista del quirófano pide que esté hecho con un método válido.', papeles: [], fuentes: ['quirofanoAire'] },
    { id: 'pulmon', nombre: 'Pulmones', enFrase: 'los pulmones', lado: 'izquierda', pieza: 'pulmon_d', luz: ['pulmon_d', 'pulmon_i', 'bronquios'], como: 'falta', vale: 'Nada cargado', dice: 'Ningún papel habla de sus pulmones ni dice si fuma.', papeles: [], fuentes: ['anestesiaFuma'] },
    { id: 'estomago', nombre: 'Estómago', enFrase: 'el ayuno', lado: 'izquierda', pieza: 'estomago', luz: ['estomago', 'esofago'], como: ayuno ? 'esta' : 'falta', vale: ayuno ? 'Ayuno explicado' : 'Ayuno sin explicar', dice: ayuno ? 'Enfermería anotó hoy que se lo explicó.' : 'Desde qué hora no come ni toma nada, se lo decís vos.', papeles: [], fuentes: ['anestesiaAyuno'] },
    { id: 'corazon', nombre: 'Corazón', enFrase: 'el corazón', lado: 'derecha', pieza: 'corazon_i', luz: ['corazon_d', 'corazon_i'], como: 'esta', vale: 'Electro del 26 nov', dice: 'Ritmo sinusal, sin alteraciones. El ecocardiograma es de mayo de 2025. Cardiología anotó el 3 de diciembre que puede operarse.', papeles: ['electro', 'ecocardio', 'antes-de-operar'] },
    { id: 'sangre', nombre: 'Sangre', enFrase: 'la sangre', lado: 'derecha', pieza: 'aorta', luz: ['aorta', 'art_tronco', 'art_cabeza'], ...analisis('hemoglobina') },
    { id: 'rinon', nombre: 'Riñones', enFrase: 'los riñones', lado: 'derecha', pieza: 'rinones', luz: ['rinones'], ...analisis('creatinina') },
  ];
}

export const SE_CONTRADICEN = [
  { id: 'alergia', que: 'Dipirona', uno: { hecho: 'dipirona', quien: 'Reumatología', dice: 'erupción en la piel después de tomar dipirona' }, otro: { hecho: 'guardia', quien: 'La guardia', dice: 'niega alergias' } },
  { id: 'levotiroxina', que: 'Levotiroxina', uno: { hecho: 'tiroides-26', quien: 'Endocrinología', dice: '75 µg' }, otro: { hecho: 'antes-de-operar', quien: 'Cardiología', dice: '50 µg' } },
] as const;

export function Anestesia({ alVolver }: { alVolver: () => void }) {
  const hoy = useLoDeHoy();
  const historia = useMemo(() => historiaDeHoy(hoy.mirados), [hoy.mirados]);
  const puntos = useMemo(() => losPuntos(historia, hoy), [historia, hoy]);
  const [cual, setCual] = useState<Punto['id']>('via');
  const [papel, setPapel] = useState<{ readonly titulo: string; readonly ids: readonly string[] } | null>(null);
  const elegido = puntos.find((p) => p.id === cual)!;
  const de = (como: Como) => puntos.filter((p) => p.como === como);
  const nombres = (l: readonly Punto[]) => enLista(l.map((p) => p.enFrase));
  const casa = presionEnCasa(useLoDeBe().enCasa.at(-1)?.tomas ?? []);
  const creatinina = ultimoDe(historia, 'creatinina');
  const filtrado = filtradoDe(creatinina);
  const peso = hoy.control?.peso ?? null;
  const dias = (id: string): string | null => {
    const d = id === 'metotrexato' || id === 'folico' ? hoy.contesto[id] : null;
    return d === null ? null : `El ${DIAS[d]}, según le dijo a Farmacia`;
  };
  return (
    <>
      <Mesa
        quien={profesional('anestesia')}
        alVolver={alVolver}
        dice={`Hay papeles sobre ${nombres(puntos.filter((p) => p.como !== 'falta'))}. Sobre ${nombres(de('falta'))}, nada.`}
        dibujo={<DePerfil puntos={puntos} elegido={elegido} alElegir={setCual} />}
        costado={
          <>
            <section className="be-mesa__elegido" aria-live="polite">
              <h3>
                {elegido.nombre} <small>{elegido.vale}</small>
              </h3>
              <p>{elegido.dice}</p>
              {elegido.fuentes ? <DeDonde ids={elegido.fuentes} /> : null}
              {elegido.papeles.length ? (
                <div className="be-mesa__acciones">
                  {elegido.valor && (elegido.como === 'sin-leer' || loMiroHoy(hoy, elegido.valor) === 'anestesia') ? (
                    <button type="button" className={`be-boton be-boton--compacto ${elegido.como === 'esta' ? 'be-boton--quieto' : ''}`} aria-pressed={elegido.como === 'esta'} onClick={() => mirarUnResultado(elegido.valor!, elegido.como !== 'esta', 'anestesia')}>
                      <Icono nombre="tilde" tamano={18} />
                      {elegido.como === 'esta' ? 'Mirado hoy' : 'Lo miré'}
                    </button>
                  ) : null}
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setPapel({ titulo: elegido.nombre, ids: elegido.papeles })}>
                    {elegido.papeles.length > 1 ? 'Ver los papeles' : 'Ver el papel'}
                  </button>
                </div>
              ) : null}
            </section>
            <Bloque titulo="Se contradicen">
              <ul className="be-contra">
                {SE_CONTRADICEN.map((c) => (
                  <li key={c.id}>
                    <button type="button" aria-haspopup="dialog" onClick={() => setPapel({ titulo: c.que, ids: [c.uno.hecho, c.otro.hecho] })}>
                      <strong>{c.que}</strong>
                      {[c.uno, c.otro].map((x) => (
                        <span key={x.hecho}>
                          «{x.dice}»
                          <small>
                            {x.quien}, {cuando(historia.find((h) => h.id === x.hecho)!.fecha)}
                          </small>
                        </span>
                      ))}
                    </button>
                    {c.id === 'levotiroxina' && hoy.contesto.caja ? <p>La caja que usa dice {hoy.contesto.caja} µg: lo vio Farmacia hoy.</p> : null}
                  </li>
                ))}
              </ul>
            </Bloque>
            {hoy.avisos.some((a) => a.para === 'anestesia') ? (
              <Bloque titulo="Para hoy">
                <ul className="be-mesa__lista">
                  <LoQueLeDejaronHoy para="anestesia" />
                </ul>
              </Bloque>
            ) : null}
          </>
        }
      >
        <Bloque titulo={`Para preguntarle el ${cuando(LA_CONSULTA)}`} fuentes={fuentesDeAreas('anestesiaAlergias', 'prednisonaTarjeta')}>
          <ul className="be-mesa__alarmas be-hilos__preguntas">
            <li>¿Qué te pasó con la dipirona? ¿Alguien de tu familia es alérgico a un remedio?</li>
            <li>¿Cómo te fue con la anestesia de 1994? De esa operación no hay papel</li>
            <li>¿Fumás? ¿Te falta el aire al subir una escalera?</li>
            <li>¿Tenés algún diente flojo o una prótesis?</li>
            <li>¿Qué tomás sin receta?</li>
          </ul>
        </Bloque>
        <Bloque titulo="Lo que toma">
          <dl className="be-datos">
            {LISTA.map((r) => (
              <div key={r.id}>
                <dt>{r.nombre}</dt>
                <dd>
                  {r.dosis}
                  {dias(r.id) ? <small>{dias(r.id)}</small> : r.id === 'prednisona' ? <small>Su hoja pide avisarlo antes de operarse</small> : null}
                </dd>
              </div>
            ))}
          </dl>
        </Bloque>
        <Bloque titulo="Sus cuentas, ya cargadas" cuidado={filtrado?.noDice} fuentes={filtrado?.fuentes}>
          <dl className="be-datos">
            <div>
              <dt>Filtrado estimado</dt>
              <dd>
                {filtrado ? filtrado.texto : 'Falta un dato'}
                <small>ml/min/1,73 m², del {cuando(creatinina.fecha)}</small>
              </dd>
            </div>
            <div>
              <dt>Presión</dt>
              <dd>
                {hoy.control ? laPresion(hoy.control.presion) : laPresion(casa.ok ? casa.promedio : EN_EL_CONSULTORIO)}
                <small>
                  {hoy.control ? 'De hoy, en Enfermería' : casa.ok ? 'En casa, promedio de diciembre' : `En el consultorio, del ${cuando(EN_EL_CONSULTORIO.fecha)}`}
                  {lasMuyAltas(hoy).length ? `. Hoy le dio ${enLista(lasMuyAltas(hoy).map(laPresion))}, muy alta` : ''}
                </small>
              </dd>
            </div>
            <div>
              <dt>Peso</dt>
              <dd>
                {peso === null ? escrito('peso', ultimoDe(historia, 'peso')) : numero(peso)} kg
                <small>{peso === null ? `Del ${cuando(ultimoDe(historia, 'peso').fecha)}` : 'De hoy, en Enfermería'}</small>
              </dd>
            </div>
          </dl>
        </Bloque>
        <Bloque titulo="Lo que le pasa al siguiente">
          <Dejar aviso={{ id: 'anestesia-alergia', de: 'anestesia', para: 'clinica', dice: `Antes del ${cuando(LA_CONSULTA)}, dentro de ${-diasDesde(LA_CONSULTA)} días, falta confirmar la alergia a la dipirona: un papel la anota y otro la niega.` }} texto="Dejárselo a Clínica médica" />
          <Dejar aviso={{ id: 'anestesia-levotiroxina', de: 'anestesia', para: 'endocrinologia', dice: `Falta saber qué dosis de levotiroxina toma ${NOMBRE_DE_ELLA}: un papel dice 75 µg y otro 50.` }} texto="Dejárselo a Endocrinología" />
          <Dejar aviso={{ id: 'anestesia-cajas', de: 'anestesia', para: 'enfermeria', dice: `Para el ${cuando(LA_CONSULTA)}, pedirle a ${NOMBRE_DE_ELLA} que traiga las cajas de todo lo que toma, también lo que compra sin receta.` }} texto="Dejárselo a Enfermería" />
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

const PIEZAS = ['laringe', 'pulmon_d', 'estomago', 'corazon_i', 'aorta', 'rinones'] as const;
const DICHO: Readonly<Record<Como, string>> = { esta: 'Hay papel', 'sin-leer': 'Hay papel y ninguna consulta lo nombra', falta: 'No hay nada' };
function DePerfil({ puntos, elegido, alElegir }: { puntos: readonly Punto[]; elegido: Punto; alElegir: (id: Punto['id']) => void }) {
  const [caja, { ancho: w, alto: h, rem }] = useMedida<HTMLDivElement>(true);
  const [lugares, seguir] = useLugares(PIEZAS);
  const alCostado = w >= rem * 31;
  const mira = useMemo((): LoQueSeVe => ({ luz: elegido.luz, loza: ['laringe', 'traquea', 'pulmon_d', 'corazon_d', 'corazon_i', 'aorta', 'estomago', 'rinones'], foco: ['cerebro', 'rinones'], alto: 0.72, giro: -1.1, esqueleto: true, dicho: elegido.nombre }), [elegido]);
  const nombre = (p: Punto) => (
    <button key={p.id} type="button" className="be-perfil__punto" data-como={p.como} aria-pressed={p === elegido} onClick={() => alElegir(p.id)}>
      <strong>{p.nombre}</strong>
      <span>{p.vale}</span>
      <span className="visualmente-oculto">. {DICHO[p.como]}</span>
    </button>
  );
  const lados = (['izquierda', 'derecha'] as const).map((l) => puntos.filter((p) => p.lado === l));
  return (
    <>
      <div ref={caja} className="be-perfil" data-nombres={alCostado ? '' : undefined}>
        <Lienzo mira={mira} fijo alDibujar={seguir} dicho={`${NOMBRE_DE_ELLA} de perfil, de la cabeza a los riñones. Encendido: ${elegido.nombre.toLowerCase()}.`} />
        {w > 0 ? (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            {lados.flatMap((l, k) =>
              l.map((p, i) => {
                const a = lugares[p.pieza];
                if (!a) return null;
                const [x, y] = [k ? w - rem * 11.5 : rem * 11.5, ((i + 0.5) / l.length) * h];
                return (
                  <g key={p.id} data-como={p.como} data-va={p === elegido ? '' : undefined}>
                    {alCostado ? <path d={`M${x} ${y}h${k ? -12 : 12}L${a.x.toFixed(1)} ${a.y.toFixed(1)}`} /> : null}
                    <circle cx={a.x} cy={a.y} r={p === elegido ? 9 : 7} />
                  </g>
                );
              }),
            )}
          </svg>
        ) : null}
        {lados.map((l, k) => (
          <div key={k}>{l.map(nombre)}</div>
        ))}
      </div>
      <p className="be-mesa__leyenda">
        <span data-como="lleno">Hay papel</span>
        <span data-como="sin-leer">{DICHO['sin-leer']}</span>
        <span data-como="preguntar">No hay nada</span>
      </p>
    </>
  );
}
