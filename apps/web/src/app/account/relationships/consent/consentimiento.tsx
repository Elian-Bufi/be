'use client';

/**
 * Website `/account/relationships/consent?id=…` — los permisos del vínculo, juntos (WP-COMPARTIR, DL-176; DL-239, pedido
 * de Dirección del 2026-12-10). Lo mismo que la APK (`apps/mobile/src/pantallas/consentimiento.tsx`), con las mismas
 * reglas del dominio (`permisos-del-vinculo.ts`):
 * - **Cuándo aparece:** enseguida después de «Aceptar vínculo» en Vínculos (`recien=1`), sin buscar un enlace; también
 *   desde el vínculo, para revisar lo que se comparte.
 * - **Qué dice** (Ley 25.326, art. 5: libre, expreso e informado): cada cosa en una línea (qué, de quién, para quién y para
 *   qué; el área incluye responder sus formularios); los hábitos, siempre; lo que pasa sin cada cosa («Sin esto, … no
 *   puede …»), debajo de cada casilla desmarcada y en «Lo que no compartís por ahora»; el aviso del perfil del profesional
 *   (08 §12.3) y la aclaración de 10-B04:398; que las notas privadas nunca se comparten, y dónde se retira cada cosa EN LA
 *   WEB (el vínculo o Privacidad).
 * - **Qué trae marcado** (API-CMP-01): lo que la API preselecciona; lo que la persona retiró antes no vuelve marcado.
 * - **El aviso** de que el profesional todavía no va a poder trabajar, si quedan afuera los datos de salud o el área.
 * - **Los botones:** «Aceptar y compartir», «Elegir qué compartir» (una casilla por cosa) y «Ahora no», que primero avisa
 *   qué pasa y después sale sin escribir nada (CMP-D8, DL-239).
 * - **Lo que se registra** (API-CMP-02): un toque escribe todos los actos, en una sola transacción. Los textos completos de
 *   lo marcado se leen acá mismo, plegados, con su versión y su huella (08 §12.2).
 * - **Las fotos de tus comidas** (y las de chequeo) se comparten solo desde la APK: el website no declara esas capacidades y
 *   la API no se las lista.
 */
import {
  alternarCosa,
  avisoDeAhoraNo,
  avisoSinTrabajar,
  caminosDe,
  COPY,
  COPY_COMPARTIR as C,
  COPY_VINCULO,
  hayPropuestasDeTexto,
  lineaDeLoQueSeComparte,
  loQueNoCompartisPorAhora,
  marcadasAlAbrir,
  ofrecidasYDadas,
  pedidoParaCompartir,
  porQueNoSePuedeMarcar,
  sinEsto,
  textoDelBotonDeCompartir,
  textosParaLeerAlCompartir,
  type CosaParaCompartir,
  type DetalleDeVinculoResponse,
  type PropuestaParaCompartir,
  type RechazoAlCompartir,
  type Resultado,
  type TextoParaCompartir,
} from '@be/domain';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Cargando, ErrorConReintento } from '../../../../components/estados';
import { Aviso } from '../../../../components/formulario';
import { api } from '../../../../lib/api';
import { dia } from '../../../../lib/formato';
import { useClaveDeIntento } from '../../../../lib/intento';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { EsperandoSesion } from '../../../../lib/sesion';
import { rechazoDelToque } from './compartir-reglas';
import './compartir.css';

type Vinculo = DetalleDeVinculoResponse['data'];
type AvisoDeTrabajo = { readonly titulo: string; readonly lineas: readonly string[] };
type Carga = { readonly tipo: 'cargando' } | { readonly tipo: 'no-revelable' } | { readonly tipo: 'error' } | { readonly tipo: 'listo'; readonly propuesta: PropuestaParaCompartir; readonly vinculo: Vinculo };
type Acto =
  | { readonly tipo: 'libre' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'fallo'; readonly rechazo: RechazoAlCompartir }
  /** DL-239: «Ahora no» primero avisa qué pasa; recién después sale sin compartir nada. */
  | { readonly tipo: 'ahora-no'; readonly aviso: AvisoDeTrabajo }
  | { readonly tipo: 'hecho'; readonly lineas: readonly string[]; readonly aviso: AvisoDeTrabajo | null };

const noRevelable = (r: Resultado<unknown>) => !r.ok && r.tipo === 'API' && (r.codigo === 'RESOURCE_NOT_FOUND' || r.codigo === 'RELATIONSHIP_NOT_READY_FOR_CONSENT');
const PRIVACIDAD = '/account/privacy';
/** Dónde se retira y se completa cada cosa en el website: el vínculo o Privacidad (nunca «Quién ve qué», que es de la APK). */
const CAMINOS = caminosDe('WEB');

export function Consentimiento() {
  const router = useRouter();
  const parametros = useSearchParams();
  const id = parametros.get('id') ?? '';
  const recienAceptado = parametros.get('recien') === '1';
  const { token, sesionPerdida } = useSesionRequerida(`/account/relationships/consent?id=${id}`);
  const intento = useClaveDeIntento();
  const [carga, setCarga] = useState<Carga>({ tipo: 'cargando' });
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [eligiendo, setEligiendo] = useState(false);
  const [acto, setActo] = useState<Acto>({ tipo: 'libre' });
  const enCurso = useRef(false);
  const generacion = useRef(0);
  const titulo = useRef<HTMLHeadingElement>(null);

  // API-CMP-01 dice qué se comparte y con qué textos; API-REL-06, cómo está hoy el vínculo y con quién.
  const cargar = useCallback(async () => {
    if (!token) return;
    if (!id) return setCarga({ tipo: 'no-revelable' });
    const esta = ++generacion.current;
    setCarga({ tipo: 'cargando' });
    const [p, v] = await Promise.all([api.loQueSePuedeCompartir(token, id), api.consultarVinculo(token, id)]);
    if (esta !== generacion.current || sesionPerdida(p) || sesionPerdida(v)) return;
    if (noRevelable(p) || noRevelable(v)) return setCarga({ tipo: 'no-revelable' });
    if (!p.ok || !v.ok) return setCarga({ tipo: 'error' });
    setCarga({ tipo: 'listo', propuesta: p.datos.data, vinculo: v.datos.data });
    setMarcadas(marcadasAlAbrir(p.datos.data.items));
    setEligiendo(false);
  }, [token, id, sesionPerdida]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  /** El resultado (o el aviso de «Ahora no») queda arriba, con el foco: el lector de pantalla lo anuncia. */
  const llevarArriba = () =>
    window.setTimeout(() => {
      window.scrollTo({ top: 0 });
      titulo.current?.focus();
    }, 0);

  /** Lo que la pantalla mostró ya no es lo vigente: se descarta el intento y se vuelve a leer. */
  const actualizar = () => {
    intento.descartar();
    setActo({ tipo: 'libre' });
    void cargar();
  };

  const enlaceAlVinculo = `/account/relationships/detail?id=${encodeURIComponent(id)}`;
  const vinculo = carga.tipo === 'listo' ? carga.vinculo : null;
  const nombre = vinculo?.professional.displayName ?? null;

  async function compartir(p: PropuestaParaCompartir) {
    if (!token || enCurso.current || marcadas.size === 0) return;
    enCurso.current = true;
    setActo({ tipo: 'enviando' });
    const r = await api.compartirLoElegido(token, pedidoParaCompartir(p, marcadas), intento.actual());
    enCurso.current = false;
    intento.registrar(r);
    if (r.ok) {
      setActo({ tipo: 'hecho', lineas: p.items.filter((i) => marcadas.has(i.key)).map(lineaDeLoQueSeComparte), aviso: avisoSinTrabajar(p.items, marcadas, nombre, 'WEB') });
      llevarArriba();
      return;
    }
    if (sesionPerdida(r)) return;
    setActo({ tipo: 'fallo', rechazo: rechazoDelToque(r) });
  }

  /** DL-239: «Ahora no» avisa qué falta para trabajar (si falta algo); sin nada que avisar, vuelve al vínculo. */
  function ahoraNo(p: PropuestaParaCompartir) {
    const aviso = avisoDeAhoraNo(p.items, nombre, 'WEB');
    if (!aviso) return router.push(enlaceAlVinculo);
    setActo({ tipo: 'ahora-no', aviso });
    llevarArriba();
  }

  if (!token) return <EsperandoSesion />;

  const encabezado = (
    <>
      <h1 ref={titulo} tabIndex={-1}>
        {nombre ? C.titulo(nombre) : C.tarjeta.titulo}
      </h1>
      {recienAceptado && acto.tipo !== 'hecho' ? (
        <Aviso tipo="exito">
          <p className="aviso__titulo">{COPY_VINCULO.vinculoAceptado}</p>
        </Aviso>
      ) : null}
    </>
  );

  if (acto.tipo === 'hecho') {
    return (
      <div className="secciones compartir" data-compartir="hecho">
        {encabezado}
        <Aviso tipo="exito">
          <p className="aviso__titulo">{C.listo}</p>
          <ul className="compartir__lineas">
            {acto.lineas.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p>{CAMINOS.listoDetalle}</p>
        </Aviso>
        {acto.aviso ? (
          <AvisoDeTrabajo aviso={acto.aviso}>
            {/* Como en la APK: vuelve a esta pantalla, leída de nuevo, para compartir lo que falta. */}
            <div className="acciones compartir__acciones">
              <button type="button" className="boton boton--secundario" onClick={actualizar} data-compartir-lo-que-falta>
                {C.sinTrabajar.compartirLoQueFalta}
              </button>
            </div>
          </AvisoDeTrabajo>
        ) : null}
        <p>
          <Link className="boton boton--primario" href={enlaceAlVinculo} data-ver-vinculo>
            {C.verVinculo}
          </Link>
        </p>
      </div>
    );
  }

  if (acto.tipo === 'ahora-no') {
    return (
      <div className="secciones compartir" data-compartir="ahora-no">
        {encabezado}
        <AvisoDeTrabajo aviso={acto.aviso}>
          <div className="acciones compartir__acciones">
            {/* Vuelve a esta pantalla, con lo que estaba elegido: es la de los permisos de este vínculo (como en la APK). */}
            <button type="button" className="boton boton--primario" onClick={() => setActo({ tipo: 'libre' })} data-volver-a-elegir>
              {C.sinTrabajar.compartirLoQueFalta}
            </button>
            <Link className="boton boton--secundario" href={enlaceAlVinculo} data-seguir-sin-compartir>
              {C.ahoraNoAviso.seguir}
            </Link>
          </div>
        </AvisoDeTrabajo>
      </div>
    );
  }

  if (carga.tipo !== 'listo') {
    return (
      <div className="secciones compartir">
        {encabezado}
        {carga.tipo === 'cargando' ? <Cargando forma="tarjeta" filas={3} /> : null}
        {carga.tipo === 'error' ? <ErrorConReintento onReintentar={() => void cargar()} /> : null}
        {carga.tipo === 'no-revelable' ? (
          <Aviso tipo="info">
            <p>{COPY_VINCULO.noPudimosAbrir}</p>
            <p>
              <Link href="/account/relationships">{COPY_VINCULO.volver}</Link>
            </p>
          </Aviso>
        ) : null}
      </div>
    );
  }

  const p = carga.propuesta;
  const v = carga.vinculo;
  const { ofrecidas, dadas } = ofrecidasYDadas(p);
  // 08 §12.3: el aviso del perfil de cada profesional cuya área se autoriza acá (con su nombre, si es más de uno).
  const avisosDelPerfil = p.items.flatMap((i) => (i.kind === 'AREA_CONSENT' && i.offered ? [{ key: i.key, nombre: i.professional.displayName, aviso: i.profileNotice }] : []));
  const enviando = acto.tipo === 'enviando';
  const rechazo = acto.tipo === 'fallo' ? acto.rechazo : null;
  // DL-239: con lo marcado ahora, si el profesional todavía no va a poder trabajar (cambia con cada casilla).
  const avisoConLoMarcado = avisoSinTrabajar(p.items, marcadas, nombre, 'WEB');

  return (
    <div className="secciones compartir" data-compartir="listo">
      {encabezado}
      <p className="compartir__intro">{C.intro(v.professional.displayName, v.scope.code)}</p>

      {ofrecidas.length === 0 ? (
        <>
          {v.relationshipState !== 'ACEPTADO' ? (
            <Aviso tipo="info">
              <p>{C.vinculoNoAceptado}</p>
              <p className="nota">Estado del vínculo: {COPY_VINCULO.estadoDeVinculo[v.relationshipState]}</p>
            </Aviso>
          ) : (
            <Aviso tipo="info">
              <p className="aviso__titulo">{C.nadaPendiente}</p>
            </Aviso>
          )}
          <LoQueYaSeComparte cosas={dadas} />
          <p>
            <Link className="boton boton--secundario" href={enlaceAlVinculo}>
              {C.verVinculo}
            </Link>
          </p>
        </>
      ) : (
        <>
          {avisosDelPerfil.map((a) => (
            <p key={a.key}>{avisosDelPerfil.length > 1 ? `${a.nombre}: ${a.aviso}` : a.aviso}</p>
          ))}
          {avisosDelPerfil.length > 0 ? (
            <Aviso tipo="info">
              <p className="aviso__titulo">{COPY_VINCULO.aclaracionDeConsentimiento}</p>
            </Aviso>
          ) : null}

          <section className="seccion" aria-labelledby="compartir-lo-que">
            <h2 id="compartir-lo-que">{C.loQueCompartis}</h2>
            <LoQueSeComparte propuesta={p} marcadas={marcadas} eligiendo={eligiendo} alCambiar={setMarcadas} deshabilitado={enviando} />
            <LoQueYaSeComparte cosas={dadas} />
            <p>{C.nuncaSeComparte}</p>
            <p className="nota" data-donde-se-retira>
              {CAMINOS.podesRetirar}
            </p>
          </section>

          {marcadas.size > 0 ? <p>{C.alTocar}</p> : null}
          <TextosCompletos textos={textosParaLeerAlCompartir(p, marcadas)} />
          {avisoConLoMarcado ? <AvisoDeTrabajo aviso={avisoConLoMarcado} /> : null}

          {rechazo ? (
            <Aviso tipo="error" enfocar>
              <p>{rechazo.mensaje}</p>
              {rechazo.actualizar ? (
                <p>
                  <button type="button" className="boton boton--secundario" onClick={actualizar}>
                    {C.actualizar}
                  </button>
                </p>
              ) : null}
              {rechazo.privacidad ? (
                <p>
                  <Link className="boton boton--secundario" href={PRIVACIDAD}>
                    Ir a Privacidad
                  </Link>
                </p>
              ) : null}
            </Aviso>
          ) : null}
          <div className="acciones compartir__acciones">
            {!rechazo?.actualizar ? (
              <button type="button" className="boton boton--primario" onClick={() => void compartir(p)} disabled={enviando || marcadas.size === 0} aria-busy={enviando} data-aceptar-y-compartir>
                {enviando ? C.compartiendo : rechazo?.reintentar ? COPY.reintentar : textoDelBotonDeCompartir(eligiendo)}
              </button>
            ) : null}
            {!eligiendo ? (
              <button type="button" className="boton boton--secundario" onClick={() => setEligiendo(true)} disabled={enviando} data-elegir-que-compartir>
                {C.elegir}
              </button>
            ) : null}
            {/* CMP-D8 (DL-176), ratificado el 19/11: «Ahora no» es un botón a la vista, como «Elegir qué compartir», y no un
                enlace chico: el consentimiento es libre (Ley 25.326, art. 5) si decir que no está tan a mano como decir que sí.
                DL-239: primero avisa qué pasa; no escribe nada. */}
            <button type="button" className="boton boton--secundario" onClick={() => ahoraNo(p)} disabled={enviando} data-ahora-no>
              {C.ahoraNo}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** DL-239 · el aviso de que el profesional todavía no va a poder trabajar con tus datos: qué falta y dónde se hace en la web. */
function AvisoDeTrabajo({ aviso, children = null }: { aviso: AvisoDeTrabajo; children?: ReactNode }) {
  return (
    <Aviso tipo="info">
      <div data-aviso-de-trabajo>
        <p className="aviso__titulo">{aviso.titulo}</p>
        {aviso.lineas.map((l) => (
          <p key={l}>{l}</p>
        ))}
        {children}
      </div>
    </Aviso>
  );
}

/**
 * La lista de lo que se comparte. Sin `eligiendo`: lo marcado, en líneas, y «Lo que no compartís por ahora» con lo que
 * pasa sin cada cosa. Con `eligiendo`: todo lo que se ofrece, con su casilla; debajo de cada una desmarcada, «Sin esto, …»,
 * o por qué no se puede marcar (los datos de salud o el área).
 */
function LoQueSeComparte({ propuesta, marcadas, eligiendo, alCambiar, deshabilitado }: { propuesta: PropuestaParaCompartir; marcadas: ReadonlySet<string>; eligiendo: boolean; alCambiar: (nuevas: Set<string>) => void; deshabilitado: boolean }) {
  const id = useId();
  const ofrecidas = propuesta.items.filter((i) => i.offered);
  if (!eligiendo) {
    const lineas = ofrecidas.filter((i) => marcadas.has(i.key));
    const sinMarcar = loQueNoCompartisPorAhora(propuesta, marcadas);
    return (
      <>
        {lineas.length === 0 ? (
          <p className="nota">{C.nadaElegido}</p>
        ) : (
          <ul className="compartir__lineas" data-lo-que-se-comparte>
            {lineas.map((i) => (
              <li key={i.key}>{lineaDeLoQueSeComparte(i)}</li>
            ))}
          </ul>
        )}
        {sinMarcar.length > 0 ? (
          <div className="compartir__no" data-lo-que-no-compartis>
            <h3>{C.loQueNoCompartis}</h3>
            <ul>
              {sinMarcar.map((x) => (
                <li key={x.cosa.key}>
                  <span>{x.linea}</span>
                  <span className="nota">{x.sinEsto}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </>
    );
  }
  return (
    <ul className="compartir__casillas" data-elegir>
      {ofrecidas.map((i, n) => {
        const marcada = marcadas.has(i.key);
        const porQueNo = marcada ? null : porQueNoSePuedeMarcar(propuesta.items, marcadas, i.key);
        const ayuda = `${id}-${n}-ayuda`;
        // Desmarcada: lo que pasa sin ella; si no se puede marcar, por qué (los datos de salud o el área).
        const debajo = marcada ? null : (porQueNo ?? sinEsto(i));
        return (
          <li key={i.key}>
            <label className={`casilla-grande${marcada ? ' casilla-grande--marcada' : ''}`}>
              <input
                type="checkbox"
                checked={marcada}
                disabled={deshabilitado || porQueNo !== null}
                aria-describedby={debajo ? ayuda : undefined}
                onChange={() => alCambiar(alternarCosa(propuesta.items, marcadas, i.key))}
                data-cosa={i.key}
              />
              <span>{lineaDeLoQueSeComparte(i)}</span>
            </label>
            {debajo ? (
              <p id={ayuda} className="nota" data-sin-esto={porQueNo ? undefined : ''}>
                {debajo}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Lo que ya se comparte (dado y completo), plegado, con desde cuándo. */
function LoQueYaSeComparte({ cosas }: { cosas: readonly CosaParaCompartir[] }) {
  if (cosas.length === 0) return null;
  return (
    <details className="compartir__ya">
      <summary>{C.yaLoCompartis}</summary>
      <ul className="compartir__lineas">
        {cosas.map((i) => (
          <li key={i.key}>
            {lineaDeLoQueSeComparte(i)} {i.since ? <span className="nota">{C.desde(dia(i.since))}</span> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Los textos que se aceptan, cada uno plegado con su versión y su huella; el aviso si alguno es una propuesta. */
function TextosCompletos({ textos }: { textos: readonly TextoParaCompartir[] }) {
  if (textos.length === 0) return null;
  return (
    <section className="seccion compartir__textos" aria-labelledby="compartir-textos">
      <h2 id="compartir-textos">{C.losTextos}</h2>
      {hayPropuestasDeTexto(textos) ? <p className="nota">{C.propuestos}</p> : null}
      {textos.map((t) => (
        <details key={t.id} className="texto-legal-plegado">
          <summary>{t.title}</summary>
          <article className="texto-legal" aria-label={t.title}>
            <dl className="datos datos--compactos">
              <div>
                <dt>Versión</dt>
                <dd>
                  <code>{t.id}</code>
                </dd>
              </div>
              <div>
                <dt>Vigente desde</dt>
                <dd>{t.effectiveFrom.slice(0, 10)}</dd>
              </div>
              <div>
                <dt>Huella SHA-256</dt>
                <dd>
                  <code className="huella">{t.textHash}</code>
                </dd>
              </div>
            </dl>
            {t.text.split('\n\n').map((parrafo, i) => (
              <p key={i}>{parrafo}</p>
            ))}
          </article>
        </details>
      ))}
    </section>
  );
}
