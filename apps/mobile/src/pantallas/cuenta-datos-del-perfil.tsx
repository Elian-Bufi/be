/**
 * APK · Cuenta › Mis datos (DL-208; rediseño pedido por Elián el 12/12/2026): una sola tarjeta «Tus datos» con una fila
 * por dato, que se lee de un vistazo y se cambia solo si se toca. Primero el teléfono, después el identificador, el
 * nombre, el correo (que no se cambia) y el sexo para los cálculos. Las explicaciones aparecen al editar, no siempre.
 * - **Teléfono celular:** el código de país (+54 por omisión) y el número como se escribe acá, con el código de área y sin
 *   el 0 ni el 15; la APK le agrega el 9 del celular (`telefonoDesdeLoEscrito`). Vaciar el número y guardar lo quita.
 * - **Sexo para los cálculos:** Femenino · Masculino · Prefiero no decirlo, uno debajo del otro (en fila se cortaban las
 *   palabras). Elegir guarda. Una vez contestado no vuelve a «sin contestar»: para no decirlo está la tercera opción.
 * - Cada guardado (API-ACC-10) es una versión nueva del perfil que copia lo demás; el perfil leído y su versión son los
 *   mismos que usa el nombre (`src/perfil-propio-compartido.ts`). «Guardar» se habilita solo si algo cambió.
 */
import {
  COPY_DATOS_DEL_PERFIL as C,
  ISSUE_DEL_TELEFONO,
  MENSAJE_DE_CAMPO,
  SEXOS_PARA_LOS_CALCULOS,
  cambioDelTelefono,
  camposDelTelefono,
  type PerfilPropio,
  type Resultado,
  type SexoParaLosCalculos,
} from '@be/domain';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pressable, Text, View, type TextStyle } from 'react-native';
import { api } from '../api';
import { useSePierdeAlRecargar } from '../cambios-sin-guardar';
import { Cargando, ErrorConReintento } from '../estados';
import type { CargaDelPerfil, PerfilCompartido } from '../perfil-propio-compartido';
import { Aviso, Boton, Campo, Parrafo, estilosPorTema } from '../ui';

/** El perfil propio que comparten las filas de Mis datos (`src/perfil-propio-compartido.ts`). */
export function usePerfilCompartido(perfil: PerfilCompartido): CargaDelPerfil {
  return useSyncExternalStore(perfil.suscribir, perfil.leer, perfil.leer);
}

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

/**
 * Una fila de «Tus datos»: el rótulo chico, el valor y, a la derecha, lo que se puede hacer («Cambiar», «Compartir»).
 * Toda la fila se toca. Sin acción (el correo), la nota de la derecha dice por qué. Abierta, el editor va debajo.
 */
export function FilaDeMisDatos({
  etiqueta,
  valor,
  vacio = false,
  accion,
  nota,
  estiloDelValor,
  ultima = false,
  children,
}: {
  etiqueta: string;
  valor: string;
  /** El valor es un «sin cargar»: va tenue. */
  vacio?: boolean;
  accion?: { readonly texto: string; readonly onPress: () => void };
  nota?: string;
  estiloDelValor?: TextStyle;
  ultima?: boolean;
  children?: ReactNode;
}) {
  const contenido = (
    <>
      <View style={estilos.textos}>
        <Text style={estilos.etiqueta}>{etiqueta}</Text>
        <Text selectable={!accion} style={[estilos.valor, vacio && estilos.vacio, estiloDelValor]} numberOfLines={estiloDelValor ? 1 : undefined} ellipsizeMode="middle">
          {valor}
        </Text>
      </View>
      {accion ? <Text style={estilos.accion}>{accion.texto}</Text> : nota ? <Text style={estilos.nota}>{nota}</Text> : null}
    </>
  );
  return (
    <View style={[estilos.bloque, !ultima && estilos.separada]}>
      {accion ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${valor}. ${accion.texto}`} onPress={accion.onPress} style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}>
          {contenido}
        </Pressable>
      ) : (
        <View style={estilos.fila} accessible accessibilityLabel={`${etiqueta}: ${valor}${nota ? `. ${nota}` : ''}`}>
          {contenido}
        </View>
      )}
      {children ? <View style={estilos.editor}>{children}</View> : null}
    </View>
  );
}

/** «+54 11 6764-2424», o «Sin cargar». */
function telefonoParaMostrar(telefono: string | null | undefined): string | null {
  if (!telefono) return null;
  const { codigoDePais, numero } = camposDelTelefono(telefono);
  return `+${codigoDePais} ${numero}`;
}

/** Mientras se lee el perfil o si no se pudo leer, la fila lo dice en su lugar. */
function FilaSinPerfil({ etiqueta, perfil, recargar }: { etiqueta: string; perfil: CargaDelPerfil; recargar: () => void }) {
  return (
    <View style={[estilos.bloque, estilos.separada]}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {perfil.tipo === 'cargando' ? <Cargando forma="renglones" /> : perfil.tipo === 'error' ? <ErrorConReintento sinConexion={perfil.sinConexion} onReintentar={recargar} /> : null}
    </View>
  );
}

/** El teléfono celular: lo primero de Mis datos. Lo ven los profesionales con un vínculo vigente, para escribirte. */
export function FilaDelTelefono({ token, sesionPerdida, perfilCompartido }: { token: string; sesionPerdida: AlPerderLaSesion; perfilCompartido: PerfilCompartido }) {
  const perfil = usePerfilCompartido(perfilCompartido);
  const [abierta, setAbierta] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [numero, setNumero] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);
  useSePierdeAlRecargar(perfil.tipo === 'listo' && abierta && cambioDelTelefono(perfil.datos.phone, codigo, numero).cambia);

  if (perfil.tipo !== 'listo') return <FilaSinPerfil etiqueta={C.telefono} perfil={perfil} recargar={() => void perfilCompartido.cargar()} />;
  const guardado = perfil.datos;

  function abrir(datos: PerfilPropio) {
    const campos = camposDelTelefono(datos.phone);
    setCodigo(`+${campos.codigoDePais}`);
    setNumero(campos.numero);
    setError(null);
    setAviso(null);
    setAbierta(true);
  }

  // Contra lo que se cargó en los campos, no contra la normalización: sin tocarlos, no hay nada que guardar.
  const telefono = cambioDelTelefono(guardado.phone, codigo, numero);
  const hayCambios = abierta && telefono.cambia;

  async function guardar() {
    if (guardando || !hayCambios) return;
    if (telefono.cambia && 'problema' in telefono) {
      setError(C.problemaDelTelefono[telefono.problema]);
      return;
    }
    setGuardando(true);
    setAviso(null);
    setError(null);
    const r = await api.guardarDatosDelPerfilPropio(token, {
      expectedVersion: guardado.version,
      changes: telefono.cambia && 'telefono' in telefono ? { phone: telefono.telefono } : {},
    });
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      perfilCompartido.adoptar(r.datos.data);
      setAbierta(false);
      setAviso({ tipo: 'exito', texto: C.guardado });
      return;
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      // Sin reintentar a ciegas (09:255-257): se muestra lo último y la persona vuelve a guardar.
      setAviso({ tipo: 'error', texto: C.cambioEnOtroLugar });
      void perfilCompartido.cargar().then((datos) => {
        if (datos) abrir(datos);
      });
      return;
    }
    if (r.tipo === 'API' && r.issues.some((i) => i.code === ISSUE_DEL_TELEFONO.INVALIDO)) {
      setError(MENSAJE_DE_CAMPO[ISSUE_DEL_TELEFONO.INVALIDO] ?? C.problemaDelTelefono.NUMERO);
      return;
    }
    setAviso({ tipo: 'error', texto: r.tipo === 'RED' ? C.sinConexion : C.noSeGuardo });
  }

  const mostrado = telefonoParaMostrar(guardado.phone);
  return (
    <FilaDeMisDatos
      etiqueta={C.telefono}
      valor={mostrado ?? TEXTOS_DE_MIS_DATOS.sinCargar}
      vacio={!mostrado}
      accion={abierta ? undefined : { texto: mostrado ? TEXTOS_DE_MIS_DATOS.cambiar : TEXTOS_DE_MIS_DATOS.agregar, onPress: () => abrir(guardado) }}
    >
      {aviso && !abierta ? <Aviso tipo={aviso.tipo} titulo={aviso.texto} /> : null}
      {abierta ? (
        <>
          <Parrafo tenue>{C.telefonoParaQue}</Parrafo>
          <View style={estilos.telefono}>
            <View style={estilos.codigo}>
              <Campo
                etiqueta={C.codigoDePais}
                value={codigo}
                onChangeText={(t) => {
                  setCodigo(t);
                  setError(null);
                }}
                keyboardType="phone-pad"
                maxLength={4}
                autoCorrect={false}
              />
            </View>
            <View style={estilos.numero}>
              <Campo
                etiqueta={C.numero}
                value={numero}
                onChangeText={(t) => {
                  setNumero(t);
                  setError(null);
                }}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={24}
                autoCorrect={false}
                autoFocus
                placeholder="11 5555 0000"
                error={error}
              />
            </View>
          </View>
          <Parrafo tenue>{numero.trim() === '' && guardado.phone ? C.sinTelefono : C.comoEscribirlo}</Parrafo>
          {aviso ? <Aviso tipo={aviso.tipo} titulo={aviso.texto} /> : null}
          <Boton texto={guardando ? C.guardando : C.guardar} onPress={() => void guardar()} ocupado={guardando} deshabilitado={!hayCambios} />
          <Boton texto={TEXTOS_DE_MIS_DATOS.cancelar} tipo="secundario" onPress={() => setAbierta(false)} deshabilitado={guardando} />
        </>
      ) : null}
    </FilaDeMisDatos>
  );
}

/** El sexo para los cálculos: tres opciones, una debajo de la otra; elegir una la guarda. */
export function FilaDelSexo({ token, sesionPerdida, perfilCompartido, ultima = false }: { token: string; sesionPerdida: AlPerderLaSesion; perfilCompartido: PerfilCompartido; ultima?: boolean }) {
  const perfil = usePerfilCompartido(perfilCompartido);
  const [abierta, setAbierta] = useState(false);
  const [guardando, setGuardando] = useState<SexoParaLosCalculos | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);

  if (perfil.tipo !== 'listo') return <FilaSinPerfil etiqueta={C.sexo} perfil={perfil} recargar={() => void perfilCompartido.cargar()} />;
  const guardado = perfil.datos;
  const actual = guardado.sex ?? null;

  async function elegir(sexo: SexoParaLosCalculos) {
    if (guardando) return;
    if (sexo === actual) return setAbierta(false);
    setGuardando(sexo);
    setAviso(null);
    const r = await api.guardarDatosDelPerfilPropio(token, { expectedVersion: guardado.version, changes: { sex: sexo } });
    setGuardando(null);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      perfilCompartido.adoptar(r.datos.data);
      setAbierta(false);
      setAviso({ tipo: 'exito', texto: C.guardado });
      return;
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setAviso({ tipo: 'error', texto: C.cambioEnOtroLugar });
      void perfilCompartido.cargar();
      return;
    }
    setAviso({ tipo: 'error', texto: r.tipo === 'RED' ? C.sinConexion : C.noSeGuardo });
  }

  return (
    <FilaDeMisDatos
      etiqueta={C.sexo}
      valor={actual ? C.opcionesDeSexo[actual] : TEXTOS_DE_MIS_DATOS.sinCargar}
      vacio={!actual}
      ultima={ultima}
      accion={abierta ? undefined : { texto: actual ? TEXTOS_DE_MIS_DATOS.cambiar : TEXTOS_DE_MIS_DATOS.agregar, onPress: () => {
        setAviso(null);
        setAbierta(true);
      } }}
    >
      {aviso ? <Aviso tipo={aviso.tipo} titulo={aviso.texto} /> : null}
      {abierta ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={C.sexo}>
          <Parrafo tenue>{C.sexoParaQue}</Parrafo>
          {SEXOS_PARA_LOS_CALCULOS.map((s) => (
            <Boton key={s} texto={guardando === s ? C.guardando : C.opcionesDeSexo[s]} tipo="secundario" seleccionado={actual === s} onPress={() => void elegir(s)} ocupado={guardando === s} deshabilitado={guardando !== null && guardando !== s} />
          ))}
          <Boton texto={TEXTOS_DE_MIS_DATOS.cancelar} tipo="secundario" onPress={() => setAbierta(false)} deshabilitado={guardando !== null} />
        </View>
      ) : null}
    </FilaDeMisDatos>
  );
}

export const TEXTOS_DE_MIS_DATOS = {
  titulo: 'Tus datos',
  cambiar: 'Cambiar',
  agregar: 'Agregar',
  cancelar: 'Cancelar',
  compartir: 'Compartir',
  paraQueElCodigo: 'Con él, tu profesional te pide el vínculo',
  sinCargar: 'Sin cargar',
  correo: 'Correo',
  correoNoSeCambia: 'No se cambia',
  quienLosVe: 'Tus profesionales ven tu nombre y tu teléfono. Nunca ven tu correo.',
} as const;

export const estilos = estilosPorTema((COLOR) => ({
  bloque: { paddingVertical: 12 },
  separada: { borderBottomWidth: 1, borderBottomColor: COLOR.borde },
  fila: { flexDirection: 'row', alignItems: 'center', columnGap: 12, minHeight: 44 },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0 },
  etiqueta: { fontSize: 14, color: COLOR.tenue },
  valor: { fontSize: 18, fontWeight: '600', color: COLOR.texto, marginTop: 2 },
  vacio: { fontWeight: '400', color: COLOR.tenue },
  accion: { fontSize: 16, fontWeight: '700', color: COLOR.acento },
  nota: { fontSize: 14, color: COLOR.tenue },
  editor: { marginTop: 8 },
  // El código, angosto; el número, el resto. Con letra grande o un teléfono angosto, el número baja entero.
  telefono: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, alignItems: 'flex-start' },
  codigo: { width: 104 },
  numero: { flexGrow: 1, flexBasis: 170 },
}));
