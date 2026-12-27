/**
 * Corregir una sesión ya registrada. Lo registrado viene escrito; se toca la serie que está mal y se cambia en su hoja, con
 * los mismos números grandes de la sesión. Lo que el plan pedía y no se registró está vacío, con el plan al lado, para sumarlo.
 *
 * Antes de guardar se ve qué cambia, en frases. El registro original no se borra (REG-06-116): la persona y su profesional lo
 * siguen viendo, con la corrección al lado. Las reglas y el envío son los de siempre
 * (`pantallas/correccion-de-entrenamiento.tsx` y `correccion-de-la-sesion.ts`).
 */
import { COPY_ENTRENAMIENTO, rotuloPorIndice, tiempoDeLaSerie, type PrescripcionConObjetivos, type RotuloDeSerie } from '@be/domain';
import { useState, type ComponentProps } from 'react';
import { View } from 'react-native';
import {
  alTocarLaCasilla,
  claveDeFila,
  CONDICIONES,
  construirCorreccion,
  estadoDeLaFila,
  estadoDelEjercicio,
  filaComoElPlan,
  filaTildada,
  motivoDeLaCorreccion,
  MOTIVOS,
  pistaDeLaCasilla,
  sePuedeAgregar,
  serieDeLaFila,
  TEXTOS_DE_LA_CORRECCION as T,
  textoCortoDeSerie,
  textoDeLosErrores,
  unidadDelEjercicioEnCorreccion,
  vaPorTiempoEnLaCorreccion,
  type EjercicioEnCorreccion,
  type FilaEnCorreccion,
} from '../../correccion-de-la-sesion';
import type { CorreccionAbierta, CorreccionParaDibujar } from '../../dibujo-de-la-correccion';
import { useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import { fechaLarga } from '../../formato';
import { PantallaDeCorreccion } from '../../pantallas/correccion-de-entrenamiento';
import { AVISO_SIN_PLAN_POR_SERIE, type ErroresDeFila, type Unidad } from '../../series-de-la-sesion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Columnas } from '../columnas';
import { Hoja } from '../hoja';
import { ImagenRedonda } from '../imagen-redonda';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { Plegable } from '../plegable';
import { EsperaDeLaSesionNueva } from '../sesion/espera';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { filaDeLaCorreccion, planDeLaSerie, tiempoEscrito, tiempoPedido } from './a-mano';
import { fotoDe } from './ejercicio';
import { EditorDeSerie, FilaDeSerie } from './serie-escrita';

const C = {
  sinAnotar: 'Sin anotar',
  quitar: 'Quitar esta serie',
  noSumar: 'No sumarla',
  listo: 'Listo',
} as const;

export function CorreccionNueva(props: ComponentProps<typeof PantallaDeCorreccion>) {
  return <PantallaDeCorreccion {...props} dibujo={(d) => <Dibujo d={d} />} />;
}

function Dibujo({ d }: { readonly d: CorreccionParaDibujar }) {
  useTituloFijo(T.titulo, true);
  if (d.tipo === 'cargando') return <EsperaDeLaSesionNueva tipo="leyendo" reintentar={() => undefined} />;
  if (d.tipo === 'retirada') return <EsperaDeLaSesionNueva tipo="retirada" reintentar={() => undefined} />;
  if (d.tipo === 'error') return <EsperaDeLaSesionNueva tipo="error" reintentar={d.reintentar} />;
  return <Abierta d={d} />;
}

/** Los errores de una serie en una frase, también el de cuánto duró. */
const enUnaFrase = (errores: ErroresDeFila | null | undefined, f: FilaEnCorreccion): string | null => (errores ? (textoDeLosErrores(errores, f.notacion) ?? errores.tiempo ?? null) : null);

function Abierta({ d }: { readonly d: CorreccionAbierta }) {
  const { estado, hacer, x } = d;
  const [abierta, setAbierta] = useState<{ readonly prescriptionId: string; readonly setIndex: number } | null>(null);
  const fichas = useFichasDeEjercicios(
    d.token,
    d.prescripciones.map((p) => p.exerciseId),
    d.sesionPerdida,
  );
  const prescripcion = (id: string) => d.prescripciones.find((p) => p.prescriptionId === id) ?? null;
  // Si lo único que falta es el motivo, se pregunta ahí mismo: en la pantalla queda arriba o al fondo, lejos del botón.
  const [pideElMotivo, setPideElMotivo] = useState(false);
  const sinMotivo = motivoDeLaCorreccion(estado) === null;
  const registrar = () => (sinMotivo && d.cambios.length > 0 && construirCorreccion(estado).ok ? setPideElMotivo(true) : d.registrar());
  usePieDeLaPantalla({ nota: d.fallo ?? (d.cambios.length === 0 ? T.sinCambiosTodavia : T.cambios(d.cambios.length)), conError: d.fallo !== null, botones: [{ texto: T.registrar, icono: 'corregido', ocupado: d.enviando, deshabilitado: d.conflicto }] }, [registrar]);

  const ejercicio = abierta ? (estado.ejercicios.find((e) => e.prescriptionId === abierta.prescriptionId) ?? null) : null;
  const fila = ejercicio?.filas.find((f) => f.setIndex === abierta?.setIndex) ?? null;
  const resumenDeLaSesion = (etiqueta: string) => <Campo etiqueta={etiqueta} value={estado.resumenDeSesion} multiline maxLength={1000} onChangeText={(texto) => hacer({ tipo: 'resumen-de-sesion', texto })} />;

  return (
    <View style={estilos.pantalla}>
      <View style={estilos.cabeza}>
        <Texto clase="pantalla">{x.plannedSession.label}</Texto>
        <Texto clase="nota" color="tenue">
          {`${fechaLarga(x.date)}. ${T.bajada}`}
        </Texto>
      </View>
      {d.conflicto ? (
        <Aviso titulo="Este registro cambió" texto={T.conflicto} icono="aviso" senal>
          <Boton texto={T.verLaVersionNueva} icono="actualizar" alTocar={d.releer} />
        </Aviso>
      ) : null}
      <Columnas
        parte="56%"
        separacion={ESPACIO.grande}
        primera={
          estado.condicion === 'NOT_COMPLETED' ? (
            <Aviso titulo={COPY_ENTRENAMIENTO.noPudeRealizarla} texto={T.sinSeries} icono="info" />
          ) : (
            <>
              {estado.forma === 'SET' && !d.conPlan ? <Aviso titulo={AVISO_SIN_PLAN_POR_SERIE} icono="info" /> : null}
              {estado.ejercicios.map((ej, i) => (
                <Ejercicio
                  key={ej.prescriptionId}
                  ej={ej}
                  p={prescripcion(ej.prescriptionId)}
                  mediaId={((p) => (p ? fotoDe(fichas, p) : null))(prescripcion(ej.prescriptionId))}
                  primero={i === 0}
                  d={d}
                  alAbrir={(setIndex) => setAbierta({ prescriptionId: ej.prescriptionId, setIndex })}
                />
              ))}
              {estado.forma !== 'SET' ? (
                <Seccion>{resumenDeLaSesion(`${T.resumenDeLaSesion} (opcional)`)}</Seccion>
              ) : estado.sinDatosAntes ? (
                <Plegable titulo={T.prefieroContarlo} icono="texto">
                  {resumenDeLaSesion(T.contaComoFue)}
                </Plegable>
              ) : null}
            </>
          )
        }
        segunda={
          <>
            <Seccion titulo={T.comoResulto}>
              <Opciones nombre={T.comoResulto} opciones={CONDICIONES} valor={estado.condicion} alElegir={(condicion) => hacer({ tipo: 'condicion', condicion })} />
              <Campo etiqueta={T.comentario} value={estado.comentario} multiline maxLength={1000} onChangeText={(texto) => hacer({ tipo: 'comentario', texto })} />
            </Seccion>
            <Seccion titulo={T.queCambia}>
              {d.cambios.length === 0 ? (
                <Texto clase="nota" color="tenue">
                  {T.sinCambiosTodavia}
                </Texto>
              ) : (
                <View style={estilos.cambios}>
                  {d.cambios.map((c, i) => (
                    <Texto key={i} clase="lectura">
                      {c}
                    </Texto>
                  ))}
                </View>
              )}
            </Seccion>
            <Seccion titulo={T.porQue}>
              <ElMotivo d={d} />
            </Seccion>
          </>
        }
      />
      {ejercicio && fila ? <LaSerie key={claveDeFila(ejercicio.prescriptionId, fila.setIndex)} ej={ejercicio} f={fila} p={prescripcion(ejercicio.prescriptionId)} d={d} alCerrar={() => setAbierta(null)} /> : null}
      <Hoja
        visible={pideElMotivo}
        titulo={T.porQue}
        alCerrar={() => setPideElMotivo(false)}
        pie={
          <Boton
            texto={T.registrar}
            tipo="principal"
            alto="grande"
            icono="corregido"
            deshabilitado={sinMotivo}
            alTocar={() => {
              setPideElMotivo(false);
              d.registrar();
            }}
          />
        }
      >
        <ElMotivo d={d} />
      </Hoja>
    </View>
  );
}

function ElMotivo({ d }: { readonly d: CorreccionAbierta }) {
  const { estado, hacer } = d;
  return (
    <>
      <Opciones nombre={T.porQue} opciones={MOTIVOS.map((m) => ({ valor: m, texto: T.motivos[m] }))} valor={estado.motivo} alElegir={(motivo) => hacer({ tipo: 'motivo', motivo })} />
      {estado.motivo === 'otro' ? <Campo etiqueta={T.otroMotivo} value={estado.otroMotivo} maxLength={1000} onChangeText={(texto) => hacer({ tipo: 'otro-motivo', texto })} /> : null}
      <Texto clase="nota" color="tenue">
        {T.nota}
      </Texto>
    </>
  );
}

function Opciones<V extends string>({ nombre, opciones, valor, alElegir }: { readonly nombre: string; readonly opciones: readonly { readonly valor: V; readonly texto: string }[]; readonly valor: V | null; readonly alElegir: (v: V) => void }) {
  return (
    <View style={estilos.opciones} accessibilityRole="radiogroup" accessibilityLabel={nombre}>
      {opciones.map((o) => (
        <Boton key={o.valor} texto={o.texto} alto="chico" elegido={o.valor === valor} alTocar={() => alElegir(o.valor)} />
      ))}
    </View>
  );
}

const rotuloDe = (ej: EjercicioEnCorreccion) => rotuloPorIndice(ej.filas.map((f) => ({ setIndex: f.setIndex, setKind: f.tipo })));

function Ejercicio({ ej, p, mediaId, primero, d, alAbrir }: { readonly ej: EjercicioEnCorreccion; readonly p: PrescripcionConObjetivos | null; readonly mediaId: string | null; readonly primero: boolean; readonly d: CorreccionAbierta; readonly alAbrir: (setIndex: number) => void }) {
  const id = ej.prescriptionId;
  const cardio = ej.cardio;
  const rotulo = rotuloDe(ej);
  // La unidad es de la carga: un ejercicio que va todo por tiempo no la tiene.
  const conCarga = !cardio && ej.resumen === null && ej.filas.some((f) => !vaPorTiempoEnLaCorreccion(f));
  const errorDelCardio = cardio ? (d.errores.get(claveDeFila(id, cardio.setIndex))?.fila ?? null) : null;
  return (
    <Seccion primera={primero}>
      <View style={estilos.ejercicio}>
        <ImagenRedonda token={d.token} mediaId={mediaId} sesionPerdida={d.sesionPerdida} diametro={52} icono="entrenamiento" />
        <View style={estilos.textos}>
          <Texto clase="nombre" accessibilityRole="header">
            {ej.nombre}
          </Texto>
          {ej.ejecutado ? <Texto clase="nota">{`${COPY_ENTRENAMIENTO.ejecutado}: ${ej.ejecutado}`}</Texto> : null}
          <Texto clase="nota" color="tenue">
            {estadoDelEjercicio(ej)}
          </Texto>
        </View>
        {conCarga ? (
          <View style={estilos.unidades} accessibilityRole="radiogroup" accessibilityLabel={`${T.unidad}: ${ej.nombre}`}>
            {(['kg', 'lb'] as const satisfies readonly Unidad[]).map((u) => (
              <Boton key={u} texto={u} alto="chico" elegido={unidadDelEjercicioEnCorreccion(ej) === u} etiqueta={u === 'kg' ? 'Kilos' : 'Libras'} alTocar={() => d.hacer({ tipo: 'unidad', prescriptionId: id, unidad: u })} />
            ))}
          </View>
        ) : null}
      </View>
      {cardio ? (
        <>
          <Texto clase="nota" color="tenue">
            {`${T.indicado}: ${cardio.indicado}`}
          </Texto>
          <Campo
            etiqueta={cardio.forma === 'resumen' ? T.resumenDelCardio : T.duracionDelCardio}
            ayuda={cardio.forma === 'resumen' ? null : T.ayudaDeLaDuracion}
            multiline={cardio.forma === 'resumen'}
            keyboardType={cardio.forma === 'resumen' ? 'default' : 'numbers-and-punctuation'}
            placeholder={cardio.forma === 'resumen' ? undefined : '32:10'}
            value={cardio.texto}
            error={errorDelCardio}
            onChangeText={(texto) => d.hacer({ tipo: 'cardio', prescriptionId: id, texto })}
          />
        </>
      ) : d.estado.forma !== 'SET' ? (
        <Campo etiqueta={`${T.resumenDelEjercicio} (opcional)`} value={ej.resumen ?? ''} multiline maxLength={1000} onChangeText={(texto) => d.hacer({ tipo: 'resumen', prescriptionId: id, texto })} />
      ) : (
        <>
          <View>
            {ej.filas.map((f) => (
              <Fila key={f.setIndex} f={f} rotulo={rotulo(f.setIndex)} ej={ej} p={p} d={d} alAbrir={() => alAbrir(f.setIndex)} />
            ))}
          </View>
          {sePuedeAgregar(ej) ? (
            <Boton
              texto={T.agregarSerie}
              etiqueta={`${T.agregarSerie} a ${ej.nombre}`}
              icono="mas"
              alto="chico"
              alTocar={() => {
                d.hacer({ tipo: 'agregar', prescriptionId: id });
                // La nueva se abre para escribirla: vacía no suma nada.
                alAbrir(Math.max(0, ...ej.filas.map((f) => f.setIndex)) + 1);
              }}
            />
          ) : null}
        </>
      )}
    </Seccion>
  );
}

/** Lo que pide el plan en esa serie, o `null` si no estaba en el plan. */
const elPlan = (f: FilaEnCorreccion, p: PrescripcionConObjetivos | null): string | null => (p && f.objetivo ? planDeLaSerie(p, f.setIndex, f.notacion ?? 'RIR') || null : null);

function Fila({ f, rotulo, ej, p, d, alAbrir }: { readonly f: FilaEnCorreccion; readonly rotulo: RotuloDeSerie; readonly ej: EjercicioEnCorreccion; readonly p: PrescripcionConObjetivos | null; readonly d: CorreccionAbierta; readonly alAbrir: () => void }) {
  const estado = estadoDeLaFila(f);
  const notacion = f.notacion ?? 'RIR';
  const { serie, errores } = serieDeLaFila(f);
  const antes = f.antes ? textoCortoDeSerie(f.antes, notacion, tiempoDeLaSerie) : null;
  const plan = elPlan(f, p);
  const queda = estado === 'quitada' ? (antes ?? '') : estado === 'vacia' ? C.sinAnotar : serie ? textoCortoDeSerie(serie, notacion, tiempoDeLaSerie) : C.sinAnotar;
  const marca =
    estado === 'cambiada' && antes
      ? T.antes(antes).toLowerCase()
      : estado === 'quitada'
        ? 'se quita'
        : estado === 'sumada'
          ? filaComoElPlan(f)
            ? T.comoElPlan.toLowerCase()
            : T.nueva.toLowerCase()
          : estado === 'vacia'
            ? plan && `plan: ${plan}`
            : filaComoElPlan(f)
              ? T.comoElPlan.toLowerCase()
              : null;
  const tocar = () => {
    const r = alTocarLaCasilla(f);
    if ('errores' in r) {
      d.noSePudoTildar(ej.prescriptionId, f.setIndex, r.errores);
      return alAbrir();
    }
    d.hacer({ tipo: r.accion, prescriptionId: ej.prescriptionId, setIndex: f.setIndex });
  };
  return (
    <FilaDeSerie
      nombre={rotulo.largo}
      ejercicio={ej.nombre}
      queda={queda}
      marca={marca || null}
      error={enUnaFrase(d.errores.get(claveDeFila(ej.prescriptionId, f.setIndex)), f) ?? (estado === 'cambiada' || estado === 'sumada' ? enUnaFrase(errores, f) : null)}
      marcada={filaTildada(f)}
      pista={pistaDeLaCasilla(f)}
      tachada={estado === 'quitada'}
      alMarcar={tocar}
      alAbrir={alAbrir}
    />
  );
}

/** Una serie, para corregirla: qué decía, los números y quitarla. */
function LaSerie({ ej, f, p, d, alCerrar }: { readonly ej: EjercicioEnCorreccion; readonly f: FilaEnCorreccion; readonly p: PrescripcionConObjetivos | null; readonly d: CorreccionAbierta; readonly alCerrar: () => void }) {
  const [revisar, setRevisar] = useState(false);
  const rotulo = rotuloDe(ej)(f.setIndex);
  const notacion = f.notacion ?? 'RIR';
  const donde = { prescriptionId: ej.prescriptionId, setIndex: f.setIndex };
  const estado = estadoDeLaFila(f);
  const { serie, errores } = serieDeLaFila(f);
  const plan = elPlan(f, p);
  const antes = f.antes ? textoCortoDeSerie(f.antes, notacion, tiempoDeLaSerie) : null;
  const deLaPantalla = d.errores.get(claveDeFila(ej.prescriptionId, f.setIndex));
  const porTiempo = vaPorTiempoEnLaCorreccion(f);
  const quitada = estado === 'quitada';
  return (
    <Hoja
      visible
      titulo={`${rotulo.largo} · ${ej.nombre}`}
      nota={T.nota}
      alCerrar={alCerrar}
      pie={
        <View style={estilos.pie}>
          {quitada ? (
            <Boton texto={T.deshacer} icono="deshacer" alTocar={() => d.hacer({ tipo: 'deshacer', ...donde })} style={estilos.parejo} />
          ) : estado === 'vacia' ? null : (
            <Boton
              texto={f.origen === 'registrada' ? C.quitar : C.noSumar}
              alTocar={() => {
                d.hacer({ tipo: 'quitar', ...donde });
                alCerrar();
              }}
              style={estilos.parejo}
            />
          )}
          <Boton texto={C.listo} tipo="principal" alTocar={() => (errores && !quitada ? setRevisar(true) : alCerrar())} style={estilos.parejo} />
        </View>
      }
    >
      {quitada ? (
        <Texto clase="lectura">{`Se quita${antes ? `: ${antes}` : ''}. Si fue sin querer, tocá «${T.deshacer}».`}</Texto>
      ) : (
        <>
          {plan ? (
            <Texto clase="nota" color="tenue">
              {`El plan: ${plan}`}
            </Texto>
          ) : null}
          <EditorDeSerie
            fila={filaDeLaCorreccion(f, rotulo.numero)}
            nombre={rotulo.largo}
            ejercicio={{ exerciseName: ej.ejecutado ?? ej.nombre, loadBasis: p?.loadBasis ?? null, repetitionBasis: p?.repetitionBasis ?? null }}
            escrita={f.escrita}
            unidad={f.unidad}
            notacion={notacion}
            conEsfuerzo={!f.sinEsfuerzo && f.tipo !== 'WARM_UP'}
            tiempo={porTiempo ? { valor: tiempoEscrito(f.escrita, f.antes), delPlan: p && f.origen === 'planificada' ? tiempoPedido(p, f.setIndex) : '' } : null}
            errores={deLaPantalla ?? (revisar ? (errores ?? undefined) : undefined)}
            alEscribir={(campo, texto) => d.hacer({ tipo: 'escribir', ...donde, campo, texto })}
          />
          {estado === 'cambiada' && serie && antes ? (
            <Texto clase="lectura" accessibilityLiveRegion="polite">
              {`De ${antes} a `}
              <Texto clase="nombre">{textoCortoDeSerie(serie, notacion, tiempoDeLaSerie)}</Texto>.
            </Texto>
          ) : null}
        </>
      )}
    </Hoja>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.grande },
  cabeza: { gap: ESPACIO.minimo },
  cambios: { gap: ESPACIO.chico },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  ejercicio: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: ESPACIO.medio },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0, gap: 1 },
  unidades: { flexDirection: 'row', gap: ESPACIO.minimo },
  pie: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
}));
