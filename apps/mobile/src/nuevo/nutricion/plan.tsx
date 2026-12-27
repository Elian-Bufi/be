/**
 * Nutrición, «Plan»: lo que indicó tu profesional, para mirarlo entero sin registrar nada. Las lecturas y las claves son
 * las de la versión de siempre (`../../pantallas/nutricion.tsx`):
 * - la estructura y lo indicado por día, del plan vigente (API-NUT-14);
 * - la foto, los macros y la receta de cada opción, de «Hoy con opciones» (API-ING-01) para el tipo de día que se mira, y
 *   solo si las dos respuestas son de la misma versión;
 * - de quién es, de los vínculos.
 *
 * Un macro que se indicó como parte de la energía se lee así («25 % de la energía»): no se convierte a gramos por cuenta
 * propia. Mirar otro tipo de día acá no cambia el de Hoy.
 */
import { COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS, COPY_REVISIONES_PROPIAS, numero, type HoyResponse, type Nutrientes, type Resultado } from '@be/domain';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { dia as diaEscrito } from '../../formato';
import { useLecturaRecordada, useSeleccionRecordada } from '../../lecturas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { estadoParaElLector } from '../../para-el-lector';
import { autorDelPlan, opcionesDelPlan, type OpcionDelPlan } from '../../plan-de-nutricion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { ImagenRedonda } from '../imagen-redonda';
import { faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from '../inicio/bloques';
import { Aporte, aporteParaLeer, MACROS, NOMBRE_DEL_MACRO, RELLENO_DEL_MACRO, type Macro } from '../macros';
import { Seccion } from '../tarjeta';
import { PlanNoDisponible } from '../plan-no-disponible';
import { COLOR, ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { SinPlan } from './estado';
import { ListaDeCompras } from './lista-de-compras';
import { avisosDe, enPocasPalabras, type LoQueEvito } from './lo-que-evito';
import { MarcaParaEvitar, useLoQueEvito } from './para-evitar';
import { LaReceta } from './receta';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type PlanVigente = NonNullable<HoyResponse['data']['activePlan']>;
type Objetivo = PlanVigente['objective'];

const DEL_OBJETIVO = { proteinG: 'protein', carbohydrateG: 'carbohydrate', fatG: 'fat' } as const satisfies Record<Macro, keyof Objetivo['macronutrientDistribution']>;
/** Las kcal de un gramo, para repartir la barra. Es la cuenta general (4, 4 y 9); no se muestra como un dato. */
const KCAL_POR_GRAMO = { proteinG: 4, carbohydrateG: 4, fatG: 9 } as const satisfies Record<Macro, number>;

const LISTA_DE_COMPRAS = 'Tu lista de compras';

/**
 * La pantalla suelta («plan-actual»), a la que se llega desde otras zonas: el mismo contenido y la entrada a las revisiones.
 * Con `compras`, la lista de compras que sale de ese plan.
 */
export function PantallaDelPlanNueva({ token, identidadId, compras = false, salir, ir }: { token: string; identidadId?: string; compras?: boolean; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const lasCompras = compras && identidadId !== undefined;
  useTituloFijo(lasCompras ? LISTA_DE_COMPRAS : COPY_NUTRICION.planActual, true);
  useAyudaDeLaPantalla(null);
  if (lasCompras) return <ListaDeCompras token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />;
  return (
    <View style={estilos.columna}>
      <PlanDeNutricion token={token} sesionPerdida={sesionPerdida} ir={ir} />
      <Boton texto={COPY_REVISIONES_PROPIAS.entrada} icono="derecha" iconoAlFinal alTocar={() => ir({ nombre: 'revisiones', area: 'NUTRICION' })} />
    </View>
  );
}

export function PlanDeNutricion({ token, sesionPerdida, ir }: { readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir }) {
  const hoy = useDiaDeLaApi();
  const [tipoDeHoy] = useSeleccionRecordada<string | undefined>(token, 'hoy-nutricional:dia', undefined);
  const pedir = useCallback(() => api.hoyNutricional(token, tipoDeHoy), [token, tipoDeHoy]);
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, `hoy-nutricional:${hoy}:${tipoDeHoy ?? ''}`, pedir, sesionPerdida);
  if (!r) return <Verificando />;
  if (faltaElA3(r)) return <SinA3 texto={COPY_NUTRICION.hoyNecesitaA3} ir={ir} />;
  if (!r.ok) return <NoSePudo falla={r} reintentar={() => void cargar()} />;
  const datos = r.datos.data;
  if (!datos.activePlan)
    return datos.planState === 'NOT_AVAILABLE' ? (
      <PlanNoDisponible token={token} sesionPerdida={sesionPerdida} texto={COPY_NUTRICION.planNoDisponible} sinSalud={COPY_NUTRICION.hoyNecesitaA3} ir={ir} />
    ) : (
      <SinPlan ir={ir} />
    );
  return (
    <>
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      <ElPlan token={token} plan={datos.activePlan} zona={datos.timeZone} diaDeHoy={datos.selectedDayTypeId} hoy={hoy} sesionPerdida={sesionPerdida} ir={ir} />
    </>
  );
}

function ElPlan({ token, plan, zona, diaDeHoy, hoy, sesionPerdida, ir }: { readonly token: string; readonly plan: PlanVigente; readonly zona: string; readonly diaDeHoy: string | null; readonly hoy: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir }) {
  const tipos = [...plan.dayTypes].sort((a, b) => a.order - b.order);
  const [elegido, setElegido] = useSeleccionRecordada<string | null>(token, 'nutricion:plan:dia', null);
  const visto = tipos.find((d) => d.dayTypeId === elegido) ?? tipos.find((d) => d.dayTypeId === diaDeHoy) ?? tipos[0] ?? null;
  const vinculos = useLecturaRecordada(token, 'perfil-vinculos', useCallback(() => api.consultarVinculos(token), [token]), sesionPerdida);
  const tipoId = visto?.dayTypeId;
  const conOpciones = useLecturaRecordada(token, `hoy-con-opciones:${hoy}:${tipoId ?? ''}`, useCallback(() => api.hoyConOpciones(token, tipoId), [token, tipoId]), sesionPerdida);
  const ing01 = conOpciones.r?.ok ? conOpciones.r.datos.data : null;
  const [abierta, setAbierta] = useState<{ readonly opcion: OpcionDelPlan<Nutrientes>; readonly descripcion: string | null } | null>(null);
  const [visible, setVisible] = useState(false);
  const comidas = [...(visto?.meals ?? [])].sort((a, b) => a.order - b.order);
  const compu = useEsCompu();
  const evito = useLoQueEvito(token, sesionPerdida);
  const loDelPlan = (
    <>
      <Texto clase="nota" color="tenue">
        {COPY_REGISTRO_DE_COMIDAS.renglonDelPlan({ autor: autorDelPlan(vinculos.r?.ok ? vinculos.r.datos.data : null), desde: diaEscrito(plan.activatedAt, zona), comidas: visto?.meals.length ?? null, dias: tipos.length })}
      </Texto>
      <LoIndicado objetivo={plan.objective} />
      <Boton texto={LISTA_DE_COMPRAS} etiqueta="Tu lista de compras, con lo que piden estas comidas" icono="lista" alTocar={() => ir({ nombre: 'plan-actual', compras: true })} />
      {tipos.length > 1 && visto ? (
        <View style={estilos.tipos} accessibilityRole="radiogroup" accessibilityLabel={COPY_REGISTRO_DE_COMIDAS.tiposDeDia}>
          {tipos.map((d) => (
            <Boton key={d.dayTypeId} texto={d.label} alto="chico" elegido={d.dayTypeId === visto.dayTypeId} alTocar={() => setElegido(d.dayTypeId)} style={estilos.tipo} />
          ))}
        </View>
      ) : null}
    </>
  );
  const susComidas = (
    <>
      {comidas.length === 0 ? (
        <Texto clase="nota" color="tenue">
          {COPY_REGISTRO_DE_COMIDAS.sinComidas}
        </Texto>
      ) : null}
      {comidas.map((c, i) => (
        <Seccion key={c.mealId} titulo={c.label} primera={compu && i === 0}>
          <View>
            {opcionesDelPlan(c, plan, ing01).map((o) => (
              <Opcion
                key={o.optionId}
                token={token}
                opcion={o}
                evito={evito}
                sesionPerdida={sesionPerdida}
                alTocar={() => {
                  const deHoy = ing01?.meals.find((m) => m.mealId === c.mealId)?.options.find((x) => x.optionId === o.optionId);
                  setAbierta({ opcion: o, descripcion: deHoy?.recipe?.description ?? null });
                  setVisible(true);
                }}
              />
            ))}
          </View>
        </Seccion>
      ))}
    </>
  );
  return (
    <View style={estilos.columna}>
      <Columnas primera={loDelPlan} segunda={susComidas} tope={420} />
      {/* La hoja conserva lo que muestra mientras baja: por eso `abierta` no se vacía al cerrarla. */}
      <Hoja visible={visible} titulo={abierta?.opcion.label ?? ''} alCerrar={() => setVisible(false)}>
        {abierta ? (
          <>
            {abierta.opcion.imagen ? (
              <View style={estilos.fotoGrande}>
                <ImagenRedonda token={token} mediaId={abierta.opcion.imagen} sesionPerdida={sesionPerdida} diametro={168} rotulo={COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia} />
              </View>
            ) : null}
            <LaReceta descripcion={abierta.descripcion} items={abierta.opcion.items} pasos={abierta.opcion.pasos} aporte={abierta.opcion.macros} evito={evito} />
          </>
        ) : null}
      </Hoja>
    </View>
  );
}

/** «Lo indicado por día»: las kcal en grande, cómo se reparten y los tres macros, cada uno con su número. */
function LoIndicado({ objetivo }: { readonly objetivo: Objetivo }) {
  const partes = MACROS.map((m) => ({ macro: m, ...objetivo.macronutrientDistribution[DEL_OBJETIVO[m]] }));
  const peso = (p: (typeof partes)[number]): number => (p.unit === 'g/day' ? p.value * KCAL_POR_GRAMO[p.macro] : p.value * objetivo.estimatedEnergyRequirement.value);
  const total = partes.reduce((s, p) => s + peso(p), 0);
  return (
    <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.loIndicadoPorDia} primera>
      <View style={estilos.indicado}>
        <Texto clase="cifraGrande" accessibilityLabel={`${numero(Math.round(objetivo.estimatedEnergyRequirement.value), 0)} kcal por día`}>
          {numero(Math.round(objetivo.estimatedEnergyRequirement.value), 0)}
          <Texto clase="nota" color="tenue">
            {' kcal'}
          </Texto>
        </Texto>
        {total > 0 ? (
          <View style={estilos.reparto} accessible={false} importantForAccessibility="no-hide-descendants">
            {partes.map((p) => (peso(p) > 0 ? <View key={p.macro} style={[estilos.parte, { flexGrow: peso(p), backgroundColor: COLOR[RELLENO_DEL_MACRO[p.macro]] }]} /> : null))}
          </View>
        ) : null}
        <View style={estilos.macros}>
          {partes.map((p) => {
            const cuanto = p.unit === 'g/day' ? `${numero(Math.round(p.value), 0)} g` : `${numero(Math.round(p.value * 100), 0)} %`;
            return (
              <View key={p.macro} style={estilos.macro} accessible accessibilityLabel={`${NOMBRE_DEL_MACRO[p.macro]}: ${cuanto}${p.unit === 'g/day' ? '' : ' de la energía'}`}>
                <View style={estilos.nombreDelMacro}>
                  <View style={[estilos.punto, { backgroundColor: COLOR[RELLENO_DEL_MACRO[p.macro]] }]} />
                  <Texto clase="nota" color="tenue">
                    {NOMBRE_DEL_MACRO[p.macro]}
                  </Texto>
                </View>
                <Texto clase="nombre">{cuanto}</Texto>
                {p.unit === 'energy_share' ? (
                  <Texto clase="nota" color="tenue">
                    de la energía
                  </Texto>
                ) : null}
              </View>
            );
          })}
        </View>
        {objetivo.mealDistribution ? <Texto clase="lectura">{objetivo.mealDistribution}</Texto> : null}
      </View>
    </Seccion>
  );
}

function Opcion({ token, opcion, evito, sesionPerdida, alTocar }: { readonly token: string; readonly opcion: OpcionDelPlan<Nutrientes>; readonly evito: LoQueEvito; readonly sesionPerdida: AlPerderLaSesion; readonly alTocar: () => void }) {
  const avisos = avisosDe(opcion.items.map((i) => i.name), evito);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[opcion.label, enPocasPalabras(avisos), opcion.macros ? aporteParaLeer(opcion.macros) : null, 'Ver la receta'].filter(Boolean).join('. ')}
      {...estadoParaElLector({}, 'button')}
      onPress={alTocar}
      style={({ pressed }) => [estilos.opcion, pressed && estilos.apretada]}
    >
      <ImagenRedonda token={token} mediaId={opcion.imagen ?? null} sesionPerdida={sesionPerdida} diametro={56} />
      <View style={estilos.crece}>
        <Texto clase="nombre">{opcion.label}</Texto>
        {opcion.macros ? <Aporte nutrientes={opcion.macros} /> : null}
        <MarcaParaEvitar avisos={avisos} />
      </View>
      <Icono nombre="derecha" tamano={18} color="tenue" />
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  columna: { gap: ESPACIO.medio },
  tipos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  tipo: { flexGrow: 1 },
  indicado: { gap: ESPACIO.medio },
  reparto: { flexDirection: 'row', height: 12, gap: 2 },
  parte: { flexBasis: 0, borderRadius: 3 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.normal },
  // Cada columna mide lo que su nombre: «Carbohidratos» no queda pegado al de al lado.
  macro: { flexGrow: 1 },
  nombreDelMacro: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  punto: { width: 8, height: 8, borderRadius: RADIO.pildora },
  opcion: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico + 2, borderTopWidth: 1, borderTopColor: C.suave },
  crece: { flex: 1 },
  apretada: { opacity: 0.6 },
  fotoGrande: { alignItems: 'center' },
}));
