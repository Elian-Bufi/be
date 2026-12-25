/**
 * Dónde está lo que se registró (el teléfono y BE) y qué hacer si algo falló. Lo que se dice sale de los mismos textos de
 * siempre: nunca «guardado» sin que lo esté.
 *
 * En la pantalla solo aparece si hay algo para resolver (`soloSiHayQueHacer`): cada serie pasa por «falta enviarlo» un
 * segundo, y una línea que aparece y desaparece mueve los botones de lugar. En la hoja de las series se dice siempre.
 */
import { COPY_ENTRENAMIENTO, COPY_ENTRENAMIENTO_POR_SERIE } from '@be/domain';
import { View } from 'react-native';
import type { EnvioDeLaSesion, MedicionPorResolver } from '../../dibujo-de-la-sesion';
import { DONDE_SE_GUARDA } from '../../donde-se-guarda';
import { explicacionDelConflicto } from '../../pantallas/sesion-enfocada';
import { avisoDelGuardado, lineaDelEnvio, TEXTOS_DEL_GUARDADO } from '../../textos-del-guardado';
import { Boton } from '../boton';
import { Icono } from '../icono';
import { estilosPorTema } from '../tema';
import { Aviso } from '../tarjeta';
import { Texto } from '../texto';

export function EstadoDelRegistro({ envio, soloSiHayQueHacer = false }: { readonly envio: EnvioDeLaSesion; readonly soloSiHayQueHacer?: boolean }) {
  const e = COPY_ENTRENAMIENTO_POR_SERIE;
  const g = TEXTOS_DEL_GUARDADO;
  const delGuardado = avisoDelGuardado(envio.guardado, envio.estado);
  const conflicto = envio.problema?.tipo === 'conflicto' ? envio.problema : ({ tipo: 'conflicto', de: 'borrador', motivo: 'SET_ALREADY_REGISTERED' } as const);
  const linea = lineaDelEnvio(envio.estado, envio.guardado);
  // Sin señal se entrena igual, y puede durar toda la sesión: es un renglón, no una tarjeta que achique la foto.
  const sinConexion = envio.estado === 'error' && envio.problema?.tipo === 'error' && envio.problema.sinConexion;
  return (
    <>
      {envio.otraEnCurso}
      {delGuardado ? (
        <Aviso titulo={delGuardado.titulo} texto={delGuardado.textos.join(' ')} icono="aviso" senal>
          <Boton texto={delGuardado.boton} alTocar={delGuardado.accion === 'leer' ? envio.reintentarLectura : envio.reintentarGuardado} />
        </Aviso>
      ) : null}
      {sinConexion && envio.guardado === 'en-el-telefono' ? (
        <View style={estilos.sinConexion}>
          <Icono nombre="sin-conexion" tamano={18} color="tenue" />
          <Texto clase="nota" style={estilos.texto} accessibilityLiveRegion="polite">
            {`${g.noSePudoEnviar} ${g.quedaEnElTelefono}`}
          </Texto>
          <Boton texto={e.reintentar} alto="chico" alTocar={envio.reintentar} />
        </View>
      ) : envio.estado === 'error' ? (
        <Aviso titulo={g.noSePudoEnviar} texto={[sinConexion ? 'Parece que no hay conexión.' : null, envio.guardado === 'en-el-telefono' ? g.quedaEnElTelefono : null].filter(Boolean).join(' ')} icono="sin-conexion">
          <Boton texto={e.reintentar} alTocar={envio.reintentar} />
        </Aviso>
      ) : null}
      {envio.estado === 'conflicto' && !envio.otraEnCurso ? (
        <Aviso titulo="Hay un conflicto con lo guardado" texto={explicacionDelConflicto(conflicto)} icono="aviso" senal>
          {envio.conflictos.map((s) => (
            <Boton
              key={`${s.prescriptionId}-${s.serie.setIndex}`}
              texto={`${DONDE_SE_GUARDA.descartarLaDeAca}: ${s.nombre}, ${COPY_ENTRENAMIENTO.serie.toLowerCase()} ${s.serie.setIndex}`}
              tipo="peligro"
              alTocar={() => envio.descartarSerie(s)}
            />
          ))}
          {conflicto.de === 'borrador' && envio.conflictos.length === 0 ? <Boton texto="Actualizar" alTocar={envio.actualizar} /> : null}
          {conflicto.de === 'tiempos' ? (
            <>
              <Boton texto={e.reintentar} alTocar={envio.reintentar} />
              <Boton texto="Usar los tiempos guardados" tipo="peligro" alTocar={envio.usarLoDelServidor} />
            </>
          ) : null}
        </Aviso>
      ) : null}
      {!soloSiHayQueHacer && envio.seDice && linea && !delGuardado ? (
        <View style={estilos.linea} accessible accessibilityLabel={linea}>
          <Icono nombre={envio.estado === 'sincronizado' ? 'tilde' : 'espera'} tamano={16} color="tenue" />
          <Texto clase="nota" color="tenue" style={estilos.texto}>
            {linea}
          </Texto>
        </View>
      ) : null}
    </>
  );
}

/** Una medición que quedó abierta: la app no la cierra sola, pregunta qué pasó. */
export function MedicionAbierta({ medicion }: { readonly medicion: MedicionPorResolver }) {
  const e = COPY_ENTRENAMIENTO_POR_SERIE;
  return (
    <Aviso
      titulo="Quedó algo midiéndose"
      texto={`${medicion.descripcion} No lo cerramos por vos. Si terminó ahora, el tiempo queda como estimado; si lo dejás incompleto, queda sin fin.`}
      icono="reloj"
      senal
    >
      <Boton texto={e.terminoAhora} alto="chico" alTocar={medicion.terminoAhora} />
      <Boton texto={e.dejarIncompleta} alto="chico" alTocar={medicion.incompleta} />
    </Aviso>
  );
}

const estilos = estilosPorTema((C) => ({
  sinConexion: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingLeft: 14, paddingRight: 7, borderRadius: 16, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  texto: { flex: 1 },
}));
