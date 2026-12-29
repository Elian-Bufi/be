/**
 * Entrenamiento · Plan: cada sesión con lo que dura, cuántas series tiene, los músculos que trabaja y sus ejercicios con la
 * línea de las últimas semanas. Se mira de a una; la que se abre es la misma que se ve en Hoy, y elegir acá no cambia Hoy.
 *
 * En cada músculo, las series de los ejercicios que lo trabajan van en pleno y las de los que solo lo acompañan, más claras.
 * Entre músculos no se suman: una misma serie puede contar en varios.
 */
import { COPY_ENTRENAMIENTO, COPY_ENTRENAMIENTO_POR_SERIE, numero, type Ocurrencia, type SesionConObjetivos } from '@be/domain';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { dia as diaDe } from '../../formato';
import { ejerciciosDeLaSesion, useFichasDeEjercicios, type EstadoDeLasFichas } from '../../fichas-de-ejercicios';
import type { Ir } from '../../navegacion';
import { AVISO_SIN_PLAN_POR_SERIE } from '../../series-de-la-sesion';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { Verificando } from '../inicio/bloques';
import { DosCuerpos, musculosDeVarios } from '../sesion/musculos';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { minutosDeLaSesion, musculoParaLeer, seriesPorMusculo, type MinutosDeLaSesion } from './dia';
import { ListaDeEjercicios } from './ejercicio';
import { useLaQueSeVe } from './hoy';
import { usePlanes, useRegistrosRecientes, useSesionEntera, type AlPerderLaSesion, type EntrenamientoDeHoy } from './lecturas';
import { seriesDeLaSesion } from './textos';

const MUSCULOS_A_LA_VISTA = 6;

export function PlanDeEntrenamiento({ hoy, datos, identidadId, token, sesionPerdida, ir }: { readonly hoy: string; readonly datos: EntrenamientoDeHoy; readonly identidadId: string; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir }) {
  const { plan, vista } = useLaQueSeVe({ dia: hoy, datos, token, sesionPerdida });
  const [elegida, setElegida] = useState<string | null>(null);
  const planes = usePlanes(token, identidadId, sesionPerdida);
  const vigente = planes.r?.ok ? (planes.r.datos.data.find((v) => v.planId === datos.activePlan?.planId) ?? null) : null;
  const anterior = planes.r?.ok ? [...planes.r.datos.data].filter((v) => !v.isEffective && v.activatedAt).sort((a, b) => (a.activatedAt! < b.activatedAt! ? 1 : -1))[0] : undefined;
  if (plan.length === 0)
    return (
      <Texto clase="nota" color="tenue">
        {COPY_ENTRENAMIENTO.planSinSesiones}
      </Texto>
    );
  const o = plan.find((x) => x.plannedSession.sessionId === elegida) ?? (vista ? plan[vista.indice] : undefined);
  if (!o) return <Verificando />;
  return (
    <View style={estilos.pantalla}>
      {vigente ? (
        <Texto clase="nota" color="tenue">
          {`Lo armó ${vigente.professional.displayName}${vigente.activatedAt ? ` · desde el ${diaDe(vigente.activatedAt)}` : ''}`}
        </Texto>
      ) : null}
      {plan.length > 1 ? (
        <View style={estilos.sesiones} accessibilityRole="radiogroup" accessibilityLabel="Qué sesión ver">
          {plan.map((x) => (
            <Boton key={x.occurrenceId} texto={x.plannedSession.label} elegido={x === o} alTocar={() => setElegida(x.plannedSession.sessionId)} />
          ))}
        </View>
      ) : (
        <Texto clase="seccion" accessibilityRole="header">
          {o.plannedSession.label}
        </Texto>
      )}
      <SesionDelPlan key={o.occurrenceId} ocurrencia={o} hoy={hoy} token={token} sesionPerdida={sesionPerdida} />
      {anterior ? (
        <Renglon titulo="El plan anterior" detalle={`De ${anterior.professional.displayName}, desde el ${diaDe(anterior.activatedAt!)}`} alTocar={() => ir({ nombre: 'plan-de-entrenamiento', id: anterior.planId })} />
      ) : null}
    </View>
  );
}

function SesionDelPlan({ ocurrencia: o, hoy, token, sesionPerdida }: { readonly ocurrencia: Ocurrencia; readonly hoy: string; readonly token: string; readonly sesionPerdida: AlPerderLaSesion }) {
  const compu = useEsCompu();
  const { sesion, entera, fallo, notacion, semana, cargar } = useSesionEntera(token, o, sesionPerdida);
  const fichas = useFichasDeEjercicios(token, ejerciciosDeLaSesion(o.plannedSession), sesionPerdida);
  const registros = useRegistrosRecientes(token, hoy, sesionPerdida);
  if (sesion.prescriptions.length === 0)
    return (
      <Texto clase="nota" color="tenue">
        {COPY_ENTRENAMIENTO.sinPrescripciones}
      </Texto>
    );
  return (
    <Columnas
      separacion={ESPACIO.grande}
      primera={
        <>
          <Resumen sesion={sesion} minutos={entera ? minutosDeLaSesion(sesion) : null} fichas={fichas} semana={semana} token={token} sesionPerdida={sesionPerdida} />
          <SeriesPorMusculo sesion={sesion} fichas={fichas} />
        </>
      }
      segunda={
        <Seccion titulo="Los ejercicios" primera={compu}>
          {fallo ? (
            <Aviso titulo={AVISO_SIN_PLAN_POR_SERIE} icono="info">
              <Boton texto={COPY_ENTRENAMIENTO_POR_SERIE.reintentar} alTocar={() => void cargar()} />
            </Aviso>
          ) : null}
          <ListaDeEjercicios sesion={sesion} fichas={fichas} registros={registros} hoy={hoy} notacion={notacion} token={token} sesionPerdida={sesionPerdida} conLinea />
        </Seccion>
      }
    />
  );
}

function Resumen({ sesion, minutos, fichas, semana, token, sesionPerdida }: { readonly sesion: SesionConObjetivos; readonly minutos: MinutosDeLaSesion | null; readonly fichas: EstadoDeLasFichas; readonly semana: string | null; readonly token: string; readonly sesionPerdida: AlPerderLaSesion }) {
  const series = seriesDeLaSesion(sesion);
  const musculos = fichas.tipo === 'listas' ? musculosDeVarios(sesion.prescriptions.flatMap((p) => fichas.fichas.get(p.exerciseId) ?? [])) : null;
  return (
    <View style={estilos.resumen}>
      <View style={estilos.arriba}>
        <View style={estilos.cifras}>
          {minutos ? <Cifra valor={`≈ ${numero(minutos.total, 0)}`} unidad="min" /> : null}
          {series > 0 ? <Cifra valor={numero(series, 0)} unidad={series === 1 ? 'serie de trabajo' : 'series de trabajo'} /> : null}
          {minutos ? (
            <Texto clase="nota" color="tenue">
              Contando los descansos y cinco segundos por repetición
            </Texto>
          ) : null}
        </View>
        {musculos ? (
          <View accessible accessibilityRole="image" accessibilityLabel={[musculos.texto, musculos.textoDeLosQueAcompanan].filter(Boolean).join('. ')}>
            <DosCuerpos musculos={musculos} alto={128} token={token} sesionPerdida={sesionPerdida} />
          </View>
        ) : null}
      </View>
      {semana ? (
        <Texto clase="nota" color="tenue">
          {semana}
        </Texto>
      ) : null}
      {sesion.instructions ? (
        <View style={estilos.indicaciones}>
          <Texto clase="notaFuerte">Lo que te indicó tu profesional</Texto>
          <Texto clase="lectura">{sesion.instructions}</Texto>
        </View>
      ) : null}
    </View>
  );
}

const Cifra = ({ valor, unidad }: { readonly valor: string; readonly unidad: string }) => (
  <View style={estilos.cifra} accessible accessibilityLabel={`${valor.replace('≈ ', 'unos ')} ${unidad === 'min' ? 'minutos' : unidad}`}>
    <Texto clase="cifraGrande">{valor}</Texto>
    <Texto clase="nota" color="tenue">
      {unidad}
    </Texto>
  </View>
);

/** Una barra por músculo: en pleno, las series del ejercicio que lo trabaja como principal; más clara, cuando acompaña. */
function SeriesPorMusculo({ sesion, fichas }: { readonly sesion: SesionConObjetivos; readonly fichas: EstadoDeLasFichas }) {
  const compu = useEsCompu();
  const [todos, setTodos] = useState(false);
  const musculos = useMemo(() => (fichas.tipo === 'listas' ? seriesPorMusculo(sesion.prescriptions, fichas.fichas) : []), [fichas, sesion.prescriptions]);
  if (musculos.length === 0) return null;
  const maximo = Math.max(...musculos.map((m) => m.principal + m.acompana));
  const alaVista = todos ? musculos : musculos.slice(0, MUSCULOS_A_LA_VISTA);
  const conCompania = musculos.some((m) => m.acompana > 0);
  return (
    <Seccion titulo="Series por músculo" primera={compu}>
      <View style={estilos.musculos}>
        {alaVista.map((m) => (
          <View key={m.zoneId} style={estilos.musculo} accessible accessibilityLabel={musculoParaLeer(m)}>
            <Texto clase="nota" style={estilos.nombreDelMusculo} numberOfLines={1}>
              {m.nombre}
            </Texto>
            <View style={estilos.riel}>
              {m.principal > 0 ? <View style={[estilos.barra, estilos.principal, { width: `${(m.principal / maximo) * 100}%` }]} /> : null}
              {m.acompana > 0 ? <View style={[estilos.barra, estilos.acompana, { width: `${(m.acompana / maximo) * 100}%` }]} /> : null}
            </View>
            <Texto clase="dato" style={estilos.cuantas}>
              {m.principal > 0 ? numero(m.principal, 0) : ''}
              {m.acompana > 0 ? (
                <Texto clase="dato" color="tenue">
                  {`${m.principal > 0 ? ' + ' : ''}${numero(m.acompana, 0)}`}
                </Texto>
              ) : null}
            </Texto>
          </View>
        ))}
      </View>
      {conCompania ? (
        <View style={estilos.leyenda} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <View style={[estilos.muestra, estilos.principal]} />
          <Texto clase="nota" color="tenue">
            lo trabaja
          </Texto>
          <View style={[estilos.muestra, estilos.acompana]} />
          <Texto clase="nota" color="tenue">
            acompaña
          </Texto>
        </View>
      ) : null}
      {musculos.length > MUSCULOS_A_LA_VISTA ? <Boton texto={todos ? 'Ver menos' : `Ver los ${musculos.length}`} alto="chico" alTocar={() => setTodos((t) => !t)} style={estilos.suelto} /> : null}
    </Seccion>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  sesiones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  resumen: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  arriba: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACIO.normal },
  cifras: { flex: 1, minWidth: 0, gap: ESPACIO.minimo },
  cifra: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 },
  indicaciones: { gap: ESPACIO.minimo, paddingTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  musculos: { gap: ESPACIO.chico },
  musculo: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, minHeight: 28 },
  nombreDelMusculo: { width: 116 },
  riel: { flex: 1, minWidth: 0, flexDirection: 'row', gap: 2, height: 10 },
  barra: { height: 10, borderRadius: 5, flexShrink: 1 },
  principal: { backgroundColor: C.entrenamiento2 },
  acompana: { backgroundColor: C.entrenamiento2, opacity: 0.4 },
  cuantas: { minWidth: 44, textAlign: 'right' },
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  muestra: { width: 16, height: 8, borderRadius: 4 },
  suelto: { alignSelf: 'flex-start' },
}));
