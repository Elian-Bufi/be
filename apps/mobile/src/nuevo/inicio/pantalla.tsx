/**
 * El Inicio de la versión nueva (Dirección, 2026-12-24): el día en un aro. Arriba queda lo que toca ahora y alrededor,
 * cada comida en su hora; debajo, la semana, lo que se puede hacer con eso, la otra mitad del día (la sesión), lo que
 * llevás y el día hora por hora. Más abajo, los avisos y los resúmenes del Inicio de siempre.
 *
 * Las reglas son las de BE, no las de la maqueta:
 * - **Qué queda en el centro** lo decide el plan, nunca la hora: la primera comida sin registrar después de la última
 *   registrada hoy (AV2-D1). La hora solo acomoda los platos en el aro y elige las palabras («Ahora», «Después»).
 * - **La hora de un plato** es la de su registro; si no hay, la hora en que la persona suele hacer esa comida (de sus
 *   propios registros). El plan no tiene horarios: sin costumbre conocida, el plato va en el orden del plan y **no lleva
 *   hora escrita**.
 * - **«Comí esto»** es el registro rápido: no suma hasta que la persona confirma cuánto comió (DL-121).
 * - **BE no elige el día del plan** (DL-049): con varios tipos de día, lo elige la persona.
 * - **Otro día** se mira como quedó: lo registrado, a su hora. De lo que no se registró no se afirma nada.
 * - Sin porcentajes de cumplimiento, sin rachas y sin nada marcado como atrasado.
 *
 * Las lecturas y sus claves son las mismas del Inicio de siempre y de Nutrición: cambiar de versión no vuelve a pedir lo
 * que ya está leído.
 */
import { COPY_ENTRENAMIENTO, COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS, numero, type RegistroDeComida } from '@be/domain';
import { useCallback, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { barritasDelDia, objetivoDelDia } from '../../barritas-del-dia';
import { indiceDeLaOpcion } from '../../carrusel-de-opciones';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { diaDeLaSemana, fechaCivilDeUnInstante, fechaLarga, hora as horaEscrita, ultimosDiasHasta } from '../../formato';
import { nombreDelDiaEnInicio } from '../../inicio-de-hoy';
import { conLasSesiones } from '../../la-que-sigue';
import { memoria, useLecturaRecordada, useSeleccionRecordada } from '../../lecturas';
import { DIAS_DE_ACTIVIDAD, leerActividadDeEntrenamiento } from '../../lecturas-de-inicio';
import { useAccesoRetirado, useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { textosDeLoQueNoSuma } from '../../pantallas/barritas-del-dia';
import { useLecturaDeHoyConOpciones } from '../../pantallas/nutricion-hoy';
import { estadoParaElLector } from '../../para-el-lector';
import { relojDelServidor } from '../../reloj-del-servidor';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { horaDe, useAhora } from '../ahora';
import { Aro, diametroDelCentro, type MarcaDelAro, type PlatoDelAro } from '../aro/aro';
import { ALTO_MINIMO_DE_LA_ESCENA, cuadroDeInicio, type Caja } from '../aro/geometria';
import { Boton, BotonRedondo } from '../boton';
import { ENTRENAR_PIDE_LA_SALUD, INICIO_PIDE_LA_SALUD, PlanNoDisponible } from '../plan-no-disponible';
import { COMPU, costadosDeInicio } from '../compu';
import { LaFrase } from '../frase';
import { Guia, sector } from '../guia/guia';
import { Icono } from '../icono';
import { IconoRedondo, ImagenRedonda } from '../imagen-redonda';
import { Aporte, enKcal, kcalDe, LosMacros, type Macro } from '../macros';
import { useAltoDeLaVista } from '../medidas-del-marco';
import { recordarCuando } from '../nutricion/distinta';
import { EstadoDeNutricion, estadoDeNutricion, type HoyConOpciones as Hoy } from '../nutricion/estado';
import { useTipoDeHoy } from '../nutricion/usar-tipo-de-hoy';
import { avisosDe, type LoQueEvito } from '../nutricion/lo-que-evito';
import { MarcaParaEvitar, useLoQueEvito } from '../nutricion/para-evitar';
import { usePedidoVigente } from '../pedido-en-la-cabecera';
import { Seccion } from '../tarjeta';
import { COLOR, ESPACIO, estilosPorTema, MARGEN, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useColumnas } from '../usar-compu';
import { AccesoIncompleto, Actividad, AvisoDelTope, ChequeoDeFotos, CompartirConTusProfesionales, CompletaTusDatos, NoSePudo, ParaResponder, SinActualizar, UltimaMedida } from './bloques';
import { ChequeoSemanal } from './chequeo-semanal';
import { HojaDeCuando, TEXTOS_DE_LA_COMIDA as TC, useRegistroDesdeInicio } from './comida';
import { cuandoDe, enMayuscula, lugarAlVolver, textoDeCuando, type Cuando, type CuandoDeUnaComida, type LugarEnInicio } from './cuando';
import {
  centroDeHoy,
  centroDeOtroDia,
  cualDia,
  enElOrdenDelDia,
  enHora,
  esParaDespues,
  fraseDeHoy,
  diasConLaComida,
  fraseDeOtroDia,
  horaDeArribaDe,
  horaEscritaDe,
  horaHabitualDeEntrenar,
  horasHabituales,
  instanteDe,
  loQueDiceElRegistro,
  nombreDelRegistro,
  paradasDeHoy,
  paradasDeOtroDia,
  paraLeerElDia,
  paraLeerLaParada,
  PUNTOS_POR_DIA,
  sumarDias,
  ultimosSieteDias,
  vecinas,
  type DiaDeLaSemana,
  type Frase,
  type OpcionDelPlan,
  type Parada,
  type ParadaDeComida,
  type SesionDelDia,
} from './dia';
import { conLoDeHoy, DIAS_DEL_HISTORIAL, leerHistorialDeComidas, registrosDelDia } from './historial';
import {
  AccionesDeLaOcurrencia,
  AccionesDeLaSesionEnCurso,
  detalleCortoDeLaOcurrencia,
  detalleDeLaOcurrencia,
  estaHecha,
  MarcaDeLaSesion,
  OtraSesion,
  sesionPrincipal,
  useSesionDeInicio,
  type AlPerderLaSesion,
  type SesionDeInicio,
} from './sesion';
import { quienArmaElPlan } from './sin-plan';
import { TuDia } from './tu-dia';

/** La ayuda del (?) de la cabecera: cómo se usa el aro. */
const AYUDA = {
  titulo: 'Cómo se usa Inicio',
  pasos: [
    { titulo: 'El aro es tu día', texto: 'Cada plato está en la hora en que comiste o en la que solés comer. Arriba queda lo que toca ahora.' },
    { titulo: 'Girarlo', texto: 'Tocá un plato, usá las flechas o arrastrá el aro hacia los costados.' },
    { titulo: 'Anotar', texto: '«Comí esto» anota la comida en un toque. Suma al día cuando confirmás cuánto comiste.' },
    { titulo: 'La semana', texto: 'Cada punto es una comida que registraste; la rayita, una sesión. Tocá un día para verlo.' },
  ],
} as const;

/**
 * Lo que ocupa lo demás de la primera vista: la semana arriba del aro y, debajo, la frase, la comida con sus dos filas de
 * botones, la otra mitad del día y lo que llevás. El aro toma el alto que queda.
 */
const FUERA_DEL_ARO = 448;
/** En la computadora: el aire de arriba y lo que asoma de la parte de abajo, para que se note que la pantalla sigue. */
const FUERA_DEL_ARO_EN_LA_COMPU = 54;
/** Con una ventana más baja que esto, la primera vista se desplaza en lugar de apretarse. */
const ALTO_MINIMO_EN_LA_COMPU = 500;

const numeroDelDia = (fecha: string): number => Number(fecha.slice(8, 10));

/** Lo que ocupan las dos flechas, en las esquinas de abajo de la escena: las horas de los platos no van ahí. */
const cajasDeLasFlechas = (ancho: number, alto: number): Caja[] => [MARGEN, ancho - MARGEN - TOQUE].map((x) => ({ x, y: alto - TOQUE, ancho: TOQUE, alto: TOQUE }));


export function PantallaDeInicioNueva({ token, identidadId, salir, ir }: { token: string; identidadId: string; salir: (motivo: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const evito = useLoQueEvito(token, sesionPerdida);
  const hoy = useDiaDeLaApi();
  useAyudaDeLaPantalla(AYUDA);

  // ─── El reloj: la hora de ahora, que acomoda el aro y elige las palabras ───────────────────────
  const ahora = useAhora();

  // ─── Qué se mira: el día y, de ese día, qué parada ─────────────────────────────────────────────
  // Al volver de un detalle o de un registro, Inicio queda donde estaba.
  const claveDelLugar = `inicio:lugar:${hoy}`;
  const [alVolver] = useState(() => lugarAlVolver(memoria.leerSeleccion<LugarEnInicio>(token, claveDelLugar) ?? null, Date.now()));
  const [otroDia, setOtroDia] = useState<string | null>(alVolver?.dia ?? null);
  const fecha = otroDia !== null && otroDia < hoy ? otroDia : hoy;
  const esHoy = fecha === hoy;
  const [mira, setMira] = useState<string | null>(alVolver?.clave ?? null);
  const [cuandoElegido, setCuandoElegido] = useState<CuandoDeUnaComida | null>(alVolver?.cuando ?? null);
  useEffect(() => {
    memoria.recordarSeleccion<LugarEnInicio>(token, claveDelLugar, { dia: otroDia, clave: mira, cuando: cuandoElegido, guardado: Date.now() });
  }, [token, claveDelLugar, otroDia, mira, cuandoElegido]);
  const [pasando, setPasando] = useState<string | null>(null);
  // Lo que se dijo de lo que estaba en el centro (un error, «Anotado ayer») no acompaña a lo que pasa a estar.
  const mirar = (clave: string | null) => {
    setPasando(null);
    setMira(clave);
    setAnotadoOtroDia(null);
    registro.olvidarElFallo();
  };
  const verElDia = (dia: string) => {
    setOtroDia(dia === hoy ? null : dia);
    mirar(null);
  };
  // En un teléfono angosto, con algo para responder al lado, el día entero no entra: va abreviado («Vie 25»), nunca cortado.
  const conPedido = usePedidoVigente() !== null;
  const anchoDeLaVentana = useWindowDimensions().width;
  const angosta = anchoDeLaVentana < 460 && conPedido;
  const nombreDelDia = enMayuscula(diaDeLaSemana(fecha));
  const columnas = useColumnas();
  const compu = columnas > 1;
  const costados = costadosDeInicio(anchoDeLaVentana);
  // En la computadora entra la fecha entera.
  useTituloFijo(compu ? enMayuscula(fechaLarga(fecha)) : `${angosta ? nombreDelDia.slice(0, 3) : nombreDelDia} ${numeroDelDia(fecha)}`, true);

  // Al empezar o seguir una sesión, el lugar se olvida: al volver, el centro es la sesión en curso.
  const irALaSesion: Ir = (ruta) => {
    if (ruta.nombre === 'sesion-de-entrenamiento') memoria.recordarSeleccion<LugarEnInicio | null>(token, claveDelLugar, null);
    ir(ruta);
  };

  // ─── Las lecturas ──────────────────────────────────────────────────────────────────────────────
  const nutricion = useLecturaDeHoyConOpciones(token, sesionPerdida);
  const datos: Hoy | null = nutricion.r?.ok ? nutricion.r.datos.data : null;
  const tipoDeHoy = useTipoDeHoy(datos, nutricion.setDiaTipo);
  const desde = useMemo(() => sumarDias(hoy, -(DIAS_DEL_HISTORIAL - 1)), [hoy]);
  const pedirHistorial = useCallback(() => leerHistorialDeComidas(api, token, desde, hoy), [token, desde, hoy]);
  const historial = useLecturaRecordada(token, `inicio-historial:${desde}:${hoy}`, pedirHistorial, sesionPerdida);
  // Lo indicado por día (API-NUT-14), con la misma clave que «Plan» y que las barritas de Nutrición.
  const [diaTipo] = useSeleccionRecordada<string | undefined>(token, 'hoy-nutricional:dia', undefined);
  const pedirObjetivo = useCallback(() => api.hoyNutricional(token, diaTipo), [token, diaTipo]);
  const lecturaDelObjetivo = useLecturaRecordada(token, `hoy-nutricional:${hoy}:${diaTipo ?? ''}`, pedirObjetivo, sesionPerdida);
  const pedirEntrenamiento = useCallback(() => api.hoyDeEntrenamiento(token), [token]);
  const entrenamiento = useLecturaRecordada(token, `entrenamiento-hoy:${hoy}`, pedirEntrenamiento, sesionPerdida);
  const periodo = useMemo(() => ultimosDiasHasta(hoy, DIAS_DE_ACTIVIDAD), [hoy]);
  const pedirActividad = useCallback(() => conLasSesiones(api, (conEspia) => leerActividadDeEntrenamiento(conEspia, token, periodo)), [token, periodo]);
  const actividad = useLecturaRecordada(token, `inicio-actividad:${periodo.periodStart}:${periodo.periodEnd}`, pedirActividad, sesionPerdida);
  const registradas = actividad.r ? (actividad.r.ok ? actividad.r.datos.sesiones : null) : undefined;
  const { sesion, accesoRetirado: retirarEntrenamiento } = useSesionDeInicio({ token, dia: hoy, lectura: entrenamiento, registradas, sesionPerdida });
  const { retirado: nutricionRetirada, accesoRetirado: retirarNutricion } = useAccesoRetirado();

  const recargarNutricion = nutricion.cargar;
  const recargarHistorial = historial.cargar;
  const alCambiar = useCallback(() => {
    void recargarNutricion();
    void recargarHistorial();
  }, [recargarNutricion, recargarHistorial]);
  const registro = useRegistroDesdeInicio({ token, sesionPerdida, accesoRetirado: retirarNutricion, alCambiar });

  // ─── El día, armado ────────────────────────────────────────────────────────────────────────────
  const registrosDeHoy = datos?.records ?? null;
  const todos = useMemo(() => conLoDeHoy(historial.r?.ok ? historial.r.datos.registros : [], hoy, registrosDeHoy), [historial.r, hoy, registrosDeHoy]);
  const habituales = useMemo(() => horasHabituales(todos, horaDe), [todos]);
  const sesionesHechas = useMemo(() => registradas ?? [], [registradas]);
  const habitualDeEntrenar = useMemo(() => horaHabitualDeEntrenar(sesionesHechas, horaDe), [sesionesHechas]);
  const ocurrencias = entrenamiento.r?.ok ? entrenamiento.r.datos.data.occurrences : [];
  const etiquetaDeLaSesion = (sessionId: string): string => ocurrencias.find((o) => o.plannedSession.sessionId === sessionId)?.plannedSession.label ?? 'Entrenamiento';

  const sesionDelDia = ((): SesionDelDia | null => {
    const hechasEseDia = sesionesHechas.filter((s) => s.date === fecha && s.realizada);
    if (!esHoy) {
      const una = hechasEseDia[0];
      return una ? { estado: 'hecha', etiqueta: etiquetaDeLaSesion(una.sessionId), hora: horaDe(una.occurredAt), habitual: null, hechas: hechasEseDia.length } : null;
    }
    if (sesion.tipo === 'en-curso') return { estado: 'en-curso', etiqueta: sesion.enCurso.etiqueta, hora: null, habitual: habitualDeEntrenar, hechas: 0 };
    if (sesion.tipo !== 'sesiones') return null;
    const o = sesionPrincipal(sesion.ocurrencias);
    if (!o) return null;
    if (o.execution.state !== 'REGISTERED') return { estado: 'por-hacer', etiqueta: o.plannedSession.label, hora: null, habitual: habitualDeEntrenar, hechas: 0 };
    // Registrada como no realizada: no es algo hecho ni algo por hacer. No va en el aro; se lee en la otra mitad.
    if (!estaHecha(o)) return null;
    const laSuya = hechasEseDia.find((s) => s.sessionId === o.plannedSession.sessionId) ?? hechasEseDia[0];
    return { estado: 'hecha', etiqueta: o.plannedSession.label, hora: laSuya ? horaDe(laSuya.occurredAt) : null, habitual: habitualDeEntrenar, hechas: Math.max(1, hechasEseDia.length) };
  })();

  const comidas = datos?.meals ?? [];
  const registrosDeLaFecha = useMemo(() => (esHoy ? (registrosDeHoy ?? []).filter((r) => r.annulment === null) : registrosDelDia(todos, fecha)), [esHoy, registrosDeHoy, todos, fecha]);
  const paradas: Parada[] = esHoy ? paradasDeHoy({ comidas, tipoDeDia: datos?.selectedDayTypeId ?? null, registros: registrosDeHoy ?? [], habituales, ahora, horaDe, sesion: sesionDelDia }) : paradasDeOtroDia(registrosDeLaFecha, sesionDelDia, horaDe);
  const estado = estadoDeNutricion(nutricion.r, datos, nutricionRetirada, tipoDeHoy.resolviendo);
  // Con varios tipos de día y ninguno elegido, lo primero es elegirlo (BE no lo elige, DL-049): el centro queda para eso
  // hasta que la persona mire otra cosa.
  const eligeElDia = esHoy && estado.tipo === 'elegir-dia' && mira === null;
  const yaPideLaSalud = esHoy && estado.tipo === 'sin-a3';
  // Sin ningún plan, las dos áreas se dicen en una sola frase.
  const sinNingunPlan = esHoy && estado.tipo === 'sin-plan' && sesion.tipo === 'sin-plan';
  const centro = eligeElDia ? null : esHoy ? centroDeHoy(paradas, mira, comidas, registrosDeHoy ?? [], datos?.selectedDayTypeId ?? null) : centroDeOtroDia(paradas, mira);
  const paradaDe = (clave: string | null): Parada | null => paradas.find((p) => p.clave === clave) ?? null;
  const delCentro = paradaDe(centro);
  const aLaVista = pasando !== null ? (paradaDe(pasando) ?? delCentro) : delCentro;
  const { anterior, siguiente } = vecinas(paradas, centro);
  const conFlechas = paradas.length > 1 && (anterior !== null || siguiente !== null);

  // ─── La opción que se ve de cada comida, y cuándo fue ──────────────────────────────────────────
  // La opción a la vista es la misma que recuerda el carrusel de Nutrición, con su clave: cambiarla acá la cambia allá.
  const [, volverADibujar] = useReducer((n: number) => n + 1, 0);
  const claveDeLaOpcion = (mealId: string): string => `nutricion:opcion:${hoy}:${mealId}`;
  const indiceDeLaVista = (p: ParadaDeComida): number => indiceDeLaOpcion(p.comida.options, memoria.leerSeleccion<string | null>(token, claveDeLaOpcion(p.comida.mealId)));
  const opcionDe = (p: ParadaDeComida): OpcionDelPlan | null => p.comida.options[indiceDeLaVista(p)] ?? null;
  const verOtraOpcion = (p: ParadaDeComida) => {
    const otra = p.comida.options[(indiceDeLaVista(p) + 1) % Math.max(1, p.comida.options.length)];
    if (!otra) return;
    memoria.recordarSeleccion<string | null>(token, claveDeLaOpcion(p.comida.mealId), otra.optionId);
    volverADibujar();
  };
  const cuando = cuandoDe(cuandoElegido, aLaVista?.clave);
  const yaAnotada = aLaVista?.tipo === 'comida' && datos ? diasConLaComida(todos, aLaVista.comida, datos.meals) : [];
  const [hojaDeCuando, setHojaDeCuando] = useState(false);
  const [anotadoOtroDia, setAnotadoOtroDia] = useState<Cuando | null>(null);

  const plan = datos?.plan && datos.selectedDayTypeId ? { planId: datos.plan.planId, diaTipoId: datos.selectedDayTypeId, desde: fechaCivilDeUnInstante(datos.plan.activatedAt) } : null;

  // ─── La escena ─────────────────────────────────────────────────────────────────────────────────
  const vista = useAltoDeLaVista();
  const [ancho, setAncho] = useState<number | null>(null);
  const medirLaEscena = (e: LayoutChangeEvent) => setAncho(Math.round(e.nativeEvent.layout.width));
  const tope = ancho === null ? 0 : ancho > 560 ? 520 : Math.round(ancho * 0.72 + 80);
  // En la computadora el aro no comparte el alto con nada: la primera vista es la ventana, y abajo asoma lo que sigue.
  const alto = Math.round(compu ? Math.max(ALTO_MINIMO_EN_LA_COMPU, (vista ?? 640) - FUERA_DEL_ARO_EN_LA_COMPU) : Math.max(ALTO_MINIMO_DE_LA_ESCENA, Math.min((vista ?? 640) - FUERA_DEL_ARO, tope)));
  const cuadro = ancho === null ? null : cuadroDeInicio(ancho, alto);
  const grande = cuadro ? diametroDelCentro(cuadro) : 0;

  const mediaDe = (p: Parada): string | null => {
    if (p.tipo === 'sesion') return null;
    if (p.tipo === 'registro') return p.registro.option?.image?.mediaId ?? p.registro.evidence[0]?.mediaId ?? null;
    return (p.registro ? p.registro.option : opcionDe(p))?.image?.mediaId ?? null;
  };
  const platos: PlatoDelAro[] = paradas.map((p) => ({
    clave: p.clave,
    hora: p.hora,
    horaEscrita: horaEscritaDe(p),
    registrado: p.tipo === 'sesion' ? p.estado === 'hecha' : p.tipo === 'registro' || p.registro !== null,
    area: p.tipo === 'sesion' ? 'entrenamiento' : 'nutricion',
    escala: p.tipo === 'sesion' ? 0.7 : 1,
    paraLeer: paraLeerLaParada(p),
    dibujar: (d) =>
      p.tipo === 'sesion' ? (
        <IconoRedondo icono="entrenamiento" diametro={d} color="entrenamiento1" />
      ) : (
        <ImagenRedonda token={token} mediaId={mediaDe(p)} sesionPerdida={sesionPerdida} diametro={d} punteado={false} icono={p.tipo === 'registro' && p.registro.kind === 'DIFFERENT' ? 'distinto' : 'comida'} />
      ),
  }));
  const marca = ((): MarcaDelAro => {
    const p = delCentro;
    if (!p) return { texto: eligeElDia ? enHora(ahora) : null, llena: false, area: 'nutricion' };
    if (p.tipo === 'sesion') return { texto: p.estado === 'en-curso' ? 'en curso' : p.origen === 'sin-hora' ? 'sin hora' : enHora(p.hora), llena: p.estado === 'hecha', area: 'entrenamiento' };
    if (p.tipo === 'registro') return { texto: enHora(p.hora), llena: true, area: 'nutricion' };
    if (p.registro) return { texto: enHora(p.hora), llena: true, area: 'nutricion' };
    // Sin registrar: la hora que la persona eligió en «¿Cuándo fue?»; si no, la de siempre; y si no se sabe, ninguna.
    const elegida = cuandoDe(cuandoElegido, p.clave);
    return { texto: elegida ? enHora(elegida.hora) : p.origen === 'sin-hora' ? null : enHora(p.hora), llena: false, area: 'nutricion' };
  })();

  const loDelDia = barritasDelDia(registrosDeLaFecha, null, objetivoDeLaFecha());
  function objetivoDeLaFecha() {
    const r = lecturaDelObjetivo.r;
    const activo = r?.ok ? r.datos.data.activePlan : null;
    if (!r?.ok || !activo) return null;
    if (esHoy) return activo.objective;
    return objetivoDelDia(fecha, registrosDeLaFecha, { planId: activo.planId, diaDeActivacion: fechaCivilDeUnInstante(activo.activatedAt, r.datos.data.timeZone), objetivo: activo.objective });
  }
  const kcalDelDia = loDelDia.barritas.find((b) => b.nutriente === 'energyKcal') ?? null;

  const semana = useMemo(() => ultimosSieteDias(hoy, todos, sesionesHechas), [hoy, todos, sesionesHechas]);
  const frase: Frase = esHoy
    ? estado.tipo === 'elegir-dia' && aLaVista === null
      ? { antes: 'Hoy,', realce: '¿qué día toca?' }
      : estado.tipo !== 'lista' && aLaVista === null
        ? { antes: 'Hoy,', realce: diaDeLaSemana(hoy) }
        : fraseDeHoy(aLaVista, ahora)
    : fraseDeOtroDia(aLaVista, cualDia(fecha, hoy, diaDeLaSemana));

  async function comi(p: ParadaDeComida, opcion: OpcionDelPlan) {
    if (!plan) return;
    const elegido = cuandoDe(cuandoElegido, p.clave);
    const hecho = await registro.registrar(plan, p.comida, opcion, elegido ? { fecha: elegido.fecha, instante: instanteDe(elegido.fecha, elegido.hora, new Date(relojDelServidor.ahora()), (d) => d.getTimezoneOffset()) } : null, hoy);
    if (!hecho) return;
    setCuandoElegido(null);
    setAnotadoOtroDia(elegido && elegido.fecha !== hoy ? elegido : null);
    setMira(p.clave);
  }

  // ─── Lo que va en el centro del aro ────────────────────────────────────────────────────────────
  let enElCentro: ReactNode = null;
  if (cuadro && grande > 0) {
    const p = aLaVista;
    if (p === null && eligeElDia) {
      enElCentro = <ImagenRedonda token={token} mediaId={null} sesionPerdida={sesionPerdida} diametro={grande} icono="plan" />;
    } else if (p === null) {
      enElCentro =
        kcalDelDia?.registrado !== null && kcalDelDia?.registrado !== undefined ? (
          <View style={estilos.cifraDelCentro} accessible accessibilityLabel={`${enKcal(kcalDelDia.registrado)} kilocalorías registradas`}>
            <Texto clase="cifraGrande" maxFontSizeMultiplier={1.3}>
              {enKcal(kcalDelDia.registrado)}
            </Texto>
            <Texto clase="nota" color="tenue" maxFontSizeMultiplier={1.3}>
              kcal
            </Texto>
          </View>
        ) : null;
    } else if (p.tipo === 'sesion') {
      enElCentro = <IconoRedondo key={p.clave} icono={p.estado === 'hecha' ? 'tilde' : 'entrenamiento'} diametro={grande} color="entrenamiento1" />;
    } else {
      const nombre = p.tipo === 'comida' ? ((p.registro ? p.registro.option : opcionDe(p))?.label ?? p.comida.label) : (loQueDiceElRegistro(p.registro) ?? nombreDelRegistro(p.registro));
      enElCentro = (
        <ImagenRedonda
          key={`${p.clave}:${mediaDe(p) ?? ''}`}
          token={token}
          mediaId={mediaDe(p)}
          sesionPerdida={sesionPerdida}
          diametro={grande}
          rotulo={mediaDe(p) ? `${COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia}: ${nombre}` : null}
          icono={p.tipo === 'registro' && p.registro.kind === 'DIFFERENT' ? 'distinto' : 'comida'}
        />
      );
    }
  }

  // ─── Los bloques ────────────────────────────────────────────────────────────────────────────
  // Los mismos en el teléfono y en la computadora: lo que cambia es dónde va cada uno.
  const laSemana = (
    <View ref={sector('inicio:semana')} collapsable={false}>
      <Semana dias={semana} elegido={fecha} alElegir={verElDia} />
    </View>
  );
  const laEscena = (
    // Con su clave: al cruzar de ancho es otra, y en el navegador se vuelve a medir (react-native-web no observa una caja
    // que se reusa y antes no medía).
    <View key="escena" ref={esHoy && !eligeElDia && paradas.length > 0 ? sector('inicio:aro') : undefined} collapsable={false} style={compu ? null : estilos.escena} onLayout={medirLaEscena}>
      {cuadro && ancho !== null ? (
        <Aro
          ancho={ancho}
          alto={alto}
          platos={platos}
          centro={centro}
          horaDeArriba={eligeElDia ? ahora : horaDeArribaDe(paradas, centro)}
          ahora={esHoy ? ahora : null}
          marca={marca}
          alElegir={mirar}
          alPasar={setPasando}
          escribirLaHora={enHora}
          estorbos={conFlechas ? cajasDeLasFlechas(ancho, alto) : undefined}
        >
          {enElCentro}
        </Aro>
      ) : (
        <View style={{ height: alto }} />
      )}
      {conFlechas ? (
        <View style={estilos.flechas} pointerEvents="box-none">
          <BotonRedondo icono="izquierda" etiqueta="Lo anterior del día" alTocar={() => (anterior ? mirar(anterior) : undefined)} deshabilitado={!anterior} />
          <BotonRedondo icono="derecha" etiqueta="Lo que sigue en el día" alTocar={() => (siguiente ? mirar(siguiente) : undefined)} deshabilitado={!siguiente} />
        </View>
      ) : null}
    </View>
  );
  const loDelCentro = (
    <View style={estilos.centro} ref={esHoy && (aLaVista?.tipo === 'comida' || aLaVista?.tipo === 'sesion') ? sector('inicio:centro') : undefined} collapsable={false}>
      <LaFrase frase={frase} anchoDeLaCompu={compu ? costados.izquierda : null} />
      {!esHoy ? (
        <DeOtroDia parada={aLaVista} ir={ir} volver={() => verElDia(hoy)} />
      ) : aLaVista?.tipo === 'sesion' ? (
        <SesionEnElCentro sesion={sesion} token={token} sesionPerdida={sesionPerdida} accesoRetirado={retirarEntrenamiento} ir={irALaSesion} />
      ) : aLaVista?.tipo === 'registro' ? (
        <ComidaRegistrada registro={aLaVista.registro} ocupado={registro.ocupado} confirmar={() => void registro.confirmarPorciones(aLaVista.registro)} queSigue={mira !== null ? () => mirar(null) : null} ir={ir} />
      ) : aLaVista?.tipo === 'comida' && aLaVista.registro ? (
        <ComidaRegistrada registro={aLaVista.registro} ocupado={registro.ocupado} confirmar={() => void registro.confirmarPorciones(aLaVista.registro as RegistroDeComida)} queSigue={() => mirar(null)} ir={ir} />
      ) : aLaVista?.tipo === 'comida' ? (
        <ComidaSinRegistrar
          parada={aLaVista}
          opcion={opcionDe(aLaVista)}
          evito={evito}
          indice={indiceDeLaVista(aLaVista)}
          paraDespues={esParaDespues(aLaVista, ahora)}
          cuando={textoDeCuando(cuando, hoy, ahora, diaDeLaSemana)}
          conCuando={cuando !== null}
          ocupado={registro.ocupado === 'registrar'}
          comi={(opcion) => void comi(aLaVista, opcion)}
          otraOpcion={() => verOtraOpcion(aLaVista)}
          abrirCuando={() => setHojaDeCuando(true)}
          algoDistinto={
            plan
              ? () => {
                  recordarCuando(token, hoy, aLaVista.comida.mealId, { cuando, desde: plan.desde, conLaComida: yaAnotada });
                  ir({ nombre: 'comida-diferente', comidaId: aLaVista.comida.mealId, comida: aLaVista.comida.label, fecha: hoy, planId: plan.planId, diaTipoId: plan.diaTipoId });
                }
              : null
          }
          verElDetalle={(opcion) => ir({ nombre: 'opcion-de-comida', id: opcion.optionId, comidaId: aLaVista.comida.mealId })}
        />
      ) : estado.tipo === 'lista' ? (
        <DiaCompleto comidas={registrosDeLaFecha.length} conSesion={sesionDelDia?.estado === 'hecha'} ir={ir} />
      ) : null}
      {registro.fallo ? (
        <Texto clase="nota" color="error" accessibilityRole="alert">
          {registro.fallo.texto}
        </Texto>
      ) : null}
      {anotadoOtroDia ? (
        <View style={estilos.fila}>
          <Texto clase="nota" color="tenue" accessibilityLiveRegion="polite" style={estilos.crece}>
            {`Anotado ${cualDia(anotadoOtroDia.fecha, hoy, diaDeLaSemana).toLocaleLowerCase('es-AR')}, a las ${enHora(anotadoOtroDia.hora)}.`}
          </Texto>
          <Boton
            texto="Ver ese día"
            alto="chico"
            alTocar={() => {
              verElDia(anotadoOtroDia.fecha);
              setAnotadoOtroDia(null);
            }}
          />
        </View>
      ) : null}
      {esHoy && estado.tipo !== 'lista' && !(estado.tipo === 'elegir-dia' && aLaVista !== null) ? sinNingunPlan ? <SinNingunPlan token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} /> : <EstadoDeNutricion estado={estado} sinSalud={INICIO_PIDE_LA_SALUD} elegirDia={tipoDeHoy.elegir} reintentar={() => void nutricion.cargar()} ir={ir} /> : null}
    </View>
  );
  const laOtraMitad = esHoy && !sinNingunPlan ? (
    <LaOtraMitad
      conLaSesionEnElCentro={aLaVista?.tipo === 'sesion'}
      yaPideLaSalud={yaPideLaSalud}
      elegirElDia={estado.tipo === 'elegir-dia' && aLaVista !== null ? () => mirar(null) : null}
      sesion={sesion}
      sigue={paradas.find((p): p is ParadaDeComida => p.tipo === 'comida' && p.estado === 'la-que-sigue') ?? null}
      opcionDe={opcionDe}
      verLaComida={mirar}
      token={token}
      sesionPerdida={sesionPerdida}
      accesoRetirado={retirarEntrenamiento}
      ir={irALaSesion}
    />
  ) : null;
  const loQueLlevas = (
    <>
      {/* Sin un plan o sin el permiso no hay qué anotar: «todavía no anotaste» sobraría. */}
      {(yaPideLaSalud || (esHoy && estado.tipo === 'sin-plan')) && loDelDia.registros === 0 ? null : <LoQueLlevas esHoy={esHoy} registros={loDelDia.registros} kcal={kcalDelDia} barritas={loDelDia.barritas} noSuman={textosDeLoQueNoSuma(loDelDia.noSuman)} />}
      <SinActualizar visible={nutricion.sinActualizar} reintentar={() => void nutricion.cargar()} />
    </>
  );
  const losAvisos = (
    <>
      {compu ? <AvisoDelTope token={token} /> : null}
      <ParaResponder token={token} sesionPerdida={sesionPerdida} ir={ir} />
      <ChequeoSemanal token={token} hoy={hoy} sesionPerdida={sesionPerdida} />
      <CompartirConTusProfesionales token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />
      <CompletaTusDatos token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />
    </>
  );
  // En la tercera columna la sesión va debajo de las comidas, con su botón: en la lista sería la misma dos veces.
  const conLaSesionAparte = columnas === 3 && esHoy && aLaVista?.tipo !== 'sesion';
  const horaPorHora =
    paradas.length > 0 ? (
      <Seccion
        primera={columnas === 3}
        titulo={`${esHoy ? 'Hoy' : cualDia(fecha, hoy, diaDeLaSemana)}, hora por hora`}
        alLado={esHoy && datos && datos.dayTypes.length > 1 && datos.selectedDayTypeId ? <Boton texto="Cambiar el día" alto="chico" alTocar={() => tipoDeHoy.elegir(undefined)} /> : undefined}
      >
        {esHoy && datos ? <DiaDelPlan nombre={nombreDelDiaEnInicio(datos.dayTypes, datos.selectedDayTypeId)} /> : null}
        <HoraPorHora paradas={conLaSesionAparte ? paradas.filter((p) => p.tipo !== 'sesion') : paradas} opcionDe={opcionDe} esHoy={esHoy} ir={ir} />
        {esHoy && datos?.plan ? <Boton texto="Ver el plan" icono="plan" alTocar={() => ir({ nombre: 'plan-actual' })} style={estilos.suelto} /> : null}
      </Seccion>
    ) : null;
  const comoEstas = (
    <>
      <TuDia token={token} sesionPerdida={sesionPerdida} yaPideLaSalud={yaPideLaSalud} ir={ir} />
      <ChequeoDeFotos token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />
    </>
  );
  const lasCajas = (
    <View style={estilos.cajas}>
      <UltimaMedida token={token} sesionPerdida={sesionPerdida} yaPideLaSalud={yaPideLaSalud} ir={ir} />
      <Actividad lectura={actividad} yaPideLaSalud={yaPideLaSalud} ir={ir} />
    </View>
  );
  const laHojaDeCuando = (
    <HojaDeCuando
      visible={hojaDeCuando}
      hoy={hoy}
      ahora={ahora}
      cuando={cuando}
      habitual={aLaVista?.tipo === 'comida' ? aLaVista.habitual : null}
      desde={plan?.desde ?? null}
      conLaComida={yaAnotada}
      alElegir={(elegido) => setCuandoElegido(elegido && aLaVista ? { clave: aLaVista.clave, cuando: elegido } : null)}
      alCerrar={() => setHojaDeCuando(false)}
    />
  );

  // ─── En una computadora: lo que toca, el aro y el día, uno al lado del otro ───────────────────────
  if (compu) {
    return (
      <View style={estilos.pantalla}>
        <Guia de="inicio" />
      <AccesoIncompleto token={token} sesionPerdida={sesionPerdida} ir={ir} />
        <View style={[estilos.primeraVista, { minHeight: alto }]}>
          {/* Mide la primera vista, no lo que mida el día de al lado. Todo junto y centrado con el aro: separado quedaba un hueco. */}
          <View style={[estilos.izquierda, { width: costados.izquierda, minHeight: alto }]}>
            {loDelCentro}
            <View>
              {columnas === 2 ? laOtraMitad : null}
              {loQueLlevas}
            </View>
          </View>
          <View style={estilos.medio}>{laEscena}</View>
          {columnas === 3 ? (
            <View style={[estilos.derecha, { width: costados.derecha }]}>
              {laSemana}
              {/* Antes que las comidas: con las cuatro arriba, la sesión y su botón quedaban fuera de la primera vista. */}
              {conLaSesionAparte || estado.tipo === 'elegir-dia' ? laOtraMitad : null}
              {horaPorHora}
            </View>
          ) : null}
        </View>
        <View style={estilos.abajo}>
          {columnas === 2 ? (
            <View style={estilos.columnaDeAbajo}>
              {laSemana}
              {horaPorHora}
            </View>
          ) : null}
          {/* Los avisos van arriba de la otra columna: solos, en un renglón propio, dejaban media pantalla vacía. */}
          {columnas === 3 ? <View style={estilos.columnaDeAbajo}>{comoEstas}</View> : null}
          <View style={estilos.columnaDeAbajo}>
            {losAvisos}
            {columnas === 2 ? comoEstas : null}
            {lasCajas}
          </View>
        </View>
        {laHojaDeCuando}
      </View>
    );
  }

  return (
    <View style={estilos.pantalla}>
      <Guia de="inicio" />
      <AccesoIncompleto token={token} sesionPerdida={sesionPerdida} ir={ir} />
      <View>
        {laSemana}
        {laEscena}
        {loDelCentro}
        {laOtraMitad}
        {loQueLlevas}
      </View>
      {/* El día primero; lo que hay para responder ya está arriba, en la cabecera. */}
      <AvisoDelTope token={token} />
      {horaPorHora}
      {losAvisos}
      {comoEstas}
      {lasCajas}
      {laHojaDeCuando}
    </View>
  );
}

/** Todavía no hay plan de ninguna de las dos áreas: quién lo puede armar, en una frase. Si no se pudo leer, lo que se sabe. */
function SinNingunPlan({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const { r } = useLecturaRecordada(token, 'vinculos-aceptados', useCallback(() => api.consultarVinculos(token, { state: 'ACEPTADO' }), [token]), sesionPerdida);
  if (!r) return null;
  return (
    <View style={estilos.columna}>
      <Texto clase="nota" color="tenue">
        {(r.ok ? quienArmaElPlan(r.datos.data, identidadId) : null) ?? 'Todavía no tenés un plan activo.'}
      </Texto>
      <Boton texto="Ver tus vínculos" alTocar={() => ir({ nombre: 'vinculos' })} style={estilos.suelto} />
    </View>
  );
}

function DiaDelPlan({ nombre }: { nombre: string | undefined }) {
  if (!nombre) return null;
  return (
    <Texto clase="nota" color="tenue">
      {nombre}
    </Texto>
  );
}

// ─── La semana ──────────────────────────────────────────────────────────────────────────────────

function Semana({ dias, elegido, alElegir }: { dias: readonly DiaDeLaSemana[]; elegido: string; alElegir: (fecha: string) => void }) {
  return (
    <View style={estilos.semana} accessibilityRole="tablist" accessibilityLabel="Los últimos siete días">
      {dias.map((d) => {
        const marcado = d.fecha === elegido;
        const puntos = Math.min(d.comidas, PUNTOS_POR_DIA);
        return (
          <Pressable
            key={d.fecha}
            accessibilityRole="tab"
            accessibilityLabel={`${paraLeerElDia(d, fechaLarga(d.fecha))}${d.esHoy ? ', hoy' : ''}`}
            {...estadoParaElLector({ selected: marcado })}
            onPress={() => alElegir(d.fecha)}
            style={({ pressed }) => [estilos.dia, marcado && estilos.diaElegido, pressed && estilos.apretado]}
          >
            <Texto clase="datoChico" color="tenue" maxFontSizeMultiplier={1.3} style={estilos.letraDelDia}>
              {d.letra}
            </Texto>
            <Texto clase="nombre" color={d.esHoy ? 'enlace' : 'tinta'} maxFontSizeMultiplier={1.3} style={estilos.numeroDelDia}>
              {d.numero}
            </Texto>
            <View style={estilos.puntos}>
              {Array.from({ length: puntos }, (_, i) => (
                <View key={i} style={[estilos.punto, { backgroundColor: COLOR.nutricion2 }]} />
              ))}
              {d.conSesion ? <View style={[estilos.rayita, { backgroundColor: COLOR.entrenamiento2 }]} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── El centro ──────────────────────────────────────────────────────────────────────────────────

/** La frase de lo que toca. En la computadora va grande y lo que importa, en su propio renglón. */
function ComidaSinRegistrar({
  parada,
  opcion,
  evito,
  indice,
  paraDespues,
  cuando,
  conCuando,
  ocupado,
  comi,
  otraOpcion,
  abrirCuando,
  algoDistinto,
  verElDetalle,
}: {
  parada: ParadaDeComida;
  opcion: OpcionDelPlan | null;
  evito: LoQueEvito;
  indice: number;
  /** Todavía no llegó su hora: el botón principal deja de ser «Comí esto». */
  paraDespues: boolean;
  cuando: string;
  conCuando: boolean;
  ocupado: boolean;
  comi: (opcion: OpcionDelPlan) => void;
  otraOpcion: () => void;
  abrirCuando: () => void;
  algoDistinto: (() => void) | null;
  verElDetalle: (opcion: OpcionDelPlan) => void;
}) {
  const total = parada.comida.options.length;
  if (!opcion) {
    return (
      <View style={estilos.columna}>
        <Texto clase="nota" color="tenue">
          {TC.sinOpciones}
        </Texto>
        {algoDistinto ? <Boton texto={TC.comiAlgoDistinto} alTocar={algoDistinto} style={estilos.suelto} /> : null}
      </View>
    );
  }
  return (
    <View style={estilos.columna}>
      <View style={estilos.fila}>
        <View style={estilos.crece}>
          <Texto clase="nombre" numberOfLines={2}>
            {opcion.label}
          </Texto>
          <Aporte nutrientes={opcion.planned} />
          <MarcaParaEvitar avisos={avisosDe(opcion.items.map((i) => i.name), evito)} />
        </View>
        <BotonRedondo icono="ver" etiqueta={`${TC.verElDetalle}: ${opcion.label}`} alTocar={() => verElDetalle(opcion)} deshabilitado={ocupado} />
      </View>
      <View style={estilos.botones}>
        <View style={estilos.fila}>
          <Boton
            texto={paraDespues ? TC.yaLaComi : TC.comiEsto}
            etiqueta={`${paraDespues ? TC.yaLaComi : TC.comiEsto}: ${opcion.label}. ${cuando}`}
            tipo={paraDespues ? 'secundario' : 'principal'}
            alto="grande"
            icono="tilde"
            alTocar={() => comi(opcion)}
            ocupado={ocupado}
            style={estilos.principal}
          />
          {total > 1 ? <Boton texto={TC.otraOpcion} etiqueta={TC.otraOpcionParaLeer(((indice + 1) % total) + 1, total)} alto="grande" alTocar={otraOpcion} deshabilitado={ocupado} style={estilos.secundario} /> : null}
        </View>
        <View style={estilos.fila}>
          <Boton texto={cuando} etiqueta={`¿Cuándo fue? ${cuando}`} alto="chico" icono="reloj" elegido={conCuando ? true : undefined} alTocar={abrirCuando} deshabilitado={ocupado} style={estilos.chico} />
          {algoDistinto ? <Boton texto={TC.comiAlgoDistinto} alto="chico" alTocar={algoDistinto} deshabilitado={ocupado} style={estilos.chico} /> : null}
        </View>
      </View>
    </View>
  );
}

function ComidaRegistrada({ registro: r, ocupado, confirmar, queSigue, ir }: { registro: RegistroDeComida; ocupado: 'registrar' | 'confirmar' | null; confirmar: () => void; queSigue: (() => void) | null; ir: Ir }) {
  const que = loQueDiceElRegistro(r);
  const sinConfirmar = r.kind === 'PLAN_OPTION' && r.consumption?.status === 'UNCONFIRMED';
  const suma = kcalDe(r.consumed) !== null;
  const opcion = r.option;
  const mealId = r.meal?.mealId;
  return (
    <View style={estilos.columna}>
      <View>
        <View style={estilos.anotado}>
          <Icono nombre="tilde" tamano={16} color="nutricion1" marcado />
          <Texto clase="notaFuerte" color="nutricion1">{`Anotado a las ${horaEscrita(r.occurredAt)}`}</Texto>
        </View>
        {que ? (
          <Texto clase="nombre" numberOfLines={2}>
            {que}
          </Texto>
        ) : null}
        {r.approximateQuantity ? (
          <Texto clase="nota" color="tenue">
            {r.approximateQuantity}
          </Texto>
        ) : null}
        {suma && r.consumed ? (
          <Aporte nutrientes={r.consumed} />
        ) : (
          <Texto clase="nota" color="tenue">
            {sinConfirmar ? TC.sinCantidades : COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular}
          </Texto>
        )}
      </View>
      {sinConfirmar && opcion ? (
        <View style={estilos.botones}>
          <Boton texto={TC.comiLaPorcion} tipo="principal" alto="grande" icono="tilde" alTocar={confirmar} ocupado={ocupado === 'confirmar'} />
          <View style={estilos.filaQueEnvuelve}>
            <Boton texto={TC.otraCantidad} alto="chico" alTocar={() => ir({ nombre: 'opcion-de-comida', id: opcion.optionId, ...(mealId ? { comidaId: mealId } : {}), registroId: r.recordId })} deshabilitado={ocupado !== null} style={estilos.aSuAncho} />
            <Boton texto={TC.corregir} etiqueta={COPY_REGISTRO_DE_COMIDAS.verOCorregir} alto="chico" alTocar={() => ir({ nombre: 'registro-nutricional', id: r.recordId })} style={estilos.aSuAncho} />
            {queSigue ? <Boton texto={TC.queSigue} alto="chico" alTocar={queSigue} style={estilos.aSuAncho} /> : null}
          </View>
        </View>
      ) : (
        <View style={estilos.fila}>
          {queSigue ? <Boton texto={TC.queSigue} tipo="principal" alto="grande" icono="derecha" iconoAlFinal alTocar={queSigue} style={estilos.principal} /> : null}
          <Boton texto={TC.corregir} etiqueta={COPY_REGISTRO_DE_COMIDAS.verOCorregir} alto="grande" alTocar={() => ir({ nombre: 'registro-nutricional', id: r.recordId })} style={estilos.secundario} />
        </View>
      )}
    </View>
  );
}

function DiaCompleto({ comidas, conSesion, ir }: { comidas: number; conSesion: boolean; ir: Ir }) {
  const lo = [comidas === 1 ? '1 comida registrada' : `${numero(comidas)} comidas registradas`, conSesion ? 'una sesión' : null].filter(Boolean).join(' y ');
  return (
    <View style={estilos.columna}>
      <Texto clase="nombre">{comidas === 0 && !conSesion ? 'No queda nada por anotar.' : `${lo}.`}</Texto>
      <Boton texto="Ver Nutrición" icono="nutricion" alTocar={() => ir({ nombre: 'hoy' })} style={estilos.suelto} />
    </View>
  );
}

/** Otro día: lo que quedó registrado, para leer. Corregirlo abre el registro de siempre. */
function DeOtroDia({ parada, ir, volver }: { parada: Parada | null; ir: Ir; volver: () => void }) {
  const r = parada && parada.tipo !== 'sesion' ? parada.registro : null;
  const que = r ? loQueDiceElRegistro(r) : null;
  return (
    <View style={estilos.columna}>
      {parada?.tipo === 'sesion' ? (
        <Texto clase="nombre">{parada.hechas > 1 ? `${numero(parada.hechas)} sesiones hechas` : `Hecha a las ${enHora(parada.hora)}`}</Texto>
      ) : r ? (
        <>
          <View>
            <Texto clase="notaFuerte" color="nutricion1">{`A las ${horaEscrita(r.occurredAt)}`}</Texto>
            {que ? (
              <Texto clase="nombre" numberOfLines={2}>
                {que}
              </Texto>
            ) : null}
          </View>
          {kcalDe(r.consumed) !== null && r.consumed ? (
            <Aporte nutrientes={r.consumed} />
          ) : (
            <Texto clase="nota" color="tenue">
              Quedó registrado sin cantidades.
            </Texto>
          )}
        </>
      ) : (
        <Texto clase="nota" color="tenue">
          Ese día no tiene nada registrado. No quiere decir que no hayas comido ni entrenado.
        </Texto>
      )}
      <View style={estilos.filaQueEnvuelve}>
        <Boton texto="Volver a hoy" tipo="principal" icono="hoy" alTocar={volver} style={estilos.aSuAncho} />
        {r ? <Boton texto={TC.corregir} etiqueta={COPY_REGISTRO_DE_COMIDAS.verOCorregir} alTocar={() => ir({ nombre: 'registro-nutricional', id: r.recordId })} style={estilos.aSuAncho} /> : null}
      </View>
    </View>
  );
}

function SesionEnElCentro({ sesion, token, sesionPerdida, accesoRetirado, ir }: { sesion: SesionDeInicio; token: string; sesionPerdida: AlPerderLaSesion; accesoRetirado: Parameters<typeof AccionesDeLaOcurrencia>[0]['accesoRetirado']; ir: Ir }) {
  if (sesion.tipo === 'en-curso') {
    return (
      <View style={estilos.columna}>
        <Texto clase="nota" color="tenue">
          {[sesion.marcha === 'en-pausa' ? 'En pausa' : null, sesion.detalle, sesion.serie].filter(Boolean).join(' · ')}
        </Texto>
        <AccionesDeLaSesionEnCurso sesion={sesion} token={token} sesionPerdida={sesionPerdida} ir={ir} aLoAncho />
      </View>
    );
  }
  if (sesion.tipo !== 'sesiones') return null;
  const o = sesionPrincipal(sesion.ocurrencias);
  if (!o) return null;
  return (
    <View style={estilos.columna}>
      <Texto clase="nota" color="tenue">
        {[sesion.encabezado, detalleDeLaOcurrencia(o, sesion.hoy)].filter(Boolean).join(' · ')}
      </Texto>
      <AccionesDeLaOcurrencia key={o.occurrenceId} ocurrencia={o} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} aLoAncho />
      <View style={estilos.filaQueEnvuelve}>
        {sesion.otras ? <OtraSesion otras={sesion.otras} hoy={sesion.hoy} /> : null}
        <Boton texto="Ver Entrenamiento" alto="chico" alTocar={() => ir({ nombre: 'entrenamiento' })} style={estilos.chico} />
      </View>
      {sesion.notas.map((n) => (
        <Texto key={n} clase="nota" color="tenue">
          {n}
        </Texto>
      ))}
    </View>
  );
}

// ─── La otra mitad del día ──────────────────────────────────────────────────────────────────────

function LaOtraMitad({
  conLaSesionEnElCentro,
  yaPideLaSalud,
  elegirElDia,
  sesion,
  sigue,
  opcionDe,
  verLaComida,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
}: {
  conLaSesionEnElCentro: boolean;
  /** Las comidas ya dicen que falta el consentimiento de datos de salud. */
  yaPideLaSalud: boolean;
  /** Si falta elegir el día del plan y arriba hay otra cosa: vuelve a la pregunta. */
  elegirElDia: (() => void) | null;
  sesion: SesionDeInicio;
  sigue: ParadaDeComida | null;
  opcionDe: (p: ParadaDeComida) => OpcionDelPlan | null;
  verLaComida: (clave: string) => void;
  token: string;
  sesionPerdida: AlPerderLaSesion;
  accesoRetirado: Parameters<typeof AccionesDeLaOcurrencia>[0]['accesoRetirado'];
  ir: Ir;
}) {
  // En un teléfono angosto, o con la letra agrandada, el botón al costado corta el nombre de la sesión: va debajo.
  const ventana = useWindowDimensions();
  const botonDebajo = ventana.width / ventana.fontScale < 360;
  // Con la sesión arriba, la otra mitad es la comida que sigue.
  if (conLaSesionEnElCentro) {
    if (elegirElDia)
      return (
        <View style={estilos.mitad}>
          <ImagenRedonda token={token} mediaId={null} sesionPerdida={sesionPerdida} diametro={56} />
          <View style={estilos.crece}>
            <Texto clase="nombre" numberOfLines={1}>
              Tus comidas de hoy
            </Texto>
            <Texto clase="nota" color="tenue" numberOfLines={2}>
              {COPY_NUTRICION.elegiDiaTipo}
            </Texto>
          </View>
          <Boton texto="Elegir" etiqueta={COPY_NUTRICION.elegiDiaTipo} alTocar={elegirElDia} />
        </View>
      );
    if (!sigue) return null;
    const opcion = opcionDe(sigue);
    return (
      <View style={estilos.mitad}>
        <ImagenRedonda token={token} mediaId={opcion?.image?.mediaId ?? null} sesionPerdida={sesionPerdida} diametro={56} />
        <View style={estilos.crece}>
          <Texto clase="nombre" numberOfLines={1}>
            {sigue.comida.label}
          </Texto>
          <Texto clase="nota" color="tenue" numberOfLines={1}>
            {opcion?.label ?? TC.sinOpciones}
          </Texto>
        </View>
        <Boton texto="Ver" etiqueta={`Ver ${sigue.comida.label}`} alTocar={() => verLaComida(sigue.clave)} />
      </View>
    );
  }
  if (sesion.tipo === 'cargando') return null;
  if (sesion.tipo === 'falla')
    return (
      <View style={estilos.mitad}>
        <MarcaDeLaSesion />
        <View style={estilos.crece}>
          <NoSePudo falla={sesion.falla} reintentar={sesion.reintentar} />
        </View>
      </View>
    );
  if (sesion.tipo === 'en-curso') {
    const acciones = <AccionesDeLaSesionEnCurso sesion={sesion} token={token} sesionPerdida={sesionPerdida} ir={ir} />;
    return (
      <View style={estilos.mitad}>
        <MarcaDeLaSesion />
        <View style={estilos.crece}>
          <Texto clase="nombre" numberOfLines={2}>
            {sesion.enCurso.etiqueta}
          </Texto>
          <Texto clase="nota" color="tenue" numberOfLines={2}>
            {[sesion.marcha === 'en-pausa' ? 'En pausa' : COPY_ENTRENAMIENTO.enCurso, sesion.enCorto].filter(Boolean).join(' · ')}
          </Texto>
          {botonDebajo ? <View style={estilos.botonDebajo}>{acciones}</View> : null}
        </View>
        {botonDebajo ? null : acciones}
      </View>
    );
  }
  if (sesion.tipo === 'sesiones')
    return (
      <View>
        {sesion.ocurrencias.map((o) => {
          const acciones = <AccionesDeLaOcurrencia ocurrencia={o} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} />;
          return (
          <View key={o.occurrenceId} style={estilos.mitad}>
            <MarcaDeLaSesion hecha={estaHecha(o)} />
            <View style={estilos.crece}>
              <Texto clase="nombre" numberOfLines={2}>
                {o.plannedSession.label}
              </Texto>
              <Texto clase="nota" color="tenue" numberOfLines={2}>
                {detalleCortoDeLaOcurrencia(o, sesion.hoy)}
              </Texto>
              {botonDebajo ? <View style={estilos.botonDebajo}>{acciones}</View> : null}
            </View>
            {botonDebajo ? null : acciones}
          </View>
          );
        })}
        {sesion.notas.map((n) => (
          <Texto key={n} clase="nota" color="tenue">
            {n}
          </Texto>
        ))}
      </View>
    );
  if (sesion.tipo === 'no-disponible') {
    // Sin el consentimiento de salud, arriba ya lo dice el plan de comidas: una vez alcanza.
    if (yaPideLaSalud) return null;
    return (
      <View style={estilos.mitad}>
        <MarcaDeLaSesion />
        <View style={estilos.crece}>
          <PlanNoDisponible token={token} sesionPerdida={sesionPerdida} texto={COPY_ENTRENAMIENTO.planNoDisponible} sinSalud={ENTRENAR_PIDE_LA_SALUD} ir={ir} />
        </View>
      </View>
    );
  }
  const texto = sesion.tipo === 'sin-plan' ? COPY_ENTRENAMIENTO.sinPlanAsesorado : sesion.tipo === 'nada-hoy' ? sesion.texto : COPY_ENTRENAMIENTO.planNoDisponible;
  return (
    <View style={estilos.mitad}>
      <MarcaDeLaSesion />
      <View style={estilos.crece}>
        <Texto clase="nota" color="tenue">
          {texto}
        </Texto>
        {sesion.tipo === 'nada-hoy'
          ? sesion.notas.map((n) => (
              <Texto key={n} clase="nota" color="tenue">
                {n}
              </Texto>
            ))
          : null}
      </View>
      {sesion.tipo === 'retirado' ? <Boton texto="Ver tus vínculos" alTocar={() => ir({ nombre: 'vinculos' })} /> : null}
    </View>
  );
}

// ─── Lo que llevás ──────────────────────────────────────────────────────────────────────────────

function LoQueLlevas({
  esHoy,
  registros,
  kcal,
  barritas,
  noSuman,
}: {
  esHoy: boolean;
  registros: number;
  kcal: ReturnType<typeof barritasDelDia>['barritas'][number] | null;
  barritas: ReturnType<typeof barritasDelDia>['barritas'];
  noSuman: readonly string[];
}) {
  const macros = barritas.filter((b) => b.nutriente !== 'energyKcal');
  const nombre = { proteinG: 'proteínas', carbohydrateG: 'carbohidratos', fatG: 'grasas', energyKcal: '' } as const;
  let texto: ReactNode;
  let paraLeer: string;
  if (registros === 0) {
    paraLeer = esHoy ? 'Todavía no anotaste comidas hoy.' : 'Ese día no tiene comidas registradas.';
    texto = paraLeer;
  } else if (!kcal || kcal.registrado === null) {
    paraLeer = kcal?.faltaDato ? 'Las calorías no se pueden sumar: a un alimento le falta el dato.' : esHoy ? 'Lo que anotaste todavía no suma: falta confirmar cuánto comiste.' : 'Ese día quedó registrado sin cantidades.';
    texto = paraLeer;
  } else {
    const de = kcal.objetivo !== null ? ` de ${enKcal(kcal.objetivo)}` : '';
    paraLeer = `${esHoy ? 'Llevás' : 'Ese día,'} ${enKcal(kcal.registrado)}${de} kilocalorías. ${macros.map((b) => `${nombre[b.nutriente]}: ${b.registrado === null ? 'sin dato' : `${enKcal(b.registrado)} gramos`}`).join(', ')}.`;
    texto = (
      <>
        {esHoy ? 'Llevás ' : 'Ese día, '}
        <Texto clase="notaFuerte">{enKcal(kcal.registrado)}</Texto>
        {`${de} kcal`}
      </>
    );
  }
  const conMacros = registros > 0 && kcal !== null && kcal.registrado !== null;
  const gramosDe = (m: Macro): string | null => {
    const v = macros.find((b) => b.nutriente === m)?.registrado;
    return v === null || v === undefined ? null : enKcal(v);
  };
  return (
    <View style={estilos.llevas}>
      <View style={estilos.filaQueEnvuelve} accessible accessibilityRole="summary" accessibilityLabel={paraLeer}>
        <Texto clase="nota" color="tenue" importantForAccessibility="no" accessibilityElementsHidden style={estilos.crece}>
          {texto}
        </Texto>
        {conMacros ? <LosMacros valores={{ proteinG: gramosDe('proteinG'), carbohydrateG: gramosDe('carbohydrateG'), fatG: gramosDe('fatG') }} /> : null}
      </View>
      {/* El hilo: cuánto de lo indicado para el día. Sin objetivo o sin dato, punteado: no es un cero. Sin nada anotado ni objetivo, no va. */}
      {registros > 0 || (kcal && kcal.lleno !== null) ? <View style={[estilos.hilo, kcal?.lleno === null || kcal === null ? estilos.hiloSinDato : null]}>{kcal && kcal.lleno !== null ? <View style={[estilos.hiloLleno, { width: `${Math.round(kcal.lleno * 100)}%` }]} /> : null}</View> : null}
      {(conMacros || kcal?.faltaDato ? noSuman : []).map((t) => (
        <Texto key={t} clase="nota" color="tenue">
          {t}
        </Texto>
      ))}
    </View>
  );
}

// ─── Hora por hora ──────────────────────────────────────────────────────────────────────────────

function HoraPorHora({ paradas, opcionDe, esHoy, ir }: { paradas: readonly Parada[]; opcionDe: (p: ParadaDeComida) => OpcionDelPlan | null; esHoy: boolean; ir: Ir }) {
  return (
    <View>
      {enElOrdenDelDia(paradas).map((p) => {
        const registrado = p.tipo === 'sesion' ? p.estado === 'hecha' : p.tipo === 'registro' || p.registro !== null;
        const r = p.tipo === 'sesion' ? null : p.registro;
        const titulo = p.tipo === 'sesion' ? p.etiqueta : p.tipo === 'registro' ? nombreDelRegistro(p.registro) : p.comida.label;
        const detalle =
          p.tipo === 'sesion'
            ? p.estado === 'hecha'
              ? 'Sesión hecha'
              : p.estado === 'en-curso'
                ? 'Sesión en curso'
                : 'La sesión de hoy'
            : r
              ? (loQueDiceElRegistro(r) ?? 'Registrado')
              : p.tipo === 'comida'
                ? `Sin anotar${opcionDe(p) ? ` · ${opcionDe(p)?.label}` : ''}`
                : null;
        const kcal = r ? kcalDe(r.consumed) : null;
        const abrir = p.tipo === 'sesion' ? () => ir({ nombre: 'entrenamiento' }) : r ? () => ir({ nombre: 'registro-nutricional', id: r.recordId }) : p.tipo === 'comida' && esHoy ? () => ir({ nombre: 'hoy', accion: 'registrar', comida: p.comida.mealId }) : null;
        const paraLeer = `${paraLeerLaParada(p)}${kcal !== null ? `, ${enKcal(kcal)} kilocalorías` : ''}`;
        const fila = (
          <>
            <Texto clase="dato" color={registrado ? 'tinta' : 'tenue'} style={estilos.horaDeLaFila}>
              {p.tipo === 'sesion' && p.estado === 'en-curso' ? 'ahora' : (horaEscritaDe(p) ?? '')}
            </Texto>
            <View style={[estilos.puntoDeLaFila, { borderColor: COLOR[p.tipo === 'sesion' ? 'entrenamiento2' : 'nutricion2'] }, registrado ? { backgroundColor: COLOR[p.tipo === 'sesion' ? 'entrenamiento2' : 'nutricion2'] } : estilos.puntoHueco]} />
            <View style={estilos.crece}>
              <Texto clase="nombre" numberOfLines={1}>
                {titulo}
              </Texto>
              {detalle ? (
                <Texto clase="nota" color="tenue" numberOfLines={2}>
                  {detalle}
                </Texto>
              ) : null}
            </View>
            {kcal !== null ? (
              <Texto clase="dato" color="tenue">
                {`${enKcal(kcal)} kcal`}
              </Texto>
            ) : null}
            {abrir ? <Icono nombre="derecha" tamano={18} color="tenue" /> : null}
          </>
        );
        return abrir ? (
          <Pressable key={p.clave} accessibilityRole="button" accessibilityLabel={paraLeer} onPress={abrir} style={({ pressed }) => [estilos.filaDeHora, pressed && estilos.apretado]}>
            {fila}
          </Pressable>
        ) : (
          <View key={p.clave} accessible accessibilityLabel={paraLeer} style={estilos.filaDeHora}>
            {fila}
          </View>
        );
      })}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  // El contenido de la app deja 20 a cada lado y arriba: la escena usa todo el ancho y sube hasta la cabecera.
  pantalla: { gap: ESPACIO.grande, marginTop: -6 },
  semana: { flexDirection: 'row', gap: 2 },
  dia: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: ESPACIO.minimo, borderRadius: RADIO.control, borderWidth: 1, borderColor: C.fondo },
  diaElegido: { borderColor: C.lineaFuerte, backgroundColor: C.velo },
  letraDelDia: { lineHeight: 14 },
  numeroDelDia: { lineHeight: 20 },
  puntos: { flexDirection: 'row', gap: 2, height: 5, alignItems: 'center' },
  punto: { width: 5, height: 5, borderRadius: 2.5 },
  // La sesión se distingue también por la forma: en el tema claro los dos colores son oscuros.
  rayita: { width: 10, height: 4, borderRadius: 2, marginLeft: 1 },
  escena: { marginHorizontal: -MARGEN },
  cifraDelCentro: { alignItems: 'center' },
  // Las flechas, en las esquinas de abajo de la escena: ahí el aro no pasa.
  flechas: { position: 'absolute', left: MARGEN, right: MARGEN, bottom: 0, flexDirection: 'row', justifyContent: 'space-between' },
  centro: { gap: 10, marginTop: 10 },
  columna: { gap: ESPACIO.medio },
  botones: { gap: ESPACIO.chico },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  filaQueEnvuelve: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.chico },
  principal: { flexGrow: 1.4, flexBasis: 0 },
  secundario: { flexGrow: 1, flexBasis: 0 },
  chico: { flexGrow: 1, flexBasis: 0 },
  // Un botón de una fila que envuelve: ocupa lo que pide su texto y crece para llenar la fila.
  aSuAncho: { flexGrow: 1 },
  suelto: { alignSelf: 'flex-start' },
  crece: { flex: 1 },
  botonDebajo: { alignSelf: 'flex-start', marginTop: ESPACIO.chico },
  anotado: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mitad: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.minimo, marginTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  llevas: { gap: 6, paddingTop: 9, marginTop: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  hilo: { height: 4, borderRadius: 2, backgroundColor: C.superficieAlta, overflow: 'hidden' },
  hiloSinDato: { backgroundColor: C.fondo, borderWidth: 1, borderStyle: 'dashed', borderColor: C.lineaFuerte },
  hiloLleno: { height: 4, borderRadius: 2, backgroundColor: C.nutricion2 },
  cajas: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.medio },
  filaDeHora: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave, paddingVertical: ESPACIO.chico },
  horaDeLaFila: { width: 46 },
  puntoDeLaFila: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.6 },
  puntoHueco: { borderStyle: 'dashed' },
  apretado: { opacity: 0.6 },
  // En la computadora: lo que toca a la izquierda, el aro en el medio y el día a la derecha.
  primeraVista: { flexDirection: 'row' },
  izquierda: { alignSelf: 'flex-start', justifyContent: 'center', gap: ESPACIO.grande, paddingTop: ESPACIO.chico },
  medio: { flex: 1, minWidth: 0 },
  derecha: { gap: ESPACIO.normal },
  abajo: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACIO.enorme },
  columnaDeAbajo: { flex: 1, minWidth: 0, gap: ESPACIO.grande },
}));
