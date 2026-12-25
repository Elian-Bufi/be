'use client';

/**
 * Cargar un alimento tuyo: a mano, a partir de otro («Hacer mi copia»: el de BE no se toca), o corregir uno que ya cargaste.
 * - **Se copia la etiqueta como viene:** si dice lo que trae una porción, se pone cuánto pesa y BE lo pasa a 100. Esa porción queda
 *   además como medida casera, y se puede cambiar.
 * - **Al costado se ve cómo va quedando** y lo que conviene mirar otra vez: unos kilojoules puestos como calorías, un número de más.
 *   Nada de eso frena: quien carga es quien tiene la etiqueta.
 * - **Corregir hace una versión nueva.** Los planes, las recetas y los registros siguen con la que citaban.
 * - **Si se corta la conexión,** reintentar no carga otro (`datos/una-vez.ts`), aunque mientras tanto se haya cambiado algo.
 */
import { COPY_ALIMENTOS, COPY_MIS_ALIMENTOS, leerNumero, motivoDeNumeroIlegible, NOMBRE_DE_LA_MEDIDA, numero, TIPOS_DE_MEDIDA_CASERA, type AlimentoPropio } from '@be/domain';
import { useId, useRef, useState, type FormEvent } from 'react';
import { enterAlQueFalta } from '../../../components/formulario';
import { numeroEnCampo } from '../../../lib/formato';
import { ALIMENTO_EN_BLANCO, alimentoEscrito, valoresDelAlimento, type AlimentoEscrito } from '../../pro/advisees/nutrition/valores-del-alimento';
import { useCargarUno, useCorregirUno, type Cargado } from '../datos/alimentos';
import type { NoSePudo } from '../datos/habituales';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Segmento } from '../piezas/segmento';
import { Cancelar, Ventana } from '../piezas/ventana';
import { nombreDeLaCopia, TOPE_DEL_NOMBRE } from '../plantillas/nombre';
import { ElegirGrupo } from './grupos';
import { ComoQueda } from './lo-que-trae';
import { deKilojoules, elQueSeLlamaAsi, elVerificadoIgual, llevarACien, TOPE_DE_LA_CANTIDAD, unidadDe, valoresEscritos, type Alimento, type LoQueSeCarga } from './lectura';

export function CargarUno({ token, sesionPerdida, desde, todos, alCargar, alAbrir, alCerrar }: { token: string; sesionPerdida: SesionPerdida; /** De cuál se copia. */ desde: Alimento | null; todos: readonly Alimento[]; alCargar: (nuevo: Cargado) => void; alAbrir: (catalogItemId: string) => void; alCerrar: () => void }) {
  const { guardando, cargar, alIrse } = useCargarUno(token, sesionPerdida);
  return (
    <Formulario
      titulo={desde ? 'Hacer mi copia' : 'Cargar un alimento'}
      bajada={desde ? `Arranca de «${desde.name}», que queda como está.` : 'Para uno que no está en el catálogo. Los datos salen de la etiqueta o de una tabla.'}
      desde={desde ? { ...alimentoEscrito({ name: nombreDeLaCopia(desde.name), composition: desde.composition, foodGroup: desde.grupo, householdMeasures: desde.medidas }), unidad: unidadDe(desde.composition) } : null}
      losDemas={todos}
      guardando={guardando}
      boton={desde ? 'Guardar mi copia' : 'Cargar el alimento'}
      sinGuardar="el alimento nuevo"
      alAbrir={(catalogItemId) => {
        alIrse();
        alAbrir(catalogItemId);
      }}
      alCerrar={() => {
        alIrse();
        alCerrar();
      }}
      guardar={async (lo) => {
        const r = await cargar(lo);
        if (r && 'noSePudo' in r) return r;
        if (r) alCargar(r);
        return null;
      }}
    />
  );
}

export function CorregirUno({ token, sesionPerdida, propio: ahora, todos, alCorregir, alCerrar }: { token: string; sesionPerdida: SesionPerdida; propio: AlimentoPropio; todos: readonly Alimento[]; alCorregir: (como: AlimentoPropio) => void; alCerrar: () => void }) {
  const { guardando, corregir, alIrse } = useCorregirUno(token, sesionPerdida);
  // Se corrige la versión que se abrió: si en el medio cambió en otro lado, primero se dice qué hay ahora. Recién ahí se la puede pisar.
  const [propio, setPropio] = useState(ahora);
  /** Como estaba al abrirla: el grupo y las medidas se mandan solo si se los tocó. */
  const [abierto] = useState(ahora);
  return (
    <Formulario
      titulo={COPY_MIS_ALIMENTOS.corregirTitulo(propio.name)}
      bajada={`${COPY_MIS_ALIMENTOS.corregirQuePasa(propio.versionNumber + 1)}${propio.review.state === 'CERTIFIED' ? ` ${COPY_MIS_ALIMENTOS.verificadoVuelveARevision}` : ''}`}
      desde={{ ...alimentoEscrito(propio), unidad: unidadDe(propio.composition) }}
      losDemas={todos.filter((a) => a.catalogItemId !== propio.catalogItemId)}
      guardando={guardando}
      boton={COPY_MIS_ALIMENTOS.guardarCorreccion}
      sinGuardar="la corrección"
      conGrupo={propio.foodGroup !== null}
      alAbrir={null}
      alCerrar={() => {
        alIrse();
        alCerrar();
      }}
      guardar={async (lo) => {
        const r = await corregir(propio, lo, abierto);
        if (r && 'noSePudo' in r) {
          setPropio(r.ahora);
          return r;
        }
        if (r) alCorregir(r.como);
        return null;
      }}
    />
  );
}

/** Lo que se escribe, y en qué se mide. */
type Escrito = AlimentoEscrito & { readonly unidad: 'g' | 'ml' };
const EN_BLANCO: Escrito = { ...ALIMENTO_EN_BLANCO, unidad: 'g' };
const CIEN = '100';

const VALORES = [
  { clave: 'kcal', etiqueta: 'Calorías', unidad: 'kcal' },
  { clave: 'p', etiqueta: 'Proteínas', unidad: 'g' },
  { clave: 'c', etiqueta: 'Carbohidratos', unidad: 'g' },
  { clave: 'g', etiqueta: 'Grasas', unidad: 'g' },
  { clave: 'fibra', etiqueta: 'Fibra', unidad: 'g' },
] as const;
/** En el orden en que están en la pantalla. */
const CAMPOS = ['nombre', 'de', ...VALORES.map((v) => v.clave), ...TIPOS_DE_MEDIDA_CASERA.map((t) => `medida-${t}` as const)] as const;
type Clave = (typeof CAMPOS)[number];

function Formulario({
  titulo,
  bajada,
  desde,
  losDemas,
  guardando,
  boton,
  sinGuardar,
  conGrupo = false,
  alAbrir,
  alCerrar,
  guardar,
}: {
  titulo: string;
  bajada: string;
  desde: Escrito | null;
  losDemas: readonly Alimento[];
  guardando: boolean;
  boton: string;
  sinGuardar: string;
  /** Ya tiene un grupo: se cambia por otro, y no se lo puede dejar sin ninguno. */
  conGrupo?: boolean;
  /** Abrir uno que ya está, en lugar de cargar otro igual. */
  alAbrir: ((catalogItemId: string) => void) | null;
  alCerrar: () => void;
  /** Lo guarda y dice por qué no se pudo; `null`: quedó. */
  guardar: (lo: LoQueSeCarga) => Promise<NoSePudo | null>;
}) {
  const id = useId();
  const nombre = useRef<HTMLInputElement>(null);
  const [tenia] = useState<Escrito>(desde ?? EN_BLANCO);
  const [e, setE] = useState<Escrito>(tenia);
  const [de, setDe] = useState(CIEN);
  /** Qué campos ya se soltaron: un número a medio escribir no se marca. */
  const [soltados, setSoltados] = useState<ReadonlySet<Clave>>(new Set());
  const [seIntento, setSeIntento] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Se mandó y no se sabe si quedó. Cerrar el aviso no lo resuelve: sigue así hasta la próxima respuesta. */
  const [enDuda, setEnDuda] = useState(false);

  const cuanto = leerNumero(de);
  const deCuanto = cuanto !== null && cuanto > 0 && cuanto <= TOPE_DE_LA_CANTIDAD ? cuanto : null;
  // Si los valores son de una porción, ya se sabe cuánto pesa.
  const medidas = { ...e.medidas, PORTION: e.medidas?.PORTION ?? (deCuanto !== null && deCuanto !== 100 ? de.trim() : '') };
  const leido = valoresDelAlimento({ ...e, medidas }, e.unidad === 'ml' ? '100ml' : '100g');
  const problemas: Partial<Record<Clave, string>> = leido.tipo === 'faltan' ? { ...leido.problemas } : {};
  for (const v of ['kcal', 'p', 'c', 'g'] as const) if (e[v].trim() === '') problemas[v] = 'Falta. Si no tiene, poné 0.';
  if (deCuanto === null) problemas.de = de.trim() === '' ? 'Falta cuánto.' : cuanto === null ? motivoDeNumeroIlegible(de) : cuanto <= 0 ? 'Más que cero.' : `Hasta ${numero(TOPE_DE_LA_CANTIDAD)}.`;
  const faltan = CAMPOS.filter((c) => problemas[c]);
  const escritoEn = (c: Clave): string => (c === 'de' ? de : c === 'nombre' || c === 'kcal' || c === 'p' || c === 'c' || c === 'g' || c === 'fibra' ? e[c] : (medidas[c.replace('medida-', '') as keyof typeof medidas] ?? ''));

  const cambio = de !== CIEN || JSON.stringify(e) !== JSON.stringify(tenia);
  const poner = (c: Partial<Escrito>) => setE((antes) => ({ ...antes, ...c }));
  const campo = (c: Clave) => ({
    id: `${id}-${c}`,
    // Lo que falta se marca al guardar; lo que no se entiende, al soltarlo.
    error: seIntento || (soltados.has(c) && escritoEn(c).trim() !== '') ? (problemas[c] ?? null) : null,
    alSalir: () => setSoltados((antes) => new Set(antes).add(c)),
    deshabilitado: guardando,
  });

  const alGuardar = async (ev: FormEvent) => {
    ev.preventDefault();
    if (guardando) return;
    if (leido.tipo === 'faltan' || deCuanto === null) {
      setSeIntento(true);
      return document.getElementById(`${id}-${faltan[0]}`)?.focus();
    }
    if (desde && alAbrir === null && !cambio && !enDuda) return alCerrar();
    setError(null);
    const r = await guardar({ nombre: leido.nombre, composicion: llevarACien(leido.composicion, deCuanto), grupo: leido.grupo, medidas: leido.medidas });
    setError(r?.noSePudo ?? null);
    setEnDuda(r?.enDuda ?? false);
  };

  const verificado = alAbrir ? elVerificadoIgual(e.nombre, losDemas) : null;
  const seLlamaIgual = !verificado && elQueSeLlamaAsi(e.nombre, losDemas) !== null;
  const kcal = leerNumero(e.kcal);
  return (
    <Ventana
      titulo={titulo}
      bajada={bajada}
      ancho="grande"
      enviando={guardando}
      sinGuardar={cambio || enDuda ? sinGuardar : null}
      enDuda={enDuda}
      enfocar={nombre}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : boton}
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <form
        id={id}
        className="be-cargar"
        noValidate
        onSubmit={(ev) => void alGuardar(ev)}
        onKeyDown={(ev) =>
          enterAlQueFalta(
            ev,
            faltan.map((c) => `${id}-${c}`),
          )
        }
      >
        <div className="be-formulario">
          <Campo {...campo('nombre')} etiqueta="Nombre" valor={e.nombre} alCambiar={(v) => poner({ nombre: v })} maximo={TOPE_DEL_NOMBRE} referencia={nombre} ayuda={seLlamaIgual ? 'Ya hay uno que se llama así. Con otro nombre los vas a distinguir.' : null} />
          {verificado && alAbrir ? (
            <div className="be-aparte" role="status">
              <p>{COPY_ALIMENTOS.yaExisteVerificado(verificado.name)}</p>
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alAbrir(verificado.catalogItemId)}>
                {COPY_ALIMENTOS.usarElVerificado}
              </button>
            </div>
          ) : null}
          <div className="be-de-cuanto">
            <Campo {...campo('de')} etiqueta="Los valores son de" unidad={e.unidad} valor={de} alCambiar={setDe} maximo={7} />
            <Segmento
              etiqueta="En qué se mide"
              valor={e.unidad}
              opciones={[
                { valor: 'g', texto: 'Gramos' },
                { valor: 'ml', texto: 'Mililitros' },
              ]}
              alElegir={(unidad) => (guardando ? undefined : poner({ unidad }))}
            />
            <p className="be-nota">Si la etiqueta dice lo que trae una porción, poné cuánto pesa: BE lo pasa a 100.</p>
          </div>
          <div className="be-valores">
            {VALORES.map(({ clave, etiqueta, unidad }) => (
              <Campo key={clave} {...campo(clave)} etiqueta={etiqueta} opcional={clave === 'fibra'} unidad={unidad} valor={e[clave]} alCambiar={(v) => poner({ [clave]: v })} maximo={7} />
            ))}
          </div>
        </div>

        <ComoQueda valores={valoresEscritos(e, deCuanto)} unidad={e.unidad} alPasarAKcal={kcal === null || guardando ? null : () => poner({ kcal: numeroEnCampo(deKilojoules(kcal)) })} />

        <div className="be-formulario">
          <ElegirGrupo elegido={e.grupo || null} aLaVista ayuda="Opcional. Con su grupo se lo encuentra más rápido y se ve con qué reemplazarlo." espera={guardando} alElegir={(g) => poner({ grupo: g === e.grupo && !conGrupo ? '' : g })} />
          <fieldset className="be-medidas">
            <legend>
              {COPY_ALIMENTOS.medidasCaseras} <small>(opcional)</small>
            </legend>
            <p className="be-nota">{COPY_ALIMENTOS.medidasCaserasAyuda}</p>
            <div>
              {TIPOS_DE_MEDIDA_CASERA.map((t) => (
                <Campo key={t} {...campo(`medida-${t}`)} etiqueta={`1 ${NOMBRE_DE_LA_MEDIDA[t].una}`} unidad={e.unidad} valor={medidas[t] ?? ''} alCambiar={(v) => poner({ medidas: { ...e.medidas, [t]: v } })} maximo={7} />
              ))}
            </div>
          </fieldset>
          <p className="be-nota">{COPY_ALIMENTOS.esTuyo}</p>
        </div>
      </form>
    </Ventana>
  );
}
