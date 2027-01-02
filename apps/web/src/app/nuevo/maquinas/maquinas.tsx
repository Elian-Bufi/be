'use client';

/**
 * Máquinas: las de tu gimnasio, cada una con un código que se pega y se escanea. Se suman varias de una vez, se corrigen de a una y se
 * imprimen todas juntas. De cada una se ve cuántas veces se abrió: es una cuenta de veces, y no dice de quién.
 */
import { seLeeEnLaMaquina, TOPES_DE_LAS_MAQUINAS, type Gimnasio, type Maquina } from '@be/domain';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { cambiarLaDireccion, loQueDiceLaDireccion } from '../../../lib/direccion';
import { EsperandoSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { useLoQueNoSePudo } from '../datos/guardar';
import { useCambiarGimnasios, useSusMaquinas, useTusGimnasios } from '../datos/maquinas';
import { useLosEjercicios, type LosEjercicios } from '../datos/plantillas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { Aviso, useAviso } from '../piezas/aviso';
import { Campo, Casilla } from '../piezas/campo';
import { Falla } from '../piezas/falla';
import { FotoDelEjercicio } from '../piezas/foto';
import { Segmento } from '../piezas/segmento';
import { Cancelar, Ventana } from '../piezas/ventana';
import { ImprimirCodigos } from './hoja';
import { cuantasMaquinas, cuantoSeAbrio, enOrden, loQueVeQuienEscanea, queSeHace, RUTA_DE_LAS_MAQUINAS as RUTA } from './lectura';
import { rutaDelSalon } from './salon/reglas';
import { SumarMaquinas } from './sumar';
import { UnaMaquina } from './una';
import './maquinas.css';

export function Maquinas() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  if (!token) return <EsperandoSesion />;
  return <LasMaquinas token={token} sesionPerdida={sesionPerdida} />;
}

type Haciendo = { readonly que: 'sumar' } | { readonly que: 'imprimir' } | { readonly que: 'gimnasio'; readonly cual: Gimnasio | null } | { readonly que: 'una'; readonly machineId: string };

function LasMaquinas({ token, sesionPerdida }: { token: string; sesionPerdida: SesionPerdida }) {
  const { lectura, releer } = useTusGimnasios(token, sesionPerdida);
  // El gimnasio elegido va en la dirección: al volver del salón se sigue en el mismo.
  const [elegido, setSoloElegido] = useState<string | null>(() => loQueDiceLaDireccion().get('gimnasio'));
  const setElegido = (gymId: string) => {
    setSoloElegido(gymId);
    cambiarLaDireccion(`${RUTA}?gimnasio=${gymId}`);
  };
  const [haciendo, setHaciendo] = useState<Haciendo | null>(null);
  const { aviso, avisar, cerrar: cerrarElAviso } = useAviso(RUTA);
  const gimnasios = lectura.tipo === 'lista' ? lectura.valor : null;
  const gimnasio = gimnasios?.find((g) => g.gymId === elegido) ?? gimnasios?.[0] ?? null;
  const suyas = useSusMaquinas(token, gimnasio?.gymId ?? null, sesionPerdida);
  const hay = suyas.lectura.tipo === 'lista' ? suyas.lectura.valor : null;
  const { enUso, retiradas } = useMemo(() => enOrden(hay?.items ?? []), [hay]);
  const fichas = useLosEjercicios(token, useMemo(() => [...new Set([...enUso, ...retiradas].flatMap((m) => m.exercises.slice(0, 1).map((e) => e.exerciseId)))], [enUso, retiradas]), sesionPerdida);
  const cerrar = () => setHaciendo(null);
  const abierta = haciendo?.que === 'una' ? (hay?.items.find((m) => m.machineId === haciendo.machineId) ?? null) : null;
  const leyendo = lectura.tipo === 'cargando' || (gimnasio !== null && suyas.lectura.tipo === 'cargando');
  const lugar = TOPES_DE_LAS_MAQUINAS.porGimnasio - (hay?.items.length ?? 0);
  const lista = { token, sesionPerdida, fichas, alAbrir: (m: Maquina) => setHaciendo({ que: 'una', machineId: m.machineId }) };

  return (
    <>
      <header className="be-cabeza">
        <h1>Máquinas</h1>
        <p className="be-nota" role="status">
          {hay && !leyendo && enUso.length > 0 ? cuantasMaquinas(enUso.length) : ''}
        </p>
        {gimnasio ? (
          <div className="be-cabeza__acciones">
            {enUso.length > 0 ? (
              <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'imprimir' })}>
                <Icono nombre="descargar" tamano={18} />
                Imprimir los códigos
              </button>
            ) : null}
            <button type="button" className="be-boton" aria-haspopup="dialog" disabled={!hay || lugar <= 0} onClick={() => setHaciendo({ que: 'sumar' })}>
              <Icono nombre="mas" tamano={18} />
              Sumar máquinas
            </button>
          </div>
        ) : null}
      </header>
      {hay && lugar <= 0 ? <p className="be-nota">Llegó a {TOPES_DE_LAS_MAQUINAS.porGimnasio} máquinas, contando las que están fuera de uso: no entran más.</p> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tu gimnasio')} reintentar={releer} /> : null}
      {suyas.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(suyas.lectura.motivo, 'las máquinas')} reintentar={suyas.releer} /> : null}
      {suyas.lectura.tipo === 'lista' && suyas.lectura.sinActualizar !== undefined ? <Falla texto="No se pudo actualizar: son las de la última vez que se leyó." reintentar={() => suyas.releer(true)} /> : null}
      {gimnasios && gimnasio ? (
        <div className="be-maquinas__gimnasio">
          {gimnasios.length > 1 ? <Segmento etiqueta="Qué gimnasio" valor={gimnasio.gymId} opciones={gimnasios.map((g) => ({ valor: g.gymId, texto: g.name }))} alElegir={setElegido} /> : <h2>{gimnasio.name}</h2>}
          <Enlace className="be-boton be-boton--secundario be-boton--compacto" href={rutaDelSalon(gimnasio.gymId)}>
            <Icono nombre="ver" tamano={15} />
            El salón en 3D
          </Enlace>
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'gimnasio', cual: gimnasio })}>
            Cambiar el nombre
          </button>
          {gimnasios.length < TOPES_DE_LAS_MAQUINAS.gimnasios ? (
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'gimnasio', cual: null })}>
              Otro gimnasio
            </button>
          ) : null}
        </div>
      ) : null}
      {gimnasio ? <ElPlano key={gimnasio.gymId} token={token} sesionPerdida={sesionPerdida} gimnasio={gimnasio} alQuedar={(dice) => avisar({ texto: dice })} alDudar={() => releer(true)} /> : null}
      {leyendo ? (
        <div className="be-maquinas" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="be-espera be-maquina--espera" />
          ))}
        </div>
      ) : null}
      {gimnasios && !gimnasio ? (
        <div className="be-vacio">
          <p>Cada máquina lleva un código pegado. Quien lo escanea ve cómo se hace el ejercicio y qué músculos trabaja, sin tener cuenta.</p>
          <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setHaciendo({ que: 'gimnasio', cual: null })}>
            Empezar con mi gimnasio
          </button>
        </div>
      ) : null}
      {hay && !leyendo && enUso.length === 0 ? (
        <div className="be-vacio">
          <p>{retiradas.length > 0 ? 'No hay ninguna en uso.' : 'Todavía no tiene máquinas. Marcá en el catálogo las que hay, o armá el salón en 3D y se crean desde ahí, todas juntas. Cada una queda con su código.'}</p>
        </div>
      ) : null}
      {enUso.length > 0 && !leyendo ? <Lista {...lista} maquinas={enUso} /> : null}
      {retiradas.length > 0 && !leyendo ? (
        <section className="be-seccion" aria-labelledby="titulo-retiradas">
          <h2 id="titulo-retiradas">Fuera de uso</h2>
          <p className="be-nota">Su código dejó de abrir. Si volvés a ponerla, sirve el mismo que tiene pegado.</p>
          <Lista {...lista} maquinas={retiradas} />
        </section>
      ) : null}
      {haciendo?.que === 'gimnasio' ? (
        <NombreDelGimnasio
          token={token}
          sesionPerdida={sesionPerdida}
          cual={haciendo.cual}
          alCerrar={(enDuda) => {
            cerrar();
            if (enDuda) releer(true);
          }}
          alQuedar={(g) => {
            cerrar();
            setElegido(g.gymId);
          }}
        />
      ) : null}
      {haciendo?.que === 'sumar' && gimnasio ? (
        <SumarMaquinas
          token={token}
          sesionPerdida={sesionPerdida}
          gimnasio={gimnasio}
          lugar={lugar}
          alCerrar={(enDuda) => {
            cerrar();
            if (enDuda) suyas.releer(true);
          }}
          alQuedar={(sumadas) => {
            cerrar();
            avisar({ texto: sumadas.length === 1 ? `Sumaste «${sumadas[0]!.name}».` : `Sumaste ${cuantasMaquinas(sumadas.length)}.` });
          }}
        />
      ) : null}
      {haciendo?.que === 'imprimir' && gimnasio ? <ImprimirCodigos gimnasio={gimnasio.name} maquinas={enUso} alCerrar={cerrar} /> : null}
      {abierta && gimnasio ? (
        <UnaMaquina
          key={abierta.machineId}
          token={token}
          sesionPerdida={sesionPerdida}
          gimnasio={gimnasio}
          maquina={abierta}
          alCerrar={(enDuda) => {
            cerrar();
            if (enDuda) suyas.releer(true);
          }}
          alQuedar={(dice) => {
            cerrar();
            avisar({ texto: dice });
          }}
        />
      ) : null}
      <Aviso aviso={aviso} alCerrar={cerrarElAviso} />
    </>
  );
}

function Lista({ token, sesionPerdida, fichas, maquinas, alAbrir }: { token: string; sesionPerdida: SesionPerdida; fichas: LosEjercicios; maquinas: readonly Maquina[]; alAbrir: (m: Maquina) => void }) {
  return (
    <ul className="be-maquinas">
      {maquinas.map((m) => (
        <li key={m.machineId}>
          <button type="button" className="be-maquina" aria-haspopup="dialog" onClick={() => alAbrir(m)}>
            <FotoDelEjercicio token={token} sesionPerdida={sesionPerdida} ficha={fichas.ficha(m.exercises[0]?.exerciseId ?? null)} className="be-maquina__foto" />
            <span className="be-maquina__dice">
              <b>{m.name}</b>
              {m.spot ? <span className="be-maquina__lugar">{m.spot}</span> : null}
              {queSeHace(m) ? <small>{queSeHace(m)}</small> : null}
              {m.state === 'ACTIVE' ? <small>{cuantoSeAbrio(m.openings.last30Days)}</small> : null}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Si quien escanea ve el plano. La marca cambia cuando BE contesta que quedó; mientras tanto no se apaga, para no perder el foco. */
function ElPlano({ token, sesionPerdida, gimnasio, alQuedar, alDudar }: { token: string; sesionPerdida: SesionPerdida; gimnasio: Gimnasio; alQuedar: (dice: string) => void; alDudar: () => void }) {
  const { guardando, cambiarGimnasio } = useCambiarGimnasios(token, sesionPerdida);
  const { falla, anotar, aclarar, ocultar } = useLoQueNoSePudo();
  const dice = loQueVeQuienEscanea(gimnasio.floorPlanForScanners);
  const elegir = async (si: boolean) => {
    if (guardando) return;
    ocultar();
    const r = await cambiarGimnasio(gimnasio.gymId, { floorPlanForScanners: si ? 'VISIBLE' : 'HIDDEN' });
    if (!r) return;
    if ('noSePudo' in r) {
      anotar(r);
      if (r.enDuda) alDudar();
      return;
    }
    aclarar();
    alQuedar(loQueVeQuienEscanea(r.floorPlanForScanners).quedo);
  };
  return (
    <div className="be-maquinas__plano">
      <Casilla marcada={gimnasio.floorPlanForScanners === 'VISIBLE'} alCambiar={(si) => void elegir(si)} detalle={guardando ? 'Guardando…' : dice.ahora}>
        Mostrar dónde está la máquina a quien la escanea
      </Casilla>
      {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
    </div>
  );
}

/** Crear un gimnasio (`cual` en `null`) o cambiarle el nombre. */
function NombreDelGimnasio({ token, sesionPerdida, cual, alCerrar, alQuedar }: { token: string; sesionPerdida: SesionPerdida; cual: Gimnasio | null; alCerrar: (enDuda: boolean) => void; alQuedar: (g: { readonly gymId: string }) => void }) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState(cual?.name ?? '');
  const [falta, setFalta] = useState(false);
  const { guardando, crear, cambiarGimnasio } = useCambiarGimnasios(token, sesionPerdida);
  const { falla, enDuda, anotar, ocultar, aclarar } = useLoQueNoSePudo();
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    const limpio = nombre.trim();
    if (!seLeeEnLaMaquina(limpio)) {
      setFalta(true);
      return campo.current?.focus();
    }
    if (cual && limpio === cual.name) return alCerrar(false);
    ocultar();
    const r = await (cual ? cambiarGimnasio(cual.gymId, { name: limpio }) : crear(limpio));
    if (!r) return;
    if ('noSePudo' in r) return anotar(r);
    aclarar();
    alQuedar(r);
  };
  return (
    <Ventana
      titulo={cual ? 'Cambiar el nombre' : 'Tu gimnasio'}
      bajada={cual ? 'También cambia en la página que abre cada código.' : 'Su nombre se ve en la página que abre cada código.'}
      ancho="chica"
      enviando={guardando}
      sinGuardar={enDuda || nombre.trim() !== (cual?.name ?? '') ? 'el nombre' : null}
      enDuda={enDuda}
      enfocar={campo}
      alCerrar={() => alCerrar(enDuda)}
      pie={
        <>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" aria-disabled={guardando || undefined}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id={id} className="be-formulario" onSubmit={(e) => void guardar(e)} noValidate>
        {falla ? <Falla texto={falla} alCerrar={ocultar} /> : null}
        <Campo
          etiqueta="Nombre del gimnasio"
          valor={nombre}
          alCambiar={(v) => {
            setNombre(v);
            setFalta(false);
          }}
          maximo={TOPES_DE_LAS_MAQUINAS.nombreDelGimnasio}
          error={falta ? 'Escribí el nombre, con letras o números.' : null}
          referencia={campo}
          // Con la duda en pie se reintenta lo mismo.
          deshabilitado={guardando || enDuda}
        />
      </form>
    </Ventana>
  );
}
