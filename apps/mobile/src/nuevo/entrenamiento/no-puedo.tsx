/**
 * «Hoy no puedo»: avisar que hoy no se hace esta sesión. Es el mismo registro que saltear una pendiente («no realizada»,
 * DL-137 D-5), en la fecha de hoy. Contar por qué es opcional: nadie tiene que dar explicaciones.
 */
import { COPY } from '@be/domain';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useClaveDeIntento } from '../../intento';
import { saltearSesion } from '../../pantallas/entrenamiento';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Hoja } from '../hoja';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { Falla } from './acciones';
import type { AlPerderLaSesion } from './lecturas';

const MOTIVOS = ['Falta de tiempo', 'Cansancio', 'Una molestia', 'Otra cosa'] as const;
/** Lo que admite el registro son 1000 caracteres, con el motivo elegido adelante. */
const LARGO_DE_LA_NOTA = 900;

export function HojaDeNoPuedo({
  visible,
  etiqueta,
  occurrenceId,
  token,
  sesionPerdida,
  alCerrar,
  alAvisar,
}: {
  readonly visible: boolean;
  readonly etiqueta: string;
  readonly occurrenceId: string;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alCerrar: () => void;
  readonly alAvisar: () => void;
}) {
  const intento = useClaveDeIntento();
  const [motivo, setMotivo] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [avisando, setAvisando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);

  async function avisar() {
    setAvisando(true);
    setProblema(null);
    const porQue = [motivo, nota.trim() || null].filter((t): t is string => t !== null).join('. ') || null;
    const r = await saltearSesion(token, occurrenceId, intento.actual(), sesionPerdida, porQue);
    setAvisando(false);
    if (r === 'sesion') return;
    if (r !== COPY.resultadoIncierto) intento.descartar();
    if (r) return setProblema(r);
    void AccessibilityInfo.announceForAccessibility('Listo: tu profesional lo va a ver.');
    alAvisar();
  }

  return (
    <Hoja
      visible={visible}
      titulo="Hoy no puedo"
      nota={`${etiqueta}: tu profesional ve que hoy no la hacés. No cuenta como una falta.`}
      alCerrar={alCerrar}
      pie={<Boton texto="Avisar que hoy no" tipo="principal" alto="grande" alTocar={() => void avisar()} ocupado={avisando} />}
    >
      <View style={estilos.adentro}>
        <Texto clase="nombre">¿Querés contar por qué?</Texto>
        <View style={estilos.motivos}>
          {MOTIVOS.map((m) => (
            <Boton key={m} texto={m} elegido={motivo === m} alTocar={() => setMotivo((x) => (x === m ? null : m))} deshabilitado={avisando} />
          ))}
        </View>
        <Campo etiqueta="Algo más (opcional)" value={nota} onChangeText={setNota} maxLength={LARGO_DE_LA_NOTA} multiline editable={!avisando} />
        <Falla texto={problema} />
      </View>
    </Hoja>
  );
}

const estilos = estilosPorTema(() => ({
  adentro: { gap: ESPACIO.normal },
  motivos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
}));
