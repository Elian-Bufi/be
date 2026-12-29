/**
 * «¿Cómo fue tu semana?» en Inicio (DL-261): cuatro toques, una vez por semana. Lo enciende el profesional y elige el día.
 *
 * - **Aparece solo si hay algo para responder o para corregir.** Sin chequeo, en Inicio no hay nada: ni un lugar vacío ni un
 *   error.
 * - **No insiste.** No tiene número, ni ámbar, ni cuenta de semanas; una semana sin responder no se menciona.
 * - **Nada viene elegido** y antes de enviar se dice quiénes lo leen.
 * - **Cerrar no borra:** lo que se tocó queda hasta enviarlo o salir de Inicio.
 */
import { COPY_CHEQUEO as C, LO_QUE_MAS_COSTO, NIVELES_DEL_CHEQUEO, PREGUNTAS_DEL_CHEQUEO, TOPE_DEL_MENSAJE_DEL_CHEQUEO, type ChequeoRespondido, type LoQueMasCosto, type MiChequeo, type NivelDelChequeo, type PreguntaDelChequeo } from '@be/domain';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { api } from '../../api';
import { useSePierdeAlRecargar } from '../../cambios-sin-guardar';
import { useClaveDeIntento } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import { estadoParaElLector } from '../../para-el-lector';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Fichas } from '../formularios/controles';
import { Hoja } from '../hoja';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { hayCambiosEnElChequeo, lasAnteriores, laSemanaDe, datosDelChequeo, lineaDeLoQueFalta, loElegidoDe, loQueSeManda, type LoElegido } from './chequeo';
import type { AlPerderLaSesion } from './sesion';

const CAMBIO_LA_SEMANA = 'Llegó el chequeo de otra semana mientras respondías. Lo que tocaste sigue acá: revisalo y enviá.';
const SIN_CONEXION = 'Sin conexión: no pudimos confirmar que se haya enviado. Lo que tocaste sigue acá.';
const NO_SE_ENVIO = 'No se envió. Lo que tocaste sigue acá: probá de nuevo.';

export function ChequeoSemanal({ token, hoy, sesionPerdida }: { readonly token: string; readonly hoy: string; readonly sesionPerdida: AlPerderLaSesion }) {
  const { r, cargar } = useLecturaRecordada(token, `inicio-chequeo-semanal:${hoy}`, useCallback(() => api.miChequeoSemanal(token), [token]), sesionPerdida);
  const [abierta, setAbierta] = useState<'responder' | 'anteriores' | null>(null);
  const datos: MiChequeo | null = r?.ok ? r.datos.data : null;
  if (!datos?.current) return null;
  const { date, answer, professionals } = datos.current;
  const anteriores = lasAnteriores(datos);
  return (
    <Seccion titulo={answer ? undefined : C.titulo} primera={answer !== null}>
      {/* Ya mandado, un renglón: lo que contó y las otras semanas se abren desde ahí. */}
      {answer ? (
        <Renglon titulo={C.titulo} detalle={`${laSemanaDe(date)}. ${C.enviado}`} alTocar={() => setAbierta('anteriores')} />
      ) : (
        <>
          <Texto clase="nota" color="tenue">
            {`${laSemanaDe(date)}. ${C.bajada}`}
          </Texto>
          <View style={estilos.botones}>
            <Boton texto="Responder" tipo="principal" alTocar={() => setAbierta('responder')} />
            {anteriores.length > 0 ? <Boton texto="Otras semanas" alTocar={() => setAbierta('anteriores')} /> : null}
          </View>
        </>
      )}
      <HojaDelChequeo

        token={token}
        actual={datos.current}
        visible={abierta === 'responder'}
        quienes={professionals.map((p) => p.displayName)}
        sesionPerdida={sesionPerdida}
        recargar={cargar}
        alCerrar={() => setAbierta(null)}
      />
      <Hoja visible={abierta === 'anteriores'} titulo={answer ? 'Tus semanas' : 'Otras semanas'} nota="Lo que contaste, tal como lo mandaste." alCerrar={() => setAbierta(null)}>
        {answer ? (
          <View style={estilos.anterior}>
            <Texto clase="nombre">{laSemanaDe(date)}</Texto>
            <LoQueContaste respuesta={answer} />
            {answer.message ? <Texto clase="nota">«{answer.message}»</Texto> : null}
            <Boton texto={C.cambiar} alTocar={() => setAbierta('responder')} />
          </View>
        ) : null}
        {anteriores.map((h) => (
          <View key={h.date} style={estilos.anterior}>
            <Texto clase="nombre">{laSemanaDe(h.date)}</Texto>
            <LoQueContaste respuesta={h.answer} />
            {h.answer.message ? <Texto clase="nota">«{h.answer.message}»</Texto> : null}
          </View>
        ))}
      </Hoja>
    </Seccion>
  );
}

/** Lo que mandó, dato por dato: su nombre arriba y la palabra que tocó. */
function LoQueContaste({ respuesta }: { readonly respuesta: ChequeoRespondido }) {
  return (
    <View style={estilos.datos}>
      {datosDelChequeo(respuesta).map(([nombre, valor]) => (
        <View key={nombre} style={estilos.dato} accessible accessibilityLabel={`${nombre}: ${valor}`}>
          <Texto clase="nota" color="tenue">
            {nombre}
          </Texto>
          <Texto clase="nombre">{valor}</Texto>
        </View>
      ))}
    </View>
  );
}

function HojaDelChequeo({
  token,
  actual,
  visible,
  quienes,
  sesionPerdida,
  recargar,
  alCerrar,
}: {
  readonly token: string;
  readonly actual: NonNullable<MiChequeo['current']>;
  readonly visible: boolean;
  readonly quienes: readonly string[];
  readonly sesionPerdida: AlPerderLaSesion;
  readonly recargar: () => Promise<void>;
  readonly alCerrar: () => void;
}) {
  const [elegido, setElegido] = useState<LoElegido>(() => loElegidoDe(actual.answer));
  const [conMensaje, setConMensaje] = useState(Boolean(actual.answer?.message));
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const enCurso = useRef(false);
  const clave = useClaveDeIntento();
  // Otra semana, u otra respuesta mandada desde otro lado: se empieza de lo que hay. Si llegó mientras respondía, queda lo suyo.
  const conservar = useRef(false);
  const cual = `${actual.date}|${actual.answer?.answeredAt ?? ''}`;
  const visto = useRef(cual);
  useEffect(() => {
    if (visto.current === cual) return;
    visto.current = cual;
    if (conservar.current) {
      conservar.current = false;
      return;
    }
    setElegido(loElegidoDe(actual.answer));
    setConMensaje(Boolean(actual.answer?.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cual]);
  const cambio = hayCambiosEnElChequeo(actual.answer, elegido);
  useSePierdeAlRecargar(visible && cambio);

  const elegir = (que: Partial<LoElegido>) => {
    clave.descartar();
    setAviso(null);
    setElegido((e) => ({ ...e, ...que }));
  };
  const cuerpo = loQueSeManda(actual.date, elegido);

  const enviar = async () => {
    if (!cuerpo || enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setAviso(null);
    const r = await api.responderChequeoSemanal(token, cuerpo, clave.actual());
    clave.registrar(r);
    enCurso.current = false;
    setEnviando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      AccessibilityInfo.announceForAccessibility(C.enviado);
      alCerrar();
      await recargar();
      return;
    }
    const otraSemana = r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT';
    setAviso(otraSemana ? CAMBIO_LA_SEMANA : r.tipo === 'RED' ? SIN_CONEXION : NO_SE_ENVIO);
    if (otraSemana) {
      conservar.current = true;
      await recargar();
    }
  };

  return (
    <Hoja
      visible={visible}
      titulo={C.titulo}
      nota={laSemanaDe(actual.date)}
      alCerrar={() => (enviando ? undefined : alCerrar())}
      pie={
        <View style={estilos.pie}>
          <Texto clase="nota" color="tenue">
            {lineaDeLoQueFalta(elegido) ?? C.loLeen(quienes)}
          </Texto>
          <Boton texto={enviando ? 'Enviando…' : C.enviar} tipo="principal" alto="grande" ocupado={enviando} deshabilitado={!cuerpo || !cambio} alTocar={() => void enviar()} />
        </View>
      }
    >
      {aviso ? <Aviso titulo={aviso} icono="aviso" /> : null}
      {PREGUNTAS_DEL_CHEQUEO.map((p) => (
        <Pregunta key={p} titulo={C.pregunta[p]}>
          <TresNiveles pregunta={p} elegido={elegido[p]} alTocar={(n) => elegir({ [p]: n })} />
        </Pregunta>
      ))}
      <Pregunta titulo={C.pregunta.hardest}>
        <Fichas
          nombre={C.pregunta.hardest}
          rol="radio"
          opciones={LO_QUE_MAS_COSTO.map((c) => ({ codigo: c, texto: C.costo[c], elegida: elegido.hardest === c }))}
          alTocar={(c) => elegir({ hardest: c as LoQueMasCosto })}
        />
      </Pregunta>
      {conMensaje ? (
        <Campo
          etiqueta={`${C.mensaje} (${C.mensajeOpcional.toLocaleLowerCase('es-AR')})`}
          value={elegido.mensaje}
          onChangeText={(mensaje) => elegir({ mensaje })}
          multiline
          maxLength={TOPE_DEL_MENSAJE_DEL_CHEQUEO}
          placeholder="Qué pasó, qué te ayudó, qué cambiarías…"
          autoFocus={!actual.answer?.message}
          editable={!enviando}
        />
      ) : (
        <Boton texto={C.mensaje} icono="texto" alTocar={() => setConMensaje(true)} />
      )}
    </Hoja>
  );
}

function Pregunta({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <View style={estilos.pregunta}>
      <Texto clase="nombre" accessibilityRole="header">
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

/** Tres botones del mismo ancho, de menos a más: «Mal», «Regular», «Bien». */
function TresNiveles({ pregunta, elegido, alTocar }: { readonly pregunta: PreguntaDelChequeo; readonly elegido: NivelDelChequeo | null; readonly alTocar: (n: NivelDelChequeo) => void }) {
  return (
    <View style={estilos.tres} accessibilityRole="radiogroup" accessibilityLabel={C.pregunta[pregunta]}>
      {NIVELES_DEL_CHEQUEO.map((n) => (
        <Pressable
          key={n}
          accessibilityRole="radio"
          {...estadoParaElLector({ checked: elegido === n })}
          accessibilityLabel={`${C.pregunta[pregunta]}: ${C.nivel[pregunta][n]}`}
          onPress={() => alTocar(n)}
          style={({ pressed }) => [estilos.nivel, elegido === n && estilos.nivelElegido, pressed && estilos.apretado]}
        >
          <Texto clase="botonChico" color={elegido === n ? 'fondo' : 'tinta'}>
            {C.nivel[pregunta][n]}
          </Texto>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  datos: { flexDirection: 'row', flexWrap: 'wrap', columnGap: ESPACIO.normal * 1.5, rowGap: ESPACIO.chico },
  dato: { gap: 2 },
  pie: { gap: ESPACIO.chico },
  pregunta: { gap: ESPACIO.chico },
  tres: { flexDirection: 'row', gap: ESPACIO.chico },
  nivel: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: Math.max(TOQUE, 52), alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: RADIO.control, borderWidth: 1.5, borderColor: K.bordeBoton },
  nivelElegido: { backgroundColor: K.tinta, borderColor: K.tinta },
  apretado: { opacity: 0.6 },
  anterior: { gap: 4, paddingBottom: ESPACIO.medio, borderBottomWidth: 1, borderBottomColor: K.linea },
}));
