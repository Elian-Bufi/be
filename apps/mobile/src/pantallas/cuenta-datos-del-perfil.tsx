/**
 * APK · Cuenta › Mis datos · «Datos para tus profesionales» (DL-208, pedido de Dirección del 2026-12-02: «la persona solo
 * toca la aplicación; esa es su herramienta»).
 * - **Sexo para los cálculos:** Femenino · Masculino · Prefiero no decirlo, con su para qué. Nace sin ninguno elegido si la
 *   persona nunca contestó; una vez contestado no vuelve a «sin contestar» (para no decirlo está la tercera opción).
 * - **Teléfono celular:** el código de país (+54 por omisión) y el número como se escribe acá, con el código de área y sin
 *   el 0 ni el 15; la APK le agrega el 9 del celular (`telefonoDesdeLoEscrito`). Vaciar el número y guardar lo quita.
 * - **Sin fricción:** ninguno es obligatorio, y se guardan juntos con un solo «Guardar» (API-ACC-10), que solo se habilita
 *   si algo cambió. Cada guardado es una versión nueva del perfil que copia lo demás (el nombre sigue).
 * El título no es «Tus datos»: así se llama la pantalla de los derechos (descargar, pedir), en Perfil.
 */
import {
  COPY_DATOS_DEL_PERFIL as C,
  ISSUE_DEL_TELEFONO,
  MENSAJE_DE_CAMPO,
  SEXOS_PARA_LOS_CALCULOS,
  camposDelTelefono,
  telefonoDesdeLoEscrito,
  type PerfilPropio,
  type Resultado,
  type SexoParaLosCalculos,
} from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Cargando, ErrorConReintento } from '../estados';
import { Aviso, Boton, Campo, CampoSiONo, Parrafo, Seccion, estilosPorTema } from '../ui';

type Carga<T> = { tipo: 'cargando' } | { tipo: 'listo'; datos: T } | { tipo: 'error'; sinConexion: boolean };

/** El código de país como se muestra en su campo: con el «+». */
const conMas = (codigo: string): string => (codigo ? `+${codigo}` : '');

export function SeccionDeDatosDelPerfil({ token, sesionPerdida }: { token: string; sesionPerdida: (r: Resultado<unknown>) => boolean }) {
  const [perfil, setPerfil] = useState<Carga<PerfilPropio>>({ tipo: 'cargando' });
  const [sexo, setSexo] = useState<SexoParaLosCalculos | null>(null);
  const [codigo, setCodigo] = useState('');
  const [numero, setNumero] = useState('');
  const [errorDelTelefono, setErrorDelTelefono] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);

  const mostrar = useCallback((datos: PerfilPropio) => {
    setPerfil({ tipo: 'listo', datos });
    setSexo(datos.sex ?? null);
    const campos = camposDelTelefono(datos.phone);
    setCodigo(conMas(campos.codigoDePais));
    setNumero(campos.numero);
    setErrorDelTelefono(null);
  }, []);

  const cargar = useCallback(async () => {
    setPerfil({ tipo: 'cargando' });
    const r = await api.consultarPerfilPropio(token);
    if (sesionPerdida(r)) return;
    if (r.ok) mostrar(r.datos.data);
    else setPerfil({ tipo: 'error', sinConexion: r.tipo === 'RED' });
  }, [token, sesionPerdida, mostrar]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (perfil.tipo !== 'listo') {
    return (
      <Seccion titulo={C.titulo}>
        {perfil.tipo === 'cargando' ? <Cargando /> : <ErrorConReintento sinConexion={perfil.sinConexion} onReintentar={cargar} />}
      </Seccion>
    );
  }

  const guardado = perfil.datos;
  const sinNumero = numero.trim() === '';
  const escrito = sinNumero ? null : telefonoDesdeLoEscrito(codigo, numero);
  const telefonoNuevo = escrito === null ? null : escrito.ok ? escrito.telefono : undefined;
  const cambiaElSexo = sexo !== null && sexo !== (guardado.sex ?? null);
  // `undefined`: lo escrito todavía no es un teléfono; se dice al guardar.
  const cambiaElTelefono = telefonoNuevo === undefined || telefonoNuevo !== (guardado.phone ?? null);
  const hayCambios = cambiaElSexo || cambiaElTelefono;

  async function guardar() {
    if (guardando || !hayCambios) return;
    if (escrito && !escrito.ok) {
      setErrorDelTelefono(C.problemaDelTelefono[escrito.problema]);
      return;
    }
    setGuardando(true);
    setAviso(null);
    setErrorDelTelefono(null);
    const r = await api.guardarDatosDelPerfilPropio(token, {
      expectedVersion: guardado.version,
      changes: { ...(cambiaElSexo && sexo ? { sex: sexo } : {}), ...(cambiaElTelefono ? { phone: telefonoNuevo ?? null } : {}) },
    });
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      mostrar(r.datos.data);
      setAviso({ tipo: 'exito', texto: C.guardado });
      return;
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      // Sin reintentar a ciegas (09:255-257): se muestra lo último y la persona vuelve a guardar.
      setAviso({ tipo: 'error', texto: C.cambioEnOtroLugar });
      void cargar();
      return;
    }
    if (r.tipo === 'API' && r.issues.some((i) => i.code === ISSUE_DEL_TELEFONO.INVALIDO)) {
      setErrorDelTelefono(MENSAJE_DE_CAMPO[ISSUE_DEL_TELEFONO.INVALIDO] ?? C.problemaDelTelefono.NUMERO);
      return;
    }
    setAviso({ tipo: 'error', texto: r.tipo === 'RED' ? C.sinConexion : C.noSeGuardo });
  }

  return (
    <Seccion titulo={C.titulo}>
      <CampoSiONo
        etiqueta={C.sexo}
        ayuda={C.sexoParaQue}
        opciones={SEXOS_PARA_LOS_CALCULOS.map((s) => ({ valor: s, texto: C.opcionesDeSexo[s] }))}
        valor={sexo ?? ''}
        // Una respuesta no vuelve a «sin contestar»: tocar la elegida la deja como está.
        onCambio={(v) => {
          if (!v) return;
          setSexo(v as SexoParaLosCalculos);
          setAviso(null);
        }}
      />
      <Parrafo>{C.telefono}</Parrafo>
      <Parrafo tenue>{C.telefonoParaQue}</Parrafo>
      <View style={estilos.telefono}>
        <View style={estilos.codigo}>
          <Campo
            etiqueta={C.codigoDePais}
            value={codigo}
            onChangeText={(t) => {
              setCodigo(t);
              setErrorDelTelefono(null);
              setAviso(null);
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
              setErrorDelTelefono(null);
              setAviso(null);
            }}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            maxLength={24}
            autoCorrect={false}
            placeholder="11 5555 0000"
            error={errorDelTelefono}
          />
        </View>
      </View>
      <Parrafo tenue>{sinNumero && guardado.phone ? C.sinTelefono : C.comoEscribirlo}</Parrafo>
      {aviso ? <Aviso tipo={aviso.tipo} titulo={aviso.texto} /> : null}
      <Boton texto={guardando ? C.guardando : C.guardar} onPress={() => void guardar()} ocupado={guardando} deshabilitado={!hayCambios} />
      <Parrafo tenue>{C.ningunoEsObligatorio}</Parrafo>
    </Seccion>
  );
}

const estilos = estilosPorTema(() => ({
  // El código, angosto; el número, el resto. Con letra grande o un teléfono angosto, el número baja entero.
  telefono: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, alignItems: 'flex-start' },
  codigo: { width: 104 },
  numero: { flexGrow: 1, flexBasis: 170 },
}));
