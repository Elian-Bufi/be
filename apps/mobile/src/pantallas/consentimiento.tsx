/**
 * APK · La pantalla única de consentimiento (WP-COMPARTIR, DL-176; decisión de Dirección del 2026-11-15). Reemplaza la del
 * B2 solo (CAND-10-CON-01): conectar con el profesional (aceptar el vínculo, por Vínculos o por el enlace, el QR o el
 * código) es lo único que pide un paso aparte; después, esta pantalla, con todo lo que sirve para planificar con conciencia
 * de las otras áreas, preseleccionado, y un toque.
 *
 * - **Qué dice** (Ley 25.326, art. 5: libre, expreso e informado): en pocas líneas, qué ve el profesional y para qué; cada
 *   cosa que se comparte, en una línea (qué, de quién, para quién y para qué); el aviso del perfil del profesional
 *   (08 §12.3) y la aclaración de 10-B04:398; que las notas privadas nunca se comparten y que todo se puede retirar.
 * - **Qué trae marcado** (API-CMP-01): su área (B2), el tratamiento de los datos de salud si falta (A3), el resumen y el
 *   plan vigente de las otras áreas para este profesional y lo de su área para los demás, la historia anterior del área si
 *   la hubo y los hábitos si corresponde. Lo que la persona retiró antes no vuelve marcado.
 * - **Los botones:** «Aceptar y compartir», el principal; «Elegir qué compartir», que despliega un interruptor por cosa; y
 *   «Ahora no», que no escribe nada. Los dos últimos son botones a la vista, no enlaces chicos (CMP-D8, ratificado el 19/11).
 * - **Lo que se registra** (API-CMP-02): un toque escribe todos los actos, cada uno con su texto, su versión y su
 *   auditoría, en una sola transacción. Los textos completos de lo marcado se leen acá mismo, plegados, cada uno con su
 *   versión y su huella: lo que se muestra es lo que se acepta (08 §12.2).
 * - El vínculo se acepta antes, aparte, con «Aceptar vínculo» (10-B04 prohíbe fusionar vínculo y B2 en un botón); esta
 *   pantalla aparece enseguida. Sin un componente (`vinculoId` nulo), es la de «Compartir todo con tus profesionales».
 * - Si después de compartir sigue faltando el tratamiento de datos de salud (porque se desmarcó), abajo va el último paso,
 *   con el mismo bloque de Privacidad (`PasoQueFaltaParaElAcceso`).
 *
 * DL-239 (pedido de Dirección del 2026-12-10): **todos los permisos del vínculo, juntos**, enseguida de aceptarlo.
 * - Se suman las fotos de tus comidas (la evidencia visual de DL-125) en los vínculos de Nutrición, sin marcar, como las
 *   fotos de chequeo; los hábitos (con el registro diario) se ofrecen siempre, aunque todavía no haya ninguno; y el renglón
 *   del área dice que incluye responder los formularios.
 * - Lo que queda sin marcar está a la vista, con lo que pasa sin cada cosa («Sin esto, … no puede …»).
 * - Si queda afuera lo que hace falta para trabajar (el A3 o el área), un aviso dice que el profesional todavía no va a
 *   poder trabajar con tus datos y el lugar real para hacerlo después: lo del área en el vínculo y el A3 en Privacidad
 *   («Quién ve qué» no cambia ninguno de los dos, corrección de la revisión del PR 396). El aviso trae «Compartir lo que
 *   falta», que abre esta misma pantalla de permisos para ese vínculo. «Ahora no» primero muestra ese aviso, con
 *   «Compartir lo que falta» y «Seguir sin compartir».
 * Las reglas y los textos son del dominio (`permisos-del-vinculo.ts`), los mismos del website.
 *
 * DL-243 (ratificada el 2026-12-18): al aceptar una invitación de varias áreas, **una sola pantalla** con todos los
 * componentes aceptados (`vinculoIds`, del mismo profesional): API-CMP-01 con `relationshipIds` trae el A3 una vez, el B2 de
 * cada área, los hábitos y las fotos de chequeo una vez por profesional y las fotos de tus comidas solo en Nutrición; un
 * toque (API-CMP-02, con los mismos `relationshipIds`) escribe todo en una transacción. Cada B2 sigue siendo un acto de su
 * área, con su texto.
 */
import { COPY, COPY_COMPARTIR as C, COPY_INVITACION, COPY_VINCULO, avisoDeAhoraNo, avisoSinTrabajar, faltaParaTrabajar, type DetalleDeVinculoResponse, type Resultado } from '@be/domain';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import { LoQueSeComparte, LoQueYaSeComparte, SalidasDelRechazo, TextosCompletos } from '../compartir';
import { lineaDe, marcadasAlEntrar, partesDeLaPropuesta, pedidoDelToque, rechazoDelToque, textoDelBoton, textosParaLeer, type Propuesta, type RechazoDelToque } from '../compartir-en-el-telefono';
import { Cargando, ErrorConReintento } from '../estados';
import { useClaveDeIntento } from '../intento';
import { useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { PasoQueFaltaParaElAcceso } from '../paso-que-falta';
import { Aviso, Boton, Dato, Parrafo, Subtitulo, Titulo } from '../ui';

type Vinculo = DetalleDeVinculoResponse['data'];
type Carga =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'no-revelable' }
  | { readonly tipo: 'error'; readonly sinConexion: boolean }
  /** `vinculos`: el de la pantalla o, DL-243, los de varias áreas del mismo profesional, en el orden en que se aceptaron. */
  | { readonly tipo: 'listo'; readonly propuesta: Propuesta; readonly vinculos: readonly Vinculo[] };
type AvisoSinTrabajar = NonNullable<ReturnType<typeof avisoSinTrabajar>>;
type Acto =
  | { readonly tipo: 'libre' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'fallo'; readonly rechazo: RechazoDelToque }
  /** DL-239: con lo que quedó afuera para trabajar (el área; el A3 lo dice `PasoQueFaltaParaElAcceso`), o `null`. */
  | { readonly tipo: 'hecho'; readonly lineas: readonly string[]; readonly aviso: AvisoSinTrabajar | null }
  /** DL-239: tocó «Ahora no» y falta algo para trabajar: el aviso, antes de salir. */
  | { readonly tipo: 'ahora-no'; readonly aviso: AvisoSinTrabajar };

const noRevelable = (r: Resultado<unknown>) => !r.ok && r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND';
const sinConexion = (r: Resultado<unknown> | null) => r !== null && !r.ok && r.tipo === 'RED';

export function PantallaDeConsentimiento({
  token,
  vinculoId,
  vinculoIds,
  recienAceptado = false,
  salir,
  ir,
  volver,
  subir,
}: {
  token: string;
  /** El componente del vínculo; `null`, «Compartir todo con tus profesionales». */
  vinculoId: string | null;
  /** DL-243: los componentes aceptados con una invitación de varias áreas (de 2 a 3; el primero es `vinculoId`). */
  vinculoIds?: readonly string[];
  /** Se llegó aceptando el vínculo: arriba se dice que quedó aceptado. */
  recienAceptado?: boolean;
  salir: (motivo: Salida) => void;
  ir: Ir;
  volver: () => void;
  /** Lleva la pantalla al principio, donde queda el resultado del acto. */
  subir: () => void;
}) {
  const sesionPerdida = useSesionPerdida(salir);
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [eligiendo, setEligiendo] = useState(false);
  const [acto, setActo] = useState<Acto>({ tipo: 'libre' });
  const intento = useClaveDeIntento();
  const enCurso = useRef(false);
  const generacion = useRef(0);

  // DL-243: con varios componentes, la pantalla es la de todos (`relationshipIds`); con uno, la de siempre. Va como texto
  // para que un arreglo nuevo en cada dibujo no vuelva a leer.
  const losVarios = vinculoIds && vinculoIds.length > 1 ? vinculoIds.join(',') : null;
  const varios = losVarios !== null;

  // API-CMP-01 dice qué se comparte y con qué textos; REL-06, cómo está hoy cada vínculo (y con quién).
  const cargar = useCallback(async () => {
    const esta = ++generacion.current;
    setCarga({ tipo: 'cargando' });
    const ids = losVarios ? losVarios.split(',') : vinculoId ? [vinculoId] : [];
    const componentes = losVarios ? ids : vinculoId;
    const [p, vs] = await Promise.all([api.loQueSePuedeCompartir(token, componentes), Promise.all(ids.map((id) => api.consultarVinculo(token, id)))]);
    if (esta !== generacion.current || sesionPerdida(p) || vs.some((v) => sesionPerdida(v))) return;
    if (noRevelable(p) || vs.some(noRevelable)) return setCarga({ tipo: 'no-revelable' });
    if (!p.ok || vs.some((v) => !v.ok)) return setCarga({ tipo: 'error', sinConexion: sinConexion(p) || vs.some(sinConexion) });
    setCarga({ tipo: 'listo', propuesta: p.datos.data, vinculos: vs.flatMap((v) => (v.ok ? [v.datos.data] : [])) });
    setMarcadas(marcadasAlEntrar(p.datos.data.items));
    setEligiendo(false);
  }, [token, vinculoId, losVarios, sesionPerdida]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  /** Lo que la pantalla mostró ya no es lo vigente: se descarta el intento y se vuelve a leer. */
  const actualizar = () => {
    intento.descartar();
    setActo({ tipo: 'libre' });
    void cargar();
  };

  const nombreDelVinculo = carga.tipo === 'listo' ? (carga.vinculos[0]?.professional.displayName ?? null) : null;

  /** DL-239: «Ahora no» avisa primero qué pasa, si falta algo para trabajar; si no falta nada, sale como siempre. */
  function ahoraNo(p: Propuesta) {
    const aviso = avisoDeAhoraNo(p.items, nombreDelVinculo);
    if (aviso) {
      setActo({ tipo: 'ahora-no', aviso });
      subir();
      return;
    }
    irAlVinculo();
  }

  async function compartir(p: Propuesta) {
    if (enCurso.current || marcadas.size === 0) return;
    enCurso.current = true;
    setActo({ tipo: 'enviando' });
    const r = await api.compartirLoElegido(token, pedidoDelToque(p, marcadas), intento.actual());
    enCurso.current = false;
    intento.registrar(r);
    if (r.ok) {
      // Si quedó afuera el área de algún profesional, se dice; el A3 que falta lo resuelve el último paso de abajo.
      const falta = faltaParaTrabajar(p.items, marcadas);
      const aviso = falta && falta.areas.length > 0 ? avisoSinTrabajar(p.items, new Set([...marcadas, 'HEALTH_DATA']), nombreDelVinculo) : null;
      setActo({ tipo: 'hecho', lineas: p.items.filter((i) => marcadas.has(i.key)).map(lineaDe), aviso });
      subir();
      return;
    }
    if (sesionPerdida(r)) return;
    setActo({ tipo: 'fallo', rechazo: rechazoDelToque(r) });
  }

  /**
   * DL-239 · «Compartir lo que falta»: esta misma pantalla de permisos, para el vínculo al que le falta el área. Si es este
   * (o solo falta el A3), se vuelve a leer y se muestra de nuevo; si es otro (desde «Compartir todo»), se abre la suya.
   */
  const abrirLosPermisos = (aviso: AvisoSinTrabajar) => {
    const otro = aviso.vinculos.find((id) => id !== vinculoId);
    if (vinculoId === null && otro) return ir({ nombre: 'consentimiento', vinculoId: otro });
    actualizar();
  };

  // El vínculo reemplaza a esta pantalla: si se llegó desde ese vínculo, se vuelve a él; si no, hereda el origen. DL-243: con
  // varios componentes, Vínculos, donde están todos.
  const irAlVinculo = () => (varios ? ir({ nombre: 'vinculos' }, 'reemplazar') : vinculoId ? ir({ nombre: 'vinculo', id: vinculoId }, 'reemplazar') : volver());
  const textoDeVerVinculo = varios ? COPY_INVITACION.aMedias.irAVinculos : C.verVinculo;
  const irAQuienVeQue = () => ir({ nombre: 'quien-ve-que' }, 'reemplazar');
  const irAPrivacidad = () => ir({ nombre: 'privacidad' });
  const vinculos = carga.tipo === 'listo' ? carga.vinculos : [];
  const vinculo = vinculos[0] ?? null;
  const nombre = vinculo?.professional.displayName ?? null;
  const titulo = nombre ? C.titulo(nombre) : C.tarjeta.titulo;
  const aceptado = recienAceptado ? <Aviso tipo="exito" titulo={COPY_VINCULO.vinculoAceptado} /> : null;

  if (acto.tipo === 'hecho') {
    return (
      <>
        <Titulo>{titulo}</Titulo>
        <Aviso tipo="exito" titulo={C.listo}>
          {acto.lineas.map((l) => (
            <Parrafo key={l}>{l}</Parrafo>
          ))}
          <Parrafo tenue>{C.listoDetalle}</Parrafo>
          {vinculoId ? <Boton texto={textoDeVerVinculo} onPress={irAlVinculo} /> : null}
          <Boton texto={C.irAQuienVeQue} tipo="secundario" onPress={irAQuienVeQue} />
        </Aviso>
        {acto.aviso ? (
          <AvisoDeTrabajo aviso={acto.aviso}>
            <Boton texto={C.sinTrabajar.compartirLoQueFalta} onPress={() => acto.aviso && abrirLosPermisos(acto.aviso)} />
          </AvisoDeTrabajo>
        ) : null}
        <PasoQueFaltaParaElAcceso token={token} sesionPerdida={sesionPerdida} irAPrivacidad={irAPrivacidad} />
      </>
    );
  }

  if (acto.tipo === 'ahora-no') {
    return (
      <>
        <Titulo>{titulo}</Titulo>
        {aceptado}
        <AvisoDeTrabajo aviso={acto.aviso}>
          {/* Vuelve a esta pantalla, con lo que estaba elegido: es la de los permisos de este vínculo. */}
          <Boton texto={C.sinTrabajar.compartirLoQueFalta} onPress={() => setActo({ tipo: 'libre' })} />
          <Boton texto={C.ahoraNoAviso.seguir} tipo="secundario" onPress={irAlVinculo} />
        </AvisoDeTrabajo>
      </>
    );
  }

  if (carga.tipo !== 'listo') {
    return (
      <>
        <Titulo>{titulo}</Titulo>
        {aceptado}
        {carga.tipo === 'cargando' ? <Cargando forma="lista" /> : null}
        {carga.tipo === 'error' ? <ErrorConReintento sinConexion={carga.sinConexion} onReintentar={() => void cargar()} /> : null}
        {carga.tipo === 'no-revelable' ? (
          <Aviso tipo="info" titulo={COPY_VINCULO.noPudimosAbrir}>
            <Boton texto={COPY_VINCULO.volver} tipo="secundario" onPress={volver} />
          </Aviso>
        ) : null}
      </>
    );
  }

  const p = carga.propuesta;
  const { ofrecidas, dadas } = partesDeLaPropuesta(p);
  // 08 §12.3: el aviso del perfil de cada profesional cuya área se autoriza acá (con su nombre, si es más de uno).
  const avisosDelPerfil = p.items.flatMap((i) => (i.kind === 'AREA_CONSENT' && i.offered ? [{ key: i.key, nombre: i.professional.displayName, aviso: i.profileNotice }] : []));
  const enviando = acto.tipo === 'enviando';
  const rechazo = acto.tipo === 'fallo' ? acto.rechazo : null;
  // DL-239: con lo marcado ahora, si el profesional todavía no va a poder trabajar (cambia al tocar cada casilla).
  const avisoConLoMarcado = avisoSinTrabajar(p.items, marcadas, nombreDelVinculo);
  const noAceptado = vinculos.find((v) => v.relationshipState !== 'ACEPTADO') ?? null;

  return (
    <>
      <Titulo>{titulo}</Titulo>
      {aceptado}
      <Parrafo>
        {vinculo
          ? vinculos.length > 1
            ? C.introDeVariasAreas(vinculo.professional.displayName, vinculos.map((v) => v.scope.code))
            : C.intro(vinculo.professional.displayName, vinculo.scope.code)
          : C.introDeTodo}
      </Parrafo>

      {ofrecidas.length === 0 ? (
        <>
          {noAceptado ? (
            <>
              <Parrafo>{C.vinculoNoAceptado}</Parrafo>
              <Dato etiqueta={vinculos.length > 1 ? `Estado del vínculo · ${noAceptado.scope.label}` : 'Estado del vínculo'} valor={COPY_VINCULO.estadoDeVinculo[noAceptado.relationshipState]} />
            </>
          ) : (
            <Aviso tipo="info" titulo={C.nadaPendiente} />
          )}
          <LoQueYaSeComparte cosas={dadas} />
          {vinculoId ? <Boton texto={textoDeVerVinculo} tipo="secundario" onPress={irAlVinculo} /> : null}
          {/* DL-246 (crítica del 14/12): una acción es un botón, no un texto en el color del acento. */}
          <Boton texto={C.irAQuienVeQue} tipo="secundario" icono="derecha" iconoAlFinal onPress={irAQuienVeQue} />
        </>
      ) : (
        <>
          {avisosDelPerfil.map((a) => (
            <Parrafo key={a.key}>{avisosDelPerfil.length > 1 ? `${a.nombre}: ${a.aviso}` : a.aviso}</Parrafo>
          ))}
          {avisosDelPerfil.length > 0 ? <Aviso tipo="info" titulo={COPY_VINCULO.aclaracionDeConsentimiento} /> : null}

          <Subtitulo>{C.loQueCompartis}</Subtitulo>
          <LoQueSeComparte propuesta={p} marcadas={marcadas} eligiendo={eligiendo} alCambiar={setMarcadas} deshabilitado={enviando} />
          <LoQueYaSeComparte cosas={dadas} />
          <Parrafo>{C.nuncaSeComparte}</Parrafo>
          <Parrafo tenue>{C.podesRetirar}</Parrafo>

          {marcadas.size > 0 ? <Parrafo>{C.alTocar}</Parrafo> : null}
          <TextosCompletos textos={textosParaLeer(p, marcadas)} />
          {avisoConLoMarcado ? <AvisoDeTrabajo aviso={avisoConLoMarcado} /> : null}

          {rechazo ? <SalidasDelRechazo rechazo={rechazo} actualizar={actualizar} irAPrivacidad={irAPrivacidad} /> : null}
          {!rechazo?.actualizar ? (
            <Boton
              texto={enviando ? C.compartiendo : rechazo?.reintentar ? COPY.reintentar : textoDelBoton(eligiendo)}
              onPress={() => void compartir(p)}
              ocupado={enviando}
              deshabilitado={marcadas.size === 0}
            />
          ) : null}
          {!eligiendo ? <Boton texto={C.elegir} tipo="secundario" onPress={() => setEligiendo(true)} deshabilitado={enviando} /> : null}
          {/* CMP-D8 (DL-176), ratificado el 19/11: «Ahora no» es un botón a la vista, como «Elegir qué compartir», y no un
              enlace chico: el consentimiento es libre (Ley 25.326, art. 5) si decir que no está tan a mano como decir que sí. */}
          <Boton texto={C.ahoraNo} tipo="secundario" onPress={() => ahoraNo(p)} deshabilitado={enviando} />
        </>
      )}
    </>
  );
}

/** DL-239 · el aviso de que el profesional todavía no va a poder trabajar con tus datos: qué falta y el camino. */
function AvisoDeTrabajo({ aviso, children }: { aviso: AvisoSinTrabajar; children?: ReactNode }) {
  return (
    <Aviso tipo="info" titulo={aviso.titulo}>
      {aviso.lineas.map((l) => (
        <Parrafo key={l}>{l}</Parrafo>
      ))}
      {children}
    </Aviso>
  );
}
