/**
 * El texto que se acepta al compartir algo, por capas (DL-246): la frase que dice que al tocar el botón se acepta, a la
 * vista, y el texto entero a un toque, con su versión, desde cuándo rige y su huella. Lo que hace falta para decidir nunca
 * queda adentro: lo pone la hoja, arriba.
 */
import { COPY_COMPARTIR as C } from '@be/domain';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { TextoDeLaPropuesta } from '../../compartir-en-el-telefono';
import { accesibilidadDelDesplegable } from '../../desplegable';
import { dia } from '../../formato';
import { Icono } from '../icono';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';

export function TextoLegal({ texto, titulo = C.confirmarDar.leerCompleto }: { readonly texto: TextoDeLaPropuesta; /** Lo que dice la fila: con varios textos, el nombre de cada uno. */ readonly titulo?: string }) {
  const [abierto, setAbierto] = useState(false);
  const [encabezado = '', ...parrafos] = texto.text.split('\n\n');
  return (
    <View style={estilos.caja}>
      <Pressable {...accesibilidadDelDesplegable(abierto, titulo)} onPress={() => setAbierto((a) => !a)} style={({ pressed }) => [estilos.cabeza, pressed && estilos.apretada]}>
        <Icono nombre="texto" tamano={20} color="tenue" />
        <Texto clase="notaFuerte" style={estilos.titulo}>
          {titulo}
        </Texto>
        <Icono nombre={abierto ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
      </Pressable>
      {abierto ? (
        <View style={estilos.adentro}>
          <Texto clase="nombre" accessibilityRole="header">
            {encabezado}
          </Texto>
          {parrafos.map((p, i) => (
            <Texto key={i} clase="nota">
              {p}
            </Texto>
          ))}
          <Texto clase="nota" color="tenue" selectable>
            {`Versión ${texto.id}, vigente desde el ${dia(texto.effectiveFrom)}. Huella SHA-256: ${texto.textHash}`}
          </Texto>
        </View>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  caja: { borderRadius: RADIO.control, borderWidth: 1, borderColor: K.bordeBoton, overflow: 'hidden' },
  cabeza: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, paddingHorizontal: ESPACIO.medio, paddingVertical: ESPACIO.chico },
  titulo: { flex: 1 },
  apretada: { opacity: 0.6 },
  adentro: { gap: ESPACIO.chico, paddingHorizontal: ESPACIO.medio, paddingBottom: ESPACIO.medio },
}));
