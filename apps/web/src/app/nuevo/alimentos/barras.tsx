'use client';

/**
 * Traer un producto por su código de barras, de Open Food Facts: una base abierta que carga la gente (UC-I07; B10-05 §18-§20).
 * - Primero se consulta y se mira: lo que contesta es **un candidato**, y nada dice que ya está en BE hasta que se decide.
 * - **Lo que no vino queda vacío y se dice:** nunca va un cero en su lugar. Cada valor muestra al lado el que trajo el proveedor, y si
 *   se lo cambió.
 * - **Lo que se importa es lo que se está mirando:** al consultar otro código, el de antes se va, también si la consulta falla.
 * - **Queda para todos los profesionales:** un valor que no puede ser o un nombre que no entra se corrige antes de importarlo.
 * - **Con la cámara**, donde el navegador sabe leer códigos (`codigo-de-barras.ts`): al leerlo se consulta solo, igual que si se lo
 *   hubiera escrito. Se escribe siempre que se quiera, también con la cámara abierta.
 * - Si ya lo trajo alguien, se usa ese: hay uno solo por producto, y es de todos (DL-141).
 * - Si no se sabe si quedó, lo único que se puede hacer es reintentar la misma decisión (09:253-262). Al cerrar con esa duda se vuelve
 *   a leer el catálogo: si quedó, está.
 */
import { camposCorregidosDeAlimento, COPY_INTEGRACIONES as COPY, ETIQUETA_DE_PROVEEDOR, leerNumero, motivoDeNumeroIlegible, type AlimentoCandidato, type CandidatoDeAlimento } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Icono } from '../../../components/icono';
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
import { Escaner } from './escaner';
import { ComoQueda, LoQueTrae } from './lo-que-trae';
import { cadaCuanto, conSuUnidad, deKilojoules, elMasGrande, loQueNoEntra, loQueTrae, NUTRIENTE, unidadDe, valoresEscritos, type Nutriente } from './lectura';

const CODIGO = /^(\d{8}|\d{12,14})$/;
const TOPE_DEL_FUNDAMENTO = 500;
const SIN_IMPORTAR: NoSeTrajo = { por: 'OTRO', noSePudo: 'Corregiste este y todavía no lo importaste. Importalo o rechazalo antes de consultar otro: si no, se pierde lo que corregiste.' };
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

export function TraerPorCodigo({
  token,
  sesionPerdida,
  conCamara,
  alTraer,
  alCargarUno,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  /** En este equipo se puede leer con la cámara (`useSePuedeEscanear`). */
  conCamara: boolean;
  alTraer: (nuevo: ElNuevo) => void;
  alCargarUno: () => void;
  alCerrar: () => void;
}) {
  const [deConsultar, deDecidir] = [useId(), useId()];
  const campo = useRef<HTMLInputElement>(null);
  const abrirLaCamara = useRef<HTMLButtonElement>(null);
  const [escaneando, setEscaneando] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [malCodigo, setMalCodigo] = useState<string | null>(null);
  const [candidato, setCandidato] = useState<CandidatoDeAlimento | null>(null);
  const [r, setR] = useState<Revisado | null>(null);
  /** Lo que no aceptó BE, hasta que se lo cambia. Lo que se ve desde acá está en `problemas`. */
  const [malos, setMalos] = useState<Readonly<Partial<Record<Donde, string>>>>({});
  /** Lo que falta se marca recién al querer importarlo. */
  const [seIntento, setSeIntento] = useState(false);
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

  const soltar = () => {
    setCandidato(null);
    setR(null);
    setMalos({});
    setSeIntento(false);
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
    setEscaneando(false);
    const limpio = codigo.replace(/[\s-]+/g, '');
    if (!CODIGO.test(limpio)) {
      quitarElAviso();
      setRechazado(false);
      setMalCodigo('Son 8, 12, 13 o 14 números, sin letras.');
      return campo.current?.focus();
    }
    await traerEste(limpio);
  };
  const traerEste = async (limpio: string) => {
    setMalCodigo(null);
    if (tocado) return setFalla(SIN_IMPORTAR);
    quitarElAviso();
    setRechazado(false);
    const contesto = await consultar(limpio);
    if (!contesto) return;
    soltar();
    if ('por' in contesto) return setFalla(contesto);
    setCandidato(contesto.candidato);
    setR(comoVino(contesto.candidato.candidate));
  };
  /** El mismo botón la abre y la apaga: el foco no se mueve, y en un teléfono no aparece el teclado. */
  const escanear = () => {
    if (escaneando) return setEscaneando(false);
    if (tocado) return setFalla(SIN_IMPORTAR);
    quitarElAviso();
    setRechazado(false);
    setMalCodigo(null);
    setEscaneando(true);
  };
  const resolver = async (d: Decision) => {
    if (!candidato) return;
    setEscaneando(false);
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
    soltar();
    setCodigo('');
    setRechazado(true);
    campo.current?.focus();
  };

  /** Donde se puede escanear, primero va eso: con el foco en el campo, el teclado del teléfono taparía media ventana. */
  const [primero] = useState(() => (conCamara ? abrirLaCamara : campo));
  const enNumero = (texto: string): number | null => leerNumero(texto);
  const revisado: AlimentoCandidato | null = r && {
    name: r.nombre.trim() || null,
    composition: { referenceAmount: r.base === null ? null : `100${r.base}`, energyKcal: enNumero(r.kcal), proteinG: enNumero(r.p), carbohydrateG: enNumero(r.c), fatG: enNumero(r.g) },
  };
  const corregidos = vino && revisado ? camposCorregidosDeAlimento(vino, revisado) : [];

  /** Lo que falta, no se entiende o no puede ser, en cada campo. */
  const problemas: Partial<Record<Donde, string>> = {};
  if (r) {
    if (!r.nombre.trim()) problemas.nombre = 'Falta el nombre del alimento.';
    else if (r.nombre.trim().length > TOPE_DEL_NOMBRE) problemas.nombre = COPY.nombreLargo;
    if (r.base === null) problemas.base = COPY.faltaLaBase;
    for (const { clave, campo: donde } of VALORES) {
      const n = enNumero(r[clave]);
      if (r[clave].trim() === '') problemas[donde] = 'Falta: completalo con la etiqueta.';
      else if (n === null) problemas[donde] = motivoDeNumeroIlegible(r[clave]);
      else if (n < 0) problemas[donde] = 'No puede ser menor que cero.';
    }
    const escritos = valoresEscritos({ ...r, fibra: '' }, 100);
    const suman = loQueNoEntra(escritos, r.base);
    const elDeMas = suman === null ? undefined : VALORES.find((v) => v.nutriente === elMasGrande(escritos));
    if (elDeMas) problemas[elDeMas.campo] = `Con los otros dos suman ${conSuUnidad(suman, 'grasas')}: no entran en 100 g.`;
    if (escritos.kcal !== null && escritos.kcal > NUTRIENTE.kcal.tope) problemas.energyKcal = `Nada trae más de ${conSuUnidad(NUTRIENTE.kcal.tope, 'kcal')} cada 100 ${r.base ?? 'g'}. Fijate si son kilojoules.`;
  }
  const faltan = CAMPOS.filter((c) => problemas[c]);
  const incorporar = (e: FormEvent) => {
    e.preventDefault();
    if (quieto || !revisado) return;
    if (faltan.length > 0) {
      setSeIntento(true);
      return document.getElementById(`${deDecidir}-${faltan[0]}`)?.focus();
    }
    void resolver({ decision: 'IMPORT', reviewedContent: revisado, rationale });
  };
  const poner = (c: Partial<Revisado>, donde: Donde) => {
    setR((antes) => (antes ? { ...antes, ...c } : antes));
    setMalos(({ [donde]: _, ...los }) => los);
  };
  /** Lo que se marca: al querer importarlo, todo lo que falta; un nombre que no entra, desde que llega. */
  const marca = (donde: Donde): string | null => malos[donde] ?? (seIntento || problemas[donde] === COPY.nombreLargo ? (problemas[donde] ?? null) : null);
  const etiquetaDe = (nombre: string, donde: string): string => (corregidos.includes(donde) ? `${nombre} · ${COPY.corregido.toLowerCase()}` : nombre);
  const kcal = r ? enNumero(r.kcal) : null;

  return (
    <Ventana
      titulo="Traer por código de barras"
      bajada={`De ${ETIQUETA_DE_PROVEEDOR.OPEN_FOOD_FACTS}, una base abierta que carga la gente. Lo revisás antes de sumarlo, y queda para todos los profesionales.`}
      ancho={candidato && !yaEsta ? 'grande' : 'media'}
      enviando={esperando}
      sinGuardar={pendiente || tocado ? 'la revisión de este alimento' : null}
      enDuda={pendiente !== null}
      enfocar={primero}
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
      {conCamara ? (
        <button ref={abrirLaCamara} type="button" className="be-boton be-boton--secundario be-escaner__abrir" aria-expanded={escaneando} {...siNoEspera(esperando || pendiente !== null, escanear)}>
          <Icono nombre={escaneando ? 'cerrar' : 'camara'} />
          {escaneando ? 'Dejar de escanear' : 'Escanear con la cámara'}
        </button>
      ) : null}
      {escaneando ? (
        <Escaner
          alLeer={(leido) => {
            setEscaneando(false);
            setCodigo(leido);
            void traerEste(leido);
          }}
          alFallar={(noSePudo) => {
            setEscaneando(false);
            setFalla({ por: 'OTRO', noSePudo });
          }}
          alDejar={() => setEscaneando(false)}
        />
      ) : null}
      <form id={deConsultar} className="be-consultar" onSubmit={(e) => void buscar(e)} noValidate>
        <Campo etiqueta="El código" ayuda={COPY.ayudaCodigoDeBarras} soloCifras valor={codigo} alCambiar={setCodigo} maximo={20} error={malCodigo} referencia={campo} deshabilitado={esperando || pendiente !== null} />
        <button type="submit" className="be-boton be-boton--secundario" aria-disabled={esperando || pendiente !== null || undefined}>
          {esperando && !candidato ? 'Consultando…' : COPY.consultar}
        </button>
      </form>
      {falla ? <Falla texto={falla.noSePudo} alCerrar={pendiente ? undefined : quitarElAviso} /> : null}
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
                  error={marca('nombre')}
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
                  {marca('base') ? (
                    <p className="be-campo__error" role="alert">
                      {marca('base')}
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
                      error={marca(donde)}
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
