/**
 * «Antes de finalizar»: cómo resultó la sesión, lo que falta resolver y lo que quedó registrado. El botón de finalizar está
 * en el pie, donde estuvo toda la sesión, con lo que falta dicho arriba. Sin porcentajes ni festejos: cuántas series se
 * registraron, y de cuáles no hay dato.
 */
import { COPY_ENTRENAMIENTO, COPY_ENTRENAMIENTO_POR_SERIE } from '@be/domain';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { TEXTOS_DEL_CIERRE } from '../../cierre-de-la-sesion';
import type { CierreParaDibujar } from '../../dibujo-de-la-sesion';
import { estadoParaElLector } from '../../para-el-lector';
import { fechaCivil } from '../../formato';
import { TEXTOS_DE_LA_SESION } from '../../textos-de-la-sesion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { COMPU } from '../compu';
import { Campo } from '../campo';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Aviso, Seccion } from '../tarjeta';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { EstadoDelRegistro, MedicionAbierta } from './envio';
import { cuentaDelCierre, type EstadoDelArco } from './escena';
import { usePonerEnElMarco } from './marco-de-la-sesion';

export function CierreDeLaSesion(c: CierreParaDibujar) {
  const C = TEXTOS_DEL_CIERRE;
  const t = TEXTOS_DE_LA_SESION;
  const e = COPY_ENTRENAMIENTO_POR_SERIE;
  const [tiempos, setTiempos] = useState(false);
  useTituloFijo(c.sesion.label, true);
  const registradas = c.resumen.reduce((n, r) => n + r.registradas, 0);
  const total = c.resumen.reduce((n, r) => n + r.registradas + r.sinRegistrar.length, 0);
  usePonerEnElMarco(
    {
      pie: {
        tramos: c.resumen.flatMap((r) => [...Array.from({ length: r.registradas }, (): EstadoDelArco => 'hecha'), ...r.sinRegistrar.map((): EstadoDelArco => 'falta')]),
        cuenta: `${registradas} de ${total} ${total === 1 ? 'serie registrada' : 'series registradas'}`,
        boton: { texto: e.finalizarEntrenamiento },
        nota: c.motivoParaNo,
        ocupado: c.ocupado,
        deshabilitado: c.motivoParaNo !== null,
      },
      mando: { tiempo: null, paraLeer: '', pausada: false, conTerminar: false },
    },
    { principal: c.hacer.finalizar, pausa: () => undefined, terminar: () => undefined },
  );
  const compu = useEsCompu();
  const conDesvio = c.condicion === 'COMPLETED_WITH_DEVIATION';
  const motivo = <Campo etiqueta={COPY_ENTRENAMIENTO.motivoOpcional} ayuda={COPY_ENTRENAMIENTO.ayudaDelMotivo} value={c.motivo} onChangeText={c.hacer.escribirMotivo} multiline maxLength={500} />;
  const laDecision = (
    <>
      <View style={estilos.cabeza}>
        <Texto clase="pantalla" accessibilityRole="header">
          ¿Cómo salió?
        </Texto>
        <Texto clase="nota" color="tenue">
          {[c.semana, fechaCivil(c.fecha), c.resultado].filter(Boolean).join(' · ')}
        </Texto>
        {c.abierta ? (
          <Texto clase="nota" color="tenue">
            {c.abierta}
          </Texto>
        ) : null}
      </View>

      {c.medicion ? <MedicionAbierta medicion={c.medicion} /> : null}
      {c.escritas.length > 0 ? (
        <Aviso titulo={t.escritasTitulo} texto={[...c.escritas.map((x) => t.escritasDe(x.nombre, x.series, x.conCalentamiento)), t.escritasPregunta].join(' ')} icono="borrador" senal>
          <Boton texto={t.registrarlas} alTocar={c.hacer.registrarEscritas} ocupado={c.ocupado} />
          <Boton texto={t.descartarLoEscrito} tipo="peligro" alTocar={c.hacer.descartarEscritas} deshabilitado={c.ocupado} />
        </Aviso>
      ) : null}

      <View style={estilos.opciones} accessibilityRole="radiogroup" accessibilityLabel={C.comoResulto}>
        {(
          [
            ['COMPLETED', C.realizada, 'Salió como estaba en el plan.'],
            ['COMPLETED_WITH_DEVIATION', C.conDesvio, 'Cambiaste algo o faltó una parte.'],
          ] as const
        ).map(([valor, texto, detalle]) => {
          const elegida = c.condicion === valor;
          return (
            <Pressable
              key={valor}
              accessibilityRole="radio"
              accessibilityLabel={`${texto}. ${detalle}`}
              {...estadoParaElLector({ checked: elegida })}
              onPress={() => c.hacer.elegir(valor)}
              style={({ pressed }) => [estilos.opcion, elegida && estilos.elegida, pressed && estilos.apretada]}
            >
              <View style={[estilos.marca, elegida && estilos.marcaElegida]}>{elegida ? <View style={estilos.punto} /> : null}</View>
              <View style={estilos.textos}>
                <Texto clase="nombre">{texto}</Texto>
                <Texto clase="nota" color="tenue">
                  {detalle}
                </Texto>
              </View>
            </Pressable>
          );
        })}
        {c.sugerida ? (
          <Texto clase="nota" color="tenue">
            {C.porQueRealizada}
          </Texto>
        ) : null}
      </View>
      {conDesvio ? motivo : null}
      {c.pideLaHora ? <Campo etiqueta={COPY_ENTRENAMIENTO.horaDeLaSesion} ayuda="Hora y minutos, por ejemplo 18:30." value={c.hora} onChangeText={c.hacer.escribirHora} keyboardType="numbers-and-punctuation" maxLength={5} /> : null}
      {c.horaTomada ? (
        <Texto clase="nota" color="tenue">
          {`Hora de la sesión: ${c.horaTomada}, cuando la empezaste.`}
        </Texto>
      ) : null}
      <EstadoDelRegistro envio={c.envio} soloSiHayQueHacer />
      {c.aviso ? <Aviso titulo={c.aviso.texto} icono={c.aviso.tipo === 'error' ? 'aviso' : 'info'} senal={c.aviso.tipo === 'error'} /> : null}

    </>
  );
  const loRegistrado = (
    <Seccion titulo="Lo que registraste" primera={compu}>
      <View>
        {c.resumen.map((r) => {
          const cuenta = cuentaDelCierre(r);
          return (
            <View key={r.prescriptionId} style={estilos.ejercicio} accessible accessibilityLabel={`${r.ejecutado ?? r.nombre}: ${cuenta}.`}>
              <Texto clase="nombre">{r.ejecutado ?? r.nombre}</Texto>
              {r.ejecutado ? (
                <Texto clase="nota" color="tenue">
                  {`En lugar de: ${r.nombre}`}
                </Texto>
              ) : null}
              <View style={estilos.series}>
                {Array.from({ length: r.registradas }, (_, i) => (
                  <View key={`r${i}`} style={[estilos.serie, estilos.registrada]} />
                ))}
                {r.sinRegistrar.map((n) => (
                  <View key={`s${n}`} style={estilos.serie} />
                ))}
              </View>
              <Texto clase="nota" color="tenue">
                {cuenta}
              </Texto>
            </View>
          );
        })}
      </View>
      {c.resumen.some((r) => r.sinRegistrar.length > 0) ? (
        <Texto clase="nota" color="tenue">
          {t.sinTildarNoCuentan.replace('sin tildar', 'que no marcaste')}
        </Texto>
      ) : null}
      {c.tiempos.length > 0 ? <Boton texto={tiempos ? 'Ocultar los tiempos' : 'Ver los tiempos'} icono="reloj" alTocar={() => setTiempos((v) => !v)} /> : null}
      {tiempos ? (
        <View style={estilos.tiempos}>
          {c.tiempos.map((x) => (
            <View key={x.prescriptionId}>
              <Texto clase="notaFuerte">{x.nombre}</Texto>
              {[x.descansos, x.series].map((l) =>
                l ? (
                  <Texto key={l} clase="nota" color="tenue">
                    {l}
                  </Texto>
                ) : null,
              )}
            </View>
          ))}
          <Texto clase="nota" color="tenue">
            {e.noSonMinutosDeEsfuerzo}
          </Texto>
        </View>
      ) : null}
    </Seccion>
  );
  const lasSalidas = (
    <>
      <View style={estilos.salidas}>
        <Boton texto={C.volverALaSesion} icono="volver" alTocar={c.hacer.volver} />
        <Texto clase="nota" color="tenue">
          {COPY_ENTRENAMIENTO.confirmarEsDefinitivo}
        </Texto>
      </View>

      <Seccion titulo="¿No pudiste entrenar?">
        {conDesvio ? null : motivo}
        <Boton texto={COPY_ENTRENAMIENTO.noPudeRealizarla} elegido={c.condicion === 'NOT_COMPLETED'} alTocar={c.hacer.noPude} deshabilitado={c.ocupado} />
      </Seccion>
    </>
  );
  // En la computadora, lo que se decide va arriba de su botón, donde estaba el panel de la serie, y lo registrado al lado.
  if (compu) {
    return (
      <View style={estilos.enLaCompu}>
        <View style={estilos.panel}>
          {laDecision}
          {lasSalidas}
        </View>
        <View style={estilos.alLado}>{loRegistrado}</View>
      </View>
    );
  }
  return (
    <View style={estilos.pantalla}>
      {laDecision}
      {loRegistrado}
      {lasSalidas}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.normal, marginTop: -6 },
  // Al revés en la pantalla que en el orden de lectura: primero se lee la pregunta.
  enLaCompu: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: ESPACIO.enorme },
  panel: { width: COMPU.pie, gap: ESPACIO.normal },
  alLado: { flex: 1, minWidth: 0, maxWidth: COMPU.una },
  cabeza: { gap: 4 },
  opciones: { gap: ESPACIO.chico },
  opcion: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingHorizontal: ESPACIO.normal, paddingVertical: 12, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.superficie },
  elegida: { borderColor: C.tinta },
  marca: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: C.bordeControl, alignItems: 'center', justifyContent: 'center' },
  marcaElegida: { borderColor: C.tinta },
  punto: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.tinta },
  textos: { flex: 1, gap: 1 },
  apretada: { opacity: 0.8 },
  ejercicio: { gap: 4, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.linea },
  series: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingVertical: 3 },
  serie: { width: 22, height: 6, borderRadius: 3, borderWidth: 1, borderStyle: 'dotted', borderColor: C.tenue },
  registrada: { backgroundColor: C.entrenamiento2, borderColor: C.entrenamiento2, borderStyle: 'solid' },
  tiempos: { gap: ESPACIO.medio },
  salidas: { gap: ESPACIO.chico },
}));
