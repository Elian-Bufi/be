'use client';

/**
 * La imagen de un ejercicio tuyo: ponerla, cambiarla o retirarla. Todo lo que se declara (de dónde sale, de quién es, qué
 * muestra, en qué términos y si se la revisó) lo dice quien la sube: nada viene completo (DL-123). El reintento no la vuelve a
 * subir (`datos/ejercicios.ts`).
 */
import { COPY_EJERCICIOS_PROPIOS, enumerarNombres, ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN, ProcedenciaDeMedioSchema, type EjercicioPropio, type FichaVisualDeEjercicio, type LicenciaDeImagen, type ProcedenciaDeMedio } from '@be/domain';
import { useId, useState, type DragEvent, type FormEvent } from 'react';
import { revisarImagen, type ImagenElegida } from '../../../lib/medios';
import { useSuImagen, type LoQueSeDeclara } from '../datos/ejercicios';
import type { Quedo } from '../datos/guardar';
import type { NoSePudo } from '../datos/habituales';
import type { SesionPerdida } from '../datos/usar-estante';
import { Campo, Casilla } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { siNoEspera } from '../piezas/si-no-espera';
import { Cancelar, Ventana } from '../piezas/ventana';
import { alternar } from './lectura';

const COPY = COPY_EJERCICIOS_PROPIOS;
const TOPES = { autoria: 120, alternativo: 300, terminos: 300, licencia: 80, nombreDeLicencia: 200, direccion: 500 } as const;
const TIPOS = 'image/jpeg,image/png,image/webp';
type DeLicencia = LicenciaDeImagen['kind'];
const LICENCIAS: readonly { readonly valor: DeLicencia; readonly texto: string }[] = [
  { valor: 'NO_EXTERNAL_LICENSE', texto: 'Es tuya o la hiciste para BE' },
  { valor: 'EXTERNAL', texto: 'Tiene la licencia de otra persona' },
];
/** Lo que falta de la licencia, según hasta dónde se llegó. */
const LO_DE_LA_LICENCIA: Readonly<Record<DeLicencia | 'NINGUNA', string>> = { NINGUNA: 'con qué licencia', NO_EXTERNAL_LICENSE: 'en qué términos se puede usar', EXTERNAL: 'el identificador y el nombre de su licencia' };
const esUnaDireccion = (texto: string): boolean => {
  try {
    return new URL(texto).protocol.startsWith('http');
  } catch {
    return false;
  }
};

interface DeUno {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly propio: EjercicioPropio;
  readonly ficha: FichaVisualDeEjercicio | null;
  readonly alGuardar: () => void;
  readonly alCerrar: () => void;
}

/** Cómo se guarda: la de uno tuyo y la de uno de BE no van por el mismo lado, y se declaran igual. */
export interface ComoSeGuarda {
  readonly guardando: boolean;
  readonly poner: (imagen: ImagenElegida, lo: LoQueSeDeclara) => Promise<Quedo | NoSePudo | null>;
  readonly retirar: () => Promise<Quedo | NoSePudo | null>;
  /** Al cerrar sin saber si quedó. */
  readonly alIrse: () => void;
}
interface LaVentana extends ComoSeGuarda {
  readonly nombre: string;
  readonly tiene: boolean;
  readonly alGuardar: () => void;
  readonly alCerrar: () => void;
}
function useComoSeGuarda({ token, sesionPerdida, propio, ficha }: DeUno): ComoSeGuarda {
  const { guardando, poner, retirar, alIrse } = useSuImagen(token, sesionPerdida);
  return { guardando, poner: (imagen, lo) => poner(propio, ficha, imagen, lo), retirar: () => retirar(propio, ficha), alIrse: () => void alIrse(propio.exerciseId) };
}

export function PonerImagen(de: DeUno) {
  return <VentanaDeLaImagen {...useComoSeGuarda(de)} nombre={de.propio.name} tiene={de.propio.image !== null} alGuardar={de.alGuardar} alCerrar={de.alCerrar} />;
}
export function RetirarImagen(de: DeUno) {
  return <VentanaSinLaImagen {...useComoSeGuarda(de)} nombre={de.propio.name} alGuardar={de.alGuardar} alCerrar={de.alCerrar} />;
}

export function VentanaDeLaImagen({ nombre, tiene, guardando, poner, alIrse, alGuardar, alCerrar }: Omit<LaVentana, 'retirar'>) {
  const id = useId();
  const [imagen, setImagen] = useState<ImagenElegida | null>(null);
  const [procedencia, setProcedencia] = useState<ProcedenciaDeMedio | null>(null);
  const [autoria, setAutoria] = useState('');
  const [alternativo, setAlternativo] = useState('');
  const [tipo, setTipo] = useState<DeLicencia | null>(null);
  const [terminos, setTerminos] = useState('');
  const [licencia, setLicencia] = useState({ id: '', label: '', url: '' });
  const [revisada, setRevisada] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Se mandó y no se sabe si quedó: sigue así hasta la próxima respuesta. */
  const [enDuda, setEnDuda] = useState(false);
  const [arriba, setArriba] = useState(false);
  const cerrar = () => {
    alIrse();
    alCerrar();
  };

  const elegir = async (archivo: File | undefined) => {
    if (!archivo || guardando) return;
    setError(null);
    const r = await revisarImagen(archivo);
    if (r.ok) setImagen(r.imagen);
    else setError(COPY.imagenInvalida);
  };
  const laLicencia = (): LicenciaDeImagen | null => {
    if (tipo === 'NO_EXTERNAL_LICENSE') return terminos.trim() ? { kind: tipo, usage: terminos.trim() } : null;
    if (tipo === 'EXTERNAL') return licencia.id.trim() && licencia.label.trim() ? { kind: tipo, id: licencia.id.trim(), label: licencia.label.trim(), url: licencia.url.trim() || null } : null;
    return null;
  };
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!imagen) return setError('Elegí la imagen.');
    const declarada = laLicencia();
    if (!procedencia || !autoria.trim() || !alternativo.trim() || !declarada) {
      const falta = [!procedencia && 'de dónde sale', !autoria.trim() && 'de quién es', !alternativo.trim() && 'qué muestra', !declarada && LO_DE_LA_LICENCIA[tipo ?? 'NINGUNA']];
      return setError(`Falta decir ${enumerarNombres(falta.filter((x) => x !== false))}.`);
    }
    if (licencia.url.trim() && !esUnaDireccion(licencia.url.trim())) return setError('La dirección de la licencia tiene que empezar con https://.');
    setError(null);
    const r = await poner(imagen, { procedencia, autoria: autoria.trim(), alternativo: alternativo.trim(), licencia: declarada, revision: revisada ? 'REVIEWED_BY_PROFESSIONAL' : 'PENDING_PROFESSIONAL_REVIEW' });
    if (!r) return;
    if ('noSePudo' in r) {
      setEnDuda(r.enDuda ?? false);
      return setError(r.noSePudo);
    }
    alGuardar();
  };
  const alSoltar = (e: DragEvent) => {
    e.preventDefault();
    setArriba(false);
    void elegir(e.dataTransfer.files[0]);
  };

  return (
    <Ventana
      titulo={tiene ? `Cambiar la imagen de «${nombre}»` : `La imagen de «${nombre}»`}
      ancho="grande"
      enviando={guardando}
      sinGuardar={imagen || procedencia || tipo || revisada || [autoria, alternativo, terminos, ...Object.values(licencia)].some((x) => x.trim()) ? 'la imagen' : null}
      enDuda={enDuda}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : 'Guardar la imagen'}
          </button>
        </>
      }
    >
      <form id={id} className="be-poner-imagen" onSubmit={(e) => void guardar(e)} noValidate>
        {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
        <label
          className="be-soltar"
          data-arriba={arriba ? '' : undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setArriba(true);
          }}
          onDragLeave={() => setArriba(false)}
          onDrop={alSoltar}
        >
          <input type="file" className="visualmente-oculto" accept={TIPOS} disabled={guardando} onChange={(e) => void elegir(e.target.files?.[0])} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {imagen ? <img src={imagen.vistaPrevia} alt="La imagen que elegiste, todavía sin guardar" /> : null}
          <span className="be-boton be-boton--secundario">{imagen ? 'Elegir otra' : COPY.elegirImagen}</span>
          <small>{imagen ? 'Todavía no se guardó.' : 'O soltala acá. JPG, PNG o WebP, de hasta 10 MB.'}</small>
        </label>
        <div className="be-formulario">
          <Pastillas etiqueta="¿De dónde sale?" aLaVista opciones={ProcedenciaDeMedioSchema.options.map((v) => ({ valor: v, texto: ETIQUETA_DE_PROCEDENCIA_DE_IMAGEN[v], apagada: guardando }))} elegidas={procedencia ? [procedencia] : []} alTocar={(v) => setProcedencia(alternar(procedencia, v))} />
          <Campo etiqueta={COPY.autoria} ayuda={COPY.ayudaDeAutoria} valor={autoria} alCambiar={setAutoria} maximo={TOPES.autoria} deshabilitado={guardando} />
          <Campo etiqueta="Qué muestra" ayuda={COPY.ayudaDeTextoAlternativo} valor={alternativo} alCambiar={setAlternativo} maximo={TOPES.alternativo} renglones={2} deshabilitado={guardando} />
          <Pastillas etiqueta={COPY.licencia} aLaVista opciones={LICENCIAS.map((l) => ({ ...l, apagada: guardando }))} elegidas={tipo ? [tipo] : []} alTocar={(v) => setTipo(alternar(tipo, v))} />
          {tipo === 'NO_EXTERNAL_LICENSE' ? <Campo etiqueta={COPY.terminosDeUso} ayuda="Cómo se puede usar. Por ejemplo: «Uso dentro de BE»." valor={terminos} alCambiar={setTerminos} maximo={TOPES.terminos} deshabilitado={guardando} /> : null}
          {tipo === 'EXTERNAL' ? (
            <>
              <Campo etiqueta={COPY.identificadorDeLicencia} ayuda="Por ejemplo: «CC-BY-SA-4.0»." valor={licencia.id} alCambiar={(v) => setLicencia({ ...licencia, id: v })} maximo={TOPES.licencia} deshabilitado={guardando} />
              <Campo etiqueta={COPY.nombreDeLicencia} valor={licencia.label} alCambiar={(v) => setLicencia({ ...licencia, label: v })} maximo={TOPES.nombreDeLicencia} deshabilitado={guardando} />
              <Campo etiqueta="Dirección de la licencia" opcional valor={licencia.url} alCambiar={(v) => setLicencia({ ...licencia, url: v })} maximo={TOPES.direccion} deshabilitado={guardando} />
            </>
          ) : null}
          <Casilla marcada={revisada} alCambiar={setRevisada} deshabilitada={guardando} detalle="Si no la marcás, queda como pendiente de revisión.">
            {COPY.revisada}
          </Casilla>
        </div>
      </form>
    </Ventana>
  );
}

export function VentanaSinLaImagen({ nombre, guardando, retirar, alIrse, alGuardar, alCerrar }: Omit<LaVentana, 'poner' | 'tiene'>) {
  const [error, setError] = useState<string | null>(null);
  const cerrar = () => {
    alIrse();
    alCerrar();
  };
  const confirmar = async () => {
    setError(null);
    const r = await retirar();
    if (!r) return;
    if ('noSePudo' in r) return setError(r.noSePudo);
    alGuardar();
  };
  return (
    <Ventana
      titulo={`Retirar la imagen de «${nombre}»`}
      ancho="chica"
      enviando={guardando}
      alCerrar={cerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" {...siNoEspera(guardando, () => void confirmar())}>
            {guardando ? 'Retirando…' : COPY.retirarImagen}
          </button>
        </>
      }
    >
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      <p>{COPY.confirmarRetiro}</p>
    </Ventana>
  );
}
