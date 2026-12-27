/**
 * La primera vez, las tres tarjetas de siempre con el aspecto nuevo. Pasar de una a otra, los avisos y lo que se recuerda son
 * de `../../pantallas/presentacion.tsx`; acá solo se dibuja.
 */
import { View } from 'react-native';
import { AVISOS_SEGUN_DONDE } from '../../avisos-segun-donde';
import { PantallaDePresentacion, type PresentacionParaDibujar } from '../../pantallas/presentacion';
import { TEXTOS_DE_LA_PRESENTACION as T } from '../../presentacion';
import { Boton } from '../boton';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';

/** De qué habla cada tarjeta: el tiempo, los profesionales y registrar. */
const ICONOS: readonly NombreDeIconoNuevo[] = ['evolucion', 'asesorados', 'ya-la-hice'];

const sinLeer = { importantForAccessibility: 'no-hide-descendants' as const, accessibilityElementsHidden: true };

export function PresentacionNueva({ token, identidadId }: { token: string; identidadId: string }) {
  return <PantallaDePresentacion token={token} identidadId={identidadId} dibujar={(p) => <Dibujo {...p} />} />;
}

function Dibujo({ indice, cuantas, tarjeta, enLosAvisos, pidiendo, respuesta, conEntrada, saltar, siguiente, anterior, entrar, ahoraNo, activarAvisos }: PresentacionParaDibujar) {
  const cual = T.tarjeta(indice + 1, cuantas);
  const pideLosAvisos = enLosAvisos && AVISOS_SEGUN_DONDE.llegan;
  return (
    <View style={estilos.pantalla}>
      <View style={estilos.arriba}>
        <View style={estilos.pasos} {...sinLeer}>
          {Array.from({ length: cuantas }, (_, i) => (
            <View key={i} style={[estilos.paso, i <= indice && estilos.pasoVisto]} />
          ))}
        </View>
        <Boton texto={T.saltar} etiqueta={T.saltarParaLeer} alto="chico" deshabilitado={pidiendo} alTocar={saltar} />
      </View>
      {conEntrada(
        <View style={estilos.tarjeta}>
          <View style={estilos.icono}>
            <Icono nombre={ICONOS[indice] ?? 'info'} tamano={30} color="accion" />
          </View>
          <Texto clase="frase" accessibilityRole="header" accessibilityLabel={`${cual}. ${tarjeta.titulo}`} maxFontSizeMultiplier={1.4}>
            {tarjeta.titulo}
          </Texto>
          <Texto>{tarjeta.texto}</Texto>
          {pideLosAvisos ? (
            <View style={estilos.avisos}>
              <Texto clase="seccion" accessibilityRole="header">
                {T.avisosTitulo}
              </Texto>
              <Texto clase="nota" color="tenue">
                {T.avisosQueLlegan}
              </Texto>
              <Texto clase="nota" color="tenue">
                {T.avisosRecordatorios}
              </Texto>
            </View>
          ) : null}
        </View>,
      )}
      <View style={estilos.botones}>
        {respuesta ? (
          <Texto clase="nota" accessibilityLiveRegion="polite">
            {respuesta}
          </Texto>
        ) : null}
        {!enLosAvisos ? <Boton texto={T.siguiente} tipo="principal" alto="grande" icono="derecha" iconoAlFinal alTocar={siguiente} /> : null}
        {enLosAvisos && (!pideLosAvisos || respuesta) ? <Boton texto={T.entrar} tipo="principal" alto="grande" alTocar={entrar} /> : null}
        {/* Las dos respuestas, del mismo peso: ninguna empuja (PG-D8). */}
        {pideLosAvisos && !respuesta ? (
          <>
            <Boton texto={pidiendo ? T.activando : T.activarAvisos} icono="novedades" alto="grande" ocupado={pidiendo} alTocar={activarAvisos} />
            <Boton texto={T.ahoraNo} alto="grande" deshabilitado={pidiendo} alTocar={ahoraNo} />
            <Texto clase="nota" color="tenue">
              {T.avisosDespues}
            </Texto>
          </>
        ) : null}
        {indice > 0 ? <Boton texto={T.anterior} icono="izquierda" deshabilitado={pidiendo} alTocar={anterior} /> : null}
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  arriba: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.grande },
  pasos: { flex: 1, flexDirection: 'row', gap: 6 },
  paso: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.linea },
  pasoVisto: { backgroundColor: C.accion },
  tarjeta: { gap: ESPACIO.normal },
  icono: { width: 60, height: 60, borderRadius: RADIO.tarjeta, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.linea, backgroundColor: C.velo },
  avisos: { gap: ESPACIO.chico, paddingTop: ESPACIO.normal, borderTopWidth: 1, borderTopColor: C.linea },
  botones: { gap: ESPACIO.medio },
}));
