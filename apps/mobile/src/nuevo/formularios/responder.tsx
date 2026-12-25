/**
 * Responder un formulario: quién lo pide y para qué, las preguntas de a una, y el repaso, que es donde se envía.
 *
 * - **Primero se sabe qué es.** Quién lo pide, para qué, qué temas toca y que se puede no responder. Desde ahí se empieza, o
 *   se entra directo a un tema.
 * - **Se sigue donde se dejó:** lo escrito queda guardado en el teléfono, y al volver se retoma en la primera sin responder.
 * - **Lo obligatorio se pide al final,** junto y seguido: el botón del repaso lleva a lo que falta.
 */
import { CODIGO_DE_LA_PARTE_DE_HABITOS, COPY, COPY_FORMULARIOS as F, COPY_FORMULARIOS_V2 as V } from '@be/domain';
import { useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { dia } from '../../formato';
import type { Ir } from '../../navegacion';
import type { SolicitudLista } from '../../pantallas/formularios';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { AvisosDeLaSolicitud, DeQuien, enCurso } from './avisos';
import { useCambiarUna } from './cambiar-una';
import { claveDelPaso, dondeSeguir, pasosDelFormulario, respuestasParaTocar } from './recorrido';
import { ListaDeRespuestas } from './respuestas';
import { UnaPorUna } from './una-por-una';

export const REPASO = 'repaso';

export function Responder({
  s,
  token,
  lugar,
  irA,
  ir,
  volver,
}: {
  readonly s: SolicitudLista;
  readonly token: string;
  /** `null`: la portada. Si no, el paso que se ve, o `REPASO`. */
  readonly lugar: string | null;
  readonly irA: (lugar: string | null) => void;
  readonly ir: Ir;
  readonly volver: () => void;
}) {
  const f = enCurso(s);
  const una = useCambiarUna(f);
  /** Si al repaso se llegó desde la portada, «Atrás» vuelve ahí y no a la última pregunta. */
  const desdeLaPortada = useRef(false);
  const pasos = pasosDelFormulario(s.partes, s.visibles, s.habitosDesde ? CODIGO_DE_LA_PARTE_DE_HABITOS : null);
  const avisos = <AvisosDeLaSolicitud s={s} ir={ir} volver={volver} revisar={una.abrirVarias} />;
  const enLaPregunta = lugar !== null && lugar !== REPASO && !s.sinAccion;
  return (
    <>
      {enLaPregunta ? (
        <UnaPorUna f={f} pasos={pasos} clave={lugar} cargadaDesde={s.habitosDesde} arriba={s.estado.problema || s.sinProteger ? avisos : null} alCambiar={una.abrir} irA={irA} alTerminar={() => {
            desdeLaPortada.current = false;
            irA(REPASO);
          }} textoDelFinal={V.repasar} alSalir={() => irA(null)} />
      ) : lugar === REPASO || (s.sinAccion && s.respuestas.length > 0) ? (
        <Repaso s={s} avisos={avisos} alCambiar={una.abrir} responderLasQueFaltan={() => una.abrirVarias(s.faltan)} atras={() => irA(pasos.length > 0 && !desdeLaPortada.current ? claveDelPaso(pasos[pasos.length - 1]!) : null)} />
      ) : (
        <Portada s={s} token={token} avisos={avisos} pasos={pasos} irA={(destino) => {
            desdeLaPortada.current = destino === REPASO;
            irA(destino);
          }} />
      )}
      {una.hoja}
    </>
  );
}

const preguntas = (n: number): string => (n === 1 ? '1 pregunta' : `${n} preguntas`);

function Portada({ s, token, avisos, pasos, irA }: { readonly s: SolicitudLista; readonly token: string; readonly avisos: ReactNode; readonly pasos: ReturnType<typeof pasosDelFormulario>; readonly irA: (lugar: string) => void }) {
  const { request } = s.datos.detalle;
  const respondidas = new Set(s.respuestas.map((r) => r.fieldCode));
  const empezado = s.hayAlgoPropio && respondidas.size > 0;
  const primera = pasos[0] ? claveDelPaso(pasos[0]) : null;
  const sigue = empezado ? (dondeSeguir(pasos, respondidas) ?? REPASO) : primera;
  const temas = s.partes.flatMap((parte) => {
    const suyos = pasos.filter((p) => p.parte === parte.indice);
    const n = suyos.reduce((suma, p) => suma + (p.tipo === 'pregunta' ? 1 : p.codigos.length), 0);
    return n === 0 ? [] : [{ parte, n, clave: claveDelPaso(suyos[0]!), cargada: suyos[0]!.tipo === 'parte-cargada' }];
  });
  usePieDeLaPantalla(
    s.sinAccion || !sigue ? null : { botones: [...(empezado ? [{ texto: 'Ver lo que respondí' }] : []), { texto: empezado ? 'Seguir' : 'Empezar' }] },
    [...(empezado ? [() => irA(REPASO)] : []), () => irA(sigue!)],
  );
  return (
    <View style={estilos.pantalla}>
      {avisos}
      <DeQuien token={token} persona={request.professional} dice="Te lo pide" debajo={dia(request.createdAt)} />
      <View style={estilos.textos}>
        <Texto clase="nota" color="tenue">
          Para qué
        </Texto>
        <Texto clase="lectura">{request.purpose}</Texto>
      </View>
      {temas.length > 1 ? (
        <Seccion titulo="Qué te va a preguntar">
          <View>
            {temas.map((t) => (
              <Renglon key={t.parte.sectionCode} titulo={t.parte.titulo} detalle={t.cargada ? 'Ya lo respondiste: decís si sigue igual' : preguntas(t.n)} alTocar={s.sinAccion ? undefined : () => irA(t.clave)} etiqueta={`Empezar por ${t.parte.titulo}, ${preguntas(t.n)}`} />
            ))}
          </View>
        </Seccion>
      ) : temas[0] ? (
        <Texto clase="lectura" color="tenue">
          {preguntas(temas[0].n)}
        </Texto>
      ) : null}
      <Texto clase="nota" color="tenue">
        {`${F.podesNoResponder} ${F.loQueRespondesEsTuyo}`}
      </Texto>
    </View>
  );
}

function Repaso({ s, avisos, alCambiar, responderLasQueFaltan, atras }: { readonly s: SolicitudLista; readonly avisos: ReactNode; readonly alCambiar: (fieldCode: string) => void; readonly responderLasQueFaltan: () => void; readonly atras: () => void }) {
  const { request } = s.datos.detalle;
  const partes = respuestasParaTocar(s.datos.plantilla.sections, request, s.respuestas, null);
  const faltan = s.faltan.length;
  const incierto = s.estado.problema?.incierto === true;
  // Con un envío que quizás llegó, lo único que corresponde es reintentar el mismo.
  const primero = faltan > 0 && !incierto;
  usePieDeLaPantalla(
    s.sinAccion
      ? null
      : {
          nota: primero ? V.faltanPorResponder(faltan) : null,
          botones: [
            { texto: 'Atrás', deshabilitado: s.enviando },
            primero ? { texto: faltan === 1 ? 'Responderla' : 'Responderlas' } : { texto: incierto ? COPY.reintentar : F.enviarRespuesta, ocupado: s.enviando, deshabilitado: !s.sePuedeEnviar || s.respuestas.length === 0 },
          ],
        },
    [atras, primero ? responderLasQueFaltan : () => s.enviar('borrador')],
  );
  return (
    <View style={estilos.pantalla}>
      <View style={estilos.textos}>
        <Texto clase="pantalla" accessibilityRole="header">
          {s.sinAccion ? 'Lo que habías respondido' : V.repaso}
        </Texto>
        {s.sinAccion ? null : (
          <Texto clase="lectura" color="tenue">
            {`Así lo va a leer ${request.professional.displayName}. Tocá una respuesta para cambiarla.`}
          </Texto>
        )}
      </View>
      {avisos}
      <ListaDeRespuestas partes={partes} conTitulos={partes.length > 1} alTocar={s.sinAccion ? undefined : alCambiar} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.grande },
  textos: { gap: ESPACIO.minimo },
}));
