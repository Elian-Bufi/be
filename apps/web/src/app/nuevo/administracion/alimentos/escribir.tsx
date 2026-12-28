'use client';

/**
 * Escribir un alimento de BE: uno nuevo, uno que arranca de otro, corregir uno, o sumar para todos lo que cargó un profesional. Es el
 * mismo formulario, y cada caso muestra lo que se puede cambiar.
 * - **Al costado se ve cómo va quedando** y lo que conviene mirar otra vez, igual que cuando carga un profesional. Nada de eso frena.
 * - **Siempre con su fuente:** lo van a ver todos como verificado. Los valores de una tabla no se cambian; se crea otro a partir de él.
 * - **Corregir no toca lo que ya está hecho:** los planes, las recetas y los registros siguen con la versión que citaban.
 * Lo que falta y lo que se manda salen de la misma lógica de siempre (`admin/foods/formulario-de-be.ts`), con sus pruebas.
 */
import { COPY_ALIMENTOS, COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION as C, COPY_REVISION_DE_ALIMENTOS as R, leerNumero, NOMBRE_DE_LA_MEDIDA, TIPOS_DE_MEDIDA_CASERA, type AlimentoDeBeAdministrado, type AlimentoDelCanonResponse, type AlimentoParaRevisar, type GrupoDeParecidos, type ResultadoAdministrativo } from '@be/domain';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icono } from '../../../../components/icono';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { numeroEnCampo } from '../../../../lib/formato';
import { esIncierto } from '../../../../lib/intento';
import { borradorDe, borradorDesde, claveDeRenglon, pedidoDeAlta, pedidoDeCambio, problemasDelBorrador, type BorradorDeAlimentoDeBe } from '../../../admin/foods/formulario-de-be';
import { alimentoEscrito } from '../../../pro/advisees/nutrition/valores-del-alimento';
import { ElegirGrupo } from '../../alimentos/grupos';
import { deKilojoules, loQueTrae, unidadDe, valoresEscritos } from '../../alimentos/lectura';
import { ComoQueda } from '../../alimentos/lo-que-trae';
import { algoCambio } from '../../datos/administracion';
import { Campo, Casilla } from '../../piezas/campo';
import { Desplegable } from '../../piezas/desplegable';
import { Falla } from '../../piezas/falla';
import { Segmento } from '../../piezas/segmento';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { BotonQueManda } from '../piezas';
import { porQueNoSeHizo, useMandar } from '../usar-mandar';

const F = C.formulario;
const VALORES = [
  { clave: 'kcal', etiqueta: 'Calorías', unidad: 'kcal' },
  { clave: 'p', etiqueta: 'Proteínas', unidad: 'g' },
  { clave: 'c', etiqueta: 'Carbohidratos', unidad: 'g' },
  { clave: 'g', etiqueta: 'Grasas', unidad: 'g' },
  { clave: 'fibra', etiqueta: 'Fibra', unidad: 'g' },
] as const;
type Borrador = BorradorDeAlimentoDeBe;
type NoSeHizo = Extract<ResultadoAdministrativo<unknown>, { ok: false }>;

export function AlimentoNuevo({ desde, alGuardar, alCerrar }: { /** De cuál arranca. */ desde: AlimentoDeBeAdministrado | null; alGuardar: (a: AlimentoDeBeAdministrado) => void; alCerrar: () => void }) {
  const [inicial] = useState(() => (desde ? borradorDesde(desde) : borradorDe()));
  return (
    <Escribir
      titulo={desde ? 'Crear uno a partir de este' : C.nuevo}
      bajada={desde ? `Arranca de «${desde.name}», que queda como está. Ponele otro nombre.` : 'Lo van a ver todos los profesionales de Nutrición como verificado, con la fuente que cites.'}
      inicial={inicial}
      corrige={null}
      boton="Crear el alimento"
      sinGuardar="el alimento nuevo"
      mandar={(b, mandar) => {
        const pedido = pedidoDeAlta(b);
        return mandar(pedido, (token, clave) => apiAdministrativa.crearAlimentoDeBe(token, pedido, clave));
      }}
      alGuardar={(r) => alGuardar(r.data)}
      alCerrar={alCerrar}
    />
  );
}

export function CorregirAlimento({ alimento: ahora, alGuardar, alCerrar }: { alimento: AlimentoDeBeAdministrado; alGuardar: (a: AlimentoDeBeAdministrado) => void; alCerrar: () => void }) {
  // Se corrige el que se abrió: si en el medio lo cambió otra persona, primero se dice.
  const [a, setA] = useState(ahora);
  const [inicial] = useState(() => borradorDe(ahora));
  return (
    <Escribir
      titulo={F.tituloEditar(a.name)}
      bajada="Los planes, las recetas y los registros que ya lo usan siguen con la versión que tenían."
      inicial={inicial}
      corrige={a}
      boton={F.guardar}
      sinGuardar="los cambios"
      mandar={async (b, mandar) => {
        const pedido = pedidoDeCambio(a, b);
        if (!pedido) return 'sin-cambios';
        return mandar([a.catalogItemId, pedido], (token, clave) => apiAdministrativa.cambiarAlimentoDeBe(token, a.catalogItemId, pedido, clave));
      }}
      alChocar={async (pedir) => {
        const r = await pedir();
        if (r) setA(r);
      }}
      alGuardar={(r) => alGuardar(r.data)}
      alCerrar={alCerrar}
    />
  );
}

/** Lo que cargó un profesional, para todos. Los que se parecen quedan señalados como el mismo. */
export function SumarParaTodos({ grupo, alSumar, alCerrar }: { grupo: GrupoDeParecidos; alSumar: (nuevo: AlimentoDelCanonResponse['data']) => void; alCerrar: () => void }) {
  const [de, setDe] = useState(grupo.loads[0]?.catalogItemId ?? '');
  const [marcar, setMarcar] = useState(true);
  const comoLoCargo = (a: AlimentoParaRevisar | undefined): Borrador => ({ ...borradorDe(), ...(a ? { ...alimentoEscrito(a), base: a.composition.referenceAmount } : { nombre: grupo.names[0] ?? '' }) });
  const [inicial] = useState(() => comoLoCargo(grupo.loads[0]));
  return (
    <Escribir
      titulo={`Sumar «${grupo.names[0] ?? grupo.key}» para todos`}
      bajada="Lo van a ver todos los profesionales de Nutrición como verificado. Lo que cargó cada uno no cambia."
      inicial={inicial}
      corrige={null}
      soloLoBasico
      boton="Sumarlo para todos"
      sinGuardar="el alimento nuevo"
      antes={(poner, espera) =>
        grupo.loads.length > 1 ? (
          <div className="be-admin-arranca">
            <span aria-hidden="true">{R.partirDe}</span>
            <Desplegable
              etiqueta={R.partirDe}
              valor={de}
              deshabilitado={espera}
              opciones={grupo.loads.map((a) => ({ valor: a.catalogItemId, texto: `${a.name}, de ${a.loadedBy.displayName}` }))}
              alElegir={(id) => {
                setDe(id);
                const { fuente: _, otros: __, ...lo } = comoLoCargo(grupo.loads.find((a) => a.catalogItemId === id));
                poner(lo);
              }}
            />
          </div>
        ) : null
      }
      despues={(espera) => (
        <Casilla marcada={marcar} alCambiar={setMarcar} deshabilitada={espera} detalle="A cada uno, el buscador le va a sugerir este antes que el suyo.">
          {grupo.loads.length === 1 ? 'Señalar el que cargó como el mismo' : `Señalar los ${grupo.loads.length} que cargaron como el mismo`}
        </Casilla>
      )}
      mandar={(b, mandar) => {
        const { name, composition, group, source } = pedidoDeAlta({ ...b, medidas: {}, otros: [] });
        const pedido = { name, composition, source, ...(group ? { group } : {}), ...(de ? { fromCatalogItemId: de } : {}), ...(marcar ? { equivalentCatalogItemIds: grupo.loads.map((a) => a.catalogItemId) } : {}) };
        return mandar(pedido, (token, clave) => apiAdministrativa.sumarAlCanon(token, pedido, clave));
      }}
      alGuardar={(r) => alSumar(r.data)}
      alCerrar={alCerrar}
    />
  );
}

type Mandar = ReturnType<typeof useMandar>['mandar'];

function Escribir<T>({
  titulo,
  bajada,
  inicial,
  corrige,
  soloLoBasico = false,
  boton,
  sinGuardar,
  antes,
  despues,
  mandar,
  alChocar,
  alGuardar,
  alCerrar,
}: {
  titulo: string;
  bajada: string;
  inicial: Borrador;
  corrige: AlimentoDeBeAdministrado | null;
  /** Sin medidas ni otros nombres: se completan después. */
  soloLoBasico?: boolean;
  boton: string;
  sinGuardar: string;
  antes?: (poner: (c: Partial<Borrador>) => void, espera: boolean) => ReactNode;
  despues?: (espera: boolean) => ReactNode;
  mandar: (b: Borrador, mandar: Mandar) => Promise<ResultadoAdministrativo<T> | null | 'sin-cambios'>;
  /** Lo cambió otra persona: se lee cómo está ahora. */
  alChocar?: (pedir: () => Promise<AlimentoDeBeAdministrado | null>) => Promise<void>;
  alGuardar: (r: T) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const nombre = useRef<HTMLInputElement>(null);
  const { mandando, mandar: conSuClave } = useMandar();
  const [b, setB] = useState(inicial);
  const [seIntento, setSeIntento] = useState(false);
  const [repetido, setRepetido] = useState<string | null>(null);
  const [falla, setFalla] = useState<string | null>(null);
  const [enDuda, setEnDuda] = useState(false);
  const puede = corrige?.editable ?? { name: true, composition: true, source: true, details: true };
  const idDe = (campo: string) => `${id}-${campo}`;
  const problemas = problemasDelBorrador(soloLoBasico ? { ...b, medidas: {}, otros: [] } : b, idDe, corrige);
  const error = (campo: string): string | null => (campo === 'nombre' && repetido === b.nombre.trim() ? C.errores.nombreRepetido : seIntento ? (problemas.find((p) => p.campo === idDe(campo))?.texto ?? null) : null);
  const poner = (c: Partial<Borrador>) => setB((antesDe) => ({ ...antesDe, ...c }));
  const cambio = JSON.stringify(b) !== JSON.stringify(inicial);
  const unidad = b.base === '100ml' ? 'ml' : 'g';
  const kcal = leerNumero(b.kcal);

  function porQueNo(r: NoSeHizo): string | null {
    const es = (codigo: string) => r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.some((i) => i.code === codigo);
    if (es('NAME_ALREADY_IN_CATALOG')) {
      setRepetido(b.nombre.trim());
      nombre.current?.focus();
      return null;
    }
    if (es('COMPOSITION_LOCKED_TO_SOURCE')) return C.errores.valoresDeLaFuente;
    if (r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION') return C.baja.retiradoNoSeEdita;
    return porQueNoSeHizo(r);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (mandando) return;
    setFalla(null);
    if (problemas[0]) {
      setSeIntento(true);
      const lugar = document.getElementById(problemas[0].campo);
      return (lugar?.matches('input, textarea') ? lugar : lugar?.querySelector<HTMLElement>('input, button'))?.focus();
    }
    const r = await mandar(b, conSuClave);
    if (!r) return;
    if (r === 'sin-cambios') return alCerrar();
    if (r.ok) {
      alGuardar(r.datos);
      return algoCambio();
    }
    setEnDuda(esIncierto(r));
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT' && alChocar && corrige) {
      await alChocar(async () => {
        const ahora = await conSuClave(['leer', corrige.catalogItemId], (token) => apiAdministrativa.alimentoDeBe(token, corrige.catalogItemId));
        return ahora?.ok ? ahora.datos.data : null;
      });
      algoCambio();
      return setFalla('Otra persona lo cambió mientras lo editabas. Lo que escribiste sigue acá: si lo guardás, reemplaza lo de ahora.');
    }
    setFalla(porQueNo(r));
  }

  return (
    <Ventana
      titulo={titulo}
      bajada={bajada}
      ancho="grande"
      enviando={mandando}
      sinGuardar={cambio || enDuda ? sinGuardar : null}
      enDuda={enDuda}
      enfocar={corrige ? undefined : nombre}
      alCerrar={() => {
        if (enDuda) algoCambio();
        alCerrar();
      }}
      pie={
        <>
          <Cancelar />
          <BotonQueManda forma={id} dice={boton} mandandoDice={F.guardando} mandando={mandando} />
        </>
      }
    >
      {falla ? <Falla texto={falla} alCerrar={() => setFalla(null)} /> : null}
      <form id={id} className="be-cargar" noValidate onSubmit={(e) => void guardar(e)}>
        <div className="be-formulario">
          {antes?.(poner, mandando)}
          <Campo id={idDe('nombre')} referencia={nombre} etiqueta={F.nombre} ayuda="Como lo va a buscar un profesional." valor={b.nombre} alCambiar={(v) => poner({ nombre: v })} error={error('nombre')} maximo={120} deshabilitado={mandando || !puede.name} />
          {puede.composition ? (
            <>
              {corrige ? null : (
                <Segmento
                  etiqueta={F.base}
                  valor={b.base}
                  opciones={[
                    { valor: '100g', texto: 'Cada 100 g' },
                    { valor: '100ml', texto: 'Cada 100 ml' },
                  ]}
                  alElegir={(base) => (mandando ? undefined : poner({ base }))}
                />
              )}
              <div className="be-valores">
                {VALORES.map(({ clave, etiqueta, unidad: en }) => (
                  <Campo key={clave} id={idDe(clave)} etiqueta={etiqueta} opcional={clave === 'fibra'} unidad={en} valor={b[clave]} alCambiar={(v) => poner({ [clave]: v })} error={error(clave)} maximo={7} deshabilitado={mandando} />
                ))}
              </div>
              {error('valores') ? <p className="be-campo__error">{error('valores')}</p> : null}
              <p className="be-nota">{F.convencion}</p>
            </>
          ) : (
            <p className="be-aparte">Sus valores vienen de la fuente y no se cambian. Si hacen falta otros, creá uno a partir de este.</p>
          )}
          {puede.source ? <Campo id={idDe('fuente')} etiqueta={F.fuente} ayuda="La tabla, la publicación o la etiqueta, con lo que haga falta para encontrarla." valor={b.fuente} alCambiar={(v) => poner({ fuente: v })} error={error('fuente')} maximo={500} renglones={2} deshabilitado={mandando} /> : null}
        </div>

        <ComoQueda
          valores={puede.composition ? valoresEscritos(b, 100) : loQueTrae(corrige!)}
          unidad={corrige ? unidadDe(corrige.composition) : unidad}
          alPasarAKcal={kcal === null || mandando || !puede.composition ? null : () => poner({ kcal: numeroEnCampo(deKilojoules(kcal)) })}
        />

        {puede.details ? (
          <div className="be-formulario">
            <div id={idDe('grupo')}>
              <ElegirGrupo elegido={b.grupo || null} aLaVista ayuda="Con su grupo se lo encuentra más rápido y se ve con qué reemplazarlo." espera={mandando} alElegir={(g) => poner({ grupo: g === b.grupo && !corrige?.foodGroup ? '' : g })} />
            </div>
            {soloLoBasico ? null : (
              <>
                <fieldset className="be-medidas">
                  <legend>
                    {COPY_ALIMENTOS.medidasCaseras} <small>(opcional)</small>
                  </legend>
                  <p className="be-nota">{COPY_ALIMENTOS.medidasCaserasAyuda}</p>
                  <div>
                    {TIPOS_DE_MEDIDA_CASERA.map((t) => (
                      <Campo key={t} id={idDe(`medida-${t}`)} etiqueta={`1 ${NOMBRE_DE_LA_MEDIDA[t].una}`} unidad={unidad} valor={b.medidas?.[t] ?? ''} alCambiar={(v) => poner({ medidas: { ...b.medidas, [t]: v } })} error={error(`medida-${t}`)} maximo={7} deshabilitado={mandando} />
                    ))}
                  </div>
                </fieldset>
                <OtrosNombres b={b} poner={poner} idDe={idDe} error={error} espera={mandando} />
              </>
            )}
            {despues?.(mandando)}
          </div>
        ) : null}
      </form>
    </Ventana>
  );
}

function OtrosNombres({ b, poner, idDe, error, espera }: { b: Borrador; poner: (c: Partial<Borrador>) => void; idDe: (campo: string) => string; error: (campo: string) => string | null; espera: boolean }) {
  const cambiar = (clave: string, c: Partial<Borrador['otros'][number]>) => poner({ otros: b.otros.map((o) => (o.clave === clave ? { ...o, ...c } : o)) });
  return (
    <fieldset className="be-admin-otros">
      <legend>
        {F.alternativos} <small>(opcional)</small>
      </legend>
      <p className="be-nota">{F.alternativosAyuda}</p>
      {b.otros.map((o) => (
        <div key={o.clave} className="be-admin-otro">
          <Campo id={idDe(`otro-${o.clave}`)} etiqueta={F.nombreAlternativo} valor={o.nombre} alCambiar={(nombre) => cambiar(o.clave, { nombre })} error={error(`otro-${o.clave}`)} maximo={120} deshabilitado={espera} />
          <Campo id={idDe(`region-${o.clave}`)} etiqueta="País" opcional ayuda="Como AR o ES" valor={o.region} alCambiar={(region) => cambiar(o.clave, { region: region.toUpperCase() })} error={error(`region-${o.clave}`)} maximo={2} deshabilitado={espera} />
          <Segmento
            etiqueta={F.idioma}
            valor={o.idioma}
            opciones={[
              { valor: 'ES', texto: F.idiomas.ES },
              { valor: 'EN', texto: F.idiomas.EN },
            ]}
            alElegir={(idioma) => (espera ? undefined : cambiar(o.clave, { idioma }))}
          />
          <button type="button" className="be-redondo" disabled={espera} aria-label={F.quitarAlternativo(o.nombre)} onClick={() => poner({ otros: b.otros.filter((x) => x.clave !== o.clave) })}>
            <Icono nombre="cerrar" tamano={18} />
          </button>
        </div>
      ))}
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" disabled={espera} onClick={() => poner({ otros: [...b.otros, { clave: claveDeRenglon(), nombre: '', idioma: 'ES', region: '' }] })}>
        <Icono nombre="mas" tamano={18} />
        {F.agregarAlternativo}
      </button>
    </fieldset>
  );
}
