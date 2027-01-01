/**
 * «Tu lista de compras»: lo que piden las comidas de tu plan, para 3, 7 o 14 días y para quienes comen. Se arma con lo que
 * la persona viene comiendo y se cambia en «Qué vas a comer»; se tilda lo que ya tiene y se manda lo que falta.
 *
 * - Es una ayuda para el súper, no un registro: queda en el teléfono (`../../compras-en-el-telefono.ts`) y el profesional no
 *   la ve. Lo dice al pie de la lista.
 * - Las cuentas y sus límites están en `compras.ts`.
 */
import { COPY_NUTRICION, type HoyResponse, type Resultado } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { api } from '../../api';
import { comprasEnElTelefono } from '../../compras-en-el-telefono';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { DONDE_SE_GUARDA } from '../../donde-se-guarda';
import { useLecturaRecordada } from '../../lecturas';
import type { Ir } from '../../navegacion';
import { estadoParaElLector } from '../../para-el-lector';
import { Boton, BotonRedondo } from '../boton';
import { Campo } from '../campo';
import { Columnas } from '../columnas';
import { DibujoDeLaCasilla } from '../entrenamiento/serie-escrita';
import { Hoja } from '../hoja';
import { ImagenRedonda } from '../imagen-redonda';
import { sumarDias } from '../inicio/dia';
import { leerHistorialDeComidas } from '../inicio/historial';
import { faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from '../inicio/bloques';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { Seccion } from '../tarjeta';
import { PlanNoDisponible } from '../plan-no-disponible';
import { sinPartirLaMedida } from '../que-entre';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useColumnas, useEsCompu } from '../usar-compu';
import {
  cambiarLasPersonas,
  cambiarLasVeces,
  claveMia,
  compraGuardada,
  cuantasFaltan,
  cuantoEnTexto,
  DIAS_DE_COSTUMBRE,
  DIAS_PARA_COMPRAR,
  listaDeCompras,
  loDeSiempre,
  moverUnDia,
  partirEnDos,
  PERSONAS_COMO_MUCHO,
  quitarMia,
  sumarMia,
  textoDeLaLista,
  tildar,
  type Compra,
  type CosaDeLaLista,
  type RegistroParaComprar,
} from './compras';
import { avisosDe, enPocasPalabras, TEXTOS_DE_LO_QUE_EVITO, type LoQueEvito } from './lo-que-evito';
import { MarcaParaEvitar, useLoQueEvito } from './para-evitar';
import { SinPlan } from './estado';

/** Las que entran en un renglón del teléfono más angosto. */
const FOTOS_A_LA_VISTA = 5;

type AlPerderLaSesion = (r: Resultado<unknown>) => boolean;
type PlanVigente = NonNullable<HoyResponse['data']['activePlan']>;

const T = {
  dias: 'Para cuántos días',
  personas: 'Para cuántas personas',
  segunLoQueComes: 'Según lo que venís comiendo.',
  parejo: 'Repartido parejo entre las opciones de tu plan.',
  comoLoElegiste: 'Como lo elegiste.',
  cambiar: 'Cambiar',
  queVasAComer: 'Qué vas a comer',
  nota: (dias: number, personas: number) => `Cuántas veces cada una, en ${dias} días${personas > 1 ? ' y para cada persona' : ''}. Si un día comés afuera, bajala.`,
  volver: 'Como al principio',
  listo: 'Listo',
  algoMas: 'Algo más',
  ejemplo: 'Yerba, servilletas…',
  sumar: 'Sumar',
  siTeQueda: 'Fijate si te queda',
  deAPoco: (cosas: readonly string[]) => `De esto va poco: ${cosas.map((x) => x.toLocaleLowerCase('es')).join(', ')}.`,
  sinIngredientes: (platos: readonly string[]) => `${platos.join(', ')}: tu plan no tiene ${platos.length === 1 ? 'sus' : 'los'} ingredientes, así que no ${platos.length === 1 ? 'está' : 'están'} en la lista.`,
  aclaracion: 'Las cantidades son aproximadas. Lo que tu plan pesa cocido está pasado a crudo, y la verdura lleva un margen por lo que se pela.',
  nadaElegido: 'Con cero veces en todas las comidas, no hay nada para comprar.',
  mandar: (n: number) => (n === 0 ? 'No falta nada' : `Compartir lo que falta (${n})`),
  tuLista: 'Tu lista, para copiar',
  yaCocido: 'ya cocido',
} as const;

export function ListaDeCompras({ token, identidadId, sesionPerdida, ir }: { readonly token: string; readonly identidadId: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir }) {
  const hoy = useDiaDeLaApi();
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, `hoy-nutricional:${hoy}:`, useCallback(() => api.hoyNutricional(token), [token]), sesionPerdida);
  const desde = sumarDias(hoy, 1 - DIAS_DE_COSTUMBRE);
  const historial = useLecturaRecordada(token, `compras:historial:${hoy}`, useCallback(() => leerHistorialDeComidas(api, token, desde, hoy), [token, desde, hoy]), sesionPerdida);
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
  if (!historial.r) return <Verificando />;
  return (
    <>
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      {/* Si no se pudo leer lo que viene comiendo, se reparte parejo: la lista no depende de eso. */}
      <LaLista key={datos.activePlan.planId} token={token} identidadId={identidadId} plan={datos.activePlan} registros={historial.r.ok ? historial.r.datos.registros : []} sesionPerdida={sesionPerdida} />
    </>
  );
}

function LaLista({ token, identidadId, plan, registros, sesionPerdida }: { readonly token: string; readonly identidadId: string; readonly plan: PlanVigente; readonly registros: readonly RegistroParaComprar[]; readonly sesionPerdida: AlPerderLaSesion }) {
  const compu = useEsCompu();
  const evito = useLoQueEvito(token, sesionPerdida);
  const columnas = useColumnas();
  const [compra, setCompra] = useState<Compra | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [paraCopiar, setParaCopiar] = useState<string | null>(null);
  const [otra, setOtra] = useState('');
  // Lo que viene comiendo se lee una vez, al abrir: un registro nuevo no mueve la lista con la que está comprando.
  const costumbre = useRef(registros).current;
  useEffect(() => {
    let sigue = true;
    void comprasEnElTelefono.leer(identidadId).then((texto) => {
      if (sigue) setCompra((c) => c ?? compraGuardada(texto, plan, costumbre));
    });
    return () => {
      sigue = false;
    };
  }, [identidadId, plan, costumbre]);
  const poner = (c: Compra) => {
    setCompra(c);
    void comprasEnElTelefono.guardar(identidadId, JSON.stringify(c));
  };
  const lista = useMemo(() => (compra ? listaDeCompras(plan, compra) : null), [plan, compra]);
  const fotos = useFotosDelPlan(token, plan, sesionPerdida);
  const faltan = lista && compra ? cuantasFaltan(lista, compra) : 0;

  const mandar = async () => {
    if (!lista || !compra) return;
    const texto = textoDeLaLista(lista, compra);
    try {
      await Share.share({ message: texto });
    } catch {
      // Un navegador sin menú para compartir: queda a la vista, para copiarla.
      setParaCopiar(texto);
    }
  };
  usePieDeLaPantalla(compra ? { botones: [{ texto: T.mandar(faltan), deshabilitado: faltan === 0 }] } : null, [() => void mandar()]);
  if (!compra || !lista) return <Verificando />;

  const platos = platosDe(plan, compra);
  const conFoto = platos.filter((p) => fotos.has(p.optionId)).slice(0, FOTOS_A_LA_VISTA);
  const sumar = () => {
    poner(sumarMia(compra, otra));
    setOtra('');
  };

  const paraQue = (
    <View style={estilos.bloque}>
      <View style={estilos.enFila} accessibilityRole="radiogroup" accessibilityLabel={T.dias}>
        {DIAS_PARA_COMPRAR.map((d) => (
          <Boton key={d} texto={`${d} días`} alto="chico" elegido={compra.dias === d} alTocar={() => (compra.dias === d ? undefined : poner({ ...compra, ...loDeSiempre(plan, costumbre, d) }))} style={estilos.crece} />
        ))}
      </View>
      <View style={estilos.renglon}>
        <Texto clase="lectura" style={estilos.crece}>
          {T.personas}
        </Texto>
        <Contador n={compra.personas} que={compra.personas === 1 ? 'persona' : 'personas'} minimo={1} maximo={PERSONAS_COMO_MUCHO} alMover={(h) => poner(cambiarLasPersonas(compra, h))} />
      </View>
      {platos.length > 0 ? (
        <View style={estilos.platos} accessible accessibilityLabel={`${T.queVasAComer}: ${platos.map((p) => `${p.label}, ${p.veces} ${p.veces === 1 ? 'vez' : 'veces'}`).join('. ')}`}>
          {/* Las fotos son para reconocerlos de un vistazo: el que no tiene va solo con su nombre, no con un círculo vacío. */}
          {conFoto.length > 0 ? (
            <View style={estilos.fotos}>
              {conFoto.map((p) => (
                <ImagenRedonda key={p.optionId} token={token} mediaId={fotos.get(p.optionId) ?? null} sesionPerdida={sesionPerdida} diametro={52} />
              ))}
            </View>
          ) : null}
          <Texto clase="lectura">
            {platos.map((p, i) => (
              <Texto key={p.optionId} clase="lectura">
                {p.label}
                <Texto clase="lectura" color="tenue">{`\u00a0×\u00a0${p.veces}${i < platos.length - 1 ? ', ' : ''}`}</Texto>
              </Texto>
            ))}
          </Texto>
        </View>
      ) : null}
      <View style={estilos.renglon}>
        <Texto clase="nota" color="tenue" style={estilos.crece}>
          {compra.aMano ? T.comoLoElegiste : costumbre.some((x) => x.annulment === null && x.option && plan.dayTypes.some((t) => t.meals.some((m) => m.options.some((o) => o.optionId === x.option?.optionId)))) ? T.segunLoQueComes : T.parejo}
        </Texto>
        <Boton texto={T.cambiar} etiqueta="Cambiar qué vas a comer" alto="chico" alTocar={() => setCambiando(true)} />
      </View>
    </View>
  );

  const partido = columnas === 3 ? partirEnDos(lista.lugares) : lista.lugares.length;
  const lugares = lista.lugares.map((l, i) => {
    const sinComprar = l.cosas.filter((c) => !compra.tengo.includes(c.clave)).length;
    return (
      <Seccion
        key={l.lugar}
        titulo={l.nombre}
        primera={compu && (i === 0 || i === partido)}
        alLado={
          <Texto clase="nota" color="tenue">
            {sinComprar === 0 ? 'listo' : sinComprar === 1 ? 'falta 1' : `faltan ${sinComprar}`}
          </Texto>
        }
      >
        <View>
          {l.cosas.map((c) => (
            <Cosa key={c.clave} cosa={c} evito={evito} tengo={compra.tengo.includes(c.clave)} alTildar={() => poner(tildar(compra, c.clave))} />
          ))}
        </View>
      </Seccion>
    );
  });

  const loDemas = (
    <>
      {lista.lugares.length === 0 ? (
        <Texto clase="lectura" color="tenue">
          {T.nadaElegido}
        </Texto>
      ) : evito.tipo === 'falla' || (evito.tipo === 'lista' && evito.evita.length > 0) ? (
        <Texto clase="nota" color="tenue">
          {evito.tipo === 'falla' ? TEXTOS_DE_LO_QUE_EVITO.noSeLeyo : TEXTOS_DE_LO_QUE_EVITO.alComprar}
        </Texto>
      ) : null}
      {lista.enCasa.length > 0 ? (
        <Seccion titulo={T.siTeQueda}>
          <Texto clase="lectura" color="tenue">
            {T.deAPoco(lista.enCasa)}
          </Texto>
        </Seccion>
      ) : null}
      <Seccion titulo={T.algoMas}>
        <View>
          {compra.mias.map((m) => (
            <View key={m} style={estilos.mia}>
              <View style={estilos.crece}>
                <Cosa cosa={{ clave: claveMia(m), nombre: m, cuanto: { numero: '', unidad: '' }, yaCocido: false, para: '', enElPlan: [] }} evito={evito} tengo={compra.tengo.includes(claveMia(m))} alTildar={() => poner(tildar(compra, claveMia(m)))} />
              </View>
              <BotonRedondo icono="cerrar" borde={false} etiqueta={`Quitar ${m} de la lista`} alTocar={() => poner(quitarMia(compra, m))} />
            </View>
          ))}
        </View>
        <View style={estilos.sumar}>
          <View style={estilos.crece}>
            <Campo etiqueta={T.algoMas} conEtiqueta={false} placeholder={T.ejemplo} value={otra} onChangeText={setOtra} maxLength={40} returnKeyType="done" onSubmitEditing={sumar} submitBehavior="submit" />
          </View>
          <Boton texto={T.sumar} deshabilitado={otra.trim() === ''} alTocar={sumar} />
        </View>
      </Seccion>
      {lista.sinIngredientes.length > 0 ? (
        <Texto clase="nota" color="tenue">
          {T.sinIngredientes(lista.sinIngredientes)}
        </Texto>
      ) : null}
      <Texto clase="nota" color="tenue">
        {`${T.aclaracion} ${DONDE_SE_GUARDA.laListaDeCompras}`}
      </Texto>
    </>
  );

  return (
    <View style={estilos.pantalla}>
      <Columnas
        tope={400}
        separacion={ESPACIO.grande}
        primera={
          compu ? (
            <>
              {paraQue}
              {loDemas}
            </>
          ) : (
            paraQue
          )
        }
        segunda={
          columnas === 3 && partido < lugares.length ? (
            <View style={estilos.gondolas}>
              <View style={estilos.gondola}>{lugares.slice(0, partido)}</View>
              <View style={estilos.gondola}>{lugares.slice(partido)}</View>
            </View>
          ) : compu ? (
            lugares
          ) : (
            <>
              {lugares}
              {loDemas}
            </>
          )
        }
      />
      <Hoja visible={cambiando} titulo={T.queVasAComer} nota={T.nota(compra.dias, compra.personas)} alCerrar={() => setCambiando(false)} pie={<Boton texto={T.listo} tipo="principal" alto="grande" icono="tilde" alTocar={() => setCambiando(false)} />}>
        <QueVasAComer token={token} plan={plan} compra={compra} fotos={fotos} sesionPerdida={sesionPerdida} alMoverElDia={(tipo, h) => poner(moverUnDia(plan, costumbre, compra, tipo, h))} alMoverLasVeces={(o, h) => poner(cambiarLasVeces(compra, o, h))} />
        {compra.aMano ? <Boton texto={T.volver} icono="deshacer" alTocar={() => poner({ ...compra, ...loDeSiempre(plan, costumbre, compra.dias) })} /> : null}
      </Hoja>
      <Hoja visible={paraCopiar !== null} titulo={T.tuLista} alCerrar={() => setParaCopiar(null)}>
        <Texto clase="lectura" selectable>
          {paraCopiar ?? ''}
        </Texto>
      </Hoja>
    </View>
  );
}

/** Las opciones que se van a comer, de la que más a la que menos. */
const platosDe = (plan: PlanVigente, c: Compra) =>
  plan.dayTypes
    .flatMap((t) => t.meals.flatMap((m) => m.options))
    .map((o) => ({ optionId: o.optionId, label: o.label, veces: c.veces[o.optionId] ?? 0 }))
    .filter((o) => o.veces > 0)
    .sort((a, b) => b.veces - a.veces);

/** La foto de cada opción, de «Hoy con opciones» de cada tipo de día. Si alguna no llega, esa opción va sin foto. */
function useFotosDelPlan(token: string, plan: PlanVigente, sesionPerdida: AlPerderLaSesion): ReadonlyMap<string, string> {
  const tipos = plan.dayTypes.map((t) => t.dayTypeId).join(' ');
  const { r } = useLecturaRecordada(
    token,
    `compras:fotos:${plan.planId}`,
    useCallback(async () => {
      const cada = await Promise.all(tipos.split(' ').filter(Boolean).map((t) => api.hoyConOpciones(token, t)));
      const falla = cada.find((x) => !x.ok);
      if (falla && !falla.ok) return falla;
      return { ok: true as const, datos: cada.flatMap((x) => (x.ok ? x.datos.data.meals.flatMap((m) => m.options.flatMap((o) => (o.image ? [[o.optionId, o.image.mediaId] as const] : []))) : [])) };
    }, [token, tipos]),
    sesionPerdida,
  );
  return useMemo(() => new Map(r?.ok ? r.datos : []), [r]);
}

/** Un renglón de la lista: se tilda tocándolo entero. Lo tildado queda a la vista, tachado. */
function Cosa({ cosa, evito, tengo, alTildar }: { readonly cosa: CosaDeLaLista; readonly evito: LoQueEvito; readonly tengo: boolean; readonly alTildar: () => void }) {
  const cuanto = cuantoEnTexto(cosa);
  const avisos = avisosDe(cosa.enElPlan.length > 0 ? cosa.enElPlan : [cosa.nombre], evito);
  const detalle = [cosa.yaCocido ? T.yaCocido : null, cosa.para].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={[cosa.nombre, enPocasPalabras(avisos), cuanto, cosa.yaCocido ? T.yaCocido : null, cosa.para ? `para ${cosa.para}` : null].filter(Boolean).join('. ')}
      {...estadoParaElLector({ checked: tengo })}
      onPress={alTildar}
      style={({ pressed }) => [estilos.cosa, pressed && estilos.apretada]}
    >
      <DibujoDeLaCasilla marcada={tengo} />
      <View style={estilos.crece}>
        <Texto clase="nombre" color={tengo ? 'tenue' : 'tinta'} style={tengo ? estilos.tachada : undefined}>
          {cosa.nombre}
        </Texto>
        {detalle ? (
          <Texto clase="nota" color="tenue" numberOfLines={2}>
            {sinPartirLaMedida(detalle)}
          </Texto>
        ) : null}
        <MarcaParaEvitar avisos={avisos} />
      </View>
      {cuanto ? (
        <View style={estilos.cuanto}>
          {cosa.cuanto.numero ? (
            <Texto clase="nombre" color={tengo ? 'tenue' : 'tinta'}>
              {cosa.cuanto.numero}
            </Texto>
          ) : null}
          <Texto clase="nota" color="tenue" style={estilos.alFinal}>
            {cosa.cuanto.unidad}
          </Texto>
        </View>
      ) : null}
    </Pressable>
  );
}

function QueVasAComer({
  token,
  plan,
  compra,
  fotos,
  sesionPerdida,
  alMoverElDia,
  alMoverLasVeces,
}: {
  readonly token: string;
  readonly plan: PlanVigente;
  readonly compra: Compra;
  readonly fotos: ReadonlyMap<string, string>;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alMoverElDia: (tipoId: string, hacia: -1 | 1) => void;
  readonly alMoverLasVeces: (optionId: string, hacia: -1 | 1) => void;
}) {
  const tipos = plan.dayTypes.filter((t) => t.dayTypeId in compra.porTipo).sort((a, b) => a.order - b.order);
  const varios = tipos.length > 1;
  return (
    <>
      {tipos.map((t, i) => {
        const dias = compra.porTipo[t.dayTypeId]!;
        return (
          <View key={t.dayTypeId} style={[estilos.bloque, varios && i > 0 && estilos.otroTipo]}>
            {varios ? (
              <View style={estilos.renglon}>
                <Texto clase="seccion" style={estilos.crece} accessibilityRole="header">
                  {t.label}
                </Texto>
                <Contador n={dias} que={dias === 1 ? 'día' : 'días'} minimo={0} maximo={compra.dias} alMover={(h) => alMoverElDia(t.dayTypeId, h)} />
              </View>
            ) : null}
            {[...t.meals]
              .filter((m) => m.options.length > 0 && (dias > 0 || m.options.some((o) => (compra.veces[o.optionId] ?? 0) > 0)))
              .sort((a, b) => a.order - b.order)
              .map((m) => {
                const suman = m.options.reduce((a, o) => a + (compra.veces[o.optionId] ?? 0), 0);
                return (
                  <View key={m.mealId}>
                    <View style={estilos.renglon}>
                      <Texto clase="notaFuerte" style={estilos.crece} accessibilityRole="header">
                        {m.label}
                      </Texto>
                      <Texto clase="nota" color="tenue">
                        {suman > dias ? `${suman}, ${suman - dias === 1 ? 'una' : suman - dias} de más` : `${suman} de ${dias}`}
                      </Texto>
                    </View>
                    {[...m.options]
                      .sort((a, b) => a.order - b.order)
                      .map((o) => (
                        <View key={o.optionId} style={estilos.opcion}>
                          <ImagenRedonda token={token} mediaId={fotos.get(o.optionId) ?? null} sesionPerdida={sesionPerdida} diametro={44} />
                          <Texto clase="lectura" style={estilos.crece}>
                            {o.label}
                          </Texto>
                          <Contador n={compra.veces[o.optionId] ?? 0} de={o.label} que={compra.veces[o.optionId] === 1 ? 'vez' : 'veces'} minimo={0} maximo={99} alMover={(h) => alMoverLasVeces(o.optionId, h)} />
                        </View>
                      ))}
                  </View>
                );
              })}
          </View>
        );
      })}
    </>
  );
}

/** «− 3 +»: el número a la vista; el lector dice qué se cuenta. */
function Contador({ n, que, de, minimo, maximo, alMover }: { readonly n: number; readonly que: string; readonly de?: string; readonly minimo: number; readonly maximo: number; readonly alMover: (hacia: -1 | 1) => void }) {
  const paraLeer = de ? `. ${de}` : '';
  return (
    <View style={estilos.contador}>
      <BotonRedondo icono="guion" borde={false} etiqueta={`Una menos${paraLeer}`} alTocar={() => alMover(-1)} deshabilitado={n <= minimo} />
      <View style={estilos.numero} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${n} ${que}`}>
        <Texto clase="nombre" maxFontSizeMultiplier={1.5}>
          {n}
        </Texto>
      </View>
      <BotonRedondo icono="mas" borde={false} etiqueta={`Una más${paraLeer}`} alTocar={() => alMover(1)} deshabilitado={n >= maximo} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  bloque: { gap: ESPACIO.normal },
  otroTipo: { borderTopWidth: 1, borderTopColor: C.suave, paddingTop: ESPACIO.normal },
  enFila: { flexDirection: 'row', gap: ESPACIO.chico },
  renglon: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  crece: { flex: 1, minWidth: 0 },
  platos: { gap: ESPACIO.medio },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  gondolas: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACIO.enorme },
  gondola: { flex: 1, minWidth: 0, gap: ESPACIO.grande },
  cosa: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico + 2, borderTopWidth: 1, borderTopColor: C.suave },
  apretada: { opacity: 0.6 },
  tachada: { textDecorationLine: 'line-through' },
  // «350 g» en un renglón; una unidad larga («rebanadas») pasa abajo.
  cuanto: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'baseline', columnGap: ESPACIO.minimo, maxWidth: '38%' },
  alFinal: { textAlign: 'right', flexShrink: 1 },
  mia: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  sumar: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  opcion: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  contador: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.bordeBoton, borderRadius: RADIO.pildora, backgroundColor: C.boton },
  numero: { minWidth: 32, alignItems: 'center' },
}));
