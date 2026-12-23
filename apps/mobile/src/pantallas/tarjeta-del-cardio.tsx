/**
 * DL-223 · La tarjeta del cardio en la sesión en curso: lo indicado por el plan y el cronómetro con «Empezar», «Pausa» y
 * «Terminar». Reemplaza la tabla de series en un ejercicio de cardio (DL-199). La dibuja `PantallaDeSesion`
 * (entrenamiento.tsx), que tiene el estado y registra la serie; la lógica está en `cronometro-del-cardio.ts`.
 *
 * - **En vivo:** sin empezar, solo lo indicado y «Empezar» (no hay «00:00»: lo que falta no es un cero). Corriendo, el
 *   tiempo grande, «Pausa» y «Terminar»; en pausa, «Seguir» y «Terminar». El redibujo de cada segundo no mide nada: el
 *   tiempo sale de la hora de inicio, así que sigue bien con la pantalla apagada o la app atrás.
 * - **Otro día** (el pasado no se cronometra), o con «Escribir cuánto duró»: el campo de la duración y «Registrar».
 * - **Registrado:** lo indicado, el tiempo registrado y «Deshacer» mientras la sesión no se confirmó.
 * - **Lectores de pantalla:** el tiempo se lee por minuto, no por segundo; se anuncian el inicio, la pausa y el registro.
 */
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSePierdeAlRecargar } from '../cambios-sin-guardar';
import { relojDelCardio, TEXTOS_DEL_CARDIO, transcurridoDelCardio, type CronometroDelCardio } from '../cronometro-del-cardio';
import { IconoDeCronometro } from '../iconos-de-entrenamiento';
import { textoDeTiempo } from '../series-de-la-sesion';
import { Aviso, Boton, Campo, COLOR, estilosPorTema, Parrafo, Superficie } from '../ui';
import { duracionParaLeer } from './sesion-enfocada';

const T = TEXTOS_DEL_CARDIO;

export function TarjetaDelCardio({
  indicado,
  enVivo,
  cronometro,
  registrado,
  aviso,
  ocupado,
  onEmpezar,
  onPausa,
  onSeguir,
  onTerminar,
  onRegistrarEscrito,
  onDeshacer,
}: {
  /** «30 min · 5 km · zona 2», de `cardioEnPalabras`. */
  indicado: string;
  /** Con cronómetro (hoy, en vivo); otro día se escribe. */
  enVivo: boolean;
  cronometro: CronometroDelCardio | null;
  /** La serie del cardio ya registrada, con sus segundos (`null` si se registró sin duración); `null` sin registrar. */
  registrado: { readonly segundos: number | null } | null;
  /** Lo que no se pudo hacer al terminar («Pasaron más de diez horas…»). */
  aviso: string | null;
  ocupado: boolean;
  onEmpezar: () => void;
  onPausa: () => void;
  onSeguir: () => void;
  onTerminar: () => void;
  /** Devuelve el error del campo, o `null` si se registró. */
  onRegistrarEscrito: (texto: string) => string | null;
  onDeshacer: () => void;
}) {
  const [escribiendo, setEscribiendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [, setPulso] = useState(0);
  const corriendo = cronometro?.estado === 'corriendo' && registrado === null;
  // Un redibujo por segundo mientras corre: no mide nada, el tiempo sale de la hora de inicio.
  useEffect(() => {
    if (!corriendo) return;
    const intervalo = setInterval(() => setPulso((n) => n + 1), 1000);
    return () => clearInterval(intervalo);
  }, [corriendo]);

  const ahora = Date.now();
  const aMano = !enVivo || escribiendo;
  useSePierdeAlRecargar(aMano && texto.trim() !== '');
  const registrar = () => {
    const e = onRegistrarEscrito(texto);
    setError(e);
    if (e === null) {
      setTexto('');
      setEscribiendo(false);
    }
  };

  return (
    <Superficie style={estilos.tarjeta}>
      <View style={estilos.encabezado}>
        <IconoDeCronometro color={COLOR.acento} tamano={22} />
        <Text style={estilos.titulo} accessibilityRole="header">
          {T.titulo}
        </Text>
      </View>
      <View style={estilos.fila} accessible accessibilityLabel={`${T.indicado}: ${indicado}`}>
        <Text style={estilos.rotulo}>{T.indicado}</Text>
        <Text style={estilos.valor}>{indicado}</Text>
      </View>

      {registrado ? (
        <>
          <View style={estilos.fila} accessible accessibilityLabel={`${T.registrado}: ${registrado.segundos === null ? 'sin duración' : textoDeTiempo(registrado.segundos)}`}>
            <Text style={estilos.rotulo}>{T.registrado}</Text>
            <Text style={estilos.valor}>{registrado.segundos === null ? '—' : textoDeTiempo(registrado.segundos)}</Text>
          </View>
          <Boton texto={T.deshacer} tipo="secundario" onPress={onDeshacer} deshabilitado={ocupado} />
        </>
      ) : aMano ? (
        <>
          {!enVivo ? <Parrafo tenue>{T.otroDia}</Parrafo> : null}
          <Campo
            etiqueta={T.duracion}
            ayuda={T.ayudaDeLaDuracion}
            error={error}
            value={texto}
            onChangeText={(t) => {
              setTexto(t);
              if (error) setError(null);
            }}
            keyboardType="numbers-and-punctuation"
            maxLength={8}
            placeholder="32:10"
            onSubmitEditing={registrar}
          />
          <Boton texto={T.registrar} onPress={registrar} deshabilitado={ocupado || texto.trim() === ''} />
          {enVivo ? <Boton texto={T.usarElCronometro} tipo="secundario" onPress={() => setEscribiendo(false)} /> : null}
        </>
      ) : (
        <>
          {cronometro ? (
            <View accessible accessibilityLabel={`${T.paraLeer(duracionParaLeer(transcurridoDelCardio(cronometro, ahora)))}${cronometro.estado === 'en-pausa' ? `, ${T.enPausa.toLowerCase()}` : ''}`}>
              <Text style={estilos.reloj} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                {relojDelCardio(cronometro, ahora)}
              </Text>
              {cronometro.estado === 'en-pausa' ? <Text style={estilos.enPausa}>{T.enPausa}</Text> : null}
            </View>
          ) : null}
          {aviso ? <Aviso tipo="error" titulo={aviso} /> : null}
          <View style={estilos.botones}>
            {!cronometro ? (
              <View style={estilos.boton}>
                <Boton texto={T.empezar} onPress={onEmpezar} deshabilitado={ocupado} />
              </View>
            ) : (
              <>
                <View style={estilos.boton}>
                  {cronometro.estado === 'corriendo' ? <Boton texto={T.pausa} tipo="secundario" onPress={onPausa} deshabilitado={ocupado} /> : <Boton texto={T.seguir} tipo="secundario" onPress={onSeguir} deshabilitado={ocupado} />}
                </View>
                <View style={estilos.boton}>
                  <Boton texto={T.terminar} onPress={onTerminar} deshabilitado={ocupado} />
                </View>
              </>
            )}
          </View>
          {cronometro ? <Parrafo tenue>{T.sigueContando}</Parrafo> : null}
          <Boton texto={T.loEscriboYo} tipo="secundario" onPress={() => setEscribiendo(true)} />
        </>
      )}
    </Superficie>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  tarjeta: { borderRadius: 16, borderWidth: 1, borderColor: COLOR.borde, padding: 14, marginBottom: 12, gap: 10 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 18, fontWeight: '800', color: COLOR.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 },
  rotulo: { fontSize: 15, color: COLOR.tenue },
  valor: { fontSize: 16, fontWeight: '700', color: COLOR.texto, flexShrink: 1 },
  reloj: { fontSize: 48, fontWeight: '800', color: COLOR.texto, textAlign: 'center', fontVariant: ['tabular-nums'] },
  enPausa: { fontSize: 15, color: COLOR.tenue, textAlign: 'center' },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  boton: { flexGrow: 1, flexBasis: 120 },
}));
