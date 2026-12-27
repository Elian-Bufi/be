'use client';

/**
 * Tu cuenta: cómo te ven, cómo se ve BE, con qué entrás, tus áreas, tus datos, lo que avisaste y cómo cerrarla.
 * - Todo está a la vista en dos columnas, y lo que se cambia se cambia en una ventana: la página dice cómo está cada cosa.
 * - **Lo que solo se mira va en la dirección** (`?ver=pedidos`); lo que se escribe, no.
 * - **Una ventana que se cierra sin saber si lo suyo quedó** hace que la página se vuelva a leer. Del cierre de la cuenta queda además el
 *   aviso, y no se lee en ese momento: si se cerró, eso sacaría de la página antes de decirlo.
 * - BE no guarda en qué equipos está abierta la cuenta: se puede cerrar en este o en todos, y se dice así.
 */
import { COPY_CUENTA, COPY_METODOS_DE_ACCESO, ETIQUETA_DE_ALCANCE, type AreaPropiaDelProfesional } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { vaciarLoDelCierre } from '../../../lib/al-salir-de-la-sesion';
import { CERRANDO_SESION, useCerrarSesion } from '../../../lib/cerrar-sesion';
import { olvidarFotoDePerfil, useFotoDePerfil } from '../../../lib/fotos-de-perfil';
import { dia } from '../../../lib/formato';
import { CLIENT_ID_WEB_DE_GOOGLE } from '../../../lib/google';
import { anotarNombrePropio, nombrePropioEn, olvidarNombrePropio, useNombrePropio } from '../../../lib/nombre-propio';
import { useRoles } from '../../../lib/roles';
import { entradaDesde } from '../../../lib/rutas-de-la-entrada';
import { EsperandoSesion, useSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { elCierreQuedoEnDuda, prepararTusDatos, useCanalDeContacto, useComoEntras, useTuPerfil, useTusAvisos, useTusClaves, useTusPedidos, useTuTratamiento } from '../datos/cuenta';
import { useGuardar } from '../datos/guardar';
import { useLosVinculos } from '../datos/personas';
import type { SesionPerdida } from '../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { Aviso, useAviso } from '../piezas/aviso';
import { Falla } from '../piezas/falla';
import { siNoEspera } from '../piezas/si-no-espera';
import { useAlVolver } from '../piezas/usar-al-volver';
import { useEnLaDireccion, type EnLaDireccion } from '../piezas/usar-en-la-direccion';
import { Apariencia } from './apariencia';
import { ConectarUnAsistente } from './asistente';
import { AvisarUnProblema, TusAvisos } from './avisos';
import { Bloque, Renglon, Renglones, SegunLoLeido, Viene } from './bloques';
import { CerrarLaCuenta, CerrarTodasLasSesiones } from './cerrar';
import { CambiarLaClave } from './clave';
import { Copiar } from './copiar';
import { TuFoto } from './foto';
import { DesvincularGoogle, VincularGoogle } from './google';
import { comoTeVen, comoVanLosAvisos, comoVanLosPedidos, cuandoSeCierraSola, esParaMirar, hrefDeLaCuenta, RUTA_DE_LA_CUENTA as RUTA, tusAreas } from './lectura';
import { CambiarTuNombre } from './nombre';
import { PedirSobreTusDatos, TusPedidos } from './pedidos';
import { FuentesDelCatalogo, TextosLegales } from './textos';
import './cuenta.css';

const EN_LA_DIRECCION: EnLaDireccion<null> = { parametro: 'ver', leer: () => null, href: (_, abierto) => hrefDeLaCuenta(abierto) };
const ESTADO = { OPERATIVA: 'Está operativa.', SUSPENDIDA: 'Está suspendida.', CERRADA: 'Está cerrada.' } as const;

type Abierta = { readonly que: 'foto' | 'nombre' | 'clave' | 'vincular' | 'todas' | 'pedir' | 'avisar' | 'asistente' } | { readonly que: 'desvincular'; readonly metodoId: string };

export function Cuenta() {
  const { token, sesionPerdida, salir } = useSesionRequerida(RUTA);
  const { sesion } = useSesion();
  if (!token || !sesion) return <EsperandoSesion />;
  return <LaCuenta token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} salir={salir} />;
}

function LaCuenta({ token, identidadId, sesionPerdida, salir }: { token: string; identidadId: string; sesionPerdida: SesionPerdida; salir: (destino: string) => void }) {
  const { abierto, abrir: mirar, cerrar: dejarDeMirar } = useEnLaDireccion(EN_LA_DIRECCION, useSearchParams());
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA);
  const { guardar: entrarDeNuevo, cerrada } = useSesion();
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  /** «Cerrar mi cuenta» desde un pedido se abre encima: lo que se había escrito sigue ahí. */
  const [cerrandola, setCerrandola] = useState(false);
  const [cierreEnDuda, setCierreEnDuda] = useState(elCierreQuedoEnDuda);
  const perfil = useTuPerfil(token, sesionPerdida);
  const metodos = useComoEntras(token, sesionPerdida);
  const pedidos = useTusPedidos(token, sesionPerdida);
  const avisos = useTusAvisos(token, sesionPerdida);
  const tratamiento = useTuTratamiento(token, sesionPerdida);
  const canal = useCanalDeContacto(token, sesionPerdida);
  const vinculos = useLosVinculos(token, sesionPerdida);
  const { lectura: roles, releer: releerRoles } = useRoles();
  const sesionDeAca = useCerrarSesion();
  const foto = useFotoDePerfil(identidadId, 'medium');
  const releerTodo = () => {
    for (const l of [perfil, metodos, pedidos, avisos]) l.releer(true);
  };
  useAlVolver(releerTodo);

  const propio = useNombrePropio();
  const enLosVinculos = vinculos.lectura.tipo === 'lista' ? nombrePropioEn(vinculos.lectura.valor.vinculos, identidadId) : null;
  useEffect(() => anotarNombrePropio(enLosVinculos), [enLosVinculos]);

  const cerrar = (enDuda = false) => {
    setAbierta(null);
    if (!enDuda) return;
    olvidarFotoDePerfil(identidadId);
    releerTodo();
  };
  const cerrarElCierre = () => {
    setCerrandola(false);
    setCierreEnDuda(elCierreQuedoEnDuda());
  };
  const quedo = useCallback(
    (texto: string) => {
      setAbierta(null);
      avisar({ texto });
    },
    [avisar],
  );
  const abre = (cual: Abierta) => () => setAbierta(cual);
  const volverAEntrar = () => salir(`${entradaDesde(RUTA)}?volver=${RUTA}&aviso=reautenticar`);

  const tuyo = perfil.lectura.tipo === 'lista' ? perfil.lectura.valor : null;
  const profesional = propio ?? enLosVinculos;
  const teVen = comoTeVen(tuyo?.displayName ?? null, profesional);
  const comoEntras = metodos.lectura.tipo === 'lista' ? metodos.lectura.valor : null;
  const conClave = comoEntras?.methods.find((m) => m.type === 'PASSWORD') ?? null;
  const conGoogle = comoEntras?.methods.find((m) => m.type === 'GOOGLE') ?? null;
  const yo = roles.tipo === 'listo' ? roles.roles : null;
  const comunes = { token, sesionPerdida, alCerrar: cerrar };

  return (
    <div className="be-cuenta2">
      <header className="be-cabeza">
        <h1 tabIndex={-1}>Tu cuenta</h1>
      </header>
      <div className="be-cuenta2__columnas">
        <div>
          <Bloque titulo="Cómo te ven">
            <Renglones>
              <Renglon
                dato={
                  <span className="be-cuenta2__quien">
                    <Retrato nombre={teVen.nombre} identidad={identidadId} tamano="medio" />
                    {foto.tipo === 'lista' ? 'Tu foto' : foto.tipo === 'cargando' ? <Viene largo={5} /> : foto.fallo ? <span role="alert">No pudimos leer tu foto.</span> : 'Se ven tus iniciales'}
                  </span>
                }
              >
                {foto.tipo === 'sin-foto' && foto.fallo ? (
                  <Boton sinVentana alTocar={() => olvidarFotoDePerfil(identidadId)}>
                    Reintentar
                  </Boton>
                ) : (
                  <Boton alTocar={abre({ que: 'foto' })} deQue="tu foto">
                    {foto.tipo === 'lista' ? 'Cambiar' : 'Poner una foto'}
                  </Boton>
                )}
              </Renglon>
              {teVen.otro !== null ? <Renglon dato={profesional} nota="Así te ven las personas que acompañás. Lo cambia Administración." /> : null}
              <SegunLoLeido lectura={perfil.lectura} que="tu nombre" releer={perfil.releer}>
                {(p) => (
                  <Renglon dato={p.displayName ?? 'Sin nombre'} nota={teVen.otro === null && profesional ? 'Así te ven las personas que acompañás y quienes te acompañan a vos.' : 'Así te ven quienes te acompañan a vos.'}>
                    <Boton alTocar={abre({ que: 'nombre' })} deQue="tu nombre">
                      Cambiar
                    </Boton>
                  </Renglon>
                )}
              </SegunLoLeido>
            </Renglones>
          </Bloque>

          <Bloque titulo="Cómo se ve BE" bajada="Se guarda en este equipo.">
            <Apariencia />
          </Bloque>

          <Bloque titulo="Con qué entrás">
            <Renglones>
              <SegunLoLeido lectura={metodos.lectura} que="con qué entrás" releer={metodos.releer} filas={2}>
                {(m) => (
                  <>
                    {conClave ? (
                      <Renglon dato="Correo y contraseña" nota={conClave.email}>
                        <Boton alTocar={abre({ que: 'clave' })} deQue="tu contraseña">
                          Cambiar la contraseña
                        </Boton>
                      </Renglon>
                    ) : null}
                    {conGoogle ? (
                      <Renglon dato="Google" nota={conGoogle.removable ? [conGoogle.email, `desde el ${dia(conGoogle.linkedAt)}`].filter(Boolean).join(' · ') : COPY_METODOS_DE_ACCESO.soloConGoogle}>
                        {conGoogle.removable ? <Boton alTocar={abre({ que: 'desvincular', metodoId: conGoogle.methodId })}>{COPY_METODOS_DE_ACCESO.desvincular}</Boton> : null}
                      </Renglon>
                    ) : m.canLinkGoogle && CLIENT_ID_WEB_DE_GOOGLE ? (
                      <Renglon dato="Google" nota="Todavía no entrás con Google.">
                        <Boton alTocar={abre({ que: 'vincular' })} deQue="tu cuenta de Google">
                          Vincular
                        </Boton>
                      </Renglon>
                    ) : null}
                  </>
                )}
              </SegunLoLeido>
              <Renglon dato="En este equipo" nota={yo ? cuandoSeCierraSola(yo.cuenta.session.expiresAt) : roles.tipo === 'cargando' ? <Viene largo={10} /> : null}>
                <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(sesionDeAca.cerrando, () => void sesionDeAca.cerrar())}>
                  {sesionDeAca.cerrando ? CERRANDO_SESION : 'Cerrar sesión'}
                </button>
              </Renglon>
              <Renglon dato="En todos tus equipos" nota="La app también. BE no guarda cuáles son.">
                <Boton alTocar={abre({ que: 'todas' })}>Cerrar todas</Boton>
              </Renglon>
            </Renglones>
            {sesionDeAca.problema ? <Falla texto={sesionDeAca.problema} alCerrar={sesionDeAca.olvidarProblema} /> : null}
          </Bloque>

          <Bloque titulo="Tu código de vínculo" bajada="Es para que otro profesional te acompañe a vos. Por sí solo no da acceso a nada.">
            <code className="be-cuenta2__codigo">{identidadId}</code>
            <div className="be-cuenta2__acciones">
              <Copiar texto={identidadId} dice="Copiar el código" compacto />
              <Enlace href="/account/relationships" className="be-boton be-boton--secundario be-boton--compacto">
                Quiénes te acompañan
                <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
              </Enlace>
            </div>
          </Bloque>
        </div>

        <div>
          <Bloque titulo="Tu trabajo en BE">
            <Renglones>
              {roles.tipo === 'error' ? (
                <Renglon dato={<span role="alert">No pudimos leer tus áreas.</span>}>
                  <Boton sinVentana alTocar={() => void releerRoles()}>
                    Reintentar
                  </Boton>
                </Renglon>
              ) : (
                <Renglon dato={yo ? (tusAreas(lasAreas(yo.pedido?.areas)) ?? COPY_CUENTA.sinAreas) : <Viene largo={14} />} nota="Tus áreas. Las habilita Administración, y no es certificar una matrícula." />
              )}
              {yo?.esProfesional ? <TusAsistentes token={token} sesionPerdida={sesionPerdida} alAbrir={abre({ que: 'asistente' })} /> : null}
            </Renglones>
          </Bloque>

          <Bloque titulo="Tus datos">
            <Renglones>
              <Descargar token={token} sesionPerdida={sesionPerdida} />
              <Renglon dato="Saber, corregir o suprimir" nota="Lo responde Administración, en el plazo de la ley.">
                <Boton alTocar={abre({ que: 'pedir' })}>Hacer un pedido</Boton>
              </Renglon>
              <SegunLoLeido lectura={pedidos.lectura} que="tus pedidos" releer={pedidos.releer}>
                {(p) =>
                  p.length > 0 ? (
                    <Renglon dato={p.length === 1 ? 'Tu pedido' : 'Tus pedidos'} nota={comoVanLosPedidos(p)}>
                      <Boton alTocar={() => mirar('pedidos')} deQue="tus pedidos">
                        Ver
                      </Boton>
                    </Renglon>
                  ) : null
                }
              </SegunLoLeido>
              <SegunLoLeido lectura={tratamiento.lectura} que="el tratamiento de tus datos de salud" releer={tratamiento.releer}>
                {(t) => (
                  <Renglon dato={COPY_CUENTA.tratamiento} nota={t.currentConsent?.state === 'ACTIVE' ? 'Lo aceptaste. Es para lo tuyo, si alguien te acompaña.' : 'No lo aceptaste. Hace falta solo si alguien te acompaña a vos.'}>
                    <Enlace href="/account/privacy" className="be-boton be-boton--secundario be-boton--compacto">
                      Privacidad
                      <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
                    </Enlace>
                  </Renglon>
                )}
              </SegunLoLeido>
            </Renglones>
          </Bloque>

          <Bloque titulo="Ayuda">
            <Renglones>
              <Renglon dato="¿Algo no anda?" nota="Contalo y te responde Administración.">
                <Boton alTocar={abre({ que: 'avisar' })}>Avisar un problema</Boton>
              </Renglon>
              <SegunLoLeido lectura={avisos.lectura} que="tus avisos" releer={avisos.releer}>
                {(a) =>
                  a.length > 0 ? (
                    <Renglon dato={a.length === 1 ? 'Tu aviso' : 'Tus avisos'} nota={comoVanLosAvisos(a)}>
                      <Boton alTocar={() => mirar('avisos')} deQue="tus avisos">
                        Ver
                      </Boton>
                    </Renglon>
                  ) : null
                }
              </SegunLoLeido>
              <SegunLoLeido lectura={canal.lectura} que="a dónde escribir" releer={canal.releer}>
                {(c) => <Correos soporte={c.supportEmail} privacidad={c.privacyEmail} />}
              </SegunLoLeido>
              <Renglon dato="Cómo se hace cada cosa">
                <Enlace href="/nuevo/ayuda" className="be-boton be-boton--secundario be-boton--compacto">
                  Abrir la ayuda
                </Enlace>
              </Renglon>
            </Renglones>
          </Bloque>

          <Bloque titulo="Para leer">
            <Renglones>
              <Renglon dato="Textos legales" nota="Términos, privacidad y datos de salud.">
                <Boton alTocar={() => mirar('textos')} deQue="los textos legales">
                  Leer
                </Boton>
              </Renglon>
              <Renglon dato="Fuentes del catálogo" nota="De dónde salen los alimentos y los ejercicios.">
                <Boton alTocar={() => mirar('fuentes')} deQue="las fuentes del catálogo">
                  Leer
                </Boton>
              </Renglon>
            </Renglones>
          </Bloque>

          <Bloque titulo="Cerrar la cuenta" bajada={`${yo && !cierreEnDuda ? `${ESTADO[yo.cuenta.accountOperationalState]} ` : ''}Cerrarla no se deshace. Cerrar sesión no la cierra.`} accion={cierreEnDuda ? null : <Boton alTocar={() => setCerrandola(true)}>Cerrar mi cuenta</Boton>} />
          {cierreEnDuda ? <Falla texto="Se cortó la conexión y no sabemos si tu cuenta se cerró. Probá de nuevo: si ya estaba cerrada, no pasa nada más." reintentar={() => setCerrandola(true)} /> : null}
        </div>
      </div>

      {abierta?.que === 'foto' ? <TuFoto {...comunes} identidadId={identidadId} nombre={teVen.nombre} alGuardar={quedo} /> : null}
      {abierta?.que === 'nombre' && tuyo ? <CambiarTuNombre {...comunes} perfil={tuyo} profesional={profesional} alGuardar={quedo} /> : null}
      {abierta?.que === 'clave' && conClave?.email ? (
        <CambiarLaClave
          {...comunes}
          correo={conClave.email}
          alCambiarla={(nueva, habiaClaves, esLaDeAntes) => {
            // La anterior ya no vale: sin la nueva, se entra a mano.
            if (!nueva) return salir(`${entradaDesde(RUTA)}?volver=${RUTA}`);
            entrarDeNuevo(nueva);
            quedo(`${esLaDeAntes ? 'El primer intento había quedado: tu contraseña es la que escribiste esa vez, no la última.' : 'Cambiaste tu contraseña.'} Se cerró la sesión en tus otros equipos${habiaClaves ? ', y tus asistentes necesitan una clave nueva' : ''}.`);
          }}
        />
      ) : null}
      {abierta?.que === 'vincular' && conClave?.email ? <VincularGoogle {...comunes} correo={conClave.email} deAntes={comoEntras?.relinkableGoogleEmail ?? null} alGuardar={quedo} /> : null}
      {abierta?.que === 'desvincular' ? <DesvincularGoogle {...comunes} metodoId={abierta.metodoId} alGuardar={quedo} alVolverAEntrar={volverAEntrar} /> : null}
      {abierta?.que === 'todas' ? (
        <CerrarTodasLasSesiones
          {...comunes}
          alCerrarlas={() => {
            cerrada();
            olvidarNombrePropio();
            window.location.assign(`${entradaDesde(RUTA)}?aviso=sesiones-cerradas`);
          }}
        />
      ) : null}
      {abierta?.que === 'pedir' ? <PedirSobreTusDatos {...comunes} alMandar={quedo} alCerrarLaCuenta={() => setCerrandola(true)} /> : null}
      {abierta?.que === 'avisar' ? <AvisarUnProblema {...comunes} alMandar={quedo} /> : null}
      {abierta?.que === 'asistente' ? <ConectarUnAsistente {...comunes} alVolverAEntrar={volverAEntrar} /> : null}
      {cerrandola ? (
        <CerrarLaCuenta
          {...comunes}
          alCerrar={cerrarElCierre}
          alVolverAEntrar={volverAEntrar}
          alCerrarla={() => {
            vaciarLoDelCierre();
            olvidarNombrePropio();
            salir('/?aviso=cierre-registrado');
          }}
        />
      ) : null}
      {esParaMirar(abierto) && abierto === 'pedidos' ? <TusPedidos token={token} sesionPerdida={sesionPerdida} alCerrar={dejarDeMirar} /> : null}
      {abierto === 'avisos' ? <TusAvisos token={token} sesionPerdida={sesionPerdida} alCerrar={dejarDeMirar} /> : null}
      {abierto === 'textos' ? <TextosLegales alCerrar={dejarDeMirar} /> : null}
      {abierto === 'fuentes' ? <FuentesDelCatalogo alCerrar={dejarDeMirar} /> : null}
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
    </div>
  );
}

/** Solo las que BE conoce: una nueva del servidor no rompe la página. */
const lasAreas = (areas: readonly AreaPropiaDelProfesional[] | undefined) => (areas ?? []).filter((a) => a.scope in ETIQUETA_DE_ALCANCE);

/** Abre una ventana, o vuelve a probar. `deQue` completa lo que dice para quien no ve la pantalla. */
function Boton({ alTocar, deQue, sinVentana = false, children }: { alTocar: () => void; deQue?: string; sinVentana?: boolean; children: string }) {
  return (
    <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup={sinVentana ? undefined : 'dialog'} onClick={alTocar}>
      {children}
      {deQue ? <span className="visualmente-oculto"> {deQue}</span> : null}
    </button>
  );
}

function TusAsistentes({ token, sesionPerdida, alAbrir }: { token: string; sesionPerdida: SesionPerdida; alAbrir: () => void }) {
  const { lectura, releer } = useTusClaves(token, sesionPerdida);
  return (
    <SegunLoLeido lectura={lectura} que="tus claves de conexión" releer={releer}>
      {(claves) => {
        const vigentes = claves.filter((c) => c.state === 'ACTIVE').length;
        return (
          <Renglon dato="Conectar un asistente" nota={vigentes === 0 ? 'Claude busca en el catálogo y en tus plantillas. No ve a las personas.' : `${vigentes === 1 ? '1 clave vigente' : `${vigentes} claves vigentes`}. No ve a las personas.`}>
            <Boton alTocar={alAbrir} deQue={vigentes === 0 ? 'un asistente' : 'las claves de conexión'}>
              {vigentes === 0 ? 'Conectar' : 'Ver'}
            </Boton>
          </Renglon>
        );
      }}
    </SegunLoLeido>
  );
}

function Descargar({ token, sesionPerdida }: { token: string; sesionPerdida: SesionPerdida }) {
  const [como, setComo] = useState<{ readonly dice: string; readonly fallo?: boolean } | null>(null);
  const { guardando, guardar } = useGuardar();
  const bajar = async () => {
    setComo(null);
    const r = await guardar(() => prepararTusDatos(token, sesionPerdida));
    if (!r) return;
    if ('noSePudo' in r) return setComo({ dice: r.noSePudo, fallo: true });
    // Se baja sin que la página cambie: la respuesta es un archivo.
    window.location.assign(r.direccion);
    setComo({ dice: 'El archivo se está bajando.' });
  };
  return (
    <Renglon dato="Descargar lo tuyo" nota={<span role={como?.fallo ? 'alert' : 'status'}>{como?.dice ?? 'Un archivo con lo que BE tiene de vos: tu perfil, tus vínculos, tus registros, tus planes, tus medidas.'}</span>}>
      <button type="button" className="be-boton be-boton--secundario be-boton--compacto" {...siNoEspera(guardando, () => void bajar())}>
        <Icono nombre="descargar" tamano={18} />
        {guardando ? 'Preparando…' : 'Descargar'}
      </button>
    </Renglon>
  );
}

function Correos({ soporte, privacidad }: { soporte: string | null; privacidad: string | null }) {
  if (!soporte && !privacidad) return <Renglon dato="Escribirnos" nota="El correo de ayuda todavía no está publicado." />;
  return (
    <>
      {soporte ? <Renglon dato={<a href={`mailto:${soporte}?subject=${encodeURIComponent('Ayuda con BE')}`}>{soporte}</a>} nota="Por la app, tu cuenta o el acceso. Escribí desde tu correo de BE." /> : null}
      {privacidad ? <Renglon dato={<a href={`mailto:${privacidad}?subject=${encodeURIComponent('Mis datos en BE')}`}>{privacidad}</a>} nota="Por tus datos y tus derechos." /> : null}
    </>
  );
}
