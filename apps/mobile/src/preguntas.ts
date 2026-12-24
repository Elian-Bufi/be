/**
 * Las preguntas de la app («¿Salir sin guardar?», «¿Quitamos tu foto?»), sin React ni react-native, para probarlas sin
 * teléfono. Las dibuja `anfitrion-de-preguntas.tsx`, que la raíz (App.tsx) monta una sola vez.
 *
 * **Por qué no el diálogo del sistema** (`Alert` de react-native): en la app web no existe. react-native-web deja
 * `Alert.alert` vacío, así que la pregunta no aparecía y quien la esperaba se quedaba esperando: con algo escrito sin
 * guardar no se podía salir de la pantalla. Con una pieza propia, la APK y la web preguntan igual.
 *
 * **Siempre contesta.** Contestan elegir una opción, «atrás», Escape y tocar afuera. Si la raíz se desmonta o no hay quien
 * muestre la pregunta, contesta la salida segura (`cancelar`): nadie queda esperando. Si llega otra con una abierta,
 * espera su turno y no se pierde. La misma, pedida de nuevo por un doble toque, no se hace dos veces.
 */
export type TipoDeOpcion = 'primario' | 'secundario' | 'peligro';

export type Pregunta<T> = {
  readonly titulo: string;
  readonly detalle: string;
  /** La salida segura: no cambia nada. Es lo que contestan «atrás», Escape y tocar afuera. */
  readonly cancelar: { readonly texto: string; readonly valor: T };
  /** `peligro` es para lo que descarta algo; sin tipo, el botón principal. */
  readonly opciones: readonly { readonly texto: string; readonly valor: T; readonly tipo?: TipoDeOpcion }[];
};

export type PreguntaAbierta = Pregunta<unknown> & { readonly id: number };

export type Preguntas = {
  preguntar<T>(pregunta: Pregunta<T>): Promise<T>;
  /** La que se ve ahora, o `null`. Es siempre el mismo objeto mientras siga abierta. */
  abierta(): PreguntaAbierta | null;
  /** Contesta la pregunta `id`. Un segundo toque, o el toque de una que ya se cerró, no hace nada. */
  contestar(id: number, valor: unknown): void;
  /** Quien la dibuja. Al irse el último, las que quedaban se contestan con su salida segura. */
  suscribir(alCambiar: () => void): () => void;
};

export function crearPreguntas(): Preguntas {
  let cola: readonly { readonly pregunta: PreguntaAbierta; readonly resolver: (valor: unknown) => void }[] = [];
  const oyentes = new Set<() => void>();
  let ultima = 0;
  const avisar = () => {
    for (const oyente of [...oyentes]) oyente();
  };

  return {
    preguntar<T>(pregunta: Pregunta<T>): Promise<T> {
      const repetida = cola.some((c) => c.pregunta.titulo === pregunta.titulo && c.pregunta.detalle === pregunta.detalle);
      if (oyentes.size === 0 || repetida) return Promise.resolve(pregunta.cancelar.valor);
      return new Promise<T>((resolver) => {
        ultima += 1;
        cola = [...cola, { pregunta: { ...pregunta, id: ultima }, resolver: resolver as (valor: unknown) => void }];
        avisar();
      });
    },
    abierta: () => cola[0]?.pregunta ?? null,
    contestar(id, valor) {
      const primera = cola[0];
      if (!primera || primera.pregunta.id !== id) return;
      cola = cola.slice(1);
      primera.resolver(valor);
      avisar();
    },
    suscribir(alCambiar) {
      oyentes.add(alCambiar);
      return () => {
        oyentes.delete(alCambiar);
        if (oyentes.size > 0) return;
        const pendientes = cola;
        cola = [];
        for (const { pregunta, resolver } of pendientes) resolver(pregunta.cancelar.valor);
      };
    },
  };
}

/** Las de este proceso: las piden las pantallas y las dibuja la raíz. */
export const preguntas = crearPreguntas();

/** Pregunta y espera lo que elige la persona. */
export const preguntar = <T>(pregunta: Pregunta<T>): Promise<T> => preguntas.preguntar(pregunta);
