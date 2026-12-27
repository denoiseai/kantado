# KANTADO

Software de restaurante tipo cadena de comida rápida, hecho sobre base open source y sin copiar código ni marca de ninguna cadena.

## Visión

Que un restaurante pequeño tenga lo que tiene una cadena grande: el cliente pide y paga solo, la cocina ve la comanda al instante, el empleado cobra sin fricción y el dueño sabe qué vende, qué gasta y qué le queda.

## Demo y simulador 3D

Demo pública: **https://kantado.vercel.app/demo-3d**

Simulador 3D tipo videojuego para probar el software antes de abrir: clientes y grupos piden, cocina trabaja por estaciones, el montador TPV monta bandejas desde carriles etiquetados, sala come y se limpia, stock baja y se repone, y el panel enseña ventas de sesión, entregados, espera, cuellos de botella y **rentabilidad con sueldos, ingredientes, mermas, comisiones, alquiler y energía** con supuestos editables. Crea pedidos reales en un tenant simulación aislado y descarga registro MD/CSV/JSON.

Detalle, plano, cómo probar y límites honestos: [`docs/simulador-3d.md`](docs/simulador-3d.md). Planificación real de jornada 12:00-23:30 en `/planificacion`: [`docs/planificacion-jornada.md`](docs/planificacion-jornada.md).

## Tecnología: todo web con Next.js

Decisión de Ángel (2026-12-27): todo se hace web, con **Next.js**. Una sola aplicación web, no una app distinta por puesto. Cada puesto es una ruta/pantalla de la misma app, con su rol y su PIN:

1. **Quiosco de autopedido** (`/kiosko`): carta con fotos, menús, extras, alérgenos, pago con tarjeta y código de recogida.
2. **TPV y comandero** (`/tpv`): caja, mesas, cobro partido, comandero móvil para camareros.
3. **Pantalla de cocina** (`/cocina`): comandas por estación, tiempos, marcar listo, semáforo de espera.
4. **Pedidos online** (`/pedidos`): web propia sin comisiones, recoger o domicilio, pago online, entra solo en cocina.
5. **Personal** (`/personal`): empleados, roles y PIN, cuadro de turnos visual por día, semana y local, fichaje de entrada, salida y pausas con PIN o QR conforme al registro horario en España, quién está ahora y en qué estación, cambios de estación durante el turno, alertas de falta, retraso y exceso de horas, vacaciones y ausencias, ventas por empleado, coste laboral en vivo contra ventas y exportación del registro horario. Sin nóminas completas en la primera fase. Detalle abajo, en «Personal: cuadro, fichaje y estaciones».
6. **Administración** (`/admin`): carta, precios, IVA, inventario, escandallos, caja e informes.
7. **Calidad y APPCC** (`/calidad`): temperaturas, limpieza, trazabilidad, alérgenos, incidencias y acciones correctoras. Detalle abajo, en «APPCC e ISO».
8. **Fiscal España** (módulo interno): VERI*FACTU, registros, QR y remisión a la AEAT.

**PWA instalable**: la misma web se instala como app en quiosco, tablet de cocina, TPV y móvil del camarero, sin tiendas de aplicaciones.

**Nube principal, copia local en cada puesto**: la nube es el sistema principal. Cada puesto (quiosco, TPV, cocina, comandero) guarda copia local para vender e imprimir sin internet. Quiosco, TPV y cocina no paran porque se caiga la red. Al volver la conexión, sincroniza solo, sin perder ni duplicar pedidos.

## Servidor multitenant

El servidor es **multitenant**: cada restaurante/local es un tenant aislado, con sus datos separados. Un restaurante puede tener varios locales bajo su tenant. Los roles y PIN son por tenant. En instalación local de un solo restaurante funciona igual, con un único tenant.

Seguridad: ningún tenant ve datos de otro. El aislamiento entre tenants se prueba con tests, no se da por hecho.

**Todo Mongo**: decisión de Ángel (2026-12-27), MongoDB es la única base principal. Cada documento lleva `tenantId`/`localId`, índices compuestos por tenant, validación de esquema, transacciones Mongo para dinero y stock en producción (demo en Atlas M0 gratuito: secuencial idempotente con CAS y compensación), y dinero en céntimos enteros. Detalle en `docs/arquitectura.md`.

**La base no se programa**: nada de lógica de negocio escondida en MongoDB. La lógica va en código visible con tests; Mongo solo guarda datos, con índices y validación básica de forma.

**Varios restaurantes**: una cuenta o cadena puede tener varios restaurantes/locales. Carta y precios por local o compartidos entre locales, personal por local, e informes por local y consolidados de toda la cadena.

## IA útil, local con OpenCode

Con IA se puede hacer mejor que lo que hay, si quita trabajo de verdad. Nada de IA de adorno:

- Crear la carta desde una foto: platos, precios y alérgenos a revisar antes de publicar.
- Pedidos por voz y teléfono, y responder reservas y clientes.
- Prever ventas, stock y personal necesario por turno.
- Avisar de mermas, descuadres y platos que pierden dinero.

Decisión de Ángel (2026-12-27): **IA local con OpenCode** en el ordenador o servidor del local, para no depender de la nube ni mandar datos del restaurante fuera. Quien pague la nube alojada puede usar la IA en la nube. La IA no bloquea el MVP: primero quiosco, TPV y cocina vendiendo; la IA entra encima, con revisión humana antes de cambiar carta, precios o pedidos.

### Diferenciador: manejar KANTADO desde Muse por MCP

Decisión de Ángel (2026-12-27): el gerente puede manejar KANTADO desde **Muse por MCP**, en lenguaje natural. Pregunta y ordena hablando: «¿cuánto vendimos ayer?», «sube el menú 50 céntimos», «¿quién falta mañana?». Eso no lo tiene el TPV de siempre y es un diferenciador del producto, no un adorno.

- **Permisos por rol**: cada persona ve y puede tocar solo lo que su rol permite, por tenant y por local. El gerente no es lo mismo que el camarero ni que cocina.
- **Registro y auditoría de cada cambio**: quién pidió qué, cuándo, qué cambió y qué valor había antes. Sin registro no se ejecuta.
- **Confirmación antes de lo serio**: precios, carta, personal y dinero piden confirmación explícita del gerente antes de aplicarse. Consultar es libre; cambiar lo serio, no.
- **Dos MCP separados**: el MCP de desarrollo/QA, para construir y probar KANTADO, y el MCP de gerente, para manejar el restaurante. No se mezclan permisos ni herramientas.
- **Producción no depende de tokens gratuitos**: OpenCode y sus tokens gratuitos sirven para desarrollar; el restaurante en producción usa IA local o servicio pagado y estable.

### Onboarding por Muse

Decisión de Ángel (2026-12-27): la puesta en marcha de un restaurante nuevo también se hace hablando con **Muse**, no rellenando formularios eternos. Muse entrevista al dueño y deja el local listo para vender, paso a paso y en lenguaje llano:

1. **Entrevista al dueño**: tipo de local, locales de la cadena, horarios, canales (sala, quiosco, recogida, domicilio) y cómo cobra hoy.
2. **Carta y fotos**: el dueño sube la carta en foto o PDF y las fotos de los platos, el logo y el local. Muse ordena y recorta las fotos, las empareja con cada plato para quiosco y pedidos online, y propone platos, menús, extras, precios, descripciones y alérgenos. Nada se publica sin que el dueño lo revise: foto, descripción y alérgenos se confirman plato a plato.
3. **Mesas y estaciones**: plano de mesas, barra, cocina y demás estaciones, con qué imprime cada una.
4. **Personal**: empleados, roles, PIN y turnos iniciales, con fichaje de entrada y salida.
5. **Impuestos y fiscal**: IVA por tipo de producto, datos de facturación y preparación VERI*FACTU. Lo fiscal se revisa con la gestoría antes de activar.
6. **Impresoras y datáfono**: detección y prueba de cada impresora por su puente Raspberry y del datáfono certificado por USB, con ticket e importe de prueba.
7. **Pedido de prueba completo**: de quiosco o TPV a cocina, cobro simulado o de prueba, ticket y código de recogida, como lo vivirá el cliente.
8. **Revisión humana antes de activar**: el dueño ve el resumen completo —carta, precios, mesas, personal, impuestos y hardware— y confirma. Sin su sí, el restaurante no se activa ni vende.

Cada paso deja registro de qué se configuró y quién lo confirmó, igual que el resto de cambios por MCP. El onboarding no promete alta fiscal ni pago real sin validación: prepara todo y deja claro qué falta firmar o validar fuera.

### Pedir desde su propio Muse

Ángel (2026-12-27): el cliente también puede pedir a través de Muse y ser atendido desde **su propio Muse**. No hace falta instalar la app del restaurante ni aprender otra pantalla: habla con su Muse y su Muse habla con KANTADO.

1. **Elige restaurante y local**: Muse le enseña solo restaurantes KANTADO disponibles, con horario, distancia si el cliente la comparte, canales (recogida, mesa o domicilio si el local lo ofrece) y tiempo estimado antes de empezar.
2. **Carta viva**: platos con foto, descripción, precio final con IVA, extras, menús y disponibilidad real por stock (86 automático). Si un plato se acaba mientras pide, Muse avisa y propone alternativa; no cobra lo que no hay.
3. **Alérgenos antes de pagar**: cada plato enseña sus alérgenos y Muse pregunta por alergias si el cliente no las tiene guardadas. Si un plato lleva un alérgeno declarado, aviso claro y confirmación expresa antes de seguir. La nota de alergia viaja a cocina destacada, no escondida en comentarios.
3 bis. **Consejo según gusto, alergias y presupuesto**: su Muse le aconseja como le conoce: qué le gusta, qué no puede comer y cuánto quiere gastar. «Algo ligero, sin gluten y por menos de 12 €» y Muse propone dos o tres opciones reales de la carta, con precio y tiempo, sin empujar lo más caro ni inventar platos. Si el presupuesto no llega, lo dice y propone alternativa más barata o otro restaurante. Gustos y alergias solo se guardan y usan con su permiso, y el restaurante no recibe su perfil de gustos: solo el pedido elegido y las alergias necesarias para cocinarlo.
4. **Tiempo y precio sin sorpresa**: antes de confirmar, Muse dice tiempo estimado de recogida o entrega, total con IVA, gastos de envío si los hay y qué se paga ahora o en el local. El precio que confirma es el que cobra KANTADO; si cambia, se vuelve a confirmar.
5. **Confirmación antes de pagar**: resumen completo en llano —restaurante, local, platos, extras, alérgenos, hora, total y forma de pago— y el cliente dice sí. Sin ese sí no hay pedido ni cobro. Muse nunca paga en silencio ni reutiliza una confirmación vieja para otro pedido.
6. **Pago seguro**: pago online por pasarela certificada del restaurante o pago en el local si el local lo permite. KANTADO y Muse no ven ni guardan la tarjeta. Si el pago falla, no entra comanda como pagada y Muse lo dice claro.
7. **Código de recogida**: al confirmar, código corto de recogida y estado del pedido (recibido, preparando, listo, entregado). El cliente lo enseña o lo dice en el local; entrega confirmando código para no dar el pedido a otro.
8. **Seguimiento y aviso de cuándo salir**: su propio Muse sigue el pedido y le dice cómo va sin que tenga que preguntar: recibido, preparando, casi listo, listo. Y le avisa **cuándo salir de casa** para llegar justo cuando el pedido salga: cruza el tiempo real de cocina con lo que tarda en llegar, a pie o en coche si él comparte cómo va. «Sal en 5 minutos, tu pedido sale a las 14:20». Si cocina se retrasa, Muse retrasa también la salida y lo dice antes, para que no espere en la puerta ni llegue con la comida fría. Sin obligar a WhatsApp ni a otra app, aunque WhatsApp puede seguir como alternativa si el cliente lo prefiere.
9. **Privacidad**: el restaurante recibe solo lo necesario para cocinar y entregar: pedido, nombre o alias de recogida, alergias declaradas y contacto si hace falta para ese pedido. No recibe el historial del cliente, sus otros restaurantes, su ubicación continua ni conversaciones con su Muse. Consentimiento claro para guardar preferencias o fidelización; sin consentimiento, pedido y nada más.
10. **Cancelar y reclamar**: Muse enseña hasta cuándo se puede cancelar, qué se devuelve y cómo reclamar. Cancelación, devolución e incidencia quedan registradas para cliente y restaurante.

**Cuatro MCP/API separados, sin mezclar**: MCP/API de **cliente** para pedir en restaurantes KANTADO, MCP/API de **empleado** para sus turnos y su trabajo, MCP de **gerente** para manejar el restaurante y MCP de **desarrollo/QA** para construir y probar. El cliente solo ve carta pública, disponibilidad, precios, tiempos y su propio pedido; nunca caja, personal, stock interno, costes ni datos de otros clientes o tenants. El empleado solo ve lo suyo. El gerente no ve conversaciones privadas del cliente ni del empleado con su Muse. Detalle técnico en `docs/arquitectura.md`.

### Muse para empleados

Ángel (2026-12-27) aprueba integrar Muse también con los empleados. Cada empleado puede hablar con su Muse para ver y gestionar **solo lo suyo**, sin llamar al encargado para cada duda y sin ver datos de compañeros, caja, costes ni clientes que no necesite.

- **Turnos**: «¿cuándo trabajo esta semana?», próximo turno, local, estación, hora de entrada y salida, descansos, vacaciones y ausencias aprobadas. Aviso antes del turno y si el cuadro cambia.
- **Cambios con aprobación**: pedir cambio de turno, intercambio con un compañero, ausencia o vacaciones desde Muse. La petición no cambia el cuadro sola: la aprueba encargado o gerente, con registro de quién pidió, quién aprobó y qué quedó. Si el intercambio afecta a horas, descansos o estación descubierta, Muse lo enseña antes de enviar.
- **Fichaje**: entrada, salida y pausas con PIN o QR personal en puesto o móvil autorizado, conforme al registro horario en España. Muse puede avisar «no has fichado la salida» y ayudar a pedir corrección con motivo; nunca reescribe horas en silencio. Corrección aprobada y auditada.
- **Estación**: dónde le toca hoy —cocina, barra, sala, quiosco, caja o reparto—, tareas de apertura/cierre de esa estación y cambio de estación durante el turno registrado con un toque o hablando.
- **Formación**: guías cortas por puesto, modo práctica sin tocar caja ni cocina real, APPCC e higiene, alérgenos, manipulador de alimentos y caducidades. Muse enseña paso a paso y registra qué formación completó cada empleado; no certifica por su cuenta.
- **Incidencias**: avisar de falta, retraso, avería, falta de género, accidente o problema con un cliente desde Muse, con foto si ayuda. La incidencia llega al encargado con hora, local y estación, y queda registrada hasta cerrarla.
- **Horas**: horas fichadas del día, semana y mes, horas extra o de menos contra el cuadro, descansos y exportación de su registro horario. Sin prometer nómina: KANTADO enseña horas y registro; nómina y convenio los valida gestoría/empresa.
- **Avisos**: cambio de cuadro aprobado o rechazado, turno mañana, formación que caduca, fichaje olvidado, estación descubierta que le afecta y mensajes del encargado. Avisos útiles y pocos, sin convertir Muse en vigilancia: nada de ubicación continua fuera del turno ni leer conversaciones privadas.

**Cada empleado solo ve lo suyo**: sus turnos, fichajes, horas, formación, peticiones e incidencias. No ve sueldo ni horas de compañeros, caja, márgenes, costes, datos de clientes ni otros locales salvo que su rol y su turno lo exijan. Identidad por persona, tenant y local; permisos y límites en código del servidor, no en el prompt. **MCP/API de empleado separado** del de cliente, gerente y desarrollo/QA, con credenciales y herramientas propias. Toda petición, aprobación, corrección e incidencia deja auditoría.

## Personal: cuadro, fichaje y estaciones

Decisión de Ángel (2026-12-27): «tambien mola el tema pesonal, entrada y salidas cuadro, estaciones etc». El personal no es un extra de administración: es parte del servicio. KANTADO debe decir en todo momento quién está, dónde está y cuánto cuesta el turno mientras vende.

### Cuadro de turnos visual

- Vista por **día, semana y local**, y consolidada de cadena: quién entra, quién sale, en qué estación y con qué rol.
- Arrastrar turnos, copiar semana, plantilla de turno partido y de fin de semana, y huecos sin cubrir marcados en rojo antes de que duelan.
- Cada empleado ve su cuadro en el móvil y pide cambio o ausencia desde ahí; el encargado aprueba con registro. Nadie se cambia el turno en silencio.
- Vacaciones, bajas y ausencias en el mismo cuadro, para no planificar sobre gente que no viene.
- Aviso si el cuadro deja una estación sola en hora punta o a una persona con demasiadas horas seguidas.

### Entradas, salidas y pausas

- **Fichaje con PIN o QR personal** en TPV, tablet de entrada o móvil: entrada, salida y pausas, con hora exacta y local.
- Conforme al **registro horario en España**: registro diario, conservado y exportable para gestoría e inspección. Correcciones solo con motivo y registro de quién corrigió y qué había antes; nada de reescribir horas en silencio.
- Si alguien olvida fichar la salida, KANTADO avisa al encargado y propone el cierre; lo confirma una persona.
- Fichaje sin internet también: se guarda en el puesto y sincroniza al volver la conexión, sin perder ni duplicar.

### Quién está ahora y en qué estación

- Pantalla de **«quién está ahora»** por local: cocina, barra, sala, quiosco, caja y reparto, con foto o iniciales, rol y hora de entrada.
- **Cambios de estación durante el turno** con un toque: de sala a barra, de cocina a reparto. Queda registrado quién estuvo dónde y cuándo, útil para ventas por empleado, anulaciones auditadas y para saber quién tocó qué.
- Las comandas y la pantalla de cocina saben qué estaciones tienen gente: si no hay nadie en barra, avisa antes de que se acumulen bebidas.
- En cadena, el gerente ve todos los locales: dónde falta gente y dónde sobra, para mover personal entre locales si el convenio y el contrato lo permiten.

### Alertas

- **Falta**: turno que empieza y la persona no ha fichado.
- **Retraso**: fichaje tarde respecto al cuadro, con minutos.
- **Exceso de horas**: día o semana por encima de lo pactado o del límite que fije el gerente, y descansos entre turnos demasiado cortos.
- **Estación descubierta**: hora punta prevista sin nadie en cocina, barra o sala.
- Alertas en pantalla y, si el gerente quiere, por Muse: «¿quién falta mañana?» y «avísame si cocina queda sola».

### Coste laboral en vivo contra ventas

- Junto a las ventas del turno: **coste de personal en vivo** y porcentaje sobre ventas, por local y consolidado.
- Ejemplo en llano: «Llevas 420 € vendidos y 95 € de personal (23 %)».
- Coste por hora de cada empleado configurable por el gerente o la gestoría, sin prometer nóminas completas: KANTADO enseña el coste operativo del turno, no sustituye la nómina ni el convenio.
- Al cerrar, informe del turno: ventas, horas fichadas por persona y estación, coste, porcentaje y diferencias contra el cuadro.

### Exportar registro horario

- Exportación del registro horario por empleado, local y periodo en formatos abiertos para gestoría e inspección, junto con cuadro, ausencias y correcciones auditadas.
- Salida con datos también en personal: si el restaurante se va, se lleva su registro completo.

## APPCC e ISO

Ángel (2026-12-27) preguntó si hay ISO que regule la hostelería. Sí, pero ojo: en España lo obligatorio para vender comida es el **APPCC** (análisis de peligros y puntos de control críticos) y la higiene alimentaria, no una ISO. La ISO es voluntaria y sirve para demostrar calidad y orden. KANTADO lleva los registros dentro, para que el papel deje de vivir en carpetas que nadie rellena hasta que viene la inspección.

### Registros APPCC en el día a día

- **Temperaturas**: cámaras, congeladores, vitrinas y platos en conservación en caliente o frío, con hora, responsable y valor. Aviso si se sale del rango seguro y registro de qué se hizo. Entrada manual rápida o sonda/sensor conectado después; sin sensor no se inventa el dato.
- **Limpieza**: plan por zona y turno (cocina, barra, sala, baños, almacén), quién limpió, cuándo, con qué producto si aplica y foto opcional. Lo no hecho se ve en rojo antes del cierre, no al mes siguiente.
- **Trazabilidad de lotes y proveedores**: cada entrada de género con proveedor, lote, caducidad y albarán o factura en foto. Del plato vendido se puede bajar al lote usado; si hay alerta sanitaria, KANTADO dice qué lotes entraron, qué platos los llevaban y en qué fechas se vendieron.
- **Alérgenos**: matriz por plato e ingrediente, visible en quiosco, carta QR y pedidos online antes de pagar. Si cambia un proveedor o una receta, aviso de revisar alérgenos antes de publicar.
- **Incidencias y acciones correctoras**: qué pasó, peligro, producto afectado, decisión (retirar, recalentar, tirar), quién lo decidió y cómo se comprobó que quedó resuelto. Una incidencia sin acción correctora queda abierta y visible al gerente.
- **Formación y salud del personal**: carné/formación de manipulador de alimentos, fechas de renovación y avisos de caducidad, enlazado con el módulo de personal.
- Registros con quién, cuándo y valor anterior si se corrigen. Nada se reescribe en silencio: corrección con motivo y auditoría, igual que caja y fichaje. También sin internet, sincronizando después.
- Exportación para inspección sanitaria, gestoría o auditor: periodo, local y tipo de registro, en formatos abiertos.

### Preparación para ISO y calidad, sin prometer certificación

KANTADO prepara los registros y la trazabilidad que piden estas normas, para que auditar duela menos:

- **ISO 22000**: gestión de inocuidad alimentaria, APPCC incluido. Es la ISO que más encaja en cocina y cadena.
- **ISO 9001**: gestión de calidad general: procesos, incidencias, acciones correctoras y mejora.
- **UNE 167012**: norma española de hostelería, requisitos de servicio y gestión en restaurantes.
- **Q Calidad Turística** (ICTE): distintivo turístico español para restaurantes y servicios.

Sin humo: **KANTADO no certifica nada**. La certificación la concede una entidad externa tras auditar el restaurante real, sus procesos y a su gente. El software deja los registros hechos, ordenados y exportables; si el local no cumple en la cocina, ningún programa lo tapa.

MVP: registros manuales rápidos de temperaturas, limpieza, trazabilidad básica por lote/proveedor, alérgenos, incidencias con acción correctora y exportación. Después: sondas y sensores automáticos, alertas sanitarias enlazadas a lotes y panel de preparación de auditoría ISO/Q.

## Idiomas, fidelidad, regalos y descuentos

Ángel (2026-12-27): «¿has tenido en cuenta el idioma, tarjetas de fidelidad, regalos, descuento, etc.?». Estaban nombrados —idiomas en quiosco, fidelización sin app y descuentos auditados— pero sin detalle suficiente para programar. Queda cerrado así:

### Idiomas, moneda e impuestos por país

- **Interfaz y carta en español e inglés desde el MVP**, y estructura para añadir más idiomas sin tocar código de negocio: textos de pantalla en catálogos por idioma y nombre/descripción/alérgenos de cada plato por idioma, con español como reserva si falta traducción. Nada de traducción automática publicada sin revisión del dueño, sobre todo alérgenos.
- Idioma por puesto y por cliente: quiosco y online eligen idioma al empezar; TPV/cocina en el idioma del equipo; ticket y mensajes al cliente en su idioma si lo eligió. Cocina siempre ve la comanda en el idioma del equipo, aunque el cliente pida en otro.
- **Moneda e impuestos por país/local**: cada local tiene país, moneda, zona horaria, formato de fecha/número y tipos de impuesto (IVA en España; IGIC/IPSI u otros si se vende donde apliquen). Precios guardados en céntimos enteros de la moneda del local, con impuesto incluido o no según país, y desglose en ticket. Sin conversión de moneda inventada: si se cobra en otra moneda, lo hace el datáfono/pasarela y queda registrado el importe real.
- España primero no significa España hardcodeada: tipos de impuesto, ticket y módulo fiscal por país, con VERI*FACTU como módulo español aislado.

### Fidelidad sin app: puntos y sellos

- **Sin instalar app**: cliente identificado por teléfono, QR en ticket, tarjeta física con QR o su propio Muse, siempre con consentimiento RGPD revocable. Sin consentimiento no hay perfil ni marketing; pedir y pagar no exige fidelidad.
- **Puntos y/o sellos**, a elegir por el restaurante: puntos por euro gastado o sello por visita/producto («el décimo café gratis»). Saldo, caducidad, qué productos suman y qué se puede canjear, configurables por tenant/local/cadena, con reglas visibles al cliente antes de sumar.
- Canje como descuento auditado en el ticket, nunca dinero en silencio: puntos ganados, canjeados, caducados y saldo quedan en el pedido y en el historial del cliente. Antifraude: no sumar dos veces el mismo ticket, no canjear sin identificación, límites por día y registro de quién ajusta saldo a mano y por qué.
- Cuándo: modelo de datos y saldo desde el diseño; programa completo **después del MVP que vende**, salvo que el primer restaurante lo pida para abrir. No prometer puntos entre restaurantes distintos salvo cadena que lo active.

### Tarjetas regalo, vales y cupones

- **Tarjeta regalo**: se vende como producto con importe, código único no adivinable (QR/código), saldo parcial, caducidad configurable y uso en uno o varios pagos hasta agotar. Es dinero del cliente guardado: saldo y movimientos auditados, no se borra ni se reescribe; devolución de tarjeta regalo solo con permiso de encargado/gerente y motivo. Fiscalidad de tarjeta regalo validada con gestoría antes de venderla en producción.
- **Vales**: vale de devolución, vale de invitación y vale interno, cada uno con tipo, importe o producto, caducidad, local/cadena donde vale y quién lo emitió. Un vale no es efectivo: no da cambio en dinero salvo regla expresa del local.
- **Cupones**: código único o campaña (por ejemplo «VUELVE10»), con fechas, locales, canales, mínimo de compra, productos incluidos/excluidos, usos totales y por cliente, y si se puede combinar con otras ofertas. Cupón usado queda quemado en servidor, también offline con cola idempotente y conflicto visible si se usa dos veces sin internet.
- Tarjeta regalo, vale y cupón son tres cosas distintas en datos e informes, aunque en pantalla se canjeen igual de fácil: escanear o teclear código y KANTADO dice qué vale y qué queda.

### Descuentos y promociones con permiso y auditoría

- **Motor de promociones en código del servidor**, nunca en la base ni en el navegador: 2x1, segunda unidad al 50 %, menú del día, happy hour, descuento por porcentaje o importe, producto gratis, precio por canal (sala, quiosco, online, delivery), por local y por horario/día. Reglas con fechas, horas, locales, canales, productos/menús, mínimo y combinación permitida; si dos promociones chocan, gana la regla escrita de prioridad y el ticket enseña cuál se aplicó.
- **Precio final antes de pagar**: quiosco, online y Muse enseñan precio con promoción aplicada, qué se ahorra y condiciones que importan. Si la promoción caduca mientras pide, se recalcula y se vuelve a confirmar; nunca se cobra otro total en silencio.
- **Descuento manual** (empleado, invitación, error, cliente enfadado) con permiso por rol: camarero hasta un límite que fije el gerente, encargado más, gerente todo; por encima del límite pide PIN de encargado/gerente y motivo obligatorio. Queda auditado quién, cuándo, cuánto, sobre qué líneas, motivo y total antes/después. Informe de descuentos por empleado, turno y motivo para el gerente y por Muse.
- Menú del día y happy hour son precio por horario, no descuento a mano: entran y salen solos por reloj del local, con aviso en carta de hasta qué hora vale.

### Propinas y redondeo

- **Propina** en TPV, quiosco y online: importe libre o porcentajes sugeridos sin empujar, cero siempre visible y fácil. Propina separada de la venta en caja e informes, reparto por empleado/turno/bote configurable y registro para gestoría; KANTADO no decide el reparto legal ni la nómina.
- **Redondeo** en céntimos enteros con regla única en servidor: cada línea y el total cuadran al céntimo, el descuento se reparte entre líneas sin perder ni inventar céntimos, y el ticket suma exacto. Redondeo solidario o a euro entero solo si el local lo activa y el cliente lo acepta antes de pagar.

MVP de esta parte: idiomas ES/EN de interfaz y carta, moneda/impuestos por local con España primero, motor de precio por canal/local/horario con menú del día y happy hour, 2x1 básico, descuento manual con permiso/motivo/auditoría, propina y redondeo exacto. Después: fidelidad puntos/sellos completa, tarjeta regalo, vales y cupones de campaña, más idiomas. El modelo de datos nace preparado para todo, para no rehacer pedidos ni caja después.

## Ideas diferenciadoras

Ángel (2026-12-27): «pues todo lo que se te ocurra». Mapa completo en [`docs/ideas.md`](docs/ideas.md), sin humo y con prioridad MVP/después.

En el **MVP**: gerente por Muse/MCP, onboarding por fotos, carta viva con 86 automático por stock, cocina ordenada por tiempo real de preparación y hora prometida, recogida con código y pantalla, precio llano por local, salida con datos, modo corte de internet visible, caja ciega y arqueo, anti-robo con anulaciones y descuentos auditados, quiosco accesible con idiomas ES/EN y alérgenos, precio por canal/local/horario con menú del día, happy hour y 2x1, descuento manual con permiso y auditoría, propina y redondeo exacto, registros APPCC (temperaturas, limpieza, trazabilidad, incidencias) con preparación ISO sin prometer certificación, API abierta de lectura y copias con restauración probada.

**Después**: aviso al cliente por WhatsApp, reservas con control de no-show, fidelización sin app con puntos/sellos, tarjetas regalo, vales y cupones de campaña, más idiomas, escandallo vivo desde foto de factura de proveedor, compra sugerida, cuadro de turnos, fichaje y estaciones con coste laboral en vivo, formación de empleados en la app, drive-thru/ventanilla, cocina central de cadena, marketplace de módulos open source, API completa, hardware barato certificado por nosotros y soporte por Muse con diagnóstico.

No se promete nube ni WhatsApp gratis para siempre, fiscal o pago sin validar, nóminas completas, repartidores propios ni producción sin restaurante real probándolo.

## Servidor y nube

Especificación completa en [`docs/arquitectura.md`](docs/arquitectura.md). Resumen:

- **Servidor Next.js único** con API y PWA por puesto, en **Docker Compose**: mismo despliegue en nube y en local.
- **MongoDB como única base principal** («todo mongo», decisión de Ángel): `tenantId`/`localId` en cada documento, índices compuestos, validadores de esquema, transacciones para dinero/stock en producción (demo M0 sin transacciones, ver arquitectura), dinero en céntimos enteros y tests de aislamiento. Cadena con varios locales e informes consolidados.
- **Nube en VPS de la UE** barato para empezar, datos en Europa, escalar por pasos sin Kubernetes. Cada restaurante con su dominio (`nombre.kantado.app` o propio) y HTTPS automático.
- **Offline de verdad**: copia y cola de operaciones con UUID en cada puesto; vende, imprime y ficha sin internet, sincroniza sin duplicar y enseña su estado.
- **Agente local Raspberry** por estación para impresora térmica USB; datáfono certificado por USB, KANTADO manda importe y el terminal cobra.
- **Cola de trabajos** en MongoDB (correo, WhatsApp, fiscal, informes, copias, fotos, IA) y **tiempo real** WebSocket/SSE para cocina y recogida.
- **Archivos y fotos** en almacén de objetos UE o disco local, con direcciones firmadas por tenant.
- **Copias cifradas fuera del servidor y restauración probada**, salida con datos en formatos abiertos.
- **Observabilidad y seguridad**: estado por local, alertas de sincronización/cola/copia, RGPD, roles y auditoría también por MCP.
- **Coste de nube por local**: pocos euros o menos con varios restaurantes en el mismo VPS; precio llano por local, sin peaje por pantalla ni por pedido propio.

**Arquitectura cerrada** (detalle en `docs/arquitectura.md`, sección 19): dueño/gerente con correo y contraseña, empleado con PIN personal por tenant/local y quiosco como dispositivo emparejado; sesión segura con tenant desde la sesión; offline con cola UUID idempotente y reglas de conflicto; tiempo real SSE para cocina/recogida; pagos por adaptadores sin proveedor cerrado, con simuladores para el MVP; VERI*FACTU como módulo fiscal aislado pendiente de validación; agente Raspberry emparejado con órdenes firmadas; MCP de gerente con consultar/proponer/cambiar, confirmación y auditoría; despliegue Docker Compose en VPS UE o en un ordenador, copias cifradas con restauración probada y avisos de sincronización, fiscal, copia, agente y pago.

El MVP no espera a la nube: en un ordenador corre todo con un tenant, agente y datáfono simulados.

**Captación**: la nube la publicamos nosotros para coger clientes. Web pública KANTADO, demo tocable con restaurante ficticio, alta y prueba en línea, planes llanos por local sin peaje por pantalla ni por pedido propio, onboarding por Muse y soporte en español. Sin prometer precios cerrados aún: el precio por local se publica cuando el coste real y un restaurante real lo validen.

## Modelo: open source con nube de pago

KANTADO es open source bajo AGPL-3.0. La monetización está en el servicio: nube alojada, soporte, instalación y actualizaciones. Quien quiera ponérselo en local, se lo monta él; quien quiera cero líos, paga la nube.

## Hardware por unidad

- **Impresoras**: módulo barato por estación, tipo Raspberry Pi Zero 2 W, como puente de la impresora térmica USB. Recibe la comanda por red local e imprime en cocina, barra o caja.
- **Datáfono**: terminal certificado conectado por USB al TPV o a la Raspberry. KANTADO manda el importe y el terminal cobra la tarjeta. La seguridad del pago la pone el terminal certificado, no KANTADO.

### Por decidir

Solo lo que necesita validación externa o elección de Ángel con prueba real:

- Proveedor VPS, correo y WhatsApp concretos, con precio cerrado.
- Datáfono: proveedor certificado concreto y su protocolo USB.
- Pasarela de pago online y su comisión en España.
- VERI*FACTU validado contra AEAT, certificado del restaurante y gestoría.
- Hardware real y restaurante real probando antes de prometer producción; precio por local cuando el coste real lo valide.

## Base open source a evaluar

- TPV con VERI*FACTU pensado para España: https://github.com/sinanod/TPV
- OrderRestro, AGPL-3.0: https://orderrestro.nodedr.com/es
- Floreant POS, clásico local sin nube.
- Odoo Community, TPV dentro de ERP completo.
- uniCenta oPOS, GPL3.

Antes de copiar una línea: licencia, actividad del proyecto, VERI*FACTU real y coste de adaptarlo. Lo que se aproveche se cita con su licencia.

## Orden de construcción

Listo para programar el MVP en un ordenador. Orden exacto, cada paso con tests y tocable antes de seguir:

1. **Base**: repo Next.js único, Docker Compose con MongoDB replica set, configuración, CI gratuita y datos de prueba de un restaurante ficticio.
2. **Tenant, local, usuarios y permisos**: multitenant con aislamiento probado, roles/PIN, idioma ES/EN, moneda, zona horaria e impuestos por local.
3. **Carta y precios**: platos/menús/extras con foto, alérgenos y textos ES/EN, precio por canal/local/horario, menú del día, happy hour y 2x1 básico calculado en servidor en céntimos.
4. **Pedido y cocina**: carrito, pedido idempotente, código de recogida, pantalla de cocina por estación con hora prometida y estados en tiempo real SSE.
5. **Quiosco y TPV**: pedir y cobrar simulado en quiosco; TPV con mesas/cuenta partida, descuento manual con permiso/motivo/auditoría, propina, redondeo exacto, ticket y caja ciega/arqueo.
6. **Offline y agente simulado**: copia/cola por puesto, vender sin internet sin duplicar, impresora/datáfono simulados en pantalla/PDF y estado de sincronización visible.
7. **Stock básico y personal básico**: ingredientes/receta simple, descuento de stock y 86 automático, merma con motivo; cuadro, fichaje entrada/salida/pausas, estaciones y coste laboral en vivo.
8. **Admin e informes mínimos**: carta/precios, ventas por hora/canal/plato/local, descuentos/anulaciones por empleado, cierre diario y exportación con datos; copias con restauración probada.
9. **Pedidos online propio y API de lectura**, sobre el mismo pedido/cocina/caja. Después, Muse cliente/empleado/gerente por MCP/API separados.
10. **Validación externa antes de producción**: datáfono certificado real, pasarela, VERI*FACTU contra AEAT/gestoría, Raspberry/impresora reales y restaurante real en servicio. Fidelidad puntos/sellos, tarjeta regalo, vales/cupones de campaña y más idiomas entran después del MVP que vende, con el modelo ya preparado.

## Reglas

Ver `AGENTS.md`. Progreso en `PROGRESS.md`.

## Licencia

KANTADO es software libre bajo la GNU Affero General Public License v3.0 (AGPL-3.0). Texto completo en [`LICENSE`](LICENSE). Quien lo ofrezca como servicio en red debe publicar el código fuente de su versión modificada.

## Operación completa: recetas, proveedores e ingredientes

Auditoría 2026-12-27 en `docs/ideas.md`: carta, recetas/subrecetas y escandallos, ingredientes, proveedores, compras, recepción con lote/caducidad, stock, mermas, producción, mesas/reservas, canales y delivery, caja/pagos/fiscal, personal, APPCC, clientes, informes, hardware y seguridad/datos, con prioridad MVP/después. En papel queda cubierto el mapa completo; construido aún no.

## Probar en un ordenador

Sin Docker, con datos demo en memoria:

```bash
npm install
npm run dev
```

Abre http://localhost:3000. Entra como admin demo para probarlo todo sin cambiar de usuario (`admin@kantado.local` / `kantado123`, solo restaurante ficticio) o como gerente (`gerente@kantado.local` / `kantado123`) o empleado con PIN (caja 1111, cocina 2222, camarero 3333, encargada 4444). Quiosco demo con código 9999. Prueba TPV con descuento, ticket, cocina, personal/fichaje y Admin con stock/mermas/caja ciega.

Con MongoDB replica set:

```bash
docker compose up --build
```

Abre http://localhost:3000. La app usa MongoDB; sin `MONGODB_URI` usa memoria local para probar rápido.

Tests: `npm test`, `npm run typecheck`, `npm run build`.

Estado honesto: segunda tanda tocable con login/PIN, stock/receta/86/merma, personal, caja ciega, descuento auditado y ticket demo. Cobro simulado, sin hardware, sin pago real y sin VERI*FACTU. Los servidores MCP de cliente, empleado y gerente irán en nuestra nube, con llave por persona/tenant/local y auditoría; desarrollo/QA separado.
