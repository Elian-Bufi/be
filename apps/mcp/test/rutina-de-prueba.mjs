/** Una rutina con todo lo que el conector sabe escribir, y las fichas de sus ejercicios. */
const ejercicio = (id, nombre, grupo, zonas) => [id, { id, versionId: `v-${id}`, nombre, grupo, equipo: [], zonas: zonas.map(([zoneId, role]) => ({ zoneId, role })) }];
export const ficha = new Map([
  ejercicio('sentadilla', 'Sentadilla con barra', 'LEGS', [['cuadriceps', 'PRIMARY'], ['gluteos', 'PRIMARY'], ['erectores', 'SECONDARY']]),
  ejercicio('remo', 'Remo con mancuerna', 'BACK', [['dorsal', 'PRIMARY'], ['biceps', 'SECONDARY']]),
  ejercicio('press', 'Press de banca', 'CHEST', [['pectoral', 'PRIMARY'], ['triceps', 'SECONDARY']]),
  ejercicio('plancha', 'Plancha', 'ABS', [['recto-abdominal', 'PRIMARY']]),
  ejercicio('misterio', 'Movilidad de cadera', 'LEGS', []),
  ejercicio('bici', 'Bicicleta', 'CARDIO', []),
]);
export const fichaDe = (versionId) => ficha.get(versionId.replace(/^v-/, ''));
export const RUTINA = {
  nombre: 'Cuerpo completo, 2 días',
  fases: [
    {
      nombre: 'Base',
      proposito: 'Aprender los movimientos.',
      semanas: 4,
      progresion: { modelo: 'Doble progresión', aumento_de_carga: 2.5, repeticiones: { desde: 8, hasta: 12 } },
      descarga: { semana: 4, porcentaje_de_la_carga: 70 },
      sesiones: [
        {
          nombre: 'Día A',
          indicaciones: 'Entrar en calor cinco minutos.',
          ejercicios: [
            { id: 'sentadilla', series: 4, repeticiones: { desde: 8, hasta: 12 }, rir: 2, descanso_segundos: 120 },
            { id: 'press', series: 3, repeticiones: { desde: 10, hasta: 10 }, rir: 1.5, vueltas: 'Torso' },
            { id: 'remo', series: 3, repeticiones: { desde: 10, hasta: 12 }, rir: 2, por_lado: true, descanso_segundos: 90, vueltas: 'Torso', nota: 'Codo cerca del cuerpo.' },
            { id: 'plancha', series: 3, segundos: 30, descanso_segundos: 45 },
          ],
        },
        { nombre: 'Día B', ejercicios: [{ id: 'misterio', series: 2, repeticiones: { desde: 10, hasta: 10 } }, { id: 'bici', minutos: 25, intensidad: 'Zona 2' }] },
      ],
    },
    { nombre: 'Fuerza', semanas: 3, progresion: { modelo: 'Ondulante', ondas: [100, 80, 90] }, descarga: { semana: 3, series_menos: 1 }, sesiones: [{ nombre: 'Día A', ejercicios: [{ id: 'sentadilla', series: 5, repeticiones: { desde: 5, hasta: 5 }, porcentaje_rm: 80, descanso_segundos: 180 }] }] },
  ],
};
