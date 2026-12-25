'use client';

/**
 * Traer un producto por su código de barras, de Open Food Facts: una base abierta que carga la gente (UC-I07; B10-05 §18-§20).
 * - Primero se consulta y se mira: lo que contesta es **un candidato**, y nada dice que ya está en BE hasta que se decide.
 * - **Lo que no vino queda vacío y se dice:** nunca va un cero en su lugar. Cada valor muestra al lado el que trajo el proveedor, y si
 *   se lo cambió.
 * - Si ya lo trajo alguien, se usa ese: hay uno solo por producto, y es de todos (DL-141).
 * - Si no se sabe si quedó, lo único que se puede hacer es reintentar la misma decisión (09:253-262). Al cerrar con esa duda se vuelve
 *   a leer el catálogo: si quedó, está.
 */
import { camposCorregidosDeAlimento, COPY_INTEGRACIONES as COPY, ETIQUETA_DE_PROVEEDOR, leerNumero, motivoDeNumeroIlegible, type AlimentoCandidato, type CandidatoDeAlimento } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { enterAlQueFalta } from '../../../components/formulario';
import { numeroEnCampo } from '../../../lib/formato';
import { useTraerPorCodigo, type Decision, type Donde, type ElNuevo, type NoSeTrajo } from '../datos/alimentos';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { deQueFuente } from '../piezas/de-donde-sale';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { TOPE_DEL_NOMBRE } from '../plantillas/nombre';
import { ComoQueda, LoQueTrae } from './lo-que-trae';
import { cadaCuanto, conSuUnidad, deKilojoules, loQueTrae, unidadDe, valoresEscritos, type Nutriente } from './lectura';

const CODIGO = /^(\d{8}|\d{12,14})$/;
const TOPE_DEL_FUNDAMENTO = 500;
const NO_VINO = COPY.noVinoDelProveedor.replace(/^./, (letra) => letra.toUpperCase());
const VALORES = [
  { clave: 'kcal', campo: 'energyKcal', etiqueta: 'Calorías', unidad: 'kcal', nutriente: 'kcal' },
  { clave: 'p', campo: 'proteinG', etiqueta: 'Proteínas', unidad: 'g', nutriente: 'proteinas' },
  { clave: 'c', campo: 'carbohydrateG', etiqueta: 'Carbohidratos', unidad: 'g', nutriente: 'carbohidratos' },
  { clave: 'g', campo: 'fatG', etiqueta: 'Grasas', unidad: 'g', nutriente: 'grasas' },
] as const satisfies readonly { readonly clave: string; readonly campo: keyof AlimentoCandidato['composition']; readonly etiqueta: string; readonly unidad: string; readonly nutriente: Nutriente }[];
/** En el orden en que están en la pantalla. */
const CAMPOS = ['nombre', 'base', ...VALORES.map((v) => v.campo)] as const satisfies readonly Donde[];

interface Revisado {
  readonly nombre: string;
  readonly base: 'g' | 'ml' | null;
  readonly kcal: string;
  readonly p: string;
  readonly c: string;
  readonly g: string;
}
const comoVino = ({ name, composition: v }: AlimentoCandidato): Revisado => ({
  nombre: name ?? '',
  base: v.referenceAmount === null ? null : v.referenceAmount === '100ml' ? 'ml' : 'g',
  kcal: numeroEnCampo(v.energyKcal),
  p: numeroEnCampo(v.proteinG),
  c: numeroEnCampo(v.carbohydrateG),
  g: numeroEnCampo(v.fatG),
});

export function TraerPorCodigo({ token, sesionPerdida, alTraer, alCargarUno, alCerrar }: { token: string; sesionPerdida: SesionPerdida; alTraer: (nuevo: ElNuevo) => void; alCargarUno: () => void; alCerrar: () => void }) {
  const [deConsultar, deDecidir] = [useId(), useId()];
  const campo = useRef<HTMLInputElement>(null);
  const [codigo, setCodigo] = useState('');
  const [malCodigo, setMalCodigo] = useState<string | null>(null);
  const [candidato, setCandidato] = useState<CandidatoDeAlimento | null>(null);
  const [r, setR] = useState<Revisado | null>(null);
  const [malos, setMalos] = useState<Readonly<Partial<Record<Donde, string>>>>({});
  const [fundamento, setFundamento] = useState('');
  const [falla, setFalla] = useState<NoSeTrajo | null>(null);
  const [rechazado, setRechazado] = useState(false);
  /** La decisión que quedó sin saberse: mientras tanto no se cambia nada. */
  const [pendiente, setPendiente] = useState<Decision | null>(null);
  const { esperando, consultar, decidir, alIrse } = useTraerPorCodigo(token, sesionPerdida);
  const cerrado = falla?.por === 'CERRADO';
  const quieto = esperando || pendiente !== null || cerrado;
  const rationale = fundamento.trim() || null;
  const vino = candidato?.candidate ?? null;
  const yaEsta = candidato?.existingCatalogItem ?? null;
  const tocado = vino !== null && r !== null && !cerrado && (rationale !== null || JSON.stringify(r) !== JSON.stringify(comoVino(vino)));

  const buscar = async (e: FormEvent) => {
    e.preventDefault();
    if (esperando || pendiente) return;
    const limpio = codigo.replace(/[\s-]+/g, '');
    if (!CODIGO.test(limpio)) {
      setMalCodigo('Son 8, 12, 13 o 14 números, sin letras.');
      return campo.current?.focus();
    }
    setMalCodigo(null);
    if (tocado) return setFalla({ por: 'OTRO', noSePudo: 'Corregiste este y todavía no lo importaste. Importalo o rechazalo antes de consultar otro: si no, se pierde lo que corregiste.' });
    setFalla(null);
    setRechazado(false);
    const contesto = await consultar(limpio);
    if (!contesto) return;
    if ('por' in contesto) return setFalla(contesto);
    setCandidato(contesto.candidato);
    setR(comoVino(contesto.candidato.candidate));
    setMalos({});
    setFundamento('');
  };
  const resolver = async (d: Decision) => {
    if (!candidato) return;
    setFalla(null);
    setMalos({});
    const quedo = await decidir(candidato.candidateId, d);
    if (!quedo) return;
    if ('por' in quedo) {
      setPendiente(quedo.por === 'INCIERTO' ? d : null);
      if (quedo.por === 'VALORES') setMalos(quedo.donde);
      return setFalla(quedo);
    }
    setPendiente(null);
    if (quedo.nuevo) return alTraer(quedo.nuevo);
    setCandidato(null);
    setR(null);
    setCodigo('');
    setRechazado(true);
    campo.current?.focus();
  };

  const enNumero = (texto: string): number | null => leerNumero(texto);
  const revisado: AlimentoCandidato | null = r && {
    name: r.nombre.trim() || null,
    composition: { referenceAmount: r.base === null ? null : `100${r.base}`, energyKcal: enNumero(r.kcal), proteinG: enNumero(r.p), carbohydrateG: enNumero(r.c), fatG: enNumero(r.g) },
  };
  const corregidos = vino && revisado ? camposCorregidosDeAlimento(vino, revisado) : [];

  /** Lo que falta o no se entiende, en cada campo. */
  const problemas: Partial<Record<Donde, string>> = {};
  if (r) {
    if (!r.nombre.trim()) problemas.nombre = 'Falta el nombre del alimento.';
    if (r.base === null) problemas.base = COPY.faltaLaBase;
    for (const { clave, campo: donde } of VALORES) {
      const n = enNumero(r[clave]);
      if (r[clave].trim() === '') problemas[donde] = 'Falta: completalo con la etiqueta.';
      else if (n === null) problemas[donde] = motivoDeNumeroIlegible(r[clave]);
      else if (n < 0) problemas[donde] = 'No puede ser menor que cero.';
    }
  }
  const faltan = CAMPOS.filter((c) => problemas[c]);
  const incorporar = (e: FormEvent) => {
    e.preventDefault();
    if (quieto || !revisado) return;
    if (faltan.length > 0) {
      setMalos(problemas);
      return document.getElementById(`${deDecidir}-${faltan[0]}`)?.focus();
    }
    void resolver({ decision: 'IMPORT', reviewedContent: revisado, rationale });
  };
  const poner = (c: Partial<Revisado>, donde: Donde) => {
    setR((antes) => (antes ? { ...antes, ...c } : antes));
    setMalos(({ [donde]: _, ...los }) => los);
  };
  const etiquetaDe = (nombre: string, donde: string): string => (corregidos.includes(donde) ? `${nombre} · ${COPY.corregido.toLowerCase()}` : nombre);
  const kcal = r ? enNumero(r.kcal) : null;

  return (
    <Ventana
      titulo="Traer por código de barras"
      bajada={`De ${ETIQUETA_DE_PROVEEDOR.OPEN_FOOD_FACTS}, una base abierta que carga la gente. Lo revisás antes de sumarlo, y queda para todos los profesionales.`}
      ancho={candidato && !yaEsta ? 'grande' : 'media'}
      enviando={esperando}
      sinGuardar={pendiente || tocado ? 'la revisión de este alimento' : null}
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
              <button type="button" className="be-boton" {...siNoEspera(quieto, () => void resolver({ decision: 'IMPORT', reviewedContent: loDelCatalogo(yaEsta), rationale: null }))}>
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
        <Campo etiqueta="El código" ayuda={COPY.ayudaCodigoDeBarras} soloCifras valor={codigo} alCambiar={setCodigo} maximo={20} error={malCodigo} referencia={campo} deshabilitado={esperando || pendiente !== null} />
        <button type="submit" className="be-boton be-boton--secundario" aria-disabled={esperando || pendiente !== null || undefined}>
          {esperando && !candidato ? 'Consultando…' : COPY.consultar}
        </button>
      </form>
      {falla ? <Falla texto={falla.noSePudo} alCerrar={pendiente ? undefined : () => setFalla(null)} /> : null}
      {falla?.por === 'CAIDO' || falla?.por === 'NO_EXISTE' ? (
        <button type="button" className="be-boton be-boton--secundario" onClick={alCargarUno}>
          Cargarlo a mano
        </button>
      ) : null}
      {rechazado ? (
        <p className="be-nota" role="status">
          {COPY.rechazado}
        </p>
      ) : null}
      {candidato && vino && r ? (
        <section className="be-candidato" aria-labelledby={`${deDecidir}-titulo`}>
          <h3 id={`${deDecidir}-titulo`}>{yaEsta ? COPY.yaEstaEnElCatalogo : COPY.candidatoTitulo}</h3>
          {pendiente ? null : <p className="be-nota">{yaEsta ? COPY.yaEstaElAlimento : COPY.candidatoAviso}</p>}
          {yaEsta ? (
            <div className="be-como-queda">
              <h3>
                {yaEsta.name} <small>{cadaCuanto(yaEsta.composition)}</small>
              </h3>
              <LoQueTrae valores={loQueTrae(yaEsta)} cantidad={100} unidad={unidadDe(yaEsta.composition)} />
            </div>
          ) : (
            <form
              id={deDecidir}
              className="be-cargar"
              onSubmit={incorporar}
              noValidate
              onKeyDown={(e) =>
                enterAlQueFalta(
                  e,
                  faltan.map((c) => `${deDecidir}-${c}`),
                )
              }
            >
              <div className="be-formulario">
                <Campo
                  id={`${deDecidir}-nombre`}
                  etiqueta={etiquetaDe('Nombre', 'name')}
                  ayuda={`${COPY.datoDelProveedor}: ${vino.name ?? COPY.noVinoDelProveedor}`}
                  valor={r.nombre}
                  alCambiar={(v) => poner({ nombre: v }, 'nombre')}
                  maximo={TOPE_DEL_NOMBRE}
                  error={malos.nombre ?? null}
                  deshabilitado={quieto}
                />
                <div id={`${deDecidir}-base`} className="be-base" tabIndex={-1}>
                  <span aria-hidden="true">{etiquetaDe(COPY.base, 'composition.referenceAmount')}</span>
                  <Segmento
                    etiqueta={COPY.base}
                    valor={r.base ?? ''}
                    opciones={[
                      { valor: 'g', texto: COPY.cada100g },
                      { valor: 'ml', texto: COPY.cada100ml },
                    ]}
                    alElegir={(base) => (quieto || base === '' ? undefined : poner({ base }, 'base'))}
                  />
                  {malos.base ? (
                    <p className="be-campo__error" role="alert">
                      {malos.base}
                    </p>
                  ) : vino.composition.referenceAmount === null ? (
                    <p className="be-nota">
                      {ETIQUETA_DE_PROVEEDOR[candidato.provider]} {COPY.baseNoDeclarada}.
                    </p>
                  ) : null}
                </div>
                <div className="be-valores">
                  {VALORES.map(({ clave, campo: donde, etiqueta, unidad, nutriente }) => (
                    <Campo
                      key={clave}
                      id={`${deDecidir}-${donde}`}
                      etiqueta={etiquetaDe(etiqueta, `composition.${donde}`)}
                      unidad={unidad}
                      ayuda={vino.composition[donde] === null ? NO_VINO : `Vino: ${conSuUnidad(vino.composition[donde], nutriente)}`}
                      valor={r[clave]}
                      alCambiar={(v) => poner({ [clave]: v }, donde)}
                      maximo={7}
                      error={malos[donde] ?? null}
                      deshabilitado={quieto}
                    />
                  ))}
                </div>
              </div>
              <ComoQueda valores={valoresEscritos({ ...r, fibra: '' }, 100)} unidad={r.base} alPasarAKcal={kcal === null || quieto ? null : () => poner({ kcal: numeroEnCampo(deKilojoules(kcal)) }, 'energyKcal')} />
              <div className="be-formulario">
                <Campo etiqueta="Fundamento de la decisión" opcional valor={fundamento} alCambiar={setFundamento} maximo={TOPE_DEL_FUNDAMENTO} renglones={2} deshabilitado={quieto} />
              </div>
            </form>
          )}
          <p className="be-nota">{deQueFuente(candidato, 'producto', yaEsta && { entro: yaEsta.externalSource?.receivedAt ?? null })}</p>
        </section>
      ) : null}
    </Ventana>
  );
}

/** Sus propios valores, sin la fibra, que un candidato no lleva: al usar el que ya está no se cambia nada. */
const loDelCatalogo = ({ name, composition: { fiberG: _, ...composition } }: NonNullable<CandidatoDeAlimento['existingCatalogItem']>): AlimentoCandidato => ({ name, composition });
