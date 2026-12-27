/**
 * Lo que la persona ya respondió: se lee por tema y, para corregir, se toca la respuesta que cambió.
 *
 * - **Corregir agrega, no reemplaza** (09:1618): la corrección lleva su porqué y la respuesta anterior queda en la historia,
 *   con su fecha. Se ve qué decía cada una.
 * - Al leer se ve lo que vale hoy; lo cambiado y todavía no enviado dice «Antes: …» al lado.
 * - Si lo cargó un profesional y la persona lo confirmó, lo dice (DL-164 D-4).
 */
import { COPY, COPY_FORMULARIOS as F, LARGO_MAXIMO_DEL_MOTIVO_DE_RECTIFICACION, type RespuestaDeCampoV2Entrada, type RespuestaDeFormularioV2 } from '@be/domain';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { fecha } from '../../formato';
import { borradorDeRespuestas, respuestasVigentes, TEXTOS_DE_FORMULARIO_V2 as T } from '../../formulario-v2';
import type { Ir } from '../../navegacion';
import type { SolicitudLista } from '../../pantallas/formularios';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Hoja } from '../hoja';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { AvisosDeLaSolicitud, DeQuien, enCurso } from './avisos';
import { useCambiarUna } from './cambiar-una';
import { cambiosEntre, respuestasParaTocar, type Cambio } from './recorrido';
import { ListaDeRespuestas } from './respuestas';

/** Qué decía y qué dice: en la historia y antes de enviar una corrección. */
export function ListaDeCambios({ cambios }: { readonly cambios: readonly Cambio[] }) {
  return (
    <View style={estilos.cambios}>
      {cambios.map((c) => (
        <View key={c.fieldCode} style={estilos.cambio} accessible>
          <Texto clase="nota" color="tenue">
            {c.etiqueta}
          </Texto>
          <Texto clase="nombre">{c.ahora ?? 'Sin responder'}</Texto>
          <Texto clase="nota" color="tenue">
            {`Antes: ${c.antes ?? 'sin responder'}`}
          </Texto>
        </View>
      ))}
    </View>
  );
}

const cuantosCambios = (n: number): string => (n === 1 ? 'Cambiaste 1 respuesta' : `Cambiaste ${n} respuestas`);

export function MiRespuesta({ s, token, response, ir, volver }: { readonly s: SolicitudLista; readonly token: string; readonly response: RespuestaDeFormularioV2; readonly ir: Ir; readonly volver: () => void }) {
  const secciones = s.datos.plantilla.sections;
  const { request } = s.datos.detalle;
  const f = enCurso(s);
  const una = useCambiarUna(f);
  const vigentes = respuestasVigentes(response);
  const cambios = cambiosEntre(secciones, vigentes, s.respuestas);
  const partes = respuestasParaTocar(secciones, request, s.respuestas, vigentes);
  const [porQue, setPorQue] = useState(false);
  const incierto = s.estado.problema?.incierto === true;
  // Un problema al enviar se cuenta arriba de las respuestas: la hoja del porqué se cierra y deja leerlo.
  const hayProblema = s.estado.problema !== null;
  useEffect(() => {
    if (hayProblema) setPorQue(false);
  }, [hayProblema, s.envios]);
  usePieDeLaPantalla(
    cambios.length === 0 || s.sinAccion
      ? null
      : {
          nota: cuantosCambios(cambios.length),
          botones: [
            { texto: 'Descartar', etiqueta: 'Descartar los cambios', deshabilitado: s.enviando },
            { texto: incierto ? COPY.reintentar : 'Enviar la corrección', ocupado: s.enviando, deshabilitado: !s.sePuedeEnviar },
          ],
        },
    [() => s.editar({ tipo: 'cargar', valores: borradorDeRespuestas(secciones, vigentes) }), () => (incierto ? s.enviar('borrador') : setPorQue(true))],
  );
  return (
    <View style={estilos.pantalla}>
      <AvisosDeLaSolicitud s={s} ir={ir} volver={volver} revisar={una.abrirVarias} />
      <DeQuien token={token} persona={request.professional} dice="Se lo respondiste a" debajo={`El ${fecha(response.submittedAt)}`} />
      {response.transcription ? (
        <Texto clase="nota" color="tenue">
          {`${T.transcripcion(response.transcription.professional.displayName, fecha(response.transcription.loadedAt), fecha(response.transcription.confirmedAt))} ${T.corregisteAntes(response.transcription.correctedFieldCodes.length)}`}
        </Texto>
      ) : null}
      {s.sinAccion ? null : (
        <Texto clase="lectura" color="tenue">
          Si algo cambió, tocá esa respuesta.
        </Texto>
      )}
      <ListaDeRespuestas partes={partes} conTitulos={partes.length > 1} alTocar={s.sinAccion ? undefined : una.abrir} />
      {response.rectifications.length > 0 ? <Historia s={s} response={response} /> : null}
      {una.hoja}
      <Hoja
        visible={porQue}
        titulo="¿Por qué lo corregís?"
        nota={`Lo lee ${request.professional.displayName}, junto con la corrección.`}
        alCerrar={() => setPorQue(false)}
        pie={<Boton texto="Enviar la corrección" tipo="principal" alto="grande" ocupado={s.enviando} deshabilitado={s.motivo.trim() === '' || !s.sePuedeEnviar} alTocar={() => s.enviar('borrador')} />}
      >
        <Campo etiqueta="El motivo" value={s.motivo} onChangeText={s.escribirMotivo} maxLength={LARGO_MAXIMO_DEL_MOTIVO_DE_RECTIFICACION} multiline placeholder="Por ejemplo: cambié de horario" />
        <ListaDeCambios cambios={cambios} />
        <Texto clase="nota" color="tenue">
          {F.rectificarConservaHistoria}
        </Texto>
      </Hoja>
    </View>
  );
}

interface Version {
  readonly clave: string;
  readonly titulo: string;
  readonly detalle: string;
  readonly respuestas: readonly RespuestaDeCampoV2Entrada[];
  readonly cambios: readonly Cambio[] | null;
}

/** Cada versión de la respuesta, de la última a la primera: cuándo, por qué y qué cambió. */
function Historia({ s, response }: { readonly s: SolicitudLista; readonly response: RespuestaDeFormularioV2 }) {
  const secciones = s.datos.plantilla.sections;
  const { request } = s.datos.detalle;
  const [abierta, setAbierta] = useState<string | null>(null);
  const vigente = response.effectiveView.kind === 'RECTIFIED' ? response.effectiveView.rectificationId : response.effectiveView.kind === 'ORIGINAL' ? 'original' : null;
  const versiones: Version[] = [
    { clave: 'original', titulo: 'Tu primera respuesta', detalle: fecha(response.submittedAt), respuestas: response.original.answers, cambios: null },
    ...response.rectifications.map((c) => {
      const antes = c.previousRectificationId ? (response.rectifications.find((x) => x.rectificationId === c.previousRectificationId)?.answers ?? response.original.answers) : response.original.answers;
      return { clave: c.rectificationId, titulo: F.correccion, detalle: `${fecha(c.recordedAt)} · ${c.reason}`, respuestas: c.answers, cambios: cambiosEntre(secciones, antes, c.answers) };
    }),
  ].reverse();
  const v = versiones.find((x) => x.clave === abierta);
  return (
    <Seccion titulo="Lo que fue cambiando">
      <View>
        {versiones.map((x) => (
          <Renglon key={x.clave} titulo={x.clave === vigente ? `${x.titulo} · ${F.vigente.toLocaleLowerCase('es-AR')}` : x.titulo} detalle={x.detalle} alTocar={() => setAbierta(x.clave)} />
        ))}
      </View>
      <Hoja visible={v !== undefined} titulo={v?.titulo ?? ''} nota={v?.detalle} alCerrar={() => setAbierta(null)}>
        {v?.cambios && v.cambios.length > 0 ? (
          <>
            <ListaDeCambios cambios={v.cambios} />
            <Texto clase="nota" color="tenue">
              Así quedó entera:
            </Texto>
          </>
        ) : null}
        {v ? <ListaDeRespuestas partes={respuestasParaTocar(secciones, request, v.respuestas, null)} /> : null}
      </Hoja>
    </Seccion>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  cambios: { gap: ESPACIO.medio },
  cambio: { gap: 2, paddingLeft: ESPACIO.medio, borderLeftWidth: 2, borderLeftColor: C.lineaFuerte },
}));
