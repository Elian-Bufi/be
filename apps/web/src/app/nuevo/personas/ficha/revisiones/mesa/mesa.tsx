'use client';

/**
 * Preparar una revisión (`?preparar=nutricion`): una mesa a pantalla entera, con lo que se mira a la izquierda y lo que se escribe a la
 * derecha, a la vista las dos a la vez. Cada una se corre por su lado: escribir el porqué no hace perder el gráfico.
 * - **Se guarda sola** y se cierra sin preguntar: el borrador sigue vivo (`borrador.ts`) y se retoma donde quedó.
 * - **En una pantalla angosta no entran las dos:** se pasa de una a otra, y marcar un tramo lleva a escribir.
 * - **Lo que falta para registrarla no apaga el botón:** al tocarlo se marca y se va al primero.
 */
import { ETIQUETA_DE_RESULTADO, type GraficoDelEnfoque } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mandarLaRevision, olvidarElBorrador, useBorrador, useElInforme } from '../../../../datos/borradores-de-revisiones';
import { useSusEvaluaciones } from '../../../../datos/objetivos-de-revisiones';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { leerLaBandeja, sacarDeLaBandeja, useBandeja, vaciarLaBandeja, claveDelElegido } from '../../../../../pro/advisees/resumen-del-area/bandeja';
import { marcasDelPeriodoNuevo } from '../../../../../pro/advisees/evidencia';
import { idLocalDe } from '../../../../../pro/advisees/informe/armado-reglas';
import { Falla } from '../../../../piezas/falla';
import { Segmento } from '../../../../piezas/segmento';
import { siNoEspera } from '../../../../piezas/si-no-espera';
import { Cancelar, Ventana } from '../../../../piezas/ventana';
import { AREA } from '../../../lectura';
import { IconoDelArea } from '../../../pulso';
import type { FichaAbierta } from '../../usar-ficha';
import type { AreaConRevision, Resultado, Seguimiento } from '../lectura';
import type { Tramo } from '../tiempo';
import type { LoLeido } from '../usar-lo-leido';
import { graficoDeLaBanda, lasBandas, type QueAreas } from './bandas';
import type { MirandoLaMesa } from './direccion';
import { ElPeriodo } from './el-periodo';
import { EnNumeros } from './en-numeros';
import { LoQueDecidis } from './lo-que-decidis';
import { LoQueSeMira } from './lo-que-se-mira';
import { LoQueViste } from './lo-que-viste';
import { LosRegistros } from './los-registros';
import { elObjetivoNuevo, loQueLeFaltaAlObjetivo } from './objetivo';
import { ObjetivoNuevo } from './objetivo-nuevo';
import { PieDeLaMesa } from './pie-de-la-mesa';
import { porQueYaNoEsta } from './dos-tomas-y-dos-fotos';
import { cuerpoDelRegistro, deLoMarcadoEnLaFicha, elPeriodoEnPalabras, EN_LA_BANDEJA, enBlanco, hayAlgo, HASTA_CUANTOS, loMarcado, loQueFalta, LUGAR, lugarDelVisto, paraGuardar, periodoDeEntrada, sumarVisto, vistoEn, conPeriodo, type LoEscrito, type Visto } from './reglas';
import { referenciasMarcadas } from './registros';
import { useLosRegistros } from './usar-los-registros';
import { useTomasYFotos } from './usar-tomas-y-fotos';
import './mesa.css';

export interface Registrada {
  readonly id: string;
  readonly area: AreaConRevision;
  readonly yAplicarla: boolean;
}
interface DeLaMesa {
  readonly ficha: FichaAbierta;
  readonly leido: LoLeido;
  readonly area: AreaConRevision;
  readonly mirando: MirandoLaMesa;
  readonly alMirar: (cambio: (m: MirandoLaMesa) => MirandoLaMesa) => void;
  readonly alCerrar: () => void;
  readonly alRegistrar: (r: Registrada) => void;
}
const SIN_VISTOS: readonly Visto[] = [];
const nombreDe = (r: Resultado): string => ETIQUETA_DE_RESULTADO[r];

export function LaMesa(props: DeLaMesa) {
  const { ficha, leido, area, alCerrar } = props;
  const informe = useElInforme(leido.quien);
  const seguimiento = leido.seguimientos.find((s) => s.area === area) ?? null;
  const { nombre } = AREA[area];
  const sinLeer = leido.fallas.find((f) => f.area === area);
  const falla = sinLeer ? { texto: textoDelPorQue(sinLeer.motivo, `las revisiones de ${nombre}`), reintentar: sinLeer.reintentar } : informe.lectura.tipo === 'falla' ? { texto: textoDelPorQue(informe.lectura.motivo, 'cómo se guarda esta revisión'), reintentar: informe.releer } : null;
  if (seguimiento?.estado === 'abierto' && !leido.pidiendo && informe.lectura.tipo === 'lista') return <Abierta {...props} seguimiento={seguimiento} conInforme={informe.lectura.valor} />;
  // Con el seguimiento cerrado o sin empezar no hay qué revisar: se dice, y no se arma una revisión que BE va a rechazar.
  const porQueNo = !leido.areas.includes(area)
    ? `${nombre} es de un área que no ves de esta persona.`
    : seguimiento?.estado === 'cerrado'
      ? `El seguimiento de ${nombre} está cerrado: no lleva más revisiones. Si activás un plan, empieza otro.`
      : seguimiento && seguimiento.estado === null
        ? `El seguimiento de ${nombre} todavía no empezó: empieza al activar el primer plan.`
        : null;
  if (falla || porQueNo) {
    return (
      <Ventana titulo={`Revisar ${nombre}`} retrato={<IconoDelArea area={area} tamano={20} />} ancho="chica" enLaDireccion alCerrar={alCerrar}>
        {falla ? <Falla texto={falla.texto} reintentar={falla.reintentar} /> : <p>{porQueNo}</p>}
      </Ventana>
    );
  }
  return (
    <Ventana titulo={`Revisión de ${nombre} de ${ficha.nombre}`} retrato={<IconoDelArea area={area} tamano={20} />} bajada="Leyendo lo registrado…" className="be-revisar-ventana" enLaDireccion alCerrar={alCerrar}>
      <LaMesaQueViene />
    </Ventana>
  );
}

const LaMesaQueViene = () => (
  <div className="be-revisar" aria-hidden="true">
    <div className="be-revisar__mira">
      <span className="be-espera be-revisar__espera" />
    </div>
    <div className="be-revisar__escribe">
      <span className="be-espera be-revisar__espera" />
    </div>
  </div>
);

function Abierta({ ficha, leido, area, mirando, alMirar, alCerrar, alRegistrar, seguimiento, conInforme }: DeLaMesa & { seguimiento: Seguimiento; conInforme: boolean }) {
  const { quien, hoy, comienzo, ejercicio } = leido;
  const inicial = useCallback((): LoEscrito => enBlanco(periodoDeEntrada(seguimiento.revisiones, comienzo, hoy)), [seguimiento.revisiones, comienzo, hoy]);
  const { borrador, foto, abrir } = useBorrador(quien, area, conInforme, hoy, inicial);
  useEffect(abrir, [abrir]);
  const { escrito, registrando } = foto;
  const quieto = registrando !== 'no';

  const [activo, setActivo] = useState<string | null>(null);
  const [lado, setLado] = useState<'mirar' | 'escribir'>('mirar');
  const [pidioRegistrar, setPidioRegistrar] = useState(false);
  const [noSePudo, setNoSePudo] = useState<string | null>(null);
  const [cambiandoElPeriodo, setCambiandoElPeriodo] = useState(false);
  const [descartando, setDescartando] = useState<'no' | 'pregunta' | 'va' | 'no-se-pudo'>('no');
  /** Lo que se tocó la primera vez: al volver a intentar después de un corte, vale lo mismo. */
  const laQuisoAplicar = useRef(false);
  /** A dónde va el foco cuando esté dibujado. */
  const [irA, setIrA] = useState<string | null>(null);
  useEffect(() => {
    if (!irA) return;
    const lugar = document.getElementById(irA);
    lugar?.focus();
    lugar?.closest('.be-campo, .be-revisar-visto, .be-revisar-resultados, .be-revisar-cuando, .be-revisar-objetivo, .be-revisar-abajo')?.scrollIntoView({ block: irA === LUGAR.registros ? 'start' : 'nearest' });
    setIrA(null);
  }, [irA]);

  // ─── Lo que se marcó «Para la revisión» en la ficha entra solo ───────────────────────────────
  const bandeja = EN_LA_BANDEJA[area];
  const { elegidos } = useBandeja(quien.id, bandeja);
  const [entraron, setEntraron] = useState(0);
  const listo = foto.lectura.tipo === 'lista' && escrito !== null;
  useEffect(() => {
    const ahora = borrador.ver().escrito;
    if (!listo || !ahora || quieto || elegidos.length === 0) return;
    // Se vuelve a mirar qué hay: si el efecto corre dos veces, la segunda no encuentra nada.
    const { escrito: con, entraron: entran } = deLoMarcadoEnLaFicha(leerLaBandeja(quien.id, bandeja).elegidos, ahora);
    if (entran.length === 0) return;
    borrador.cambiar(() => con);
    for (const x of entran) sacarDeLaBandeja(quien.id, bandeja, claveDelElegido(x));
    setEntraron((n) => n + entran.length);
  }, [listo, quieto, elegidos, borrador, quien.id, bandeja]);

  const sumar = useCallback(
    (armar: (e: LoEscrito) => Visto) => {
      const ahora = borrador.ver().escrito;
      if (!ahora) return;
      setLado('escribir');
      if (ahora.vistos.length >= HASTA_CUANTOS) return setNoSePudo(`Entran hasta ${HASTA_CUANTOS} cosas que viste: para sumar otra, sacá una.`);
      const nuevo = armar(ahora);
      borrador.cambiar((e) => sumarVisto(e, nuevo));
      setActivo(idLocalDe(nuevo));
      setIrA(lugarDelVisto(idLocalDe(nuevo), 'titulo'));
    },
    [borrador],
  );
  const contar = useCallback((grafico: GraficoDelEnfoque, dias: Tramo | null) => sumar((e) => vistoEn([grafico], e.periodo, dias)), [sumar]);
  const sumarDeADos = useCallback((v: Visto) => (borrador.ver().registrando === 'no' ? sumar(() => v) : undefined), [borrador, sumar]);
  const hay = useTomasYFotos(leido, escrito?.vistos ?? SIN_VISTOS, escrito?.periodo.hasta ?? hoy, sumarDeADos);
  const activar = useCallback((id: string | null) => {
    setActivo(id);
    if (!id) return;
    setLado('escribir');
    setIrA(lugarDelVisto(id, 'titulo'));
  }, []);
  // ─── Los registros del período, y los que se marcaron ────────────────────────────────────────
  const registros = useLosRegistros(quien, area, escrito?.periodo ?? null, hoy);
  const { candidatas } = registros;
  const [seQuitaron, setSeQuitaron] = useState(0);
  useEffect(() => {
    const ahora = borrador.ver().escrito;
    if (!candidatas || !ahora || quieto) return;
    // Con otro período, una marca de un registro que quedó afuera se saca y se dice; las demás siguen.
    const { quedan, quitadas } = marcasDelPeriodoNuevo(ahora.marcados, candidatas);
    if (quitadas === 0) return;
    borrador.cambiar((e) => ({ ...e, marcados: quedan }));
    setSeQuitaron(quitadas);
  }, [candidatas, quieto, borrador]);
  const verElDia = (dia: string) => {
    alMirar((m) => ({ ...m, dia }));
    setIrA(LUGAR.registros);
  };
  const marcado = useMemo(() => loMarcado(escrito?.vistos ?? []), [escrito?.vistos]);
  const evaluaciones = useSusEvaluaciones(quien, area, escrito?.resultado === 'CHANGE_OBJECTIVE');
  const susEvaluaciones = evaluaciones.lectura.tipo === 'lista' ? evaluaciones.lectura.valor : null;
  const queLeFalta = useCallback((e: LoEscrito) => loQueFalta(e, { conInforme, delObjetivo: loQueLeFaltaAlObjetivo(e.objetivo, area, susEvaluaciones), hoy, porQueYaNoEsta: (v) => porQueYaNoEsta(v, { tomas: hay.tomas, chequeos: hay.chequeos }) }), [conInforme, area, susEvaluaciones, hoy, hay.tomas, hay.chequeos]);
  const falta = useMemo(() => (escrito && pidioRegistrar ? queLeFalta(escrito) : []), [escrito, pidioRegistrar, queLeFalta]);

  const titulo = `Revisión de ${AREA[area].nombre} de ${ficha.nombre}`;
  const retrato = <IconoDelArea area={area} tamano={20} />;
  if (foto.lectura.tipo === 'falla') {
    return (
      <Ventana titulo={titulo} retrato={retrato} ancho="chica" enLaDireccion alCerrar={alCerrar}>
        <Falla texto={foto.lectura.motivo ? textoDelPorQue(foto.lectura.motivo, 'el borrador de esta revisión') : 'Se cortó la conexión y no pudimos ver si ya tenías algo escrito.'} reintentar={abrir} />
      </Ventana>
    );
  }
  if (!escrito) {
    return (
      <Ventana titulo={titulo} retrato={retrato} bajada="Leyendo lo registrado…" className="be-revisar-ventana" enLaDireccion alCerrar={alCerrar}>
        <LaMesaQueViene />
      </Ventana>
    );
  }

  const registrar = async (yAplicarla: boolean) => {
    setNoSePudo(null);
    if (registrando === 'no') {
      laQuisoAplicar.current = yAplicarla;
      setPidioRegistrar(true);
      const primero = queLeFalta(escrito)[0];
      if (primero) {
        setLado(primero.lugar === LUGAR.registros ? 'mirar' : 'escribir');
        const suyo = escrito.vistos.find((v) => primero.lugar.startsWith(`mesa-${idLocalDe(v)}-`));
        if (suyo) setActivo(idLocalDe(suyo));
        return setIrA(primero.lugar);
      }
      if (escrito.marcados.size > 0 && !candidatas) return setNoSePudo('Todavía no pudimos leer los registros que marcaste: fijate en «Día por día».');
    }
    const r = await borrador.registrar(
      async (e) => {
        // Se baja recién acá: trae el registro entero de los gráficos.
        const instantanea = conInforme ? await import('../../../../../pro/advisees/informe/instantanea').then((m) => m.armarLaInstantanea({ token: quien.token, asesoradoId: quien.id, sesionPerdida: quien.sesionPerdida }, paraGuardar(e, hoy).report, hoy)).catch(() => null) : null;
        const objetivo = e.resultado === 'CHANGE_OBJECTIVE' ? elObjetivoNuevo(e.objetivo, { area, evaluaciones: susEvaluaciones ?? [], porQue: e.porQue, hoy, zona: quien.zona, ahora: new Date().toISOString() }) : null;
        return cuerpoDelRegistro({ ...e, resultado: e.resultado as Resultado }, { area, zona: quien.zona, hoy, conInforme, registros: referenciasMarcadas(candidatas ?? [], e.marcados), objetivo, instantanea });
      },
      (cuerpo, intento) => mandarLaRevision(quien, area, cuerpo, intento),
    );
    if (r.como === 'no') setNoSePudo(r.texto);
    if (r.como === 'choque') {
      setLado('escribir');
      setNoSePudo('Todavía no la registramos: primero elegí con cuál seguís.');
    }
    if (r.como !== 'registrada') return;
    vaciarLaBandeja(quien.id, bandeja);
    olvidarElBorrador(quien.id, area);
    alRegistrar({ id: r.id, area, yAplicarla: laQuisoAplicar.current });
  };
  const descartar = async () => {
    setDescartando('va');
    const listoYa = await borrador.descartar();
    setDescartando(listoYa || borrador.ver().otro ? 'no' : 'no-se-pudo');
    if (!listoYa) return;
    setActivo(null);
    setPidioRegistrar(false);
    setEntraron(0);
  };
  const sinMarcar = () => {
    const ve: QueAreas = leido.areas.length > 1 ? (mirando.ve ?? area) : area;
    const [primera] = lasBandas(ve, mirando.comidas, { conPeso: leido.verAntropometria, conEjercicio: ejercicio !== null });
    const grafico = primera && graficoDeLaBanda(primera, ejercicio);
    if (grafico) contar(grafico, null);
    else setNoSePudo('No hay ningún gráfico con qué mostrarlo.');
  };
  const busca = seguimiento.objetivo;
  const mandando = registrando === 'mandando';
  const noLlega = escrito.periodo.hasta < hoy;
  return (
    <>
      <Ventana
        titulo={titulo}
        retrato={retrato}
        bajada={
          <>
            Lo nuevo es {elPeriodoEnPalabras(escrito.periodo, hoy)}. Lo anterior queda para comparar.{' '}
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" {...siNoEspera(quieto, () => setCambiandoElPeriodo(true))}>
              {noLlega ? 'Llevarlo hasta hoy' : 'Cambiar el período'}
            </button>
          </>
        }
        className="be-revisar-ventana"
        enLaDireccion
        enviando={mandando}
        sinGuardar={registrando === 'en-duda' ? 'la revisión' : null}
        enDuda
        alCerrar={alCerrar}
      >
        <div className="be-revisar" data-lado={lado}>
          <Segmento etiqueta="Qué se ve" valor={lado} opciones={[{ valor: 'mirar' as const, texto: 'Mirar' }, { valor: 'escribir' as const, texto: 'Escribir', cuantas: escrito.vistos.length || null }]} alElegir={setLado} className="be-segmento--entero be-revisar__lados" />
          <section className="be-revisar__mira" aria-label="Lo que se mira">
            <LoQueSeMira leido={leido} area={area} periodo={escrito.periodo} mirando={mirando} alMirar={alMirar} marcado={marcado} activo={activo} alContar={contar} alActivar={activar} alVerElDia={verElDia}>
              <EnNumeros leido={leido} area={area} periodo={escrito.periodo} anteriores={seguimiento.revisiones} />
              <LosRegistros
                leido={leido}
                area={area}
                periodo={escrito.periodo}
                registros={registros}
                conInforme={conInforme}
                marcados={escrito.marcados}
                seQuitaron={seQuitaron}
                dia={mirando.dia}
                quieto={quieto}
                falta={falta}
                alElegir={(dia) => alMirar((m) => ({ ...m, dia }))}
                alMarcar={(marcados) => {
                  setSeQuitaron(0);
                  borrador.cambiar((e) => ({ ...e, marcados }));
                }}
              />
            </LoQueSeMira>
          </section>
          <section className="be-revisar__escribe" aria-label="Lo que escribís">
            {busca ? <blockquote className="be-revisar__busca">«{busca}»</blockquote> : null}
            {entraron > 0 ? <p className="be-nota">{entraron === 1 ? 'Sumamos lo que habías marcado para la revisión.' : `Sumamos ${entraron} cosas que habías marcado para la revisión.`}</p> : null}
            {elegidos.length > 0 ? <p className="be-nota">{elegidos.length === 1 ? 'Una de las que marcaste es una pieza del Resumen' : `${elegidos.length} de las que marcaste son piezas del Resumen`} y no entra en la revisión.</p> : null}
            <LoQueViste leido={leido} escrito={escrito} ejercicio={ejercicio} falta={falta} quieto={quieto} activo={activo} alActivar={activar} alCambiar={borrador.cambiar} alSumar={sinMarcar} hay={hay} conInforme={conInforme} />
            <LoQueDecidis escrito={escrito} anteriores={seguimiento.revisiones} rige={leido.estados.find((x) => x.area === area)?.rige ?? null} hoy={hoy} falta={falta} quieto={quieto} alCambiar={borrador.cambiar}>
              <ObjetivoNuevo
                quien={quien}
                area={area}
                objetivo={escrito.objetivo}
                contexto={registros.lectura.tipo === 'lista' ? registros.lectura.valor : null}
                evaluaciones={evaluaciones}
                hoy={hoy}
                falta={falta}
                quieto={quieto}
                alCambiar={(cambio) => borrador.cambiar((e) => ({ ...e, objetivo: cambio(e.objetivo) }))}
              />
            </LoQueDecidis>
            <div className="be-revisar__pie">
              {descartando === 'pregunta' || descartando === 'va' ? (
                <div className="be-revisar-pie" role="alertdialog" aria-label="Descartar el borrador">
                  <p>
                    <strong>¿Descartar lo que escribiste?</strong> Se borra el borrador entero. No se puede deshacer.
                  </p>
                  <div className="be-revisar-pie__botones">
                    <button type="button" className="be-boton be-boton--quieto" {...siNoEspera(descartando === 'va', () => void descartar())}>
                      {descartando === 'va' ? 'Descartando…' : 'Descartarlo'}
                    </button>
                    <button type="button" className="be-boton be-boton--secundario" {...siNoEspera(descartando === 'va', () => setDescartando('no'))}>
                      Seguir escribiendo
                    </button>
                  </div>
                </div>
              ) : (
                <PieDeLaMesa
                  foto={foto}
                  zona={quien.zona}
                  vacio={!hayAlgo(escrito) && foto.guardadoA === null}
                  mandando={mandando}
                  noSePudo={descartando === 'no-se-pudo' ? 'No se pudo descartar el borrador. Probá de nuevo.' : noSePudo}
                  cuantoFalta={falta.length}
                  nombreDe={nombreDe}
                  cancelar={<Cancelar />}
                  alRegistrar={(yAplicarla) => void registrar(yAplicarla)}
                  alDescartar={() => setDescartando('pregunta')}
                  alSeguirConLoDeAca={() => {
                    setNoSePudo(null);
                    borrador.seguirConLoDeAca();
                  }}
                  alSeguirConLoOtro={() => {
                    setNoSePudo(null);
                    setActivo(null);
                    borrador.seguirConLoOtro();
                  }}
                />
              )}
            </div>
          </section>
        </div>
      </Ventana>
      {cambiandoElPeriodo ? (
        <ElPeriodo
          periodo={noLlega ? { desde: escrito.periodo.desde, hasta: hoy } : escrito.periodo}
          deEntrada={inicial().periodo}
          conLaAnterior={seguimiento.revisiones.length > 0}
          hoy={hoy}
          alCambiar={(periodo) => {
            setSeQuitaron(0);
            borrador.cambiar((e) => conPeriodo(e, periodo));
            setCambiandoElPeriodo(false);
          }}
          alCerrar={() => setCambiandoElPeriodo(false)}
        />
      ) : null}
    </>
  );
}
