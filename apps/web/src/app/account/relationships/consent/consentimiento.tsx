'use client';

/**
 * Website `/account/relationships/consent?id=…` — la pantalla única de consentimiento (WP-COMPARTIR, DL-176; pedido de Elián
 * del 2026-12-10: los permisos del vínculo juntos, en un flujo corto, justo después de aceptar al profesional). Reemplaza la
 * del B2 solo (CAND-10-CON-01) y es la misma que la de la APK (`apps/mobile/src/pantallas/consentimiento.tsx`):
 * - **Cuándo aparece:** enseguida después de «Aceptar vínculo» en Vínculos (`recien=1`), sin buscar un enlace; también
 *   desde el vínculo, para revisar lo que se comparte.
 * - **Qué dice** (Ley 25.326, art. 5: libre, expreso e informado): qué ve el profesional y para qué; cada cosa en una línea
 *   (qué, de quién, para quién y para qué); el aviso del perfil del profesional (08 §12.3) y la aclaración de 10-B04:398;
 *   que las notas privadas nunca se comparten y que todo se puede retirar.
 * - **Qué trae marcado** (API-CMP-01): lo que la API preselecciona; lo que la persona retiró antes no vuelve marcado.
 * - **Los botones:** «Aceptar y compartir», el principal; «Elegir qué compartir», que despliega una casilla por cosa; y
 *   «Ahora no», que no escribe nada. Los dos últimos son botones a la vista, no enlaces chicos (CMP-D8).
 * - **Lo que se registra** (API-CMP-02): un toque escribe todos los actos, cada uno con su texto, su versión y su auditoría,
 *   en una sola transacción. Los textos completos de lo marcado se leen acá mismo, plegados, con su versión y su huella: lo
 *   que se muestra es lo que se acepta (08 §12.2).
 * - El vínculo se acepta antes, aparte, con «Aceptar vínculo» (10-B04 prohíbe fusionar vínculo y B2 en un botón).
 */
import { COPY, COPY_COMPARTIR as C, COPY_VINCULO, type DetalleDeVinculoResponse, type Resultado } from '@be/domain';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Cargando, ErrorConReintento } from '../../../../components/estados';
import { Aviso } from '../../../../components/formulario';
import { api } from '../../../../lib/api';
import { dia } from '../../../../lib/formato';
import { useClaveDeIntento } from '../../../../lib/intento';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { EsperandoSesion } from '../../../../lib/sesion';
import {
  alternar,
  faltaElA3,
  hayPropuestas,
  lineaDe,
  marcadasAlEntrar,
  partesDeLaPropuesta,
  pedidoDelToque,
  rechazoDelToque,
  sePuedeMarcar,
  textoDelBoton,
  textosParaLeer,
  type Cosa,
  type Propuesta,
  type RechazoDelToque,
  type TextoDeLaPropuesta,
} from './compartir-reglas';
import './compartir.css';

type Vinculo = DetalleDeVinculoResponse['data'];
type Carga = { readonly tipo: 'cargando' } | { readonly tipo: 'no-revelable' } | { readonly tipo: 'error' } | { readonly tipo: 'listo'; readonly propuesta: Propuesta; readonly vinculo: Vinculo };
type Acto =
  | { readonly tipo: 'libre' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'fallo'; readonly rechazo: RechazoDelToque }
  | { readonly tipo: 'hecho'; readonly lineas: readonly string[]; readonly faltaElA3: boolean };

const noRevelable = (r: Resultado<unknown>) => !r.ok && r.tipo === 'API' && (r.codigo === 'RESOURCE_NOT_FOUND' || r.codigo === 'RELATIONSHIP_NOT_READY_FOR_CONSENT');
const PRIVACIDAD = '/account/privacy';

export function Consentimiento() {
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
    setMarcadas(marcadasAlEntrar(p.datos.data.items));
    setEligiendo(false);
  }, [token, id, sesionPerdida]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  /** Lo que la pantalla mostró ya no es lo vigente: se descarta el intento y se vuelve a leer. */
  const actualizar = () => {
    intento.descartar();
    setActo({ tipo: 'libre' });
    void cargar();
  };

  async function compartir(p: Propuesta) {
    if (!token || enCurso.current || marcadas.size === 0) return;
    enCurso.current = true;
    setActo({ tipo: 'enviando' });
    const r = await api.compartirLoElegido(token, pedidoDelToque(p, marcadas), intento.actual());
    enCurso.current = false;
    intento.registrar(r);
    if (r.ok) {
      setActo({ tipo: 'hecho', lineas: p.items.filter((i) => marcadas.has(i.key)).map(lineaDe), faltaElA3: faltaElA3(p, marcadas) });
      // El resultado queda arriba, con el foco: el lector de pantalla lo anuncia.
      window.setTimeout(() => {
        window.scrollTo({ top: 0 });
        titulo.current?.focus();
      }, 0);
      return;
    }
    if (sesionPerdida(r)) return;
    setActo({ tipo: 'fallo', rechazo: rechazoDelToque(r) });
  }

  if (!token) return <EsperandoSesion />;

  const vinculo = carga.tipo === 'listo' ? carga.vinculo : null;
  const nombre = vinculo?.professional.displayName ?? null;
  const enlaceAlVinculo = `/account/relationships/detail?id=${encodeURIComponent(id)}`;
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
          <p>{C.listoDetalle}</p>
        </Aviso>
        {acto.faltaElA3 ? (
          <Aviso tipo="info">
            <p className="aviso__titulo">{C.pideElA3}</p>
            <p>
              <Link className="boton boton--secundario" href={PRIVACIDAD}>
                Ir a Privacidad
              </Link>
            </p>
          </Aviso>
        ) : null}
        <p>
          <Link className="boton boton--primario" href={enlaceAlVinculo} data-ver-vinculo>
            {C.verVinculo}
          </Link>
        </p>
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
  const { ofrecidas, dadas } = partesDeLaPropuesta(p);
  // 08 §12.3: el aviso del perfil de cada profesional cuya área se autoriza acá (con su nombre, si es más de uno).
  const avisosDelPerfil = p.items.flatMap((i) => (i.kind === 'AREA_CONSENT' && i.offered ? [{ key: i.key, nombre: i.professional.displayName, aviso: i.profileNotice }] : []));
  const enviando = acto.tipo === 'enviando';
  const rechazo = acto.tipo === 'fallo' ? acto.rechazo : null;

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
            <p className="nota">{C.podesRetirar}</p>
          </section>

          {marcadas.size > 0 ? <p>{C.alTocar}</p> : null}
          <TextosCompletos textos={textosParaLeer(p, marcadas)} />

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
                {enviando ? C.compartiendo : rechazo?.reintentar ? COPY.reintentar : textoDelBoton(eligiendo)}
              </button>
            ) : null}
            {!eligiendo ? (
              <button type="button" className="boton boton--secundario" onClick={() => setEligiendo(true)} disabled={enviando} data-elegir-que-compartir>
                {C.elegir}
              </button>
            ) : null}
            {/* CMP-D8 (DL-176), ratificado el 19/11: «Ahora no» es un botón a la vista, como «Elegir qué compartir», y no un
                enlace chico: el consentimiento es libre (Ley 25.326, art. 5) si decir que no está tan a mano como decir que sí.
                No escribe nada: vuelve al vínculo. */}
            <Link className="boton boton--secundario" href={enlaceAlVinculo} aria-disabled={enviando ? true : undefined} data-ahora-no>
              {C.ahoraNo}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * La lista de lo que se comparte. Sin `eligiendo`, lo marcado, en líneas; con `eligiendo`, todo lo que se ofrece, con su
 * casilla (lo que pide el A3, apagado y explicado mientras el A3 no esté marcado ni dado).
 */
function LoQueSeComparte({ propuesta, marcadas, eligiendo, alCambiar, deshabilitado }: { propuesta: Propuesta; marcadas: ReadonlySet<string>; eligiendo: boolean; alCambiar: (nuevas: Set<string>) => void; deshabilitado: boolean }) {
  const id = useId();
  const ofrecidas = propuesta.items.filter((i) => i.offered);
  if (!eligiendo) {
    const lineas = ofrecidas.filter((i) => marcadas.has(i.key));
    if (lineas.length === 0) return <p className="nota">{C.nadaElegido}</p>;
    return (
      <ul className="compartir__lineas" data-lo-que-se-comparte>
        {lineas.map((i) => (
          <li key={i.key}>{lineaDe(i)}</li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="compartir__casillas" data-elegir>
      {ofrecidas.map((i, n) => {
        const marcada = marcadas.has(i.key);
        const puede = marcada || sePuedeMarcar(propuesta.items, marcadas, i.key);
        const ayuda = `${id}-${n}-ayuda`;
        return (
          <li key={i.key}>
            <label className={`casilla-grande${marcada ? ' casilla-grande--marcada' : ''}`}>
              <input
                type="checkbox"
                checked={marcada}
                disabled={deshabilitado || !puede}
                aria-describedby={puede ? undefined : ayuda}
                onChange={() => alCambiar(alternar(propuesta.items, marcadas, i.key))}
                data-cosa={i.key}
              />
              <span>{lineaDe(i)}</span>
            </label>
            {puede ? null : (
              <p id={ayuda} className="nota">
                {C.pideElA3}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Lo que ya se comparte (dado y completo), plegado, con desde cuándo. */
function LoQueYaSeComparte({ cosas }: { cosas: readonly Cosa[] }) {
  if (cosas.length === 0) return null;
  return (
    <details className="compartir__ya">
      <summary>{C.yaLoCompartis}</summary>
      <ul className="compartir__lineas">
        {cosas.map((i) => (
          <li key={i.key}>
            {lineaDe(i)} {i.since ? <span className="nota">{C.desde(dia(i.since))}</span> : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Los textos que se aceptan, cada uno plegado con su versión y su huella; el aviso si alguno es una propuesta. */
function TextosCompletos({ textos }: { textos: readonly TextoDeLaPropuesta[] }) {
  if (textos.length === 0) return null;
  return (
    <section className="seccion compartir__textos" aria-labelledby="compartir-textos">
      <h2 id="compartir-textos">{C.losTextos}</h2>
      {hayPropuestas(textos) ? <p className="nota">{C.propuestos}</p> : null}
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
