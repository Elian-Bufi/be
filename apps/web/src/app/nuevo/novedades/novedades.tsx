'use client';

/**
 * Novedades: lo que pasó mientras no estabas, por día y por persona, y adónde ir con cada una.
 * - **Abrirla la marca como vista,** y también se la marca sin abrirla: de a una, o todas las que se ven.
 * - Una sin ver se distingue por la marca y porque lo dice, no solo por el color.
 * - Las de esta cuenta como persona acompañada (un plan, un recordatorio) se ven en la app, y se dice.
 */
import { COPY_NOVEDADES, fechaCivil, type Novedad } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { horaEnZona } from '../../../lib/formato';
import { useNombres } from '../../../lib/nombres-ocultos';
import { EsperandoSesion, useSesion } from '../../../lib/sesion';
import { useSesionRequerida } from '../../../lib/sesion-requerida';
import { armarElDirectorio } from '../../pro/directorio';
import { useLasNovedades } from '../datos/novedades';
import { useLosVinculos } from '../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { useAbrir } from '../marco/abrir';
import { RUTA_DE_NOVEDADES as RUTA } from '../marco/secciones';
import { AREA } from '../personas/lectura';
import { IconoDelArea } from '../personas/pulso';
import { Falla } from '../piezas/falla';
import { useAlVolver } from '../piezas/usar-al-volver';
import { adondeLleva, cuandoFue, cuantasFaltan, delArea, deQuien, hastaDonde, porDia, seVeEnLaApp, sinPuntoDeMas } from './lectura';
import './novedades.css';

const ZONA = 'America/Argentina/Buenos_Aires';

export function Novedades() {
  const { token, sesionPerdida } = useSesionRequerida(RUTA);
  const { sesion } = useSesion();
  if (!token || !sesion) return <EsperandoSesion />;
  return <LoQuePaso token={token} identidadId={sesion.identidadId} sesionPerdida={sesionPerdida} />;
}

function LoQuePaso({ token, identidadId, sesionPerdida }: { token: string; identidadId: string; sesionPerdida: SesionPerdida }) {
  const { lectura, releer, mas, verMas, marcar, marcando } = useLasNovedades(token, sesionPerdida);
  const vinculos = useLosVinculos(token, sesionPerdida);
  const nombres = useNombres();
  const [noSePudo, setNoSePudo] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const actualizar = () => {
    releer(true);
    vinculos.releer(true);
  };
  useAlVolver(actualizar);

  const hay = lectura.tipo === 'lista' ? lectura.valor : null;
  const leidos = vinculos.lectura.tipo === 'lista' ? vinculos.lectura.valor : null;
  const acompanas = useMemo(() => new Map((leidos ? armarElDirectorio(leidos.vinculos, identidadId, nombres.delAsesorado) : []).map((p) => [p.identityId, p.nombre])), [leidos, identidadId, nombres]);
  const hoy = fechaCivil(new Date().toISOString(), ZONA);
  const dias = useMemo(() => porDia(hay?.items ?? [], hoy, ZONA, (n) => deQuien(n, acompanas, nombres)), [hay, hoy, acompanas, nombres]);
  // Sin los nombres, las notas aparecerían un instante a nombre de quien las escribió.
  const leyendo = lectura.tipo === 'cargando' || (lectura.tipo === 'lista' && vinculos.lectura.tipo === 'cargando');
  const hasta = hay ? hastaDonde(hay.items) : null;

  const marcarUna = async (n: Novedad) => {
    setNoSePudo(false);
    const quedo = await marcar({ ids: [n.newsId] });
    setNoSePudo(!quedo);
    // Su botón se va: el foco queda en ella.
    if (quedo) document.getElementById(`novedad-${n.newsId}`)?.focus();
  };
  const marcarTodas = async () => {
    if (!hasta) return;
    setNoSePudo(false);
    const quedo = await marcar({ hasta });
    setNoSePudo(!quedo);
    if (quedo) titulo.current?.focus();
  };

  return (
    <div className="be-novedades">
      <header className="be-cabeza">
        <h1 ref={titulo} tabIndex={-1}>
          Novedades
        </h1>
        <p className="be-nota" role="status">
          {hay && !leyendo && hay.items.length > 0 ? cuantasFaltan(hay.sinLeer) : ''}
        </p>
        {hay && !leyendo && hay.sinLeer > 0 ? (
          <div className="be-cabeza__acciones">
            <button type="button" className="be-boton be-boton--secundario" aria-disabled={marcando || undefined} onClick={() => (marcando ? undefined : void marcarTodas())}>
              <Icono nombre="tilde" tamano={18} />
              {COPY_NOVEDADES.marcarTodas}
            </button>
          </div>
        ) : null}
      </header>
      {noSePudo ? <Falla texto={COPY_NOVEDADES.noSePudoMarcar} alCerrar={() => setNoSePudo(false)} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tus novedades')} reintentar={releer} /> : null}
      {lectura.tipo === 'lista' && lectura.sinActualizar !== undefined ? <Falla texto="No se pudo actualizar: son las de la última vez que se leyó." reintentar={actualizar} /> : null}
      {leyendo ? (
        <div className="be-novedades__vienen" aria-hidden="true">
          <span className="be-espera" />
          <span className="be-espera" />
          <span className="be-espera" />
        </div>
      ) : null}
      {hay && !leyendo && hay.items.length === 0 ? <p className="be-vacio">{COPY_NOVEDADES.vacioProfesional}</p> : null}
      {hay && !leyendo
        ? dias.map(({ dia, titulo: cuando, personas }) => (
            <section key={dia} className="be-novedades__dia" aria-labelledby={`dia-${dia}`}>
              <h2 id={`dia-${dia}`}>{cuando}</h2>
              <ul>
                {personas.map(({ quien, novedades }) => (
                  <li key={quien.clave} className="be-novedades__persona">
                    {quien.identidad ? (
                      <Retrato nombre={quien.nombre} identidad={quien.identidad} tamano="medio" />
                    ) : (
                      <span className="be-novedades__de-be" aria-hidden="true">
                        <Icono nombre="novedades" tamano={18} />
                      </span>
                    )}
                    <h3>{quien.nombre}</h3>
                    <ul>
                      {novedades.map((n) => (
                        <Una key={n.newsId} novedad={n} marcando={marcando} alMarcar={() => void marcarUna(n)} alAbrir={() => (n.readAt ? undefined : void marcar({ ids: [n.newsId] }))} />
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          ))
        : null}
      {mas === 'falla' ? <Falla texto="No pudimos traer las anteriores." reintentar={() => (hay?.siguiente ? void verMas(hay.siguiente) : undefined)} /> : null}
      {hay?.siguiente && !leyendo && mas !== 'falla' ? (
        <button type="button" className="be-boton be-boton--secundario be-ver-mas" aria-disabled={mas === 'leyendo' || undefined} onClick={() => (mas === 'leyendo' || !hay.siguiente ? undefined : void verMas(hay.siguiente))}>
          {mas === 'leyendo' ? 'Trayendo las anteriores' : 'Ver las anteriores'}
        </button>
      ) : null}
    </div>
  );
}

function Una({ novedad: n, marcando, alMarcar, alAbrir }: { novedad: Novedad; marcando: boolean; alMarcar: () => void; alAbrir: () => void }) {
  const { abrir } = useAbrir();
  const { enElTexto } = useNombres();
  const conocidos = n.source ? [{ actor: n.source, rol: n.open.referenceId === n.source.identityId ? ('asesorado' as const) : ('profesional' as const) }] : [];
  const [titulo, cuerpo] = [enElTexto(n.title, conocidos), sinPuntoDeMas(enElTexto(n.body, conocidos))];
  const lleva = adondeLleva(n);
  const area = delArea(n.scope);
  return (
    <li id={`novedad-${n.newsId}`} className="be-novedades__una" data-sin-ver={n.readAt ? undefined : ''} tabIndex={-1}>
      <p>
        <strong>{titulo}</strong>
        <span>{cuerpo}</span>
        <small>
          {area ? <IconoDelArea area={area} tamano={15} /> : null}
          {[horaEnZona(cuandoFue(n), ZONA), area ? AREA[area].nombre : null, n.readAt ? null : 'sin ver', seVeEnLaApp(n) ? 'se ve en la app de BE' : null].filter((x) => x !== null).join(' · ')}
        </small>
      </p>
      <div className="be-novedades__acciones">
        {n.readAt ? null : (
          <button type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={marcando || undefined} onClick={() => (marcando ? undefined : alMarcar())}>
            <Icono nombre="tilde" tamano={18} />
            Vista
            <span className="visualmente-oculto">. {COPY_NOVEDADES.marcarComoVistaDe(cuerpo)}</span>
          </button>
        )}
        {lleva === null ? null : 'href' in lleva ? (
          <Enlace href={lleva.href} className="be-boton be-boton--secundario be-boton--compacto" onClick={alAbrir}>
            Ver
            <span className="visualmente-oculto">: {cuerpo}</span>
          </Enlace>
        ) : (
          <button
            type="button"
            className="be-boton be-boton--secundario be-boton--compacto"
            aria-haspopup="dialog"
            onClick={() => {
              alAbrir();
              abrir({ que: 'esperan', enLoAnterior: true });
            }}
          >
            Ver
            <span className="visualmente-oculto">: {cuerpo}</span>
          </button>
        )}
      </div>
    </li>
  );
}
