/**
 * Los botones de la sesión que se mira: empezarla, seguirla, contar que ya la hizo o ver lo que quedó registrado. El circuito
 * es el de siempre (`useAbrirOcurrencia`): una sola sesión en curso por persona, y lo que ya se registró no se repite.
 *
 * Si quedó otra pendiente de un día anterior, antes de empezar esta se pregunta qué hacer con ella (Dirección, 16/10): BE no
 * la saltea sola, y dejarla pendiente vale lo mismo.
 */
import { COPY, COPY_AGENDA_DE_ENTRENAMIENTO as AG, COPY_ENTRENAMIENTO_POR_SERIE, type Ocurrencia, type Resultado } from '@be/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { corridaAbierta } from '../../corrida-de-entrenamiento';
import { useEntrenamientoLocal } from '../../entrenamiento-en-curso';
import { useClaveDeIntento } from '../../intento';
import type { Ir } from '../../navegacion';
import { AvisoDeEntrenamientoEnCurso, MOTIVO_ANTES_DE_INICIAR, saltearSesion, useAbrirOcurrencia, useDejarIncompleto } from '../../pantallas/entrenamiento';
import { aRegistroRapido } from '../../pantallas/registro-rapido';
import { preguntar } from '../../preguntas';
import { sePuedeOfrecer, TEXTOS_DEL_REGISTRO_RAPIDO } from '../../registro-rapido';
import type { EnCurso } from '../../sesion-en-curso';
import { TEXTOS_DE_LA_VUELTA } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { noSePudo } from './dia';
import type { AlPerderLaSesion } from './lecturas';

/** Una sesión pendiente de otro día, para preguntar por ella antes de empezar otra. */
export interface Pendiente {
  readonly etiqueta: string;
  readonly fecha: string;
  readonly occurrenceId: string;
}

export function Falla({ texto }: { readonly texto: string | null }) {
  if (!texto) return null;
  return (
    <Texto clase="nota" color="error" accessibilityRole="alert">
      {texto}
    </Texto>
  );
}

/**
 * Antes de empezar una, qué hacer con la que quedó pendiente de otro día. `antes()` dice si se puede seguir: no, si la persona
 * canceló o si no se pudo saltear.
 */
export function useAntesDeEmpezar({ pendiente, token, sesionPerdida, alSaltear }: { readonly pendiente: Pendiente | null; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly alSaltear: () => void }) {
  const intentoDeSaltear = useClaveDeIntento();
  const [salteando, setSalteando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  async function antes(): Promise<boolean> {
    setProblema(null);
    if (!pendiente) return true;
    // Las mismas palabras de siempre; dejarla pendiente no cambia nada, así que es la única llena.
    const decision = await preguntar<'saltear' | 'dejar' | 'cancelar'>({
      titulo: AG.preguntaPendiente(pendiente.etiqueta, pendiente.fecha),
      detalle: AG.preguntaPendienteDetalle,
      cancelar: { texto: 'Cancelar', valor: 'cancelar' },
      opciones: [
        { texto: AG.dejarlaPendiente, valor: 'dejar' },
        { texto: AG.saltearla, valor: 'saltear', tipo: 'secundario' },
      ],
    });
    if (decision !== 'saltear') return decision === 'dejar';
    setSalteando(true);
    const motivo = await saltearSesion(token, pendiente.occurrenceId, intentoDeSaltear.actual(), sesionPerdida);
    setSalteando(false);
    if (motivo === 'sesion') return false;
    if (motivo !== COPY.resultadoIncierto) intentoDeSaltear.descartar();
    if (motivo) {
      setProblema(motivo);
      return false;
    }
    alSaltear();
    return true;
  }
  return { antes, salteando, problema } as const;
}

export function AccionesDeLaSesion({
  ocurrencia: o,
  esLaDeHoy,
  bloqueadaPor,
  pendiente,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
  alSaltear,
}: {
  readonly ocurrencia: Ocurrencia;
  /** Si hoy toca esta: empezarla es lo principal de la pantalla. Si no (es la próxima, o ya entrenó), se ofrece sin llamar. */
  readonly esLaDeHoy: boolean;
  /** Otra en curso, de otro día: mientras tanto esta no ofrece empezar. Contar que ya la hizo, sí. */
  readonly bloqueadaPor: EnCurso | null;
  readonly pendiente: Pendiente | null;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
  readonly alSaltear: () => void;
}) {
  const { abriendo, fallo, abrir, otraEnCurso } = useAbrirOcurrencia({ ocurrencia: o, token, sesionPerdida, accesoRetirado, ir });
  const { antes, salteando, problema } = useAntesDeEmpezar({ pendiente, token, sesionPerdida, alSaltear });
  const local = useEntrenamientoLocal();
  const T = TEXTOS_DE_LA_VUELTA;
  const nombre = o.plannedSession.label;

  if (o.execution.state === 'REGISTERED' && o.execution.executionId) {
    const id = o.execution.executionId;
    const texto = noSePudo(o) ? 'Ver lo que avisaste' : 'Ver lo que hiciste';
    return (
      <View style={estilos.fila}>
        <Boton texto={texto} etiqueta={`${texto}: ${nombre}`} alto="grande" icono="derecha" iconoAlFinal alTocar={() => ir({ nombre: 'ejecucion-de-entrenamiento', id })} style={estilos.principal} />
      </View>
    );
  }

  const continuar = o.execution.state === 'DRAFT_IN_PROGRESS' || local.sesiones().some((s) => s.occurrenceId === o.occurrenceId && corridaAbierta(s.corrida));
  const yaLaHice = !continuar && sePuedeOfrecer(o, false, local.sesiones());

  async function empezar() {
    if (continuar || (await antes())) await abrir();
  }

  return (
    <View style={estilos.columna}>
      <Falla texto={fallo ?? problema} />
      {/* La red de seguridad: si la lectura estaba vieja y había otra en curso, se ofrece continuarla o dejarla incompleta. */}
      {otraEnCurso ? <AvisoDeEntrenamientoEnCurso enCurso={otraEnCurso} token={token} sesionPerdida={sesionPerdida} ir={ir} alTerminar={() => void abrir()} motivo={MOTIVO_ANTES_DE_INICIAR} /> : null}
      {bloqueadaPor ? (
        <Texto clase="nota" color="tenue">
          {T.hayUnEntrenamientoEnCurso(bloqueadaPor.etiqueta)}
        </Texto>
      ) : null}
      <View style={estilos.fila}>
        {bloqueadaPor ? null : (
          <Boton
            texto={continuar ? T.continuar : esLaDeHoy ? T.empezar : 'Empezarla hoy'}
            etiqueta={`${continuar ? COPY_ENTRENAMIENTO_POR_SERIE.continuarEntrenamiento : esLaDeHoy ? T.empezar : 'Empezar hoy'} ${nombre}`}
            tipo={continuar || esLaDeHoy ? 'principal' : 'secundario'}
            alto="grande"
            icono="empezar"
            alTocar={() => void empezar()}
            ocupado={abriendo || salteando}
            style={estilos.principal}
          />
        )}
        {yaLaHice ? (
          <Boton
            texto={TEXTOS_DEL_REGISTRO_RAPIDO.yaLaHice}
            etiqueta={`${TEXTOS_DEL_REGISTRO_RAPIDO.yaLaHice}: ${nombre}`}
            alto="grande"
            icono="ya-la-hice"
            alTocar={() => ir(aRegistroRapido(o))}
            deshabilitado={abriendo || salteando}
            style={estilos.secundario}
          />
        ) : null}
      </View>
    </View>
  );
}

/** Una sesión de otro día que quedó corriendo: continuarla, o dejarla incompleta sin afirmar cuándo terminó. */
export function EnCursoDeOtroDia({
  enCurso: e,
  cuando,
  token,
  sesionPerdida,
  ir,
  alTerminar,
}: {
  readonly enCurso: EnCurso;
  readonly cuando: string;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
  readonly alTerminar: () => void;
}) {
  const { dejando, fallo, dejarIncompleto } = useDejarIncompleto({ enCurso: e, token, sesionPerdida, alTerminar });
  return (
    <Aviso titulo={COPY_ENTRENAMIENTO_POR_SERIE.sesionSinFinalizar} texto={`${e.etiqueta}, ${cuando}.`} icono="pausa">
      <Falla texto={fallo} />
      <Boton
        texto={TEXTOS_DE_LA_VUELTA.continuar}
        etiqueta={`${COPY_ENTRENAMIENTO_POR_SERIE.continuarEntrenamiento} ${e.etiqueta}`}
        tipo="principal"
        icono="empezar"
        alTocar={() => ir({ nombre: 'sesion-de-entrenamiento', draftId: e.draftId, occurrenceId: e.occurrenceId, fecha: e.fecha, modo: 'en-vivo', etiqueta: e.etiqueta })}
        deshabilitado={dejando}
      />
      <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.dejarSesionIncompleta} alTocar={() => void dejarIncompleto()} ocupado={dejando} />
    </Aviso>
  );
}

const estilos = estilosPorTema(() => ({
  columna: { gap: ESPACIO.chico },
  fila: { flexDirection: 'row', gap: ESPACIO.chico },
  principal: { flexGrow: 1.4, flexShrink: 1, flexBasis: 0 },
  secundario: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
}));
