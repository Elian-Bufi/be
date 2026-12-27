/**
 * «Mis datos»: lo que hay tuyo en BE, agrupado por para qué sirve, y se cambia tocándolo.
 *
 * - **Primero, lo que ven tus profesionales:** la foto, el teléfono y el nombre. Después, con qué entrás y cómo te
 *   vinculás; el sexo, que piden las fórmulas; y el estado de la cuenta.
 * - **Cada dato se cambia en su hoja**, que dice quién lo ve o para qué se usa. El correo no se cambia, y se dice.
 * - **El código de vínculo no se muestra** (Dirección, 2026-12-12: es largo y no dice nada): se comparte con un botón.
 * - **«Cerrar mi cuenta» va al final**, y solo lleva a la pantalla que explica qué pasa (12/12: se confundía con cerrar la
 *   sesión).
 *
 * El perfil es uno solo para todas las filas (`../../perfil-propio-compartido.ts`): lo que devuelve un guardado es la
 * versión sobre la que escribe el siguiente.
 */
import {
  camposDelTelefono,
  cambioDelTelefono,
  COPY_DATOS_DEL_PERFIL as C,
  COPY_DEL_NOMBRE,
  ISSUE_DEL_TELEFONO,
  LARGO_MAXIMO_DEL_NOMBRE_VISIBLE,
  MENSAJE_DE_CAMPO,
  normalizarNombreVisible,
  SEXOS_PARA_LOS_CALCULOS,
  type PerfilPropio,
  type Resultado,
  type SexoParaLosCalculos,
} from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, Share, View } from 'react-native';
import { api } from '../../api';
import { useSePierdeAlRecargar } from '../../cambios-sin-guardar';
import { fecha } from '../../formato';
import { useLecturaRecordada } from '../../lecturas';
import type { Ir } from '../../navegacion';
import { mensajeDelNombreEnLaRespuesta, revisarElNombre } from '../../nombre-obligatorio';
import { crearPerfilCompartido, type PerfilCompartido } from '../../perfil-propio-compartido';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { NoSePudo, Verificando } from '../inicio/bloques';
import { NoLlego } from '../lista-larga';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { FotoParaCambiar } from './foto';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type Cual = 'telefono' | 'nombre' | 'sexo';

const SIN_CARGAR = 'Sin cargar';
const ESTADO: Readonly<Record<'OPERATIVA' | 'SUSPENDIDA' | 'CERRADA', { readonly titulo: string; readonly texto: string }>> = {
  OPERATIVA: { titulo: 'Tu cuenta está activa', texto: 'La podés usar con normalidad.' },
  SUSPENDIDA: { titulo: 'Tu cuenta está suspendida', texto: 'Hoy no la podés usar. Escribinos desde Ayuda y contacto.' },
  CERRADA: { titulo: 'Tu cuenta está cerrada', texto: 'No se puede volver a abrir.' },
};

/** «+54 11 6764-2424», o nada. */
function telefonoParaMostrar(telefono: string | null | undefined): string | null {
  if (!telefono) return null;
  const { codigoDePais, numero } = camposDelTelefono(telefono);
  return `+${codigoDePais} ${numero}`;
}

/** Lo último leído del perfil: al volver a leer (después de un cambio en otro lado), lo de antes sigue a la vista. */
function usePerfil(perfil: PerfilCompartido) {
  const carga = useSyncExternalStore(perfil.suscribir, perfil.leer, perfil.leer);
  const ultimo = useRef<PerfilPropio | null>(null);
  if (carga.tipo === 'listo') ultimo.current = carga.datos;
  return { carga, datos: ultimo.current };
}

export function MisDatos({ token, identidadId, sesionPerdida, sesionRenovable, ir }: { readonly token: string; readonly identidadId: string; readonly sesionPerdida: AlPerderLaSesion; readonly sesionRenovable: boolean; readonly ir: Ir }) {
  const alPerder = useRef(sesionPerdida);
  alPerder.current = sesionPerdida;
  const compartido = useMemo(() => crearPerfilCompartido(() => api.consultarPerfilPropio(token), (r) => alPerder.current(r)), [token]);
  useEffect(() => void compartido.cargar(), [compartido]);
  const { carga, datos } = usePerfil(compartido);
  const cuenta = useLecturaRecordada(token, 'cuenta', useCallback(() => api.consultarCuenta(token), [token]), sesionPerdida);
  const metodos = useLecturaRecordada(token, 'metodos-de-acceso', useCallback(() => api.metodosDeAcceso(token), [token]), sesionPerdida);
  const [abierta, setAbierta] = useState<Cual | null>(null);
  const [guardado, setGuardado] = useState<Cual | null>(null);

  const deLosMetodos = metodos.r?.ok ? metodos.r.datos.data.methods : [];
  // El de la contraseña o, si solo entra con Google, el de esa cuenta. Si no se pudo leer, la fila no está.
  const correo = (deLosMetodos.find((m) => m.type === 'PASSWORD') ?? deLosMetodos[0])?.email ?? null;
  const abrir = (cual: Cual) => {
    setGuardado(null);
    setAbierta(cual);
  };
  const alGuardar = (cual: Cual) => {
    setAbierta(null);
    setGuardado(cual);
    AccessibilityInfo.announceForAccessibility(C.guardado);
  };
  const compartirElCodigo = async () => {
    try {
      await Share.share({ message: identidadId });
    } catch {
      // Sin menú para compartir, o cancelado: no se pierde nada.
    }
  };
  const editor = { token, sesionPerdida, perfil: compartido, alCerrar: () => setAbierta(null) };
  const sexo = datos?.sex ?? null;
  const estado = cuenta.r?.ok ? cuenta.r.datos.data : null;

  return (
    <View style={estilos.pantalla}>
      <FotoParaCambiar token={token} identidad={identidadId} nombre={datos?.displayName ?? null} diametro={88} conBoton />

      <Seccion titulo="Lo ven tus profesionales" style={estilos.deFilas}>
        {!datos && carga.tipo === 'cargando' ? <Verificando /> : null}
        {!datos && carga.tipo === 'error' ? <NoLlego sinConexion={carga.sinConexion} reintentar={() => void compartido.cargar()} /> : null}
        {datos ? (
          <View>
            <Dato nombre={C.telefono} valor={telefonoParaMostrar(datos.phone)} paraQue="Para escribirte." guardado={guardado === 'telefono'} alTocar={() => abrir('telefono')} />
            <Dato nombre={COPY_DEL_NOMBRE.etiqueta} valor={datos.displayName} paraQue="Así te ven en su lista." guardado={guardado === 'nombre'} alTocar={() => abrir('nombre')} />
          </View>
        ) : null}
      </Seccion>

      <Seccion titulo="Para entrar y vincularte" style={estilos.deFilas}>
        <View>
          {correo ? <Dato nombre="Correo" valor={correo} paraQue="Con él entrás. No se cambia, y tus profesionales no lo ven." /> : null}
          <View style={estilos.codigo}>
            <View style={estilos.textos}>
              <Texto clase="nombre">Tu código de vínculo</Texto>
              <Texto clase="nota" color="tenue">
                Con él, un profesional te pide el vínculo. Por sí solo no le da acceso a nada.
              </Texto>
            </View>
            <Boton texto={T.compartir} etiqueta={T.compartirTuIdentificador} icono="solicitar" alto="chico" alTocar={() => void compartirElCodigo()} />
          </View>
        </View>
      </Seccion>

      {datos ? (
        <Seccion titulo="Para los cálculos" style={estilos.deFilas}>
          <Dato nombre="Sexo" valor={sexo ? C.opcionesDeSexo[sexo] : null} paraQue="Lo piden las fórmulas de energía y de composición corporal." guardado={guardado === 'sexo'} alTocar={() => abrir('sexo')} />
        </Seccion>
      ) : null}

      <Seccion titulo="Tu cuenta" style={estilos.deFilas}>
        {cuenta.r === null ? <Verificando /> : null}
        {cuenta.r && !cuenta.r.ok ? <NoSePudo falla={cuenta.r} reintentar={() => void cuenta.cargar()} /> : null}
        <View>
          {estado ? (
            <Renglon
              titulo={ESTADO[estado.accountOperationalState].titulo}
              detalle={`${ESTADO[estado.accountOperationalState].texto} ${sesionRenovable ? 'La sesión se renueva sola mientras usás la app, y vence si pasan 7 días sin abrirla.' : `Esta sesión vence el ${fecha(estado.session.expiresAt)}.`}`}
              antes={<Icono nombre="acceso" tamano={22} color="tenue" />}
            />
          ) : null}
          <Renglon titulo={T.cerrarMiCuenta} detalle="Te contamos qué pasa antes de cerrar nada." antes={<Icono nombre="cerrar" tamano={22} color="tenue" />} alTocar={() => ir({ nombre: 'cuenta', seccion: 'cierre' })} />
        </View>
      </Seccion>

      {datos ? (
        <>
          <HojaDelTelefono {...editor} datos={datos} visible={abierta === 'telefono'} alGuardar={() => alGuardar('telefono')} />
          <HojaDelNombre {...editor} datos={datos} visible={abierta === 'nombre'} alGuardar={() => alGuardar('nombre')} />
          <HojaDelSexo {...editor} datos={datos} visible={abierta === 'sexo'} alGuardar={() => alGuardar('sexo')} />
        </>
      ) : null}
    </View>
  );
}

/** Un dato: cómo se llama, lo que vale y para qué está. Sin `alTocar`, no se cambia desde la app. */
function Dato({ nombre, valor, paraQue, guardado = false, alTocar }: { readonly nombre: string; readonly valor: string | null; readonly paraQue: string; readonly guardado?: boolean; readonly alTocar?: () => void }) {
  const adentro: ReactNode = (
    <>
      <View style={estilos.textos}>
        <Texto clase="nota" color="tenue">
          {nombre}
        </Texto>
        <Texto clase="nombre" color={valor ? 'tinta' : 'tenue'} selectable={!alTocar}>
          {valor ?? SIN_CARGAR}
        </Texto>
        <Texto clase="nota" color="tenue">
          {paraQue}
        </Texto>
        {guardado ? (
          <View style={estilos.guardado}>
            <Icono nombre="tilde" tamano={16} color="exito" />
            <Texto clase="nota">{C.guardado}</Texto>
          </View>
        ) : null}
      </View>
      {alTocar ? <Icono nombre="derecha" tamano={18} color="tenue" /> : null}
    </>
  );
  const leido = `${nombre}: ${valor ?? SIN_CARGAR}. ${paraQue}`;
  if (!alTocar) {
    return (
      <View style={estilos.dato} accessible accessibilityLabel={leido}>
        {adentro}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={leido} accessibilityHint={valor ? 'Toca para cambiarlo' : 'Toca para agregarlo'} onPress={alTocar} style={({ pressed }) => [estilos.dato, pressed && estilos.apretado]}>
      {adentro}
    </Pressable>
  );
}

// ─── Las tres hojas ─────────────────────────────────────────────────────────────────────────────

interface PropsDelEditor {
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly perfil: PerfilCompartido;
  readonly datos: PerfilPropio;
  readonly visible: boolean;
  readonly alCerrar: () => void;
  readonly alGuardar: () => void;
}

/** «Ahora no» y «Guardar», fijos al pie. */
function PieDelEditor({ guardando, listo, alCerrar, guardar }: { readonly guardando: boolean; readonly listo: boolean; readonly alCerrar: () => void; readonly guardar: () => void }) {
  return (
    <View style={estilos.dos}>
      <Boton texto="Cancelar" alto="grande" deshabilitado={guardando} alTocar={alCerrar} style={estilos.parejo} />
      <Boton texto={guardando ? C.guardando : C.guardar} tipo="principal" alto="grande" ocupado={guardando} deshabilitado={!listo} alTocar={guardar} style={estilos.parejo} />
    </View>
  );
}

function HojaDelTelefono({ token, sesionPerdida, perfil, datos, visible, alCerrar, alGuardar }: PropsDelEditor) {
  const [codigo, setCodigo] = useState('');
  const [numero, setNumero] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cargarCampos = (telefono: string | null | undefined) => {
    const campos = camposDelTelefono(telefono);
    setCodigo(`+${campos.codigoDePais}`);
    setNumero(campos.numero);
  };
  useEffect(() => {
    if (!visible) return;
    cargarCampos(datos.phone);
    setError(null);
    setAviso(null);
    // Solo al abrirse: lo que se escribe después no se pisa con una lectura nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  // Contra lo que se cargó en los campos, no contra la normalización: sin tocarlos, no hay nada que guardar.
  const cambio = cambioDelTelefono(datos.phone, codigo, numero);
  useSePierdeAlRecargar(visible && cambio.cambia);
  const loQuita = numero.trim() === '' && Boolean(datos.phone);

  async function guardar() {
    if (guardando || !cambio.cambia) return;
    if ('problema' in cambio) return setError(C.problemaDelTelefono[cambio.problema]);
    setGuardando(true);
    setError(null);
    setAviso(null);
    const r = await api.guardarDatosDelPerfilPropio(token, { expectedVersion: datos.version, changes: 'telefono' in cambio ? { phone: cambio.telefono } : {} });
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      perfil.adoptar(r.datos.data);
      return alGuardar();
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      // Sin reintentar a ciegas (09:255-257): se muestra lo último y la persona vuelve a guardar.
      setAviso(C.cambioEnOtroLugar);
      const nuevos = await perfil.cargar();
      if (nuevos) cargarCampos(nuevos.phone);
      return;
    }
    if (r.tipo === 'API' && r.issues.some((i) => i.code === ISSUE_DEL_TELEFONO.INVALIDO)) return setError(MENSAJE_DE_CAMPO[ISSUE_DEL_TELEFONO.INVALIDO] ?? C.problemaDelTelefono.NUMERO);
    setAviso(r.tipo === 'RED' ? C.sinConexion : C.noSeGuardo);
  }

  return (
    <Hoja visible={visible} titulo={C.telefono} nota={C.telefonoParaQue} alCerrar={() => (guardando ? undefined : alCerrar())} pie={<PieDelEditor guardando={guardando} listo={cambio.cambia} alCerrar={alCerrar} guardar={() => void guardar()} />}>
      <View style={estilos.telefono}>
        <View style={estilos.pais}>
          <Campo
            etiqueta="País"
            accessibilityLabel={C.codigoDePais}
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
            marcado={error !== null}
          />
        </View>
      </View>
      {error ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {error}
        </Texto>
      ) : (
        <Texto clase="nota" color="tenue">
          {loQuita ? C.sinTelefono : C.comoEscribirlo}
        </Texto>
      )}
      {datos.phone && !loQuita ? <Boton texto={C.quitarTelefono} alto="chico" deshabilitado={guardando} alTocar={() => setNumero('')} style={estilos.segunElTexto} /> : null}
      {aviso ? <Aviso titulo={aviso} icono="aviso" /> : null}
    </Hoja>
  );
}

function HojaDelNombre({ token, sesionPerdida, perfil, datos, visible, alCerrar, alGuardar }: PropsDelEditor) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setTexto(datos.displayName ?? '');
    setError(null);
    // Solo al abrirse, como en el teléfono.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const cambio = normalizarNombreVisible(texto) !== (datos.displayName ?? '');
  useSePierdeAlRecargar(visible && cambio);

  async function guardar() {
    if (guardando) return;
    // DL-169 (UF-D3): el nombre se cambia, no se quita. Vacío, largo o con invisibles, lo dice el campo.
    const revisado = revisarElNombre(texto);
    if (!revisado.ok) return setError(revisado.mensaje);
    setGuardando(true);
    setError(null);
    const r = await api.editarPerfilPropio(token, { expectedVersion: datos.version, changes: { displayName: revisado.nombre } });
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      perfil.adoptar(r.datos.data);
      return alGuardar();
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setError(COPY_DEL_NOMBRE.cambioEnOtroLugar);
      const nuevos = await perfil.cargar();
      if (nuevos) setTexto(nuevos.displayName ?? '');
      return;
    }
    const delCampo = r.tipo === 'API' ? mensajeDelNombreEnLaRespuesta(r.issues) : null;
    setError(delCampo ?? (r.tipo === 'RED' ? C.sinConexion : 'No pudimos guardar tu nombre. Probá de nuevo.'));
  }

  return (
    <Hoja visible={visible} titulo={COPY_DEL_NOMBRE.etiqueta} nota={COPY_DEL_NOMBRE.ayuda} alCerrar={() => (guardando ? undefined : alCerrar())} pie={<PieDelEditor guardando={guardando} listo={cambio} alCerrar={alCerrar} guardar={() => void guardar()} />}>
      <Campo
        etiqueta={COPY_DEL_NOMBRE.etiqueta}
        conEtiqueta={false}
        autoFocus
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          setError(null);
        }}
        onBlur={() => setTexto(normalizarNombreVisible(texto))}
        maxLength={LARGO_MAXIMO_DEL_NOMBRE_VISIBLE + 20}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="name"
        textContentType="name"
        error={error}
      />
    </Hoja>
  );
}

/** Tres opciones; elegir una la guarda. Una vez contestado no vuelve a «sin cargar»: para no decirlo está la tercera. */
function HojaDelSexo({ token, sesionPerdida, perfil, datos, visible, alCerrar, alGuardar }: PropsDelEditor) {
  const [guardando, setGuardando] = useState<SexoParaLosCalculos | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    if (visible) setAviso(null);
  }, [visible]);
  const actual = datos.sex ?? null;

  async function elegir(sexo: SexoParaLosCalculos) {
    if (guardando) return;
    if (sexo === actual) return alCerrar();
    setGuardando(sexo);
    setAviso(null);
    const r = await api.guardarDatosDelPerfilPropio(token, { expectedVersion: datos.version, changes: { sex: sexo } });
    setGuardando(null);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      perfil.adoptar(r.datos.data);
      return alGuardar();
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      setAviso(C.cambioEnOtroLugar);
      void perfil.cargar();
      return;
    }
    setAviso(r.tipo === 'RED' ? C.sinConexion : C.noSeGuardo);
  }

  return (
    <Hoja visible={visible} titulo={C.sexo} nota={C.sexoParaQue} alCerrar={() => (guardando ? undefined : alCerrar())}>
      <View accessibilityLabel={C.sexo} style={estilos.opciones}>
        {SEXOS_PARA_LOS_CALCULOS.map((s) => (
          <Boton key={s} texto={guardando === s ? C.guardando : C.opcionesDeSexo[s]} alto="grande" elegido={actual === s} ocupado={guardando === s} deshabilitado={guardando !== null && guardando !== s} alTocar={() => void elegir(s)} />
        ))}
      </View>
      {aviso ? <Aviso titulo={aviso} icono="aviso" /> : null}
    </Hoja>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  deFilas: { gap: ESPACIO.minimo },
  dato: { minHeight: Math.max(TOQUE, 64), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.medio, borderTopWidth: 1, borderTopColor: K.suave },
  textos: { flex: 1, gap: 2 },
  codigo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.medio, borderTopWidth: 1, borderTopColor: K.suave },
  guardado: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  apretado: { opacity: 0.6 },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  segunElTexto: { alignSelf: 'flex-start' },
  // El código de país, angosto; el número, el resto. Con la letra grande, el número baja entero.
  telefono: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  pais: { width: 88 },
  numero: { flexGrow: 1, flexBasis: 170 },
  opciones: { gap: ESPACIO.chico },
}));
