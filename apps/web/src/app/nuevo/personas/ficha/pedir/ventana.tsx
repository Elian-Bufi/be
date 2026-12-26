'use client';

/**
 * Pedirle información: qué formulario, para qué, en qué área y con qué preguntas. Puede responderlo sola en su app o cargarse con ella
 * en la charla (`cargar/`), que es el mismo pedido.
 * - **Ella lee para qué se lo piden,** así que se escribe siempre. Se propone uno y se cambia; lo que se escribió no se pisa al elegir otro
 *   formulario.
 * - **Si ya se le pidió ese formulario y no lo respondió, se dice.** Se puede mandar otro igual; en la charla se sigue sobre el que hay.
 * - **«Tus hábitos» va aparte.** Con uno de un área se ofrece sumarlo: son dos pedidos, y si el segundo no sale se dice cuál quedó.
 */
import { propositoSugerido, type VersionDePlantillaV2 } from '@be/domain';
import { useState } from 'react';
import { Retrato } from '../../../../../components/retrato';
import { marcadoPorOmision } from '../../../../pro/advisees/forms/formulario-de-inicio';
import { habitosParaSumar, marcadaPorOmision, mensajeDelEnvio, motivoDeLaSugerencia, pedidoDeHabitos, sugerenciaDelCajon, type LecturaDeLoQueSabe } from '../../../../pro/advisees/forms/sumar-habitos';
import { useSolicitudes, useSusHabitos } from '../../../datos/contexto';
import { useFormularios, usePedirFormulario, usePreguntas } from '../../../datos/pedidos';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Campo, Casilla } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { AREA, AREAS, elDiaDe, type Area } from '../../lectura';
import { IconoDelArea } from '../../pulso';
import { nombreDePila } from '../cabeza/mensajes';
import { Plegable } from '../contexto/piezas';
import { useFicha } from '../usar-ficha';
import { asiLeLlega, conCualSeEmpieza, CUANTO_ENTRA_EN_EL_PARA_QUE, cuantasPreguntas, cuerpoDelPedido, enMinuscula, loQuePaso, losQueSePuedenPedir, mismasPreguntas, type Como, type LasPreguntas } from './pedido';
import './pedir.css';
import { QuePreguntas } from './preguntas';
import { Tarjetas } from './tarjetas';

const areaDe = (alcance: string | null): Area | null => AREAS.find((a) => AREA[a].alcance === alcance) ?? null;

export function VentanaDePedir({ area: desde = null, alCerrar }: { area?: Area | null; alCerrar: () => void }) {
  const ficha = useFicha();
  const { nombre, vinculos, areas, hoy, zona, avisar, abrir } = ficha;
  const catalogo = useFormularios(ficha);
  const pedidos = useSolicitudes(ficha);
  const habitos = useSusHabitos(ficha).lectura;
  const { guardando, pedir } = usePedirFormulario(ficha);
  const [como, setComo] = useState<Como>('en-su-app');
  const [elegidoId, setElegidoId] = useState<string | null>(null);
  const [areaElegida, setAreaElegida] = useState<Area | null>(desde);
  /** Lo que escribió quien mira; `null`: va el que se propone. */
  const [escrito, setEscrito] = useState<string | null>(null);
  const [cambiadas, setCambiadas] = useState<Readonly<Record<string, LasPreguntas>>>({});
  const [sumarlos, setSumarlos] = useState<boolean | null>(null);
  const [falta, setFalta] = useState(false);
  const [falla, setFalla] = useState<{ readonly texto: string; readonly enDuda: boolean } | null>(null);

  const quien = nombreDePila(nombre);
  const dia = (iso: string) => elDiaDe(iso, hoy, zona);
  const yaPedidos = pedidos.lectura.tipo === 'lista' ? pedidos.lectura.valor.solicitudes : [];
  const formularios = catalogo.lectura.tipo === 'lista' ? losQueSePuedenPedir(catalogo.lectura.valor, areas.map((a) => AREA[a].alcance)) : [];
  // Hasta saber qué se le pidió no se elige ninguno: cambiar de formulario solo, con la ventana ya a la vista, confunde.
  const listo = catalogo.lectura.tipo === 'lista' && pedidos.lectura.tipo !== 'cargando';
  const elegido = listo ? (formularios.find((p) => p.templateId === elegidoId) ?? conCualSeEmpieza(formularios, desde ? AREA[desde].alcance : null, yaPedidos)) : null;
  const paso = elegido ? loQuePaso(elegido, yaPedidos) : null;
  const espera = paso?.espera ? paso.pedido : null;
  const sobreElQueHay = como === 'juntos' && espera !== null;

  const preguntas = usePreguntas(ficha, elegido?.templateId ?? null, elegido?.latestVersionId ?? null);
  const version = preguntas.lectura.tipo === 'lista' ? preguntas.lectura.valor : null;
  const marcadas = version ? (cambiadas[version.templateVersionId] ?? deEntrada(version)) : null;
  const sugerido = elegido ? (propositoSugerido(elegido.key) ?? '') : '';
  const paraQue = escrito ?? sugerido;
  const area = areaDe(elegido?.domain ?? null) ?? (areaElegida && areas.includes(areaElegida) ? areaElegida : areas[0]!);

  const loQueSabe: LecturaDeLoQueSabe = habitos.tipo === 'lista' ? { tipo: 'listo', datos: habitos.valor.sabe } : habitos.tipo === 'cargando' ? habitos : { tipo: habitos.motivo === 'NO_ESTA' ? 'sin-acceso' : 'fallo' };
  const elDeHabitos = sobreElQueHay ? null : habitosParaSumar({ version, catalogo: catalogo.lectura.tipo === 'lista' ? catalogo.lectura.valor : null, lectura: loQueSabe });
  const sugerencia = sugerenciaDelCajon(loQueSabe, new Date().toISOString());
  const suma = elDeHabitos !== null && (sumarlos ?? marcadaPorOmision(sugerencia));
  const preguntasDeHabitos = usePreguntas(ficha, elDeHabitos?.templateId ?? null, elDeHabitos?.latestVersionId ?? null).lectura;

  const cerrar = () => {
    // Puede haber salido: la lista de pedidos se vuelve a leer, que es lo que dijo la pregunta.
    if (falla?.enDuda) pedidos.releer(true);
    alCerrar();
  };
  const mandar = async () => {
    if (guardando) return;
    if (sobreElQueHay) return abrir({ que: 'cargar', solicitudId: espera.formRequestId });
    if (!version || !marcadas || !elegido) return;
    setFalla(null);
    setFalta(!paraQue.trim() || marcadas.pedidas.length === 0);
    if (!paraQue.trim() || marcadas.pedidas.length === 0) return;
    if (suma && preguntasDeHabitos.tipo !== 'lista') return setFalla({ texto: 'Todavía no se pudo leer «Tus hábitos». Esperá un momento, o mandá este solo.', enDuda: false });
    const alcance = AREA[area].alcance;
    const r = await pedir(cuerpoDelPedido(version, alcance, paraQue, marcadas), suma && preguntasDeHabitos.tipo === 'lista' ? pedidoDeHabitos(preguntasDeHabitos.valor, alcance) : null);
    if (!r) return;
    if ('noSePudo' in r) {
      if (r.sinAcceso) ficha.avisarSinAcceso();
      return setFalla({ texto: r.noSePudo, enDuda: r.enDuda ?? false });
    }
    pedidos.releer(true);
    ficha.releer();
    const habitosNo = r.habitos && 'noSePudo' in r.habitos ? r.habitos : null;
    const verlos = { texto: 'Ver los pedidos', alTocar: () => abrir({ que: 'contexto', ver: 'pedidos' }) };
    if (habitosNo) avisar({ texto: mensajeDelEnvio({ formulario: elegido.name, sumaHabitos: true, area: { ok: true }, habitos: { ok: false, incierto: habitosNo.enDuda ?? false, motivo: habitosNo.noSePudo } }).texto, accion: verlos });
    if (como === 'juntos') return abrir({ que: 'cargar', solicitudId: r.solicitudId });
    if (!habitosNo) avisar({ texto: r.habitos ? `Listo: le mandaste «${elegido.name}» y «Tus hábitos».` : `Listo: le mandaste «${elegido.name}».`, accion: verlos });
    alCerrar();
  };

  const cambioLasPreguntas = version !== null && marcadas !== null && !mismasPreguntas(marcadas, deEntrada(version));
  const cambioElParaQue = escrito !== null && escrito.trim() !== sugerido && escrito.trim() !== '';
  const muestra = version && marcadas ? asiLeLlega(version.sections, marcadas.pedidas) : null;
  return (
    <Ventana
      titulo={quien ? `Pedir información a ${quien}` : 'Pedir información'}
      ancho="grande"
      enviando={guardando}
      sinGuardar={cambioLasPreguntas || cambioElParaQue || falla?.enDuda ? 'el pedido' : null}
      enDuda={falla?.enDuda ?? false}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          {elegido ? (
            <button type="submit" form="pedir-informacion" className="be-boton" aria-disabled={guardando || (!version && !sobreElQueHay) || undefined}>
              {guardando ? 'Enviando…' : falla ? 'Reintentar' : como === 'juntos' ? (sobreElQueHay ? 'Seguir con ese pedido' : 'Empezar a cargar') : 'Enviar el pedido'}
            </button>
          ) : null}
        </>
      }
    >
      {catalogo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(catalogo.lectura.motivo, 'los formularios')} reintentar={catalogo.releer} /> : null}
      {catalogo.lectura.tipo !== 'falla' && !listo ? <span className="be-espera be-pedir__espera" role="status" aria-label="Leyendo los formularios" /> : null}
      {listo && !elegido ? <p className="be-vacio">Hoy no hay ningún formulario para pedir en las áreas que ves.</p> : null}
      {elegido ? (
        <form
          id="pedir-informacion"
          className="be-pedir"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void mandar();
          }}
        >
          <div>
            {falla ? <Falla texto={falla.texto} /> : null}
            <Tarjetas
              titulo="Cómo"
              valor={como}
              opciones={[
                { valor: 'en-su-app', titulo: 'Que lo responda en su app', detalle: 'Cuando pueda, a su ritmo.' },
                { valor: 'juntos', titulo: 'Cargarlo ahora, en la charla', detalle: 'Preguntás y tocás; después lo confirma.' },
              ]}
              alElegir={(c) => {
                setComo(c);
                setFalla(null);
              }}
            />
            <Tarjetas
              titulo="Qué formulario"
              valor={elegido.templateId}
              opciones={formularios.map((p) => {
                const antes = loQuePaso(p, yaPedidos);
                const suArea = areaDe(p.domain);
                return {
                  valor: p.templateId,
                  titulo: p.name,
                  ...(suArea ? { icono: <IconoDelArea area={suArea} /> } : {}),
                  detalle: antes ? `Pedido el ${dia(antes.pedido.createdAt)} · ${antes.espera ? 'sin responder' : 'respondido'}` : [cuantasPreguntas(p.fieldCount), pedidos.lectura.tipo === 'lista' ? 'no se lo pediste' : null].filter(Boolean).join(' · '),
                };
              })}
              alElegir={(id) => {
                setElegidoId(id);
                setFalla(null);
                setFalta(false);
              }}
            />
            {espera ? (
              <div className="be-aparte" role="status">
                <p>{como === 'juntos' ? `Ya se lo pediste el ${dia(espera.createdAt)}: lo que carguen queda en ese pedido.` : `Se lo pediste el ${dia(espera.createdAt)} y todavía no lo respondió. Si mandás otro, le llegan los dos.`}</p>
                {como === 'juntos' ? null : (
                  <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'whatsapp' })}>
                    Recordárselo
                  </button>
                )}
              </div>
            ) : null}
            {sobreElQueHay ? null : (
              <>
                <div className="be-pedir__para-que">
                  <Campo etiqueta="Para qué lo necesitás" ayuda={`${quien ?? 'La persona'} lo lee arriba del formulario.`} valor={paraQue} alCambiar={setEscrito} maximo={CUANTO_ENTRA_EN_EL_PARA_QUE} error={falta && !paraQue.trim() ? 'Escribí para qué lo vas a usar.' : null} deshabilitado={guardando} />
                  {elegido.domain === null && areas.length > 1 ? (
                    <div>
                      <span aria-hidden="true">Área</span>
                      <Desplegable etiqueta="Desde qué área se lo pedís" valor={area} opciones={areas.map((a) => ({ valor: a, texto: AREA[a].nombre }))} alElegir={setAreaElegida} />
                    </div>
                  ) : null}
                </div>
                {elDeHabitos ? (
                  <Casilla marcada={suma} alCambiar={setSumarlos} detalle={[motivoDeLaSugerencia(sugerencia, dia), 'Su sueño, su día y su semana: le llega como otro pedido.'].filter(Boolean).join(' ')}>
                    Sumar «{elDeHabitos.name}»
                  </Casilla>
                ) : null}
                {preguntas.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(preguntas.lectura.motivo, 'las preguntas')} reintentar={preguntas.releer} /> : null}
                {version && marcadas ? (
                  <Plegable titulo="Qué preguntas van" nota={`${marcadas.pedidas.length} de ${version.sections.reduce((n, s) => n + s.fields.length, 0)} · ${marcadas.obligatorias.length} ${marcadas.obligatorias.length === 1 ? 'obligatoria' : 'obligatorias'}`} {...(falta && marcadas.pedidas.length === 0 ? { abierto: true } : {})}>
                    {falta && marcadas.pedidas.length === 0 ? (
                      <p className="be-campo__error" role="alert">
                        Elegí al menos una pregunta.
                      </p>
                    ) : null}
                    <QuePreguntas key={version.templateVersionId} secciones={version.sections} marcadas={marcadas} alCambiar={(m) => setCambiadas({ ...cambiadas, [version.templateVersionId]: m })} />
                  </Plegable>
                ) : null}
              </>
            )}
          </div>
          {como === 'juntos' ? <ComoSigue quien={quien} /> : <AsiLoVe quien={quien} yo={vinculos[0]?.professional.displayName ?? ''} formulario={elegido.name} paraQue={paraQue.trim()} {...(muestra ?? { primeras: [], quedan: 0 })} porPartes={(version?.sections.length ?? 0) > 1} leyendo={!muestra} />}
        </form>
      ) : null}
    </Ventana>
  );
}

function deEntrada(version: VersionDePlantillaV2): LasPreguntas {
  const { pedidas, requeridas } = marcadoPorOmision(version.sections);
  return { pedidas, obligatorias: requeridas };
}

/** Lo que le llega a su teléfono, mientras se arma. */
function AsiLoVe({ quien, yo, formulario, paraQue, primeras, quedan, porPartes, leyendo }: { quien: string | null; yo: string; formulario: string; paraQue: string; primeras: readonly string[]; quedan: number; porPartes: boolean; leyendo: boolean }) {
  return (
    <figure className="be-pedir__telefono">
      <figcaption className="be-nota">Así lo ve{quien ? ` ${quien}` : ''}</figcaption>
      <strong>{formulario}</strong>
      <p>
        <Retrato nombre={yo} tamano="chico" />
        <span>{paraQue ? `${yo} te lo pide para ${enMinuscula(paraQue)}` : `${yo} te lo pide`}</span>
      </p>
      {leyendo ? <span className="be-espera" /> : null}
      <ul>
        {primeras.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {quedan > 0 ? <small>{porPartes ? `y ${quedan} más, por partes` : `y ${quedan} más`}</small> : null}
    </figure>
  );
}

function ComoSigue({ quien }: { quien: string | null }) {
  return (
    <aside className="be-pedir__telefono" aria-label="Cómo sigue">
      <strong>Cómo sigue</strong>
      <ol>
        <li>Preguntás y vas tocando lo que contesta.</li>
        <li>{quien ?? 'La persona'} lo lee en su app: lo confirma, corrige algo o dice que no es así.</li>
        <li>Recién ahí queda en su perfil. Hasta entonces lo ven solo ustedes dos.</li>
      </ol>
    </aside>
  );
}
