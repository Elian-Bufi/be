/**
 * El aviso de lo que la persona tiene que evitar (DL-259): la marca, al lado de una opción, un ingrediente o algo para
 * comprar, y el recuadro de la receta, que dice por qué aparece y hasta dónde llega. Ámbar, con ícono y palabras: es una
 * advertencia y no bloquea nada.
 */
import type { AvisoDelAlimento, Resultado } from '@be/domain';
import { useCallback } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useLecturaRecordada } from '../../lecturas';
import { Icono } from '../icono';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { avisosDe, enPocasPalabras, leerLoQueEvito, loQueEvitoDe, TEXTOS_DE_LO_QUE_EVITO, type LoQueEvito } from './lo-que-evito';

/** Una sola lectura para Inicio, Nutrición y la lista de compras: la misma clave. */
export function useLoQueEvito(token: string, sesionPerdida: (r: Resultado<unknown>) => boolean): LoQueEvito {
  const { r } = useLecturaRecordada(token, 'lo-que-evito', useCallback(() => leerLoQueEvito(api, token), [token]), sesionPerdida);
  return loQueEvitoDe(r);
}

export function MarcaParaEvitar({ avisos }: { readonly avisos: readonly AvisoDelAlimento[] }) {
  if (avisos.length === 0) return null;
  return (
    <View style={estilos.marca} accessible accessibilityLabel={`Para evitar: ${enPocasPalabras(avisos)}`}>
      <Icono nombre="aviso" tamano={16} color="senal" />
      <Texto clase="notaFuerte" style={estilos.texto}>
        {enPocasPalabras(avisos)}
      </Texto>
    </View>
  );
}

/** Arriba de los ingredientes: qué coincide y por qué se avisa; si nada coincide, que eso no es una aprobación. */
export function ParaEvitarEnLaReceta({ ingredientes, evito }: { readonly ingredientes: readonly string[]; readonly evito: LoQueEvito }) {
  if (evito.tipo === 'leyendo') return null;
  if (evito.tipo === 'falla') return <Nota texto={TEXTOS_DE_LO_QUE_EVITO.noSeLeyo} />;
  if (evito.evita.length === 0 || ingredientes.length === 0) return null;
  const avisos = avisosDe(ingredientes, evito);
  const sinGrupo = evito.evita.some((e) => e.sinGrupo && e.enSusPalabras) ? ` ${TEXTOS_DE_LO_QUE_EVITO.sinGrupo}` : '';
  if (avisos.length === 0) return <Nota texto={`${TEXTOS_DE_LO_QUE_EVITO.sinCoincidencias}${sinGrupo}`} />;
  return <Aviso titulo={enPocasPalabras(avisos)} texto={`${TEXTOS_DE_LO_QUE_EVITO.dijiste(evito.evita)} ${TEXTOS_DE_LO_QUE_EVITO.alcance}${sinGrupo}`} icono="aviso" senal />;
}

function Nota({ texto }: { readonly texto: string }) {
  return (
    <Texto clase="nota" color="tenue">
      {texto}
    </Texto>
  );
}

const estilos = estilosPorTema(() => ({
  marca: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACIO.minimo + 2, paddingTop: 2 },
  texto: { flexShrink: 1 },
}));
