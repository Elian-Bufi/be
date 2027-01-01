'use client';

/**
 * El salón de un gimnasio en 3D: se arma, se guarda solo en BE y cada equipo puede ser una de las máquinas cargadas. El dibujo es el
 * motor (`components/gimnasio-3d.tsx`); acá está lo que es de BE: qué se guarda, cómo va, y qué máquina es cada equipo.
 */
import { SalonSchema, type Gimnasio, type Maquina, type Salon } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Gimnasio3D, type LoQueDice, type MandarAlGimnasio } from '../../../../components/gimnasio-3d';
import { Icono } from '../../../../components/icono';
import { useCambiosParaSalir } from '../../../../components/salida-segura';
import { temaAplicado } from '../../../../lib/apariencia';
import { cambiarLaDireccion } from '../../../../lib/direccion';
import { horaDelDia } from '../../../../lib/formato';
import { EsperandoSesion } from '../../../../lib/sesion';
import { useSesionRequerida } from '../../../../lib/sesion-requerida';
import { useSusMaquinas, useTusGimnasios } from '../../datos/maquinas';
import { useComoVa, useElSalon } from '../../datos/salon';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import { Falla } from '../../piezas/falla';
import { RUTA_DE_LAS_MAQUINAS } from '../lectura';
import { UnaMaquina } from '../una';
import type { ComoVa, Guardado } from './guardado';
import { comoEstan, cuantasFaltanUbicar, cuantosSinMaquina, paraElMotor, RUTA_DEL_SALON, rutaDelSalon, type ClasesDelSalon } from './reglas';
import { CrearDesdeElSalon, PorUbicar, QueMaquinaEs } from './unir';
import '../maquinas.css';
import './salon.css';

export function ElSalon() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA_DEL_SALON);
  if (!token) return <EsperandoSesion />;
  return <ElSalonDe token={token} sesionPerdida={sesionPerdida} />;
}

function ElSalonDe({ token, sesionPerdida }: { token: string; sesionPerdida: SesionPerdida }) {
  const parametros = useSearchParams();
  const { lectura, releer } = useTusGimnasios(token, sesionPerdida);
  const pedido = parametros.get('gimnasio');
  const gimnasios = lectura.tipo === 'lista' ? lectura.valor : null;
  const gimnasio = gimnasios ? (pedido ? gimnasios.find((g) => g.gymId === pedido) : gimnasios[0]) ?? null : null;
  if (gimnasio) return <Abierto key={gimnasio.gymId} token={token} sesionPerdida={sesionPerdida} gimnasio={gimnasio} maquina={parametros.get('maquina')} />;
  return (
    <div className="be-salon">
      <header className="be-salon__arriba">
        <Volver gymId={null} />
        <h1>El salón en 3D</h1>
      </header>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tu gimnasio')} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-salon__espera" aria-hidden="true" /> : null}
      {gimnasios ? (
        <div className="be-vacio">
          <p>{gimnasios.length === 0 ? 'Primero ponele nombre a tu gimnasio, en Máquinas.' : 'No encontramos ese gimnasio entre los tuyos.'}</p>
          <Enlace className="be-boton" href={RUTA_DE_LAS_MAQUINAS}>
            Ir a Máquinas
          </Enlace>
        </div>
      ) : null}
    </div>
  );
}

const Volver = ({ gymId }: { gymId: string | null }) => (
  <Enlace className="be-volver" href={gymId ? `${RUTA_DE_LAS_MAQUINAS}?gimnasio=${gymId}` : RUTA_DE_LAS_MAQUINAS}>
    <Icono nombre="izquierda" tamano={15} />
    Máquinas
  </Enlace>
);

/** Qué se está haciendo encima del salón. */
type Haciendo = { readonly que: 'elegir'; readonly equipo: number } | { readonly que: 'por-ubicar' } | { readonly que: 'crear' } | { readonly que: 'una'; readonly machineId: string };
const NINGUNA: readonly Maquina[] = [];

function Abierto({ token, sesionPerdida, gimnasio, maquina }: { token: string; sesionPerdida: SesionPerdida; gimnasio: Gimnasio; maquina: string | null }) {
  const mandar = useRef<MandarAlGimnasio | null>(null);
  const { lectura, releer } = useElSalon(token, gimnasio.gymId, sesionPerdida, (plan) => mandar.current?.('poner', { salon: plan, dice: 'Este salón se cambió desde otro lado: es el último que se guardó.' }));
  const guardado = lectura.tipo === 'lista' ? lectura.guardado : null;
  const va = useComoVa(guardado);
  const suyas = useSusMaquinas(token, gimnasio.gymId, sesionPerdida);
  const maquinas = suyas.lectura.tipo === 'lista' ? suyas.lectura.valor.items : NINGUNA;
  const hayMaquinas = suyas.lectura.tipo === 'lista';
  /** De qué se parte, si todavía no hay salón. */
  const [modelo, setModelo] = useState<'club' | 'vacio' | null>(null);
  const [clases, setClases] = useState<ClasesDelSalon | null>(null);
  const [haciendo, setHaciendo] = useState<Haciendo | null>(null);
  const estan = useMemo(() => comoEstan(va?.plan ?? null, maquinas), [va?.plan, maquinas]);
  const { porUbicar, sinMaquina, equipoDe } = estan;
  const cerrar = useCallback(() => setHaciendo(null), []);

  useCambiosParaSalir(!!va && va.estado !== 'guardado', 'el salón', guardado ? { sePuede: va?.estado !== 'choque' && va?.estado !== 'no-entra', ocupado: va?.estado === 'guardando', guardar: guardado.guardarYa } : null);

  /** La que se pidió ver desde la lista. Se atiende una vez: volver a abrir el marco no la vuelve a mostrar. */
  const pedida = useRef(maquina);
  const atender = useCallback(() => {
    const m = maquinas.find((x) => x.machineId === pedida.current);
    pedida.current = null;
    if (!m) return;
    cambiarLaDireccion(rutaDelSalon(gimnasio.gymId));
    const suyo = equipoDe.get(m.machineId);
    if (suyo !== undefined) mandar.current?.('mostrar', { equipo: suyo });
    else if (m.state === 'ACTIVE') mandar.current?.('ubicar', { maquina: { id: m.machineId, nombre: m.name } });
  }, [maquinas, equipoDe, gimnasio.gymId]);

  // Lo que cambia afuera del marco: las máquinas cargadas, y el claro o el oscuro.
  useEffect(() => {
    if (clases && hayMaquinas) mandar.current?.('maquinas', { maquinas: maquinas.map(paraElMotor) });
  }, [clases, hayMaquinas, maquinas]);
  useEffect(() => {
    if (!clases) return;
    const mira = new MutationObserver(() => mandar.current?.('noche', { noche: temaAplicado() !== 'claro' }));
    mira.observe(document.documentElement, { attributeFilter: ['data-tema'] });
    return () => mira.disconnect();
  }, [clases]);
  useEffect(() => {
    if (clases && hayMaquinas && pedida.current) atender();
  }, [clases, hayMaquinas, atender]);

  const alDecir = (d: LoQueDice) => {
    if (!guardado) return;
    if (d.que === 'pide') {
      setClases(null);
      return mandar.current?.('abrir', { salon: guardado.ver().plan, modelo, maquinas: maquinas.map(paraElMotor), noche: temaAplicado() !== 'claro', modo: guardado.ver().plan ? 'recorrer' : 'armar', nombre: gimnasio.name });
    }
    if (d.que === 'listo') return setClases(d.clases as ClasesDelSalon);
    if (d.que === 'cambio') {
      const r = SalonSchema.safeParse(d.salon);
      return r.success ? guardado.cambio(r.data) : guardado.noEntra('Esto último no se puede guardar así. Deshacelo y el salón se guarda.');
    }
    if (d.que === 'elegir' && typeof d.equipo === 'number') return setHaciendo({ que: 'elegir', equipo: d.equipo });
    if (d.que === 'maquina' && typeof d.maquina === 'string') return setHaciendo({ que: 'una', machineId: d.maquina });
  };
  /** Las que se acaban de crear: la lista puede tardar un dibujo en traerlas. */
  const recien = useRef(new Map<string, Maquina>());
  const unir = useCallback(
    (pares: readonly (readonly [number, Maquina])[], dice: string) => {
      for (const [, m] of pares) recien.current.set(m.machineId, m);
      const hay = new Map([...recien.current.values(), ...maquinas].map((m) => [m.machineId, m]));
      mandar.current?.('unir', { maquinas: [...hay.values()].map(paraElMotor), pares: pares.map(([q, m]) => [q, m.machineId]), dice });
    },
    [maquinas],
  );

  const empezar = va && !va.plan && !modelo;
  const abierta = haciendo?.que === 'una' ? (maquinas.find((m) => m.machineId === haciendo.machineId) ?? null) : null;
  const equipo = haciendo?.que === 'elegir' ? (va?.plan?.eq.find((q) => q.id === haciendo.equipo) ?? null) : null;
  const comun = { token, sesionPerdida, gimnasio, maquinas, clases: clases ?? {}, unir, alCerrar: cerrar };

  return (
    <div className="be-salon">
      <header className="be-salon__arriba">
        <Volver gymId={gimnasio.gymId} />
        <h1>{gimnasio.name}</h1>
        {va && !empezar ? <EstadoDelGuardado va={va} /> : null}
        {clases && hayMaquinas ? (
          <div className="be-salon__cuentas">
            {porUbicar.length > 0 ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'por-ubicar' })}>
                {cuantasFaltanUbicar(porUbicar.length)}
              </button>
            ) : null}
            {sinMaquina.length > 0 ? (
              <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'crear' })}>
                {cuantosSinMaquina(sinMaquina.length)}
              </button>
            ) : null}
            {porUbicar.length === 0 && sinMaquina.length === 0 && equipoDe.size > 0 ? <p className="be-nota">Cada equipo tiene su máquina</p> : null}
          </div>
        ) : null}
      </header>
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'el salón')} reintentar={() => void releer()} /> : null}
      {suyas.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(suyas.lectura.motivo, 'las máquinas')} reintentar={suyas.releer} /> : null}
      {guardado && va ? <SiNoSeGuardo va={va} guardado={guardado} verLaOtra={(plan) => mandar.current?.('poner', { salon: plan, dice: 'Es el que se guardó desde el otro lado. El tuyo está a un paso atrás.' })} /> : null}
      {lectura.tipo === 'cargando' ? <span className="be-espera be-salon__espera" aria-hidden="true" /> : null}
      {empezar ? (
        <div className="be-vacio">
          <p>Armalo como es: las paredes, los equipos y el lugar de cada uno. Después decís qué máquina es cada equipo, y quien escanea su código ve dónde está.</p>
          <div className="be-salon__desde">
            <button type="button" className="be-boton" onClick={() => setModelo('club')}>
              Empezar con un salón armado
            </button>
            <button type="button" className="be-boton be-boton--secundario" onClick={() => setModelo('vacio')}>
              Empezar vacío
            </button>
          </div>
        </div>
      ) : guardado ? (
        <Gimnasio3D para="salon" titulo={`El salón de ${gimnasio.name} en 3D`} mandar={mandar} alDecir={alDecir} className="be-salon__marco" />
      ) : null}
      {equipo ? <QueMaquinaEs key={equipo.id} {...comun} equipo={equipo} porUbicar={porUbicar} /> : null}
      {haciendo?.que === 'por-ubicar' ? <PorUbicar porUbicar={porUbicar} alCerrar={cerrar} alUbicar={(m) => { cerrar(); mandar.current?.('ubicar', { maquina: { id: m.machineId, nombre: m.name } }); }} /> : null}
      {haciendo?.que === 'crear' ? <CrearDesdeElSalon {...comun} equipos={sinMaquina} hayPorUbicar={porUbicar.length} releer={() => suyas.releer(true)} /> : null}
      {abierta ? (
        <UnaMaquina
          key={abierta.machineId}
          token={token}
          sesionPerdida={sesionPerdida}
          gimnasio={gimnasio}
          maquina={abierta}
          desdeElSalon
          alCerrar={(enDuda) => {
            cerrar();
            if (enDuda) suyas.releer(true);
          }}
          alQuedar={cerrar}
        />
      ) : null}
    </div>
  );
}

/** Siempre a la vista, y dicho cuando cambia. */
function EstadoDelGuardado({ va }: { va: ComoVa }) {
  const bien = va.estado === 'guardado';
  const yendo = va.estado === 'guardando' || va.estado === 'pendiente';
  return (
    <p className="be-salon__estado" role="status" data-estado={va.estado}>
      <Icono nombre={bien ? 'tilde' : yendo ? 'reloj' : 'aviso'} tamano={15} />
      {bien ? 'Guardado' : yendo ? 'Guardando…' : 'Sin guardar'}
    </p>
  );
}

function SiNoSeGuardo({ va, guardado, verLaOtra }: { va: ComoVa; guardado: Guardado; verLaOtra: (plan: Salon) => void }) {
  if (va.estado === 'choque' && va.otra)
    return (
      <div className="be-falla" role="alert">
        <Icono nombre="aviso" />
        <p>
          Este salón se guardó desde otro lado{va.otra.savedAt ? ` a las ${horaDelDia(new Date(va.otra.savedAt))}` : ''}, mientras lo cambiabas acá. Si dejás el tuyo, reemplaza al otro.
        </p>
        <button
          type="button"
          className="be-boton be-boton--secundario be-boton--compacto"
          onClick={() => {
            const plan = guardado.verLaOtra();
            if (plan) verLaOtra(plan);
          }}
        >
          Ver el otro
        </button>
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={guardado.dejarLaMia}>
          Dejar el mío
        </button>
      </div>
    );
  if ((va.estado !== 'falla' && va.estado !== 'no-entra') || !va.falla) return null;
  return <Falla texto={va.falla} {...(va.estado === 'falla' ? { reintentar: () => void guardado.guardarYa() } : {})} />;
}
