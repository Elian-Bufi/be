/**
 * Aprender: las palabras de BE y los temas de comida, movimiento y salud, que se entienden tocando un dibujo.
 *
 * - **Lo que se mira va en la ruta**, así «volver» lo conserva. El que sigue ocupa el lugar del que se leyó: volver
 *   lleva a la lista.
 * - **Cuánto se cuenta se elige una vez** y vale para todos los dibujos.
 * - **Todavía no los revisó nadie del área, y se dice en cada uno.** Los que piden que alguien los lea antes no están.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';
import type { Ir } from '../../navegacion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton, type ConPuntero } from '../boton';
import { Campo } from '../campo';
import { Verificando } from '../inicio/bloques';
import { Plegable } from '../plegable';
import { TiraDePestanas } from '../pestanas';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { Dibujo, Glifo, Portada, traerElIndice, traerElMotor, traerElTema, UnEjemplo, type Motor } from './dibujo';
import { elegirHondura, useHondura } from './hondura';
import { CERTEZA, elQueSigue, enTramos, estaEnLaLista, HONDURAS, losQueVan, NOMBRE_DE_LA_HONDURA, RESPUESTA, sinAsteriscos, type Certeza, type DatosDelDibujo, type EnLaLista, type Indice, type Leccion, type ParteDeLaLeccion } from './lectura';

const SIN_REVISAR = 'Todavía no lo revisó nadie del área. Si algo te hace dudar, preguntale a tu profesional.';

/** Algo que se trae una vez, con su falla y cómo volver a pedirlo. */
function useTraido<T>(traer: () => Promise<T>): { readonly valor: T | null; readonly fallo: boolean; readonly reintentar: () => void } {
  const [estado, setEstado] = useState<{ readonly de: unknown; readonly valor: T | null; readonly fallo: boolean }>({ de: null, valor: null, fallo: false });
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let sigue = true;
    setEstado({ de: traer, valor: null, fallo: false });
    traer().then(
      (valor) => {
        if (sigue) setEstado({ de: traer, valor, fallo: false });
      },
      () => {
        if (sigue) setEstado({ de: traer, valor: null, fallo: true });
      },
    );
    return () => {
      sigue = false;
    };
  }, [traer, vez]);
  const deAhora = estado.de === traer;
  return { valor: deAhora ? estado.valor : null, fallo: deAhora && estado.fallo, reintentar: useCallback(() => setVez((v) => v + 1), []) };
}
const TODO = () => Promise.all([traerElMotor(), traerElIndice()]);

export function PantallaDeAprenderNueva({ tema, leccion, ir }: { readonly tema?: string; readonly leccion?: string; readonly ir: Ir }) {
  useTituloFijo('Aprender', true);
  const { valor, fallo, reintentar } = useTraido(TODO);
  if (fallo) return <NoLlego texto="No pudimos traer los temas." reintentar={reintentar} />;
  if (!valor) return <Verificando />;
  const [motor, indice] = valor;
  const laLeccion = motor.lecciones.find((l) => l.id === leccion);
  if (laLeccion) return <UnaLeccion key={laLeccion.id} motor={motor} leccion={laLeccion} ir={ir} />;
  if (tema && estaEnLaLista(indice, tema)) return <UnTema key={tema} motor={motor} indice={indice} id={tema} ir={ir} />;
  return <LaLista motor={motor} indice={indice} ir={ir} noEsta={Boolean(tema ?? leccion)} />;
}

const NoLlego = ({ texto, reintentar }: { readonly texto: string; readonly reintentar: () => void }) => (
  <Aviso titulo={texto} texto="Puede ser la conexión." icono="aviso">
    <Boton texto="Reintentar" alto="chico" alTocar={reintentar} />
  </Aviso>
);

// ─── La lista ───────────────────────────────────────────────────────────────────────────────────

/** La lección larga va última y tiene su nombre. */
const esLaLarga = (motor: Motor, l: Leccion): boolean => l === motor.lecciones.at(-1);
const nombreDe = (motor: Motor, l: Leccion): string => (esLaLarga(motor, l) ? 'El viaje de un bocado' : l.n);
const portadaDe = (motor: Motor, l: Leccion): string => (esLaLarga(motor, l) ? 'bocado' : l.id);

function LaLista({ motor, indice, ir, noEsta }: { readonly motor: Motor; readonly indice: Indice; readonly ir: Ir; readonly noEsta: boolean }) {
  const compu = useEsCompu();
  const [bloque, setBloque] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const van = losQueVan(indice, bloque, texto);
  return (
    <View style={estilos.pantalla}>
      {noEsta ? <Aviso titulo="Ese tema no está." texto="Estos son los que hay." icono="aviso" /> : null}
      <Texto color="tenue">Casi todo se entiende tocando un dibujo. {SIN_REVISAR}</Texto>
      <Seccion titulo="Para usar BE" primera>
        <View style={compu ? estilos.grilla : estilos.pila}>
          {motor.lecciones.map((l) => (
            <Tarjeta key={l.id} alTocar={() => ir({ nombre: 'aprender', leccion: l.id })} style={compu ? estilos.deTres : undefined}>
              <View style={estilos.lamina}>
                <Portada motor={motor} cual={portadaDe(motor, l)} alto={88} chica />
              </View>
              <View style={estilos.textos}>
                <Texto clase="nombre">{nombreDe(motor, l)}</Texto>
                <Texto clase="nota" color="tenue">
                  {esLaLarga(motor, l) ? 'Qué pasa con lo que comés, de la boca a la salida.' : l.corta}
                </Texto>
              </View>
            </Tarjeta>
          ))}
        </View>
      </Seccion>
      <Seccion titulo="Los temas">
        <Campo etiqueta="Buscar un tema" conEtiqueta={false} placeholder="Buscar un tema" value={texto} onChangeText={setTexto} />
        <View style={estilos.pastillas} accessibilityRole="radiogroup" accessibilityLabel="De qué">
          <Boton texto="Todos" alto="chico" elegido={bloque === null} alTocar={() => setBloque(null)} />
          {indice.bloques.map((b) => (
            <Boton key={b.id} texto={b.n.split(',')[0]!} etiqueta={b.n} alto="chico" elegido={bloque === b.id} alTocar={() => setBloque(b.id)} />
          ))}
        </View>
        {van.length === 0 ? <Texto color="tenue">No hay ningún tema con esas palabras.</Texto> : null}
      </Seccion>
      {van.map((b) => (
        <Seccion key={b.id} titulo={b.n}>
          <View style={compu ? estilos.grilla : estilos.pila}>
            {b.temas.map((t) => (
              <Tarjeta key={t.id} alTocar={() => ir({ nombre: 'aprender', tema: t.id })} style={compu ? estilos.deTres : undefined}>
                <DelTema tema={t} />
              </Tarjeta>
            ))}
          </View>
        </Seccion>
      ))}
    </View>
  );
}

const DelTema = ({ tema: t }: { readonly tema: EnLaLista }) => (
  <View style={estilos.textos}>
    <Texto clase="nota" color="tenue">
      {t.n}
    </Texto>
    <Texto clase="nombre">{sinAsteriscos(t.pregunta)}</Texto>
    <Sello certeza={t.certeza} />
  </View>
);

function Tarjeta({ alTocar, style, children }: { readonly alTocar: () => void; readonly style?: object; readonly children: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" onPress={alTocar} style={({ pressed, hovered }: ConPuntero) => [estilos.tarjeta, hovered && estilos.encima, pressed && estilos.apretada, style]}>
      {children}
    </Pressable>
  );
}

/** Lleno, cortado o punteado: lo mismo que dice el trazo de los dibujos. */
const Sello = ({ certeza, entero = false }: { readonly certeza: Certeza; readonly entero?: boolean }) => (
  <View style={estilos.sello}>
    <View style={[estilos.redondel, certeza === 'estudio' && estilos.cortado, certeza === 'flojo' && estilos.punteado]} />
    <Texto clase="nota" color="tenue" style={estilos.delSello}>
      {entero ? `${CERTEZA[certeza].nombre}. ${CERTEZA[certeza].dice}` : CERTEZA[certeza].nombre}
    </Texto>
  </View>
);

// ─── Una lección o un tema ──────────────────────────────────────────────────────────────────────

function Pregunta({ texto }: { readonly texto: string }) {
  return (
    <Texto clase="frase" accessibilityRole="header">
      {enTramos(texto).map((t, i) =>
        t.destacado ? (
          <Texto key={i} clase="realce" color="enlace">
            {t.texto}
          </Texto>
        ) : (
          t.texto
        ),
      )}
    </Texto>
  );
}

const Cuanto = () => <TiraDePestanas etiqueta="Cuánto querés saber" opciones={HONDURAS.map((h) => ({ valor: h, texto: NOMBRE_DE_LA_HONDURA[h] }))} valor={useHondura()} alElegir={elegirHondura} />;
const useNivel = (): number => HONDURAS.indexOf(useHondura()) + 1;

function UnaLeccion({ motor, leccion, ir }: { readonly motor: Motor; readonly leccion: Leccion; readonly ir: Ir }) {
  const compu = useEsCompu();
  const nivel = useNivel();
  const sigue = motor.lecciones[motor.lecciones.indexOf(leccion) + 1];
  return (
    <View style={estilos.lectura}>
      <Pregunta texto={leccion.titulo} />
      <Texto color="tenue">{leccion.baja}</Texto>
      <SinRevisar />
      <Portada motor={motor} cual={portadaDe(motor, leccion)} alto={compu ? 320 : 240} />
      <Cuanto />
      {leccion.partes.map((p, i) => (
        <Seccion key={p.n}>
          <DibujoDeLaParte motor={motor} parte={p} numero={i + 1} nivel={nivel} />
          {p.ej ? <UnEjemplo motor={motor} ejemplo={p.ej} nivel={nivel} /> : null}
        </Seccion>
      ))}
      <Seccion titulo="Para llevarte">
        {leccion.llevate.map(([g, t]) => (
          <View key={t} style={estilos.llevate}>
            <View style={estilos.glifo}>
              <Glifo motor={motor} cual={g} />
            </View>
            <Texto style={estilos.textos}>{t}</Texto>
          </View>
        ))}
      </Seccion>
      <CuandoConsultar texto={leccion.cuidado} />
      {sigue ? <Boton texto={`Seguir con «${nombreDe(motor, sigue)}»`} tipo="principal" alTocar={() => ir({ nombre: 'aprender', leccion: sigue.id }, 'reemplazar')} /> : null}
    </View>
  );
}

/** El dibujo de una parte es propio, o el de un tema, que se trae. */
function DibujoDeLaParte({ motor, parte, numero, nivel }: { readonly motor: Motor; readonly parte: ParteDeLaLeccion; readonly numero: number; readonly nivel: number }) {
  const paso = { k: numero, n: parte.n, abre: parte.abre };
  if (!('delTemario' in parte.dato)) return <Dibujo motor={motor} datos={parte.dato} nivel={nivel} paso={paso} />;
  return <DibujoDeUnTema motor={motor} de={parte.dato.delTemario} nivel={nivel} paso={paso} />;
}
function DibujoDeUnTema({ motor, de: [tema, cual], nivel, paso }: { readonly motor: Motor; readonly de: readonly [string, number]; readonly nivel: number; readonly paso: { readonly k: number; readonly n: string; readonly abre: string } }) {
  const traer = useCallback((): Promise<DatosDelDibujo> => traerElTema(tema).then((t) => t.partes[cual]?.datos ?? Promise.reject<never>(new Error('sin dibujo'))), [tema, cual]);
  const { valor, fallo, reintentar } = useTraido(traer);
  if (fallo) return <NoLlego texto={`El dibujo de «${paso.n}» no llegó.`} reintentar={reintentar} />;
  return valor ? <Dibujo motor={motor} datos={valor} nivel={nivel} paso={paso} /> : <Verificando />;
}

function UnTema({ motor, indice, id, ir }: { readonly motor: Motor; readonly indice: Indice; readonly id: string; readonly ir: Ir }) {
  const nivel = useNivel();
  const { valor: tema, fallo, reintentar } = useTraido(useCallback(() => traerElTema(id), [id]));
  const sigue = elQueSigue(indice, id);
  if (fallo) return <NoLlego texto="No pudimos traer este tema." reintentar={reintentar} />;
  if (!tema) return <Verificando />;
  return (
    <View style={estilos.lectura}>
      <Texto clase="nota" color="tenue">
        {tema.n}
      </Texto>
      <Pregunta texto={tema.pregunta} />
      <Texto>{tema.idea}</Texto>
      <Sello certeza={tema.certeza} entero />
      <SinRevisar />
      <Cuanto />
      {tema.partes.map((p) => (
        <Seccion key={p.n} titulo={p.n}>
          <Texto color="tenue">{p.idea}</Texto>
          {p.datos ? <Dibujo motor={motor} datos={p.datos} nivel={nivel} /> : null}
        </Seccion>
      ))}
      {tema.ejemplos.map((e) => (
        <Seccion key={e.n}>
          <UnEjemplo motor={motor} ejemplo={e} nivel={nivel} />
        </Seccion>
      ))}
      {tema.dicen.length > 0 ? (
        <Seccion titulo="Dicen que">
          {tema.dicen.map((d) => (
            <View key={d.frase} style={estilos.dicen}>
              <Texto clase="nombre">«{d.frase}»</Texto>
              <Texto color="tenue">
                <Texto clase="nombre">{RESPUESTA[d.respuesta]}.</Texto> {d.por}
              </Texto>
            </View>
          ))}
        </Seccion>
      ) : null}
      {tema.cuidado ? <CuandoConsultar texto={tema.cuidado} /> : null}
      <Plegable titulo="De dónde sale y qué falta comprobar">
        {tema.falta ? <Texto>{tema.falta}</Texto> : null}
        {tema.fuentes.map((f) => (
          <LaFuente key={`${f.t}${f.url ?? ''}`} nombre={f.t} url={f.url} dice={f.dice} />
        ))}
      </Plegable>
      {sigue ? <Boton texto={`Seguir con «${sigue.n}»`} tipo="principal" alTocar={() => ir({ nombre: 'aprender', tema: sigue.id }, 'reemplazar')} /> : null}
    </View>
  );
}

const SinRevisar = () => (
  <View style={estilos.sinRevisar}>
    <Texto clase="nota" color="tenue">
      {SIN_REVISAR}
    </Texto>
  </View>
);
const CuandoConsultar = ({ texto }: { readonly texto: string }) => (
  <Seccion titulo="Cuándo consultar">
    <Texto>{texto}</Texto>
  </Seccion>
);
function LaFuente({ nombre, url, dice }: { readonly nombre: string; readonly url?: string; readonly dice?: string }) {
  return (
    <View style={estilos.fuente}>
      <Texto clase="notaFuerte">{nombre}</Texto>
      {dice ? (
        <Texto clase="nota" color="tenue">
          {dice}
        </Texto>
      ) : null}
      {url ? <Boton texto="Abrir el estudio" etiqueta={`Abrir ${nombre}`} alto="chico" alTocar={() => void Linking.openURL(url).catch(() => undefined)} style={estilos.suelto} /> : null}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  // Se lee en un renglón que no se pierde; los dibujos entran en ese ancho.
  lectura: { gap: ESPACIO.normal, width: '100%', maxWidth: 760 },
  pila: { gap: ESPACIO.chico },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.medio },
  deTres: { width: '32%' },
  tarjeta: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  encima: { borderColor: C.lineaFuerte },
  apretada: { opacity: 0.7 },
  lamina: { width: 88 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  pastillas: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  sello: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, marginTop: ESPACIO.minimo },
  delSello: { flexShrink: 1 },
  redondel: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: C.tinta },
  cortado: { borderStyle: 'dashed' },
  punteado: { borderStyle: 'dotted' },
  sinRevisar: { paddingHorizontal: ESPACIO.medio, paddingVertical: ESPACIO.chico, borderRadius: RADIO.control, borderWidth: 1, borderColor: C.linea },
  llevate: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  glifo: { width: 48 },
  dicen: { gap: ESPACIO.minimo },
  fuente: { gap: ESPACIO.minimo },
  suelto: { alignSelf: 'flex-start' },
}));
