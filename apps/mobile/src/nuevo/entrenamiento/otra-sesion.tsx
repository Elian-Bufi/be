/**
 * Elegir otra sesión del plan: todas, en su orden y con el mismo peso, cada una con lo que lleva, los músculos que trabaja y
 * si ya la hizo esta semana. Se elige y la hoja se cierra; la elección vale por hoy, también en Inicio.
 */
import type { Ocurrencia } from '@be/domain';
import { Pressable, View } from 'react-native';
import { ejerciciosDeLaSesion, useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import { estadoEnLaSemana, type SesionRegistrada } from '../../la-que-sigue';
import { estadoParaElLector } from '../../para-el-lector';
import { TEXTOS_DEL_PULIDO as TP } from '../../textos-del-pulido';
import type { ConPuntero } from '../boton';
import { Hoja } from '../hoja';
import { DosCuerpos, musculosDeVarios } from '../sesion/musculos';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { minutosDeLaSesion } from './dia';
import { useSesionEntera, type AlPerderLaSesion } from './lecturas';
import { lineaDeLaSesion } from './textos';

export function HojaDeOtraSesion({
  visible,
  plan,
  aLaVista,
  registradas,
  hoy,
  token,
  sesionPerdida,
  elegir,
  alCerrar,
}: {
  readonly visible: boolean;
  readonly plan: readonly Ocurrencia[];
  readonly aLaVista: string;
  readonly registradas: readonly SesionRegistrada[] | null;
  readonly hoy: string;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly elegir: (sessionId: string) => void;
  readonly alCerrar: () => void;
}) {
  return (
    <Hoja visible={visible} titulo={TP.lasSesionesDeTuPlan(plan.length)} nota="Elegí la que vas a hacer o la que hiciste." alCerrar={alCerrar}>
      <View style={estilos.lista}>
        {visible
          ? plan.map((o) => (
              <UnaSesion
                key={o.occurrenceId}
                ocurrencia={o}
                elegida={o.plannedSession.sessionId === aLaVista}
                estado={estadoEnLaSemana(o.plannedSession.sessionId, registradas, hoy)}
                token={token}
                sesionPerdida={sesionPerdida}
                alTocar={() => {
                  elegir(o.plannedSession.sessionId);
                  alCerrar();
                }}
              />
            ))
          : null}
      </View>
    </Hoja>
  );
}

function UnaSesion({
  ocurrencia: o,
  elegida,
  estado,
  token,
  sesionPerdida,
  alTocar,
}: {
  readonly ocurrencia: Ocurrencia;
  readonly elegida: boolean;
  readonly estado: string | null;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alTocar: () => void;
}) {
  const { sesion, entera } = useSesionEntera(token, o, sesionPerdida);
  const fichas = useFichasDeEjercicios(token, ejerciciosDeLaSesion(o.plannedSession), sesionPerdida);
  const musculos = fichas.tipo === 'listas' ? musculosDeVarios(sesion.prescriptions.flatMap((p) => fichas.fichas.get(p.exerciseId) ?? [])) : null;
  const linea = lineaDeLaSesion(sesion, entera ? minutosDeLaSesion(sesion) : null, fichas);
  return (
    <Pressable
      {...estadoParaElLector({ selected: elegida }, 'button')}
      accessibilityRole="button"
      accessibilityLabel={[o.plannedSession.label, linea, estado].filter(Boolean).join('. ')}
      onPress={alTocar}
      style={({ pressed, hovered }: ConPuntero) => [estilos.sesion, elegida && estilos.elegida, hovered && estilos.encima, pressed && estilos.apretada]}
    >
      <View style={estilos.textos}>
        <Texto clase="nombre">{o.plannedSession.label}</Texto>
        <Texto clase="nota" color="tenue">
          {linea}
        </Texto>
        {estado ? <Texto clase="nota">{estado}</Texto> : null}
      </View>
      {musculos ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <DosCuerpos musculos={musculos} alto={78} separacion={4} token={token} sesionPerdida={sesionPerdida} />
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = estilosPorTema((C) => ({
  lista: { gap: ESPACIO.chico },
  sesion: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, padding: ESPACIO.medio, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.bordeControl },
  // La elegida lleva el borde lleno: el lector lo dice como «seleccionado».
  elegida: { borderColor: C.tinta, borderWidth: 2, padding: ESPACIO.medio - 1 },
  encima: { backgroundColor: C.velo },
  apretada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
}));
