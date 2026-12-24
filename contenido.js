// Textos del viaje. Paradas: [horas que faltan en un viaje de 13 h, nombre, longitud, latitud, saludo, curiosidad]
const TRIP = 13;
const STOPS = [
  [13, 'el Polo Norte', 170, 88, '¡Despegamos!', 'Aquí está el taller. En diciembre no sale el sol en todo el mes, por eso los renos ven tan bien de noche.'],
  [12.3, 'Kiritimati', -157.4, 1.9, 'Merry Christmas', 'El nombre de esta isla significa «Navidad». Es de los primeros sitios del mundo en estrenar el día.'],
  [11.6, 'Auckland', 174.8, -36.8, 'Meri Kirihimete', 'En Nueva Zelanda ahora es verano. ¡Papá Noel pasa muchísimo calor con el abrigo!'],
  [10.8, 'Sídney', 151.2, -33.9, 'Merry Christmas', 'Aquí mucha gente celebra la Navidad en la playa y en bañador.'],
  [10, 'Tokio', 139.7, 35.7, 'Merī Kurisumasu', 'En Japón es típico cenar pollo frito y tarta de fresas por Navidad.'],
  [9.3, 'Seúl', 127, 37.6, 'Meri Keuriseumaseu', 'En Corea a Papá Noel lo llaman «abuelo Santa».'],
  [8.7, 'Pekín', 116.4, 39.9, 'Shèngdàn kuàilè', 'En Nochebuena se regalan manzanas envueltas, porque su nombre suena parecido a la palabra «paz».'],
  [7.9, 'Manila', 121, 14.6, 'Maligayang Pasko', 'En Filipinas empiezan a poner la Navidad… ¡en septiembre! Las casas se llenan de estrellas de colores.'],
  [7.2, 'Bangkok', 100.5, 13.8, 'Suk san wan Christmas', 'Cerca de aquí hay elefantes que se han vestido de Papá Noel para visitar colegios.'],
  [6.4, 'Nueva Delhi', 77.2, 28.6, 'Shubh Krismas', 'En la India algunas familias decoran un mango o un bananero en vez de un abeto.'],
  [5.6, 'Dubái', 55.3, 25.2, 'Eid Milad Majid', 'Aquí está el edificio más alto del mundo. ¡Los renos tienen que subir muchísimo para esquivarlo!'],
  [4.8, 'Nairobi', 36.8, -1.3, 'Krismasi njema', 'Al lado de la ciudad viven jirafas, leones y rinocerontes. Las jirafas casi pueden tocar el trineo.'],
  [4.1, 'El Cairo', 31.2, 30, 'Eid Milad Majid', 'Desde arriba se ven las pirámides, que tienen unos 4.500 años.'],
  [3.4, 'Moscú', 37.6, 55.8, 'S Rozhdestvom', 'Aquí también reparte regalos el Abuelo del Frío, con su nieta Snegúrochka, la doncella de nieve.'],
  [2.8, 'Helsinki', 24.9, 60.2, 'Hyvää joulua', 'En Finlandia hay unos doscientos mil renos. ¡Son los primos de los del trineo!'],
  [2.3, 'Berlín', 13.4, 52.5, 'Frohe Weihnachten', 'La costumbre de poner el árbol de Navidad se hizo famosa en Alemania hace cientos de años.'],
  [1.8, 'Roma', 12.5, 41.9, 'Buon Natale', 'En Italia, en enero, pasa además la Befana: una bruja buena que vuela en escoba y reparte dulces.'],
  [1.35, 'París', 2.35, 48.85, 'Joyeux Noël', 'La torre Eiffel lleva miles de bombillas que la hacen brillar por la noche.'],
  [1, 'Barcelona', 2.17, 41.39, 'Bon Nadal', 'Aquí hay un tronco con cara, el Tió, que suelta regalos cuando los niños le cantan.'],
  [.72, 'Madrid', -3.7, 40.42, 'Feliz Navidad', 'El reloj de la Puerta del Sol ya está preparado para las uvas de Nochevieja.'],
  [.5, 'Bilbao', -2.93, 43.26, 'Eguberri on', 'En el País Vasco los regalos los trae Olentzero, un carbonero que baja de la montaña.'],
  [.33, 'A Coruña', -8.4, 43.36, 'Bo Nadal', 'La Torre de Hércules es un faro romano que sigue encendido. Es la señal de los renos para entrar en Galicia.'],
  [.2, 'Santiago', -8.54, 42.88, 'Bo Nadal', 'Los peregrinos llegan aquí andando. Papá Noel hace el camino en un minuto.'],
  [.1, 'las islas Cíes', -8.9, 42.22, 'Bo Nadal', 'Las gaviotas de las Cíes son las primeras en ver el trineo. ¡Ya casi está!'],
  [0, 'Vigo', -8.72, 42.24, 'Bo Nadal', '¡Vuestra ciudad! Con tantas luces, los renos la encuentran a la primera.']
].map(([h, name, lon, lat, hi, fact]) => ({ h, name, at: [lon, lat], hi, fact }));

// Mensajes de Papá Noel: [horas que faltan, texto, lugar, tiempo que hace, icono]. {N} = todos los nombres, {A} y {B} = cada una
const RADIO = [
  [12.95, '¡Ho, ho, ho! {N}, aquí Papá Noel desde el trineo. El saco está lleno y los renos, desayunados. Tengo que dar la vuelta al mundo, ¡pero voy hacia vosotras!',
    'El Polo Norte', 'noche polar con luna', 'luna'],
  [11.2, 'Acabo de repartir en la playa. ¡Tengo arena hasta en la barba! {A}, ¿tú sabes hacer castillos de arena?',
    'Volando hacia Sídney', 'noche de verano', 'luna'],
  [9.7, 'Los renos han hecho una carrera por encima del monte Fuji. Ha ganado Rudolph por una nariz. {B}, seguro que tú también habrías apostado por él.',
    'Sobre el monte Fuji', 'viento juguetón', 'viento'],
  [8.2, 'Hemos cruzado una nube con forma de dinosaurio. Bailarín se ha asustado un poquito, pero ya está bien.',
    'Volando hacia Manila', 'nubes con formas', 'nube'],
  [6.8, '{A}, {B}: tengo una duda importante. ¿Qué villancico cantáis mejor? Cantadlo fuerte, que los renos tienen un oído finísimo.',
    'Volando hacia Nueva Delhi', 'noche cálida y serena', 'luna'],
  [4.7, 'Una jirafa le ha dado un beso a Cometa. Ahora va colorado todo el rato y no hay quien lo pare.',
    'Nairobi', 'luna sobre la sabana', 'luna'],
  [3.9, 'Acabo de ver las pirámides desde arriba. Parecen tres gorros de duende. {B}, ¿cuántos gorros de duende cabrían en vuestro salón?',
    'Sobre las pirámides', 'noche fresca y clara', 'luna'],
  [3.3, '¡Qué frío hace en Moscú! Se me ha congelado la punta de la barba y suena como una campanilla: tilín, tilín.',
    'Moscú', 'nieva y hiela', 'nieve'],
  [2.65, 'Los renos han saludado a sus primos de Finlandia. {A}, me han preguntado cómo se dice «hola» en gallego. ¿Me ayudas a enseñarles?',
    'Saliendo de Helsinki', 'nieva flojito', 'nieve'],
  [2.15, 'He revisado la lista dos veces. {A}: buena, curiosa y valiente. {B}: buena, lista y divertidísima. Todo en orden.',
    'Saliendo de Berlín', 'niebla fina', 'niebla'],
  [1.75, 'Rudolph pide que penséis un nombre para una estrella que acabamos de descubrir. Tenéis que poneros de acuerdo las dos.',
    'Roma', 'noche estrellada', 'luna'],
  [1.25, '¡Uy! He hecho un poco de cosquillas a la torre Eiffel con los patines del trineo. No se lo contéis a nadie.',
    'Sobre la torre Eiffel', 'viento travieso', 'viento'],
  [.95, '¡Ya estoy en España! {N}, noto que el trineo corre más. Creo que los renos huelen el mar de Vigo.',
    'Barcelona', 'brisa del mar', 'viento'],
  [.65, 'He apagado la radio del trineo un momento para escuchar. ¿Eso que se oye sois vosotras riendo?',
    'Saliendo de Madrid', 'noche helada y quieta', 'luna'],
  [.45, 'Veo el mar Cantábrico. Está un poco revuelto, pero mis renos son muy buenos marineros. Id haciendo un hueco en el sofá para esperarme.',
    'Sobre el mar Cantábrico', 'viento y olas', 'viento'],
  [.3, '¡La Torre de Hércules! Ya estamos en Galicia. {A}, {B}, respirad hondo: queda muy, muy poco.',
    'Sobre la Torre de Hércules', 'nubes que se apartan', 'nube'],
  [.17, 'He pasado por encima de la catedral de Santiago en silencio, de puntillas. Bueno, de pezuñillas.',
    'Catedral de Santiago', 'niebla de puntillas', 'niebla'],
  [.09, 'Veo las islas Cíes y las luces de Vigo. ¡Qué bonito está todo! Preparo el aterrizaje.',
    'Sobre las islas Cíes', 'noche clara', 'luna'],
  [.035, 'Busco un sitio amplio para el trineo… ¡Agarraos, renos! {N}, ¡ya casi estoy!',
    'Llegando a Vigo', 'fresquito y en calma', 'luna']
].map(([h, text, place, sky, icon], i) => ({ id: 'r' + i, h, text, place, sky, icon }));

const MESSAGE = `Queridas {N}:

¡Ho, ho, ho! Ya he pasado por vuestra casa y os he dejado los regalos. Pero este año he querido jugar con vosotras… ¡y los he escondido! Ahora os toca encontrarlos.

Os doy una pista. El trineo es muy grande y los renos necesitan mucho sitio para aterrizar. Así que buscad por donde haya terrazas, donde haya podido aparcar.

Buscad juntas, que en equipo se encuentra todo antes.

¡Feliz Navidad!

Papá Noel

P. D.: Rudolph os manda un beso con la nariz. Hace un poco de cosquillas.`;
