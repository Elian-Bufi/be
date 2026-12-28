'use client';

/**
 * Qué vista se mira: la de siempre, las de BE para empezar y las que guardaste (`vistas.ts`), y lo que se hace con ellas. Cambiar algo
 * de una no la cambia: queda «Sin guardar» hasta que se guarda.
 */
import { LARGO_MAXIMO_DEL_NOMBRE_DEL_ENFOQUE, type Enfoque } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { MenuDeAcciones, type AccionDelMenu } from '../../../../../components/menu-de-acciones';
import { useLoQueNoSePudo } from '../../../datos/guardar';
import type { NoSePudo } from '../../../datos/habituales';
import type { LasVistas } from '../../../datos/vistas';
import { Campo, Casilla } from '../../../piezas/campo';
import { Desplegable, type OpcionDelDesplegable } from '../../../piezas/desplegable';
import { Falla } from '../../../piezas/falla';
import { Novedad } from '../../../piezas/novedad';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { enUnaLista } from '../cabeza/lo-nuevo';
import { useFicha } from '../usar-ficha';
import { medidasDe } from './antropometria';
import { ejerciciosDe } from './entrenamiento';
import { lasDeSiempre, type Muestra } from './mirada';
import type { LosDatos } from './usar-datos';
import { bandasDe, contenidoDe, nombreDeLaBanda, sonLasMismas, vistasDeBe } from './vistas';

const LA_DE_SIEMPRE = 'siempre';
type QueSeHace = { readonly que: 'guardar' } | { readonly que: 'nombre' | 'borrar'; readonly vista: Enfoque };

export function LaVista({
  bandas,
  datos,
  vistas,
  poner,
  dejarEscritas,
}: {
  bandas: readonly Muestra[];
  datos: LosDatos;
  vistas: LasVistas;
  poner: (bandas: readonly Muestra[]) => void;
  /** Deja en la dirección las que se ven, aunque sean con las que se abre: cambiar eso no cambia lo que se mira. */
  dejarEscritas: () => void;
}) {
  const { areas, nombre: persona, avisar } = useFicha();
  const { guardadas, eleccion } = vistas;
  const { sesiones, tomas } = datos;
  const [ventana, setVentana] = useState<QueSeHace | null>(null);
  /** La última que se eligió: si después se cambia algo, es la que se puede volver a guardar. */
  const [ultima, setUltima] = useState<string | null>(null);

  const suyos = useMemo(() => ejerciciosDe(sesiones), [sesiones]);
  const comoSeLlama = useMemo(() => {
    const nombres = new Map(suyos.map((e) => [e.id, e.nombre]));
    return (id: string): string | null => nombres.get(id) ?? null;
  }, [suyos]);
  const deEntrada = useMemo(() => {
    const deBe = vistasDeBe({ areas, suyos, medidas: medidasDe(tomas).map((m) => m.codigo) });
    return [{ clave: LA_DE_SIEMPRE, nombre: 'La de siempre', bandas: lasDeSiempre(areas) }, ...deBe.map((v) => ({ ...v, clave: `be.${v.clave}` }))];
  }, [areas, suyos, tomas]);
  const tuyas = useMemo(() => {
    const ids = suyos.map((e) => e.id);
    return (guardadas.tipo === 'lista' ? guardadas.valor : []).map((vista) => {
      const { bandas: todas, sePierden } = bandasDe(vista.content, ids);
      const seVen = todas.filter((m) => areas.includes(m.area));
      return { clave: `tuya.${vista.setId}`, nombre: vista.name, vista, bandas: seVen, noSeVe: sePierden > 0 || seVen.length < todas.length };
    });
  }, [guardadas, suyos, areas]);

  const iguales = [...tuyas, ...deEntrada].filter((v) => sonLasMismas(v.bandas, bandas));
  const esta = iguales.find((v) => v.clave === ultima) ?? iguales.find((v) => v.clave === `tuya.${eleccion?.set.setId}`) ?? iguales[0] ?? null;
  const tuya = tuyas.find((v) => v.clave === esta?.clave) ?? null;
  const deAntes = esta ? null : (tuyas.find((v) => v.clave === ultima) ?? null);

  const queTrae = (de: readonly Muestra[]): string => enUnaLista(de.map((m, i) => (i === 0 ? nombreDeLaBanda(m, comoSeLlama) : enMinuscula(nombreDeLaBanda(m, comoSeLlama)))));
  const opciones: OpcionDelDesplegable<string>[] = [
    ...deEntrada.map((v) => ({ valor: v.clave, texto: v.nombre, detalle: queTrae(v.bandas), grupo: 'Para empezar' })),
    ...tuyas.map((v) => ({ valor: v.clave, texto: v.nombre, detalle: v.bandas.length > 0 ? queTrae(v.bandas) : 'Nada de lo que mira se ve con esta persona', grupo: 'Tuyas' })),
  ];

  const decir = async (r: Promise<object | null>, quedo: string, accion?: { readonly texto: string; readonly alTocar: () => void }): Promise<void> => {
    const como = await r;
    if (como) avisar('noSePudo' in como ? { texto: (como as NoSePudo).noSePudo } : { texto: quedo, accion });
  };
  const guardarLosCambios = async ({ vista }: { readonly vista: Enfoque }): Promise<void> => {
    const content = contenidoDe(bandas, comoSeLlama);
    if (!content) return;
    dejarEscritas();
    const r = await vistas.reemplazar(vista, vista.name, content);
    if (!r) return;
    if ('noSePudo' in r) return avisar({ texto: r.noSePudo });
    avisar({ texto: `«${vista.name}» quedó como la estás viendo.`, accion: { texto: 'Deshacer', alTocar: () => void decir(vistas.reemplazar(r.quedo, vista.name, vista.content), `«${vista.name}» volvió a ser la de antes.`) } });
  };

  const seAbreConEsta = tuya !== null && eleccion?.set.setId === tuya.vista.setId;
  const dejarDeAbrirla = (): void => {
    dejarEscritas();
    void decir(vistas.abrirConLaDeSiempre(), `${persona} se vuelve a abrir con la de siempre.`);
  };
  const acciones: AccionDelMenu[] = [
    ...(deAntes
      ? [
          {
            clave: 'cambios',
            texto: `Guardar los cambios en «${deAntes.nombre}»`,
            icono: <Icono nombre="tilde" tamano={18} />,
            detalle: deAntes.vista.choices > 0 ? `Se abre con ella en ${enPersonasOPlanes(deAntes.vista.choices)}: cambia ahí también` : null,
            noSePuede: deAntes.noSeVe ? 'Tiene algo que acá no se ve y se perdería: guardala como otra' : vistas.guardando ? 'Se está guardando' : null,
            alElegir: () => void guardarLosCambios(deAntes),
          },
        ]
      : []),
    { clave: 'guardar', texto: 'Guardar como una vista nueva', icono: <Icono nombre="mas" tamano={18} />, noSePuede: tuya ? `Ya la tenés: es «${tuya.nombre}»` : null, alElegir: () => setVentana({ que: 'guardar' }) },
    ...(tuya
      ? [
          seAbreConEsta
            ? { clave: 'abrir', texto: 'Dejar de abrirla con esta vista', icono: <Icono nombre="cerrar" tamano={18} />, detalle: `${persona} se vuelve a abrir con la de siempre`, alElegir: dejarDeAbrirla }
            : { clave: 'abrir', texto: `Abrir siempre a ${persona} con esta vista`, icono: <Icono nombre="tilde" tamano={18} />, alElegir: () => void decir(vistas.abrirCon(tuya.vista.setId), `Desde ahora, ${persona} se abre con «${tuya.nombre}».`) },
          { clave: 'nombre', texto: 'Cambiar el nombre', icono: <Icono nombre="texto" tamano={18} />, alElegir: () => setVentana({ que: 'nombre', vista: tuya.vista }) },
          { clave: 'borrar', texto: 'Borrar la vista', icono: <Icono nombre="cerrar" tamano={18} />, alElegir: () => setVentana({ que: 'borrar', vista: tuya.vista }) },
        ]
      : []),
  ];

  return (
    <div className="be-general__vista">
      <Desplegable
        etiqueta="Qué vista se mira"
        valor={esta?.clave ?? null}
        sinElegir="Sin guardar"
        opciones={opciones}
        alElegir={(clave) => {
          const cual = [...deEntrada, ...tuyas].find((v) => v.clave === clave);
          if (!cual) return;
          if (cual.bandas.length === 0) return avisar({ texto: `«${cual.nombre}» no mira nada que se vea con esta persona.` });
          setUltima(clave);
          poner(cual.bandas);
        }}
      />
      <MenuDeAcciones rotulo="Guardar o cambiar la vista" acciones={acciones} alineado="izquierda" />
      {ventana?.que === 'guardar' ? (
        <Guardar
          persona={persona}
          bandas={bandas}
          nombres={tuyas.map((v) => v.nombre)}
          queTrae={queTrae}
          vistas={vistas}
          comoSeLlama={comoSeLlama}
          alGuardar={(v) => {
            setUltima(`tuya.${v.setId}`);
            setVentana(null);
          }}
          alCerrar={() => setVentana(null)}
        />
      ) : null}
      {ventana?.que === 'nombre' ? <CambiarElNombre vista={ventana.vista} nombres={tuyas.map((v) => v.nombre)} vistas={vistas} alCerrar={() => setVentana(null)} /> : null}
      {ventana?.que === 'borrar' ? <Borrar vista={ventana.vista} vistas={vistas} antesDeBorrar={dejarEscritas} alCerrar={() => setVentana(null)} /> : null}
    </div>
  );
}

/** «1RM estimado» y «RIR» quedan como son. */
const enMinuscula = (texto: string): string => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(texto) ? texto.charAt(0).toLocaleLowerCase('es') + texto.slice(1) : texto);
/** Lo que cuenta la API son personas y planes, sin decir cuáles. */
const enPersonasOPlanes = (n: number): string => (n === 1 ? 'una persona o plan' : `${n} personas o planes`);

/** `permitido`: uno que ya está y se puede volver a mandar, porque es el mismo. */
function useNombre(antes: string, nombres: readonly string[], permitido = antes) {
  const [nombre, setNombre] = useState(antes);
  const [error, setError] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const n = nombre.trim();
  const igual = (a: string, b: string): boolean => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;
  /** El nombre, si sirve; si no, dice por qué y vuelve al campo. */
  const elNombre = (): string | null => {
    const falta = n === '' ? 'Escribí un nombre: así la encontrás después.' : nombres.some((x) => x !== permitido && igual(x, n)) ? 'Ya tenés una vista con ese nombre.' : null;
    setError(falta);
    if (!falta) return n;
    campo.current?.focus();
    return null;
  };
  return { nombre, n, error, campo, elNombre, escribir: (v: string) => (setNombre(v), setError(null)) };
}

function Guardar({
  persona,
  bandas,
  nombres,
  queTrae,
  vistas,
  comoSeLlama,
  alGuardar,
  alCerrar,
}: {
  persona: string;
  bandas: readonly Muestra[];
  nombres: readonly string[];
  queTrae: (de: readonly Muestra[]) => string;
  vistas: LasVistas;
  comoSeLlama: (id: string) => string | null;
  alGuardar: (v: Enfoque) => void;
  alCerrar: () => void;
}) {
  const { avisar } = useFicha();
  const id = useId();
  /** Cuál es esta ventana: lo que otra dejó en duda es otra vista. */
  const [ventana] = useState<object>(() => ({}));
  /** Con qué nombre se mandó la que no se sabe si quedó: si quedó, ya está en la lista, y reintentar es la misma. */
  const [mandada, setMandada] = useState<string | null>(null);
  const campo = useNombre('', nombres, mandada ?? '');
  const [siempre, setSiempre] = useState(false);
  const [quedo, setQuedo] = useState<string | null>(null);
  const { falla, enDuda, anotar, ocultar, aclarar } = useLoQueNoSePudo();
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (vistas.guardando) return;
    const nombre = campo.elNombre();
    const content = contenidoDe(bandas, comoSeLlama);
    if (!nombre || !content) return;
    ocultar();
    setQuedo(null);
    const r = await vistas.crear(nombre, content, ventana);
    if (!r) return;
    if ('noSePudo' in r) {
      setMandada((antes) => (r.enDuda ? (antes ?? nombre) : null));
      return anotar(r);
    }
    aclarar();
    setMandada(null);
    if (r.conLoDeAntes) return setQuedo(`Quedó guardada «${r.quedo.name}», como la habías mandado antes del corte. El nombre nuevo sigue acá: si la guardás, es otra vista. Para que quede una sola, cerrá y cambiale el nombre.`);
    const abre = siempre ? await vistas.abrirCon(r.quedo.setId) : null;
    if (siempre && !abre) return;
    // La vista ya quedó: si lo otro no, se dice eso y no que falló todo.
    avisar({ texto: abre && 'noSePudo' in abre ? `Se guardó «${r.quedo.name}», pero no quedó que ${persona} se abra con ella. ${abre.noSePudo}` : abre ? `Se guardó «${r.quedo.name}», y ${persona} se abre con ella.` : `Se guardó «${r.quedo.name}».` });
    alGuardar(r.quedo);
  };
  return (
    <Ventana
      titulo="Guardar la vista"
      bajada="Se guarda qué mirás, no los datos de nadie: la podés usar con cualquier persona."
      ancho="chica"
      enviando={vistas.guardando}
      sinGuardar={campo.n || enDuda ? 'la vista' : null}
      enDuda={enDuda}
      enfocar={campo.campo}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={vistas.guardando || undefined}>
            {vistas.guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void guardar(e)} noValidate>
        <Campo etiqueta="Nombre" valor={campo.nombre} maximo={LARGO_MAXIMO_DEL_NOMBRE_DEL_ENFOQUE} referencia={campo.campo} error={campo.error} deshabilitado={vistas.guardando} alCambiar={campo.escribir} ayuda="Sin el nombre de una persona ni nada de su salud." />
        <p>
          <strong>Trae</strong> {enMinuscula(queTrae(bandas))}.
        </p>
        <Casilla marcada={siempre} alCambiar={setSiempre} deshabilitada={vistas.guardando}>
          Abrir siempre a {persona} con esta vista
        </Casilla>
        {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
        <Novedad dice={quedo} />
      </form>
    </Ventana>
  );
}

function CambiarElNombre({ vista, nombres, vistas, alCerrar }: { vista: Enfoque; nombres: readonly string[]; vistas: LasVistas; alCerrar: () => void }) {
  const { avisar } = useFicha();
  const id = useId();
  const campo = useNombre(vista.name, nombres);
  const [noSePudo, setNoSePudo] = useState<string | null>(null);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (vistas.guardando) return;
    const nombre = campo.elNombre();
    if (!nombre) return;
    if (nombre === vista.name) return alCerrar();
    setNoSePudo(null);
    const r = await vistas.reemplazar(vista, nombre, vista.content);
    if (!r) return;
    if ('noSePudo' in r) return setNoSePudo(r.noSePudo);
    avisar({ texto: `Ahora se llama «${r.quedo.name}».` });
    alCerrar();
  };
  return (
    <Ventana
      titulo="Cambiar el nombre"
      ancho="chica"
      enviando={vistas.guardando}
      sinGuardar={campo.n !== vista.name ? 'el nombre' : null}
      enfocar={campo.campo}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={vistas.guardando || undefined}>
            {vistas.guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void guardar(e)} noValidate>
        <Campo etiqueta="Nombre" valor={campo.nombre} maximo={LARGO_MAXIMO_DEL_NOMBRE_DEL_ENFOQUE} referencia={campo.campo} error={campo.error} deshabilitado={vistas.guardando} alCambiar={campo.escribir} />
        {noSePudo ? <Falla texto={noSePudo} alCerrar={() => setNoSePudo(null)} /> : null}
      </form>
    </Ventana>
  );
}

function Borrar({ vista, vistas, antesDeBorrar, alCerrar }: { vista: Enfoque; vistas: LasVistas; antesDeBorrar: () => void; alCerrar: () => void }) {
  const { avisar } = useFicha();
  const [noSePudo, setNoSePudo] = useState<string | null>(null);
  const borrar = async () => {
    setNoSePudo(null);
    antesDeBorrar();
    const r = await vistas.borrar(vista.setId);
    if (!r) return;
    if ('noSePudo' in r) return setNoSePudo(r.noSePudo);
    avisar({ texto: `Se borró «${vista.name}».` });
    alCerrar();
  };
  return (
    <Ventana
      titulo={`¿Borrar «${vista.name}»?`}
      ancho="chica"
      enviando={vistas.guardando}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          <button type="button" className="be-boton" disabled={vistas.guardando} onClick={() => void borrar()}>
            {vistas.guardando ? 'Borrando…' : 'Borrar la vista'}
          </button>
        </>
      }
    >
      <p>
        {vista.choices > 0 ? `Se abre con ella en ${enPersonasOPlanes(vista.choices)}: ahí se vuelve a la de siempre. ` : ''}
        Se borra la vista y no los datos de nadie. No se puede deshacer.
      </p>
      {noSePudo ? <Falla texto={noSePudo} alCerrar={() => setNoSePudo(null)} /> : null}
    </Ventana>
  );
}
