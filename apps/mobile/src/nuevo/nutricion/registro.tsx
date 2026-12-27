/**
 * El detalle de un registro (API-ING-03): qué se anotó, cuándo, cuánto y qué se puede corregir. Las lecturas, las claves y
 * las reglas son las de la versión de siempre (`../../pantallas/nutricion.tsx`):
 * - un registro deshecho se ve, dice que se deshizo y no se puede tocar;
 * - lo que no se confirmó se dice; los macros salen solo de lo confirmado;
 * - una comida diferente guarda su texto original, y la estimación que hizo el profesional va aparte (API-NUT-16);
 * - cada foto propia se puede borrar: queda la constancia y el registro sigue.
 */
import { cantidad, COPY_EVIDENCIA_VISUAL, COPY_NUTRICION, COPY_REGISTRO_DE_COMIDAS, ETIQUETA_DE_UNIDAD, nutrienteParaMostrar, type RegistroDeComida, type Resultado } from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { fecha as fechaYHora } from '../../formato';
import { falloDe } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Icono } from '../icono';
import { FotoAncha, ImagenRedonda } from '../imagen-redonda';
import { NoSePudo, Verificando } from '../inicio/bloques';
import { Aporte } from '../macros';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useBorrarLaFoto, useDeshacerElRegistro } from './deshacer';
import { porcionDelRegistro, textoDeLaPorcion } from './porcion';

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type Ingesta = Extract<Awaited<ReturnType<typeof api.consultarIngesta>>, { ok: true }>['datos']['data'];

const Dato = ({ nombre, valor, tenue = false }: { readonly nombre: string; readonly valor: string; readonly tenue?: boolean }) => (
  <View style={estilos.dato} accessible accessibilityLabel={`${nombre}: ${valor}`}>
    <Texto clase="lectura" color="tenue" style={estilos.crece}>
      {nombre}
    </Texto>
    <Texto clase="lectura" color={tenue ? 'tenue' : 'tinta'} style={estilos.valor}>
      {valor}
    </Texto>
  </View>
);

export function PantallaDelRegistroNueva({ token, id, salir, ir }: { token: string; id: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const { r, cargar } = useLecturaRecordada(token, `registro-de-comida:${id}`, useCallback(() => api.consultarRegistroDeComida(token, id), [token, id]), sesionPerdida);
  const [aviso, setAviso] = useState<string | null>(null);
  const registro = r?.ok ? r.datos.data : null;
  useTituloFijo(registro?.meal?.label ?? COPY_REGISTRO_DE_COMIDAS.detalleDeRegistro, true);
  useAyudaDeLaPantalla(null);
  if (!r) return <Verificando />;
  if (!r.ok) {
    const f = falloDe(r);
    return f.tipo === 'no-revelable' ? <Aviso titulo={f.mensaje} icono="info" /> : <NoSePudo falla={r} reintentar={() => void cargar()} />;
  }
  const leerDeNuevo = (dicho: string | null) => {
    setAviso(dicho);
    void cargar({ desdeCero: true });
  };
  return (
    <ElRegistro
      token={token}
      registro={r.datos.data}
      aviso={aviso}
      sesionPerdida={sesionPerdida}
      ir={ir}
      alDeshacer={() => leerDeNuevo(COPY_REGISTRO_DE_COMIDAS.deshecho)}
      alBorrarLaFoto={() => leerDeNuevo(COPY_EVIDENCIA_VISUAL.fotoBorrada)}
      alActualizar={() => leerDeNuevo(null)}
    />
  );
}

function ElRegistro({
  token,
  registro,
  aviso,
  sesionPerdida,
  ir,
  alDeshacer,
  alBorrarLaFoto,
  alActualizar,
}: {
  readonly token: string;
  readonly registro: RegistroDeComida;
  readonly aviso: string | null;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
  readonly alDeshacer: () => void;
  readonly alBorrarLaFoto: () => void;
  readonly alActualizar: () => void;
}) {
  const vigente = registro.annulment === null;
  const deshacer = useDeshacerElRegistro({ token, sesionPerdida, alTerminar: alDeshacer, alActualizar });
  const borrarLaFoto = useBorrarLaFoto({ token, sesionPerdida, alTerminar: alBorrarLaFoto, alActualizar });
  const delPlan = registro.kind === 'PLAN_OPTION';
  const sinConfirmar = registro.consumption?.status === 'UNCONFIRMED';
  const porcion = delPlan ? porcionDelRegistro(registro.consumption, registro.option?.items ?? []) : null;
  const fibra = registro.consumed ? nutrienteParaMostrar(registro.consumed.fiberG, 'fiberG') : null;
  return (
    <View style={estilos.columna}>
      {aviso ? (
        <Texto clase="notaFuerte" color="nutricion1" accessibilityLiveRegion="polite">
          {aviso}
        </Texto>
      ) : null}
      {registro.annulment ? <Aviso titulo={COPY_REGISTRO_DE_COMIDAS.deshechoInsignia} texto={COPY_REGISTRO_DE_COMIDAS.deshechoEl(fechaYHora(registro.annulment.annulledAt))} icono="deshacer" /> : null}
      <View style={estilos.cabeza}>
        {delPlan ? <ImagenRedonda token={token} mediaId={registro.option?.image?.mediaId ?? null} sesionPerdida={sesionPerdida} diametro={104} rotulo={COPY_REGISTRO_DE_COMIDAS.imagenDeReferencia} /> : null}
        <View style={estilos.crece}>
          <Texto clase="nota" color="tenue">
            {delPlan ? COPY_NUTRICION.delPlan : COPY_REGISTRO_DE_COMIDAS.algoDiferente}
          </Texto>
          <Texto clase="pantalla" accessibilityRole="header">
            {delPlan ? (registro.option?.label ?? COPY_NUTRICION.delPlan) : registro.description ? `«${registro.description}»` : COPY_REGISTRO_DE_COMIDAS.comisteAlgoDiferente}
          </Texto>
        </View>
      </View>
      {registro.consumed ? (
        <View>
          <Aporte nutrientes={registro.consumed} grande />
          <Texto clase="nota" color="tenue">
            {[COPY_REGISTRO_DE_COMIDAS.estimacionDeLoQueComiste, fibra !== null ? `${fibra} g de fibra` : null].filter(Boolean).join(' · ')}
          </Texto>
        </View>
      ) : (
        <Aviso titulo={COPY_REGISTRO_DE_COMIDAS.macrosSinCalcular} texto={delPlan ? COPY_REGISTRO_DE_COMIDAS.seCalculanAlConfirmar : null} icono="calorias" />
      )}

      <View>
        <Dato nombre={COPY_REGISTRO_DE_COMIDAS.cuando} valor={fechaYHora(registro.occurredAt)} />
        <Dato nombre={COPY_REGISTRO_DE_COMIDAS.registrado} valor={fechaYHora(registro.recordedAt)} />
        {registro.approximateQuantity ? <Dato nombre={COPY_REGISTRO_DE_COMIDAS.cantidadAproximadaInformada} valor={registro.approximateQuantity} /> : null}
        {registro.observation ? <Dato nombre={COPY_REGISTRO_DE_COMIDAS.observacion} valor={registro.observation} /> : null}
      </View>

      {delPlan && registro.consumption ? (
        <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.cuantoComiste}>
          <Texto clase="lectura">{porcion !== null && !sinConfirmar ? `Comiste ${textoDeLaPorcion(porcion)}.` : `${COPY_REGISTRO_DE_COMIDAS.estadoDeCantidades[registro.consumption.status]}.`}</Texto>
          {sinConfirmar ? (
            <Texto clase="nota" color="tenue">
              {COPY_REGISTRO_DE_COMIDAS.cantidadesSinConfirmarDetalle}
            </Texto>
          ) : null}
          {registro.consumption.items.length > 0 ? (
            <View>
              {registro.consumption.items.map((i) => (
                <Dato
                  key={i.itemId}
                  nombre={registro.option?.items.find((x) => x.itemId === i.itemId)?.name ?? COPY_REGISTRO_DE_COMIDAS.ingredienteDelPlan}
                  valor={i.notEaten ? COPY_REGISTRO_DE_COMIDAS.noLoComi : i.quantity ? cantidad(i.quantity.value, ETIQUETA_DE_UNIDAD[i.quantity.unit]) : COPY_REGISTRO_DE_COMIDAS.sinConfirmar}
                  tenue={!i.notEaten && !i.quantity}
                />
              ))}
            </View>
          ) : null}
          {registro.consumption.source === 'RECTIFIED' && registro.consumption.rectifiedAt ? (
            <Texto clase="nota" color="tenue">
              {COPY_REGISTRO_DE_COMIDAS.rectificadoEl(fechaYHora(registro.consumption.rectifiedAt))}
            </Texto>
          ) : null}
        </Seccion>
      ) : null}

      {registro.evidence.length > 0 ? (
        <Seccion titulo={COPY_REGISTRO_DE_COMIDAS.tuFoto}>
          {registro.evidence.map((foto) => (
            <View key={foto.mediaId} style={estilos.foto}>
              <FotoAncha token={token} mediaId={foto.mediaId} sesionPerdida={sesionPerdida} rotulo={COPY_REGISTRO_DE_COMIDAS.tuFoto} alFallar={COPY_REGISTRO_DE_COMIDAS.imagenNoDisponible} />
              <Boton texto={COPY_EVIDENCIA_VISUAL.borrarFoto} tipo="peligro" alto="chico" alTocar={() => borrarLaFoto.preguntar(foto.mediaId)} style={estilos.suelto} />
            </View>
          ))}
          <View style={estilos.privada}>
            <Icono nombre="info" tamano={16} color="tenue" />
            <Texto clase="nota" color="tenue" style={estilos.crece}>
              {COPY_REGISTRO_DE_COMIDAS.fotoPrivada}
            </Texto>
          </View>
        </Seccion>
      ) : null}
      {!delPlan && vigente ? <EstimacionDelProfesional token={token} id={registro.recordId} sesionPerdida={sesionPerdida} /> : null}

      {vigente ? (
        <View style={estilos.acciones}>
          {delPlan && registro.option ? (
            <Boton
              texto={sinConfirmar ? 'Decir cuánto comiste' : COPY_REGISTRO_DE_COMIDAS.corregirCantidades}
              etiqueta={sinConfirmar ? COPY_REGISTRO_DE_COMIDAS.completarCantidades : COPY_REGISTRO_DE_COMIDAS.corregirCantidades}
              tipo={sinConfirmar ? 'principal' : 'secundario'}
              alto="grande"
              alTocar={() => ir({ nombre: 'opcion-de-comida', id: registro.option!.optionId, comidaId: registro.meal?.mealId, registroId: registro.recordId })}
            />
          ) : null}
          <Boton texto={COPY_REGISTRO_DE_COMIDAS.deshacer} tipo="peligro" icono="deshacer" alTocar={() => deshacer.preguntar(registro)} />
        </View>
      ) : null}
      {deshacer.hoja}
      {borrarLaFoto.hoja}
    </View>
  );
}

/** Lo que estimó tu profesional de una comida descrita. Si no hay, o no se puede leer, no se muestra nada. */
function EstimacionDelProfesional({ token, id, sesionPerdida }: { readonly token: string; readonly id: string; readonly sesionPerdida: AlPerderLaSesion }) {
  const [ingesta, setIngesta] = useState<Ingesta | null>(null);
  useEffect(() => {
    let vigente = true;
    void api.consultarIngesta(token, id).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      if (r.ok) setIngesta(r.datos.data);
    });
    return () => {
      vigente = false;
    };
  }, [token, id, sesionPerdida]);
  const vista = ingesta?.effectiveView;
  const efectiva = vista?.kind === 'CORRECTED' ? ingesta!.corrections.find((c) => c.correctionId === vista.correctionId) : undefined;
  if (!efectiva) return null;
  return (
    <Seccion titulo={COPY_NUTRICION.estimacionProfesional}>
      <View>
        {efectiva.structuredEstimate.items.map((e, k) => (
          <Dato key={k} nombre={e.description} valor={e.quantity ? cantidad(e.quantity.value, ETIQUETA_DE_UNIDAD[e.quantity.unit]) : COPY_REGISTRO_DE_COMIDAS.sinConfirmar} tenue={!e.quantity} />
        ))}
      </View>
      <Texto clase="nota" color="tenue">
        {COPY_REGISTRO_DE_COMIDAS.estimacionDelProfesionalDe(efectiva.author.displayName, fechaYHora(efectiva.recordedAt))}
      </Texto>
    </Seccion>
  );
}

const estilos = estilosPorTema((C) => ({
  columna: { gap: ESPACIO.normal },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  crece: { flexGrow: 1, flexShrink: 1 },
  dato: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  valor: { flexShrink: 1, textAlign: 'right' },
  foto: { gap: ESPACIO.chico },
  suelto: { alignSelf: 'flex-start' },
  privada: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  acciones: { gap: ESPACIO.chico },
}));
