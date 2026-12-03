/**
 * APK · Cuenta › Mis datos · «Datos para tus profesionales» (DL-208, pedido de Dirección del 2026-12-02: «la persona solo
 * toca la aplicación; esa es su herramienta»).
 * - **Sexo para los cálculos:** Femenino · Masculino · Prefiero no decirlo, con su para qué. Nace sin ninguno elegido si la
 *   persona nunca contestó; una vez contestado no vuelve a «sin contestar» (para no decirlo está la tercera opción).
 * - **Teléfono celular:** el código de país (+54 por omisión) y el número como se escribe acá, con el código de área y sin
 *   el 0 ni el 15; la APK le agrega el 9 del celular (`telefonoDesdeLoEscrito`). Vaciar el número y guardar lo quita.
 * - **Sin fricción:** ninguno es obligatorio, y se guardan juntos con un solo «Guardar» (API-ACC-10), que solo se habilita
 *   si algo cambió (contra lo que se cargó en los campos: un teléfono de otro país, sin tocarlo, no lo habilita). Cada
 *   guardado es una versión nueva del perfil que copia lo demás (el nombre sigue); el perfil leído y su versión son los
 *   mismos que usa «Tu nombre» (`src/perfil-propio-compartido.ts`).
 * El título no es «Tus datos»: así se llama la pantalla de los derechos (descargar, pedir), en Perfil.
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
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Cargando, ErrorConReintento } from '../estados';
import type { CargaDelPerfil, PerfilCompartido } from '../perfil-propio-compartido';
import { Aviso, Boton, Campo, CampoSiONo, Parrafo, Seccion, estilosPorTema } from '../ui';

/** El perfil propio que comparten las secciones de Mis datos (`src/perfil-propio-compartido.ts`). */
export function usePerfilCompartido(perfil: PerfilCompartido): CargaDelPerfil {
  return useSyncExternalStore(perfil.suscribir, perfil.leer, perfil.leer);
}

/** El código de país como se muestra en su campo: con el «+». */
const conMas = (codigo: string): string => (codigo ? `+${codigo}` : '');

/**
 * `perfilCompartido`: el perfil que lee la pantalla, el mismo que usa «Tu nombre». Guardar en una sección deja la versión
 * nueva para la otra: guardar el nombre y después el teléfono no da 409.
 */
export function SeccionDeDatosDelPerfil({
  token,
  sesionPerdida,
  perfilCompartido,
}: {
  token: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  perfilCompartido: PerfilCompartido;
}) {
  const perfil = usePerfilCompartido(perfilCompartido);
  const [sexo, setSexo] = useState<SexoParaLosCalculos | null>(null);
  const [codigo, setCodigo] = useState('');
  const [numero, setNumero] = useState('');
  const [errorDelTelefono, setErrorDelTelefono] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);

  // El sexo y el teléfono que muestran los campos. Si el perfil cambia solo de versión (se guardó el nombre), lo elegido y
  // lo escrito quedan como están.
  const mostrados = useRef<string | null>(null);
  const mostrar = useCallback((datos: PerfilPropio) => {
    mostrados.current = JSON.stringify([datos.sex ?? null, datos.phone ?? null]);
    setSexo(datos.sex ?? null);
    const campos = camposDelTelefono(datos.phone);
    setCodigo(conMas(campos.codigoDePais));
    setNumero(campos.numero);
    setErrorDelTelefono(null);
  }, []);

  const leido = perfil.tipo === 'listo' ? perfil.datos : null;
  const deLoLeido = leido ? JSON.stringify([leido.sex ?? null, leido.phone ?? null]) : null;
  useEffect(() => {
    if (leido && deLoLeido !== mostrados.current) mostrar(leido);
    // Solo cuando cambia el sexo o el teléfono leídos: una versión nueva por el nombre no pisa lo elegido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deLoLeido, mostrar]);

  const recargar = useCallback(() => void perfilCompartido.cargar(), [perfilCompartido]);

  if (perfil.tipo !== 'listo') {
    return (
      <Seccion titulo={C.titulo}>
        {perfil.tipo === 'cargando' ? <Cargando forma="renglones" /> : <ErrorConReintento sinConexion={perfil.sinConexion} onReintentar={recargar} />}
      </Seccion>
    );
  }

  const guardado = perfil.datos;
  const sinNumero = numero.trim() === '';
  const cambiaElSexo = sexo !== null && sexo !== (guardado.sex ?? null);
  // Contra lo que se cargó en los campos, no contra la normalización: sin tocarlos, no hay nada que guardar.
  const telefono = cambioDelTelefono(guardado.phone, codigo, numero);
  const hayCambios = cambiaElSexo || telefono.cambia;

  async function guardar() {
    if (guardando || !hayCambios) return;
    if (telefono.cambia && 'problema' in telefono) {
      setErrorDelTelefono(C.problemaDelTelefono[telefono.problema]);
      return;
    }
    setGuardando(true);
    setAviso(null);
    setErrorDelTelefono(null);
    // La versión del perfil compartido: la última, aunque la haya dejado «Tu nombre».
    const r = await api.guardarDatosDelPerfilPropio(token, {
      expectedVersion: guardado.version,
      changes: { ...(cambiaElSexo && sexo ? { sex: sexo } : {}), ...(telefono.cambia && 'telefono' in telefono ? { phone: telefono.telefono } : {}) },
    });
    setGuardando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      perfilCompartido.adoptar(r.datos.data);
      mostrar(r.datos.data);
      setAviso({ tipo: 'exito', texto: C.guardado });
      return;
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      // Sin reintentar a ciegas (09:255-257): se muestra lo último y la persona vuelve a guardar.
      setAviso({ tipo: 'error', texto: C.cambioEnOtroLugar });
      void perfilCompartido.cargar().then((datos) => {
        if (datos) mostrar(datos);
      });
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
