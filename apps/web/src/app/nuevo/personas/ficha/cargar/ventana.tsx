'use client';

/**
 * Un pedido, por dentro: cargarlo con ella en la charla, lo que se cargó mientras espera que lo confirme, y lo que respondió.
 * - **Lo cargado no es una respuesta** hasta que ella lo confirma: lo dice arriba y en los pasos. Mientras espera se puede cambiar o
 *   retirar. Lo que quede sin contestar no frena el envío: lo completa ella al confirmar.
 * - **Lo que la API rechazaría se dice en su pregunta** antes de mandarlo, con las reglas del dominio, y abre su tema.
 * - **Si cambió mientras tanto** (lo confirmó, lo rechazó, se cargó en otra pantalla) se vuelve a leer y lo escrito sigue.
 * - La parte de hábitos viene con los que comparte con quien mira, para preguntarle si siguen igual; solo si no se tocó nada.
 */
import { COPY_HABITOS, type RespuestaDeCampoV2Entrada, type SolicitudAValidar, type VersionDePlantillaV2 } from '@be/domain';
import { useEffect, useMemo, useState } from 'react';
import { conRespuesta, mensajesPorCampo, respuestasParaEnviar, revisarAntesDeEnviar } from '../../../../pro/advisees/forms/formulario-de-inicio';
import { precargaAlCargar, preguntaPorLosHabitosAlCargar } from '../../../../pro/advisees/forms/sus-habitos';
import { useSolicitudes, useSusHabitos, useUnaSolicitud } from '../../../datos/contexto';
import { useCargarloJuntos, usePreguntas, type NoSeCargo } from '../../../datos/pedidos';
import { Falla } from '../../../piezas/falla';
import { Novedad } from '../../../piezas/novedad';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDiaDe } from '../../lectura';
import { nombreDePila } from '../cabeza/mensajes';
import { enMinuscula } from '../pedir/pedido';
import { MientrasLlega } from '../contexto/piezas';
import { useFicha } from '../usar-ficha';
import './cargar.css';
import { conLoEscrito, elQueSigue, lasNecesarias, lasQueNoSeEntienden, losTemas, sinElRenglon, type Escritos } from './cargar';
import { Formulario, type Cuantas } from './formulario';
import { LoCargado, LoDicho, LoQueRespondio } from './lo-dicho';

type Respuestas = readonly RespuestaDeCampoV2Entrada[];
const NADA: Respuestas = [];
const NO_SE_ENTIENDE = 'Quedó algo escrito que no se entiende.';

export function VentanaDeCargar({ solicitudId, alCerrar }: { solicitudId: string; alCerrar: () => void }) {
  const ficha = useFicha();
  const { nombre, identidadId, hoy, zona, avisar, avisarSinAcceso } = ficha;
  const solicitudes = useSolicitudes(ficha);
  const { lectura, releer } = useUnaSolicitud(ficha, solicitudId);
  const d = lectura.tipo === 'lista' ? lectura.valor : null;
  const preguntas = usePreguntas(ficha, d?.request.templateId ?? null, d?.request.templateVersionId ?? null);
  const version = preguntas.lectura.tipo === 'lista' ? preguntas.lectura.valor : null;
  const { guardando, cargar, retirar } = useCargarloJuntos(ficha, solicitudId);

  /** Lo que se fue contestando; `null`: no se tocó nada. */
  const [tocadas, setTocadas] = useState<Respuestas | null>(null);
  const [deSusHabitos, setDeSusHabitos] = useState<{ readonly respuestas: Respuestas; readonly declaradosEl: string } | null>(null);
  const [escritos, setEscritos] = useState<Escritos>({});
  const [cambiando, setCambiando] = useState(false);
  const [cuantas, setCuantas] = useState<Cuantas>('necesarias');
  const [temaId, setTemaId] = useState<string | null>(null);
  /** La que hay que corregir, para dejarla a la vista. Cada pedido es un objeto nuevo: insistir vuelve a llevar. */
  const [porVer, setPorVer] = useState<{ readonly pregunta: string } | null>(null);
  const [repasando, setRepasando] = useState(false);
  const [retirando, setRetirando] = useState(false);
  /** Se quiso mandar: desde ahí lo que hay que corregir está a la vista. */
  const [revisado, setRevisado] = useState(false);
  const [deLaApi, setDeLaApi] = useState<NoSeCargo['problemas']>(undefined);
  const [falla, setFalla] = useState<NoSeCargo | null>(null);
  const [dice, setDice] = useState<string | null>(null);

  const quien = nombreDePila(nombre) ?? 'La persona';
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  const cargado = d?.proposal ?? null;
  const esperaRespuesta = d !== null && d.response === null;
  /** Lo que se había cargado y ya no está: lo retiró quien mira, o ella dijo que no era así. */
  const seDeshizo = d && !cargado ? d.lastProposalOutcome : null;
  const esMio = d?.request.professional.identityId === identidadId;
  const seCarga = esperaRespuesta && d.respondable && esMio && (cargado === null || cambiando);
  const iniciales = cargado?.answers ?? deSusHabitos?.respuestas ?? NADA;
  const respuestas = tocadas ?? iniciales;
  const solicitud: SolicitudAValidar | null = d?.request ?? null;

  const lo = useMemo(() => {
    if (!version || !solicitud || !seCarga) return null;
    const aMandar = respuestasParaEnviar(version.sections, respuestas);
    const revision = revisarAntesDeEnviar(version.sections, solicitud, aMandar);
    const sinEntender = lasQueNoSeEntienden(escritos, version.sections, respuestas);
    const problemas = [...revision.bloqueantes, ...(deLaApi ?? [])];
    const mensajes = new Map(revisado ? mensajesPorCampo(problemas) : []);
    if (revisado) for (const c of sinEntender) mensajes.set(c, [...(mensajes.get(c) ?? []), NO_SE_ENTIENDE]);
    const aCorregir = [...new Set([...problemas.map((p) => p.fieldCode), ...sinEntender])];
    const necesarias = lasNecesarias(version, solicitud, respuestas);
    const todos = losTemas(version.sections, solicitud, respuestas, null);
    // Lo que hay que corregir se ve siempre, aunque no sea de lo necesario.
    const temas = cuantas === 'todas' ? todos : losTemas(version.sections, solicitud, respuestas, new Set([...necesarias, ...(revisado ? aCorregir : [])]));
    return { aMandar, mensajes, aCorregir, necesarias, temas, hayMas: todos.some((t) => t.preguntas.some((c) => !necesarias.has(c))) };
  }, [version, solicitud, seCarga, respuestas, escritos, revisado, deLaApi, cuantas]);

  const tema = lo ? (lo.temas.find((t) => t.codigo === temaId) ?? lo.temas[0] ?? null) : null;
  const sigue = lo && tema ? elQueSigue(lo.temas, tema.codigo, respuestas) : null;
  const sinGuardar = seCarga && (tocadas !== null || Object.keys(escritos).length > 0);

  const responder = (pregunta: string, valor: Parameters<typeof conRespuesta>[3]) => {
    if (!version) return;
    setTocadas((t) => conRespuesta(version.sections, t ?? iniciales, pregunta, valor));
    setDeLaApi((p) => p?.filter((x) => x.fieldCode !== pregunta));
    setDice(null);
  };
  const repasar = () => {
    setRevisado(true);
    if (!lo) return;
    const conProblema = lo.aCorregir[0];
    if (conProblema === undefined) return setRepasando(true);
    irA(conProblema);
  };
  /** Abre su tema y la deja a la vista. */
  const irA = (pregunta: string) => {
    if (!lo?.temas.some((t) => t.preguntas.includes(pregunta))) setCuantas('todas');
    setTemaId(version?.sections.find((s) => s.fields.some((c) => c.fieldCode === pregunta))?.sectionCode ?? null);
    setPorVer({ pregunta });
  };
  const terminar = (texto: string) => {
    setTocadas(null);
    setEscritos({});
    setCambiando(false);
    setRepasando(false);
    setRevisado(false);
    setDeLaApi(undefined);
    setDice(texto);
  };
  const noSePudo = (r: NoSeCargo) => {
    setFalla(r);
    if (r.sinAcceso) avisarSinAcceso();
    if (r.problemas && r.problemas.length > 0) {
      setDeLaApi(r.problemas);
      setRevisado(true);
      setRepasando(false);
      irA(r.problemas[0]!.fieldCode);
    }
    if (r.cambio) {
      setDice(null);
      setRetirando(false);
      releer(true);
      solicitudes.releer(true);
    }
  };
  const mandar = async () => {
    if (!lo || !d || guardando || lo.aMandar.length === 0) return;
    setFalla(null);
    const r = await cargar(cargado?.version ?? null, lo.aMandar, d.request.professional);
    if (!r) return;
    if ('noSePudo' in r) return noSePudo(r);
    terminar(cargado ? 'Listo: ve los cambios en su app.' : `Listo: ${quien} lo tiene en su app para confirmarlo.`);
  };
  const sacarlo = async () => {
    if (!cargado || guardando) return;
    setFalla(null);
    const r = await retirar(cargado);
    if (!r) return;
    if ('noSePudo' in r) return noSePudo(r);
    avisar({ texto: 'Retiraste lo que cargaste. El pedido sigue esperando su respuesta.' });
    alCerrar();
  };
  const cerrar = () => {
    if (falla?.enDuda) releer(true);
    alCerrar();
  };

  const formulario = d ? d.request.templateName : null;
  const titulo = !formulario ? 'Un pedido' : seCarga ? `${formulario}, con ${quien}` : d?.response ? `Lo que respondió en «${formulario}»` : formulario;
  const bajada = !d ? null : seCarga ? 'Preguntás y tocás. Nada queda en su perfil hasta que lo confirme.' : `Se lo pediste el ${dia(d.request.createdAt)} · ${d.request.purpose}`;
  const seguir = sigue ? `Seguir con ${enMinuscula(sigue.titulo)}` : null;
  return (
    <Ventana
      titulo={titulo}
      bajada={bajada}
      ancho="grande"
      enviando={guardando}
      sinGuardar={sinGuardar ? 'lo que cargaste' : null}
      enDuda={falla?.enDuda ?? false}
      queMuestra={repasando ? 'repaso' : seCarga ? (tema?.codigo ?? '') : cargado ? 'cargado' : 'respuesta'}
      alCerrar={cerrar}
      pie={
        seCarga && lo && tema ? (
          <>
            <span className="be-ventana__estado" role="status">
              {repasando ? `Lo que quede sin contestar lo completa ${quien} al confirmar.` : revisado && lo.aCorregir.length > 0 ? (lo.aCorregir.length === 1 ? 'Hay 1 respuesta para corregir.' : `Hay ${lo.aCorregir.length} respuestas para corregir.`) : ''}
            </span>
            {repasando ? (
              <button key="volver" type="button" className="be-boton be-boton--secundario" disabled={guardando} onClick={() => setRepasando(false)}>
                Volver a las preguntas
              </button>
            ) : seguir ? (
              <button key="repasar" type="button" className="be-boton be-boton--secundario" onClick={repasar}>
                Repasar y enviar
              </button>
            ) : (
              <Cancelar key="cancelar" />
            )}
            {repasando ? (
              <button key="enviar" type="button" className="be-boton" aria-disabled={guardando || lo.aMandar.length === 0 || undefined} onClick={() => void mandar()}>
                {guardando ? 'Enviando…' : falla ? 'Reintentar' : cargado ? 'Guardar los cambios' : 'Enviar para que lo confirme'}
              </button>
            ) : (
              <button key="seguir" type="button" className="be-boton" onClick={() => (sigue ? setTemaId(sigue.codigo) : repasar())}>
                {seguir ?? 'Repasar y enviar'}
              </button>
            )}
          </>
        ) : esperaRespuesta && cargado && esMio ? (
          retirando ? (
            <>
              <span className="be-ventana__estado">¿Lo retirás? Se borra y deja de verlo en su app.</span>
              <button key="no" type="button" className="be-boton be-boton--secundario" disabled={guardando} onClick={() => setRetirando(false)}>
                Dejarlo
              </button>
              <button key="si" type="button" className="be-boton" aria-disabled={guardando || undefined} onClick={() => void sacarlo()}>
                {guardando ? 'Retirando…' : 'Sí, retirarlo'}
              </button>
            </>
          ) : (
            <>
              <button key="retirar" type="button" className="be-boton be-boton--quieto" onClick={() => setRetirando(true)}>
                Retirar lo cargado
              </button>
              <button
                key="cambiar"
                type="button"
                className="be-boton be-boton--secundario"
                onClick={() => {
                  setDice(null);
                  setFalla(null);
                  setCambiando(true);
                }}
              >
                Cambiar algo
              </button>
            </>
          )
        ) : null
      }
    >
      <MientrasLlega lectura={lectura} que="el pedido" releer={releer}>
        {(p) => (
          <MientrasLlega lectura={preguntas.lectura} que="las preguntas" releer={preguntas.releer}>
            {(v) => (
              <>
                {/* Si al volver a leer se ve qué pasó, se dice eso y no que falló. */}
                {falla && !(falla.cambio && (p.response || seDeshizo)) ? <Falla texto={falla.noSePudo} alCerrar={() => setFalla(null)} /> : null}
                {falla?.cambio && p.response ? (
                  <p className="be-aparte be-charla__aviso" role="status">
                    Lo respondió mientras tanto: vale lo que ves acá.{tocadas === null ? '' : ' Lo que cambiaste no se mandó.'}
                  </p>
                ) : null}
                <Novedad dice={dice} />
                {p.response ? <LoQueRespondio solicitud={p.request} respuesta={p.response} secciones={v.sections} /> : null}
                {esperaRespuesta && cargado && !cambiando ? <LoCargado cargado={cargado} secciones={v.sections} quien={quien} /> : null}
                {esperaRespuesta && !cargado && !seCarga ? <p className="be-vacio">Todavía no lo respondió, y ahora no se puede cargar: puede haber cambiado su permiso.</p> : null}
                {seCarga && preguntaPorLosHabitosAlCargar({ secciones: v.sections, hayPropuesta: cargado !== null, tocado: tocadas !== null || deSusHabitos !== null }) ? <TraerSusHabitos version={v} solicitud={p.request} alTraer={setDeSusHabitos} /> : null}
                {seCarga && deSusHabitos && !cargado ? <p className="be-aparte be-charla__aviso">{COPY_HABITOS.web.precargados(dia(deSusHabitos.declaradosEl))}</p> : null}
                {seCarga && seDeshizo && (tocadas === null || falla?.cambio) ? (
                  <p className="be-aparte be-charla__aviso">
                    {seDeshizo.outcome === 'REJECTED' ? `El ${dia(seDeshizo.resolvedAt)} dijo que lo que habías cargado no era correcto, y se borró. ` : `Retiraste lo que habías cargado el ${dia(seDeshizo.loadedAt)}. `}
                    {tocadas === null ? 'Podés cargarlo de nuevo.' : 'Lo que cambiaste sigue acá, sin mandar.'}
                  </p>
                ) : null}
                {lo && tema && !repasando ? (
                  <Formulario
                    version={v}
                    solicitud={p.request}
                    respuestas={respuestas}
                    temas={lo.temas}
                    tema={tema}
                    necesarias={lo.necesarias}
                    hayMas={lo.hayMas}
                    cuantas={cuantas}
                    mensajes={lo.mensajes}
                    porVer={porVer}
                    escritos={escritos}
                    alElegirTema={setTemaId}
                    alElegirCuantas={setCuantas}
                    responder={responder}
                    alEscribir={(clave, texto) => setEscritos((e) => conLoEscrito(e, clave, texto))}
                    alQuitarElRenglon={(pregunta, i) => setEscritos((e) => sinElRenglon(e, pregunta, i))}
                  />
                ) : null}
                {lo && repasando ? (
                  <Repaso
                    version={v}
                    respuestas={lo.aMandar}
                    faltan={[...lo.necesarias].filter((c) => !lo.aMandar.some((r) => r.fieldCode === c))}
                    alCambiar={(codigo) => {
                      if (!lo.temas.some((t) => t.codigo === codigo)) setCuantas('todas');
                      setTemaId(codigo);
                      setRepasando(false);
                    }}
                  />
                ) : null}
              </>
            )}
          </MientrasLlega>
        )}
      </MientrasLlega>
    </Ventana>
  );
}

function Repaso({ version, respuestas, faltan, alCambiar }: { version: VersionDePlantillaV2; respuestas: Respuestas; faltan: readonly string[]; alCambiar: (tema: string) => void }) {
  if (respuestas.length === 0) return <p className="be-vacio">Todavía no hay nada cargado.</p>;
  return (
    <LoDicho
      secciones={version.sections}
      respuestas={respuestas}
      tambien={faltan}
      alLado={(tema) => (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => alCambiar(tema)}>
          Cambiar
          <span className="visualmente-oculto"> algo de «{version.sections.find((s) => s.sectionCode === tema)?.title}»</span>
        </button>
      )}
    />
  );
}

/** Se leen solo si este formulario pregunta por ellos. Si no los comparte o no se pudo, se pregunta como todo lo demás. */
function TraerSusHabitos({ version, solicitud, alTraer }: { version: VersionDePlantillaV2; solicitud: SolicitudAValidar; alTraer: (p: { readonly respuestas: Respuestas; readonly declaradosEl: string } | null) => void }) {
  const { lectura } = useSusHabitos(useFicha());
  const suyos = lectura.tipo === 'lista' ? lectura.valor.habitos : null;
  useEffect(() => {
    const hay = precargaAlCargar(version.sections, solicitud, suyos);
    if (hay) alTraer(hay);
  }, [version, solicitud, suyos, alTraer]);
  return null;
}
