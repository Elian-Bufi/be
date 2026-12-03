/**
 * Inicio · «Tu día»: el registro diario de la persona (DL-209, pedido de Dirección del 2026-12-02; propuesta de datos
 * diarios del mismo día). Pasos, peso y horas de sueño, cada uno con un toque para cargarlo; lo ya cargado se ve con su
 * valor y se corrige con el mismo toque. Nada es obligatorio ni insiste: sin datos, la celda dice «Cargar» y nada más.
 * Debajo, una línea dice quién lo ve (los profesionales con los que comparte sus hábitos: la misma autorización, DL-165
 * D-9) y el enlace a «Tus últimos 14 días». Un componente aparte, para que Inicio solo lo sume.
 *
 * - **La tira de 7 días.** Debajo de cada dato, sus últimos 7 días con lo que la app ya leyó (API-DIA-01 trae 14; la API
 *   no cambia): barras para los pasos y el sueño, puntos huecos para el peso. Un día sin dato es un hueco punteado, nunca
 *   un cero, y la tira no cuenta días seguidos. Cada dato lleva el color de su métrica en el website, en los dos temas.
 * - **Al guardar**, la celda dice «Guardado», con la tilde de la familia de íconos, unos segundos en lugar de la tira, y
 *   el lector lo anuncia.
 * - **El sueño** se carga con − y + de a 15 minutos, desde lo último que se cargó, y la hoja nombra la noche («del martes 1
 *   al miércoles 2»). Si nunca se cargó, se escribe: ningún número se propone.
 * - **El peso** acepta coma o punto.
 * - La lectura es API-DIA-01, recordada con su clave (la misma que «Tus últimos 14 días»). Guardar es API-DIA-02 con el
 *   estado completo del día y la versión que se vio: un 409 vuelve a leer y lo dice una vez, sin pisar nada.
 * - Se muestra el dato, sin calificarlo: ni metas, ni rachas, ni porcentajes, ni «poco» o «bien».
 */
import { COPY_REGISTRO_DIARIO as C, CUANDO_EN_LA_APP, diaDelRegistroDeEjemplo, leerDato, textoDeSueno, textoParaEditar, valorDelDato, type DatoDelRegistroDiario, type DiaDelRegistro, type Resultado } from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../api';
import { accesibilidadDelDesplegable } from '../desplegable';
import { Ejemplo, useEjemplosVisibles } from '../ejemplo';
import { seMuestraElEjemplo, vacioDeLaLista } from '../ejemplos-en-el-telefono';
import { SinActualizar } from '../estados';
import { fechaCivil } from '../formato';
import { Icono } from '../icono';
import { useClaveDeIntento } from '../intento';
import { useLecturaRecordada } from '../lecturas';
import type { Ir } from '../navegacion';
import {
  celdasDelDia,
  COLOR_DEL_DATO,
  COPY_DE_TU_DIA as T,
  cuerpoDelDato,
  despuesDeGuardar,
  diaDe,
  lineaDeQuienLoVe,
  nocheDelDia,
  NOMBRE_DEL_DATO,
  PISTA_DEL_DATO,
  pistaDelInicioDelSueno,
  sumarAlSueno,
  suenoParaEmpezar,
  suenoParaLeer,
  TECLADO_DEL_DATO,
  tiraDelDato,
  type TiraDelDato,
} from '../registro-diario-en-el-telefono';
import { Boton, Campo, COLOR, estilosPorTema, Parrafo } from '../ui';
import { faltaElA3, NoSePudo, SinA3, TarjetaDeInicio, Verificando, type AlPerderLaSesion } from './tarjeta-de-inicio';

/** La clave de la lectura de API-DIA-01: la comparten la tarjeta y «Tus últimos 14 días». */
export const CLAVE_DEL_REGISTRO_DIARIO = 'mi-registro-diario';

/** Cuánto dura «Guardado» en la celda antes de volver la tira. */
const DURACION_DEL_GUARDADO = 3000;
/** El alto de la tira de 7 días, en dp. */
const ALTO_DE_LA_TIRA = 22;
/** El punto del peso: un círculo hueco de este diámetro. */
const PUNTO_DEL_PESO = 7;

export function useMiRegistroDiario(token: string, sesionPerdida: AlPerderLaSesion) {
  const pedir = useCallback(() => api.miRegistroDiario(token), [token]);
  return useLecturaRecordada(token, CLAVE_DEL_REGISTRO_DIARIO, pedir, sesionPerdida);
}

export function RegistroDiarioDeHoy({ token, sesionPerdida, ir }: { token: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const { r, cargar, sinActualizar } = useMiRegistroDiario(token, sesionPerdida);
  const [abierto, setAbierto] = useState<DatoDelRegistroDiario | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // El dato recién guardado: su celda dice «Guardado», con la tilde, unos segundos.
  const [guardado, setGuardado] = useState<DatoDelRegistroDiario | null>(null);
  const visibles = useEjemplosVisibles();
  useEffect(() => {
    if (!guardado) return;
    const reloj = setTimeout(() => setGuardado(null), DURACION_DEL_GUARDADO);
    return () => clearTimeout(reloj);
  }, [guardado]);

  if (!r || !r.ok) {
    let contenido;
    if (!r) contenido = <Verificando />;
    else if (faltaElA3(r)) contenido = <SinA3 texto={C.necesitaA3} ir={ir} />;
    else contenido = <NoSePudo falla={r} reintentar={() => void cargar()} />;
    return (
      <TarjetaDeInicio zona="inicio" icono="hoy" titulo={T.titulo}>
        {contenido}
      </TarjetaDeInicio>
    );
  }

  const datos = r.datos.data;
  const dia = diaDe(datos, datos.today);
  const tiras = { pasos: tiraDelDato(datos.today, datos.days, 'pasos'), peso: tiraDelDato(datos.today, datos.days, 'peso'), sueno: tiraDelDato(datos.today, datos.days, 'sueno') };
  return (
    <TarjetaDeInicio zona="inicio" icono="hoy" titulo={T.titulo}>
      <FilaDeDatos
        dia={dia}
        abierto={abierto}
        tiras={tiras}
        guardado={guardado}
        alTocar={(dato) => {
          setGuardado(null);
          setAbierto((a) => (a === dato ? null : dato));
        }}
      />
      {/* DL-211: sin nada cargado en los últimos 14 días, debajo, cómo se ve un día cargado. Con el primer dato, se va. */}
      {!abierto && seMuestraElEjemplo(vacioDeLaLista({ tipo: 'listo', datos: datos.days }), visibles) ? <EjemploDelRegistroDiario hoy={datos.today} /> : null}
      {abierto ? (
        <EditorDelDato
          key={`${datos.today}-${abierto}`}
          token={token}
          fecha={datos.today}
          dia={dia}
          dias={datos.days}
          dato={abierto}
          titulo={NOMBRE_DEL_DATO[abierto]}
          sesionPerdida={sesionPerdida}
          alTerminar={(texto) => {
            const dato = abierto;
            setAbierto(null);
            setAviso(texto);
            if (texto === null) setGuardado(dato);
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

/**
 * Los tres datos de un día lado a lado, cada uno un botón de 56 dp o más. Con letra grande, bajan uno debajo del otro.
 * En «Tu día», debajo de cada uno va su tira de 7 días (`tiras`) o, recién guardado, «Guardado» con la tilde.
 */
export function FilaDeDatos({
  dia,
  abierto,
  alTocar,
  tiras,
  guardado = null,
}: {
  dia: DiaDelRegistro | null;
  abierto: DatoDelRegistroDiario | null;
  alTocar: (dato: DatoDelRegistroDiario) => void;
  tiras?: Readonly<Record<DatoDelRegistroDiario, TiraDelDato>>;
  guardado?: DatoDelRegistroDiario | null;
}) {
  return (
    <View style={estilos.fila}>
      {celdasDelDia(dia).map((c) => {
        const color = COLOR[COLOR_DEL_DATO[c.dato]];
        const tira = tiras?.[c.dato];
        return (
          <View key={c.dato} style={[estilos.celda, abierto === c.dato && estilos.celdaAbierta]}>
            <Pressable {...accesibilidadDelDesplegable(abierto === c.dato, c.paraLeer)} onPress={() => alTocar(c.dato)} style={({ pressed }) => [estilos.tocable, pressed && estilos.presionada]}>
              <View style={estilos.cabeza}>
                {/* La marca del dato, en el color de su métrica: el mismo de su tira y de los gráficos del website. */}
                <View style={[estilos.marca, { backgroundColor: color }]} />
                <Text style={estilos.nombre}>{c.nombre}</Text>
              </View>
              {c.texto === null ? <Text style={estilos.cargar}>{C.cargar}</Text> : <Text style={estilos.valor}>{c.texto}</Text>}
            </Pressable>
            {guardado === c.dato ? (
              <View style={estilos.guardado} accessible accessibilityLiveRegion="polite" accessibilityLabel={T.guardadoParaLeer(c.nombre)}>
                <Icono nombre="tilde" tamano={15} tono="acento" />
                <Text style={estilos.textoGuardado}>{T.guardado}</Text>
              </View>
            ) : tira ? (
              <TiraDeSieteDias tira={tira} color={color} />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Los últimos 7 días de un dato, del más viejo a hoy: una barra desde la base (pasos, sueño) o un punto hueco (peso). Un
 * día sin dato es una casilla punteada en la base, nunca una barra en cero; un cero cargado es una raya llena. TalkBack la
 * lee entera, un día por vez: «Pasos, martes 1: sin dato».
 */
function TiraDeSieteDias({ tira, color }: { tira: TiraDelDato; color: string }) {
  return (
    <View style={estilos.tira} accessible accessibilityLabel={tira.paraLeer}>
      {tira.dias.map((d) => (
        <View key={d.fecha} style={estilos.diaDeLaTira}>
          {d.altura === null ? (
            <View style={estilos.hueco} />
          ) : tira.forma === 'barra' ? (
            <View style={[estilos.barra, { height: Math.max(2, Math.round(d.altura * ALTO_DE_LA_TIRA)), backgroundColor: color }]} />
          ) : (
            <View style={[estilos.punto, { borderColor: color, marginBottom: Math.round(d.altura * (ALTO_DE_LA_TIRA - PUNTO_DEL_PESO)) }]} />
          )}
        </View>
      ))}
    </View>
  );
}

/**
 * La hoja de carga de un dato de un día. Los pasos y el peso, con el teclado numérico (el peso, con coma o punto). El
 * sueño, con − y + de a 15 minutos desde lo último que se cargó, y la noche dicha en palabras; «Escribirlo» pasa al
 * teclado. Con un valor, también «Quitar el dato» (una versión nueva sin él: nada se borra). Lo escrito que no se puede
 * leer se dice debajo del campo, sin mandarlo.
 */
export function EditorDelDato({
  token,
  fecha,
  dia,
  dias = [],
  dato,
  titulo,
  sesionPerdida,
  alTerminar,
  alCancelar,
}: {
  token: string;
  fecha: string;
  dia: DiaDelRegistro | null;
  /** Lo que la app ya leyó (14 días): de ahí sale la última noche cargada, donde arrancan − y +. */
  dias?: readonly DiaDelRegistro[];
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
  // El sueño, de a 15 minutos: desde lo cargado para esa noche o desde la última cargada. Si nunca se cargó, el teclado.
  const [inicioDelSueno] = useState(() => suenoParaEmpezar(fecha, dia ? [dia, ...dias.filter((d) => d.date !== dia.date)] : dias));
  const [horas, setHoras] = useState<number | null>(inicioDelSueno.horas);
  const [conTeclado, setConTeclado] = useState(dato !== 'sueno' || inicioDelSueno.horas === null);
  const noche = dato === 'sueno' ? nocheDelDia(fecha) : null;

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
    if (!conTeclado && horas !== null) {
      void guardar(horas);
      return;
    }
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

  const cambiarElSueno = (sentido: 1 | -1) => {
    if (horas === null) return;
    setHoras(sumarAlSueno(horas, sentido));
    clave.descartar();
  };

  return (
    <View style={estilos.editor}>
      {!conTeclado && horas !== null && noche !== null ? (
        <View>
          <Text style={estilos.tituloDeLaHoja} accessibilityRole="header">
            {C.tituloDelCampo(titulo, fechaCivil(fecha))}
          </Text>
          <Text style={estilos.ayudaDeLaHoja}>{T.laNoche(noche)}</Text>
          <View style={estilos.pasos}>
            <Pressable
              onPress={() => cambiarElSueno(-1)}
              disabled={horas <= 0}
              accessibilityRole="button"
              accessibilityLabel={T.menos}
              accessibilityState={{ disabled: horas <= 0 }}
              style={({ pressed }) => [estilos.paso, horas <= 0 && estilos.pasoApagado, pressed && estilos.presionada]}
            >
              <Text style={estilos.signo}>−</Text>
            </Pressable>
            {/* Las horas, ajustables también con los gestos del lector (deslizar arriba o abajo: de a 15 minutos). */}
            <View
              style={estilos.horas}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`${titulo}, la noche ${noche}`}
              accessibilityValue={{ text: suenoParaLeer(horas) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => cambiarElSueno(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
              accessibilityLiveRegion="polite"
            >
              <Text style={estilos.cifraDelSueno}>{textoDeSueno(horas)}</Text>
              {pistaDelInicioDelSueno(inicioDelSueno) ? <Text style={estilos.ayudaDeLaHoja}>{pistaDelInicioDelSueno(inicioDelSueno)}</Text> : null}
            </View>
            <Pressable
              onPress={() => cambiarElSueno(1)}
              disabled={horas >= 24}
              accessibilityRole="button"
              accessibilityLabel={T.mas}
              accessibilityState={{ disabled: horas >= 24 }}
              style={({ pressed }) => [estilos.paso, horas >= 24 && estilos.pasoApagado, pressed && estilos.presionada]}
            >
              <Text style={estilos.signo}>+</Text>
            </Pressable>
          </View>
          {error ? <Text style={estilos.error}>{error}</Text> : null}
          <Boton texto={T.escribirlo} tipo="enlace" onPress={() => setConTeclado(true)} />
        </View>
      ) : (
        <>
          <Campo
            etiqueta={C.tituloDelCampo(titulo, fechaCivil(fecha))}
            ayuda={noche !== null ? `${T.laNoche(noche)} ${PISTA_DEL_DATO[dato]}` : PISTA_DEL_DATO[dato]}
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
          {dato === 'sueno' && horas !== null ? <Boton texto={T.usarMasYMenos} tipo="enlace" onPress={() => setConTeclado(false)} /> : null}
        </>
      )}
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
  celda: { flexGrow: 1, flexBasis: 92, borderWidth: 1, borderColor: COLOR.borde, borderRadius: 12, overflow: 'hidden' },
  celdaAbierta: { borderColor: COLOR.azul },
  // El botón de la celda: 56 dp o más, más que los 48 de la regla.
  tocable: { minHeight: 56, paddingTop: 8, paddingBottom: 4, paddingHorizontal: 10, justifyContent: 'center' },
  presionada: { opacity: 0.7 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  marca: { width: 8, height: 8, borderRadius: 2 },
  nombre: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  valor: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  cargar: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: COLOR.acento },
  tira: { flexDirection: 'row', gap: 3, height: ALTO_DE_LA_TIRA, marginHorizontal: 10, marginBottom: 8, marginTop: 2 },
  diaDeLaTira: { flex: 1, height: ALTO_DE_LA_TIRA, justifyContent: 'flex-end', alignItems: 'center' },
  barra: { alignSelf: 'stretch', borderRadius: 2 },
  // El hueco: una casilla punteada en la base, en el tenue (más de 3:1 sobre la tarjeta).
  hueco: { alignSelf: 'stretch', height: 7, borderWidth: 1, borderStyle: 'dashed', borderColor: COLOR.tenue, borderRadius: 2 },
  punto: { width: PUNTO_DEL_PESO, height: PUNTO_DEL_PESO, borderRadius: PUNTO_DEL_PESO / 2, borderWidth: 1.6 },
  guardado: { flexDirection: 'row', alignItems: 'center', gap: 4, height: ALTO_DE_LA_TIRA, marginHorizontal: 10, marginBottom: 8, marginTop: 2 },
  textoGuardado: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: COLOR.acento },
  quienLoVe: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginTop: 10 },
  editor: { marginTop: 10 },
  tituloDeLaHoja: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: COLOR.texto },
  ayudaDeLaHoja: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginTop: 2 },
  pasos: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  paso: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: COLOR.bordeControl, alignItems: 'center', justifyContent: 'center' },
  pasoApagado: { opacity: 0.4 },
  signo: { fontSize: 24, lineHeight: 28, fontWeight: '700', color: COLOR.acento },
  horas: { flex: 1, alignItems: 'center' },
  cifraDelSueno: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  error: { fontSize: 14, lineHeight: 20, color: COLOR.error, marginTop: 6 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  accion: { flexGrow: 1, flexBasis: 140 },
}));
