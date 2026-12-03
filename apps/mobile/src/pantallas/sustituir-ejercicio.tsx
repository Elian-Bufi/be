/**
 * «Sustituir ejercicio» (DL-151), con imágenes: DL-214, crítica E08 de la 0.33. Se busca en el catálogo el ejercicio que
 * la persona hizo en lugar del planificado y se elige tocando su fila. Es un diálogo: detrás, la sesión sigue como estaba
 * (el temporizador, el descanso o la serie cronometrada, y la fila enfocada). Lo que se guarda lo decide la pantalla
 * (`onElegir`), con las reglas de `sustitucion-de-ejercicio.ts`; la confirmación previa con series registradas no cambia.
 * - Cada resultado es una fila tocable de 48 dp o más: su imagen de 48 dp (el primer recurso didáctico del ejercicio, el
 *   mismo medio que API-MED-03 ya sirve; sin imagen, la mancuerna de la app), el nombre y la flecha. TalkBack la lee
 *   «Sustituir por Prensa de piernas».
 * - **Sin «Importado de wger»** en la fila (DL-214 relaja RF-060 acá, a ratificar): la procedencia, la autoría y la licencia
 *   de la imagen siguen en «Ver técnica».
 * - Los resultados no repiten el ejercicio que ya figura ni el planificado, en ninguna versión (`sustitutosPosibles`):
 *   volver al planificado tiene su propio botón. Uno encontrado por un nombre alternativo lo muestra entre paréntesis.
 * - Un error al buscar no es un catálogo vacío (B10-10:41).
 */
import { COPY_ENTRENAMIENTO, nombreConAlternativo, type EjercicioEncontrado, type Resultado } from '@be/domain';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Flecha } from '../iconos-de-nutricion';
import { ImagenDeMedio } from '../imagen-de-medio';
import { sustitutosPosibles, TEXTOS_DE_LA_SUSTITUCION, type EjercicioNombrado, type SustitucionDelEjercicio } from '../sustitucion-de-ejercicio';
import { Aviso, Boton, Campo, COLOR, Dato, estilosPorTema, Parrafo } from '../ui';
import { Dialogo, LineaDeLaSustitucion, RESPALDO_DE_EJERCICIO } from './sesion-enfocada';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

/** El lado de la imagen de cada resultado, en dp. */
export const TAMANO_DE_LA_IMAGEN_DEL_RESULTADO = 48;

export function SustituirEjercicio({
  visible,
  sustitucion,
  buscar,
  token,
  sesionPerdida,
  ocupado,
  fallo,
  onElegir,
  onCerrar,
}: {
  visible: boolean;
  sustitucion: SustitucionDelEjercicio | null;
  /** API-TRN-13-BUSQUEDA: el texto va en el cuerpo, nunca en una URL (DL-130). */
  buscar: (texto: string) => Promise<Resultado<{ readonly data: readonly EjercicioEncontrado[] }>>;
  /** Para pedir la imagen de cada resultado (API-MED-03). */
  token: string;
  sesionPerdida: AlPerderLaSesion;
  ocupado: boolean;
  /** Por qué no se pudo guardar la sustitución, dicho adentro del diálogo, al lado de lo que se tocó. */
  fallo: string | null;
  onElegir: (elegido: EjercicioNombrado) => void;
  onCerrar: () => void;
}) {
  const t = TEXTOS_DE_LA_SUSTITUCION;
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<readonly EjercicioEncontrado[] | null>(null);
  // Sin conexión se dice que sustituir la necesita (R-5); otro fallo, que no se pudo buscar. Ninguno es un catálogo vacío.
  const [falloDeBusqueda, setFalloDeBusqueda] = useState<'sin-conexion' | 'otro' | null>(null);
  const [buscando, setBuscando] = useState(false);
  // Cada vez que se abre, la búsqueda empieza de cero. Mientras está abierto, un fallo no borra lo escrito.
  useEffect(() => {
    if (visible) return;
    setTexto('');
    setResultados(null);
    setFalloDeBusqueda(null);
  }, [visible]);
  if (!sustitucion) return null;
  const { planificado, ejecutado } = sustitucion;

  async function hacerLaBusqueda() {
    if (buscando) return;
    setBuscando(true);
    const r = await buscar(texto.trim());
    setBuscando(false);
    if (sesionPerdida(r)) return;
    setFalloDeBusqueda(r.ok ? null : r.tipo === 'RED' ? 'sin-conexion' : 'otro');
    setResultados(r.ok ? r.datos.data : null);
  }

  const opciones = sustitutosPosibles(sustitucion, resultados ?? []);
  return (
    <Dialogo visible={visible} titulo={COPY_ENTRENAMIENTO.sustituirEjercicio} onCerrar={onCerrar} ocupado={ocupado}>
      <Dato etiqueta={COPY_ENTRENAMIENTO.planificado} valor={planificado.nombre} />
      {ejecutado ? <LineaDeLaSustitucion ejecutado={ejecutado.nombre} /> : null}
      <Parrafo tenue>{t.ayuda}</Parrafo>
      {sustitucion.registradas > 0 ? <Parrafo tenue>{t.yaRegistradas(sustitucion.registradas)}</Parrafo> : null}
      <Campo etiqueta={t.campo} value={texto} onChangeText={setTexto} autoCorrect={false} returnKeyType="search" onSubmitEditing={() => void hacerLaBusqueda()} />
      <Boton texto={t.buscar} tipo="secundario" onPress={() => void hacerLaBusqueda()} ocupado={buscando} deshabilitado={ocupado} />
      {falloDeBusqueda ? <Aviso tipo="error" titulo={falloDeBusqueda === 'sin-conexion' ? t.sinConexionAlBuscar : t.noSePudoBuscar} /> : null}
      {resultados && opciones.length === 0 ? <Parrafo tenue>{t.sinResultados}</Parrafo> : null}
      {opciones.map((e) => {
        const nombre = nombreConAlternativo(e.name, e.matchedAlternativeName);
        return (
          <Pressable
            key={e.versionId}
            accessibilityRole="button"
            accessibilityLabel={t.sustituirPor(nombreConAlternativo(e.name, e.matchedAlternativeName))}
            accessibilityState={{ disabled: ocupado }}
            disabled={ocupado}
            onPress={() => onElegir({ versionId: e.versionId, nombre: e.name })}
            style={({ pressed }) => [estilos.resultado, ocupado && estilos.deshabilitado, pressed && estilos.presionado]}
          >
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <ImagenDeMedio
                token={token}
                mediaId={e.didacticResources[0]?.resourceId ?? null}
                sesionPerdida={sesionPerdida}
                rotulo={e.name}
                tamano={TAMANO_DE_LA_IMAGEN_DEL_RESULTADO}
                respaldo={RESPALDO_DE_EJERCICIO}
                respaldoCompacto
                rotuloVisible={false}
                ajuste="contener"
              />
            </View>
            <Text style={estilos.nombre}>{nombre}</Text>
            <Flecha color={COLOR.acento} hacia="derecha" tamano={18} />
          </Pressable>
        );
      })}
      {ejecutado ? <Boton texto={t.volverAlPlanificado(planificado.nombre)} tipo="secundario" onPress={() => onElegir(planificado)} deshabilitado={ocupado} /> : null}
      {fallo ? <Aviso tipo="error" titulo={fallo} /> : null}
    </Dialogo>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  resultado: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLOR.borde },
  nombre: { flex: 1, fontSize: 16, fontWeight: '700', color: COLOR.texto },
  deshabilitado: { opacity: 0.6 },
  presionado: { opacity: 0.75 },
}));
