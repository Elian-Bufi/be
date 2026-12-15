# APK 0.43 · antes y después

Capturas de la app de la persona a 412 de ancho y escala 2, con Carolina y Valeria, dos personas de la muestra sintética. Las tomamos con el mismo recorrido en las dos versiones:

- **antes:** la 0.42 exportada para el navegador;
- **después:** la 0.43, la candidata de `app/arreglos-de-la-demo`, con los arreglos del commit `c672035a` (acciones como botón, el cardio en la corrección y la revisión sin hora).

Cada versión corrió contra su propia copia de la base local de la muestra. Lo que se tocó en el recorrido quedó en esas copias:

- en Carolina, la nota «Tuve poco tiempo» y el inicio de una sesión;
- en Valeria, el inicio de una sesión, porque ya tenía su nota.

Los datos son sintéticos. Las capturas no muestran cuentas ni contraseñas.

En `antes/` y en `despues/` van los mismos nombres. Cada par muestra:

| Archivo | Qué muestra | Qué cambia en la 0.43 |
|---|---|---|
| `*-01-inicio-medida.png` | Inicio, abajo: la tarjeta del peso | Dice de qué toma es («Toma del 13 dic»). |
| `*-02-novedades.png` | Novedades | «Marcar todas como vistas» es un botón. |
| `*-03-historial.png` | Entrenamiento › Historial | El detalle de la fila puede ocupar dos renglones. En estas dos personas todas las filas dicen «Carga completa», así que el corte en «Carga r…» no aparece. |
| `*-04-nota-para-tu-profe.png` | Una sesión registrada, con la nota ya mandada | «Contarle algo más» es un botón. |
| `*-05-correccion.png` | «Corregir registro» de esa sesión, sin guardar | La caminata se corrige con lo que se registró: lo indicado («15 min») y «Cómo fue» («15 minutos de caminata»), sin kg, repeticiones ni RIR. Si se hubiera registrado con el cronómetro, mostraría cuánto duró («15:00»). «Agregar una serie» es un botón. |
| `*-06-registro-rapido.png` | «Ya la hice» › «Hice todo lo planificado», sin registrar | «Anotar» es un botón en cada ejercicio. Las pistas («Anotá cuánto duró.») son texto de ayuda, tenue y sin negrita, y no parecen enlaces. La línea del plan se corta solo después del «·»: «4 × 4–6», «RIR 2» y «15 min» no se parten. «Cambiar la serie N» solo aparece cuando el plan trae un número por serie, y los planes de la muestra tienen rangos («6–8»). |
| `*-07-ver-rutina-cardio.png` | «Ver rutina» en una sesión en curso | La caminata dice «15 min» y no «Sin indicar». |
| `*-08-ver-rutina-pie.png` | «Ver rutina», abajo de todo | «Volver a la sesión» es un botón, igual que «Finalizar entrenamiento». La hoja deja el margen de la barra del sistema; en el navegador esa barra no existe. |
| `*-09-revisiones-lista.png` | Tus revisiones de Entrenamiento | La tarjeta nueva: la fecha sin la hora, el resultado con lo que significa («Mantener · tu plan sigue igual»), el período que miró la profesional, la primera oración de lo observado y la profesional. |
| `*-10-revisiones-detalle.png` | El detalle de una revisión | El título lleva solo la fecha, igual que la tarjeta («Revisión del 13 nov»), y el resultado dice la misma frase («Tu plan sigue igual.»). Tiene más aire, no corta palabras con guiones y no dice «Se aplicó el…» con Mantener. |

Fuera de estos pares, también pasaron a botón «Cambiar el día del plan» (Nutrición › Hoy), «Ahora no», «Otra sesión», «Ocultar ejemplos», «Actualizar» y las demás acciones que se veían como enlace en las pantallas de la demo. Quedan como enlace solo los que abren un texto o llevan a otra pantalla para leer, como «Ver el plan» o «Tus últimos 14 días».
