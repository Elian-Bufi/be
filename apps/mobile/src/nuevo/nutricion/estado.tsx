/**
 * En qué está el plan de Nutrición de hoy, dicho una sola vez para Inicio y para Nutrición: cargando, sin permiso, sin
 * plan, sin poder mostrarse, con un día por elegir, o listo. `EstadoDeNutricion` dibuja todo lo que no es «listo», con su
 * salida.
 *
 * BE no elige el día del plan (DL-049): con varios tipos de día, lo elige la persona.
 */
import { COPY_NUTRICION, type HoyConOpcionesResponse } from '@be/domain';
import { View } from 'react-native';
import type { Ir } from '../../navegacion';
import type { useLecturaDeHoyConOpciones } from '../../pantallas/nutricion-hoy';
import { TEXTOS_DE_LA_VUELTA } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import { faltaElA3, NoSePudo, SinA3, Verificando } from '../inicio/bloques';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';

export type HoyConOpciones = HoyConOpcionesResponse['data'];
type Lectura = ReturnType<typeof useLecturaDeHoyConOpciones>['r'];

export type EstadoDelPlan =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'retirado' }
  | { readonly tipo: 'sin-a3' }
  | { readonly tipo: 'falla'; readonly falla: Exclude<NonNullable<Lectura>, { ok: true }> }
  | { readonly tipo: 'sin-plan' }
  | { readonly tipo: 'no-disponible' }
  | { readonly tipo: 'elegir-dia'; readonly dias: HoyConOpciones['dayTypes'] }
  | { readonly tipo: 'lista' };

/** `resolviendo`: el tipo de día de hoy ya se sabe y está por ponerse (`usar-tipo-de-hoy.ts`): no se pregunta. */
export function estadoDeNutricion(r: Lectura, datos: HoyConOpciones | null, retirado: boolean, resolviendo = false): EstadoDelPlan {
  if (retirado) return { tipo: 'retirado' };
  if (!r) return { tipo: 'cargando' };
  if (faltaElA3(r)) return { tipo: 'sin-a3' };
  if (!r.ok) return { tipo: 'falla', falla: r };
  if (!datos || datos.planState === 'NO_ACTIVE_PLAN') return { tipo: 'sin-plan' };
  if (datos.planState === 'NOT_AVAILABLE') return { tipo: 'no-disponible' };
  if (resolviendo) return { tipo: 'cargando' };
  if (datos.selectedDayTypeId === null && datos.dayTypes.length > 0) return { tipo: 'elegir-dia', dias: datos.dayTypes };
  return { tipo: 'lista' };
}

export function EstadoDeNutricion({ estado, completo = false, sinSalud = COPY_NUTRICION.hoyNecesitaA3, elegirDia, reintentar, ir }: { /** En Nutrición, sin plan se explica entero; en Inicio alcanza con un renglón. */ readonly completo?: boolean; /** Lo que se dice si falta el permiso de datos de salud. */ readonly sinSalud?: string; readonly estado: EstadoDelPlan; readonly elegirDia: (dia: string | undefined) => void; readonly reintentar: () => void; readonly ir: Ir }) {
  if (estado.tipo === 'lista') return null;
  if (estado.tipo === 'cargando') return <Verificando />;
  if (estado.tipo === 'sin-a3') return <SinA3 texto={sinSalud} principal ir={ir} />;
  if (estado.tipo === 'falla') return <NoSePudo falla={estado.falla} reintentar={reintentar} />;
  if (estado.tipo === 'sin-plan') return completo ? <SinPlan ir={ir} /> : <Nota texto={COPY_NUTRICION.sinPlanAsesorado} />;
  if (estado.tipo === 'elegir-dia')
    return (
      <View style={estilos.columna}>
        <Texto clase="nota" color="tenue">
          {COPY_NUTRICION.elegiDiaTipo}
        </Texto>
        <View style={estilos.dias}>
          {[...estado.dias]
            .sort((a, b) => a.order - b.order)
            .map((d) => (
              <Boton key={d.dayTypeId} texto={d.label} alto="grande" alTocar={() => elegirDia(d.dayTypeId)} style={estilos.dia} />
            ))}
        </View>
      </View>
    );
  return (
    <View style={estilos.columna}>
      <Texto clase="nota" color="tenue">
        {COPY_NUTRICION.planNoDisponible}
      </Texto>
      <Boton texto="Ver tus vínculos" alTocar={() => ir({ nombre: 'vinculos' })} style={estilos.suelto} />
    </View>
  );
}

const Nota = ({ texto }: { readonly texto: string }) => (
  <Texto clase="nota" color="tenue">
    {texto}
  </Texto>
);

/** Todavía no hay un plan: qué va a aparecer acá y qué puede hacer la persona mientras tanto. */
export function SinPlan({ ir }: { readonly ir: Ir }) {
  const t = TEXTOS_DE_LA_VUELTA.vacios.nutricionSinPlan;
  return (
    <Aviso titulo={t.titulo} texto={t.queAparece} icono="nutricion">
      <Nota texto={t.siguientePaso} />
      <Boton texto={t.accion} alTocar={() => ir({ nombre: 'vinculos' })} style={estilos.suelto} />
    </Aviso>
  );
}

const estilos = estilosPorTema(() => ({
  columna: { gap: ESPACIO.medio },
  dias: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  // Un día del plan: crece para llenar su fila; si el nombre es largo, toma la fila entera.
  dia: { flexGrow: 1 },
  suelto: { alignSelf: 'flex-start' },
}));
