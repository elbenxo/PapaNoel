# Radar de Papá Noel

Papá Noel vuela en 3D por el mundo hasta Vigo, con cuenta atrás, mensajes, juegos, aterrizaje y una carta final.

- `index.html`: estructura y estilos.
- `app.js`: reloj del viaje, pestañas, mensajes, carta y taller secreto.
- `contenido.js`: paradas, curiosidades, mensajes y carta por defecto.
- `escena.js`: globo 3D y aterrizaje en Vigo (three.js).
- `juegos.js`: sala de juegos.
- `noche.jpg`: luces nocturnas de la Tierra (NASA, a través de three-globe).
- `voz/` (no está en el repositorio): grabaciones de los mensajes y `voces.json`, que asocia cada archivo con el texto que dice. Sin ella, la web funciona sin botones de escuchar.
- `tierra.json`: costas de Natural Earth (dominio público).

**Taller secreto:** mantén pulsada la luna 3 segundos para cambiar la hora, los nombres, el lugar o la carta, mandar un mensaje de Papá Noel en directo o ensayar la llegada.

Publicada como artefacto de Claude, los cambios se comparten entre dispositivos. En cualquier otro servidor solo valen en el móvil donde se hacen.

Para probarla en local: `python3 -m http.server`.
