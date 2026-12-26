'use client';

/**
 * Lo último antes de que una toma quede en la historia de la persona: cuántas medidas son y de cuándo, qué no se midió, lo que se aleja
 * mucho de la vez pasada y qué cálculos se guardan con ella.
 * - **Los cálculos que se venían siguiendo ya vienen marcados:** así la próxima se compara con las de antes sin acordarse de nada. En la
 *   primera toma vienen los que esa cuenta pide siempre.
 * - **Los guarda BE,** que los hace de nuevo con lo que quedó en la toma: de acá sale cuáles, no los números.
 * - **Con qué ecuaciones se guardan se lee ahí:** hay unas para mujeres y otras para hombres, y con las que no son el número queda mal en su
 *   historia. Se cambia en el mismo lugar.
 * - **Después no se edita.** Se corrige o se anula una medida, y queda constancia: por eso se lee antes del botón.
 */
import { COPY_ANTROPOMETRIA, resultadoDelMetodo, valoresParaLaCadena, type EvaluacionAntropometricaApi, type MetodoApi } from '@be/domain';
import { useMemo, useState } from 'react';
import { loQueSePuedeSeguir } from '../../../datos/calculos';
import type { LaTomaNoSePudo } from '../../../datos/toma-nueva';
import { Casilla } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { enMedidas } from './al-lado-de-la-mesa';
import { enumerar, enUnRenglon, loSuyo, todoLoQueSale, type Ecuaciones, type Sexo } from './cuentas';
import { seGuarda, type Renglon } from './mesa';
import { ParaQuien } from './todo-lo-que-va-saliendo';

export function RegistrarLaToma({
  cuando,
  cuantas,
  sinMedir,
  seAlejan,
  conRepeticiones,
  valores,
  ecuaciones,
  sexoSabido,
  alElegirElSexo,
  siguen,
  venianDeAntes,
  catalogo,
  catalogoSeLeyo,
  guardando,
  falta,
  alRegistrar,
  alCerrar,
}: {
  /** «hoy, 14:30», «el 12 dic, 9:00». */
  cuando: string;
  cuantas: number;
  sinMedir: readonly Renglon[];
  /** Los que llaman la atención, con lo que se dice de cada uno. */
  seAlejan: readonly { readonly renglon: Renglon; readonly dice: string }[];
  conRepeticiones: boolean;
  valores: Readonly<Record<string, number>>;
  ecuaciones: Pick<Ecuaciones, 'sexo' | 'conversion'>;
  sexoSabido: boolean;
  alElegirElSexo: (s: Sexo) => void;
  siguen: readonly string[];
  /** Son los de su historia. Si todavía no tiene, son los que quien mide pide siempre. */
  venianDeAntes: boolean;
  catalogo: readonly MetodoApi[];
  catalogoSeLeyo: boolean;
  guardando: boolean;
  falta: LaTomaNoSePudo | null;
  alRegistrar: (cuales: (toma: EvaluacionAntropometricaApi) => readonly MetodoApi[]) => Promise<void>;
  alCerrar: () => void;
}) {
  const salen = useMemo(() => todoLoQueSale({ id: '', dia: '', en: '', protocolo: '', valores }, ecuaciones).grupos.flatMap((g) => g.salen).filter((s) => seGuarda(s.resultado, catalogo)), [valores, ecuaciones.sexo, ecuaciones.conversion, catalogo]);
  /** Lo que se marcó o se desmarcó a mano: lo demás es lo que se venía siguiendo. */
  const [tocados, setTocados] = useState<Readonly<Record<string, boolean>>>({});
  const marcada = (clave: string): boolean => tocados[clave] ?? siguen.includes(clave);
  const marcados = salen.filter((s) => marcada(s.clave));
  const conSexo = marcados.filter((s) => s.resultado.programa.porSexo).length;
  const faltaElSexo = !sexoSabido && conSexo > 0;
  const [pidio, setPidio] = useState(false);
  const mandar = () => {
    if (guardando) return;
    setPidio(true);
    if (faltaElSexo) return;
    const claves = marcados.map((s) => s.clave);
    void alRegistrar((toma) => {
      const { valores: quedaron } = valoresParaLaCadena(toma.measurements);
      return loQueSePuedeSeguir(
        claves.flatMap((c) => {
          const r = resultadoDelMetodo(c, quedaron, ecuaciones.sexo, ecuaciones.conversion);
          return r ? [loSuyo(r)] : [];
        }),
        toma,
        catalogo,
        [],
        true,
      );
    });
  };
  const noMedidas = enumerar(sinMedir.filter((r) => r.grupo !== 'otras').map((r) => r.metrica));
  return (
    <Ventana
      titulo="Registrar la toma"
      bajada={`${enMedidas(cuantas)}, ${cuando}.`}
      ancho="media"
      enviando={guardando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" aria-disabled={guardando || undefined} onClick={mandar}>
            {guardando ? 'Registrando…' : COPY_ANTROPOMETRIA.confirmarRegistro}
          </button>
        </>
      }
    >
      <div className="be-formulario">
        {falta ? <Falla texto={falta.noSePudo} /> : null}
        {seAlejan.length > 0 ? (
          <div className="be-aparte">
            <p>Antes de registrar, fijate {seAlejan.length === 1 ? 'en esta, que llama' : 'en estas, que llaman'} la atención:</p>
            <ul>
              {seAlejan.map((s) => (
                <li key={s.renglon.clave}>
                  <strong>{s.renglon.completo.replace(/ \(.+\)$/, '')}:</strong> {s.dice}.
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {sinMedir.length > 0 ? <p className="be-tomanueva-registrar__dice">{sinMedir.length > 6 ? `Quedan ${sinMedir.length} sin medir.` : `Sin medir: ${noMedidas || sinMedir.map((r) => r.nombre).join(', ')}.`} En la toma va a decir que no se midieron.</p> : null}
        {conRepeticiones ? <p className="be-tomanueva-registrar__dice">De lo que se midió más de una vez se guarda un solo valor, el que se lee al lado de cada medida.</p> : null}
        {salen.length > 0 ? (
          <fieldset className="be-tomanueva-registrar">
            <legend>Qué queda en su historia para seguir en el tiempo</legend>
            <p className="be-nota">{siguen.length === 0 ? 'Marcá los que quieras seguir.' : venianDeAntes ? 'Vienen marcados los que se venían siguiendo.' : 'Vienen marcados los que pedís siempre.'} La persona los ve en su app. Lo demás se puede calcular igual, cuando quieras.</p>
            <div>
              {salen.map((s) => (
                <Casilla key={s.clave} marcada={marcada(s.clave)} deshabilitada={guardando} detalle={s.resultado.programa.porSexo && !sexoSabido ? 'cambia según sea mujer u hombre' : s.valor} alCambiar={(v) => setTocados((t) => ({ ...t, [s.clave]: v }))}>
                  {enUnRenglon(s)}
                </Casilla>
              ))}
            </div>
            {sexoSabido && conSexo > 0 ? (
              <div className="be-aparte">
                <p>
                  {conSexo === 1 ? 'Una de las marcadas cambia' : `${conSexo} de las marcadas cambian`} según sea mujer u hombre. Se {conSexo === 1 ? 'guarda' : 'guardan'} con las ecuaciones de <strong>{ecuaciones.sexo === 'MUJER' ? 'mujeres' : 'hombres'}</strong>.
                </p>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={guardando || undefined} onClick={() => (guardando ? undefined : alElegirElSexo(ecuaciones.sexo === 'MUJER' ? 'HOMBRE' : 'MUJER'))}>
                  {ecuaciones.sexo === 'MUJER' ? 'Usar las de hombres' : 'Usar las de mujeres'}
                </button>
              </div>
            ) : null}
            {faltaElSexo ? (
              <ParaQuien
                dice={
                  <>
                    {pidio ? <strong role="alert">Elegí esto antes de registrar. </strong> : null}
                    Alguna de las marcadas cambia según sea mujer u hombre, y todavía no se eligió para esta persona.
                  </>
                }
                alElegir={alElegirElSexo}
              />
            ) : null}
          </fieldset>
        ) : catalogoSeLeyo ? null : (
          <p className="be-tomanueva-registrar__dice">No pudimos leer el catálogo de cálculos. La toma se registra igual, y los cálculos se guardan después, desde Cálculos.</p>
        )}
        <p className="be-nota">{COPY_ANTROPOMETRIA.explicacionDeRegistro}</p>
      </div>
    </Ventana>
  );
}
