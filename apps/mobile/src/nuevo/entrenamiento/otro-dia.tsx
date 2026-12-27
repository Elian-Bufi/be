/**
 * Registrar una sesión de otro día (DL-078). Se toca el día en un calendario de BE, sin escribir la fecha: están los treinta
 * días anteriores, con una marca en los que ya tienen algo registrado, y no se pueden elegir los días en que el plan todavía
 * no estaba. El pasado no se cronometra: se registran las series, o se cuenta rápido con «Ya la hice».
 */
import { COPY_ENTRENAMIENTO, type Ocurrencia, type Resultado } from '@be/domain';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../api';
import { useEntrenamientoLocal } from '../../entrenamiento-en-curso';
import { diaYMes, fechaLarga } from '../../formato';
import { useLecturaRecordada } from '../../lecturas';
import type { Ir } from '../../navegacion';
import { useAbrirOcurrencia } from '../../pantallas/entrenamiento';
import { aRegistroRapido } from '../../pantallas/registro-rapido';
import { estadoParaElLector } from '../../para-el-lector';
import { sePuedeOfrecer, TEXTOS_DEL_REGISTRO_RAPIDO } from '../../registro-rapido';
import { ejerciciosYSeries } from '../../series-de-la-sesion';
import { Boton, type ConPuntero } from '../boton';
import { Hoja } from '../hoja';
import { Verificando } from '../inicio/bloques';
import { NoLlego } from '../lista-larga';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { Falla } from './acciones';
import { calendarioParaElegir, fueHecha } from './dia';
import type { AlPerderLaSesion } from './lecturas';

const INICIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

interface Comun {
  readonly hoy: string;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
}

export function HojaDeOtroDia({ visible, alCerrar, ...comun }: Comun & { readonly visible: boolean; readonly alCerrar: () => void }) {
  return (
    <Hoja visible={visible} titulo={COPY_ENTRENAMIENTO.registrarOtroDia} nota="Elegí el día en que la hiciste. No se cronometra: contás lo que hiciste." alCerrar={alCerrar}>
      {/* Se lee recién al abrirla. */}
      {visible ? <ElCalendario {...comun} alCerrar={alCerrar} /> : null}
    </Hoja>
  );
}

function ElCalendario({ hoy, token, sesionPerdida, accesoRetirado, ir, alCerrar }: Comun & { readonly alCerrar: () => void }) {
  const semanas = useMemo(() => calendarioParaElegir(hoy), [hoy]);
  const [elegido, setElegido] = useState<string | null>(null);
  const periodo = useMemo(() => {
    const dias = semanas.flat().filter((d) => d.seElige);
    return { periodStart: dias[0]!.fecha, periodEnd: dias[dias.length - 1]!.fecha };
  }, [semanas]);
  const { r, cargar } = useLecturaRecordada(token, `entrenamiento-dias:${periodo.periodStart}:${periodo.periodEnd}`, useCallback(() => api.ocurrenciasDeEntrenamiento(token, periodo), [token, periodo]), sesionPerdida);
  const porDia = useMemo(() => {
    const m = new Map<string, Ocurrencia[]>();
    if (r?.ok) for (const o of r.datos.data.occurrences) m.set(o.date, [...(m.get(o.date) ?? []), o]);
    return m;
  }, [r]);

  if (!r) return <Verificando />;
  if (!r.ok) return <NoLlego sinConexion={r.tipo === 'RED'} reintentar={() => void cargar()} />;
  if (porDia.size === 0)
    return (
      <Texto clase="nota" color="tenue">
        En los últimos treinta días tu plan no estaba activo: no hay sesiones para registrar.
      </Texto>
    );
  const delDia = elegido ? (porDia.get(elegido) ?? []) : [];
  return (
    <View style={estilos.adentro}>
      <View style={estilos.calendario}>
        <View style={estilos.semana} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {INICIALES.map((x, i) => (
            <View key={i} style={estilos.inicial}>
              <Texto clase="datoChico" color="tenue">
                {x}
              </Texto>
            </View>
          ))}
        </View>
        {semanas.map((s) => (
          <View key={s[0]!.fecha} style={estilos.semana}>
            {s.map((d) => {
              const suyas = porDia.get(d.fecha) ?? [];
              const seElige = d.seElige && suyas.length > 0;
              const conRegistro = suyas.some((o) => o.execution.state === 'REGISTERED');
              const esEl = d.fecha === elegido;
              const color = esEl ? 'fondo' : seElige ? 'tinta' : 'tenue';
              return (
                <Pressable
                  key={d.fecha}
                  accessibilityRole="button"
                  accessibilityLabel={`${fechaLarga(d.fecha)}${conRegistro ? ', con una sesión registrada' : ''}${seElige ? '' : ', no se puede elegir'}`}
                  {...estadoParaElLector({ selected: esEl, disabled: !seElige }, 'button')}
                  disabled={!seElige}
                  onPress={() => setElegido(d.fecha)}
                  style={({ pressed, hovered }: ConPuntero) => [estilos.dia, seElige && estilos.diaQueSeElige, esEl && estilos.diaElegido, hovered && !esEl && estilos.encima, pressed && estilos.apretado]}
                >
                  <Texto clase={seElige ? 'notaFuerte' : 'nota'} color={color} maxFontSizeMultiplier={1.3} style={seElige ? null : estilos.apagado}>
                    {d.numero}
                  </Texto>
                  {d.mes ? (
                    <Texto clase="datoChico" color={color} maxFontSizeMultiplier={1.1} style={estilos.mes}>
                      {d.mes}
                    </Texto>
                  ) : null}
                  {conRegistro ? <View style={[estilos.punto, esEl && estilos.puntoElegido]} /> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={estilos.leyenda}>
          <View style={[estilos.punto, estilos.puntoSuelto]} />
          <Texto clase="nota" color="tenue">
            Ya hay una sesión registrada
          </Texto>
        </View>
      </View>
      {elegido ? (
        <View style={estilos.delDia}>
          <Texto clase="seccion" accessibilityRole="header" accessibilityLiveRegion="polite">
            {fechaLarga(elegido)}
          </Texto>
          {delDia.map((o) => (
            <SesionDeEseDia key={o.occurrenceId} ocurrencia={o} token={token} sesionPerdida={sesionPerdida} accesoRetirado={accesoRetirado} ir={ir} alIr={alCerrar} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SesionDeEseDia({
  ocurrencia: o,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
  alIr,
}: Omit<Comun, 'hoy'> & {
  readonly ocurrencia: Ocurrencia;
  readonly alIr: () => void;
}) {
  // La hoja se cierra al irse: si quedara abierta, taparía la pantalla que se abre.
  const irYCerrar: Ir = (ruta) => {
    alIr();
    ir(ruta);
  };
  const { abriendo, fallo, abrir } = useAbrirOcurrencia({ ocurrencia: o, token, sesionPerdida, accesoRetirado, ir: irYCerrar });
  const local = useEntrenamientoLocal();
  const nombre = o.plannedSession.label;
  const id = o.execution.state === 'REGISTERED' ? o.execution.executionId : null;
  const continuar = o.execution.state === 'DRAFT_IN_PROGRESS';
  return (
    <View style={estilos.sesion}>
      <View>
        <Texto clase="nombre">{nombre}</Texto>
        <Texto clase="nota" color="tenue">
          {id ? (fueHecha(o) ? 'Ya la registraste' : 'Avisaste que no pudiste') : ejerciciosYSeries(o.plannedSession.prescriptions)}
        </Texto>
      </View>
      <Falla texto={fallo} />
      <View style={estilos.botones}>
        {id ? (
          <Boton texto="Ver el registro" etiqueta={`Ver el registro de ${nombre}, ${diaYMes(o.date)}`} icono="derecha" iconoAlFinal alTocar={() => irYCerrar({ nombre: 'ejecucion-de-entrenamiento', id })} />
        ) : (
          <>
            {sePuedeOfrecer(o, false, local.sesiones()) ? (
              <Boton texto={TEXTOS_DEL_REGISTRO_RAPIDO.yaLaHice} etiqueta={`${TEXTOS_DEL_REGISTRO_RAPIDO.yaLaHice}: ${nombre}, ${diaYMes(o.date)}`} icono="ya-la-hice" alTocar={() => irYCerrar(aRegistroRapido(o))} deshabilitado={abriendo} />
            ) : null}
            <Boton
              texto={continuar ? COPY_ENTRENAMIENTO.continuarSesion : 'Anotar las series'}
              etiqueta={`${continuar ? COPY_ENTRENAMIENTO.continuarSesion : 'Anotar las series'}: ${nombre}, ${diaYMes(o.date)}`}
              icono="series"
              alTocar={() => void abrir()}
              ocupado={abriendo}
            />
          </>
        )}
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  adentro: { gap: ESPACIO.grande },
  calendario: { gap: ESPACIO.minimo },
  semana: { flexDirection: 'row', gap: ESPACIO.minimo },
  inicial: { flex: 1, alignItems: 'center' },
  dia: { flex: 1, minHeight: TOQUE + 4, alignItems: 'center', justifyContent: 'center', borderRadius: RADIO.control, borderWidth: 1, borderColor: 'transparent' },
  diaQueSeElige: { borderColor: C.bordeControl },
  diaElegido: { backgroundColor: C.tinta, borderColor: C.tinta },
  encima: { backgroundColor: C.velo },
  apretado: { opacity: 0.6 },
  apagado: { opacity: 0.6 },
  mes: { position: 'absolute', top: 2 },
  punto: { position: 'absolute', bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: C.entrenamiento2 },
  puntoElegido: { backgroundColor: C.fondo },
  puntoSuelto: { position: 'relative', bottom: 0 },
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, marginTop: ESPACIO.minimo },
  delDia: { gap: ESPACIO.medio },
  sesion: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
}));
