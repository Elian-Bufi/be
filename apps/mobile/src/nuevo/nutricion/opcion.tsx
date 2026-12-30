/**
 * Una opción en su propia pantalla: la foto, lo que aporta, la receta y cuánto se comió. Se llega desde Inicio («Informar
 * otra cantidad»), desde un registro o desde la lista.
 *
 * - Sin `registroId`, es una opción de hoy (la misma lectura que Hoy) y desde acá se registra.
 * - Con `registroId`, se completan o corrigen las cantidades de ese registro, con la opción tal como quedó guardada.
 *
 * Se guarda con las reglas de Hoy (`../inicio/comida.tsx`): la porción confirma o informa cada ingrediente multiplicado, y
 * lo que no se sabe queda sin confirmar. Salir con algo cambiado pregunta antes.
 */
import { COPY, COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS, type ConsumoEntrada, type OpcionConMacros, type RegistroDeComida, type Resultado } from '@be/domain';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useCambiosSinGuardar } from '../../cambios-sin-guardar';
import { registroDeLaComida } from '../../comidas-de-hoy';
import { fecha as fechaYHora, fechaCivilDeUnInstante } from '../../formato';
import { falloDe } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import { useAccesoRetirado, useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useLecturaDeHoyConOpciones } from '../../pantallas/nutricion-hoy';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { ImagenRedonda } from '../imagen-redonda';
import { NoSePudo, Verificando } from '../inicio/bloques';
import { useRegistroDesdeInicio } from '../inicio/comida';
import { conSuRegistro } from '../inicio/dia';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { ElegirPorcion } from './elegir-porcion';
import { EstadoDeNutricion, estadoDeNutricion } from './estado';
import { useTipoDeHoy } from './usar-tipo-de-hoy';
import { CadaIngrediente, useCadaIngrediente } from './ingredientes';
import { useLoQueEvito } from './para-evitar';
import { consumoDeLaPorcion, porcionDelRegistro, seCuentaEnPorciones, textoDeLaPorcion, UNA_PORCION } from './porcion';
import { LaReceta } from './receta';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
interface Entrada {
  token: string;
  opcionId: string;
  comidaId?: string;
  registroId?: string;
  salir: (m: Salida) => void;
  ir: Ir;
  volver: () => void;
}

export function PantallaDeOpcionNueva({ registroId, ...resto }: Entrada) {
  useAyudaDeLaPantalla(null);
  return registroId ? <DeUnRegistro {...resto} registroId={registroId} /> : <DeHoy {...resto} />;
}

function DeHoy({ token, opcionId, comidaId, salir, ir, volver }: Omit<Entrada, 'registroId'>) {
  const sesionPerdida = useSesionPerdida(salir);
  const { retirado, accesoRetirado } = useAccesoRetirado();
  const { r, cargar, setDiaTipo } = useLecturaDeHoyConOpciones(token, sesionPerdida);
  const datos = r?.ok ? r.datos.data : null;
  const { elegir, resolviendo } = useTipoDeHoy(datos, setDiaTipo);
  const comida = (datos ? conSuRegistro(datos.meals, datos.records, datos.selectedDayTypeId) : []).find((m) => m.mealId === comidaId) ?? null;
  useTituloFijo(comida?.label ?? COPY_REGISTRO_DE_COMIDAS.detalleDeLaComida, true);
  const estado = estadoDeNutricion(r, datos, retirado, resolviendo);
  if (estado.tipo !== 'lista' || !datos) return <EstadoDeNutricion completo estado={estado} elegirDia={elegir} reintentar={() => void cargar()} ir={ir} />;
  const posicion = comida ? comida.options.findIndex((o) => o.optionId === opcionId) : -1;
  const opcion = comida && posicion >= 0 ? comida.options[posicion]! : null;
  // La opción ya no está en el plan de hoy (el plan cambió, o cambió el día): se dice, sin inventar nada.
  if (!comida || !opcion || !datos.plan || !datos.selectedDayTypeId) return <Aviso titulo={COPY_NUTRICION.planCambio} icono="info" />;
  const registro = registroDeLaComida(comida, datos.records);
  const deEsta = registro?.kind === 'PLAN_OPTION' && registro.option?.optionId === opcion.optionId;
  return (
    <LaOpcion
      key={registro?.version ?? 'nueva'}
      token={token}
      opcion={opcion}
      comida={comida.label}
      contexto={comida.options.length > 1 ? COPY_REGISTRO_DE_COMIDAS.opcionDe(posicion + 1, comida.options.length) : null}
      registro={deEsta ? registro : null}
      ocupadaPorOtra={!deEsta && (registro !== null || comida.recordId !== null)}
      registrar={{ comida, plan: { planId: datos.plan.planId, diaTipoId: datos.selectedDayTypeId, desde: fechaCivilDeUnInstante(datos.plan.activatedAt) }, hoy: datos.date }}
      sesionPerdida={sesionPerdida}
      accesoRetirado={accesoRetirado}
      alCambiar={() => void cargar()}
      volver={volver}
    />
  );
}

function DeUnRegistro({ token, registroId, salir, ir, volver }: Omit<Entrada, 'registroId'> & { registroId: string }) {
  const sesionPerdida = useSesionPerdida(salir);
  const { retirado, accesoRetirado } = useAccesoRetirado();
  const { r, cargar } = useLecturaRecordada(token, `registro-de-comida:${registroId}`, useCallback(() => api.consultarRegistroDeComida(token, registroId), [token, registroId]), sesionPerdida);
  const registro = r?.ok ? r.datos.data : null;
  useTituloFijo(registro?.meal?.label ?? COPY_REGISTRO_DE_COMIDAS.detalleDeLaComida, true);
  if (retirado) return <EstadoDeNutricion estado={{ tipo: 'retirado' }} elegirDia={() => undefined} reintentar={() => undefined} ir={ir} />;
  if (!r) return <Verificando />;
  if (!r.ok) {
    const f = falloDe(r);
    return f.tipo === 'no-revelable' ? <Aviso titulo={f.mensaje} icono="info" /> : <NoSePudo falla={r} reintentar={() => void cargar()} />;
  }
  if (!registro?.option || registro.annulment) return <Aviso titulo={registro?.annulment ? COPY_REGISTRO_DE_COMIDAS.deshechoEl(fechaYHora(registro.annulment.annulledAt)) : COPY_NUTRICION.planCambio} icono="info" />;
  return (
    <LaOpcion
      key={registro.version}
      token={token}
      opcion={registro.option}
      comida={registro.meal?.label ?? registro.option.label}
      contexto={null}
      registro={registro}
      ocupadaPorOtra={false}
      registrar={null}
      sesionPerdida={sesionPerdida}
      accesoRetirado={accesoRetirado}
      alCambiar={() => void cargar()}
      volver={volver}
    />
  );
}

function LaOpcion({
  token,
  opcion,
  comida,
  contexto,
  registro,
  ocupadaPorOtra,
  registrar,
  sesionPerdida,
  accesoRetirado,
  alCambiar,
  volver,
}: {
  readonly token: string;
  readonly opcion: OpcionConMacros;
  readonly comida: string;
  readonly contexto: string | null;
  readonly registro: RegistroDeComida | null;
  /** La comida ya tiene otro registro: hay que deshacerlo para cambiarla. */
  readonly ocupadaPorOtra: boolean;
  readonly registrar: { readonly comida: Parameters<ReturnType<typeof useRegistroDesdeInicio>['registrar']>[1]; readonly plan: Parameters<ReturnType<typeof useRegistroDesdeInicio>['registrar']>[0]; readonly hoy: string } | null;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: AlPerderLaSesion;
  readonly alCambiar: () => void;
  readonly volver: () => void;
}) {
  const contable = seCuentaEnPorciones(opcion.items);
  const sinConfirmar = registro?.consumption?.status === 'UNCONFIRMED';
  const deAntes = registro && !sinConfirmar ? porcionDelRegistro(registro.consumption, opcion.items) : null;
  const compu = useEsCompu();
  const evito = useLoQueEvito(token, sesionPerdida);
  const [porcion, setPorcion] = useState(deAntes ?? UNA_PORCION);
  // Lo que se informó por ingrediente y no es una porción redonda se corrige por ingrediente.
  const [forma, setForma] = useState<'porcion' | 'ingredientes'>(registro?.consumption?.status === 'REPORTED' && deAntes === null ? 'ingredientes' : 'porcion');
  const escrito = useCadaIngrediente({ clave: opcion.optionId, items: opcion.items, consumo: registro?.consumption ?? null, comida });
  const escritura = useRegistroDesdeInicio({ token, sesionPerdida, accesoRetirado, alCambiar });
  useCambiosSinGuardar(porcion !== (deAntes ?? UNA_PORCION) ? `el registro de «${comida}»` : null);
  const ocupado = escritura.ocupado !== null;

  async function guardar(consumo: ConsumoEntrada) {
    const hecho = registro ? await escritura.confirmarPorciones(registro, consumo) : registrar ? await escritura.registrar(registrar.plan, registrar.comida, opcion, null, registrar.hoy, consumo) : null;
    if (!hecho) return;
    volver();
  }

  const receta = <LaReceta descripcion={opcion.recipe?.description} items={opcion.items} pasos={opcion.recipe?.steps ?? null} aporte={opcion.planned} porcion={contable && forma === 'porcion' && !ocupadaPorOtra ? porcion : UNA_PORCION} evito={evito} />;
  const cabeza = (
    <>
      <View style={compu ? null : estilos.cabeza}>
        <ImagenRedonda token={token} mediaId={opcion.image?.mediaId ?? null} sesionPerdida={sesionPerdida} diametro={compu ? 240 : 168} rotulo={COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia} />
      </View>
      <View>
        {contexto ? (
          <Texto clase="nota" color="tenue">
            {contexto}
          </Texto>
        ) : null}
        <Texto clase="pantalla" accessibilityRole="header">
          {opcion.label}
        </Texto>
      </View>
    </>
  );
  const cuantoFue = (
    <>
      {/* Al completar o corregir se viene a decir cuánto: eso va primero, y la receta queda abajo para consultarla. */}
      {registro || compu ? null : receta}

      {ocupadaPorOtra ? (
        <Aviso titulo={COPY_REGISTRO_DE_COMIDAS.yaRegistradaConOtraOpcion} icono="info" />
      ) : (
        <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.cuantoComiste}>
          {opcion.items.length > 0 ? (
            <View style={estilos.formas} accessibilityRole="radiogroup" accessibilityLabel={COPY_REGISTRO_DE_COMIDAS.cuantoComiste}>
              <Boton texto="Por porción" alto="chico" elegido={forma === 'porcion'} alTocar={() => setForma('porcion')} style={estilos.forma} />
              <Boton texto="Cada ingrediente" alto="chico" elegido={forma === 'ingredientes'} alTocar={() => setForma('ingredientes')} style={estilos.forma} />
            </View>
          ) : null}
          {forma === 'porcion' ? (
            <View style={estilos.columna}>
              {contable ? (
                <View style={estilos.suelto}>
                  <ElegirPorcion porcion={porcion} alCambiar={setPorcion} deshabilitado={ocupado} />
                </View>
              ) : null}
              {escritura.fallo ? <Aviso titulo={escritura.fallo.texto} icono="aviso" senal /> : null}
              <Boton
                texto={escritura.fallo?.reintentar ? COPY.reintentar : contable ? `${deAntes === null ? 'Comí' : 'Guardar:'} ${textoDeLaPorcion(porcion)}` : COPY_REGISTRO_DE_COMIDAS.comiLasPorcionesDelPlan}
                tipo="principal"
                alto="grande"
                icono="tilde"
                alTocar={() => void guardar(consumoDeLaPorcion(contable ? porcion : UNA_PORCION, opcion.items))}
                ocupado={ocupado}
              />
              {!registro ? <Boton texto="No sé cuánto" pista="La comida queda registrada sin sumar al día" alTocar={() => void guardar({ status: 'UNCONFIRMED' })} deshabilitado={ocupado} /> : null}
            </View>
          ) : (
            <CadaIngrediente items={opcion.items} escrito={escrito} textoDeGuardar={registro ? COPY_REGISTRO_DE_COMIDAS.guardarCantidades : 'Comí esto'} ocupado={ocupado} fallo={escritura.fallo} alGuardar={(c) => void guardar(c)} />
          )}
        </Seccion>
      )}
      {registro && !compu ? receta : null}
    </>
  );
  // En la computadora entran las dos cosas a la vez: el plato con cuánto fue y, al lado, qué lleva y cómo se prepara.
  return compu ? (
    <Columnas
      primera={
        <>
          {cabeza}
          {cuantoFue}
        </>
      }
      segunda={receta}
      tope={420}
      separacion={ESPACIO.normal}
    />
  ) : (
    <View style={estilos.columna}>
      {cabeza}
      {cuantoFue}
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  columna: { gap: ESPACIO.normal },
  cabeza: { alignItems: 'center' },
  formas: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  forma: { flexGrow: 1 },
  suelto: { alignSelf: 'flex-start' },
}));
