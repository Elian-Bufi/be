/**
 * Lo respondido, en palabras y por tema: la misma lista para repasar antes de enviar, para corregir lo ya enviado, para
 * revisar lo que cargó un profesional y para «Mis hábitos». Cada respuesta se toca y se cambia en su hoja, sin recorrer de
 * nuevo el formulario.
 *
 * - Lo que cambió dice qué decía antes, al lado de lo que dice ahora.
 * - Lo que no se respondió se junta al final de cada tema, plegado: no es una falta. Lo obligatorio que falta queda a la
 *   vista, en su lugar.
 */
import { camposEnOrden, COPY_FORMULARIOS_V2 as V } from '@be/domain';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { accesibilidadDelDesplegable } from '../../desplegable';
import { tieneAlgo, valorDe } from '../../formulario-v2';
import { Boton } from '../boton';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { deDondeSale, erroresDeLaPregunta, type LineaParaTocar, type ParteParaTocar } from './recorrido';
import { LaPregunta, type FormularioEnCurso } from './la-pregunta';
import { usePasarSolo } from './pasar-solo';

export function ListaDeRespuestas({
  partes,
  conTitulos = true,
  decia = 'Antes',
  alTocar,
}: {
  readonly partes: readonly ParteParaTocar[];
  readonly conTitulos?: boolean;
  /** Quién decía lo de antes: «Antes», «Julieta había cargado». */
  readonly decia?: string;
  /** Sin esto, solo se lee. */
  readonly alTocar?: (fieldCode: string) => void;
}) {
  return (
    <View style={estilos.partes}>
      {partes.map((p, i) => (
        <Seccion key={p.sectionCode} titulo={conTitulos ? p.titulo : undefined} primera={i === 0} style={estilos.parte}>
          <UnTema p={p} decia={decia} alTocar={alTocar} />
        </Seccion>
      ))}
    </View>
  );
}

function UnTema({ p, decia, alTocar }: { readonly p: ParteParaTocar; readonly decia: string; readonly alTocar?: (fieldCode: string) => void }) {
  const [abiertas, setAbiertas] = useState(false);
  const aLaVista = p.lineas.filter((l) => l.valor !== null || l.cambio || l.obligatoria);
  const sinResponder = p.lineas.filter((l) => !aLaVista.includes(l));
  const cuantas = sinResponder.length === 1 ? '1 sin responder' : `${sinResponder.length} sin responder`;
  // Con todo sin responder no hay nada que plegar: se ven.
  const abre = abiertas || aLaVista.length === 0;
  const linea = (l: LineaParaTocar) => ({ clave: l.fieldCode, dibujo: <Linea l={l} decia={decia} alTocar={alTocar} /> });
  const pliegue = (
<Pressable {...accesibilidadDelDesplegable(abiertas, `${cuantas} en «${p.titulo}»`)} onPress={() => setAbiertas((a) => !a)} style={({ pressed }) => [estilos.linea, estilos.pliegue, pressed && estilos.apretada]}>
      <Texto clase="nota" color="tenue" style={estilos.crece}>
        {cuantas}
      </Texto>
      <Icono nombre={abiertas ? 'arriba' : 'abajo'} tamano={18} color="tenue" />
        </Pressable>
  );
  const filas = [...aLaVista.map(linea), ...(sinResponder.length > 0 && aLaVista.length > 0 ? [{ clave: 'pliegue', dibujo: pliegue }] : []), ...(abre ? sinResponder.map(linea) : [])];
  // La línea va entre dos respuestas: la última no la lleva, que abajo sigue otro tema con la suya.
  return (
    <View>
      {filas.map((x, i) => (
        <View key={x.clave} style={i > 0 && estilos.separada}>
          {x.dibujo}
        </View>
      ))}
    </View>
  );
}

function Linea({ l, decia, alTocar }: { readonly l: LineaParaTocar; readonly decia: string; readonly alTocar?: (fieldCode: string) => void }) {
  const falta = l.valor === null && l.obligatoria;
  const dice = l.valor ?? (falta ? V.obligatoriaSinResponder : V.sinResponder);
  const antes = l.cambio ? `${decia}: ${l.antes ?? V.sinResponder.toLocaleLowerCase('es-AR')}` : null;
  const adentro = (
    <>
      <View style={estilos.textos}>
        <Texto clase="nota" color="tenue">
          {l.etiqueta}
        </Texto>
        {l.valor === null ? (
          <View style={estilos.falta}>
            <Texto clase="nota" color="tenue">
              {dice}
            </Texto>
          </View>
        ) : (
          (l.renglones ?? [{ titulo: dice, detalle: null }]).map((x, i) => (
            <View key={i} style={i > 0 && x.detalle !== null && estilos.otroRenglon}>
              <Texto clase="nombre">{x.titulo}</Texto>
              {x.detalle ? (
                <Texto clase="nota" color="tenue">
                  {x.detalle}
                </Texto>
              ) : null}
            </View>
          ))
        )}
        {antes ? (
          <Texto clase="nota" color="tenue">
            {antes}
          </Texto>
        ) : null}
      </View>
      {alTocar ? <Icono nombre="derecha" tamano={18} color="tenue" /> : null}
    </>
  );
  if (!alTocar)
    return (
      <View style={estilos.linea} accessible accessibilityLabel={[`${l.etiqueta} ${dice}`, antes].filter(Boolean).join('. ')}>
        {adentro}
      </View>
    );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[`${l.etiqueta} ${dice}`, antes].filter(Boolean).join('. ')} accessibilityHint={l.valor === null ? 'Responder' : V.cambiarParte} onPress={() => alTocar(l.fieldCode)} style={({ pressed }) => [estilos.linea, pressed && estilos.apretada]}>
      {adentro}
    </Pressable>
  );
}

/** Una respuesta, en su hoja: se cambia y se cierra con «Listo». Cambia el borrador en el momento; nada se envía desde acá. */
export function HojaDeLaPregunta({
  f,
  codigo,
  alCerrar,
  alSeguir,
  lugar,
  restaurar,
  textoDeRestaurar,
}: {
  readonly f: FormularioEnCurso;
  readonly codigo: string | null;
  readonly alCerrar: () => void;
  /** Hay otra para responder después de esta: el botón pasa a esa en vez de cerrar. */
  readonly alSeguir?: () => void;
  /** «2 de 5»: cuál es de las que se están respondiendo seguidas. */
  readonly lugar?: string;
  /** Vuelve a lo que había, si esta respuesta cambió. */
  readonly restaurar?: (fieldCode: string) => void;
  readonly textoDeRestaurar?: string;
}) {
  // Al cerrarse, la hoja baja con lo que tenía: el último campo sigue hasta que se abra otro.
  const ultimo = useRef<string | null>(null);
  if (codigo) ultimo.current = codigo;
  const campo = ultimo.current ? camposEnOrden(f.secciones).find((c) => c.fieldCode === ultimo.current) : undefined;
  const pasar = (despues: () => void) => {
    const malos = campo ? erroresDeLaPregunta(f.secciones, f.solicitud, f.borrador, campo.fieldCode) : {};
    if (Object.keys(malos).length > 0) return f.ponerErrores(malos);
    despues();
  };
  const respondida = campo !== undefined && tieneAlgo(valorDe(f.borrador, campo));
  const seguir = useRef(() => undefined as void);
  seguir.current = () => pasar(alSeguir ?? alCerrar);
  // Respondiendo varias seguidas, elegir alcanza, como en la pantalla de a una.
  const { alCompletar, soltar } = usePasarSolo(useCallback(() => seguir.current(), []));
  const sale = campo ? deDondeSale(f.secciones, f.respuestas, campo) : null;
  return (
    <Hoja visible={codigo !== null && campo !== undefined} titulo={campo?.label ?? ''} nota={[lugar, sale].filter(Boolean).join(' · ') || undefined} alCerrar={() => {
        soltar();
        pasar(alCerrar);
      }} pie={<Boton texto={!alSeguir ? 'Listo' : respondida ? 'Seguir' : 'Saltar'} tipo={lugar && !respondida ? 'secundario' : 'principal'} alto="grande" alTocar={() => {
            soltar();
            seguir.current();
          }} />}>
      {campo ? (
        <>
          <LaPregunta key={campo.fieldCode} campo={campo} f={f} alCompletar={lugar ? alCompletar : undefined} />
          {restaurar && textoDeRestaurar ? <Boton texto={textoDeRestaurar} icono="deshacer" alTocar={() => restaurar(campo.fieldCode)} /> : null}
        </>
      ) : null}
    </Hoja>
  );
}

const estilos = estilosPorTema((C) => ({
  otroRenglon: { marginTop: ESPACIO.chico },
  partes: { gap: ESPACIO.grande },
  parte: { gap: ESPACIO.chico },
  crece: { flex: 1 },
  linea: { minHeight: Math.max(TOQUE, 56), flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.medio },
  separada: { borderTopWidth: 1, borderTopColor: C.suave },
  pliegue: { minHeight: TOQUE, paddingVertical: ESPACIO.chico },
  textos: { flex: 1, gap: 3 },
  // Lo que falta, punteado.
  falta: { alignSelf: 'flex-start', maxWidth: '100%', paddingHorizontal: ESPACIO.medio, paddingVertical: 3, borderRadius: RADIO.pildora, borderWidth: 1, borderStyle: 'dashed', borderColor: C.bordeBoton },
  apretada: { opacity: 0.6 },
}));
