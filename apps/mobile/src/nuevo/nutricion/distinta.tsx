/**
 * «Comí algo diferente» con el aspecto nuevo. Las reglas son las de siempre, todas en `../../pantallas/comida-diferente.tsx`:
 * el permiso de la cámara, la foto que se achica, la subida con su reintento, lo escrito que sobrevive si Android cierra la
 * app y la información de las fotos (DL-125). Acá está el dibujo, y cuándo la comió: también vale un día de atrás.
 */
import { COPY_EVIDENCIA_VISUAL, COPY_REGISTRO_DE_COMIDAS } from '@be/domain';
import { useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { estaOcupado, textoDelBotonDeGuardar } from '../../borrador-de-comida-diferente';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { diaDeLaSemana } from '../../formato';
import { memoria } from '../../lecturas';
import type { Ir, Salida } from '../../navegacion';
import { PantallaDeComidaDiferente, type ComidaDiferenteParaDibujar } from '../../pantallas/comida-diferente';
import { ayudaDeLaComidaDiferente } from '../../pasos-de-las-ayudas';
import { relojDelServidor } from '../../reloj-del-servidor';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { useAhora } from '../ahora';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Icono } from '../icono';
import { HojaDeCuando } from '../inicio/comida';
import { textoDeCuando, type Cuando } from '../inicio/cuando';
import { instanteDe } from '../inicio/dia';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';

const claveDelCuando = (fecha: string, comidaId: string): string => `nutricion:cuando:${fecha}:${comidaId}`;

interface LoElegido {
  readonly cuando: Cuando | null;
  /** El día en que empezó el plan: hasta ahí se puede ir para atrás. */
  readonly desde: string;
  /** Los días que ya tienen esa comida anotada. */
  readonly conLaComida: readonly string[];
}

/** La hora que ya se eligió en Hoy o en Inicio viaja con la persona: no se elige dos veces. */
export function recordarCuando(token: string, fecha: string, comidaId: string, elegido: LoElegido): void {
  memoria.recordarSeleccion<LoElegido>(token, claveDelCuando(fecha, comidaId), elegido);
}

/** Sin una hora elegida, un día de atrás arranca al mediodía: a la vista, y para corregir. */
const MEDIODIA = 12;

export function ComidaDiferenteNueva({
  token,
  planId,
  diaTipoId,
  comidaId,
  comida,
  fecha,
  salir,
  ir,
  volver,
}: {
  token: string;
  planId: string;
  diaTipoId: string;
  comidaId: string;
  comida: string;
  fecha: string;
  salir: (m: Salida) => void;
  ir: Ir;
  volver: () => void;
}) {
  const hoy = useDiaDeLaApi();
  const ahora = useAhora();
  const [traido] = useState(() => memoria.leerSeleccion<LoElegido>(token, claveDelCuando(fecha, comidaId)));
  const [cuando, setCuando] = useState<Cuando | null>(() => traido?.cuando ?? (fecha === hoy ? null : { fecha, hora: MEDIODIA }));
  const [eligiendo, setEligiendo] = useState(false);
  const mandada = useRef<Cuando | null>(null);
  useTituloFijo(comida, true);
  useAyudaDeLaPantalla(ayudaDeLaComidaDiferente(comida));
  const dia = cuando?.fecha ?? hoy;
  return (
    <PantallaDeComidaDiferente
      token={token}
      planId={planId}
      diaTipoId={diaTipoId}
      comidaId={comidaId}
      comida={comida}
      fecha={dia}
      salir={salir}
      ir={ir}
      volver={() => {
        // Al volver, Hoy muestra lo que se acaba de anotar: esa comida, y si fue para otro día, ese día.
        const m = mandada.current;
        if (m) {
          memoria.recordarSeleccion<string | null>(token, `nutricion:comida:${m.fecha}`, comidaId);
          if (m.fecha !== fecha) memoria.recordarSeleccion(token, `nutricion:lugar:${hoy}`, { dia: m.fecha === hoy ? null : m.fecha, clave: null, cuando: null, guardado: Date.now() });
        }
        volver();
      }}
      instante={() => {
        mandada.current = cuando ?? { fecha: hoy, hora: ahora };
        const reloj = new Date(relojDelServidor.ahora());
        return cuando ? instanteDe(cuando.fecha, cuando.hora, reloj, (d) => d.getTimezoneOffset()) : reloj.toISOString();
      }}
      dibujo={(d) => (
        <>
          <Dibujo
            d={{
              ...d,
              salirSinGuardar: () => {
                mandada.current = null;
                d.salirSinGuardar();
              },
            }}
            comida={comida}
            textoDelCuando={textoDeCuando(cuando, hoy, ahora, diaDeLaSemana)}
            elegirCuando={() => setEligiendo(true)}
          />
          <HojaDeCuando visible={eligiendo} hoy={hoy} ahora={ahora} cuando={cuando} habitual={null} desde={traido?.desde ?? fecha} conLaComida={traido?.conLaComida} alElegir={setCuando} alCerrar={() => setEligiendo(false)} />
        </>
      )}
    />
  );
}

function Dibujo({ d, comida, textoDelCuando, elegirCuando }: { readonly d: ComidaDiferenteParaDibujar; readonly comida: string; readonly textoDelCuando: string; readonly elegirCuando: () => void }) {
  const [reemplazando, setReemplazando] = useState(false);
  const compu = useEsCompu();
  const guardando = estaOcupado(d.estado);
  const elegir = (origen: 'camara' | 'galeria') => {
    setReemplazando(false);
    d.elegir(origen);
  };
  // En una computadora los dos abren la misma ventana para elegir un archivo: va uno solo.
  const origenes = compu ? (
    <Boton texto="Elegir una foto" icono="imagen" alTocar={() => elegir('galeria')} deshabilitado={d.ocupado} />
  ) : (
    <View style={estilos.fila}>
      <Boton texto={COPY_REGISTRO_DE_COMIDAS.camara} icono="camara" alTocar={() => elegir('camara')} deshabilitado={d.ocupado} style={estilos.crece} />
      <Boton texto={COPY_REGISTRO_DE_COMIDAS.galeria} icono="imagen" alTocar={() => elegir('galeria')} deshabilitado={d.ocupado} style={estilos.crece} />
    </View>
  );
  const sinLaFoto = (d.estado.tipo === 'error-de-la-foto' || (d.sinAceptarFotos && d.foto !== null)) && d.descripcion.trim() !== '';
  return (
    <View style={estilos.columna}>
      <View style={estilos.cabeza}>
        <Texto clase="pantalla" accessibilityRole="header" style={estilos.crece}>
          {COPY_REGISTRO_DE_COMIDAS.queComiste}
        </Texto>
        <Boton texto={textoDelCuando} etiqueta={`¿Cuándo fue? ${textoDelCuando}`} icono="reloj" alto="chico" alTocar={elegirCuando} deshabilitado={guardando} />
      </View>
      <Texto clase="nota" color="tenue">
        {COPY_REGISTRO_DE_COMIDAS.podesAgregar}
      </Texto>

      {d.foto ? (
        <View style={estilos.conFoto}>
          <Image source={{ uri: d.foto.uri }} style={estilos.foto} resizeMode="cover" accessible accessibilityRole="image" accessibilityLabel={COPY_REGISTRO_DE_COMIDAS.tuFoto} />
          {reemplazando ? (
            origenes
          ) : (
            <View style={estilos.fila}>
              <Boton texto={COPY_REGISTRO_DE_COMIDAS.reemplazarFoto} alTocar={() => setReemplazando(true)} deshabilitado={d.ocupado} style={estilos.crece} />
              <Boton texto={COPY_REGISTRO_DE_COMIDAS.quitarFoto} tipo="peligro" alTocar={d.quitarFoto} deshabilitado={d.ocupado} style={estilos.crece} />
            </View>
          )}
        </View>
      ) : (
        <View style={estilos.sinFoto}>
          <Icono nombre="camara" tamano={32} color="tenue" />
          <Texto clase="nombre">{COPY_REGISTRO_DE_COMIDAS.agregarFoto}</Texto>
          {origenes}
        </View>
      )}
      {d.avisoDeFoto ? <Aviso titulo={d.avisoDeFoto} icono="aviso" senal /> : null}
      <Texto clase="nota" color="tenue">
        {COPY_REGISTRO_DE_COMIDAS.fotoPrivada}
      </Texto>

      <Campo
        etiqueta="Contalo con tus palabras"
        value={d.descripcion}
        onChangeText={d.escribirDescripcion}
        multiline
        maxLength={500}
        editable={!guardando}
        error={d.faltaContenido ? COPY_REGISTRO_DE_COMIDAS.hacenFaltaDatos : null}
      />
      <Campo etiqueta={COPY_REGISTRO_DE_COMIDAS.cantidadAproximada} placeholder={COPY_REGISTRO_DE_COMIDAS.ejemploDeCantidad} value={d.cantidadAproximada} onChangeText={d.escribirCantidad} multiline maxLength={200} editable={!guardando} />
      <Texto clase="nota" color="tenue">
        {`${COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular}. ${COPY_REGISTRO_DE_COMIDAS.macrosSinCalcularDetalle}`}
      </Texto>

      {d.estado.tipo === 'error-de-la-foto' ? <Aviso titulo={COPY_REGISTRO_DE_COMIDAS.fotoNoSubio} icono="aviso" senal /> : null}
      {d.sinAceptarFotos && d.foto ? <Aviso titulo={COPY_EVIDENCIA_VISUAL.sinLaFoto} icono="info" /> : null}
      {d.estado.tipo === 'error-al-guardar' ? <Aviso titulo={d.estado.mensaje} icono="aviso" senal /> : null}
      <View style={estilos.columna}>
        <Boton texto={textoDelBotonDeGuardar(d.estado, comida)} tipo="principal" alto="grande" icono="tilde" alTocar={() => d.guardar(true)} ocupado={guardando} deshabilitado={d.ocupado && !guardando} />
        {sinLaFoto ? <Boton texto={COPY_REGISTRO_DE_COMIDAS.guardarSinLaFoto} alTocar={() => d.guardar(false)} deshabilitado={guardando} /> : null}
        <Boton texto={COPY_REGISTRO_DE_COMIDAS.volverAlPlan} alTocar={d.salirSinGuardar} deshabilitado={guardando} />
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  columna: { gap: ESPACIO.medio },
  cabeza: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.chico },
  crece: { flexGrow: 1, flexShrink: 1 },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico, alignSelf: 'stretch' },
  sinFoto: { alignItems: 'center', gap: ESPACIO.chico, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.lineaFuerte },
  conFoto: { gap: ESPACIO.chico },
  foto: { alignSelf: 'stretch', aspectRatio: 4 / 3, borderRadius: RADIO.tarjeta, backgroundColor: C.superficie },
}));
