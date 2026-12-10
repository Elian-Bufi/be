'use client';

/**
 * Website `/pro/advisees?id=…` — la ficha del asesorado (10-B01:746 como query por el export estático; DL-041):
 * - Encabezado con cada vínculo por alcance y su estado mínimo (10-B04 §28-§29; H10-04-04). El profesional ve
 *   «Acceso no disponible» sin la causa: nunca `B2=true` ni `PDP=DENY`.
 * - «Resumen» (API-DSH-03 mínimo, DL-031): cada lectura pasa por el PDP, sin caché (T-PDP-1). Los dominios no disponibles
 *   no se listan: se avisa la vista parcial, sin «Datos ocultos: …» (10-B04 §41).
 * - 404 = no hay nada que mostrar: el mismo texto neutral para inexistente, ajeno, revocado o finalizado
 *   (UC-I02 E05; 10-B10:407). Es el estado que se ve cuando el asesorado revoca: el corte no espera a la sesión.
 * RP-01 (WP-RECORRIDO-PLAN-PULIDO, DL-188): sin «Actualizar» ni «Consultado a las», como la cabecera de las áreas (es la
 * misma pieza). Al volver a la pestaña del navegador, la ficha vuelve a leer en silencio; si cambió algo que no escribió
 * quien mira (`datos-nuevos.ts`), avisa «Hay datos nuevos · Ver», y «Ver» repite las lecturas de la vista abierta.
 *
 * WP-DASHBOARD-PROFESIONAL: la ficha tiene tres vistas —Resumen, Línea de tiempo y Analizar— con el mismo período,
 * todo en la URL (`vista=`, `p=` o `desde`/`hasta`, y el estado de cada vista). WP-GRAFICOS rama E suma «Patrones»
 * entre «Resumen» y «Línea de tiempo» (GR-T12).
 *
 * WP-DASHBOARD-COMPRENSION (encargo del 2026-10-09):
 * - **Ficha del asesorado:** el nombre visible es el título; la identidad técnica ocupa una línea.
 * - **Acceso actual (§3.A):** el estado por área sale de los vínculos y de lo que el resumen deja leer: si el PDP ya no
 *   deja leer un área, el encabezado no la muestra «Activo». Cuando una lectura dice «no disponible» para un área que el
 *   encabezado mostraba activa, se vuelve a preguntar el acceso sin vaciar la pantalla, y las lecturas de la ficha se
 *   repiten con el acceso nuevo. Una falla de red no es una revocación (solo avisan las respuestas explícitas). Al volver
 *   a la pestaña del navegador después de un rato, el acceso se vuelve a preguntar: un evento, no un sondeo. Nunca se
 *   dice quién retiró el acceso ni por qué.
 *
 * WP-ESCRITORIO-AMABLE (parte 1): **el marco de la ficha.** Lo que no cambia al pasar de una vista a otra va en una
 * franja de lado a lado, pegada a la barra de marca, en tres renglones: quién es, con «Pedir información» y «Actualizar»
 * con la hora; el acceso actual; y las tres vistas con el período. Siempre se sabe dónde se está sin desplazarse. La miga se retiró: la barra
 * de marca ya vuelve al Espacio profesional. Desde UX-F01 (auditoría UX 01), además, el botón fantasma «Espacio profesional»
 * al principio del primer renglón, como la vuelta del marco de cada área (RP-01).
 *
 * WP-NOTAS-DE-COORDINACION (DL-140): «Nota de coordinación» abre el diálogo para escribirle a los otros profesionales que
 * acompañan a la persona (UC-E07: se coordina desde el tablero). El diálogo es uno para toda la ficha: lo abren también el
 * Resumen y el detalle de una nota propia, para corregirla.
 *
 * Bloque 5 del encargo de consolidación (2026-10-19): la densidad del primer renglón. Sobre la maqueta 01 aprobada, va UNA
 * acción principal según el momento de la persona (`accionDeLaFicha`: preparar la revisión de la semana, seguir el borrador
 * o empezar el plan; con todo al día, ninguna), y lo de vez en cuando, «Pedir información» y «Nota de coordinación», en el
 * menú «Más». Desde RP-01 (DL-188), sin «Actualizar» ni la hora de la consulta: la ficha se revalida al recuperar el foco.
 *
 * WP-TABLERO-ALTA-GAMA TB-05 (DL-163 D-2): el monograma de la persona va al lado de su nombre. Con «Ocultar nombres», el
 * título es la referencia neutral y el monograma lleva el ícono; el nombre que reciben las vistas (la exportación de
 * «Analizar», el diálogo de la nota) es el mismo que se ve.
 *
 * DL-208: al lado del nombre, el celular que la persona cargó en la app, con «Escribir por WhatsApp» y «Copiar el número»
 * (sin teléfono, nada); y su sexo para los cálculos, para quien lo use (la figura de «Última toma»), en un contexto.
 */
import { COPY_HISTORIA_ANTERIOR, COPY_PISTAS, COPY_NOTAS_DE_COORDINACION, COPY_VINCULO, RECORRIDO_DE_LA_FICHA, sinAccesoPorAhoraPorque, todasLasPaginas, type DominioDeAnalisis, type NombreDeIcono, type PerfilDelAsesorado, type Vinculo } from '@be/domain';
import { Enlace } from '../../../components/enlace';
import { BotonVerElRecorrido, RecorridoGuiado, useRecorridoGuiado } from '../../../components/recorrido-guiado';
import { useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Cargando, ErrorConReintento } from '../../../components/estados';
import { Aviso } from '../../../components/formulario';
import { Icono } from '../../../components/icono';
import { MenuDeAcciones } from '../../../components/menu-de-acciones';
import { Retrato } from '../../../components/retrato';
import { useAntesDeSalir } from '../../../components/salida-segura';
import { api } from '../../../lib/api';
import { anotarNombrePropio, nombrePropioEn } from '../../../lib/nombre-propio';
import { useNombres } from '../../../lib/nombres-ocultos';
import { SinEspacioProfesional, useEspacioProfesional } from '../espacio-profesional';
import { COPY_LUGAR } from '../lugar-del-espacio';
import { AccesoPorArea, CLAVE_DEL_DOMINIO, DOMINIO_DEL_ALCANCE, estadoDelArea, type LecturaPorArea } from './acceso-por-area';
import { accionDeLaFicha, rutaDeLaAccion, type AccionDeLaFicha } from './accion-de-la-ficha';
import { COPY_DATOS_NUEVOS, hayDatosNuevos, huellaDelArea, VOLVER_A_LEER_AL_VOLVER_MS } from './datos-nuevos';
import { DialogoDeNota } from './nota-de-coordinacion';
import { ProveedorDelPerfilDeLaPersona, ProveedorDeLaRelecturaDelPerfil, TelefonoDeLaPersona } from './datos-de-la-persona';
import { useRelecturaDelPerfil } from './relectura-del-perfil';
import { areaParaAbrir, hrefDeLaHistoriaAnterior } from './previous-history/historia-anterior';
import { vaciarSegunElAcceso } from './resumen-del-area/bandeja';
import { PestanasDelSeguimiento, SelectorDePeriodo } from './seguimiento/barra';
import { motivoDeFalla, ProveedorDelSeguimiento, type PanelDelResumen, type PedidoDeNota } from './seguimiento/contexto';
import { conRetorno, hoyEn, inicioDelAcompanamiento, leerVista, periodoDeLaFicha, periodoEnInstantes, valorDeRetorno, type Acompanamiento, type Periodo } from './seguimiento/estado';
import { LineaDeTiempo } from './seguimiento/linea-de-tiempo';
import { ResumenDelSeguimiento } from './seguimiento/resumen';
import { Pista } from '../../../components/pista';
import { ComoSeLeeEstaVista } from './seguimiento/como-se-lee';
import { EsperandoSesion } from '../../../lib/sesion';

// WP-GRAFICOS rama E (GR-T12): «Patrones», con sus gráficos cargados a pedido, como «Analizar».
const Patrones = dynamic(() => import('./graficos/patrones/patrones-de-la-ficha-en-pantalla').then((m) => m.PatronesDeLaFicha), { ssr: false, loading: () => <Cargando forma="grafico" que="los patrones" /> });
const Analizar = dynamic(() => import('./seguimiento/analizar').then((m) => m.Analizar), { ssr: false, loading: () => <Cargando forma="grafico" que="Analizar" /> });

/** El ícono de cada eslabón de la acción del momento (TB-09). */
const ICONO_DE_LA_ACCION: Readonly<Record<AccionDeLaFicha['tipo'], NombreDeIcono>> = { aplicar: 'aplicar', revisar: 'revision', borrador: 'borrador', empezar: 'plan' };

/** TB-16: mientras no se leyeron los vínculos, no se sabe desde cuándo: el período es el por omisión. */
const SIN_ACOMPANAMIENTO: Acompanamiento = { inicio: null, porArea: {} };

type Encabezado = { tipo: 'cargando' } | { tipo: 'error' } | { tipo: 'listo'; vinculos: readonly Vinculo[] };

/** Lo que el resumen deja leer, área por área. Sin resumen todavía, vale el estado de cada vínculo. */
const lecturaSegun = (panel: PanelDelResumen): LecturaPorArea => (panel.tipo === 'listo' ? (dominio) => panel.datos.domains[CLAVE_DEL_DOMINIO[dominio]].available : null);

/** Cada cuánto, como mucho, se vuelve a preguntar el acceso por un aviso de «no disponible». */
const ESPERA_ENTRE_REVALIDACIONES_MS = 5_000;

export function Workspace() {
  const parametros = useSearchParams();
  const router = useRouter();
  const antesDeSalir = useAntesDeSalir();
  const id = parametros.get('id') ?? '';
  const vista = leerVista(parametros.get('vista'));
  const claveDelPeriodo = `${parametros.get('p') ?? ''}|${parametros.get('desde') ?? ''}|${parametros.get('hasta') ?? ''}|${parametros.get('etapa') ?? ''}`;
  const { token, sesionPerdida, yo, cargarYo } = useEspacioProfesional(`/pro/advisees?id=${id}`);
  const [panel, setPanel] = useState<PanelDelResumen>({ tipo: 'cargando' });
  const [encabezado, setEncabezado] = useState<Encabezado>({ tipo: 'cargando' });
  /**
   * TB-16 (DL-163 D-7): desde cuándo acompaña este profesional a la persona, de los vínculos que ya lee el marco. Con
   * menos de 90 días y sin un período elegido en la URL, el período por omisión arranca ahí, y lo dice.
   */
  // En su propio estado, por persona: cada lectura vuelve a poner el encabezado en «cargando», y el período no oscila.
  const [acompanamientoLeido, setAcompanamientoLeido] = useState<{ readonly id: string; readonly valor: Acompanamiento } | null>(null);
  const acompanamiento: Acompanamiento = acompanamientoLeido?.id === id ? acompanamientoLeido.valor : SIN_ACOMPANAMIENTO;
  /** La persona de la que ya se leyeron los vínculos al menos una vez (bien o mal): desde ahí, el período es el bueno. */
  const [vinculosLeidosDe, setVinculosLeidosDe] = useState<string | null>(null);
  const periodoConocido = vinculosLeidosDe === id;
  const periodoEfectivo = (inicio: string | null): Periodo => {
    const url = new URLSearchParams(parametros.toString());
    return periodoDeLaFicha(url, inicio, undefined, vista === 'resumen');
  };
  const enPalabras = (p: Periodo) => `${p.preset ?? ''}|${p.desde}|${p.hasta}`;
  const claveDelEfectivo = enPalabras(periodoEfectivo(acompanamiento.inicio));
  // El período, por su valor: si los vínculos no lo cambian (la cohorte, cualquiera con 90 días o más), nada se relee.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const periodo = useMemo(() => periodoEfectivo(acompanamiento.inicio), [claveDelPeriodo, claveDelEfectivo]);
  // RP-01: lo que se ve, en una huella, para decir «Hay datos nuevos» al volver a la pestaña.
  const huellaVista = useRef<string | null>(null);
  const [hayNuevos, setHayNuevos] = useState(false);
  // Sube cuando cambia lo que se puede leer, y con «Ver» en «Hay datos nuevos»: las lecturas de la ficha se repiten.
  const [versionDeAcceso, setVersionDeAcceso] = useState(0);
  const generacion = useRef(0);
  const ultimaConsulta = useRef(0);
  /**
   * TEST-TAG-032: mientras el marco lee el acceso, un aviso de «no disponible» espera esa respuesta y se mira contra lo
   * que trae. Antes se miraba contra el encabezado en «cargando», que da todas las áreas por activas: la cobertura del
   * Resumen, que pregunta por las tres áreas, a veces llegaba antes que el marco, el área que el profesional no ve volvía
   * a preguntar el acceso, la primera lectura se descartaba y la ficha entera se leía dos veces (seis peticiones más).
   */
  const leyendo = useRef(false);
  const avisosEnEspera = useRef(new Set<DominioDeAnalisis | null>());
  const revalidar = useRef<() => void>(() => {});
  const yoId = yo.tipo === 'listo' ? yo.id : null;
  // DL-140: el diálogo de la nota de coordinación es uno solo para toda la ficha; `null`, cerrado.
  const [nota, setNota] = useState<PedidoDeNota | null>(null);
  const abrirNota = useCallback((pedido: PedidoDeNota) => setNota(pedido), []);
  const cerrarNota = useCallback(() => setNota(null), []);
  // Una nota enviada aparece en la línea de tiempo y en el Resumen: se repiten las lecturas de la vista abierta.
  const notaEnviada = useCallback(() => setVersionDeAcceso((v) => v + 1), []);
  // Crítica del 2026-12-04: el celular se vuelve a leer al acercarse a «Escribir por WhatsApp» (`relectura-del-perfil.ts`).
  // Lo que trae pisa al perfil del resumen hasta la próxima lectura entera, que lo vuelve a traer.
  const [perfilReleido, setPerfilReleido] = useState<{ readonly id: string; readonly perfil: PerfilDelAsesorado | null } | null>(null);
  const relectura = useRelecturaDelPerfil({ token, id, sesionPerdida, alLeer: (perfil) => setPerfilReleido({ id, perfil }) });
  const anotarElPerfil = relectura.anotar;
  const { delAsesorado } = useNombres();
  // TB-05: los vínculos de la ficha son de la cuenta como profesional: traen el nombre con que la ven, para el menú.
  useEffect(() => {
    if (encabezado.tipo === 'listo' && yoId) anotarNombrePropio(nombrePropioEn(encabezado.vinculos, yoId));
  }, [encabezado, yoId]);

  const leer = useCallback(
    async (silencioso: boolean, conLaHuella: 'base' | 'comparar' | null = null) => {
      if (!token || !yoId) return;
      const esta = ++generacion.current;
      leyendo.current = true;
      if (!silencioso) {
        setPanel({ tipo: 'cargando' });
        setEncabezado({ tipo: 'cargando' });
      }
      const [respuesta, lista] = await Promise.all([
        id ? api.consultarDashboard(token, id, periodoEnInstantes(periodo)) : Promise.resolve(null),
        // Todos los vínculos, no los primeros 20: la lista trae los de todos los estados y de los dos roles de la cuenta.
        todasLasPaginas((filtro) => api.consultarVinculos(token, { cursor: filtro.cursor })),
      ]);
      if (esta !== generacion.current) return;
      if ((respuesta && sesionPerdida(respuesta)) || sesionPerdida(lista)) return;
      const vinculos = lista.ok ? lista.datos.data.filter((v) => v.professional.identityId === yoId && v.advisee.identityId === id) : null;
      // TB-16: si los vínculos acortan el período, este resumen se leyó con otro: no se muestra. Cambia el período y la
      // ficha vuelve a leer con el correcto (solo con una persona de menos de 90 días; con las demás, nada cambia).
      const delVinculo = vinculos ? inicioDelAcompanamiento(vinculos) : null;
      if (delVinculo) setAcompanamientoLeido({ id, valor: delVinculo });
      setVinculosLeidosDe(id);
      if (delVinculo && enPalabras(periodoEfectivo(delVinculo.inicio)) !== enPalabras(periodo)) return;
      ultimaConsulta.current = Date.now();
      // RP-01: la huella de lo leído; una falla no se compara.
      if (conLaHuella && vinculos && respuesta?.ok && yoId) {
        const dominios = respuesta.datos.data.domains;
        const huella = huellaDelArea(null, vinculos.map((v) => `${v.scope.code}:${JSON.stringify(estadoDelArea(v, (d) => dominios[CLAVE_DEL_DOMINIO[d]].available))}`), dominios, yoId, respuesta.datos.data.period);
        if (conLaHuella === 'base' || huellaVista.current === null) huellaVista.current = huella;
        else if (hayDatosNuevos(huellaVista.current, huella)) setHayNuevos(true);
      }
      const nuevo: PanelDelResumen =
        !respuesta || (!respuesta.ok && respuesta.tipo === 'API' && respuesta.codigo === 'RESOURCE_NOT_FOUND')
          ? { tipo: 'no-disponible' }
          : respuesta.ok
            ? { tipo: 'listo', datos: respuesta.datos.data }
            : { tipo: 'error', motivo: motivoDeFalla(respuesta) };
      // Revisión de código de #367: lo elegido para la revisión de un área que ya no se puede ver se vacía; con el «no
      // disponible» de la persona entera, todo lo suyo. Una falla de red no retira nada.
      if (respuesta?.ok) vaciarSegunElAcceso(id, respuesta.datos.data.domains);
      else if (respuesta && nuevo.tipo === 'no-disponible') vaciarSegunElAcceso(id, 'nada');
      // El perfil llega con el resumen: lo releído antes ya no hace falta, y cuenta como recién leído.
      if (respuesta?.ok) {
        setPerfilReleido(null);
        anotarElPerfil();
      }
      setPanel((anterior) => {
        // Si cambió lo que se puede leer, se repiten las lecturas de la ficha (sin esperar a que alguien recargue).
        if (silencioso && huellaDeAcceso(anterior) !== huellaDeAcceso(nuevo)) setVersionDeAcceso((v) => v + 1);
        return nuevo;
      });
      const elEncabezado: Encabezado = vinculos ? { tipo: 'listo', vinculos } : { tipo: 'error' };
      setEncabezado(elEncabezado);
      // Los avisos que llegaron durante la lectura se miran contra lo que trajo: si el área sigue activa, se vuelve a preguntar.
      leyendo.current = false;
      const enEspera = [...avisosEnEspera.current];
      avisosEnEspera.current.clear();
      if (enEspera.length > 0) {
        const activasAhora = dominiosActivos(elEncabezado, nuevo);
        if (enEspera.some((d) => d === null || activasAhora.has(d))) revalidar.current();
      }
    },
    [token, yoId, id, sesionPerdida, periodo, anotarElPerfil],
  );
  const consultar = useCallback(() => void leer(false, 'base'), [leer]);
  // RP-01: «Ver» en «Hay datos nuevos» repite todo lo que la ficha muestra: el acceso y el resumen por área y, subiendo la
  // versión, las lecturas de la vista abierta. La ficha no edita nada: no hay nada sin guardar que cuidar.
  const verLoNuevo = useCallback(() => {
    setHayNuevos(false);
    setVersionDeAcceso((v) => v + 1);
    void leer(true, 'base');
  }, [leer]);

  useEffect(() => {
    consultar();
  }, [consultar]);

  // Las áreas que el encabezado muestra activas: un aviso de «no disponible» de otra área no repite nada.
  const activas = useMemo(() => dominiosActivos(encabezado, panel), [encabezado, panel]);
  const activasRef = useRef(activas);
  activasRef.current = activas;
  const programada = useRef<number | null>(null);
  const programar = useCallback(() => {
    if (programada.current !== null) return;
    const espera = Math.max(0, ESPERA_ENTRE_REVALIDACIONES_MS - (Date.now() - ultimaConsulta.current));
    programada.current = window.setTimeout(() => {
      programada.current = null;
      // Si mientras tanto empezó otra lectura, ella trae el acceso de ahora: no se la descarta.
      if (!leyendo.current) void leer(true);
    }, espera);
  }, [leer]);
  revalidar.current = programar;
  const avisarSinAcceso = useCallback(
    (dominio: DominioDeAnalisis | null) => {
      if (leyendo.current) {
        avisosEnEspera.current.add(dominio);
        return;
      }
      if (dominio !== null && !activasRef.current.has(dominio)) return;
      programar();
    },
    [programar],
  );
  useEffect(() => () => {
    if (programada.current !== null) window.clearTimeout(programada.current);
  }, []);
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible' && !leyendo.current && Date.now() - ultimaConsulta.current > VOLVER_A_LEER_AL_VOLVER_MS) void leer(true, 'comparar');
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [leer]);

  // La presentación de la primera vez (Dirección, 1/12): el recorrido de la ficha aparece solo la primera vez que se abre
  // una ficha en «Resumen», con el acceso y el resumen por área ya leídos (las tarjetas de cada área ya están).
  const recorrido = useRecorridoGuiado('advisee-record', vista === 'resumen' && panel.tipo === 'listo' && encabezado.tipo === 'listo');

  if (!token) return <EsperandoSesion className="nota ficha__cuerpo" />;
  if (yo.tipo === 'cargando') return <div className="ficha__cuerpo"><Cargando forma="tarjeta" filas={3} /></div>;
  if (yo.tipo === 'error') return <div className="ficha__cuerpo"><ErrorConReintento onReintentar={cargarYo} /></div>;
  if (yo.tipo === 'sin-espacio') return <div className="ficha__cuerpo"><SinEspacioProfesional /></div>;

  const asesorado = panel.tipo === 'listo' ? panel.datos.advisee : encabezado.tipo === 'listo' && encabezado.vinculos[0] ? encabezado.vinculos[0].advisee : null;
  // DL-208: el sexo para los cálculos y el teléfono que la persona cargó, de la misma lectura del resumen (API-DSH-03).
  // Una API anterior no lo trae: es lo mismo que no tenerlo, no «no lo cargó».
  const perfilDelResumen = panel.tipo === 'listo' ? (panel.datos.adviseeProfile ?? null) : null;
  const perfilDeLaPersona = panel.tipo === 'listo' && perfilReleido?.id === id ? perfilReleido.perfil : perfilDelResumen;
  const nombre = asesorado ? delAsesorado(asesorado) : null;
  const disponible = panel.tipo !== 'no-disponible';
  const accion = panel.tipo === 'listo' ? accionDeLaFicha(panel.datos.domains, hoyEn()) : null;
  const retorno = valorDeRetorno(new URLSearchParams(parametros.toString()));
  // DL-175: el área con que se abre «Historia anterior» (la primera aceptada de quien lee); sin ninguna, no se ofrece.
  const areaDeLaHistoria = encabezado.tipo === 'listo' ? areaParaAbrir(encabezado.vinculos) : null;

  /**
   * El marco (B10-01): quién es, el acceso actual por área y cuándo se consultó; nada de ficha clínica. Con la ficha
   * disponible suma la acción principal del momento, el menú «Más» y, debajo, las vistas y el período, que necesitan el
   * contexto de la ficha.
   */
  const marco = (vistas: ReactNode) => (
    <header className="marco-de-la-ficha" aria-labelledby="titulo-asesorado">
      <div className="marco-de-la-ficha__ancho">
        <div className="marco-de-la-ficha__persona" data-recorrido="ficha-persona">
          {/* UX-F01 (auditoría UX 01): la vuelta al Espacio profesional, como en el marco de cada área (RP-01): dice adónde
              va y el lector oye «Volver al Espacio profesional». Si se salió desde una fila de «Te toca a vos» o «Tu
              semana», el Espacio retoma su lugar (TB-07). */}
          <p className="retorno-a-la-ficha">
            <Enlace className="boton boton--fantasma boton--compacto marco-del-area__volver" href="/pro" data-volver-al-espacio>
              <Icono nombre="volver" tamano={18} />
              <span className="visualmente-oculto">Volver al </span>
              {COPY_LUGAR.volver}
            </Enlace>
          </p>
          <div className="marco-de-la-ficha__nombre">
            <Retrato nombre={nombre} tamano="grande" identidad={id} />
            <h1 id="titulo-asesorado">{nombre ?? 'Persona'}</h1>
            {/* Pasada final M25: con un nombre visible no se muestra la referencia («Persona · 609c18» se leía como un código).
                Sin nombre, el título ya es la referencia. */}
          </div>
          {/* DL-208: el celular que la persona cargó en la app, con «Escribir por WhatsApp» y «Copiar el número». Sin
              teléfono (crítica del 2026-12-04), «Escribir por WhatsApp» igual, eligiendo el contacto. */}
          <TelefonoDeLaPersona telefono={perfilDeLaPersona?.phone ?? null} nombre={nombre} leido={perfilDeLaPersona !== null} />
          {/* La acción principal, según el momento de la persona (bloque 5). Con todo al día no hay ninguna. */}
          {disponible && accion ? (
              <Enlace className="boton boton--secundario boton--compacto" href={conRetorno(rutaDeLaAccion(accion, id), retorno)} data-accion-de-la-ficha={accion.tipo}>
                <Icono nombre={ICONO_DE_LA_ACCION[accion.tipo]} tamano={18} />
                {accion.texto}
              </Enlace>
          ) : null}
          {/* Lo de vez en cuando, junto: pedir información (vuelve a esta vista al enviar o al salir) y escribir una nota de
              coordinación para los otros profesionales de la persona (DL-140; UC-E07). */}
          {/* ED-16 (C11): «Pedir información», a la vista y no en «Más», con su pista de DL-146. */}
          {disponible ? (
            <Pista texto={COPY_PISTAS.ficha.pedirInformacion}>
              <button type="button" className="boton boton--quieto boton--compacto" data-pedir-informacion onClick={() => antesDeSalir(() => router.push(conRetorno(`/pro/advisees/forms?id=${encodeURIComponent(id)}&vista=pedir`, retorno)))}>
                <Icono nombre="solicitar" tamano={18} />
                Pedir información
              </button>
            </Pista>
          ) : null}
          {disponible ? (
            <MenuDeAcciones
              rotulo="Más acciones de la ficha"
              texto="Más"
              conFlecha
              alineado="izquierda"
              acciones={[
                { clave: 'nota', texto: COPY_NOTAS_DE_COORDINACION.escribirCorto, detalle: COPY_PISTAS.ficha.notaDeCoordinacion, icono: <Icono nombre="texto" tamano={18} />, alElegir: () => abrirNota({}) },
                // WP-HISTORIA-ANTERIOR (DL-175): lo de antes en su área, si la persona lo autorizó. Abre en la primera de
                // sus áreas aceptadas; la página tiene las otras en pestañas.
                ...(areaDeLaHistoria
                  ? [
                      {
                        clave: 'historia-anterior',
                        texto: COPY_HISTORIA_ANTERIOR.ruta,
                        detalle: COPY_HISTORIA_ANTERIOR.pistaEnLaFicha,
                        icono: <Icono nombre="linea-de-tiempo" tamano={18} />,
                        // `primera=1`: si en esa área no hay historia autorizada, la página la busca en las otras.
                        alElegir: () => antesDeSalir(() => router.push(`${hrefDeLaHistoriaAnterior(id, areaDeLaHistoria, null, retorno)}&primera=1`)),
                      },
                    ]
                  : []),
              ]}
            />
          ) : null}
          {/* RP-01: sin «Actualizar» ni la hora; al volver a la pestaña, si cambió algo, el aviso. La región está siempre. */}
          <div className="ficha__consulta" role="status">
            {hayNuevos ? (
              <span className="aviso-de-datos-nuevos" data-datos-nuevos>
                <Icono nombre="actualizar" tamano={15} />
                {COPY_DATOS_NUEVOS.hay} ·{' '}
                <button type="button" className="boton boton--discreto" onClick={verLoNuevo} title={COPY_DATOS_NUEVOS.verDetalle}>
                  {COPY_DATOS_NUEVOS.ver}
                </button>
              </span>
            ) : null}
          </div>
        </div>
        <div className="marco-de-la-ficha__estado">
          <div className="ficha__acceso" data-recorrido="acceso-actual">
            <p className="ficha__acceso-titulo">
              <Icono nombre="acceso" tamano={18} />
              <strong>Acceso actual</strong>
            </p>
            {encabezado.tipo === 'cargando' ? <Cargando forma="renglones" filas={2} /> : null}
            {/* RP-01: sin «Actualizar», el «Reintentar» vuelve a pedir el acceso con el resumen. */}
            {encabezado.tipo === 'error' ? (
              <Aviso tipo="error">
                <p>
                  No pudimos leer el acceso actual.{' '}
                  <button type="button" className="boton boton--discreto" onClick={consultar}>
                    Reintentar<span className="visualmente-oculto"> la lectura del acceso</span>
                  </button>
                </p>
              </Aviso>
            ) : null}
            {encabezado.tipo === 'listo' && encabezado.vinculos.length > 0 ? <AccesoPorArea vinculos={encabezado.vinculos} sePuedeLeer={lecturaSegun(panel)} /> : null}
          </div>
          {/* Un aviso único, sin listar qué falta ni por qué (B10-08 §8.4; 10-B04 §41). */}
          {/* «Vista parcial» cuando falta un área del profesional (pausada o sin acceso), no por las áreas en las que no
              trabaja con esta persona (DL-145): esas no son una parte que le falte. */}
          {panel.tipo === 'listo' && panel.datos.partialView && encabezado.tipo === 'listo' && encabezado.vinculos.some((v) => v.relationshipState !== 'FINALIZADO' && v.accessMode !== 'CONTEXTUAL') ? (
            <p className="nota marco-de-la-ficha__aviso">
              <Icono nombre="oculto" tamano={18} />
              {COPY_VINCULO.vistaParcial}
            </p>
          ) : null}
        </div>
        {vistas}
      </div>
    </header>
  );

  if (!disponible) {
    // Con un vínculo vigente a la vista (el encabezado ya lo muestra), «no encontramos un recurso» confundía: se dice que
    // por ahora no hay acceso, sin decir por qué (UC-I02 E05). Sin vínculo vigente, el texto neutral de siempre.
    const conVinculoVigente = encabezado.tipo === 'listo' && encabezado.vinculos.some((v) => v.relationshipState === 'ACEPTADO');
    return (
      <div className="ficha">
        {marco(null)}
        <div className="ficha__cuerpo">
          <Aviso tipo="info">
            {/* DL-239: qué falta, con lo que el acceso actual ya le muestra de cada área (sin sumar nada). */}
            {conVinculoVigente && encabezado.tipo === 'listo' ? sinAccesoPorAhoraPorque(encabezado.vinculos).map((l) => <p key={l}>{l}</p>) : <p>{COPY_VINCULO.personaNoEncontrada}</p>}
            <p>
              <Enlace href="/pro">{COPY_VINCULO.volverAlEspacio}</Enlace>
            </p>
          </Aviso>
        </div>
      </div>
    );
  }

  return (
    <div className="ficha">
      <ProveedorDelPerfilDeLaPersona value={perfilDeLaPersona}>
      <ProveedorDeLaRelecturaDelPerfil value={relectura.releer}>
      <ProveedorDelSeguimiento
        token={token}
        asesoradoId={id}
        nombreDelAsesorado={nombre}
        sesionPerdida={sesionPerdida}
        avisarSinAcceso={avisarSinAcceso}
        panel={panel}
        recargarPanel={consultar}
        versionDeAcceso={versionDeAcceso}
        yoId={yo.id}
        abrirNota={abrirNota}
        acompanamiento={acompanamiento}
      >
        {marco(
          <div className="marco-de-la-ficha__vistas" data-recorrido="vistas-de-la-ficha">
            <PestanasDelSeguimiento actual={vista} />
            <div className="marco-de-la-ficha__derecha">
              {/* La presentación de la primera vez (Dirección, 1/12): «Ver el recorrido» de la ficha, junto a la ayuda. */}
              <BotonVerElRecorrido alTocar={recorrido.abrir} />
              {/* La ayuda corta de la vista que se está mirando: una sola, siempre en el mismo lugar (C-04; DL-146). */}
              <ComoSeLeeEstaVista vista={vista} />
              <SelectorDePeriodo vista={vista} />
            </div>
          </div>,
        )}
        <div className="ficha__cuerpo secciones">
          {/* La carga rápida (2026-12-09): el cuerpo espera a saber el período (los vínculos acortan el de una persona de
              menos de 90 días, TB-16). Antes se montaba con el de 90 días, pedía todo y lo volvía a pedir con el bueno. */}
          {!periodoConocido ? <Cargando forma="tarjeta" filas={3} /> : null}
          {periodoConocido && vista === 'resumen' ? <ResumenDelSeguimiento /> : null}
          {periodoConocido && vista === 'patrones' ? <Patrones /> : null}
          {periodoConocido && vista === 'linea' ? <LineaDeTiempo /> : null}
          {periodoConocido && vista === 'analizar' ? <Analizar /> : null}
        </div>
        <DialogoDeNota pedido={nota} token={token} asesoradoId={id} nombreDelAsesorado={nombre} sesionPerdida={sesionPerdida} onCerrar={cerrarNota} onEnviada={notaEnviada} />
        {/* El recorrido guiado de la ficha, sobre todo lo demás (va en un portal). */}
        <RecorridoGuiado definicion={RECORRIDO_DE_LA_FICHA} abierto={recorrido.abierto} alCerrar={recorrido.cerrar} />
      </ProveedorDelSeguimiento>
      </ProveedorDeLaRelecturaDelPerfil>
      </ProveedorDelPerfilDeLaPersona>
    </div>
  );
}

/** Las áreas que el encabezado muestra activas (vínculo activo y lectura permitida). */
function dominiosActivos(encabezado: Encabezado, panel: PanelDelResumen): ReadonlySet<DominioDeAnalisis> {
  if (encabezado.tipo !== 'listo') return new Set(Object.values(DOMINIO_DEL_ALCANCE));
  const sePuedeLeer = lecturaSegun(panel);
  return new Set(
    encabezado.vinculos.flatMap((v) => {
      const dominio = DOMINIO_DEL_ALCANCE[v.scope.code];
      return dominio && estadoDelArea(v, sePuedeLeer).estado === COPY_VINCULO.accesoContextual ? [dominio] : [];
    }),
  );
}

/** Qué se puede leer, en una cadena: si cambia, cambió el acceso. */
function huellaDeAcceso(p: PanelDelResumen): string {
  if (p.tipo !== 'listo') return p.tipo;
  const d = p.datos.domains;
  return `${d.nutrition.available}|${d.training.available}|${d.anthropometry.available}`;
}
