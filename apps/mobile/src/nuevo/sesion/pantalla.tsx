/**
 * La sesión de entrenamiento de la versión nueva. Muestra una cosa por vez, la serie que toca: la foto del ejercicio en el
 * escenario, los dos números de la serie y un botón, siempre en el mismo lugar. Todo entra en la primera vista del teléfono;
 * el escenario toma el alto que sobra.
 *
 * **La lógica no está acá.** Es la de siempre (`PantallaDeSesion`, `pantallas/entrenamiento.tsx`), que entrega lo que hay
 * para dibujar (`dibujo-de-la-sesion.ts`): lo que se guarda, los tiempos, el envío y las reglas son los mismos en las dos
 * versiones. Un cambio en esas reglas llega solo.
 */
import { cardioDe, COPY_ENTRENAMIENTO_POR_SERIE } from '@be/domain';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { useWindowDimensions, Vibration, View } from 'react-native';
import { partesParaMostrar } from '../../bloques-en-la-sesion';
import { transcurridoDelCardio, TEXTOS_DEL_CARDIO } from '../../cronometro-del-cardio';
import type { DibujoDeLaSesion, SesionParaDibujar } from '../../dibujo-de-la-sesion';
import { ejerciciosDeLaSesion, useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import { PantallaDeSesion } from '../../pantallas/entrenamiento';
import { AVISO_SIN_PLAN_POR_SERIE, segundosQuePideElPlan, textoDeTiempo, type FilaDeLaTabla } from '../../series-de-la-sesion';
import { TEXTOS_DEL_DESCANSO } from '../../textos-del-descanso';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { COMPU } from '../compu';
import { AvisoDelTope } from '../inicio/bloques';
import { useAltoDeLaVista } from '../medidas-del-marco';
import { ESPACIO, estilosPorTema, MARGEN } from '../tema';
import { Aviso } from '../tarjeta';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { loQueCarga } from './barra';
import { useEjerciciosCambiados } from './cambiados';
import { HojaDeCambiar } from './cambiar';
import { CierreDeLaSesion } from './cierre';
import { FilaDeEjercicios } from './ejercicios';
import { EsperaDeLaSesionNueva } from './espera';
import { EstadoDelRegistro, MedicionAbierta } from './envio';
import { descansoCorto, estadoDelEjercicio, filaQueSeMira, MARCAS_DEL_DESCANSO, momentoDeLaSesion, relojALaVista, relojDeLaSerie, relojDelDescanso, sigueCorriendo, tiempoDeLaSesion, tramosDeLaSesion } from './escena';
import { useSinCuerpo } from '../cuerpo/cual-cuerpo';
import { useSeMueve } from '../cuerpo/en-movimiento';
import { Escenario, type VistaDeLaEscena } from './escenario';
import { HojaDeLaRutina, HojaDeLasSeries, HojaDeLaTecnica, HojaDelCardio, HojaDelDescanso, HojaDelEsfuerzo, HojaDelRango, HojaDelTiempo, HojaDeLosTiempos, HojaDeLaVezPasada, HojaDeMas } from './hojas';
import { usePonerEnElMarco } from './marco-de-la-sesion';
import { musculosDe } from './musculos';
import { conQueSeHaceAhora, Herramientas, LoQueTePide, NombreDelEjercicio, NotaDelProfesional, PanelCompleto, PanelDeLaSerie, PanelDelCardio, PanelDelDescanso, PanelDelTiempo, PanelQuieto, TEXTOS_DE_LO_QUIETO } from './panel';
import { cargaALaVista, cargaPorEscribir, filaEscritaDe, seriesDeLaVezPasada, textoDeHecha, vaPorTiempo } from './serie';
import { useBarra } from './usar-barra';

type HojaPropia = null | 'series' | 'esfuerzo' | 'tiempo' | 'cardio' | 'que-se-mide' | 'vez-pasada' | 'mas';

/** El relleno que `App.tsx` le pone arriba al contenido, y lo que esta pantalla sube sobre él. */
const RELLENO_DE_ARRIBA = 20;
const SUBE = 14;
/** El relleno de abajo del contenido cuando el pie está fijo (`AIRE_AL_FINAL`), y el resto de aire. */
const RELLENO_DE_ABAJO = 24;

/** Un pulso por segundo mientras corre el cronómetro del cardio: la sesión no siempre se dibuja sola. */
function useAhora(activo: boolean): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (!activo) return;
    setAhora(Date.now());
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activo]);
  return ahora;
}

function LaSesion(s: SesionParaDibujar) {
  const { hacer, filas, prescripcion: p, token, sesionPerdida } = s;
  const { width } = useWindowDimensions();
  const alto = useAltoDeLaVista();
  const [ancho, setAncho] = useState(Math.min(width, 480) - 2 * MARGEN);
  const compu = useEsCompu();
  const anchoDelPanel = compu ? COMPU.pie : ancho;
  const [hoja, setHoja] = useState<HojaPropia>(null);
  const [vistaElegida, setVista] = useState<'foto' | 'la-otra' | null>(null);
  const [corrigiendo, setCorrigiendo] = useState<number | null>(null);
  const [sinReloj, setSinReloj] = useState(false);
  const [conNumeros, setConNumeros] = useState<readonly string[]>([]);
  const [porTildar, setPorTildar] = useState<{ readonly setIndex: number; readonly carga: string } | null>(null);
  useTituloFijo(s.sesion.label, true);

  // ─── Las fotos y los músculos ───
  const cambiados = useEjerciciosCambiados(
    s.sesion.prescriptions.flatMap((x) => {
      const e = s.sustitucionDe(x).ejecutado;
      return e ? [{ prescriptionId: x.prescriptionId, versionId: e.versionId, nombre: e.nombre }] : [];
    }),
    hacer.buscarEjercicios,
  );
  const ejecutado = s.sustitucion.ejecutado;
  const exerciseId = ejecutado ? (cambiados.get(p.prescriptionId)?.exerciseId ?? null) : p.exerciseId;
  const ids = useMemo(() => [...new Set([...ejerciciosDeLaSesion(s.sesion), ...[...cambiados.values()].flatMap((c) => (c.exerciseId ? [c.exerciseId] : []))])], [s.sesion, cambiados]);
  const lectura = useFichasDeEjercicios(token, ids, sesionPerdida);
  const fichas = lectura.tipo === 'listas' ? lectura.fichas : null;
  const fotoDe = (x: (typeof s.sesion.prescriptions)[number]): string | null => {
    const otro = cambiados.get(x.prescriptionId);
    if (!otro) return fichas?.get(x.exerciseId)?.image?.mediaId ?? x.image?.mediaId ?? null;
    return otro.exerciseId ? (fichas?.get(otro.exerciseId)?.image?.mediaId ?? null) : null;
  };
  const mediaId = fotoDe(p);
  const nombre = ejecutado?.nombre ?? p.exerciseName;
  const musculos = musculosDe(exerciseId ? fichas?.get(exerciseId) : undefined);
  // Arranca con el cuerpo haciendo el ejercicio, si está; si no, con la foto. Sin foto cargada, los músculos: dicen más que un ícono.
  const sinCuerpo = useSinCuerpo(token, s.sesionPerdida);
  const seMueve = useSeMueve(nombre) && !sinCuerpo;
  const vista: VistaDeLaEscena = sinCuerpo ? 'foto' : seMueve ? (vistaElegida === 'foto' && mediaId !== null ? 'foto' : 'movimiento') : mediaId === null && musculos ? 'musculos' : vistaElegida === 'la-otra' ? 'musculos' : 'foto';

  // ─── En qué momento está ───
  const enfocada = s.filaActiva?.setIndex ?? null;
  const enCorreccion = corrigiendo !== null ? (filas.find((f) => f.setIndex === corrigiendo && f.estado !== 'sin-registrar') ?? null) : null;
  const mirada: FilaDeLaTabla | null = enCorreccion ?? filaQueSeMira(filas, enfocada);
  const porTiempo = mirada !== null && vaPorTiempo(mirada) && !conNumeros.includes(p.prescriptionId);
  const sinIniciar = s.sinIniciar && !sinReloj;
  const momento = momentoDeLaSesion({ sinIniciar, pausada: s.pausada, corrige: enCorreccion !== null, esCardio: s.cardio !== null, descansa: s.descanso !== null, filas, porTiempo });
  const sustituto = ejecutado?.versionId ?? null;
  const antes = useMemo(() => seriesDeLaVezPasada(s.historia, p.exerciseId, s.fecha, sustituto), [s.historia, p.exerciseId, s.fecha, sustituto]);
  // Los kilos de la serie que se mira, en la barra o en las mancuernas del cuerpo.
  const barra = useBarra();
  const cargaDeLaSerie = mirada && !porTiempo && !s.cardio ? cargaALaVista({ fila: mirada, filas, escrita: filaEscritaDe(s.escritas, mirada.setIndex), antes, unidad: s.unidad }) : null;
  const lleva = loQueCarga({ nombre, valor: cargaDeLaSerie?.valor ?? null, unidad: cargaDeLaSerie?.unidad ?? s.unidad, conMancuernas: conQueSeHaceAhora(s) === 'mancuerna', esLaSuma: !ejecutado && p.loadBasis === 'TOTAL_EXTERNAL', barra });
  const cardioCorre = s.cardio?.cronometro?.estado === 'corriendo';
  const ahora = useAhora(cardioCorre);
  const midiendo = s.reloj.enCurso;

  // Al llegar al tiempo que pide el plan, vibra una vez, con el mismo ajuste que el descanso: sosteniendo una plancha no se mira la pantalla.
  const pedidos = midiendo ? segundosQuePideElPlan(filas.find((f) => f.setIndex === midiendo.setIndex)?.objetivo ?? null) : null;
  const faltaba = useRef(false);
  const llego = midiendo !== null && pedidos !== null && (midiendo.ms ?? 0) >= pedidos * 1000;
  useEffect(() => {
    if (llego && faltaba.current && s.ajustes.vibrar) Vibration.vibrate(400);
    faltaba.current = midiendo !== null && pedidos !== null && !llego;
  }, [llego, midiendo?.setIndex, pedidos]);

  // Al pasar a otro ejercicio, la escena vuelve a como arranca y no queda nada a medio corregir.
  useEffect(() => {
    setVista(null);
    setCorrigiendo(null);
    setHoja(null);
  }, [p.prescriptionId]);

  // Lo que se ve grande es lo que se registra: una carga que vino de la serie de antes se escribe primero, y la serie se
  // registra cuando ya está escrita (en el dibujo siguiente).
  useEffect(() => {
    if (!porTildar) return;
    const f = filas.find((x) => x.setIndex === porTildar.setIndex);
    if (f && filaEscritaDe(s.escritas, f.setIndex).carga !== porTildar.carga) return;
    setPorTildar(null);
    if (f && f.estado === 'sin-registrar') hacer.tildar(f);
  }, [porTildar, s.escritas]);

  function registrar(f: FilaDeLaTabla) {
    const escrita = filaEscritaDe(s.escritas, f.setIndex);
    const carga = porTiempo ? null : cargaPorEscribir(cargaALaVista({ fila: f, filas, escrita, antes, unidad: s.unidad }));
    if (carga === null) return hacer.tildar(f);
    hacer.escribir(f.setIndex, 'carga', carga);
    setPorTildar({ setIndex: f.setIndex, carga });
  }
  function corregir(setIndex: number) {
    setCorrigiendo(setIndex);
    hacer.enfocar(setIndex);
  }
  function salirDeCorregir() {
    setCorrigiendo(null);
    const sigue = filas.find((f) => f.estado === 'sin-registrar');
    if (sigue) hacer.enfocar(sigue.setIndex);
  }

  // ─── Lo que hace el botón del pie ───
  const siguiente = s.siguiente && s.siguiente.prescriptionId !== p.prescriptionId ? s.siguiente : null;
  const nombreDelSiguiente = siguiente ? (s.sustitucionDe(siguiente).ejecutado?.nombre ?? siguiente.exerciseName) : null;
  const alTerminarElEjercicio = siguiente ? { texto: `Seguir con ${nombreDelSiguiente}`, hace: () => hacer.pasarA(siguiente.prescriptionId) } : { texto: COPY_ENTRENAMIENTO_POR_SERIE.finalizarEntrenamiento, hace: hacer.terminar };
  const principal = ((): { readonly texto: string; readonly hace: () => void } => {
    switch (momento) {
      case 'sin-iniciar':
        return { texto: 'Empezar', hace: hacer.iniciar };
      case 'pausada':
        return { texto: TEXTOS_DEL_DESCANSO.reanudar, hace: hacer.reanudar };
      case 'corrige':
        return {
          texto: 'Guardar el cambio',
          hace: () => {
            if (hacer.guardarCorreccion()) salirDeCorregir();
          },
        };
      case 'cardio':
        if (s.cardio!.registrado) return alTerminarElEjercicio;
        if (s.modo === 'otro-dia') return { texto: 'Anotar cuánto duró', hace: () => setHoja('cardio') };
        return s.cardio!.cronometro ? { texto: 'Listo, lo hice', hace: hacer.terminarCardio } : { texto: TEXTOS_DEL_CARDIO.empezar, hace: () => hacer.cardio('empezar') };
      case 'descanso':
        return { texto: 'Listo, sigo', hace: hacer.terminarDescanso };
      case 'completo':
        return alTerminarElEjercicio;
      case 'tiempo': {
        if (!mirada) return alTerminarElEjercicio;
        const conTiempo = (filaEscritaDe(s.escritas, mirada.setIndex).tiempo ?? '').trim() !== '';
        if (midiendo?.setIndex === mirada.setIndex || conTiempo) return { texto: textoDeHecha(filas, mirada), hace: () => hacer.tildar(mirada) };
        return s.reloj.disponible ? { texto: 'Empezar la serie', hace: () => hacer.relojDeLaSerie(mirada.setIndex) } : { texto: 'Anotar cuánto duró', hace: () => setHoja('tiempo') };
      }
      case 'serie':
        return mirada ? { texto: textoDeHecha(filas, mirada), hace: () => registrar(mirada) } : alTerminarElEjercicio;
    }
  })();
  const tramos = tramosDeLaSesion(
    s.sesion.prescriptions.map((x) => ({ prescriptionId: x.prescriptionId, filas: s.filasDe(x) })),
    p.prescriptionId,
    enCorreccion ? null : (mirada?.setIndex ?? null),
  );
  const tiempo = !s.enVivo ? null : s.abiertaDesde ? 'Abierta' : tiempoDeLaSesion(s.sesionMs);
  usePonerEnElMarco(
    {
      pie: {
        tramos,
        cuenta: `${tramos.filter((t) => t === 'hecha').length} de ${tramos.length} series registradas en la sesión`,
        boton: { texto: principal.texto },
        nota: null,
        ocupado: s.ocupado || porTildar !== null,
        deshabilitado: false,
      },
      mando: { tiempo, paraLeer: s.abiertaDesde ? `Sesión abierta ${s.abiertaDesde}` : `Tiempo de la sesión: ${tiempo ?? ''}`, pausada: s.pausada, conTerminar: true },
    },
    { principal: principal.hace, pausa: s.pausada ? hacer.reanudar : hacer.pausar, terminar: hacer.terminar },
  );

  // ─── Lo que va sobre la escena ───
  const reloj = s.descanso ? relojDelDescanso(s.descanso.ms, s.descanso.recomendado) : null;
  const minutosDelCardio = cardioDe(p)?.duracionMinutos ?? null;
  const marcas = ((): number | null => {
    if (momento === 'descanso' && reloj) return reloj.prendidas;
    if (momento === 'tiempo' && midiendo && mirada && midiendo.setIndex === mirada.setIndex) return relojDeLaSerie(midiendo.ms, segundosQuePideElPlan(mirada.objetivo))?.prendidas ?? null;
    if (momento !== 'cardio' || !s.cardio?.cronometro || !minutosDelCardio) return null;
    const falta = 1 - transcurridoDelCardio(s.cardio.cronometro, ahora) / (minutosDelCardio * 60000);
    return Math.max(0, Math.min(MARCAS_DEL_DESCANSO, Math.ceil(falta * MARCAS_DEL_DESCANSO)));
  })();
  const sobre =
    midiendo && momento !== 'tiempo' ? (
      <Boton texto={`Midiendo, ${relojALaVista(midiendo.texto)}`} etiqueta={`Parar el reloj de la serie. Lleva ${midiendo.minutos}`} icono="pausa" alto="chico" alTocar={() => hacer.relojDeLaSerie(midiendo.setIndex)} />
    ) : s.descansoPorEmpezar && momento !== 'descanso' && momento !== 'pausada' ? (
      <Boton texto={s.descansoPorEmpezar.recomendado === null ? 'Descansar' : `Descansar, ${descansoCorto(s.descansoPorEmpezar.recomendado)}`} etiqueta="Empezar el descanso" icono="descanso" alto="chico" alTocar={hacer.empezarDescanso} />
    ) : null;

  // ─── Lo que dejó escrito el profesional ───
  const notas = [p.note, ...(mirada?.nota ? [mirada.nota] : [])].filter((x): x is string => x !== null && x.trim() !== '');
  const nota = notas.join(' ');
  const verLaTecnica = () => hacer.abrir({ tipo: 'tecnica', prescriptionId: p.prescriptionId });

  const bloque = useMemo(() => {
    for (const parte of partesParaMostrar({ prescriptions: [...s.sesion.prescriptions], exerciseGroups: s.sesion.exerciseGroups ?? [] })) {
      if (parte.tipo === 'bloque' && parte.ejercicios.some((x) => x.prescripcion.prescriptionId === p.prescriptionId)) return [parte.encabezado.nombre, parte.encabezado.detalle].filter(Boolean).join(' · ');
    }
    return null;
  }, [s.sesion, p.prescriptionId]);

  const cerrarHoja = () => setHoja(null);
  const quieto = momento === 'sin-iniciar' || momento === 'pausada';
  // El tiempo que va del ejercicio, a la vista: el de la sesión está en la cabecera, y el del descanso, en su reloj.
  const tiempoDelEjercicio =
    s.ejercicioMs !== null && momento !== 'sin-iniciar' ? (
      <View accessible accessibilityLabel={`Este ejercicio: ${tiempoDeLaSesion(s.ejercicioMs)}`}>
        <Texto clase="cifra" style={estilos.cuentaSola}>
          {relojALaVista(textoDeTiempo(Math.floor(s.ejercicioMs / 1000)))}
        </Texto>
        <Texto clase="nota" color="tenue" style={compu ? undefined : estilos.enDosRenglones}>
          este ejercicio
        </Texto>
      </View>
    ) : null;
  // Antes de empezar, los minutos del plan van en grande en el panel: acá, solo el resto (la distancia, la intensidad).
  const minutosEnGrande = s.cardio !== null && momento === 'cardio' && !s.cardio.cronometro && !s.cardio.registrado && minutosDelCardio !== null;
  const linea = s.cardio ? ['Cardio', ...s.cardio.indicado.split(' · ').slice(minutosEnGrande ? 1 : 0)].join(' · ') : null;
  const conPedido = mirada !== null && (momento === 'serie' || momento === 'corrige' || momento === 'tiempo' || (quieto && !s.cardio));
  // ─── Los bloques: los mismos en el teléfono y en la computadora, en otro lugar ───
  const queHayQueSaber = (
    <>
      <FilaDeEjercicios
        ancho={anchoDelPanel}
        token={token}
        sesionPerdida={sesionPerdida}
        deshabilitada={s.pausada}
        alElegir={hacer.pasarA}
        ejercicios={s.sesion.prescriptions.map((x) => ({
          prescriptionId: x.prescriptionId,
          nombre: s.sustitucionDe(x).ejecutado?.nombre ?? x.exerciseName,
          mediaId: fotoDe(x),
          estado: estadoDelEjercicio(s.resumen.find((r) => r.prescriptionId === x.prescriptionId) ?? { prescriptionId: x.prescriptionId, registradas: 0, sinRegistrar: [1] }, p.prescriptionId),
        }))}
      />

      <AvisoDelTope draftId={s.draftId} />
      {s.medicion && !sigueCorriendo(s.medicion, { descanso: s.descanso, serie: midiendo !== null }) ? <MedicionAbierta medicion={s.medicion} /> : null}
      <EstadoDelRegistro envio={s.envio} soloSiHayQueHacer />
      {s.aviso ? <Aviso titulo={s.aviso.texto} icono={s.aviso.tipo === 'error' ? 'aviso' : 'info'} senal={s.aviso.tipo === 'error'} /> : null}
      {s.sinPlanPorSerie ? (
        <Aviso titulo="Falta el plan de cada serie" texto={AVISO_SIN_PLAN_POR_SERIE} icono="info">
          <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.reintentar} ocupado={s.leyendo} alTocar={hacer.releer} />
        </Aviso>
      ) : null}
      {s.seRegistraPorEjercicio ? (
        <Aviso titulo={TEXTOS_DE_LO_QUIETO.porEjercicio} icono="info">
          <Boton texto="Registrar por serie" alTocar={hacer.registrarPorSerie} ocupado={s.ocupado} />
        </Aviso>
      ) : null}
    </>
  );
  const laEscena = (
    <Escenario filas={filas} activa={enCorreccion ? enCorreccion.setIndex : (mirada?.setIndex ?? null)} marcas={marcas} seLlenan={momento === 'tiempo'} mediaId={mediaId} nombre={nombre} musculos={musculos} vista={vista} token={token} sesionPerdida={sesionPerdida} apagado={s.pausada} carga={lleva} sobre={sobre} enLaEsquina={tiempoDelEjercicio} />
  );
  const lasHerramientas = (
    <Herramientas
      herramientas={[
        { texto: 'Técnica', alTocar: verLaTecnica },
        // El cardio es una sola cosa: se mide o se escribe en el panel, sin lista de series.
        ...(s.cardio ? [] : [{ texto: 'La vez pasada', alTocar: () => setHoja('vez-pasada') }, { texto: 'Series', alTocar: () => setHoja('series') }]),
        { texto: 'Más', alTocar: () => setHoja('mas') },
      ]}
    />
  );
  const laSerie = (
    <>
      <NombreDelEjercicio nombre={nombre} enLugarDe={ejecutado ? s.sustitucion.planificado.nombre : null} bloque={bloque} musculos={musculos} linea={linea} mediaId={mediaId} vista={vista} seMueve={seMueve} soloElNombre={momento === 'descanso' && !compu} alDarVuelta={() => setVista(vista === 'foto' ? 'la-otra' : 'foto')} s={s} />
      {conPedido ? (
        <LoQueTePide s={s} fila={mirada!}>
          {nota ? <NotaDelProfesional nota={nota} alAbrirla={verLaTecnica} /> : null}
        </LoQueTePide>
      ) : nota && momento !== 'completo' ? (
        <NotaDelProfesional nota={nota} alAbrirla={verLaTecnica} />
      ) : null}

      {quieto ? (
        <PanelQuieto texto={momento === 'pausada' ? TEXTOS_DE_LO_QUIETO.enPausa : TEXTOS_DE_LO_QUIETO.sinIniciar}>
          {momento === 'sin-iniciar' ? (
            <View style={estilos.dos}>
              <Boton texto="Qué se guarda" etiqueta="Qué se mide y quién lo ve" alto="chico" alTocar={() => setHoja('que-se-mide')} />
              <Boton texto={TEXTOS_DE_LO_QUIETO.sinReloj} alto="chico" style={estilos.mitad} alTocar={() => setSinReloj(true)} />
            </View>
          ) : null}
        </PanelQuieto>
      ) : null}
      {momento === 'cardio' ? <PanelDelCardio s={s} ahora={ahora} alEscribirlo={() => setHoja('cardio')} /> : null}
      {momento === 'descanso' ? <PanelDelDescanso s={s} fila={mirada && mirada.estado === 'sin-registrar' ? mirada : null} sigueCon={siguiente} antes={antes} alCorregir={corregir} /> : null}
      {momento === 'completo' ? <PanelCompleto s={s} alCorregir={corregir} /> : null}
      {momento === 'tiempo' && mirada ? <PanelDelTiempo s={s} fila={mirada} antes={antes} alEscribirlo={() => setHoja('tiempo')} alContar={() => setConNumeros((x) => [...x, p.prescriptionId])} alHacerLoDelPlan={() => hacer.tildar(mirada)} /> : null}
      {(momento === 'serie' || momento === 'corrige') && mirada ? (
        <PanelDeLaSerie
          key={mirada.setIndex}
          s={s}
          fila={mirada}
          antes={antes}
          ancho={anchoDelPanel}
          alEsfuerzo={() => setHoja('esfuerzo')}
          debajo={
            momento === 'corrige' ? (
              <View style={estilos.dos}>
                <Boton
                  texto="Dejarla como estaba"
                  alto="chico"
                  style={estilos.mitad}
                  alTocar={() => {
                    hacer.olvidarCorreccion();
                    salirDeCorregir();
                  }}
                />
                <Boton
                  texto="Quitar el registro"
                  alto="chico"
                  tipo="peligro"
                  style={estilos.mitad}
                  alTocar={() => {
                    setCorrigiendo(null);
                    hacer.tildar(mirada);
                  }}
                />
              </View>
            ) : vaPorTiempo(mirada) ? (
              <Boton texto="Volver al reloj" alto="chico" icono="reloj" style={estilos.solo} alTocar={() => setConNumeros((x) => x.filter((id) => id !== p.prescriptionId))} />
            ) : null
          }
        />
      ) : null}

    </>
  );
  const lasHojas = (
    <>
      <HojaDeLasSeries
        visible={hoja === 'series'}
        alCerrar={cerrarHoja}
        s={s}
        mirada={mirada}
        alIrA={(f) => {
          cerrarHoja();
          if (f.estado === 'sin-registrar') {
            setCorrigiendo(null);
            hacer.enfocar(f.setIndex);
          } else corregir(f.setIndex);
        }}
        alEscribirElTiempo={() => setHoja('tiempo')}
      />
      <HojaDeLaRutina s={s} fotoDe={fotoDe} alCerrar={() => hacer.abrir(null)} />
      <HojaDeLaTecnica visible={s.hoja?.tipo === 'tecnica'} nombre={nombre} prescripcion={p} filas={filas} mediaId={mediaId} musculos={musculos} carga={lleva} token={token} sesionPerdida={sesionPerdida} alCerrar={() => hacer.abrir(null)} />
      <HojaDeCambiar s={s} alCerrar={() => hacer.abrir(null)} />
      <HojaDelDescanso s={s} />
      <HojaDelRango estado={s.rango} hacer={hacer} />
      <HojaDeLosTiempos visible={hoja === 'que-se-mide'} alCerrar={cerrarHoja} />
      <HojaDeLaVezPasada visible={hoja === 'vez-pasada'} alCerrar={cerrarHoja} s={s} nombre={nombre} antes={antes} />
      <HojaDeMas visible={hoja === 'mas'} alCerrar={cerrarHoja} s={s} alVerQueSeMide={() => setHoja('que-se-mide')} />
      {mirada ? (
        <>
          <HojaDelEsfuerzo visible={hoja === 'esfuerzo'} alCerrar={cerrarHoja} fila={mirada} s={s} notacion={s.notacion} />
          <HojaDelTiempo visible={hoja === 'tiempo'} alCerrar={cerrarHoja} fila={mirada} s={s} />
        </>
      ) : null}
      {s.cardio ? <HojaDelCardio visible={hoja === 'cardio'} alCerrar={cerrarHoja} hacer={hacer} indicado={s.cardio.indicado} ocupado={s.ocupado} /> : null}
    </>
  );
  const primeraVista = alto !== null && { minHeight: alto - RELLENO_DE_ARRIBA - RELLENO_DE_ABAJO + SUBE };

  // En la computadora, el ejercicio de un lado y, del otro, todo lo que se escribe, con su botón debajo.
  if (compu) {
    return (
      <View style={[estilos.enLaCompu, primeraVista]}>
        <View style={estilos.panel}>
          {queHayQueSaber}
          <View style={estilos.juntoAlBoton}>
            {laSerie}
          </View>
        </View>
        <View style={[estilos.alLado, alto !== null && { height: alto - RELLENO_DE_ARRIBA - RELLENO_DE_ABAJO + SUBE }]}>
          {laEscena}
          <View style={estilos.bajoLaEscena}>{lasHerramientas}</View>
        </View>
        {lasHojas}
      </View>
    );
  }
  return (
    <View style={[estilos.pantalla, primeraVista]} onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>
      {queHayQueSaber}
      {laEscena}
      {lasHerramientas}
      {laSerie}
      {lasHojas}
    </View>
  );
}

/** Mientras se lee, si no se pudo leer o si el plan dejó de estar disponible. */
const DIBUJO: DibujoDeLaSesion = { Espera: EsperaDeLaSesionNueva, Sesion: LaSesion, Cierre: CierreDeLaSesion };

/** La misma pantalla de siempre, con las piezas de la versión nueva. */
export function PantallaDeSesionNueva(props: Omit<ComponentProps<typeof PantallaDeSesion>, 'dibujo'>) {
  return <PantallaDeSesion {...props} dibujo={DIBUJO} />;
}

const estilos = estilosPorTema(() => ({
  pantalla: { marginTop: -SUBE, gap: 10 },
  // Al revés en la pantalla que en el orden de lectura: primero va lo que se hace.
  enLaCompu: { marginTop: -SUBE, flexDirection: 'row-reverse', gap: COMPU.margen },
  panel: { width: COMPU.pie, gap: ESPACIO.normal },
  // Con una ventana alta, los números bajan hasta su botón: se escribe y se registra en el mismo lugar.
  juntoAlBoton: { marginTop: 'auto', gap: ESPACIO.normal },
  // De alto, lo que se ve: si el panel es más largo, la escena no crece con él ni se corta abajo.
  alLado: { flex: 1, minWidth: 0, justifyContent: 'center', alignSelf: 'flex-start', gap: ESPACIO.normal },
  bajoLaEscena: { width: COMPU.pie, maxWidth: '100%', alignSelf: 'center' },
  // Al lado del aro hay poco lugar: en un renglón lo pisaba.
  enDosRenglones: { maxWidth: 62 },
  dos: { flexDirection: 'row', gap: ESPACIO.chico },
  cuentaSola: { fontVariant: ['tabular-nums'] },
  mitad: { flex: 1 },
  solo: { alignSelf: 'flex-start' },
}));
