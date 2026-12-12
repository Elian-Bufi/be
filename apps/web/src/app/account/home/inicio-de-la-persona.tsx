'use client';

/**
 * Website `/account/home` — el Inicio de la persona (DL-211; decisión de Dirección del 2026-12-02: «el /account no debería
 * ser el inicio»). Es adonde entra quien no es profesional; `/account` sigue siendo Cuenta, la configuración.
 * De arriba abajo, todo armado con lo que ya existe:
 * 1. **El saludo** y para qué sirve la web: BE se usa en el teléfono.
 * 2. **Lo que te toca,** solo si hay algo: las solicitudes de vínculo que esperan tu respuesta, con «Revisar».
 * 3. **La app** (`DescargaDeLaApp`): el QR en la compu y «Bajar BE».
 * 4. **Tus profesionales:** los vínculos vigentes. Sin ninguno, el aviso y, debajo, un ejemplo rotulado (DL-211).
 * 5. **Novedades:** las tres últimas y «Ver todas». Sin ninguna, el aviso y un ejemplo.
 * 6. **Privacidad,** en una línea: el estado del tratamiento de datos de salud (A3) y «Gestionar».
 * 7. **¿Sos profesional?** (DL-210): lleva a la página del pedido (DL-218, /account/professional).
 * DL-218: con un pedido para ser profesional, **arriba, su tarjeta** («Tu pedido como profesional»): cuándo lo mandó, en qué
 * estado está, «Lo que pediste», «Ver si ya se resolvió» y «Corregir el pedido». Se relee sola (useRoles): cuando
 * Administración lo resuelve, cambia sin refrescar la página.
 * Ningún dato de salud (DL-025: la superficie de datos de la persona es la app), tampoco en los ejemplos. Cada lectura es
 * independiente: si una falla, lo dice en su lugar con «Reintentar» y las demás siguen.
 */
import {
  COPY_NOVEDADES,
  COPY_SER_PROFESIONAL,
  COPY_VINCULO,
  CUANDO_DEL_EJEMPLO,
  ETIQUETA_DE_FINALIDAD,
  estadoParaMostrar,
  novedadesDeEjemploDeLaPersona,
  vinculosDeEjemploDeLaPersona,
  type Novedad,
  type Vinculo,
} from '@be/domain';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DescargaDeLaApp } from '../../../components/descarga-de-la-app';
import { VistaDeEjemplo } from '../../../components/ejemplo';
import { Cargando, ErrorConReintento } from '../../../components/estados';
import { Icono } from '../../../components/icono';
import type { Resultado } from '../../../lib/api';
import { api } from '../../../lib/api';
import { INICIO_DE_LA_PERSONA } from '../../../lib/copy';
import { COPY_DESCARGA } from '../../../lib/descarga-de-la-app';
import { vacioConfirmado } from '../../../lib/ejemplos-en-los-vacios';
import { hoyEnBuenosAires } from '../../../lib/fecha-en-palabras';
import { dia, fecha } from '../../../lib/formato';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { useRoles } from '../../../lib/roles';
import { PAGINA_DEL_PEDIDO, TarjetaDelPedido, tarjetaEnElInicio } from '../ser-profesional';

type Lectura<T> = { readonly tipo: 'cargando' } | { readonly tipo: 'error' } | { readonly tipo: 'listo'; readonly datos: T };

/** Una lectura con su «Reintentar», que se hace al tener sesión. `pedir` puede cambiar en cada dibujo: se usa el último. */
function useLectura<T>(token: string | null, pedir: (token: string) => Promise<Resultado<T>>, sesionPerdida: (r: Resultado<unknown>) => boolean) {
  const [lectura, setLectura] = useState<Lectura<T>>({ tipo: 'cargando' });
  const pedirAhora = useRef(pedir);
  pedirAhora.current = pedir;
  const leer = useCallback(async () => {
    if (!token) return;
    setLectura({ tipo: 'cargando' });
    const r = await pedirAhora.current(token);
    if (sesionPerdida(r)) return;
    setLectura(r.ok ? { tipo: 'listo', datos: r.datos } : { tipo: 'error' });
  }, [token, sesionPerdida]);
  useEffect(() => {
    void leer();
  }, [leer]);
  return [lectura, leer] as const;
}

/** Cuántas novedades se ven en el Inicio; el resto, en «Novedades». */
const NOVEDADES_EN_EL_INICIO = 3;

export function InicioDeLaPersona() {
  const { token, sesionPerdida } = useSesionRequerida(INICIO_DE_LA_PERSONA);
  const [cuenta, leerCuenta] = useLectura(token, (t) => api.consultarCuenta(t), sesionPerdida);
  const [perfil] = useLectura(token, (t) => api.consultarPerfilPropio(t), sesionPerdida);
  const [pendientes, leerPendientes] = useLectura(token, (t) => api.consultarSolicitudes(t, { state: 'PENDIENTE' }), sesionPerdida);
  const [vinculos, leerVinculos] = useLectura(token, (t) => api.consultarVinculos(t, {}), sesionPerdida);
  const [novedades, leerNovedades] = useLectura(token, (t) => api.consultarNovedades(t, { limit: String(NOVEDADES_EN_EL_INICIO) }), sesionPerdida);
  const [a3, leerA3] = useLectura(token, (t) => api.consultarRequisitoA3(t), sesionPerdida);
  const { lectura: roles } = useRoles();

  if (!token) return <EsperandoSesion />;

  const yo = cuenta.tipo === 'listo' ? cuenta.datos.data : null;
  // DL-218: los roles se releen solos; mientras tanto, lo que dijo la cuenta.
  const esProfesional = roles.tipo === 'listo' ? roles.roles.esProfesional : (yo?.actorCapabilities.includes('PROFESSIONAL_WORKSPACE') ?? false);
  const pedido = roles.tipo === 'listo' ? (roles.roles.pedido?.request ?? null) : null;
  const nombre = perfil.tipo === 'listo' ? (perfil.datos.data.displayName ?? '').trim().split(/\s+/)[0] : '';
  // Solo lo propio como persona: la lista trae también lo que la cuenta hace como profesional.
  const porResponder = yo && pendientes.tipo === 'listo' ? pendientes.datos.data.filter((s) => s.advisee.identityId === yo.identityId && s.initiatedBy === 'PROFESSIONAL') : null;
  const propios = yo && vinculos.tipo === 'listo' ? vinculos.datos.data.filter((v) => v.advisee.identityId === yo.identityId && v.relationshipState !== 'FINALIZADO') : null;
  // Un vacío confirmado: la primera página no trae ninguno propio y no hay más. Con más páginas (alguien que también es
  // profesional), no se afirma que no tiene vínculos ni se muestra un ejemplo.
  const sinVinculosPropios = propios !== null && vinculos.tipo === 'listo' && !vinculos.datos.page.hasMore && vacioConfirmado({ tipo: 'listo', items: propios });
  const hoy = hoyEnBuenosAires();

  return (
    <div className="secciones inicio-de-la-persona">
      <p className="inicio-de-la-persona__saludo">
        {nombre ? `Hola, ${nombre}. ` : ''}BE se usa en el teléfono: acá ves tus vínculos, tus novedades y tu privacidad.
      </p>
      {/* DL-218: el pedido para ser profesional, arriba, mientras espera (y una semana después de habilitado). */}
      {pedido && tarjetaEnElInicio(pedido) ? <TarjetaDelPedido token={token} pedido={pedido} /> : null}
      {esProfesional && !(pedido && tarjetaEnElInicio(pedido)) ? (
        <p>
          <Link className="boton boton--secundario" href="/pro">
            Ir al espacio profesional
          </Link>
        </p>
      ) : null}
      {cuenta.tipo === 'error' ? <ErrorConReintento onReintentar={() => void leerCuenta()} /> : null}

      {/* Lo que te toca: solo si hay algo. */}
      {pendientes.tipo === 'error' ? <ErrorConReintento mensaje="No pudimos ver si tenés solicitudes de vínculo." onReintentar={() => void leerPendientes()} /> : null}
      {porResponder && porResponder.length > 0 ? (
        <section className="seccion inicio-de-la-persona__te-toca" aria-labelledby="inicio-te-toca">
          <h2 id="inicio-te-toca">Lo que te toca</h2>
          <p>
            {porResponder.length === 1 ? 'Tenés una solicitud de vínculo' : `Tenés ${porResponder.length} solicitudes de vínculo`}
            {pendientes.tipo === 'listo' && pendientes.datos.page.hasMore ? ' o más' : ''}: {porResponder.length === 1 ? 'un profesional quiere acompañarte.' : 'profesionales que quieren acompañarte.'}
          </p>
          <p>
            <Link className="boton boton--primario" href="/account/relationships">
              Revisar
            </Link>
          </p>
        </section>
      ) : null}

      <DescargaDeLaApp textoDelBoton={COPY_DESCARGA.bajar} />

      <section className="seccion inicio-de-la-persona__mitad" aria-labelledby="inicio-profesionales">
        <h2 id="inicio-profesionales">Tus profesionales</h2>
        {vinculos.tipo === 'cargando' || (vinculos.tipo === 'listo' && !yo && cuenta.tipo === 'cargando') ? <Cargando forma="lista" filas={2} que="tus profesionales" /> : null}
        {vinculos.tipo === 'error' ? <ErrorConReintento onReintentar={() => void leerVinculos()} /> : null}
        {propios && propios.length > 0 ? <FilasDeVinculos vinculos={propios} /> : null}
        {sinVinculosPropios ? (
          <>
            <p>{COPY_VINCULO.sinVinculos}</p>
            <p className="nota">
              Para que tu profesional te envíe una solicitud, compartile tu código de vínculo (está en <Link href="/account">Cuenta</Link>) o abrí la invitación que te mandó.
            </p>
            {/* DL-211: debajo del aviso, un vínculo de ejemplo. Sin ningún dato de salud (DL-025). */}
            {yo ? (
              <VistaDeEjemplo cuando={CUANDO_DEL_EJEMPLO.tusProfesionales} resumen="Una profesional de ejemplo de Nutrición, con el vínculo activo y desde cuándo te acompaña.">
                <FilasDeVinculos vinculos={vinculosDeEjemploDeLaPersona({ identityId: yo.identityId, displayName: '' }, hoy).data} />
              </VistaDeEjemplo>
            ) : null}
          </>
        ) : null}
        <p>
          <Link href="/account/relationships">Ver tus vínculos y solicitudes</Link>
        </p>
      </section>

      <section className="seccion inicio-de-la-persona__mitad" aria-labelledby="inicio-novedades">
        <h2 id="inicio-novedades">Novedades</h2>
        {novedades.tipo === 'cargando' ? <Cargando forma="lista" filas={NOVEDADES_EN_EL_INICIO} que="tus novedades" /> : null}
        {novedades.tipo === 'error' ? <ErrorConReintento mensaje={COPY_NOVEDADES.errorAlCargar} onReintentar={() => void leerNovedades()} /> : null}
        {novedades.tipo === 'listo' && novedades.datos.data.length > 0 ? <ListaDeNovedades novedades={novedades.datos.data.slice(0, NOVEDADES_EN_EL_INICIO)} /> : null}
        {novedades.tipo === 'listo' && vacioConfirmado({ tipo: 'listo', items: novedades.datos.data }) ? (
          <>
            <p className="novedades__vacio">{COPY_NOVEDADES.vacio}</p>
            <VistaDeEjemplo cuando={CUANDO_DEL_EJEMPLO.novedades} resumen="Tres novedades de ejemplo: una revisión registrada, un plan activado y una solicitud de vínculo.">
              <ListaDeNovedades novedades={novedadesDeEjemploDeLaPersona(hoy).data} />
            </VistaDeEjemplo>
          </>
        ) : null}
        <p>
          <Link href="/account/news">Ver todas las novedades</Link>
        </p>
      </section>

      <section className="seccion inicio-de-la-persona__mitad" aria-labelledby="inicio-privacidad">
        <h2 id="inicio-privacidad">Privacidad</h2>
        {a3.tipo === 'cargando' ? <Cargando forma="renglones" filas={1} que="tu privacidad" /> : null}
        {a3.tipo === 'error' ? <ErrorConReintento onReintentar={() => void leerA3()} /> : null}
        {a3.tipo === 'listo' ? (
          <p className="inicio-de-la-persona__privacidad">
            Tratamiento de datos de salud:{' '}
            <span className={`insignia ${a3.datos.data.currentConsent?.state === 'ACTIVE' ? 'insignia--si' : 'insignia--no'}`}>{a3.datos.data.currentConsent?.state === 'ACTIVE' ? 'Otorgado' : 'No otorgado'}</span>{' '}
            <Link href="/account/privacy">Gestionar</Link>
          </p>
        ) : null}
      </section>

      {/* DL-210: el pedido para ser profesional vive en Cuenta; acá, la entrada. */}
      {yo && !esProfesional && roles.tipo === 'listo' && !pedido ? (
        <section className="seccion inicio-de-la-persona__mitad inicio-de-la-persona__profesional" aria-labelledby="inicio-sos-profesional">
          <h2 id="inicio-sos-profesional">{COPY_SER_PROFESIONAL.titulo}</h2>
          <p>{COPY_SER_PROFESIONAL.queEs}</p>
          <p>
            <Link className="boton boton--secundario" href={PAGINA_DEL_PEDIDO}>
              {COPY_SER_PROFESIONAL.abrir}
            </Link>
          </p>
        </section>
      ) : null}
    </div>
  );
}

/** Un vínculo por renglón, como en «Vínculos»: quién, el área, la finalidad, el estado y desde cuándo. */
function FilasDeVinculos({ vinculos }: { vinculos: readonly Vinculo[] }) {
  return (
    <ul className="lista">
      {vinculos.map((v) => {
        const e = estadoParaMostrar(v, 'ADVISEE');
        return (
          <li key={v.relationshipId} className="lista__item">
            <p className="lista__titulo">{v.professional.displayName}</p>
            <p>
              {v.scope.label} · {ETIQUETA_DE_FINALIDAD[v.purpose]}
            </p>
            <p>
              <span className="insignia">{e.estado}</span> <span className="nota">Desde el {dia(v.acceptedAt)}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Las novedades, solo qué pasó, quién y cuándo; abrirlas es en «Novedades», que las marca leídas. */
function ListaDeNovedades({ novedades }: { novedades: readonly Novedad[] }) {
  return (
    <ul className="novedades__lista">
      {novedades.map((n) => (
        <li key={n.newsId} className={`novedad${n.readAt ? '' : ' novedad--sin-leer'}`}>
          <span className="novedad__icono">
            <Icono nombre="novedades" />
          </span>
          <div className="novedad__texto">
            <p className="novedad__titulo">
              {n.title}
              {n.readAt ? null : <span className="novedad__marca">{COPY_NOVEDADES.noLeida}</span>}
            </p>
            <p>{n.body}</p>
            <p className="nota">{fecha(n.occurredAt ?? n.recordedAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
