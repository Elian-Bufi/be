/**
 * El ejercicio en la hoja de la técnica: el cuerpo haciéndolo, con el reloj del gesto alrededor, o su foto. Una de las dos va
 * grande y la otra en una miniatura que las cambia, como en la sesión. Donde el cuerpo no está, la foto sola.
 */
import type { Resultado } from '@be/domain';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Fichas } from '../formularios/controles';
import type { LoQueCarga } from '../sesion/barra';
import { FotoEnElEscenario } from '../sesion/foto';
import { DosCuerpos, type MusculosDelEjercicio } from '../sesion/musculos';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { useSinCuerpo } from './cual-cuerpo';
import { CuerpoEnMovimiento, useSeMueve } from './en-movimiento';
import { prenderLosMusculos, useMusculosPrendidos } from './musculos-prendidos';
import { CREDITO_DEL_CUERPO, VISTAS_DEL_CUERPO, type VistaDelCuerpo } from './movimiento';

const ALTO = 312;
const AIRE = { costado: 10, arriba: 20, abajo: 44, radio: 122 } as const;

export function EjercicioALaVista({
  nombre,
  mediaId,
  musculos,
  carga = null,
  token,
  sesionPerdida,
  children,
}: {
  readonly nombre: string;
  readonly mediaId: string | null;
  readonly musculos: MusculosDelEjercicio | null;
  readonly carga?: LoQueCarga | null;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** Lo que va debajo. Recibe si los músculos ya se ven prendidos en el cuerpo: ahí no hace falta dibujarlos otra vez. */
  readonly children: (yaSeVen: boolean) => ReactNode;
}) {
  const sinCuerpo = useSinCuerpo(token, sesionPerdida);
  const seMueve = useSeMueve(nombre) && !sinCuerpo;
  const conLuz = useMusculosPrendidos();
  const [conFoto, setConFoto] = useState(false);
  const [vista, setVista] = useState<VistaDelCuerpo>('musculo');
  const [lento, setLento] = useState(false);
  const [enPausa, setEnPausa] = useState(false);
  useEffect(() => {
    setConFoto(false);
    setVista('musculo');
    setEnPausa(false);
  }, [nombre]);

  const foto = (diametro: number) => <FotoEnElEscenario token={token} mediaId={mediaId} sesionPerdida={sesionPerdida} diametro={diametro} rotulo={mediaId && diametro > 100 ? nombre : null} />;
  if (!seMueve) {
    return (
      <>
        <View style={estilos.fotoSola}>{foto(236)}</View>
        {children(false)}
      </>
    );
  }

  const enMovimiento = !conFoto || mediaId === null;
  return (
    <>
      <View style={estilos.escena}>
        {enMovimiento ? (
          <CuerpoEnMovimiento token={token} sesionPerdida={sesionPerdida} ejercicio={nombre} musculos={musculos} vista={vista} aire={AIRE} conReloj lento={lento} enPausa={enPausa} seGira carga={carga}>
            <View style={estilos.mientras}>{foto(212)}</View>
          </CuerpoEnMovimiento>
        ) : (
          foto(236)
        )}
        {mediaId ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={enMovimiento ? 'Ver la foto del ejercicio' : 'Ver el ejercicio en movimiento'}
            onPress={() => setConFoto(enMovimiento)}
            style={({ pressed }) => [estilos.miniatura, pressed && estilos.apretada]}
          >
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
              {enMovimiento ? foto(54) : musculos ? <DosCuerpos musculos={musculos} alto={46} separacion={2} token={token} sesionPerdida={sesionPerdida} /> : null}
            </View>
          </Pressable>
        ) : null}
      </View>
      {enMovimiento ? (
        <View style={estilos.controles}>
          <Fichas nombre="Desde dónde se mira" rol="radio" opciones={VISTAS_DEL_CUERPO.map((v) => ({ ...v, elegida: v.codigo === vista }))} alTocar={(c) => setVista(c as VistaDelCuerpo)} />
          <Fichas
            nombre="Cómo se mueve"
            rol="checkbox"
            opciones={[
              ...(musculos ? [{ codigo: 'musculos', texto: 'Músculos prendidos', elegida: conLuz }] : []),
              { codigo: 'lento', texto: 'Más lento', elegida: lento },
              { codigo: 'pausa', texto: 'En pausa', elegida: enPausa },
            ]}
            alTocar={(c) => (c === 'musculos' ? prenderLosMusculos(!conLuz) : c === 'lento' ? setLento(!lento) : setEnPausa(!enPausa))}
          />
          <Texto clase="nota" color="tenue">
            También se gira arrastrándolo de costado.
          </Texto>
        </View>
      ) : null}
      {children(enMovimiento && conLuz)}
    </>
  );
}

/** El crédito de las obras del cuerpo: va al pie de la hoja donde se lo mira. */
export function CreditoDelCuerpo({ nombre }: { readonly nombre: string }) {
  return useSeMueve(nombre) ? (
    <Texto clase="datoChico" color="tenue">
      {CREDITO_DEL_CUERPO}
    </Texto>
  ) : null;
}

const estilos = estilosPorTema((C) => ({
  fotoSola: { alignItems: 'center' },
  controles: { gap: ESPACIO.medio },
  escena: { height: ALTO, alignItems: 'center', justifyContent: 'center' },
  mientras: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  miniatura: { position: 'absolute', right: 0, top: 0, width: 64, height: 64, borderRadius: 18, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.superficie, alignItems: 'center', justifyContent: 'center' },
  apretada: { opacity: 0.7 },
}));
