/**
 * Las guías de la primera vez de Inicio y de Nutrición · Hoy (maqueta de la app aprobada por Dirección el 2026-12-03,
 * sección 8). Cada una muestra un ejemplo con datos genéricos —no son de ninguna persona— y sus pasos; el último, el del
 * (?) de la cabecera, lo suma `pasosConElFinal`. La pieza que las muestra es `guia-en-la-pantalla.tsx`.
 *
 * Los nombres de los botones salen de las mismas constantes que dibujan las pantallas. Ubican, no califican: ni
 * cumplimiento, ni rachas, ni puntajes; lo indicado y lo registrado se nombran por separado.
 */
import { COPY_REGISTRO_DE_COMIDAS } from '@be/domain';
import { Text, View } from 'react-native';
import { ObjetivoDeLaGuia, type DefinicionDeGuia } from './guia-en-la-pantalla';
import { Icono } from './icono';
import { AYUDA_DE_LA_COMIDA_DEL_PLAN } from './pasos-de-las-ayudas';
import { TEXTOS_DE_LA_VUELTA } from './textos-de-la-vuelta';
import { estilosPorTema, Superficie } from './ui';

const R = COPY_REGISTRO_DE_COMIDAS;
const T = TEXTOS_DE_LA_VUELTA;

/** Un botón de ejemplo: se ve como el de la pantalla, pero no se toca (el ejemplo entero no recibe toques). */
function BotonDeEjemplo({ texto, principal = false }: { texto: string; principal?: boolean }) {
  return (
    <View style={[estilos.boton, principal ? estilos.botonPrincipal : estilos.botonSecundario]}>
      <Text style={principal ? estilos.textoPrincipal : estilos.textoSecundario}>{texto}</Text>
    </View>
  );
}

function EjemploDeNutricionHoy() {
  return (
    <View style={estilos.columna}>
      <ObjetivoDeLaGuia clave="comidas">
        <View style={estilos.fichas}>
          {['Desayuno', 'Almuerzo', 'Merienda', 'Cena'].map((c, i) => (
            <View key={c} style={[estilos.ficha, i === 1 && estilos.fichaElegida]}>
              <Text style={i === 1 ? estilos.textoDeFichaElegida : estilos.textoDeFicha}>{c}</Text>
            </View>
          ))}
        </View>
      </ObjetivoDeLaGuia>
      <ObjetivoDeLaGuia clave="opcion">
        <Superficie style={estilos.tarjeta}>
          <Text style={estilos.tenue}>Almuerzo · opción 1 de 2</Text>
          <Text style={estilos.titulo}>Arroz con pollo y ensalada</Text>
          <Text style={estilos.tenue}>Pechuga 150 g · arroz 80 g · ensalada mixta</Text>
          <BotonDeEjemplo texto={R.comiEstaOpcion} principal />
        </Superficie>
      </ObjetivoDeLaGuia>
      <ObjetivoDeLaGuia clave="diferente">
        <BotonDeEjemplo texto={R.comiAlgoDiferente} />
      </ObjetivoDeLaGuia>
    </View>
  );
}

function EjemploDeInicio() {
  const dias = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  return (
    <View style={estilos.columna}>
      <ObjetivoDeLaGuia clave="semana">
        <Superficie style={[estilos.tarjeta, estilos.semana]}>
          {dias.map((d, i) => (
            <View key={i} style={estilos.dia}>
              <Text style={estilos.tenue}>{d}</Text>
              <View style={[estilos.puntoDelDia, (i === 0 || i === 2) && estilos.puntoHecho]} />
            </View>
          ))}
        </Superficie>
      </ObjetivoDeLaGuia>
      <ObjetivoDeLaGuia clave="hoy">
        <Superficie style={estilos.tarjeta}>
          <View style={estilos.encabezado}>
            <Icono nombre="entrenamiento" tamano={20} tono="acento" />
            <Text style={estilos.titulo}>Piernas A</Text>
          </View>
          <Text style={estilos.tenue}>4 ejercicios · unos 45 min</Text>
          <BotonDeEjemplo texto="Iniciar" principal />
        </Superficie>
        <Superficie style={[estilos.tarjeta, estilos.separada]}>
          <View style={estilos.encabezado}>
            <Icono nombre="nutricion" tamano={20} tono="acento" />
            <Text style={estilos.titulo}>Almuerzo</Text>
          </View>
          <Text style={estilos.tenue}>La comida que sigue en tu plan</Text>
        </Superficie>
      </ObjetivoDeLaGuia>
      <ObjetivoDeLaGuia clave="ultimas">
        <View style={estilos.par}>
          <Superficie style={[estilos.tarjeta, estilos.mitad]}>
            <Text style={estilos.tenue}>Mediciones</Text>
            <Text style={estilos.titulo}>70,6 kg</Text>
          </Superficie>
          <Superficie style={[estilos.tarjeta, estilos.mitad]}>
            <Text style={estilos.tenue}>Actividad</Text>
            <Text style={estilos.titulo}>9 sesiones</Text>
          </Superficie>
        </View>
      </ObjetivoDeLaGuia>
    </View>
  );
}

/** Nutrición · Hoy. La clave se guarda en el teléfono: no se cambia. */
export const GUIA_DE_NUTRICION_HOY: DefinicionDeGuia = {
  clave: 'nutricion:hoy',
  Ejemplo: () => <EjemploDeNutricionHoy />,
  // El (?) de Hoy aparece con un plan; con la guía, siempre: es su último paso.
  ayuda: AYUDA_DE_LA_COMIDA_DEL_PLAN,
  pasos: [
    { objetivo: 'comidas', titulo: 'Elegí la comida', texto: 'Arriba, las comidas de tu plan para hoy. Tocá una para ver sus opciones.' },
    { objetivo: 'opcion', titulo: 'Registrá lo que comiste', texto: `Pasá las opciones deslizando. Si comiste esa, tocá «${R.comiEstaOpcion}» y listo: tu profesional lo ve.` },
    { objetivo: 'diferente', titulo: 'Si comiste otra cosa', texto: `Usá «${R.comiAlgoDiferente}»: sacale una foto o contalo con tus palabras.` },
  ],
};

/** Inicio no tiene una ayuda propia: la de la guía hace que exista el (?) que señala su último paso. */
export const AYUDA_DE_INICIO = {
  titulo: 'Cómo se usa Inicio',
  pasos: [
    { titulo: 'Tu semana', texto: 'Arriba, los días de esta semana con las sesiones que registraste.' },
    { titulo: 'Lo de hoy', texto: 'La sesión que sigue en tu plan y tus comidas de hoy, con su botón para empezar o registrar.' },
    { titulo: 'Lo último que se midió', texto: 'Al final, tu última medida y tu actividad de los últimos días, como dato. Tocalas para ver más.' },
  ],
} as const;

export const GUIA_DE_INICIO: DefinicionDeGuia = {
  clave: 'inicio',
  Ejemplo: () => <EjemploDeInicio />,
  ayuda: AYUDA_DE_INICIO,
  pasos: [
    { objetivo: 'semana', titulo: AYUDA_DE_INICIO.pasos[0].titulo, texto: AYUDA_DE_INICIO.pasos[0].texto },
    { objetivo: 'hoy', titulo: AYUDA_DE_INICIO.pasos[1].titulo, texto: AYUDA_DE_INICIO.pasos[1].texto },
    { objetivo: 'ultimas', titulo: AYUDA_DE_INICIO.pasos[2].titulo, texto: AYUDA_DE_INICIO.pasos[2].texto },
  ],
};

function EjemploDePerfil() {
  return (
    <View style={estilos.columna}>
      <ObjetivoDeLaGuia clave="quien">
        <Superficie style={[estilos.tarjeta, estilos.encabezado]}>
          <View style={estilos.circulo}>
            <Icono nombre="persona" tamano={24} tono="acento" />
          </View>
          <View style={estilos.mitad}>
            <Text style={estilos.titulo}>Ana Pérez</Text>
            <Text style={estilos.tenue}>be-7K2M-9QXA</Text>
          </View>
          <Icono nombre="solicitar" tamano={20} tono="acento" />
        </Superficie>
      </ObjetivoDeLaGuia>
      <ObjetivoDeLaGuia clave="informacion">
        <View style={estilos.par}>
          {[T.misDatos, T.quienVeQue].map((titulo) => (
            <Superficie key={titulo} style={[estilos.tarjeta, estilos.mitad]}>
              <Text style={estilos.titulo}>{titulo}</Text>
            </Superficie>
          ))}
        </View>
      </ObjetivoDeLaGuia>
      <ObjetivoDeLaGuia clave="habitos">
        <Superficie style={estilos.tarjeta}>
          <Text style={estilos.tenue}>{T.habitosYFormularios}</Text>
          <Text style={estilos.titulo}>{T.misHabitos}</Text>
          <Text style={estilos.titulo}>{T.paraResponder}</Text>
        </Superficie>
      </ObjetivoDeLaGuia>
    </View>
  );
}

/** Perfil no tiene una ayuda propia: la de la guía hace que exista el (?) que señala su último paso. */
export const AYUDA_DE_PERFIL = {
  titulo: 'Cómo se usa Perfil',
  pasos: [
    { titulo: 'Quién sos', texto: 'Tu nombre y tu código de vínculo. Con el botón de compartir se lo pasás a un profesional.' },
    { titulo: T.tuInformacion, texto: `En «${T.misDatos}» cambiás tus datos; en «${T.quienVeQue}», decidís qué ve cada profesional.` },
    { titulo: T.habitosYFormularios, texto: 'Lo que les contás a tus profesionales: tus hábitos y los formularios que te mandan para responder.' },
  ],
} as const;

export const GUIA_DE_PERFIL: DefinicionDeGuia = {
  clave: 'perfil',
  Ejemplo: () => <EjemploDePerfil />,
  ayuda: AYUDA_DE_PERFIL,
  pasos: [
    { objetivo: 'quien', titulo: AYUDA_DE_PERFIL.pasos[0].titulo, texto: AYUDA_DE_PERFIL.pasos[0].texto },
    { objetivo: 'informacion', titulo: AYUDA_DE_PERFIL.pasos[1].titulo, texto: AYUDA_DE_PERFIL.pasos[1].texto },
    { objetivo: 'habitos', titulo: AYUDA_DE_PERFIL.pasos[2].titulo, texto: AYUDA_DE_PERFIL.pasos[2].texto },
  ],
};

const estilos = estilosPorTema((COLOR) => ({
  columna: { gap: 10 },
  // Las tarjetas del ejemplo son superficies de la receta (Superficie, AV2-24): el fondo, el filo y la sombra los pone ella.
  tarjeta: { borderRadius: 16, padding: 12, gap: 4 },
  separada: { marginTop: 8 },
  titulo: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: COLOR.texto },
  tenue: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ficha: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 20, backgroundColor: COLOR.superficieElevada },
  fichaElegida: { backgroundColor: COLOR.botonFondo },
  textoDeFicha: { fontSize: 14, fontWeight: '600', color: COLOR.texto },
  textoDeFichaElegida: { fontSize: 14, fontWeight: '800', color: COLOR.botonTexto },
  boton: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 6 },
  botonPrincipal: { backgroundColor: COLOR.botonFondo },
  botonSecundario: { backgroundColor: COLOR.superficieElevada, borderWidth: 1, borderColor: COLOR.borde },
  textoPrincipal: { fontSize: 15, fontWeight: '800', color: COLOR.botonTexto },
  textoSecundario: { fontSize: 15, fontWeight: '700', color: COLOR.texto },
  semana: { flexDirection: 'row', justifyContent: 'space-between' },
  dia: { alignItems: 'center', gap: 4, minWidth: 28 },
  puntoDelDia: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: COLOR.borde },
  puntoHecho: { backgroundColor: COLOR.acento, borderColor: COLOR.acento },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  par: { flexDirection: 'row', gap: 10 },
  mitad: { flex: 1 },
  circulo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR.superficieElevada },
}));
