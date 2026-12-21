/**
 * APK · Invitación de un profesional (WP-INVITACION; DEUDA_LEGAJO DL-136), decidida por Dirección el 2026-10-16, y DL-243
 * (invitar a varias áreas a la vez, ratificada el 2026-12-18): un solo código y un solo QR, y por dentro una invitación por
 * área.
 * - Llega con el secreto del enlace (App Link o `be://`, `src/enlace-de-invitacion.ts`) o sin nada, desde «Tengo un
 *   código»: ahí se escribe el código.
 * - Primero se ve quién invita y todas sus áreas (API-INV-08, que lee un grupo o una invitación suelta). Dónde ya trabajan
 *   juntos, una línea lo dice; un área que el profesional perdió no llega y no se nombra. Si la invitación ya no sirve, se
 *   dice por qué.
 * - «Aceptar vínculo» es la misma decisión de 10-B04 que en Vínculos, con su texto para las áreas que se suman: usa el grupo
 *   (API-INV-09, una solicitud por área) y acepta cada una con REL-03, de a una y cada una con su clave, en el mismo toque;
 *   también la que ya estaba pendiente (antes mandaba a Vínculos). Aceptar no autoriza el acceso (INV-06-53).
 * - WP-COMPARTIR (DL-176) y DL-239: aceptado, enseguida, **una sola** pantalla de permisos (`consentimiento.tsx`) con todos
 *   los componentes aceptados.
 * - Si una aceptación falla a la mitad, lo aceptado queda (la historia solo se agrega) y se dice qué quedó hecho y qué
 *   falta: «Reintentar lo que falta» (sin volver a usar el grupo), «Seguir con los permisos» de lo aceptado, o Vínculos,
 *   donde espera lo que la API rechazó.
 * La lógica es pura y está en `invitacion-de-varias-areas.ts` (TEST-INVG-040 y 041).
 */
import { COPY_INVITACION, COPY_VINCULO, normalizarCodigo, type SecretoDeInvitacionRequest } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, nuevaClaveDeIdempotencia } from '../api';
import { useClaveDeIntento } from '../intento';
import { aMedias, loQueSeVe, motivoDe, rutaDeLosPermisos, todoAceptado, aceptados, usarYAceptar, type Toque, type VistaDelGrupo } from '../invitacion-de-varias-areas';
import { useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { Aviso, Boton, Campo, Parrafo, Titulo } from '../ui';

type Estado =
  | { readonly tipo: 'escribiendo'; readonly error?: string }
  | { readonly tipo: 'buscando' }
  | { readonly tipo: 'vista'; readonly vista: VistaDelGrupo; readonly error?: string }
  | { readonly tipo: 'aceptando'; readonly vista: VistaDelGrupo; readonly toque: Toque | null }
  /** DL-243: el toque quedó a medias; `toque` guarda lo hecho y las claves de lo que falta. */
  | { readonly tipo: 'a-medias'; readonly vista: VistaDelGrupo; readonly toque: Toque }
  | { readonly tipo: 'sin-salida'; readonly texto: string };

export function PantallaDeInvitacion({
  token,
  secreto: delEnlace,
  salir,
  ir,
}: {
  token: string;
  /** El secreto que trajo el enlace; sin él, la persona escribe el código. */
  secreto?: SecretoDeInvitacionRequest;
  salir: (motivo: Salida) => void;
  ir: Ir;
}) {
  const sesionPerdida = useSesionPerdida(salir);
  const usar = useClaveDeIntento();
  const enCurso = useRef(false);
  const [codigo, setCodigo] = useState('');
  const [secreto, setSecreto] = useState<SecretoDeInvitacionRequest | null>(delEnlace ?? null);
  const [estado, setEstado] = useState<Estado>(delEnlace ? { tipo: 'buscando' } : { tipo: 'escribiendo' });

  const ver = useCallback(
    async (s: SecretoDeInvitacionRequest) => {
      setEstado({ tipo: 'buscando' });
      const r = await api.verInvitacionOGrupo(token, s);
      if (r.ok) return setEstado({ tipo: 'vista', vista: r.datos.data });
      if (sesionPerdida(r)) return;
      // Un código mal escrito se corrige acá mismo; un enlace que no sirve no tiene arreglo en la app.
      setEstado('code' in s ? { tipo: 'escribiendo', error: motivoDe(r) } : { tipo: 'sin-salida', texto: motivoDe(r) });
    },
    [token, sesionPerdida],
  );

  useEffect(() => {
    if (delEnlace) void ver(delEnlace);
  }, [delEnlace, ver]);

  function buscar() {
    const normalizado = normalizarCodigo(codigo);
    if (!normalizado) return setEstado({ tipo: 'escribiendo', error: COPY_INVITACION.noEncontrada });
    const s = { code: codigo };
    setSecreto(s);
    void ver(s);
  }

  /** Un toque: usar el grupo (si todavía no se usó) y aceptar cada solicitud que falta. */
  async function decidir(vista: VistaDelGrupo, previo: Toque | null) {
    if (!secreto || enCurso.current) return;
    enCurso.current = true;
    setEstado({ tipo: 'aceptando', vista, toque: previo });
    const r = await usarYAceptar({ api, token, secreto, uso: usar, nuevaClave: nuevaClaveDeIdempotencia, cortar: sesionPerdida, previo });
    enCurso.current = false;
    if (r.tipo === 'cortado') return;
    if (r.tipo === 'sin-usar') return setEstado({ tipo: 'vista', vista, error: motivoDe(r.resultado, vista.areas.length) });
    // DL-176 y DL-239: todo aceptado, la pantalla única de permisos con todos los componentes, enseguida (reemplaza a esta).
    const permisos = todoAceptado(r.toque) ? rutaDeLosPermisos(aceptados(r.toque)) : null;
    if (permisos) return ir({ nombre: 'consentimiento', vinculoId: permisos.vinculoId, vinculoIds: permisos.vinculoIds, recienAceptado: true }, 'reemplazar');
    setEstado({ tipo: 'a-medias', vista, toque: r.toque });
  }

  const irAVinculos = () => ir({ nombre: 'vinculos' }, 'reemplazar');

  return (
    <>
      <Titulo>Invitación</Titulo>

      {estado.tipo === 'escribiendo' ? (
        <>
          {estado.error ? <Aviso tipo="error" titulo={estado.error} /> : null}
          <Campo
            etiqueta={COPY_INVITACION.escribirCodigo}
            ayuda={COPY_INVITACION.codigoEjemplo}
            value={codigo}
            onChangeText={setCodigo}
            autoCapitalize="characters"
            autoCorrect={false}
            onSubmitEditing={buscar}
          />
          <Boton texto={COPY_INVITACION.verInvitacion} onPress={buscar} />
        </>
      ) : null}

      {estado.tipo === 'buscando' ? <Parrafo tenue>{COPY_INVITACION.buscando}</Parrafo> : null}

      {estado.tipo === 'vista' || estado.tipo === 'aceptando' ? <LaInvitacion estado={estado} decidir={decidir} irAVinculos={() => ir({ nombre: 'vinculos' })} /> : null}

      {estado.tipo === 'a-medias' ? <AMediasDelToque estado={estado} decidir={decidir} ir={ir} irAVinculos={irAVinculos} /> : null}

      {estado.tipo === 'sin-salida' ? (
        <>
          <Aviso tipo="error" titulo={estado.texto} />
          <Boton texto={COPY_INVITACION.tengoUnCodigo} tipo="secundario" onPress={() => setEstado({ tipo: 'escribiendo' })} />
        </>
      ) : null}
    </>
  );
}

/** Quién invita y a qué áreas, con el botón de aceptar si se suma alguna. */
function LaInvitacion({
  estado,
  decidir,
  irAVinculos,
}: {
  estado: Extract<Estado, { tipo: 'vista' | 'aceptando' }>;
  decidir: (vista: VistaDelGrupo, previo: Toque | null) => Promise<void>;
  irAVinculos: () => void;
}) {
  const ve = loQueSeVe(estado.vista);
  const aceptando = estado.tipo === 'aceptando';
  return (
    <>
      <Parrafo>{ve.teInvita}</Parrafo>
      {ve.yaLaUsaste ? (
        // DL-243: la usó esta persona y cerró la app antes de aceptar todo: lo que falta la espera en Vínculos.
        <Aviso tipo="info" titulo={ve.noSirve ?? undefined}>
          <Boton texto={COPY_INVITACION.aMedias.irAVinculos} onPress={irAVinculos} />
        </Aviso>
      ) : ve.noSirve ? (
        <Aviso tipo="error" titulo={ve.noSirve} />
      ) : ve.confirmar === null ? (
        // Todas las áreas con vínculo vigente: no hay nada para aceptar, y no se ofrece el botón.
        <>
          <Aviso tipo="info" titulo={ve.nadaParaAceptar ?? undefined} />
          <Boton texto={COPY_INVITACION.aMedias.irAVinculos} tipo="secundario" onPress={irAVinculos} />
        </>
      ) : (
        <>
          {ve.yaTrabajanJuntos ? <Parrafo>{ve.yaTrabajanJuntos}</Parrafo> : null}
          {ve.yaHabiaSolicitud ? <Parrafo>{ve.yaHabiaSolicitud}</Parrafo> : null}
          {estado.tipo === 'vista' && estado.error ? <Aviso tipo="error" titulo={estado.error} /> : null}
          {/* 10-B04:265: lo que implica aceptar, justo encima del botón, como en Vínculos. */}
          <Parrafo>{ve.confirmar}</Parrafo>
          <Boton
            texto={aceptando ? COPY_INVITACION.aceptando : COPY_VINCULO.aceptarVinculo}
            onPress={() => void decidir(estado.vista, null)}
            ocupado={aceptando}
          />
          <Boton texto={COPY_INVITACION.ahoraNo} tipo="secundario" onPress={irAVinculos} deshabilitado={aceptando} />
        </>
      )}
    </>
  );
}

/** DL-243 · el toque a medias: qué quedó hecho, qué falta y dónde sigue. Nada de lo hecho se deshace. */
function AMediasDelToque({
  estado,
  decidir,
  ir,
  irAVinculos,
}: {
  estado: Extract<Estado, { tipo: 'a-medias' }>;
  decidir: (vista: VistaDelGrupo, previo: Toque | null) => Promise<void>;
  ir: Ir;
  irAVinculos: () => void;
}) {
  const m = aMedias(estado.toque);
  const permisos = rutaDeLosPermisos(m.permisos);
  return (
    <Aviso tipo="info" titulo={COPY_INVITACION.aMedias.titulo}>
      {m.lineas.map((l) => (
        <Parrafo key={l}>{l}</Parrafo>
      ))}
      {m.reintentar ? <Boton texto={COPY_INVITACION.aMedias.reintentar} onPress={() => void decidir(estado.vista, estado.toque)} /> : null}
      {permisos ? (
        <Boton
          texto={COPY_INVITACION.aMedias.seguirConLosPermisos}
          tipo={m.reintentar ? 'secundario' : 'primario'}
          onPress={() => ir({ nombre: 'consentimiento', vinculoId: permisos.vinculoId, vinculoIds: permisos.vinculoIds, recienAceptado: true }, 'reemplazar')}
        />
      ) : null}
      <Boton texto={COPY_INVITACION.aMedias.irAVinculos} tipo="secundario" onPress={irAVinculos} />
    </Aviso>
  );
}
