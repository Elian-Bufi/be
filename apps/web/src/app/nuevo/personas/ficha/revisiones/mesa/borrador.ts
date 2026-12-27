/**
 * Lo que se está escribiendo de una revisión y cómo se guarda, sin React ni la API (`test/nuevo-revisiones-borrador.test.mjs`).
 * - **Se guarda solo,** un momento después del último cambio y de a uno: mientras viaja un guardado no sale otro con la misma versión.
 * - **Vive en la pestaña y no en la ventana:** cerrar la mesa no pierde nada ni pregunta nada; lo que falta guardar sigue su curso.
 * - **Si otra pestaña guardó en el medio, se dice qué quedó del otro lado** y se elige: seguir con lo de acá o con lo otro. Si lo que quedó
 *   del otro lado es lo que se mandó desde acá y perdió la respuesta, no hay nada que elegir: se sigue.
 * - **Registrar espera a que termine lo que viaja** y frena el guardado: uno que llegara después dejaría el borrador de una revisión ya
 *   hecha. Si se corta y no se sabe si quedó, se repite lo mismo que se mandó, y mientras tanto no se cambia nada.
 * - **Antes de registrar mira qué hay del otro lado:** BE no controla la versión del borrador al registrar ni impide dos revisiones del
 *   mismo período. Si otra pestaña guardó o ya la registró, no se manda y se elige.
 */
import { deEstaPestana, deLoGuardado, huella, paraGuardar, type BorradorLeido, type CuerpoDelBorrador, type CuerpoDelRegistro, type LoEscrito } from './reglas';

export interface GuardadoEnBE extends BorradorLeido {
  readonly version: number;
  readonly savedAt: string;
}
/** `choque`: hay otra versión. `corte`: no se sabe si llegó. `sesion`: se cerró, la página ya redirige. */
export type NoSeGuardo<M> = { readonly ok: false; readonly porque: 'choque' | 'corte' | 'sesion' } | { readonly ok: false; readonly porque: 'no'; readonly motivo: M; /** Por qué BE no lo acepta: mandar lo mismo daría lo mismo. */ readonly rechazo?: string };
export type Respuesta<T, M> = { readonly ok: true; readonly valor: T } | NoSeGuardo<M>;
export interface DelServidor<M> {
  readonly leer: () => Promise<Respuesta<GuardadoEnBE | null, M>>;
  readonly guardar: (cuerpo: CuerpoDelBorrador, version: number) => Promise<Respuesta<GuardadoEnBE | null, M>>;
  readonly descartar: (version: number) => Promise<Respuesta<null, M>>;
}

/** `aca`: no hay dónde guardarlo en BE, queda en la pestaña. */
export type ComoVa = 'al-dia' | 'pendiente' | 'guardando' | 'no-se-pudo' | 'choque' | 'aca';
export interface FotoDelBorrador<M> {
  readonly lectura: { readonly tipo: 'cargando' | 'lista' } | { readonly tipo: 'falla'; readonly motivo: M | null };
  readonly escrito: LoEscrito | null;
  readonly como: ComoVa;
  /** Con «no-se-pudo»: BE no acepta lo que se mandó, y no se vuelve a intentar hasta que cambie. `null`, se vuelve a intentar solo. */
  readonly rechazo: string | null;
  /** Cuándo se guardó lo último; `null`, todavía nada. */
  readonly guardadoA: string | null;
  /** Se abrió con algo que ya estaba escrito. */
  readonly retomado: boolean;
  /** Con un choque, lo que quedó del otro lado. `escrito` en `null`: ya no hay nada, se descartó o se registró. */
  readonly otro: { readonly escrito: LoEscrito | null; readonly guardadoA: string | null } | null;
  readonly registrando: 'no' | 'mandando' | 'en-duda';
}

/** Lo que se espera después del último cambio, y entre un intento y el siguiente si no se pudo. */
const TRAS_EL_CAMBIO = 1200;
const REINTENTOS = [5000, 15000] as const;
type Reloj = (hacer: () => void, ms: number) => () => void;
const conElReloj: Reloj = (hacer, ms) => {
  const t = setTimeout(hacer, ms);
  return () => clearTimeout(t);
};

/** `choque`: no se mandó, hay que elegir antes. */
export type Mandada = { readonly como: 'registrada'; readonly id: string } | { readonly como: 'en-duda' | 'choque' | 'sesion' } | { readonly como: 'no'; readonly texto: string };
export const NO_SE_PUDO_MIRAR = 'No se pudo registrar: se cortó la conexión. Lo que escribiste sigue acá.';
export const NO_SE_PUDO_ARMAR = 'No se pudo armar la revisión para registrarla. Lo que escribiste sigue acá: probá de nuevo.';

export class BorradorDeUnaRevision<M> {
  private foto: FotoDelBorrador<M> = { lectura: { tipo: 'cargando' }, escrito: null, como: 'al-dia', rechazo: null, guardadoA: null, retomado: false, otro: null, registrando: 'no' };
  private readonly oyentes = new Set<() => void>();
  private version = 0;
  /** Lo último que se sabe que BE tiene (o lo que propuso la pantalla, si no hay nada guardado). */
  private enBE = '';
  /** Lo que se mandó y no se sabe si llegó. */
  private sinRespuesta: string[] = [];
  private enVuelo: Promise<void> | null = null;
  private frenar: (() => void) | null = null;
  private intentos = 0;
  private mandado: { readonly cuerpo: CuerpoDelRegistro; readonly intento: string } | null = null;
  private inicial: (() => LoEscrito) | null = null;
  private terminado = false;
  private readonly servidor: DelServidor<M> | null;
  private readonly hoy: () => string;
  private readonly reloj: Reloj;

  /** `servidor` en `null`: el informe está apagado y BE no guarda borradores. */
  constructor(servidor: DelServidor<M> | null, hoy: () => string, reloj: Reloj = conElReloj) {
    this.servidor = servidor;
    this.hoy = hoy;
    this.reloj = reloj;
  }

  readonly ver = (): FotoDelBorrador<M> => this.foto;
  readonly suscribir = (oyente: () => void): (() => void) => {
    this.oyentes.add(oyente);
    return () => this.oyentes.delete(oyente);
  };
  private poner(cambio: Partial<FotoDelBorrador<M>>): void {
    this.foto = { ...this.foto, ...cambio };
    for (const f of this.oyentes) f();
  }
  private huellaDe = (e: LoEscrito): string => huella(paraGuardar(e, this.hoy()));

  // ─── Abrir ────────────────────────────────────────────────────────────────────────────────────

  /** `inicial`, con qué se empieza si no hay nada guardado. Lo que esta pestaña tiene sin guardar manda sobre lo que diga BE. */
  async abrir(inicial: () => LoEscrito): Promise<void> {
    this.inicial = inicial;
    if (!this.servidor) {
      if (!this.foto.escrito) this.poner({ lectura: { tipo: 'lista' }, escrito: inicial(), como: 'aca' });
      return;
    }
    const conAlgoPropio = this.foto.escrito !== null && (this.foto.como !== 'al-dia' || this.foto.registrando !== 'no');
    if (conAlgoPropio) return;
    if (!this.foto.escrito) this.poner({ lectura: { tipo: 'cargando' } });
    const [servidor, antes] = [this.servidor, this.foto.escrito];
    const r = await servidor.leer();
    // Mientras se leía se empezó a escribir: lo que llegó tarde no lo pisa.
    if (this.terminado || this.foto.escrito !== antes) return;
    if (!r.ok) {
      if (r.porque !== 'sesion' && !antes) this.poner({ lectura: { tipo: 'falla', motivo: r.porque === 'no' ? r.motivo : null } });
      return;
    }
    // Es lo que ya se ve: rehacerlo sacaría el foco de donde se está escribiendo.
    if (antes && (r.valor?.version ?? 0) === this.version) return;
    this.tomar(r.valor);
  }

  /** Lo de BE pasa a ser lo que se ve. Los registros marcados y el objetivo nuevo son de esta pestaña y quedan. */
  private tomar(b: GuardadoEnBE | null): void {
    const escrito = b ? deLoGuardado(b, this.foto.escrito) : (this.inicial as () => LoEscrito)();
    this.version = b?.version ?? 0;
    this.enBE = this.huellaDe(escrito);
    this.sinRespuesta = [];
    this.intentos = 0;
    this.poner({ lectura: { tipo: 'lista' }, escrito, como: 'al-dia', guardadoA: b?.savedAt ?? null, retomado: b !== null, otro: null });
  }

  // ─── Escribir y guardar ───────────────────────────────────────────────────────────────────────

  readonly cambiar = (cambio: (e: LoEscrito) => LoEscrito): void => {
    if (!this.foto.escrito || this.foto.registrando !== 'no') return;
    const escrito = cambio(this.foto.escrito);
    if (escrito === this.foto.escrito) return;
    this.poner({ escrito });
    this.fijarse(TRAS_EL_CAMBIO);
  };

  /** Si lo que se ve no es lo que tiene BE, lo guarda dentro de un rato. */
  private fijarse(dentroDe: number): void {
    this.frenar?.();
    this.frenar = null;
    const { escrito, como, registrando } = this.foto;
    if (this.terminado || !this.servidor || !escrito || como === 'choque' || registrando !== 'no' || this.enVuelo) return;
    if (this.huellaDe(escrito) === this.enBE) {
      if (como !== 'al-dia') this.poner({ como: 'al-dia' });
      return;
    }
    if (como !== 'pendiente' && como !== 'no-se-pudo') this.poner({ como: 'pendiente' });
    this.frenar = this.reloj(() => void this.guardarYa(), dentroDe);
  }

  /** Sin esperar. `true` si lo que se ve quedó guardado. */
  readonly guardarYa = async (): Promise<boolean> => {
    this.frenar?.();
    this.frenar = null;
    if (!this.servidor) return true;
    // Uno a la vez: si hay uno viajando, se espera y después sale lo que falte.
    while (this.enVuelo) await this.enVuelo;
    const { escrito, como } = this.foto;
    if (this.terminado || !escrito || como === 'choque') return false;
    if (this.huellaDe(escrito) === this.enBE) return true;
    const viaje = this.mandarElBorrador(escrito);
    this.enVuelo = viaje;
    await viaje;
    this.enVuelo = null;
    const quedo = this.foto.escrito !== null && this.huellaDe(this.foto.escrito) === this.enBE;
    // Lo mismo que BE no aceptó no se manda otra vez: espera a que se cambie algo.
    if (this.foto.rechazo !== null && this.foto.escrito === escrito) return false;
    this.fijarse(this.foto.como === 'no-se-pudo' ? (REINTENTOS[Math.min(this.intentos++, 1)] as number) : TRAS_EL_CAMBIO);
    return quedo;
  };

  private async mandarElBorrador(escrito: LoEscrito): Promise<void> {
    const servidor = this.servidor as DelServidor<M>;
    const cuerpo = paraGuardar(escrito, this.hoy());
    const que = huella(cuerpo);
    this.poner({ como: 'guardando', rechazo: null });
    const r = await servidor.guardar(cuerpo, this.version);
    if (this.terminado) return;
    if (r.ok) {
      this.quedo(que, r.valor);
      return;
    }
    if (r.porque === 'choque') {
      await this.verElOtroLado(servidor);
      return;
    }
    if (r.porque === 'corte') this.sinRespuesta.push(que);
    this.poner({ como: 'no-se-pudo', rechazo: r.porque === 'no' ? (r.rechazo ?? null) : null });
  }
  private quedo(que: string, b: GuardadoEnBE | null): void {
    this.enBE = que;
    this.version = b?.version ?? this.version;
    this.sinRespuesta = [];
    this.intentos = 0;
    this.poner({ como: 'al-dia', guardadoA: b?.savedAt ?? this.foto.guardadoA, otro: null });
  }
  private async verElOtroLado(servidor: DelServidor<M>): Promise<void> {
    const r = await servidor.leer();
    if (this.terminado) return;
    if (!r.ok) return this.poner({ como: 'no-se-pudo' });
    this.compararCon(r.valor);
  }
  private compararCon(b: GuardadoEnBE | null): void {
    const otro = b ? deLoGuardado(b) : null;
    const suya = otro ? this.huellaDe(otro) : null;
    // Es lo que se mandó desde acá y perdió la respuesta.
    if (b && suya !== null && this.sinRespuesta.includes(suya)) return this.quedo(suya, b);
    this.version = b?.version ?? 0;
    this.poner({ como: 'choque', otro: { escrito: otro, guardadoA: b?.savedAt ?? null } });
  }

  /** Con un choque: lo de acá va encima de lo otro. Es lo que se ve, y la versión ya es la nueva. */
  readonly seguirConLoDeAca = (): void => {
    if (this.foto.como !== 'choque') return;
    this.enBE = '';
    this.sinRespuesta = [];
    this.poner({ como: 'pendiente', otro: null });
    void this.guardarYa();
  };
  /** Con un choque: lo de acá se deja y se sigue con lo otro. */
  readonly seguirConLoOtro = (): void => {
    const { otro, escrito } = this.foto;
    if (!otro) return;
    const nuevo = otro.escrito ? { ...otro.escrito, ...deEstaPestana(escrito) } : (this.inicial as () => LoEscrito)();
    this.enBE = this.huellaDe(nuevo);
    this.sinRespuesta = [];
    this.poner({ escrito: nuevo, como: 'al-dia', otro: null, guardadoA: otro.guardadoA, retomado: otro.escrito !== null });
  };

  /** Descarta todo y empieza de nuevo. `true` si quedó descartado. */
  readonly descartar = async (): Promise<boolean> => {
    this.frenar?.();
    this.frenar = null;
    while (this.enVuelo) await this.enVuelo;
    if (this.foto.registrando !== 'no') return false;
    const deNuevo = (): true => {
      const escrito = (this.inicial as () => LoEscrito)();
      this.version = 0;
      this.enBE = this.huellaDe(escrito);
      this.poner({ escrito, como: this.servidor ? 'al-dia' : 'aca', guardadoA: null, retomado: false, otro: null });
      return true;
    };
    if (!this.servidor || (this.version === 0 && this.sinRespuesta.length === 0)) return deNuevo();
    const r = await this.servidor.descartar(this.version);
    if (r.ok) return deNuevo();
    if (r.porque === 'choque') {
      await this.verElOtroLado(this.servidor);
      // Ya no estaba: era lo que se quería.
      if (this.foto.otro && !this.foto.otro.escrito) return deNuevo();
    } else this.fijarse(TRAS_EL_CAMBIO);
    return false;
  };

  // ─── Registrar ────────────────────────────────────────────────────────────────────────────────

  /** `cuerpo` se arma recién acá, con lo último. Con una respuesta en duda se repite lo que se mandó. */
  readonly registrar = async (armar: (e: LoEscrito) => Promise<CuerpoDelRegistro>, mandar: (cuerpo: CuerpoDelRegistro, intento: string) => Promise<Mandada>): Promise<Mandada> => {
    if (this.foto.registrando === 'mandando' || !this.foto.escrito) return { como: 'en-duda' };
    this.poner({ registrando: 'mandando' });
    this.frenar?.();
    this.frenar = null;
    if (!this.mandado) {
      const frena = await this.queFrena();
      if (frena) return this.noSalio(frena);
      try {
        this.mandado = { cuerpo: await armar(this.foto.escrito), intento: `${this.hoy()}|${Math.random().toString(36).slice(2)}` };
      } catch {
        return this.noSalio({ como: 'no', texto: NO_SE_PUDO_ARMAR });
      }
    }
    // Un error al mandar no dice si llegó: es lo mismo que perder la respuesta.
    const r = await mandar(this.mandado.cuerpo, this.mandado.intento).catch((): Mandada => ({ como: 'en-duda' }));
    if (r.como === 'en-duda') {
      this.poner({ registrando: 'en-duda' });
      return r;
    }
    this.mandado = null;
    if (r.como === 'registrada') {
      this.terminar();
      return r;
    }
    return this.noSalio(r);
  };
  private noSalio(r: Mandada): Mandada {
    this.poner({ registrando: 'no' });
    this.fijarse(TRAS_EL_CAMBIO);
    return r;
  }
  /** Lo que impide mandarla ahora: un choque que ya estaba, uno que apareció mientras se esperaba, u otro que recién se ve al mirar. */
  private async queFrena(): Promise<Mandada | null> {
    while (this.enVuelo) await this.enVuelo;
    if (this.foto.como === 'choque') return { como: 'choque' };
    if (!this.servidor) return null;
    const r = await this.servidor.leer();
    if (this.terminado || (!r.ok && r.porque === 'sesion')) return { como: 'sesion' };
    if (!r.ok) return { como: 'no', texto: NO_SE_PUDO_MIRAR };
    if ((r.valor?.version ?? 0) === this.version) return null;
    this.compararCon(r.valor);
    return this.ver().como === 'choque' ? { como: 'choque' } : null;
  }

  /** Ya no se guarda nada más: se registró, o se salió de la sesión. */
  terminar(): void {
    this.terminado = true;
    this.frenar?.();
    this.frenar = null;
  }
}
