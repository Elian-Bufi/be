/**
 * La fila de arriba de la sesión: un círculo con la foto de cada ejercicio, en orden. Se toca uno para pasar a él. El que se
 * hace lleva el borde encendido; el terminado, un tilde; el que falta, el borde punteado. Con muchos ejercicios la fila se
 * desplaza y deja a la vista el que se está haciendo: la lista entera, con sus nombres, está en «Rutina».
 */
import type { Resultado } from '@be/domain';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { estadoParaElLector } from '../../para-el-lector';
import { Icono } from '../icono';
import { estilosPorTema, TOQUE } from '../tema';
import type { EstadoDelEjercicio } from './escena';
import { FotoEnElEscenario } from './foto';

export interface EjercicioEnLaFila {
  readonly prescriptionId: string;
  readonly nombre: string;
  readonly mediaId: string | null;
  readonly estado: EstadoDelEjercicio;
}

const SEPARACION = 9;
const EN_PALABRAS: Readonly<Record<EstadoDelEjercicio, string>> = { hecho: 'terminado', actual: 'es el que estás haciendo', empezado: 'empezado', falta: 'falta' };

export function FilaDeEjercicios({
  ejercicios,
  ancho,
  token,
  sesionPerdida,
  deshabilitada,
  alElegir,
}: {
  readonly ejercicios: readonly EjercicioEnLaFila[];
  readonly ancho: number;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly deshabilitada: boolean;
  readonly alElegir: (prescriptionId: string) => void;
}) {
  const fila = useRef<ScrollView>(null);
  const actual = ejercicios.findIndex((e) => e.estado === 'actual');
  const entran = ejercicios.length * (TOQUE + SEPARACION) - SEPARACION <= ancho;
  useEffect(() => {
    if (entran || actual < 0) return;
    fila.current?.scrollTo({ x: Math.max(0, actual * (TOQUE + SEPARACION) - (ancho - TOQUE) / 2), animated: true });
  }, [actual, entran, ancho]);
  if (ejercicios.length < 2) return null;
  return (
    <ScrollView ref={fila} horizontal showsHorizontalScrollIndicator={false} style={estilos.lugar} contentContainerStyle={estilos.fila} keyboardShouldPersistTaps="handled">
      {ejercicios.map((e, i) => (
        <Pressable
          key={e.prescriptionId}
          accessibilityRole="button"
          accessibilityLabel={`${i + 1} de ${ejercicios.length}: ${e.nombre}, ${EN_PALABRAS[e.estado]}`}
          {...estadoParaElLector({ selected: e.estado === 'actual', disabled: deshabilitada }, 'button')}
          disabled={deshabilitada || e.estado === 'actual'}
          onPress={() => alElegir(e.prescriptionId)}
          style={({ pressed }) => [estilos.circulo, estilos[e.estado], pressed && estilos.apretado]}
        >
          <View style={e.estado === 'falta' ? estilos.apagada : null}>
            <FotoEnElEscenario token={token} mediaId={e.mediaId} sesionPerdida={sesionPerdida} diametro={TOQUE - 8} />
          </View>
          {e.estado === 'hecho' ? (
            <View style={estilos.tilde}>
              <Icono nombre="tilde" tamano={11} color="fondo" />
            </View>
          ) : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const estilos = estilosPorTema((C) => ({
  lugar: { flexGrow: 0, flexShrink: 0 },
  // El aire de arriba y de abajo es para el tilde, que sale del círculo.
  fila: { flexGrow: 1, justifyContent: 'center', gap: SEPARACION, paddingVertical: 2, paddingHorizontal: 2 },
  circulo: { width: TOQUE, height: TOQUE, borderRadius: TOQUE / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  hecho: { borderColor: C.entrenamiento2 },
  actual: { borderColor: C.accion },
  empezado: { borderColor: C.entrenamiento3 },
  falta: { borderColor: C.lineaFuerte, borderStyle: 'dotted' },
  apagada: { opacity: 0.7 },
  tilde: { position: 'absolute', right: -3, bottom: -2, width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: C.entrenamiento2, borderWidth: 1.5, borderColor: C.fondo },
  apretado: { transform: [{ scale: 0.94 }] },
}));
