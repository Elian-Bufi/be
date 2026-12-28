'use client';

/**
 * Un alimento que cargó un profesional, para decidir sobre él sin salir de la lista:
 * - **Verificarlo** con la fuente de donde salen sus valores, o decir que **es el mismo que uno de BE**. Al elegir cuál, se ven los dos
 *   juntos: así se nota si de verdad son el mismo.
 * - **Al guardar se abre el que sigue** sin revisar: son muchos, y se hacen de corrido.
 * - Si quien lo cargó lo corrigió mientras tanto, BE no decide sobre lo que ya no es: se dice, y se lo lee de nuevo. Que otra persona
 *   ya haya decidido, BE no lo frena: se mira antes de mandar, y no se reemplaza su decisión sin decirlo.
 */
import { COPY, COPY_REVISION_DE_ALIMENTOS as R, type AlimentoParaRevisar, type AlimentoVerificado, type DecidirSobreAlimentoRequest } from '@be/domain';
import { useId, useState, type FormEvent } from 'react';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { dia } from '../../../../lib/formato';
import { cadaCuanto, conSuUnidad, loQueTrae, nombreDelGrupo, NUTRIENTE, NUTRIENTES, unidadDe } from '../../alimentos/lectura';
import { LoQueTrae } from '../../alimentos/lo-que-trae';
import { algoCambio, useVerificados, VERIFICADOS_QUE_TRAE, type EstadoDelCargado, type UnaLista } from '../../datos/administracion';
import { Buscar } from '../../piezas/buscar';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { NoEsta } from '../../piezas/no-esta';
import { Dato, Parte } from '../../piezas/parte';
import { Segmento } from '../../piezas/segmento';
import { usePausa } from '../../piezas/usar-pausa';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { elQueSigue } from '../catalogo';
import { useAvisar } from '../marco';
import { BotonQueManda, ListaLeida } from '../piezas';
import { ALIMENTOS } from '../secciones';
import { porQueNoSeHizo, useElUltimo, useErrores, useMandar } from '../usar-mandar';
import { usePedir } from '../usar-pedir';

type Decision = DecidirSobreAlimentoRequest['decision'];
const TOPE_DE_LA_FUENTE = 500;
const UN_MOMENTO = 300;
const DECIDIR: Readonly<Record<Decision, string>> = { CERTIFY: 'Verificarlo', EQUIVALENT: 'Es uno de BE', CLEAR: 'Quitar lo decidido' };
export const decididoEnPalabras = (estado: EstadoDelCargado): string => R.estado[estado];

export function CargadoAbierto({ id, lista, alSeguir, alCerrar }: { id: string; lista: UnaLista<AlimentoParaRevisar>; alSeguir: (id: string) => void; alCerrar: () => void }) {
  const { lectura } = lista;
  const filas = lectura.tipo === 'lista' ? lectura.valor.filas : [];
  const alimento = useElUltimo(
    id,
    filas.find((a) => a.catalogItemId === id),
  );
  if (alimento) {
    const sigue = elQueSigue(filas, (a) => a.catalogItemId === id, (a) => a.review.state === 'PENDING');
    return <Revisar key={id} alimento={alimento} sigue={sigue?.catalogItemId ?? null} alSeguir={alSeguir} alCerrar={alCerrar} />;
  }
  if (lectura.tipo !== 'lista') return null;
  return <NoEsta que="ese alimento" puedeSer="que ya se haya revisado" todos={`${ALIMENTOS}?estado=todos`} reintentar={lectura.valor.siguiente ? lista.verMas : null} alCerrar={alCerrar} />;
}

const loDecidido = (a: AlimentoParaRevisar): string => JSON.stringify(a.review);

function Revisar({ alimento: deLaLista, sigue, alSeguir, alCerrar }: { alimento: AlimentoParaRevisar; sigue: string | null; alSeguir: (id: string) => void; alCerrar: () => void }) {
  const id = useId();
  const avisar = useAvisar();
  const pedir = usePedir();
  const { mandando: seManda, enDuda, mandar } = useMandar();
  /** Mirando cómo está, justo antes de mandar. */
  const [mirando, setMirando] = useState(false);
  const mandando = seManda || mirando;
  const quieto = mandando || enDuda;
  /** Como se lo leyó recién, si no era lo que se estaba viendo. */
  const [releido, setReleido] = useState<AlimentoParaRevisar | null>(null);
  const a = releido ?? deLaLista;
  const [alEmpezar] = useState(() => loDecidido(deLaLista));
  const yaSeDecidio = !quieto && loDecidido(a) !== alEmpezar;
  const { formulario, errores, marcar } = useErrores<'fuente' | 'cual'>();
  const { state } = a.review;
  const [decision, setDecision] = useState<Decision>(state === 'CERTIFIED' ? 'EQUIVALENT' : 'CERTIFY');
  const [fuente, setFuente] = useState('');
  const [cual, setCual] = useState<AlimentoVerificado | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const opciones: readonly Decision[] = state === 'PENDING' ? ['CERTIFY', 'EQUIVALENT'] : ['CERTIFY', 'EQUIVALENT', 'CLEAR'];

  async function comoEsta(): Promise<AlimentoParaRevisar | 'falla' | null | undefined> {
    setMirando(true);
    try {
      const r = await pedir((token) => apiAdministrativa.alimentosParaRevisar(token, { q: a.name.slice(0, 80), limit: 50 }));
      if (!r) return null;
      return r.ok ? r.datos.data.find((x) => x.catalogItemId === a.catalogItemId) : 'falla';
    } finally {
      setMirando(false);
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (mandando) return;
    setFalla(null);
    if (marcar({ fuente: decision === 'CERTIFY' && !fuente.trim() ? 'Escribí de dónde salen estos valores.' : undefined, cual: decision === 'EQUIVALENT' && !cual ? 'Elegí cuál de BE es.' : undefined })) return;
    if (!enDuda) {
      const ahora = await comoEsta();
      if (ahora === null) return;
      if (ahora === 'falla') return setFalla(COPY.noDisponible);
      if (ahora && loDecidido(ahora) !== loDecidido(a)) {
        setReleido(ahora);
        return algoCambio();
      }
    }
    const pedido: DecidirSobreAlimentoRequest = {
      expectedVersion: a.version,
      decision,
      ...(decision !== 'CLEAR' && fuente.trim() ? { source: fuente.trim() } : {}),
      ...(decision === 'EQUIVALENT' && cual ? { equivalentCatalogItemId: cual.catalogItemId } : {}),
    };
    const r = await mandar([a.catalogItemId, pedido], (token, clave) => apiAdministrativa.decidirSobreAlimento(token, a.catalogItemId, pedido, clave));
    if (!r) return;
    if (r.ok) {
      avisar({ texto: `«${a.name}» quedó ${decision === 'CERTIFY' ? 'verificado' : decision === 'EQUIVALENT' ? `como el mismo que «${cual?.name}»` : 'otra vez sin revisar'}.` });
      if (sigue && state === 'PENDING') alSeguir(sigue);
      else alCerrar();
      return algoCambio();
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      const ahora = await comoEsta();
      if (ahora === null) return;
      algoCambio();
      if (!ahora || ahora === 'falla') return setFalla('Quien lo cargó lo cambió mientras lo mirabas, y no lo pudimos volver a leer. Cerrá y abrilo de nuevo.');
      setReleido(ahora);
      return setFalla('Quien lo cargó lo cambió mientras lo mirabas: ahora ves cómo está. Lo que escribiste sigue acá; si corresponde, volvé a guardarlo.');
    }
    setFalla(porQueNoSeHizo(r));
  }

  return (
    <Ventana
      titulo={a.name}
      bajada={`${R.cargadoPor(a.loadedBy.displayName)} · ${dia(a.updatedAt)}`}
      ancho="cajon"
      enviando={mandando}
      sinGuardar={fuente || cual ? 'la decisión' : null}
      enDuda={enDuda}
      queMuestra={a.catalogItemId}
      enLaDireccion
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={sigue && state === 'PENDING' ? 'Guardar y seguir' : 'Guardar'} mandandoDice={R.guardando} mandando={mandando} peligro={decision === 'CLEAR'} />
        </>
      }
    >
      {falla ? (
        <Falla texto={falla} />
      ) : yaSeDecidio ? (
        <p className="be-aparte" role="alert">
          Mientras lo mirabas, otra persona decidió sobre este alimento: ahora está «{decididoEnPalabras(state).toLowerCase()}». Si guardás, tu decisión reemplaza a la suya.
        </p>
      ) : null}
      <Parte titulo={cadaCuanto(a.composition).replace(/^c/, 'C')}>
        <LoQueTrae valores={loQueTrae(a)} cantidad={100} unidad={unidadDe(a.composition)} />
        <dl className="be-datos">
          <Dato nombre="Grupo" valor={a.foodGroup ? nombreDelGrupo(a.foodGroup) : null} falta="Sin grupo" />
          {state === 'PENDING' ? null : <Dato nombre={decididoEnPalabras(state)} valor={a.review.certification?.source ?? a.review.equivalent?.name ?? null} />}
        </dl>
      </Parte>
      <form ref={formulario} id={id} className="be-formulario be-admin-decidir" onSubmit={guardar} noValidate>
        <h3>Qué decidís</h3>
        <Segmento
          etiqueta="Qué decidís"
          valor={decision}
          opciones={opciones.map((d) => ({ valor: d, texto: DECIDIR[d] }))}
          alElegir={(d) => {
            if (quieto) return;
            marcar({});
            setDecision(d);
          }}
        />
        <p className="be-nota">{R.queQueda[decision]}</p>
        {decision === 'EQUIVALENT' ? <ElMismo de={a} cual={cual} error={errores.cual ?? null} espera={quieto} alElegir={setCual} /> : null}
        {decision === 'CLEAR' ? null : <Campo etiqueta={R.fuente} opcional={decision === 'EQUIVALENT'} ayuda="La tabla, la publicación o la etiqueta, con lo que haga falta para encontrarla." valor={fuente} alCambiar={setFuente} error={errores.fuente ?? null} maximo={TOPE_DE_LA_FUENTE} renglones={2} deshabilitado={quieto} />}
      </form>
    </Ventana>
  );
}

/** Elegir cuál de BE es, y ver los dos juntos. */
function ElMismo({ de: a, cual, error, espera, alElegir }: { de: AlimentoParaRevisar; cual: AlimentoVerificado | null; error: string | null; espera: boolean; alElegir: (v: AlimentoVerificado) => void }) {
  const id = useId();
  const [texto, setTexto] = useState(a.name);
  const buscado = usePausa(texto.trim(), UN_MOMENTO);
  const lista = useVerificados(buscado);
  return (
    <div className="be-admin-el-mismo">
      <Buscar etiqueta="Buscar entre los de BE" ayuda="Buscar entre los de BE" texto={texto} alEscribir={(t) => setTexto(t.slice(0, 80))} />
      {error ? (
        <p id={`${id}-error`} className="be-campo__error" role="alert">
          {error}
        </p>
      ) : null}
      {buscado ? (
        <ListaLeida lista={lista} que="los de BE" vacio={<p className="be-nota">{R.ningunVerificado}</p>} mientras={<span className="be-espera be-admin-que-viene" />}>
          {(filas) => (
            <fieldset className="be-admin-opciones" aria-describedby={error ? `${id}-error` : undefined}>
              <legend className="visualmente-oculto">Cuál de BE es</legend>
              {filas.map((v) => (
                <label key={v.catalogItemId}>
                  <input type="radio" name={id} checked={cual?.catalogItemId === v.catalogItemId} disabled={espera} aria-invalid={error ? true : undefined} onChange={() => alElegir(v)} />
                  <span>{v.name}</span>
                  <small>{conSuUnidad(v.composition.energyKcal, 'kcal')}</small>
                </label>
              ))}
              {filas.length >= VERIFICADOS_QUE_TRAE ? <p className="be-nota">Se ven {VERIFICADOS_QUE_TRAE}: si no está, escribí más de su nombre.</p> : null}
            </fieldset>
          )}
        </ListaLeida>
      ) : null}
      {cual ? <LosDosJuntos uno={{ dice: 'El que cargó', de: a }} otro={{ dice: 'El de BE', de: cual }} /> : null}
    </div>
  );
}

type ConValores = Pick<AlimentoParaRevisar, 'composition'>;
/** Los valores de dos alimentos, uno al lado del otro. */
export function LosDosJuntos({ uno, otro }: { uno: { readonly dice: string; readonly de: ConValores }; otro: { readonly dice: string; readonly de: ConValores } }) {
  const [a, b] = [loQueTrae(uno.de), loQueTrae(otro.de)];
  return (
    <table className="be-admin-compara">
      <caption>{unidadDe(uno.de.composition) === unidadDe(otro.de.composition) ? cadaCuanto(uno.de.composition).replace(/^c/, 'C') : 'Uno se mide en gramos y el otro en mililitros'}</caption>
      <thead>
        <tr>
          <td />
          <th scope="col">{uno.dice}</th>
          <th scope="col">{otro.dice}</th>
        </tr>
      </thead>
      <tbody>
        {NUTRIENTES.map((n) => (
          <tr key={n}>
            <th scope="row">{NUTRIENTE[n].nombre}</th>
            <td>{conSuUnidad(a[n], n)}</td>
            <td>{conSuUnidad(b[n], n)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
