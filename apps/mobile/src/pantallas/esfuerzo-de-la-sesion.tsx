/**
 * DL-198 (WP-EDITOR-ENTRENAMIENTO-TANDA-2, ET2-07 a ET2-09) · «¿Qué tan duro fue el entrenamiento, en general?», en la
 * pantalla de la sesión ya registrada, arriba de la nota para tu profe. Aparece solo si el plan lo pide (API-SER-02 trae
 * `askSessionEffort`), y solo la primera vez: llega con la ruta que abre «Finalizar», no desde «Tu historial».
 * - **Once opciones, del 0 al 10,** como chips de 48 dp con solo el número, en dos filas (0-5 y 6-10); elegida una,
 *   debajo una sola línea con su palabra («7 · Muy duro»). DL-214 (crítica E13 de la 0.33): antes eran once botones de
 *   64 dp en tres filas con la palabra debajo, y abrumaba. Cada una es un `radio`: TalkBack dice el número, la palabra y
 *   si está elegida. Sin colores de juicio: la elegida va con el color de lo que se toca, como cualquier opción de la app.
 * - **Los minutos,** con los del cronómetro de la sesión (sin pausas), plegados en una línea («Duración: 52 min, del
 *   cronómetro · Cambiar»); «Cambiar» o «Agregar» muestran el campo. Editables y opcionales.
 * - **«Guardar» y «Ahora no»** (enlace). Se manda aparte (API-ESF-01) con su clave de idempotencia: si no hay respuesta,
 *   «Reintentar» usa la misma. Si falla, la sesión sigue registrada. «Ahora no» la saca de la pantalla, sin mandar nada.
 * Las reglas (el cuerpo con los minutos y su origen, qué pasa con cada respuesta) están en `esfuerzo-de-la-sesion.ts`.
 */
import type { Resultado } from '@be/domain';
import { useState, type ComponentType } from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import { api } from '../api';
import { useSePierdeAlRecargar } from '../cambios-sin-guardar';
import type { EsfuerzoParaDibujar } from '../dibujo-de-la-sesion';
import { cuerpoDelEsfuerzo, etiquetaDelPunto, filasDeLaEscala, lineaDeLaDuracion, lineaDeLaElegida, minutosIniciales, POR_FILA, TEXTO_DEL_MOTIVO_DEL_ESFUERZO, TEXTOS_DEL_ESFUERZO as T, trasGuardarElEsfuerzo, type MotivoDelEsfuerzo } from '../esfuerzo-de-la-sesion';
import { useClaveDeIntento } from '../intento';
import { Aviso, Boton, Campo, estilosPorTema, Parrafo, Seccion } from '../ui';
import { useSuperficieDeControl } from '../vidrio';
import { estadoParaElLector } from '../para-el-lector';

type Estado =
  | { readonly tipo: 'preguntando' }
  | { readonly tipo: 'guardando' }
  | { readonly tipo: 'guardado'; readonly valor: number | null }
  | { readonly tipo: 'salteado' }
  | { readonly tipo: 'no-se-guardo'; readonly motivo: MotivoDelEsfuerzo; readonly reintentable: boolean };

export function EsfuerzoDeLaSesion({
  token,
  executionId,
  delCronometro,
  sesionPerdida,
  Dibujo,
}: {
  token: string;
  executionId: string;
  /** Los minutos del cronómetro de la sesión, sin pausas; `null` si no hubo cronómetro. */
  delCronometro: number | null;
  sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** La versión nueva de la app dibuja lo mismo con sus piezas; sin esto, se dibuja como siempre. */
  Dibujo?: ComponentType<EsfuerzoParaDibujar>;
}) {
  const [valor, setValor] = useState<number | null>(null);
  const [minutos, setMinutos] = useState(() => minutosIniciales(delCronometro));
  const [estado, setEstado] = useState<Estado>({ tipo: 'preguntando' });
  const [minutosConError, setMinutosConError] = useState(false);
  // DL-214 (E13): el campo de los minutos, plegado hasta tocar «Cambiar» o «Agregar».
  const [conCampo, setConCampo] = useState(false);
  const intento = useClaveDeIntento();
  useSePierdeAlRecargar(estado.tipo !== 'guardado' && estado.tipo !== 'salteado' && (valor !== null || minutos !== minutosIniciales(delCronometro)));

  // Cambiar algo después de un envío sin respuesta es otro pedido: otra clave (con la misma, la API lo rechazaría).
  const cambiar = (nuevo: { valor?: number; minutos?: string }) => {
    if (estado.tipo === 'no-se-guardo') {
      intento.descartar();
      setEstado({ tipo: 'preguntando' });
    }
    if (nuevo.valor !== undefined) setValor(nuevo.valor);
    if (nuevo.minutos !== undefined) {
      setMinutos(nuevo.minutos);
      setMinutosConError(false);
    }
  };

  async function guardar() {
    if (estado.tipo === 'guardando') return;
    const armado = cuerpoDelEsfuerzo({ valor, minutosEscritos: minutos, delCronometro });
    if (!armado.ok) {
      if (armado.motivo === 'minutos') setMinutosConError(true);
      return;
    }
    setEstado({ tipo: 'guardando' });
    const r = await api.registrarEsfuerzoDeLaSesion(token, executionId, armado.cuerpo, intento.actual());
    intento.registrar(r);
    if (sesionPerdida(r)) return;
    const despues = trasGuardarElEsfuerzo(r);
    if (despues.tipo === 'no-se-guardo') return setEstado(despues);
    // Con el 409 (ya estaba respondido) no se repite un número que puede ser el de otro intento.
    setEstado({ tipo: 'guardado', valor: r.ok ? r.datos.data.rating : null });
    AccessibilityInfo.announceForAccessibility(T.guardado);
  }

  if (estado.tipo === 'salteado') return null;
  if (Dibujo) {
    return (
      <Dibujo
        valor={valor}
        elegida={lineaDeLaElegida(valor)}
        minutos={minutos}
        duracion={lineaDeLaDuracion(minutos, delCronometro)}
        conCampo={conCampo || minutosConError}
        ayudaDeLosMinutos={delCronometro !== null && minutos.trim() === String(delCronometro) ? T.minutosDelCronometro(delCronometro) : T.minutosAyuda}
        errorDeLosMinutos={minutosConError ? T.minutosInvalidos : null}
        guardando={estado.tipo === 'guardando'}
        guardado={estado.tipo === 'guardado' ? { valor: estado.valor } : null}
        noSeGuardo={estado.tipo === 'no-se-guardo' ? { motivo: TEXTO_DEL_MOTIVO_DEL_ESFUERZO[estado.motivo], reintentable: estado.reintentable } : null}
        hacer={{ elegir: (v) => cambiar({ valor: v }), escribirMinutos: (v) => cambiar({ minutos: v.replace(/[^\d]/g, '') }), mostrarCampo: () => setConCampo(true), guardar: () => void guardar(), saltear: () => setEstado({ tipo: 'salteado' }) }}
      />
    );
  }
  if (estado.tipo === 'guardado') {
    return (
      <Aviso tipo="exito" titulo={T.guardado}>
        {estado.valor !== null ? <Parrafo>{T.elegido(estado.valor)}</Parrafo> : null}
      </Aviso>
    );
  }

  const guardando = estado.tipo === 'guardando';
  const sinReintento = estado.tipo === 'no-se-guardo' && !estado.reintentable;
  const elegida = lineaDeLaElegida(valor);
  const duracion = lineaDeLaDuracion(minutos, delCronometro);
  return (
    <Seccion titulo={T.pregunta} icono="reportado">
      <Parrafo tenue>{T.aclaracionCorta}</Parrafo>
      <ChipsDeLaEscala valor={valor} alElegir={(v) => cambiar({ valor: v })} deshabilitado={guardando} />
      {elegida ? <Text style={estilos.elegida}>{elegida}</Text> : null}
      {/* DL-214 (E13): los minutos plegados en una línea; «Cambiar» o «Agregar» muestran el campo de siempre. Con un error
          en los minutos el campo queda a la vista, para que el error se lea junto a lo que hay que corregir. */}
      {conCampo || minutosConError ? (
        <Campo
          etiqueta={T.minutos}
          ayuda={delCronometro !== null && minutos.trim() === String(delCronometro) ? T.minutosDelCronometro(delCronometro) : T.minutosAyuda}
          value={minutos}
          onChangeText={(v) => cambiar({ minutos: v.replace(/[^\d]/g, '') })}
          keyboardType="number-pad"
          maxLength={3}
          editable={!guardando}
          error={minutosConError ? T.minutosInvalidos : null}
          autoFocus
        />
      ) : (
        <View style={estilos.duracion}>
          <Text style={estilos.textoDeLaDuracion}>{duracion.texto}</Text>
          <Boton texto={duracion.enlace} etiqueta={duracion.enlaceParaLeer} tipo="secundario" onPress={() => setConCampo(true)} deshabilitado={guardando} />
        </View>
      )}
      {estado.tipo === 'no-se-guardo' ? (
        <Aviso tipo="error" titulo={T.noSeGuardo}>
          <Parrafo>{TEXTO_DEL_MOTIVO_DEL_ESFUERZO[estado.motivo]}</Parrafo>
        </Aviso>
      ) : null}
      <View style={estilos.acciones}>
        {sinReintento ? null : (
          <Boton
            texto={guardando ? T.guardando : estado.tipo === 'no-se-guardo' ? T.reintentar : T.guardar}
            onPress={() => void guardar()}
            ocupado={guardando}
            deshabilitado={valor === null}
          />
        )}
        <Boton texto={T.saltear} tipo="secundario" deshabilitado={guardando} onPress={() => setEstado({ tipo: 'salteado' })} />
      </View>
    </Seccion>
  );
}

/**
 * DL-214 (E13): las once opciones como chips de 48 dp con solo el número, de seis por fila (0-5 y 6-10); se leen de
 * izquierda a derecha y de arriba abajo. TalkBack dice en cada una el número y la palabra («7, Muy duro»).
 */
function ChipsDeLaEscala({ valor, alElegir, deshabilitado }: { valor: number | null; alElegir: (v: number) => void; deshabilitado: boolean }) {
  // Con el vidrio, cada opción es un control de su nivel, como los Segmentos; apagado, la superficie de siempre.
  const control = useSuperficieDeControl();
  return (
    <View style={estilos.grilla} accessibilityRole="radiogroup" accessibilityLabel={T.escala}>
      {filasDeLaEscala().map((fila) => (
        <View key={fila[0]} style={estilos.fila}>
          {fila.map((v) => {
            const elegida = v === valor;
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityLabel={etiquetaDelPunto(v)}
                {...estadoParaElLector({ checked: elegida, selected: elegida, disabled: deshabilitado })}
                onPress={() => alElegir(v)}
                disabled={deshabilitado}
                style={({ pressed }) => [estilos.punto, control, control && estilos.radioDelPunto, elegida && estilos.puntoElegido, deshabilitado && estilos.puntoDeshabilitado, pressed && estilos.presionado]}
              >
                <Text style={[estilos.numero, elegida && estilos.textoElegido]}>{v}</Text>
              </Pressable>
            );
          })}
          {/* La última fila, más corta, guarda el lugar de las que faltan: todas las opciones miden lo mismo. */}
          {Array.from({ length: POR_FILA - fila.length }, (_, i) => (
            <View key={`hueco-${i}`} style={estilos.hueco} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden />
          ))}
        </View>
      ))}
    </View>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  grilla: { gap: 8, marginVertical: 8 },
  // Cada fila reparte su ancho entre seis chips iguales (sin porcentajes: `flex`).
  fila: { flexDirection: 'row', gap: 6 },
  hueco: { flex: 1 },
  punto: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 2,
    paddingVertical: 4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLOR.bordeControl,
    backgroundColor: COLOR.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  // La receta del vidrio trae su radio: el del punto se repone encima, como en los Segmentos.
  radioDelPunto: { borderRadius: 24 },
  puntoElegido: { backgroundColor: COLOR.botonFondo, borderColor: COLOR.botonFondo },
  puntoDeshabilitado: { opacity: 0.6 },
  numero: { fontSize: 18, fontWeight: '800', color: COLOR.texto, fontVariant: ['tabular-nums'] },
  textoElegido: { color: COLOR.botonTexto },
  presionado: { opacity: 0.8 },
  elegida: { fontSize: 15, fontWeight: '700', color: COLOR.texto, marginBottom: 4 },
  duracion: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  textoDeLaDuracion: { fontSize: 15, color: COLOR.tenue },
  acciones: { gap: 4, marginTop: 4 },
}));
