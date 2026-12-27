/**
 * «Confirmá tus datos»: lo que un profesional cargó con lo que la persona le contó, y que no queda en su perfil hasta que
 * ella lo confirma (DL-164).
 *
 * - **Primero, lo que falta:** si quedó algo obligatorio sin cargar, el botón lleva a responderlo, seguido.
 * - **Corregir es tocar:** la respuesta que no es así se cambia en su hoja, y se ve qué había cargado el profesional. Se puede
 *   volver a lo cargado en esa sola, o en todas.
 * - **«No es correcto»** está siempre a la vista: borra lo cargado, y el formulario queda para responder. En pausa no se
 *   puede confirmar, pero esto sí.
 */
import { COPY, COPY_FORMULARIOS as F, COPY_FORMULARIOS_V2 as V, obligatoriosSinResponder, type PropuestaDeRespuesta } from '@be/domain';
import { View } from 'react-native';
import { fecha } from '../../formato';
import { borradorDeRespuestas, TEXTOS_DE_FORMULARIO_V2 as T } from '../../formulario-v2';
import type { Ir } from '../../navegacion';
import type { SolicitudLista } from '../../pantallas/formularios';
import { Boton } from '../boton';
import { HojaDeConfirmacion } from '../confirmar';
import { nombreDePila } from '../perfil/quien-ve';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { AvisosDeLaSolicitud, DeQuien, enCurso } from './avisos';
import { useCambiarUna } from './cambiar-una';
import { cambiosEntre, respuestasParaTocar } from './recorrido';
import { ListaDeRespuestas } from './respuestas';

export function ConfirmarLoCargado({
  s,
  token,
  proposal,
  ir,
  volver,
  sinSubir,
}: {
  readonly s: SolicitudLista;
  readonly token: string;
  readonly proposal: PropuestaDeRespuesta;
  readonly ir: Ir;
  readonly volver: () => void;
  /** Hace algo sin que la pantalla vuelva al principio: la persona sigue en la respuesta que tocó. */
  readonly sinSubir: (hacer: () => void) => void;
}) {
  const secciones = s.datos.plantilla.sections;
  const { request } = s.datos.detalle;
  const quien = nombreDePila(proposal.professional.displayName);
  // Hasta que se toca algo, lo que se lee es lo cargado; después, lo que queda.
  const ahora = s.corrigiendo ? s.respuestas : proposal.answers;
  const cargado = borradorDeRespuestas(secciones, proposal.answers);
  const faltan = s.corrigiendo ? s.faltan : obligatoriosSinResponder(secciones, request, proposal.answers);
  const cambios = s.corrigiendo ? cambiosEntre(secciones, proposal.answers, ahora) : [];
  const f = enCurso(s);
  const una = useCambiarUna(f, {
    texto: `Dejar lo que cargó ${quien}`,
    sePuede: (codigo) => cambios.some((c) => c.fieldCode === codigo),
    hacer: (codigo) => {
      const valor = cargado[codigo];
      s.editar(valor ? { tipo: 'cargar', valores: { ...s.borrador, [codigo]: valor } } : { tipo: 'quitar', fieldCode: codigo });
      s.limpiarError(codigo);
    },
  });
  /** La primera vez que se toca algo, lo cargado pasa a ser el borrador. */
  const conLoCargado = (despues: () => void) => {
    if (!s.corrigiendo) sinSubir(s.corregirLoCargado);
    despues();
  };
  const incierto = s.estado.problema?.incierto === true;
  const primero = faltan.length > 0 && !incierto;
  const d = s.descarte;
  usePieDeLaPantalla(
    s.sePuedeConfirmar
      ? {
          nota: primero ? V.faltanPorResponder(faltan.length) : cambios.length > 0 ? (cambios.length === 1 ? 'Cambiaste 1 respuesta' : `Cambiaste ${cambios.length} respuestas`) : null,
          botones: [
            { texto: V.apk.rechazar, deshabilitado: s.enviando },
            primero ? { texto: faltan.length === 1 ? 'Responderla' : 'Responderlas' } : { texto: incierto ? COPY.reintentar : V.apk.confirmar, ocupado: s.enviando, deshabilitado: !s.sePuedeEnviar },
          ],
        }
      : { botones: [{ texto: V.apk.rechazar, tipo: 'secundario' as const, deshabilitado: s.enviando }] },
    [() => d?.abrir(), primero ? () => conLoCargado(() => una.abrirVarias(faltan)) : () => s.enviar(s.corrigiendo ? 'borrador' : 'tal-cual')],
  );
  // Lo que la persona había escrito antes de que apareciera lo cargado: si toca algo, se parte de lo cargado y eso se pierde.
  const habiaEscrito = !s.corrigiendo && s.hayAlgoPropio;
  return (
    <View style={estilos.pantalla}>
      {s.estado.aviso?.tipo === 'info' ? <Aviso titulo={T.volvimosAConsultar} icono="info" /> : <AvisosDeLaSolicitud s={{ ...s, recuperado: false, sinAccion: null }} ir={ir} volver={volver} revisar={(codigos) => conLoCargado(() => una.abrirVarias(codigos))} />}
      {habiaEscrito ? <Aviso titulo={T.recuperamosLoEscrito} texto={`${T.siDescartasLoCargado} Si cambiás una respuesta de acá, se parte de lo que cargó ${quien} y lo que habías escrito se borra.`} icono="info" /> : null}
      <DeQuien token={token} persona={proposal.professional} dice="Lo cargó con lo que le contaste" debajo={`El ${fecha(proposal.loadedAt)}`} />
      <View style={estilos.textos}>
        <Texto clase="lectura">{s.sePuedeConfirmar ? 'Si algo no es así, tocalo y cambialo.' : T.porAhoraNoSePuedeResponder}</Texto>
        <Texto clase="nota" color="tenue">
          {s.sePuedeConfirmar ? `${V.apk.efectoDeConfirmar} ${F.loQueRespondesEsTuyo}` : T.revisarSinResponder}
        </Texto>
      </View>
      <ListaDeRespuestas partes={respuestasParaTocar(secciones, request, ahora, s.corrigiendo ? proposal.answers : null)} decia={`${quien} había cargado`} alTocar={s.sePuedeConfirmar ? (codigo) => conLoCargado(() => una.abrir(codigo)) : undefined} />
      {cambios.length > 0 ? <Boton texto={`Dejar todo como lo cargó ${quien}`} icono="deshacer" alTocar={s.volverALoCargado} /> : null}
      {una.hoja}
      {d ? (
        <HojaDeConfirmacion
          visible={d.visible}
          titulo="¿Borramos lo que se cargó?"
          texto={`Se borra lo que cargó ${quien} y el formulario queda para que lo respondas vos.`}
          textoDeConfirmar="Sí, borrarlo"
          textoMientras="Borrando…"
          enviando={d.enviando}
          fallo={d.fallo}
          alVolver={d.volver}
          alConfirmar={d.confirmar}
          alActualizar={d.actualizar}
        />
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.grande },
  textos: { gap: ESPACIO.minimo },
}));
