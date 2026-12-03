/**
 * Inicio · «Hoy»: el registro diario de la persona (DL-209, pedido de Dirección del 2026-12-02). Pasos, peso y horas de
 * sueño, cada uno con un toque para cargarlo con el teclado numérico; lo ya cargado se ve con su valor y se corrige con
 * el mismo toque. Nada es obligatorio ni insiste: sin datos, la tarjeta dice «Cargar» y nada más. Debajo, una línea dice
 * quién lo ve (los profesionales con los que comparte sus hábitos: la misma autorización, DL-165 D-9) y el enlace a
 * «Tus últimos 14 días». Un componente aparte, para que Inicio solo lo sume.
 *
 * - La lectura es API-DIA-01, recordada con su clave (la misma que «Tus últimos 14 días»). Guardar es API-DIA-02 con el
 *   estado completo del día y la versión que se vio: un 409 vuelve a leer y lo dice una vez, sin pisar nada.
 * - Se muestra el dato, sin calificarlo: ni metas, ni rachas, ni «poco» o «bien».
 */
import { COPY_REGISTRO_DIARIO as C, CUANDO_EN_LA_APP, diaDelRegistroDeEjemplo, leerDato, textoParaEditar, valorDelDato, type DatoDelRegistroDiario, type DiaDelRegistro, type Resultado } from '@be/domain';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../api';
import { accesibilidadDelDesplegable } from '../desplegable';
import { Ejemplo, useEjemplosVisibles } from '../ejemplo';
import { seMuestraElEjemplo, vacioDeLaLista } from '../ejemplos-en-el-telefono';
import { SinActualizar } from '../estados';
import { fechaCivil } from '../formato';
import { useClaveDeIntento } from '../intento';
import { useLecturaRecordada } from '../lecturas';
import type { Ir } from '../navegacion';
import { celdasDelDia, cuerpoDelDato, despuesDeGuardar, diaDe, lineaDeQuienLoVe, NOMBRE_DEL_DATO, PISTA_DEL_DATO, TECLADO_DEL_DATO } from '../registro-diario-en-el-telefono';
import { Boton, Campo, estilosPorTema, Parrafo } from '../ui';
import { faltaElA3, NoSePudo, SinA3, TarjetaDeInicio, Verificando, type AlPerderLaSesion } from './tarjeta-de-inicio';

/** La clave de la lectura de API-DIA-01: la comparten la tarjeta y «Tus últimos 14 días». */
export const CLAVE_DEL_REGISTRO_DIARIO = 'mi-registro-diario';

export function useMiRegistroDiario(token: string, sesionPerdida: AlPerderLaSesion) {
  const pedir = useCallback(() => api.miRegistroDiario(token), [token]);
  return useLecturaRecordada(token, CLAVE_DEL_REGISTRO_DIARIO, pedir, sesionPerdida);
}

export function RegistroDiarioDeHoy({ token, sesionPerdida, ir }: { token: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const { r, cargar, sinActualizar } = useMiRegistroDiario(token, sesionPerdida);
  const [abierto, setAbierto] = useState<DatoDelRegistroDiario | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const visibles = useEjemplosVisibles();

  if (!r || !r.ok) {
    let contenido;
    if (!r) contenido = <Verificando />;
    else if (faltaElA3(r)) contenido = <SinA3 texto={C.necesitaA3} ir={ir} />;
    else contenido = <NoSePudo falla={r} reintentar={() => void cargar()} />;
    return (
      <TarjetaDeInicio zona="inicio" icono="hoy" titulo={C.hoy}>
        {contenido}
      </TarjetaDeInicio>
    );
  }

  const datos = r.datos.data;
  const dia = diaDe(datos, datos.today);
  return (
    <TarjetaDeInicio zona="inicio" icono="hoy" titulo={C.hoy}>
      <FilaDeDatos dia={dia} abierto={abierto} alTocar={(dato) => setAbierto((a) => (a === dato ? null : dato))} />
      {/* DL-211: sin nada cargado en los últimos 14 días, debajo, cómo se ve un día cargado. Con el primer dato, se va. */}
      {!abierto && seMuestraElEjemplo(vacioDeLaLista({ tipo: 'listo', datos: datos.days }), visibles) ? <EjemploDelRegistroDiario hoy={datos.today} /> : null}
      {abierto ? (
        <EditorDelDato
          key={`${datos.today}-${abierto}`}
          token={token}
          fecha={datos.today}
          dia={dia}
          dato={abierto}
          titulo={NOMBRE_DEL_DATO[abierto]}
          sesionPerdida={sesionPerdida}
          alTerminar={(texto) => {
            setAbierto(null);
            setAviso(texto);
            void cargar();
          }}
          alCancelar={() => setAbierto(null)}
        />
      ) : null}
      {aviso ? <Parrafo tenue>{aviso}</Parrafo> : null}
      <Text style={estilos.quienLoVe}>{lineaDeQuienLoVe(datos.sharing)}</Text>
      <Boton texto={C.verLosUltimosDias} tipo="enlace" icono="derecha" iconoAlFinal onPress={() => ir({ nombre: 'mi-registro-diario' })} />
      <SinActualizar visible={sinActualizar} onReintentar={() => void cargar()} />
    </TarjetaDeInicio>
  );
}

/** DL-211 · un día cargado de ejemplo, en las celdas de siempre; ninguna se toca ni abre el editor. */
function EjemploDelRegistroDiario({ hoy }: { hoy: string }) {
  return (
    <Ejemplo cuando={CUANDO_EN_LA_APP.registroDiario}>
      <FilaDeDatos dia={diaDelRegistroDeEjemplo(hoy)} abierto={null} alTocar={() => undefined} />
    </Ejemplo>
  );
}

/** Los tres datos de un día lado a lado, cada uno un botón. Con letra grande, bajan uno debajo del otro. */
export function FilaDeDatos({ dia, abierto, alTocar }: { dia: DiaDelRegistro | null; abierto: DatoDelRegistroDiario | null; alTocar: (dato: DatoDelRegistroDiario) => void }) {
  return (
    <View style={estilos.fila}>
      {celdasDelDia(dia).map((c) => (
        <Pressable
          key={c.dato}
          {...accesibilidadDelDesplegable(abierto === c.dato, c.paraLeer)}
          onPress={() => alTocar(c.dato)}
          style={({ pressed }) => [estilos.celda, abierto === c.dato && estilos.celdaAbierta, pressed && estilos.presionada]}
        >
          <Text style={estilos.nombre}>{c.nombre}</Text>
          {c.texto === null ? <Text style={estilos.cargar}>{C.cargar}</Text> : <Text style={estilos.valor}>{c.texto}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

/**
 * El campo de un dato de un día: el teclado numérico, la pista con el rango y «Guardar». Con un valor, también «Quitar el
 * dato» (una versión nueva sin él: nada se borra). Lo escrito que no se puede leer se dice debajo del campo, sin mandarlo.
 */
export function EditorDelDato({
  token,
  fecha,
  dia,
  dato,
  titulo,
  sesionPerdida,
  alTerminar,
  alCancelar,
}: {
  token: string;
  fecha: string;
  dia: DiaDelRegistro | null;
  dato: DatoDelRegistroDiario;
  titulo: string;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** Después de guardar (o de un 409, que vuelve a leer): con el texto que se dice una vez, o `null`. */
  alTerminar: (texto: string | null) => void;
  alCancelar: () => void;
}) {
  const actual = valorDelDato(dia, dato);
  const [texto, setTexto] = useState(textoParaEditar(dato, actual));
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const clave = useClaveDeIntento();
  const enCurso = useRef(false);

  const guardar = async (valor: number | null) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const r = await api.guardarDiaDelRegistro(token, fecha, cuerpoDelDato(dia, dato, valor), clave.actual());
    clave.registrar(r);
    enCurso.current = false;
    setEnviando(false);
    if (sesionPerdida(r)) return;
    const despues = despuesDeGuardar(r);
    if (despues.tipo === 'guardado') alTerminar(null);
    else if (despues.tipo === 'releer' || despues.tipo === 'sin-a3') alTerminar(despues.texto);
    else setError(despues.texto);
  };

  const alGuardar = () => {
    const leido = leerDato(dato, texto);
    if (!leido.ok) {
      setError(leido.motivo);
      return;
    }
    // Vaciar el campo de un dato cargado es quitarlo; vacío sin nada cargado, no hay nada que guardar.
    if (leido.valor === null && actual === null) {
      alCancelar();
      return;
    }
    void guardar(leido.valor);
  };

  return (
    <View style={estilos.editor}>
      <Campo
        etiqueta={C.tituloDelCampo(titulo, fechaCivil(fecha))}
        ayuda={PISTA_DEL_DATO[dato]}
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          if (error) setError(null);
          clave.descartar();
        }}
        keyboardType={TECLADO_DEL_DATO[dato]}
        autoFocus
        selectTextOnFocus
        returnKeyType="done"
        onSubmitEditing={alGuardar}
        error={error}
      />
      <View style={estilos.acciones}>
        <View style={estilos.accion}>
          <Boton texto={enviando ? C.guardando : C.guardar} onPress={alGuardar} ocupado={enviando} />
        </View>
        <View style={estilos.accion}>
          <Boton texto={C.cancelar} tipo="secundario" onPress={alCancelar} deshabilitado={enviando} />
        </View>
      </View>
      {actual !== null ? <Boton texto={C.quitar} tipo="enlace" onPress={() => void guardar(null)} deshabilitado={enviando} /> : null}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  // Sin porcentajes: cada celda crece desde un piso que entra de a tres en un teléfono angosto.
  celda: { flexGrow: 1, flexBasis: 92, minHeight: 64, borderWidth: 1, borderColor: COLOR.borde, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, justifyContent: 'center' },
  celdaAbierta: { borderColor: COLOR.azul },
  presionada: { opacity: 0.7 },
  nombre: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  valor: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  cargar: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: COLOR.azul },
  quienLoVe: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginTop: 10 },
  editor: { marginTop: 10 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  accion: { flexGrow: 1, flexBasis: 140 },
}));
