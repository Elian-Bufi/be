'use client';

/**
 * Traer un ejercicio de wger, el catálogo abierto del que salió la mayoría de los de BE (UC-I07; B10-05 §18-§20).
 * - Primero se consulta y se mira: lo que contesta wger es **un candidato**, y nada dice que ya está en BE hasta que se decide.
 * - **Lo que se importa es lo que se está mirando:** al consultar otro número, el de antes se va, también si la consulta falla.
 * - Sus músculos y su material se muestran como dato de wger: no se copian como músculos de BE (REG-06-139).
 * - Si ya lo trajo alguien, se usa ese: hay uno solo por ejercicio de wger, y es de todos (DL-141).
 * - Si no se sabe si quedó, lo único que se puede hacer es reintentar la misma decisión (09:253-262). Al cerrar con esa duda se vuelve
 *   a leer el catálogo: si quedó, está.
 */
import { camposCorregidosDeEjercicio, COPY_INTEGRACIONES as COPY, type CandidatoDeEjercicio } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useTraerDeWger, type Decision, type ElNuevo, type NoSeTrajo } from '../datos/ejercicios';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { deQueFuente } from '../piezas/de-donde-sale';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { TOPE_DEL_NOMBRE } from '../plantillas/nombre';

const NUMERO = /^[1-9]\d{0,8}$/;
const TOPE_DEL_FUNDAMENTO = 500;
const NO_VINO = COPY.noVinoDelProveedor.replace(/^./, (letra) => letra.toUpperCase());

export function TraerDeWger({ token, sesionPerdida, alTraer, alCrearUno, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alTraer: (nuevo: ElNuevo) => void; alCrearUno: () => void; alCerrar: () => void }) {
  const [deConsultar, deDecidir] = [useId(), useId()];
  const campo = useRef<HTMLInputElement>(null);
  const [numero, setNumero] = useState('');
  const [malNumero, setMalNumero] = useState<string | null>(null);
  const [candidato, setCandidato] = useState<CandidatoDeEjercicio | null>(null);
  const [nombre, setNombre] = useState('');
  const [malNombre, setMalNombre] = useState<string | null>(null);
  const [fundamento, setFundamento] = useState('');
  const [falla, setFalla] = useState<NoSeTrajo | null>(null);
  const [rechazado, setRechazado] = useState(false);
  /** La decisión que quedó sin saberse: mientras tanto no se cambia nada. */
  const [pendiente, setPendiente] = useState<Decision | null>(null);
  const { esperando, consultar, decidir, alIrse } = useTraerDeWger(token, sesionPerdida);
  const cerrado = falla?.por === 'CERRADO';
  const quieto = esperando || pendiente !== null || cerrado;
  const rationale = fundamento.trim() || null;
  const corregido = candidato !== null && !cerrado && (rationale !== null || nombre.trim() !== (candidato.candidate.name ?? '').trim());
  const noEntra = nombre.trim().length > TOPE_DEL_NOMBRE;

  const soltar = () => {
    setCandidato(null);
    setMalNombre(null);
    setFundamento('');
  };
  /** Uno que venció o ya se resolvió se va con su aviso: sin él parecería que todavía se puede decidir. */
  const quitarElAviso = () => {
    if (cerrado) soltar();
    setFalla(null);
  };
  const buscar = async (e: FormEvent) => {
    e.preventDefault();
    if (esperando || pendiente) return;
    const limpio = numero.trim();
    if (!NUMERO.test(limpio)) {
      quitarElAviso();
      setRechazado(false);
      setMalNumero('Escribí el número del ejercicio, sin letras ni espacios.');
      return campo.current?.focus();
    }
    setMalNumero(null);
    if (corregido) return setFalla({ por: 'OTRO', noSePudo: 'Corregiste este y todavía no lo importaste. Importalo o rechazalo antes de consultar otro: si no, se pierde lo que corregiste.' });
    quitarElAviso();
    setRechazado(false);
    const r = await consultar(limpio);
    if (!r) return;
    soltar();
    if ('por' in r) return setFalla(r);
    setCandidato(r.candidato);
    setNombre(r.candidato.candidate.name ?? '');
  };
  const resolver = async (d: Decision) => {
    if (!candidato) return;
    setFalla(null);
    setMalNombre(null);
    const r = await decidir(candidato.candidateId, d);
    if (!r) return;
    if ('por' in r) {
      setPendiente(r.por === 'INCIERTO' ? d : null);
      if (r.por === 'NOMBRE') setMalNombre(r.noSePudo);
      return setFalla(r.por === 'NOMBRE' ? { por: 'NOMBRE', noSePudo: COPY.faltaCompletar } : r);
    }
    setPendiente(null);
    if (r.nuevo) return alTraer(r.nuevo);
    soltar();
    setNumero('');
    setRechazado(true);
    campo.current?.focus();
  };
  const incorporar = (e: FormEvent) => {
    e.preventDefault();
    if (quieto) return;
    if (!nombre.trim()) return setMalNombre('Falta el nombre del ejercicio.');
    if (noEntra) return setMalNombre(COPY.nombreLargo);
    void resolver({ decision: 'IMPORT', reviewedContent: { name: nombre.trim() }, rationale });
  };

  const c = candidato?.candidate;
  const yaEsta = candidato?.existingExercise ?? null;
  const lista = (xs: readonly string[]) => (xs.length > 0 ? xs.join(', ') : NO_VINO);
  return (
    <Ventana
      titulo="Traer uno de wger"
      bajada="Es un catálogo abierto de ejercicios. Entra con su nombre y su licencia: los músculos y la imagen los carga BE después."
      enviando={esperando}
      sinGuardar={pendiente || corregido ? 'la revisión de este ejercicio' : null}
      enDuda={pendiente !== null}
      enfocar={campo}
      alCerrar={() => {
        alIrse();
        alCerrar();
      }}
      pie={
        candidato ? (
          <>
            <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(quieto, () => void resolver({ decision: 'REJECT', rationale }))}>
              {COPY.rechazar}
            </button>
            {pendiente ? (
              <button type="button" className="be-boton" {...siNoEspera(esperando, () => void resolver(pendiente))}>
                {COPY.reintentar}
              </button>
            ) : yaEsta ? (
              <button type="button" className="be-boton" {...siNoEspera(quieto, () => void resolver({ decision: 'IMPORT', reviewedContent: { name: yaEsta.name }, rationale: null }))}>
                {COPY.usarElDelCatalogo}
              </button>
            ) : (
              <button type="submit" form={deDecidir} className="be-boton" aria-disabled={quieto || undefined}>
                {COPY.importarABe}
              </button>
            )}
          </>
        ) : (
          <Cancelar />
        )
      }
    >
      <form id={deConsultar} className="be-consultar" onSubmit={(e) => void buscar(e)} noValidate>
        <Campo etiqueta="Su número en wger" ayuda={COPY.ayudaNumeroDeWger} valor={numero} alCambiar={setNumero} maximo={9} error={malNumero} referencia={campo} deshabilitado={esperando || pendiente !== null} />
        <button type="submit" className="be-boton be-boton--secundario" aria-disabled={esperando || pendiente !== null || undefined}>
          {esperando && !candidato ? 'Consultando…' : COPY.consultar}
        </button>
      </form>
      {falla ? <Falla texto={falla.noSePudo} alCerrar={pendiente ? undefined : quitarElAviso} /> : null}
      {falla?.por === 'CAIDO' ? (
        <button type="button" className="be-boton be-boton--secundario" onClick={alCrearUno}>
          Crearlo a mano
        </button>
      ) : null}
      {rechazado ? (
        <p className="be-nota" role="status">
          {COPY.rechazado}
        </p>
      ) : null}
      {candidato && c ? (
        <section className="be-candidato" aria-labelledby={`${deDecidir}-titulo`}>
          <h3 id={`${deDecidir}-titulo`}>{yaEsta ? COPY.yaEstaEnElCatalogo : COPY.candidatoTitulo}</h3>
          {pendiente ? null : <p className="be-nota">{yaEsta ? COPY.yaEstaElEjercicio : COPY.candidatoAviso}</p>}
          {yaEsta ? (
            <p>
              <strong>{yaEsta.name}</strong>
            </p>
          ) : (
            <form id={deDecidir} className="be-formulario" onSubmit={incorporar} noValidate>
              <Campo
                etiqueta={camposCorregidosDeEjercicio(c, { name: nombre }).includes('name') ? `Nombre · ${COPY.corregido.toLowerCase()}` : 'Nombre'}
                ayuda={
                  <>
                    {COPY.datoDelProveedor}: {c.name ?? COPY.noVinoDelProveedor}.{c.nameLanguage === 'en' ? ` ${COPY.nombreEnIngles}` : ''}
                  </>
                }
                valor={nombre}
                alCambiar={(v) => {
                  setNombre(v);
                  setMalNombre(null);
                }}
                maximo={TOPE_DEL_NOMBRE}
                error={malNombre ?? (noEntra ? COPY.nombreLargo : null)}
                deshabilitado={quieto}
              />
              <dl className="be-datos">
                <div>
                  <dt>{COPY.categoriaDelProveedor}</dt>
                  <dd>{c.category ?? NO_VINO}</dd>
                </div>
                <div>
                  <dt>{COPY.musculosDelProveedor}</dt>
                  <dd>{lista([...c.primaryMuscles, ...c.secondaryMuscles])}</dd>
                </div>
                <div>
                  <dt>{COPY.materialDelProveedor}</dt>
                  <dd>{lista(c.equipment)}</dd>
                </div>
              </dl>
              <Campo etiqueta="Fundamento de la decisión" opcional valor={fundamento} alCambiar={setFundamento} maximo={TOPE_DEL_FUNDAMENTO} renglones={2} deshabilitado={quieto} />
            </form>
          )}
          <p className="be-nota">{deQueFuente(candidato, 'ejercicio', yaEsta && { entro: yaEsta.externalSource?.receivedAt ?? null })}</p>
        </section>
      ) : null}
    </Ventana>
  );
}
