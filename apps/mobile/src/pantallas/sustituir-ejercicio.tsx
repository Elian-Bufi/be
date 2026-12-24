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
import { useFichasDeEjercicios } from '../fichas-de-ejercicios';
import { Flecha } from '../iconos-de-nutricion';
import { ImagenDeMedio } from '../imagen-de-medio';
import { recordarEjercicioDeLaVersion, sustitutosPosibles, textoDeLaConfirmacion, TEXTOS_DE_LA_SUSTITUCION, type EjercicioNombrado, type SustitucionDelEjercicio } from '../sustitucion-de-ejercicio';
import { Aviso, Boton, Campo, COLOR, Dato, estilosPorTema, Parrafo } from '../ui';
import { Dialogo, LineaDeLaSustitucion, RESPALDO_DE_EJERCICIO } from './sesion-enfocada';
import { estadoParaElLector } from '../para-el-lector';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;

/** El lado de la imagen de cada resultado, en dp. */
export const TAMANO_DE_LA_IMAGEN_DEL_RESULTADO = 48;

/** La zona principal de un ejercicio, según su ficha: la de las sugerencias. */
export const zonaPrincipalDe = (zonas: readonly { readonly zoneId: string; readonly role: string }[] | undefined): string | null => zonas?.find((z) => z.role === 'PRIMARY')?.zoneId ?? null;

/**
 * Pedido de Elián (12/12), sobre la 0.40:
 * - **El campo arriba**: con el teclado abierto se veía la etiqueta y no lo escrito. Va primero, y el diálogo se corre
 *   con el teclado (`Dialogo`).
 * - **Sugeridos antes de escribir**: los del catálogo que trabajan la misma zona principal que el planificado (la
 *   búsqueda por zona de DL-196). No son las alternativas aprobadas por el profesional ni una equivalencia de carga.
 * - **La foto de cada resultado**, la misma de la tarjeta y del plan: la ficha visual (DL-162), y si no tiene, el primer
 *   recurso didáctico. Antes solo se miraba el recurso, y casi todos salían con la pesa.
 * - **La confirmación adentro**, con las mismas palabras (`textoDeLaConfirmacion`), en lugar del cartel de Android.
 */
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
  /** API-TRN-13-BUSQUEDA: el texto va en el cuerpo, nunca en una URL (DL-130). Con zona, los de esa zona (DL-196). */
  buscar: (texto: string, zona?: string | null) => Promise<Resultado<{ readonly data: readonly EjercicioEncontrado[] }>>;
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
  // Las sugeridas (los de la misma zona principal), mientras no se haya buscado nada.
  const [sugeridos, setSugeridos] = useState<readonly EjercicioEncontrado[] | null>(null);
  // La confirmación, adentro del diálogo: el elegido y lo que se le pregunta.
  const [porConfirmar, setPorConfirmar] = useState<{ readonly elegido: EjercicioNombrado; readonly texto: string } | null>(null);
  // Cada vez que se abre, la búsqueda empieza de cero. Mientras está abierto, un fallo no borra lo escrito.
  useEffect(() => {
    if (visible) return;
    setTexto('');
    setResultados(null);
    setFalloDeBusqueda(null);
    setSugeridos(null);
    setPorConfirmar(null);
  }, [visible]);
  const delPlanificado = useFichasDeEjercicios(token, sustitucion ? [sustitucion.ejercicioDelPlanificado] : [], sesionPerdida, visible && sustitucion !== null);
  const zona = sustitucion && delPlanificado.tipo === 'listas' ? zonaPrincipalDe(delPlanificado.fichas.get(sustitucion.ejercicioDelPlanificado)?.muscleZones) : null;
  useEffect(() => {
    if (!visible || zona === null) return;
    let vigente = true;
    void buscar('', zona).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      // Sin sugerencias no se dice nada: buscar sigue a mano.
      setSugeridos(r.ok ? r.datos.data : []);
    });
    return () => {
      vigente = false;
    };
    // `buscar` y `sesionPerdida` llegan nuevas en cada dibujo: la sugerencia se pide una vez por apertura y por zona.
  }, [visible, zona]);
  const encontrados = sustitucion ? sustitutosPosibles(sustitucion, resultados ?? sugeridos ?? []) : [];
  const fichas = useFichasDeEjercicios(token, [...new Set(encontrados.map((e) => e.exerciseId))].slice(0, 50), sesionPerdida, visible && encontrados.length > 0);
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

  function elegir(e: EjercicioEncontrado) {
    recordarEjercicioDeLaVersion(e.versionId, e.exerciseId);
    const elegido = { versionId: e.versionId, nombre: e.name };
    const pregunta = textoDeLaConfirmacion(sustitucion!, elegido);
    if (pregunta) setPorConfirmar({ elegido, texto: pregunta });
    else onElegir(elegido);
  }

  function volverAlPlanificado() {
    const pregunta = textoDeLaConfirmacion(sustitucion!, planificado);
    if (pregunta) setPorConfirmar({ elegido: planificado, texto: pregunta });
    else onElegir(planificado);
  }

  if (porConfirmar) {
    return (
      <Dialogo visible={visible} titulo={COPY_ENTRENAMIENTO.sustituirEjercicio} onCerrar={onCerrar} ocupado={ocupado}>
        <Parrafo>{porConfirmar.texto}</Parrafo>
        {fallo ? <Aviso tipo="error" titulo={fallo} /> : null}
        <Boton texto={t.confirmar} onPress={() => onElegir(porConfirmar.elegido)} ocupado={ocupado} />
        <Boton texto={t.cancelar} tipo="secundario" onPress={() => setPorConfirmar(null)} deshabilitado={ocupado} />
      </Dialogo>
    );
  }

  const conFoto = (e: EjercicioEncontrado): string | null => (fichas.tipo === 'listas' ? fichas.fichas.get(e.exerciseId)?.image?.mediaId : undefined) ?? e.didacticResources[0]?.resourceId ?? null;
  return (
    <Dialogo visible={visible} titulo={COPY_ENTRENAMIENTO.sustituirEjercicio} onCerrar={onCerrar} ocupado={ocupado}>
      <Dato etiqueta={COPY_ENTRENAMIENTO.planificado} valor={planificado.nombre} />
      {ejecutado ? <LineaDeLaSustitucion ejecutado={ejecutado.nombre} /> : null}
      {/* 12/12: el campo arriba, para que con el teclado abierto se vea lo que se escribe. */}
      <Campo etiqueta={t.campo} value={texto} onChangeText={setTexto} autoCorrect={false} returnKeyType="search" onSubmitEditing={() => void hacerLaBusqueda()} />
      <Boton texto={t.buscar} tipo="secundario" onPress={() => void hacerLaBusqueda()} ocupado={buscando} deshabilitado={ocupado} />
      <Parrafo tenue>{t.ayuda}</Parrafo>
      {sustitucion.registradas > 0 ? <Parrafo tenue>{t.yaRegistradas(sustitucion.registradas)}</Parrafo> : null}
      {ejecutado ? <Boton texto={t.volverAlPlanificado(planificado.nombre)} tipo="secundario" onPress={volverAlPlanificado} deshabilitado={ocupado} /> : null}
      {falloDeBusqueda ? <Aviso tipo="error" titulo={falloDeBusqueda === 'sin-conexion' ? t.sinConexionAlBuscar : t.noSePudoBuscar} /> : null}
      {resultados && encontrados.length === 0 ? <Parrafo tenue>{t.sinResultados}</Parrafo> : null}
      {!resultados && encontrados.length > 0 ? (
        <Text style={estilos.subtitulo} accessibilityRole="header">
          {t.sugeridos}
        </Text>
      ) : null}
      {encontrados.map((e) => {
        const nombre = nombreConAlternativo(e.name, e.matchedAlternativeName);
        return (
          <Pressable
            key={e.versionId}
            accessibilityRole="button"
            accessibilityLabel={t.sustituirPor(nombreConAlternativo(e.name, e.matchedAlternativeName))}
            {...estadoParaElLector({ disabled: ocupado })}
            disabled={ocupado}
            onPress={() => elegir(e)}
            style={({ pressed }) => [estilos.resultado, ocupado && estilos.deshabilitado, pressed && estilos.presionado]}
          >
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <ImagenDeMedio
                token={token}
                mediaId={conFoto(e)}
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
      {fallo ? <Aviso tipo="error" titulo={fallo} /> : null}
    </Dialogo>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  resultado: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLOR.borde },
  nombre: { flex: 1, fontSize: 16, fontWeight: '700', color: COLOR.texto },
  subtitulo: { fontSize: 15, fontWeight: '700', color: COLOR.tenue, marginTop: 8 },
  deshabilitado: { opacity: 0.6 },
  presionado: { opacity: 0.75 },
}));
