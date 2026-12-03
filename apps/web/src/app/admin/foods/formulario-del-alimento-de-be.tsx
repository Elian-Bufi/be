'use client';

/**
 * DL-215 · el formulario de un alimento del catálogo de BE, en la página (como el de los ejercicios, DL-207):
 * - **El alta** pide el nombre, la base (100 g o 100 ml, que no cambia después), los cinco valores con la energía esperada
 *   en vivo, el grupo, las medidas caseras, los otros nombres y la fuente. Nace en el canon.
 * - **Editar** muestra lo que el origen deja cambiar (`editable`, que dice la API): de la tabla oficial y de Open Food Facts,
 *   el nombre, el grupo, las medidas y los otros nombres, con la fuente de solo lectura y «Crear uno del canon a partir de
 *   este»; del canon, todo; de la demostración, nada (solo la baja). Guardar manda solo lo que cambió, contra la versión que
 *   se vio: si cambió en otra pestaña, lo dice y ofrece volver a leerlo.
 * - Debajo, **Historia** (qué, quién y cuándo), **Lo usan** (lo que conserva su versión y las recetas del Recetario de BE) y
 *   **Dar de baja**, con un diálogo de la página que dice qué pasa (nunca `confirm()`).
 */
import {
  cambioDelAlimentoEnPalabras,
  COPY,
  COPY_ALIMENTOS,
  COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION as C,
  ETIQUETA_DE_PROVEEDOR,
  NOMBRE_DE_LA_MEDIDA,
  TIPOS_DE_MEDIDA_CASERA,
  type AlimentoDeBeAdministrado,
  type ResultadoAdministrativo,
} from '@be/domain';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { DialogoDeConfirmacion } from '../../../components/dialogo';
import { Aviso, Campo, erroresPorCampo, ResumenDeErrores } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { dia } from '../../../lib/formato';
import { nuevaClaveAdministrativa, useAdministracion } from '../../../lib/sesion-administrativa';
import { SelectorDeGrupo } from '../../pro/advisees/nutrition/formulario-del-alimento';
import {
  borradorDe,
  claveDeRenglon,
  claveDelEnvio,
  energiaEsperadaDelBorrador,
  energiaRaraEnElBorrador,
  esOtroNombreDe,
  nombreYaEnLaLista,
  pedidoDeAlta,
  pedidoDeCambio,
  problemasDelBorrador,
  cambiaronLosValores,
  type BorradorDeAlimentoDeBe,
  type ProblemaDelFormulario,
} from './formulario-de-be';

const F = C.formulario;

export function FormularioDelAlimentoDeBe({
  token,
  alimento,
  inicial,
  lista,
  alGuardar,
  alCancelar,
  alCrearDesde,
}: {
  token: string;
  /** El que se edita, o `null` para el alta. */
  alimento: AlimentoDeBeAdministrado | null;
  /** Para el alta: el borrador con que empieza («Crear uno del canon a partir de este»). */
  inicial?: BorradorDeAlimentoDeBe;
  lista: readonly AlimentoDeBeAdministrado[];
  /** Lo que respondió la API, con el aviso para el renglón de lo hecho; `cerrar` en falso deja el formulario abierto. */
  alGuardar: (a: AlimentoDeBeAdministrado, aviso: string, cerrar: boolean) => void;
  alCancelar: () => void;
  /** «Crear uno del canon a partir de este», en la tabla oficial y en Open Food Facts. */
  alCrearDesde?: (a: AlimentoDeBeAdministrado) => void;
}) {
  const base = useId();
  const idDe = (campo: string) => `${base}-${campo}`;
  const { revisar } = useAdministracion();
  const [clave] = useState(nuevaClaveAdministrativa);
  const [visto, setVisto] = useState<AlimentoDeBeAdministrado | null>(alimento);
  const [b, setB] = useState<BorradorDeAlimentoDeBe>(() => inicial ?? borradorDe(alimento));
  const [problemas, setProblemas] = useState<readonly ProblemaDelFormulario[]>([]);
  const [intento, setIntento] = useState(0);
  const [enviando, setEnviando] = useState<'guardando' | 'baja' | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [conflicto, setConflicto] = useState(false);
  const [energiaAConfirmar, setEnergiaAConfirmar] = useState(false);
  const [preguntarBaja, setPreguntarBaja] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [falloDeBaja, setFalloDeBaja] = useState<string | null>(null);
  const tocado = useRef(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  // Abrir el formulario lleva el foco a su título: con el teclado, lo que sigue es completarlo.
  useEffect(() => titulo.current?.focus(), []);
  // Al abrir uno, se lee de nuevo (API-ALI-11): la versión de ahora, su historia y lo que lo usa. Si todavía no se tocó
  // nada, el borrador sigue a lo leído.
  useEffect(() => {
    if (!alimento) return;
    let vigente = true;
    void apiAdministrativa.alimentoDeBe(token, alimento.catalogItemId).then((r) => {
      if (!vigente || !r.ok) return;
      setVisto(r.datos.data);
      if (!tocado.current) setB(borradorDe(r.datos.data));
    });
    return () => {
      vigente = false;
    };
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const puede = visto?.editable ?? { name: true, composition: true, source: true, details: true };
  const porCampo = erroresPorCampo(problemas.map((p) => ({ id: p.campo, texto: p.texto })));
  const repetido = puede.name && nombreYaEnLaLista(b.nombre, lista, visto?.catalogItemId ?? null);
  const otroNombreDe = puede.name && !repetido ? esOtroNombreDe(b.nombre, lista, visto?.catalogItemId ?? null) : null;
  const esperada = energiaEsperadaDelBorrador(b);
  const rara = puede.composition && energiaRaraEnElBorrador(b);
  const pideFuente = puede.source && (visto === null || cambiaronLosValores(visto, b));
  const ml = b.base === '100ml';
  const externa = visto?.source.external ?? null;

  const cambiar = (parcial: Partial<BorradorDeAlimentoDeBe>) => {
    tocado.current = true;
    setFallo(null);
    if ('kcal' in parcial || 'p' in parcial || 'c' in parcial || 'g' in parcial || 'fibra' in parcial) setEnergiaAConfirmar(false);
    setB((x) => ({ ...x, ...parcial }));
  };

  async function volverALeer() {
    if (!visto) return;
    const r = await apiAdministrativa.alimentoDeBe(token, visto.catalogItemId);
    if (r.ok) {
      setVisto(r.datos.data);
      setB(borradorDe(r.datos.data));
      tocado.current = false;
      setConflicto(false);
      setFallo(null);
      return;
    }
    if (!revisar(r)) setFallo(COPY.noDisponible);
  }

  /** Lo que dice la API cuando no se guardó: la sesión, la versión vieja, el nombre repetido, los valores o algo más. */
  function explicar(r: Exclude<ResultadoAdministrativo<unknown>, { ok: true }>) {
    if (revisar(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setConflicto(true);
      return setFallo(C.errores.conflicto);
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'NAME_ALREADY_IN_CATALOG')) {
      setIntento((n) => n + 1);
      return setProblemas([{ campo: idDe('nombre'), texto: C.errores.nombreRepetido }]);
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'COMPOSITION_LOCKED_TO_SOURCE')) return setFallo(C.errores.valoresDeLaFuente);
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues?.some((i) => i.code === 'SOURCE_REQUIRED')) {
      setIntento((n) => n + 1);
      return setProblemas([{ campo: idDe('fuente'), texto: C.validacion.faltaLaFuente }]);
    }
    if (r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION') return setFallo(C.baja.retiradoNoSeEdita);
    setFallo(COPY.noDisponible);
  }

  async function guardar(ev: FormEvent | null, confirmada = energiaAConfirmar) {
    ev?.preventDefault();
    if (enviando) return;
    const encontrados = problemasDelBorrador(b, idDe, visto);
    setProblemas(encontrados);
    setIntento((n) => n + 1);
    if (encontrados.length > 0) return;
    setFallo(null);
    // La energía que no se condice con los macronutrientes: se avisa y se puede guardar igual (la fuente manda).
    if (rara && !confirmada && (visto === null || cambiaronLosValores(visto, b))) return setEnergiaAConfirmar(true);
    if (visto) {
      const pedido = pedidoDeCambio(visto, b);
      if (!pedido) return setFallo(F.sinCambios);
      setEnviando('guardando');
      const r = await apiAdministrativa.cambiarAlimentoDeBe(token, visto.catalogItemId, pedido, claveDelEnvio(clave, pedido));
      setEnviando(null);
      if (r.ok) {
        setEnergiaAConfirmar(false);
        return alGuardar(r.datos.data, C.hecho.guardado(r.datos.data.name), true);
      }
      return explicar(r);
    }
    const pedido = pedidoDeAlta(b);
    setEnviando('guardando');
    const r = await apiAdministrativa.crearAlimentoDeBe(token, pedido, claveDelEnvio(clave, pedido));
    setEnviando(null);
    // Después del alta, el formulario queda abierto en edición (la lección de los ejercicios): se sigue completando.
    if (r.ok) return alGuardar(r.datos.data, C.hecho.creado(r.datos.data.name), false);
    explicar(r);
  }

  async function darDeBaja() {
    if (!visto) return;
    setEnviando('baja');
    setFalloDeBaja(null);
    const pedido = { expectedVersion: visto.version, decision: 'RETIRE' as const, ...(motivo.trim() ? { reason: motivo.trim() } : {}) };
    const r = await apiAdministrativa.disponibilidadDeAlimentoDeBe(token, visto.catalogItemId, pedido, claveDelEnvio(clave, pedido));
    setEnviando(null);
    if (r.ok) {
      setPreguntarBaja(false);
      return alGuardar(r.datos.data, C.hecho.dadoDeBaja(r.datos.data.name), true);
    }
    if (revisar(r)) return;
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setPreguntarBaja(false);
      setConflicto(true);
      return setFallo(C.errores.conflicto);
    }
    setFalloDeBaja(r.tipo === 'API' && r.codigo === 'INVALID_STATE_TRANSITION' ? C.errores.yaEstaba : COPY.noDisponible);
  }

  const nadaQueEditar = visto !== null && !puede.name && !puede.composition && !puede.details;
  return (
    <>
      <form className="formulario ejercicio-de-todos alimento-de-be" onSubmit={(ev) => void guardar(ev)} noValidate data-formulario-del-alimento-de-be={visto?.catalogItemId ?? 'nuevo'}>
        <h2 ref={titulo} tabIndex={-1} className="ejercicio-de-todos__titulo">
          {visto ? (nadaQueEditar ? F.tituloVer(visto.name) : F.tituloEditar(visto.name)) : F.tituloNuevo}
        </h2>
        {visto ? null : <p className="nota">{F.queEsElAlta}</p>}
        {nadaQueEditar ? <p className="nota" data-solo-demostracion>{F.soloDemostracion}</p> : null}
        <ResumenDeErrores titulo={F.revisa} errores={problemas.map((p) => ({ id: p.campo, texto: p.texto }))} intento={intento} />

        <Campo
          id={idDe('nombre')}
          etiqueta={F.nombre}
          ayuda={puede.name ? F.nombreAyuda : F.nombreFijo}
          value={b.nombre}
          maxLength={120}
          autoComplete="off"
          readOnly={!puede.name}
          error={porCampo[idDe('nombre')] ?? (repetido ? C.errores.nombreRepetido : null)}
          onChange={(ev) => cambiar({ nombre: ev.target.value })}
          data-nombre-del-alimento
        />
        {otroNombreDe ? (
          <p className="nota" role="status" data-es-otro-nombre>
            {C.errores.esOtroNombreDe(b.nombre.trim(), otroNombreDe)}
          </p>
        ) : null}

        {visto ? (
          <p className="nota" data-base-fija>
            {F.baseFija(ml)}
          </p>
        ) : (
          <fieldset className="campo" data-base-del-alimento>
            <legend>{F.base}</legend>
            <p className="campo__ayuda">{F.baseAyuda}</p>
            {(['100g', '100ml'] as const).map((x) => (
              <label key={x} className="opcion-en-linea">
                <input type="radio" name={idDe('base')} value={x} checked={b.base === x} onChange={() => cambiar({ base: x })} />
                {F.bases[x]}
              </label>
            ))}
          </fieldset>
        )}

        <fieldset id={idDe('valores')} tabIndex={-1} className="grupo" data-valores-del-alimento>
          <legend>{F.valores}</legend>
          <p className="campo__ayuda">{F.convencion}</p>
          {puede.composition ? null : (
            <p className="nota" data-valores-de-la-fuente>
              {visto?.origin === 'OPEN_FOOD_FACTS' ? F.valoresDeOpenFoodFacts : F.valoresDeLaTablaOficial}
            </p>
          )}
          <div className="agregar-item__valores">
            <Campo id={idDe('kcal')} etiqueta={F.energia} inputMode="decimal" readOnly={!puede.composition} value={b.kcal} onChange={(ev) => cambiar({ kcal: ev.target.value })} error={porCampo[idDe('kcal')] ?? null} />
            <Campo id={idDe('p')} etiqueta={F.proteinas} inputMode="decimal" readOnly={!puede.composition} value={b.p} onChange={(ev) => cambiar({ p: ev.target.value })} error={porCampo[idDe('p')] ?? null} />
            <Campo id={idDe('c')} etiqueta={F.carbohidratos} inputMode="decimal" readOnly={!puede.composition} value={b.c} onChange={(ev) => cambiar({ c: ev.target.value })} error={porCampo[idDe('c')] ?? null} />
            <Campo id={idDe('g')} etiqueta={F.grasas} inputMode="decimal" readOnly={!puede.composition} value={b.g} onChange={(ev) => cambiar({ g: ev.target.value })} error={porCampo[idDe('g')] ?? null} />
            <Campo id={idDe('fibra')} etiqueta={F.fibra} inputMode="decimal" readOnly={!puede.composition} value={b.fibra} onChange={(ev) => cambiar({ fibra: ev.target.value })} error={porCampo[idDe('fibra')] ?? null} />
          </div>
          {porCampo[idDe('valores')] ? (
            <p className="campo__error" data-error-de-los-valores>
              <span aria-hidden="true">⚠ </span>
              {porCampo[idDe('valores')]}
            </p>
          ) : null}
          {/* La energía esperada en vivo, y el aviso si no se condice (se puede guardar igual). */}
          <p className="nota" aria-live="polite" data-energia-esperada>
            {puede.composition && esperada !== null ? (rara ? F.energiaRara(esperada) : F.energiaEsperada(esperada)) : ''}
            {puede.composition && b.fibra.trim() === '' && esperada !== null ? ` ${F.sinFibra}` : ''}
          </p>
          {puede.composition ? null : visto && alCrearDesde ? (
            <p>
              <button type="button" className="boton boton--secundario" onClick={() => alCrearDesde(visto)} data-crear-del-canon>
                <Icono nombre="mas" />
                {F.crearDelCanon}
              </button>
            </p>
          ) : null}
        </fieldset>

        {puede.details ? (
          <>
            <div id={idDe('grupo-campo')}>
              <SelectorDeGrupo id={idDe('grupo')} valor={b.grupo} alCambiar={(grupo) => cambiar({ grupo })} apagado={enviando !== null} />
              {porCampo[idDe('grupo')] ? <p className="campo__error">{porCampo[idDe('grupo')]}</p> : null}
            </div>
            <fieldset className="formulario-del-alimento__medidas" data-medidas-caseras>
              <legend>{COPY_ALIMENTOS.medidasCaseras}</legend>
              <p className="campo__ayuda">{COPY_ALIMENTOS.medidasCaserasAyuda}</p>
              <div className="agregar-item__valores">
                {TIPOS_DE_MEDIDA_CASERA.map((tipo) => (
                  <Campo
                    key={tipo}
                    id={idDe(`medida-${tipo}`)}
                    etiqueta={COPY_ALIMENTOS.medidaCaseraCampo(NOMBRE_DE_LA_MEDIDA[tipo].una, ml)}
                    inputMode="decimal"
                    value={b.medidas?.[tipo] ?? ''}
                    onChange={(ev) => cambiar({ medidas: { ...b.medidas, [tipo]: ev.target.value } })}
                    error={porCampo[idDe(`medida-${tipo}`)] ?? null}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset className="grupo ejercicio-de-todos__otros">
              <legend>{F.alternativos}</legend>
              <p className="campo__ayuda">{F.alternativosAyuda}</p>
              {b.otros.map((o, i) => (
                <div key={o.clave} className="ejercicio-de-todos__otro" data-otro-nombre>
                  <Campo
                    id={idDe(`otro-${o.clave}`)}
                    etiqueta={`${F.nombreAlternativo} ${i + 1}`}
                    value={o.nombre}
                    maxLength={120}
                    autoComplete="off"
                    error={porCampo[idDe(`otro-${o.clave}`)] ?? null}
                    onChange={(ev) => cambiar({ otros: b.otros.map((x) => (x.clave === o.clave ? { ...x, nombre: ev.target.value } : x)) })}
                  />
                  <div className="campo">
                    <label htmlFor={idDe(`idioma-${o.clave}`)}>{F.idioma}</label>
                    <select id={idDe(`idioma-${o.clave}`)} value={o.idioma} onChange={(ev) => cambiar({ otros: b.otros.map((x) => (x.clave === o.clave ? { ...x, idioma: ev.target.value as 'ES' | 'EN' } : x)) })}>
                      <option value="ES">{F.idiomas.ES}</option>
                      <option value="EN">{F.idiomas.EN}</option>
                    </select>
                  </div>
                  <Campo
                    id={idDe(`region-${o.clave}`)}
                    etiqueta={F.region}
                    ayuda={F.regionAyuda}
                    value={o.region}
                    maxLength={2}
                    autoComplete="off"
                    className="ejercicio-de-todos__region"
                    error={porCampo[idDe(`region-${o.clave}`)] ?? null}
                    onChange={(ev) => cambiar({ otros: b.otros.map((x) => (x.clave === o.clave ? { ...x, region: ev.target.value.toUpperCase() } : x)) })}
                  />
                  <button type="button" className="boton boton--enlace ejercicio-de-todos__quitar" onClick={() => cambiar({ otros: b.otros.filter((x) => x.clave !== o.clave) })}>
                    <Icono nombre="cerrar" />
                    <span className="visualmente-oculto">{F.quitarAlternativo(o.nombre)}</span>
                  </button>
                </div>
              ))}
              <button type="button" className="boton boton--secundario" onClick={() => cambiar({ otros: [...b.otros, { clave: claveDeRenglon(), nombre: '', idioma: 'ES', region: '' }] })} data-agregar-otro-nombre>
                <Icono nombre="mas" />
                {F.agregarAlternativo}
              </button>
            </fieldset>
          </>
        ) : null}

        {puede.source ? (
          <div className={`campo${porCampo[idDe('fuente')] ? ' campo--error' : ''}`}>
            <label htmlFor={idDe('fuente')}>{F.fuente}</label>
            <p id={`${idDe('fuente')}-ayuda`} className="campo__ayuda">
              {visto && pideFuente ? F.fuenteDeLosNuevos : F.fuenteAyuda}
            </p>
            <textarea
              id={idDe('fuente')}
              rows={2}
              maxLength={500}
              value={b.fuente}
              aria-describedby={`${idDe('fuente')}-ayuda`}
              aria-invalid={porCampo[idDe('fuente')] ? true : undefined}
              onChange={(ev) => cambiar({ fuente: ev.target.value })}
              data-fuente-del-alimento
            />
            {porCampo[idDe('fuente')] ? <p className="campo__error">{porCampo[idDe('fuente')]}</p> : null}
          </div>
        ) : externa ? (
          <div className="campo" data-fuente-de-solo-lectura>
            <p className="detalle-visual__titulo">{F.fuenteDeSoloLectura}</p>
            <p className="nota">{externa.provider === 'USDA_FDC_SR_LEGACY' ? F.tablaOficial(externa.externalId) : externa.provider === 'OPEN_FOOD_FACTS' ? F.producto(externa.externalId) : ETIQUETA_DE_PROVEEDOR[externa.provider]}</p>
            {externa.usdaReference ? <p className="nota">{F.descripcionOriginal(externa.usdaReference.originalDescription)}</p> : null}
            {externa.usdaReference ? <p className="nota">{F.preparacion(externa.usdaReference.preparationDescription)}</p> : null}
            <p className="nota">{F.licencia(externa.license.label)}</p>
          </div>
        ) : null}

        {energiaAConfirmar && esperada !== null ? (
          <Aviso tipo="info" enfocar>
            <p>{F.energiaRara(esperada)}</p>
            <p>
              <button type="button" className="boton boton--secundario" onClick={() => void guardar(null, true)} data-guardar-igual>
                {F.guardarIgual}
              </button>
            </p>
          </Aviso>
        ) : null}

        {fallo ? (
          <Aviso tipo="error" enfocar>
            <p>{fallo}</p>
            {conflicto ? (
              <p>
                <button type="button" className="boton boton--secundario" onClick={() => void volverALeer()} data-volver-a-leer>
                  {C.errores.volverALeer}
                </button>
              </p>
            ) : null}
          </Aviso>
        ) : null}

        <div className="acciones ejercicio-de-todos__acciones">
          {nadaQueEditar ? null : (
            <button type="submit" className="boton boton--primario" aria-disabled={enviando !== null || undefined} data-guardar-alimento>
              {enviando === 'guardando' ? F.guardando : visto ? F.guardar : F.crear}
            </button>
          )}
          <button type="button" className="boton boton--enlace" onClick={alCancelar}>
            {visto ? F.cerrar : F.cancelar}
          </button>
          {visto ? (
            <button type="button" className="boton boton--secundario ejercicio-de-todos__baja" onClick={() => (setFalloDeBaja(null), setPreguntarBaja(true))} data-dar-de-baja>
              {C.baja.dar}
            </button>
          ) : null}
        </div>
      </form>

      {/* La historia y lo que lo usa van fuera del formulario: se leen, no se editan. */}
      {visto ? <HistoriaYUsos alimento={visto} /> : null}

      {/* El diálogo va fuera del formulario: sus botones no lo envían. */}
      {visto ? (
        <DialogoDeConfirmacion
          abierto={preguntarBaja}
          titulo={C.baja.pregunta(visto.name)}
          textoVolver={C.baja.cancelar}
          textoConfirmar={C.baja.confirmar}
          textoEnviando={C.baja.dandoDeBaja}
          peligro
          enviando={enviando === 'baja'}
          error={falloDeBaja}
          focoEnVolver
          onVolver={() => setPreguntarBaja(false)}
          onConfirmar={() => void darDeBaja()}
        >
          <p>{C.baja.explicacion}</p>
          {visto.equivalentOf ? <p data-baja-equivalentes>{C.baja.equivalentes(visto.equivalentOf)}</p> : null}
          <div className="campo">
            <label htmlFor={idDe('motivo')}>{C.baja.motivo}</label>
            <p id={`${idDe('motivo')}-ayuda`} className="campo__ayuda">
              {C.baja.motivoAyuda}
            </p>
            <textarea id={idDe('motivo')} rows={2} maxLength={300} value={motivo} aria-describedby={`${idDe('motivo')}-ayuda`} onChange={(ev) => setMotivo(ev.target.value)} data-motivo-de-la-baja />
          </div>
        </DialogoDeConfirmacion>
      ) : null}
    </>
  );
}

/** La historia (lo más nuevo primero) y lo que lo usa: lo que conserva su versión, las equivalencias y el Recetario de BE. */
function HistoriaYUsos({ alimento }: { alimento: AlimentoDeBeAdministrado }) {
  const historia = alimento.history;
  const usos = alimento.recipeBookUses;
  return (
    <div className="alimento-de-be__lecturas">
      <section aria-labelledby={`historia-${alimento.catalogItemId}`} data-historia-del-alimento>
        <h3 id={`historia-${alimento.catalogItemId}`}>{C.historia.titulo}</h3>
        {historia === undefined ? (
          <p aria-busy="true">{C.cargando}</p>
        ) : historia.length === 0 ? (
          <p className="nota">{C.historia.vacia}</p>
        ) : (
          <ul className="lista-compacta">
            {historia.map((h, i) => (
              <li key={`${h.at}-${i}`}>
                {cambioDelAlimentoEnPalabras(h)} <span className="nota">· {C.historia.quien(h.by)} · {dia(h.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby={`usos-${alimento.catalogItemId}`} data-lo-usan>
        <h3 id={`usos-${alimento.catalogItemId}`}>{C.loUsan.titulo}</h3>
        <p className="nota">{C.loUsan.queConserva}</p>
        {alimento.equivalentOf ? <p className="nota">{C.loUsan.equivalenteDe(alimento.equivalentOf)}</p> : null}
        {usos === undefined ? (
          <p aria-busy="true">{C.cargando}</p>
        ) : usos.length === 0 ? (
          <p className="nota">{C.loUsan.ningunaReceta}</p>
        ) : (
          <ul className="lista-compacta">
            {usos.map((u) => (
              <li key={u.recipeId} data-uso-en-el-recetario={u.current ? 'de-hoy' : 'anterior'}>
                {C.loUsan.receta(u.name, u.current, u.available)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
