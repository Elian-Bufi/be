'use client';

/**
 * Qué máquina es cada equipo del salón: se elige una de las cargadas, se la crea con el nombre del equipo, o se crean de una vez las de
 * todos los que no tienen. La unión va en el salón y se guarda con él.
 */
import { codigoALaVista, TOPES_DE_LAS_MAQUINAS, type EquipoDelSalon, type Gimnasio, type Maquina } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { useElCatalogo } from '../../datos/catalogo';
import { useLoQueNoSePudo } from '../../datos/guardar';
import { useCambiarGimnasios } from '../../datos/maquinas';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Casilla } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { Cancelar, Ventana } from '../../piezas/ventana';
import { cuantasMaquinas, queSeHace, unosPocos } from '../lectura';
import { cuantasFaltanUbicar, enTandas, maquinasDesdeElSalon, primeroLasParecidas, siSeVeElPlano, type ClasesDelSalon, type DesdeElSalon } from './reglas';

interface Comun {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly gimnasio: Gimnasio;
  readonly maquinas: readonly Maquina[];
  readonly clases: ClasesDelSalon;
  readonly unir: (pares: readonly (readonly [number, Maquina])[], dice: string) => void;
  readonly alCerrar: () => void;
}

/** Las máquinas, para elegir una. */
function Elegir({ titulo, maquinas, alElegir, quieto = false }: { titulo: string | null; maquinas: readonly Maquina[]; alElegir: (m: Maquina) => void; quieto?: boolean }) {
  if (maquinas.length === 0) return null;
  return (
    <section className="be-unir__grupo">
      {titulo ? <h3>{titulo}</h3> : null}
      <div className="be-opciones">
        {maquinas.map((m) => (
          <button key={m.machineId} type="button" className="be-opcion be-unir__una" disabled={quieto} onClick={() => alElegir(m)}>
            <span>
              <strong>{m.name}</strong>
              <small>{[m.spot, queSeHace(m)].filter(Boolean).join(' · ') || `Código ${codigoALaVista(m.code)}`}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Se tocó un equipo del salón que no tiene máquina. */
export function QueMaquinaEs({ token, sesionPerdida, gimnasio, maquinas, clases, unir, alCerrar, equipo, porUbicar }: Comun & { readonly equipo: EquipoDelSalon; readonly porUbicar: readonly Maquina[] }) {
  const clase = clases[equipo.k];
  const { parecidas, otras } = useMemo(() => primeroLasParecidas(porUbicar, clase), [porUbicar, clase]);
  const catalogo = useElCatalogo(token, sesionPerdida);
  const nueva = useMemo(() => (catalogo.lectura.tipo === 'lista' ? (maquinasDesdeElSalon([equipo], clases, catalogo.lectura.valor.ejercicios, maquinas).nuevas[0] ?? null) : null), [catalogo.lectura, equipo, clases, maquinas]);
  const { guardando, sumar } = useCambiarGimnasios(token, sesionPerdida);
  const { falla, enDuda, anotar, ocultar, aclarar } = useLoQueNoSePudo();
  /** Lo que se mandó: con la duda en pie se reintenta eso. */
  const mandada = useRef<DesdeElSalon | null>(null);
  const llena = maquinas.length >= TOPES_DE_LAS_MAQUINAS.porGimnasio;
  const nombre = clase?.nombre ?? 'Este equipo';
  const elegir = (m: Maquina) => {
    unir([[equipo.id, m]], `«${m.name}», en su lugar`);
    alCerrar();
  };
  const crear = async () => {
    const va = enDuda ? mandada.current : nueva;
    if (!va || guardando) return;
    ocultar();
    mandada.current = va;
    const r = await sumar(gimnasio.gymId, [va.maquina]);
    if (!r) return;
    if ('noSePudo' in r) return anotar(r);
    aclarar();
    if (r[0]) elegir(r[0]);
  };
  return (
    <Ventana
      titulo="¿Qué máquina es?"
      bajada={`${nombre}, en el salón. ${siSeVeElPlano(gimnasio)}`}
      enviando={guardando}
      sinGuardar={enDuda ? 'la máquina nueva' : null}
      enDuda={enDuda}
      alCerrar={alCerrar}
      pie={
        <>
          <Cancelar />
          {nueva && !llena ? (
            <button type="button" className="be-boton" aria-disabled={guardando || undefined} onClick={() => void crear()}>
              {guardando ? 'Creando…' : enDuda ? 'Reintentar' : `Crear «${nueva.maquina.name}»`}
            </button>
          ) : null}
        </>
      }
    >
      {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
      <Elegir titulo={otras.length > 0 && parecidas.length > 0 ? 'Se parecen' : null} maquinas={parecidas} alElegir={elegir} quieto={guardando || enDuda} />
      <Elegir titulo={parecidas.length > 0 ? 'Las demás sin ubicar' : null} maquinas={otras} alElegir={elegir} quieto={guardando || enDuda} />
      {porUbicar.length === 0 ? <p>{maquinas.length === 0 ? 'Este gimnasio todavía no tiene máquinas cargadas.' : 'Las que están cargadas ya tienen su lugar.'}</p> : null}
      {catalogo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(catalogo.lectura.motivo, 'el catálogo')} reintentar={catalogo.releer} /> : null}
      {nueva && !llena ? <p className="be-nota be-unir__nota">Si es otra, creala: queda con su código y muestra {unosPocos(nueva.muestra)}. Después le cambiás lo que quieras.</p> : null}
      {catalogo.lectura.tipo === 'lista' && !nueva ? <p className="be-nota be-unir__nota">En el catálogo no hay un ejercicio que se haga acá. Creala desde Máquinas, elegí qué se hace en ella y volvé a ubicarla.</p> : null}
      {llena ? <p className="be-nota be-unir__nota">El gimnasio llegó a {TOPES_DE_LAS_MAQUINAS.porGimnasio} máquinas: no entran más.</p> : null}
    </Ventana>
  );
}

/** Las cargadas que no están en el salón. */
export function PorUbicar({ gimnasio, porUbicar, alUbicar, alCerrar }: { gimnasio: Gimnasio; porUbicar: readonly Maquina[]; alUbicar: (m: Maquina) => void; alCerrar: () => void }) {
  return (
    <Ventana titulo={cuantasFaltanUbicar(porUbicar.length)} bajada={`Elegí una y después tocá en el salón el equipo que es. ${siSeVeElPlano(gimnasio)}`} alCerrar={alCerrar} pie={<Cancelar />}>
      <Elegir titulo={null} maquinas={porUbicar} alElegir={alUbicar} />
    </Ventana>
  );
}

/** De los equipos que no tienen, sus máquinas: se crean juntas y quedan unidas. */
export function CrearDesdeElSalon({ token, sesionPerdida, gimnasio, maquinas, clases, unir, alCerrar, equipos, hayPorUbicar, releer }: Comun & { readonly equipos: readonly EquipoDelSalon[]; readonly hayPorUbicar: number; readonly releer: () => void }) {
  const catalogo = useElCatalogo(token, sesionPerdida);
  /** Lo que se ofrece queda quieto mientras se crean: cada tanda que entra lo cambiaría. */
  const [fija, setFija] = useState<readonly DesdeElSalon[] | null>(null);
  const [hechas, setHechas] = useState<ReadonlySet<number>>(new Set());
  const [afuera, setAfuera] = useState<ReadonlySet<number>>(new Set());
  const { guardando, sumar } = useCambiarGimnasios(token, sesionPerdida);
  const { falla, enDuda, anotar, ocultar, aclarar } = useLoQueNoSePudo();
  const ahora = useMemo(() => (catalogo.lectura.tipo === 'lista' ? maquinasDesdeElSalon(equipos, clases, catalogo.lectura.valor.ejercicios, maquinas) : null), [catalogo.lectura, equipos, clases, maquinas]);
  const nuevas = (fija ?? ahora?.nuevas ?? []).filter((n) => !hechas.has(n.equipo));
  const lugar = TOPES_DE_LAS_MAQUINAS.porGimnasio - maquinas.length;
  const van = nuevas.filter((n) => !afuera.has(n.equipo));
  const quieto = guardando || enDuda;
  const noEntran = van.length > lugar;

  const crear = async () => {
    if (guardando || van.length === 0 || noEntran) return;
    ocultar();
    setFija(fija ?? nuevas);
    let todas = 0;
    // Cada tanda que queda se une enseguida: si la siguiente no sale, no hay máquinas creadas sin su equipo.
    for (const tanda of enTandas(van)) {
      const r = await sumar(gimnasio.gymId, tanda.map((n) => n.maquina));
      if (!r) return;
      if ('noSePudo' in r) return anotar(r);
      aclarar();
      todas += r.length;
      unir(
        tanda.flatMap((n, i) => (r[i] ? [[n.equipo, r[i]] as const] : [])),
        `${cuantasMaquinas(todas)}, cada una con su código`,
      );
      setHechas((h) => new Set([...h, ...tanda.map((n) => n.equipo)]));
    }
    alCerrar();
  };
  const cerrar = () => {
    if (enDuda) releer();
    alCerrar();
  };
  return (
    <Ventana
      titulo="Crear las máquinas del salón"
      bajada={`Una por cada equipo que no tiene, con su código para pegar. ${siSeVeElPlano(gimnasio)} Lo demás se cambia después.`}
      ancho="grande"
      enviando={guardando}
      sinGuardar={enDuda ? 'las máquinas' : null}
      enDuda={enDuda}
      alCerrar={cerrar}
      pie={
        <>
          <p className="be-nota be-ventana__estado" role="status">
            {noEntran ? `En el gimnasio entran ${cuantasMaquinas(Math.max(0, lugar))} más.` : ''}
          </p>
          <Cancelar />
          <button type="button" className="be-boton" aria-disabled={guardando || van.length === 0 || noEntran || undefined} onClick={() => void crear()}>
            {guardando ? 'Creando…' : enDuda ? 'Reintentar' : van.length > 0 ? `Crear ${cuantasMaquinas(van.length)}` : 'Crear'}
          </button>
        </>
      }
    >
      {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
      {hayPorUbicar > 0 && !fija ? <p className="be-unir__nota">{hayPorUbicar === 1 ? 'Hay una máquina cargada sin ubicar.' : `Hay ${cuantasMaquinas(hayPorUbicar)} cargadas sin ubicar.`} A los equipos que ya son una de esas, sacales la marca: si no, quedan repetidas.</p> : null}
      {catalogo.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(catalogo.lectura.motivo, 'el catálogo')} reintentar={catalogo.releer} /> : null}
      {catalogo.lectura.tipo === 'cargando' ? <span className="be-espera be-unir__espera" aria-hidden="true" /> : null}
      {nuevas.length > 1 ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={quieto || undefined} onClick={() => (quieto ? undefined : setAfuera(van.length > 0 ? new Set(nuevas.map((n) => n.equipo)) : new Set()))}>
          {van.length > 0 ? 'Desmarcar todas' : 'Marcar todas'}
        </button>
      ) : null}
      <ul className="be-unir__lista">
        {nuevas.map((n) => (
          <li key={n.equipo}>
            <Casilla
              marcada={!afuera.has(n.equipo)}
              deshabilitada={quieto}
              detalle={unosPocos(n.muestra)}
              alCambiar={(si) => {
                const otros = new Set(afuera);
                if (si) otros.delete(n.equipo);
                else otros.add(n.equipo);
                setAfuera(otros);
              }}
            >
              {n.maquina.name}
            </Casilla>
          </li>
        ))}
      </ul>
      {ahora && ahora.sinEjercicio.length > 0 && !fija ? <p className="be-nota be-unir__nota">En el catálogo no hay un ejercicio para {ahora.sinEjercicio.join(', ')}: esas se crean desde Máquinas, eligiendo qué se hace en cada una.</p> : null}
    </Ventana>
  );
}
