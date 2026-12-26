'use client';

/**
 * Una ecuación con una toma, entera: todo lo que da, en el orden en que se calcula, cada paso con su fórmula, su cuenta y de dónde sale.
 * Y lo que ya está en la historia de la persona: cuándo se guardó, con qué medidas, cuál es la de referencia y los que quedaron sin efecto.
 * - **Lo que falta se dice en su paso,** con el nombre de la medida.
 * - **Dejar uno de referencia** es una decisión de quien mira: no cambia los otros. Antes del botón se lee qué significa.
 */
import { cantidad, COPY_ANTROPOMETRIA as C, corridaVigente, ETIQUETA_DE_CONDICION, nombreDeMetrica, pasosDelResultado, programaDeResultado, resultadoDelMetodo, textoDeLoQueFalta, textoDelPasoDeLaCadena, textoDelValorAlLado, valorDelResultado, type CorridaDeCalculoApi, type MetodoApi, type PasoDeLaCadena } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { useDejarDeReferencia } from '../../../datos/calculos';
import { Campo } from '../../../piezas/campo';
import { Falla } from '../../../piezas/falla';
import { Novedad } from '../../../piezas/novedad';
import { Parte } from '../../../piezas/parte';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { NOMBRE_DE_LA_CONVERSION, type Ecuaciones, type TomaMedida } from './cuentas';
import { ComoSeCalcula } from './elegir-ecuaciones';
import { cuandoFue } from './lectura';

const LARGO_DEL_PORQUE = 1000;

export function MetodoAbierto({
  clave,
  toma,
  ecuaciones,
  catalogo,
  corridas,
  seguir,
  novedad,
  error,
  releer,
  alCerrar,
}: {
  clave: string;
  toma: TomaMedida;
  ecuaciones: Ecuaciones;
  catalogo: readonly MetodoApi[];
  /** Todas las de la persona. */
  corridas: readonly CorridaDeCalculoApi[];
  /** Guardar en su historia lo que esta ecuación da. `null`: ya está, o no se puede. */
  seguir: { readonly cuantos: number; readonly guardando: boolean; readonly alSeguir: () => void } | null;
  novedad: string | null;
  error: string | null;
  releer: () => void;
  alCerrar: () => void;
}) {
  const { hoy, zona } = useFicha();
  const [dejando, setDejando] = useState<CorridaDeCalculoApi | null>(null);
  const [dicho, setDicho] = useState<string | null>(null);
  const programa = programaDeResultado(clave);
  const resultado = resultadoDelMetodo(clave, toma.valores, ecuaciones.sexo, ecuaciones.conversion);
  if (!programa || !resultado) return null;
  const suyos = new Set(catalogo.filter((m) => pasosDelResultado(resultado).some((p) => p.metodoDelCatalogo === m.key) || programa.metricas.includes(m.output.metric)).map((m) => m.methodId));
  const deEstaToma = corridas.filter((c) => c.evaluationId === toma.id && suyos.has(c.methodId));
  const [vigentes, sinEfecto] = [deEstaToma.filter(corridaVigente), deEstaToma.filter((c) => !corridaVigente(c))];
  const con = [programa.porSexo ? `ecuaciones para ${ecuaciones.sexo === 'MUJER' ? 'mujeres' : 'hombres'}` : null, programa.conConversion ? `con ${NOMBRE_DE_LA_CONVERSION[ecuaciones.conversion]}` : null].filter(Boolean).join(', ');
  const dia = (iso: string): string => elDiaCivil(new Date(iso).toLocaleDateString('en-CA', { timeZone: zona }), hoy);
  return (
    <>
      <div className="be-calculos-cajon">
        <Ventana
          titulo={programa.nombre}
          bajada={`Con la toma del ${cuandoFue(toma, hoy)}${con ? `: ${con}` : ''}.`}
          ancho="cajon"
          queMuestra={clave}
          alCerrar={alCerrar}
          pie={
            seguir ? (
              <button type="button" className="be-boton" aria-disabled={seguir.guardando || undefined} onClick={() => (seguir.guardando ? undefined : seguir.alSeguir())}>
                {seguir.guardando ? 'Guardando…' : 'Seguir en el tiempo'}
              </button>
            ) : null
          }
        >
          <Novedad dice={dicho ?? novedad} />
          {error ? <Falla texto={error} /> : null}
          {resultado.etapas.map((e) => (
            <Parte key={e.etapa + e.titulo} titulo={e.titulo} bajada={e.nota || null}>
              <ul className="be-calculos-pasos">
                {e.pasos.map((p) => (
                  <Paso key={p.clave} paso={p} programa={clave} ecuaciones={ecuaciones} />
                ))}
              </ul>
            </Parte>
          ))}
          {vigentes.length > 0 ? (
            <Parte titulo="En su historia" bajada="Es lo que se sigue en el tiempo, y lo que la persona ve en su app.">
              <ul className="be-calculos-guardados">
                {vigentes.map((c) => (
                  <Guardado key={c.calculationRunId} corrida={c} dia={dia(c.recordedAt)} alDejar={c.referenceForPurpose || c.evaluationContext !== 'REGISTERED' ? null : () => setDejando(c)} />
                ))}
              </ul>
            </Parte>
          ) : null}
          {sinEfecto.length > 0 ? (
            <Parte titulo={C.anterioresSinEfecto} bajada={C.explicacionDeAnterioresSinEfecto}>
              <ul className="be-calculos-guardados" data-sin-efecto="">
                {sinEfecto.map((c) => (
                  <Guardado key={c.calculationRunId} corrida={c} dia={dia(c.recordedAt)} alDejar={null} />
                ))}
              </ul>
            </Parte>
          ) : null}
        </Ventana>
      </div>
      {dejando ? (
        <DejarDeReferencia
          corrida={corridas.find((c) => c.calculationRunId === dejando.calculationRunId) ?? dejando}
          releer={releer}
          alQuedar={(texto) => {
            setDejando(null);
            setDicho(texto);
            releer();
          }}
          alCerrar={() => setDejando(null)}
        />
      ) : null}
    </>
  );
}

/** Un paso: qué es, cuánto dio y, al abrirlo, cómo se calcula. */
function Paso({ paso: p, programa, ecuaciones }: { paso: PasoDeLaCadena; programa: string; ecuaciones: Ecuaciones }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  return (
    <li>
      <button type="button" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((x) => !x)}>
        <span>
          {p.nombre}
          <small>{p.valor === null ? (p.motivo?.replace(/ \(D-\d+.*?\)/, '') ?? (p.faltan.length > 0 ? textoDeLoQueFalta(p) : 'No se pudo calcular.')) : p.origen}</small>
        </span>
        <span className="be-calculos-pasos__valor" data-falta={p.valor === null ? '' : undefined}>
          {p.valor === null ? 'sin dato' : textoDelPasoDeLaCadena({ ...p, base: null })}
          {p.valor !== null && p.base ? <small>{p.base}</small> : null}
          {p.alLado.map((x) => (
            <small key={`${x.nombre}${x.base}`}>
              {x.nombre ? `${minuscula(x.nombre)}: ` : ''}
              {textoDelValorAlLado(x)}
            </small>
          ))}
        </span>
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} />
      </button>
      <div id={id} hidden={!abierto}>
        {abierto ? <ComoSeCalcula paso={p} programa={programa} ecuaciones={ecuaciones} /> : null}
      </div>
    </li>
  );
}

function Guardado({ corrida: c, dia, alDejar }: { corrida: CorridaDeCalculoApi; dia: string; alDejar: (() => void) | null }) {
  return (
    <li>
      <p>
        <strong>{nombreDeMetrica(c.result.metric)}</strong>
        <span>{valorDelResultado(c)}</span>
      </p>
      <p className="be-nota">
        {c.referenceForPurpose ? <span className="be-calculos-guardados__referencia">Tu referencia. </span> : null}
        Se guardó el {dia}, con {c.methodName}, versión {c.methodVersion}. Usó {c.inputProvenance.map((i) => `${minuscula(nombreDeMetrica(i.metric))} ${i.magnitude ? cantidad(i.magnitude.value, i.magnitude.unit) : C.valorNoConsultable.toLowerCase()}${i.condition === 'EFFECTIVE' ? '' : ` (${minuscula(ETIQUETA_DE_CONDICION[i.condition])})`}`).join(', ')}.
      </p>
      <p className="be-nota">
        {C.reglaAplicada}: {c.ruleId}. {C.precisionDeclarada}: {C.decimales(c.precision.decimals)}.
      </p>
      {alDejar ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={alDejar}>
          {C.adoptarReferencia}
          <span className="visualmente-oculto">: {nombreDeMetrica(c.result.metric)}</span>
        </button>
      ) : null}
    </li>
  );
}
const minuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);

function DejarDeReferencia({ corrida, releer, alQuedar, alCerrar }: { corrida: CorridaDeCalculoApi; releer: () => void; alQuedar: (texto: string) => void; alCerrar: () => void }) {
  const { token, id: persona, sesionPerdida } = useFicha();
  const id = useId();
  const { guardando, dejar } = useDejarDeReferencia(token, persona, sesionPerdida);
  const [porQue, setPorQue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  const mandar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setError(null);
    const r = await dejar(corrida, porQue.trim());
    if (!r) return;
    if ('dice' in r) return alQuedar(r.dice);
    setError(r.noSePudo);
    setEnDuda(r.enDuda ?? false);
    releer();
  };
  return (
    <Ventana
      titulo={C.adoptarReferencia}
      bajada={`${nombreDeMetrica(corrida.result.metric)}: ${valorDelResultado(corrida)}.`}
      ancho="chica"
      enviando={guardando}
      sinGuardar={porQue.trim() !== '' || enDuda ? 'lo que escribiste' : null}
      enDuda={enDuda}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : C.adoptarReferencia}
          </button>
        </>
      }
    >
      <form id={id} noValidate onSubmit={(e) => void mandar(e)}>
        {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
        <div className="be-formulario">
          <p className="be-nota">{C.explicacionDeReferencia}</p>
          <Campo etiqueta={C.fundamentoDeLaReferencia} opcional valor={porQue} alCambiar={setPorQue} maximo={LARGO_DEL_PORQUE} renglones={2} deshabilitado={guardando} />
        </div>
      </form>
    </Ventana>
  );
}
