/**
 * La invitación de un profesional: se abre con el enlace que mandó, o escribiendo su código. Primero se ve quién invita y a
 * qué; «Aceptar vínculo» acepta todas las áreas de una vez y lleva a los permisos.
 *
 * La lógica es la de siempre (`../../invitacion-de-varias-areas.ts`, DL-136 y DL-243): aceptar no da acceso a los datos, lo
 * aceptado no se deshace si algo falla a la mitad, y lo que falta se reintenta sin volver a usar la invitación.
 */
import { COPY_INVITACION as I, COPY_VINCULO as V, normalizarCodigo, type SecretoDeInvitacionRequest } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api, nuevaClaveDeIdempotencia } from '../../api';
import { useClaveDeIntento } from '../../intento';
import { aMedias, aceptados, loQueSeVe, motivoDe, rutaDeLosPermisos, todoAceptado, usarYAceptar, type Toque, type VistaDelGrupo } from '../../invitacion-de-varias-areas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Icono } from '../icono';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { Avatar } from './avatar';
import { iconoDeLaFila } from './quien-ve';

type Estado =
  | { readonly tipo: 'escribiendo'; readonly error?: string }
  | { readonly tipo: 'buscando' }
  | { readonly tipo: 'vista'; readonly vista: VistaDelGrupo; readonly error?: string }
  | { readonly tipo: 'aceptando'; readonly vista: VistaDelGrupo }
  /** Algo quedó sin aceptar; `toque` guarda lo hecho y las claves de lo que falta. */
  | { readonly tipo: 'a-medias'; readonly vista: VistaDelGrupo; readonly toque: Toque }
  | { readonly tipo: 'sin-salida'; readonly texto: string };

export function PantallaDeInvitacionNueva({ token, secreto: delEnlace, salir, ir }: { token: string; secreto?: SecretoDeInvitacionRequest; salir: (motivo: Salida) => void; ir: Ir }) {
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

  const buscar = () => {
    if (!normalizarCodigo(codigo)) return setEstado({ tipo: 'escribiendo', error: I.noEncontrada });
    const s = { code: codigo };
    setSecreto(s);
    void ver(s);
  };
  async function decidir(vista: VistaDelGrupo, previo: Toque | null) {
    if (!secreto || enCurso.current) return;
    enCurso.current = true;
    setEstado({ tipo: 'aceptando', vista });
    const r = await usarYAceptar({ api, token, secreto, uso: usar, nuevaClave: nuevaClaveDeIdempotencia, cortar: sesionPerdida, previo });
    enCurso.current = false;
    if (r.tipo === 'cortado') return;
    if (r.tipo === 'sin-usar') return setEstado({ tipo: 'vista', vista, error: motivoDe(r.resultado, vista.areas.length) });
    const permisos = todoAceptado(r.toque) ? rutaDeLosPermisos(aceptados(r.toque)) : null;
    if (permisos) return ir(permisos, 'reemplazar');
    setEstado({ tipo: 'a-medias', vista, toque: r.toque });
  }
  const irAVinculos = () => ir({ nombre: 'vinculos' }, 'reemplazar');

  return (
    <View style={estilos.pantalla}>
      <Texto clase="pantalla" accessibilityRole="header">
        {estado.tipo === 'escribiendo' || estado.tipo === 'buscando' ? I.tengoUnCodigo : 'Te invitaron'}
      </Texto>
      {estado.tipo === 'escribiendo' || estado.tipo === 'buscando' ? (
        <>
          <Texto clase="lectura" color="tenue">
            Es el código que te pasó tu profesional. Si te mandó un enlace, tocalo: se abre solo.
          </Texto>
          <Campo
            etiqueta={I.escribirCodigo}
            ayuda={I.codigoEjemplo}
            error={estado.tipo === 'escribiendo' ? estado.error : null}
            value={codigo}
            onChangeText={setCodigo}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={estado.tipo === 'escribiendo'}
            onSubmitEditing={buscar}
            returnKeyType="search"
          />
          <Boton texto={estado.tipo === 'buscando' ? I.buscando : I.verInvitacion} tipo="principal" alto="grande" alTocar={buscar} ocupado={estado.tipo === 'buscando'} deshabilitado={codigo.trim() === '' && !delEnlace} />
        </>
      ) : null}
      {estado.tipo === 'vista' || estado.tipo === 'aceptando' ? (
        <LaInvitacion token={token} vista={estado.vista} aceptando={estado.tipo === 'aceptando'} error={estado.tipo === 'vista' ? estado.error : undefined} aceptar={() => void decidir(estado.vista, null)} irAVinculos={irAVinculos} />
      ) : null}
      {estado.tipo === 'a-medias' ? <AMedias toque={estado.toque} reintentar={() => void decidir(estado.vista, estado.toque)} ir={ir} irAVinculos={irAVinculos} /> : null}
      {estado.tipo === 'sin-salida' ? (
        <Aviso titulo={estado.texto} icono="info">
          <Boton texto={I.tengoUnCodigo} alTocar={() => setEstado({ tipo: 'escribiendo' })} />
        </Aviso>
      ) : null}
    </View>
  );
}

function LaInvitacion({ token, vista, aceptando, error, aceptar, irAVinculos }: { readonly token: string; readonly vista: VistaDelGrupo; readonly aceptando: boolean; readonly error?: string; readonly aceptar: () => void; readonly irAVinculos: () => void }) {
  const ve = loQueSeVe(vista);
  const quien = (
    <View style={estilos.quien}>
      {/* Todavía no hay vínculo: su foto no se puede pedir. */}
      <Avatar token={token} identidad={null} nombre={vista.professional.displayName} diametro={64} />
      <Texto clase="lectura" style={estilos.textos}>
        {ve.teInvita}
      </Texto>
    </View>
  );
  if (ve.yaLaUsaste || ve.noSirve || ve.confirmar === null) {
    // Usada y con todo aceptado: no falta nada en Vínculos.
    const nadaQueFalte = ve.yaLaUsaste && vista.areas.every((a) => a.status === 'ALREADY_LINKED');
    return (
      <>
        {quien}
        <Aviso titulo={nadaQueFalte ? 'Ya la usaste, y ya trabajan juntos.' : (ve.noSirve ?? ve.nadaParaAceptar ?? '')} icono="info">
          {ve.noSirve && !ve.yaLaUsaste ? null : <Boton texto={I.aMedias.irAVinculos} alTocar={irAVinculos} />}
        </Aviso>
      </>
    );
  }
  return (
    <>
      {quien}
      {/* Con varias áreas, o si alguna ya tenía algo, cada una con lo que pasa con ella. */}
      {vista.areas.length > 1 || ve.yaHabiaSolicitud ? (
        <View>
          {vista.areas.map((a) => (
            <View key={a.scope.code} style={estilos.area} accessible>
              <Icono nombre={iconoDeLaFila(`AREA:${a.scope.code}`)} tamano={22} color={a.status === 'ALREADY_LINKED' ? 'tenue' : 'tinta'} />
              <Texto clase="nombre" color={a.status === 'ALREADY_LINKED' ? 'tenue' : 'tinta'} style={estilos.textos}>
                {a.scope.label}
              </Texto>
              <Texto clase="nota" color="tenue" style={estilos.estadoDelArea}>
                {a.status === 'ALREADY_LINKED' ? 'Ya trabajan juntos' : a.status === 'PENDING_REQUEST' ? 'Ya tenías su solicitud: se acepta ahora' : 'Se suma'}
              </Texto>
            </View>
          ))}
        </View>
      ) : null}
      {/* 10-B04: lo que implica aceptar, justo encima del botón. */}
      <Texto clase="nota" color="tenue">
        {ve.confirmar}
      </Texto>
      {error ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {error}
        </Texto>
      ) : null}
      <View style={estilos.dos}>
        <Boton texto={I.ahoraNo} alto="grande" alTocar={irAVinculos} deshabilitado={aceptando} style={estilos.segunElTexto} />
        <Boton texto={aceptando ? I.aceptando : V.aceptarVinculo} tipo="principal" alto="grande" alTocar={aceptar} ocupado={aceptando} style={estilos.segunElTexto} />
      </View>
    </>
  );
}

/** Qué quedó hecho, qué falta y dónde sigue. Nada de lo hecho se deshace. */
function AMedias({ toque, reintentar, ir, irAVinculos }: { readonly toque: Toque; readonly reintentar: () => void; readonly ir: Ir; readonly irAVinculos: () => void }) {
  const m = aMedias(toque);
  const permisos = rutaDeLosPermisos(m.permisos);
  return (
    <Aviso senal icono="aviso" titulo={I.aMedias.titulo} texto={m.lineas.join(' ')}>
      {m.reintentar ? <Boton texto={I.aMedias.reintentar} tipo="principal" alTocar={reintentar} /> : null}
      {permisos ? <Boton texto={I.aMedias.seguirConLosPermisos} tipo={m.reintentar ? 'secundario' : 'principal'} alTocar={() => ir(permisos, 'reemplazar')} /> : null}
      <Boton texto={I.aMedias.irAVinculos} alTocar={irAVinculos} />
    </Aviso>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  quien: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  area: { minHeight: TOQUE + ESPACIO.chico, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, borderTopWidth: 1, borderTopColor: K.suave },
  estadoDelArea: { flexShrink: 1, textAlign: 'right' },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  segunElTexto: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
}));
