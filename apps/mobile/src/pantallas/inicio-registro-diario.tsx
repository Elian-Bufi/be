/**
 * Inicio · «Tu día»: el registro diario de la persona (DL-209, pedido de Dirección del 2026-12-02; propuesta de datos
 * diarios del mismo día). Pasos, peso y horas de sueño, cada uno con un toque para cargarlo; lo ya cargado se ve con su
 * valor y se corrige con el mismo toque. Nada es obligatorio ni insiste: sin datos, la celda dice «Cargar» y nada más.
 * Debajo, el enlace a «Tus últimos 14 días», donde sigue la línea de quién lo ve (DL-165 D-9). Desde la maqueta aprobada
 * del 12/12, cada dato y la nota son una fila, con la tira de 7 días al costado y sin textos que expliquen. Un componente
 * aparte, para que Inicio solo lo sume.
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
 * - **La nota para tu profesional** (DL-225, pedido de Dirección del 2026-12-04): una cuarta fila debajo de los tres datos,
 *   con un campo de varias líneas (hasta 500, con su contador), Guardar y la línea de quién la ve. La nota de hoy se ve y
 *   se corrige con el mismo toque; «Borrar la nota» la saca (una versión nueva sin ella).
 */
import {
  COPY_REGISTRO_DIARIO as C,
  CUANDO_EN_LA_APP,
  diaDelRegistroDeEjemplo,
  leerDato,
  textoDeSueno,
  textoParaEditar,
  valorDelDato,
  type DatoDelRegistroDiario,
  type DiaDelRegistro,
  type GuardarDiaDelRegistroRequest,
  type Resultado,
} from '@be/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api } from '../api';
import { useSePierdeAlRecargar } from '../cambios-sin-guardar';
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
  cambioDeLaNota,
  celdasDelDia,
  COLOR_DEL_DATO,
  contadorDeLaNota,
  COPY_DE_TU_DIA as T,
  cuerpoDelDato,
  cuerpoParaBorrarLaNota,
  despuesDeGuardar,
  diaDe,
  LARGO_DE_LA_NOTA,
  nocheDelDia,
  notaDelDia,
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
import { Boton, Campo, COLOR, estilos as ui, estilosPorTema, Parrafo } from '../ui';
import { faltaElA3, NoSePudo, SinA3, TarjetaDeInicio, Verificando, type AlPerderLaSesion } from './tarjeta-de-inicio';
import { estadoParaElLector } from '../para-el-lector';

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
  // Lo que está abierto: un dato o, con DL-225, la nota para el profesional (de a uno).
  const [abierto, setAbierto] = useState<DatoDelRegistroDiario | 'nota' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // El dato recién guardado: su celda dice «Guardado», con la tilde, unos segundos.
  const [guardado, setGuardado] = useState<DatoDelRegistroDiario | 'nota' | null>(null);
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
        abierto={abierto === 'nota' ? null : abierto}
        tiras={tiras}
        guardado={guardado === 'nota' ? null : guardado}
        enFilas
        alTocar={(dato) => {
          setGuardado(null);
          setAbierto((a) => (a === dato ? null : dato));
        }}
      />
      {/* DL-211: sin nada cargado en los últimos 14 días, debajo, cómo se ve un día cargado. Con el primer dato, se va. */}
      {!abierto && seMuestraElEjemplo(vacioDeLaLista({ tipo: 'listo', datos: datos.days }), visibles) ? <EjemploDelRegistroDiario hoy={datos.today} /> : null}
      {abierto && abierto !== 'nota' ? (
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
      {/* DL-225: la cuarta fila, la nota para tu profesional. Desde el 12/12, sin la línea de quién la ve (maqueta aprobada). */}
      <FilaDeLaNota
        dia={dia}
        abierta={abierto === 'nota'}
        guardada={guardado === 'nota'}
        enFila
        alTocar={() => {
          setGuardado(null);
          setAbierto((a) => (a === 'nota' ? null : 'nota'));
        }}
      />
      {abierto === 'nota' ? (
        <EditorDeLaNota
          key={`${datos.today}-nota`}
          token={token}
          fecha={datos.today}
          dia={dia}
          sesionPerdida={sesionPerdida}
          alTerminar={(texto) => {
            setAbierto(null);
            setAviso(texto);
            if (texto === null) setGuardado('nota');
            void cargar();
          }}
          alCancelar={() => setAbierto(null)}
        />
      ) : null}
      {aviso ? <Parrafo tenue>{aviso}</Parrafo> : null}
      {/* 12/12 (Elián): sin la línea «Lo ven los profesionales…»; quién lo ve sigue en «Tus últimos 14 días». */}
      <View style={estilos.separadorDelEnlace} />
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
  enFilas = false,
}: {
  dia: DiaDelRegistro | null;
  abierto: DatoDelRegistroDiario | null;
  alTocar: (dato: DatoDelRegistroDiario) => void;
  tiras?: Readonly<Record<DatoDelRegistroDiario, TiraDelDato>>;
  guardado?: DatoDelRegistroDiario | null;
  /** Maqueta aprobada del 12/12 («Tu día»): un dato por fila, con su tira de 7 días a la derecha. */
  enFilas?: boolean;
}) {
  if (enFilas) {
    return (
      <View>
        {celdasDelDia(dia).map((c) => {
          const color = COLOR[COLOR_DEL_DATO[c.dato]];
          const tira = tiras?.[c.dato];
          return (
            <Pressable
              key={c.dato}
              {...accesibilidadDelDesplegable(abierto === c.dato, c.paraLeer)}
              onPress={() => alTocar(c.dato)}
              style={({ pressed }) => [estilos.filaDelDato, pressed && estilos.presionada]}
            >
              <View style={[estilos.marcaDeLaFila, { backgroundColor: color }]} />
              <View style={estilos.textosDeLaFila}>
                <Text style={estilos.nombreDeLaFila}>{c.nombre}</Text>
                {c.texto === null ? <Text style={estilos.cargar}>{C.cargar}</Text> : <Text style={estilos.valor}>{c.texto}</Text>}
              </View>
              {guardado === c.dato ? (
                <View style={[estilos.guardado, estilos.alCostado]} accessible accessibilityLiveRegion="polite" accessibilityLabel={T.guardadoParaLeer(c.nombre)}>
                  <Icono nombre="tilde" tamano={15} tono="acento" />
                  <Text style={estilos.textoGuardado}>{T.guardado}</Text>
                </View>
              ) : tira ? (
                <TiraDeSieteDias tira={tira} color={color} alCostado />
              ) : null}
              <Icono nombre={abierto === c.dato ? 'abajo' : 'derecha'} tamano={18} tono="tenue" />
            </Pressable>
          );
        })}
      </View>
    );
  }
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
function TiraDeSieteDias({ tira, color, alCostado = false }: { tira: TiraDelDato; color: string; alCostado?: boolean }) {
  return (
    <View style={[estilos.tira, alCostado && estilos.alCostado]} accessible accessibilityLabel={tira.paraLeer}>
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
  useSePierdeAlRecargar(texto !== textoParaEditar(dato, actual) || horas !== inicioDelSueno.horas);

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
              {...estadoParaElLector({ disabled: horas <= 0 })}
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
              {...estadoParaElLector({ disabled: horas >= 24 })}
              style={({ pressed }) => [estilos.paso, horas >= 24 && estilos.pasoApagado, pressed && estilos.presionada]}
            >
              <Text style={estilos.signo}>+</Text>
            </Pressable>
          </View>
          {error ? <Text style={estilos.error}>{error}</Text> : null}
          <Boton texto={T.escribirlo} tipo="secundario" onPress={() => setConTeclado(true)} />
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
          {dato === 'sueno' && horas !== null ? <Boton texto={T.usarMasYMenos} tipo="secundario" onPress={() => setConTeclado(false)} /> : null}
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
      {actual !== null ? <Boton texto={C.quitar} tipo="secundario" onPress={() => void guardar(null)} deshabilitado={enviando} /> : null}
    </View>
  );
}

/**
 * DL-225 · la fila de la nota para tu profesional de un día: el nombre, la nota (hasta tres renglones, entera al abrirla) o
 * «Escribir una nota», y debajo, si va, la línea de quién la ve. Un toque abre el campo. Recién guardada, «Guardado».
 */
export function FilaDeLaNota({
  dia,
  abierta,
  alTocar,
  quienLaVe = null,
  guardada = false,
  enFila = false,
}: {
  dia: DiaDelRegistro | null;
  abierta: boolean;
  alTocar: () => void;
  quienLaVe?: string | null;
  guardada?: boolean;
  /** Maqueta aprobada del 12/12 («Tu día»): una fila más, como los datos, sin explicación debajo. */
  enFila?: boolean;
}) {
  const nota = notaDelDia(dia);
  if (enFila) {
    return (
      <Pressable {...accesibilidadDelDesplegable(abierta, C.notaParaLeer(nota))} onPress={alTocar} style={({ pressed }) => [estilos.filaDelDato, pressed && estilos.presionada]}>
        <Icono nombre="texto" tamano={18} tono="tenue" />
        <View style={estilos.textosDeLaFila}>
          <Text style={estilos.nombreDeLaFila}>{C.nota}</Text>
          {guardada ? (
            <View style={estilos.cabeza} accessible accessibilityLiveRegion="polite" accessibilityLabel={T.guardadoParaLeer(C.nota)}>
              <Icono nombre="tilde" tamano={15} tono="acento" />
              <Text style={estilos.textoGuardado}>{T.guardado}</Text>
            </View>
          ) : nota === null ? (
            <Text style={estilos.cargar}>{C.notaEscribir}</Text>
          ) : (
            <Text style={estilos.textoDeLaNota} numberOfLines={abierta ? undefined : 1}>
              {nota}
            </Text>
          )}
        </View>
        <Icono nombre={abierta ? 'abajo' : 'derecha'} tamano={18} tono="tenue" />
      </Pressable>
    );
  }
  return (
    <View style={[estilos.filaDeLaNota, abierta && estilos.celdaAbierta]}>
      <Pressable {...accesibilidadDelDesplegable(abierta, C.notaParaLeer(nota))} onPress={alTocar} style={({ pressed }) => [estilos.tocableDeLaNota, pressed && estilos.presionada]}>
        <View style={estilos.cabeza}>
          <Icono nombre="texto" tamano={15} tono="tenue" />
          <Text style={estilos.nombre}>{C.nota}</Text>
        </View>
        {nota === null ? (
          <Text style={estilos.cargar}>{C.notaEscribir}</Text>
        ) : (
          <Text style={estilos.textoDeLaNota} numberOfLines={abierta ? undefined : 3}>
            {nota}
          </Text>
        )}
      </Pressable>
      {guardada ? (
        <View style={estilos.guardado} accessible accessibilityLiveRegion="polite" accessibilityLabel={T.guardadoParaLeer(C.nota)}>
          <Icono nombre="tilde" tamano={15} tono="acento" />
          <Text style={estilos.textoGuardado}>{T.guardado}</Text>
        </View>
      ) : null}
      {quienLaVe ? <Text style={estilos.quienLaVe}>{quienLaVe}</Text> : null}
    </View>
  );
}

/**
 * DL-225 · el campo de la nota de un día: varias líneas, hasta 500 con su contador, Guardar y Cancelar; con una nota
 * guardada, también «Borrar la nota». Guardar lo mismo que está no manda nada; vaciarla la borra. Guardar es API-DIA-02
 * con los tres datos que se vieron y la versión: un 409 vuelve a leer y lo dice una vez, sin pisar nada.
 */
export function EditorDeLaNota({
  token,
  fecha,
  dia,
  sesionPerdida,
  alTerminar,
  alCancelar,
}: {
  token: string;
  fecha: string;
  dia: DiaDelRegistro | null;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** Después de guardar (o de un 409, que vuelve a leer): con el texto que se dice una vez, o `null`. */
  alTerminar: (texto: string | null) => void;
  alCancelar: () => void;
}) {
  const actual = notaDelDia(dia);
  const [texto, setTexto] = useState(actual ?? '');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const clave = useClaveDeIntento();
  const enCurso = useRef(false);
  useSePierdeAlRecargar(cambioDeLaNota(dia, texto).tipo !== 'igual');

  const mandar = async (cuerpo: GuardarDiaDelRegistroRequest) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const r = await api.guardarDiaDelRegistro(token, fecha, cuerpo, clave.actual());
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
    const cambio = cambioDeLaNota(dia, texto);
    if (cambio.tipo === 'igual') {
      alCancelar();
      return;
    }
    void mandar(cambio.cuerpo);
  };

  return (
    <View style={estilos.editor}>
      <Campo
        etiqueta={C.tituloDelCampo(C.nota, fechaCivil(fecha))}
        ayuda={C.notaPista}
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          if (error) setError(null);
          clave.descartar();
        }}
        multiline
        maxLength={LARGO_DE_LA_NOTA}
        autoFocus
        editable={!enviando}
        error={error}
        // Un cuadro de varias líneas, con el texto arriba: el estilo del campo, más alto.
        style={[ui.entrada, estilos.campoDeLaNota, error ? ui.entradaConError : null]}
      />
      <Text style={estilos.contador}>{contadorDeLaNota(texto)}</Text>
      <View style={estilos.acciones}>
        <View style={estilos.accion}>
          <Boton texto={enviando ? C.guardando : C.guardar} onPress={alGuardar} ocupado={enviando} />
        </View>
        <View style={estilos.accion}>
          <Boton texto={C.cancelar} tipo="secundario" onPress={alCancelar} deshabilitado={enviando} />
        </View>
      </View>
      {actual !== null ? <Boton texto={C.notaBorrar} tipo="secundario" onPress={() => {
            // Borrar es otro intento, con su clave: si «Guardar» quedó sin respuesta, reusar su clave con otro cuerpo
            // daba IDEMPOTENCY_KEY_REUSED y «No se guardó» (auditoría del 4/12).
            clave.descartar();
            void mandar(cuerpoParaBorrarLaNota(dia));
          }} deshabilitado={enviando} /> : null}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  // Maqueta aprobada del 12/12: en «Tu día», un dato por fila, separadas por una línea, con la tira al costado.
  filaDelDato: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLOR.borde },
  marcaDeLaFila: { width: 10, height: 10, borderRadius: 3 },
  textosDeLaFila: { flex: 1, minWidth: 0 },
  nombreDeLaFila: { fontSize: 14, lineHeight: 19, color: COLOR.tenue },
  alCostado: { width: 76, marginHorizontal: 0, marginBottom: 0, marginTop: 0 },
  separadorDelEnlace: { borderTopWidth: 1, borderTopColor: COLOR.borde },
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
  // DL-225 · la fila de la nota: el mismo borde que las celdas, a todo el ancho.
  filaDeLaNota: { marginTop: 8, borderWidth: 1, borderColor: COLOR.borde, borderRadius: 12, overflow: 'hidden' },
  tocableDeLaNota: { minHeight: 56, paddingVertical: 8, paddingHorizontal: 10, justifyContent: 'center', gap: 2 },
  textoDeLaNota: { fontSize: 15, lineHeight: 21, color: COLOR.texto },
  quienLaVe: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, marginHorizontal: 10, marginBottom: 8 },
  campoDeLaNota: { minHeight: 112, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  contador: { fontSize: 13, lineHeight: 18, color: COLOR.tenue, textAlign: 'right', marginTop: -4, marginBottom: 4, fontVariant: ['tabular-nums'] },
}));
