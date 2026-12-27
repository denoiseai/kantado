# Ideas diferenciadoras de KANTADO

Ángel (2026-12-27): «pues todo lo que se te ocurra».

Esto no es una lista de humo para vender. Es el mapa de ideas que diferencian a KANTADO de un TPV normal, ordenadas por cuándo entran: **MVP** (primera versión que vende en un restaurante real) y **después** (cuando el MVP ya funcione). Cada idea dice qué problema quita. Si una idea no quita trabajo, dinero o errores, no entra.

Principio: todo junto, sin peaje por pantalla ni por pedido propio, abierto AGPL-3.0, España de serie, cadena pequeña y vender sin internet. La IA y Muse son diferenciadores solo si ahorran horas de verdad, con permisos, registro y revisión humana.

## Resumen rápido

| Idea | Cuándo | Qué quita |
|---|---|---|
| Gerente por Muse/MCP | MVP (consultas) y después (órdenes) | Entrar en paneles para preguntar y cambiar cosas |
| Onboarding por fotos con Muse | MVP | Semanas de alta con técnico y formularios |
| Cliente pide desde su propio Muse | Después (API/MCP cliente) | Instalar app de cada restaurante y aprender cada carta |
| Muse para empleados | MVP (turnos/fichaje/avisos) y después (formación) | Llamar al encargado para turnos, horas e incidencias |
| Carta viva con 86 automático por stock | MVP | Vender lo que ya no hay y enfadar al cliente |
| Cocina ordenada por tiempo real y hora prometida | MVP | Comandas en orden de llegada que salen tarde |
| Recogida con código y pantalla | MVP | Gritos, colas y pedidos equivocados |
| Aviso al cliente por WhatsApp | Después | Llamadas de «¿está ya?» |
| Reservas con control de no-show | Después | Mesas vacías reservadas que no aparecen |
| Fidelización sin app: puntos y sellos | Después | Puntos que nadie usa porque hay que instalar algo |
| Tarjetas regalo, vales y cupones | Después | Dinero guardado y ofertas sin control ni saldo claro |
| Promociones: 2x1, menú del día, happy hour, precio por canal/local/horario | MVP (básico) | Ofertas a mano que descuadran caja y enfadan al cliente |
| Idiomas ES/EN, moneda e impuestos por país | MVP | Cliente que no entiende la carta y España hardcodeada |
| Propina y redondeo exacto | MVP | Propina mezclada con venta y tickets que no suman |
| Precio llano por local | MVP (modelo) | Sorpresas por pantalla, módulo y pedido |
| Salida con datos | MVP | Quedar atrapado en el proveedor |
| Modo corte de internet visible | MVP | Pánico y no saber si se puede vender |
| Caja ciega y arqueo | MVP | Descuadres sin responsable |
| Anti-robo: anulaciones y descuentos auditados | MVP | Robos por anulación y descuento sin rastro |
| Escandallo vivo con factura de proveedor en foto | Después | Costes viejos y platos que pierden sin saberlo |
| Compra sugerida | Después | Quedarse sin género o tirar comida |
| Personal: cuadro, fichaje, estaciones y coste en vivo | MVP (cuadro/fichaje/estaciones) y después (previsión) | No saber quién está, dónde, ni cuánto cuesta el turno |
| Formación de empleados en la app | Después | Enseñar el TPV a cada persona nueva |
| Accesibilidad del quiosco: idiomas y alérgenos | MVP | Clientes que no pueden pedir solos |
| Drive-thru / ventanilla | Después | Canal de cadena grande para locales pequeños |
| Cocina central de cadena | Después | Cada local preparando lo mismo por su cuenta |
| Marketplace de módulos open source | Después | Esperar a que nosotros hagamos cada integración |
| API abierta | MVP (lectura) y después (completa) | No poder conectar gestoría, delivery o web |
| Copias y restauración probada | MVP | Copia que existe pero no restaura cuando hace falta |
| Hardware barato certificado por nosotros | Después | Comprar aparatos caros o que no funcionan |
| Soporte por Muse con diagnóstico | Después | Llamar a soporte y explicar el fallo desde cero |
| APPCC e ISO: temperaturas, limpieza, trazabilidad, incidencias | MVP (registros) y después (sensores/auditoría) | Carpetas de papel sin rellenar hasta la inspección |

## MVP: lo que tiene que estar para vender

### 1. Gerente por Muse/MCP

El gerente pregunta y ordena hablando: «¿cuánto vendimos ayer?», «sube el menú 50 céntimos», «¿quién falta mañana?».

- MVP: consultas en lenguaje natural con permisos por rol, tenant y local.
- Después: órdenes que cambian carta, precios, personal o dinero, siempre con confirmación explícita y registro de quién, cuándo, qué cambió y valor anterior.
- MCP de gerente y MCP de desarrollo/QA separados. Producción no depende de tokens gratuitos.

### 2. Onboarding por fotos con Muse

Alta hablando con Muse: entrevista al dueño, carta en foto/PDF, fotos de platos, logo y local ordenadas y recortadas, descripciones y alérgenos propuestos, mesas, estaciones, personal, impuestos, prueba de impresoras y datáfono, pedido de prueba completo y confirmación del dueño antes de activar. Detalle en el README.

### 2 bis. Cliente pide desde su propio Muse

Ángel (2026-12-27): el cliente pide a través de Muse y se le atiende desde su propio Muse. Es el canal que ningún TPV tiene: sin instalar la app de cada restaurante, hablando como siempre.

- Carta viva con foto, precio final con IVA, extras, menús y disponibilidad real por stock; si algo se acaba, aviso y alternativa antes de cobrar.
- Alérgenos por plato antes de pagar, pregunta por alergias y aviso claro si un plato lleva un alérgeno declarado. La alergia llega a cocina destacada.
- **Consejo según gusto, alergias y presupuesto**: su Muse le conoce y propone dos o tres opciones reales de la carta que encajan con lo que le gusta, lo que no puede comer y lo que quiere gastar, con precio y tiempo. Sin empujar lo más caro ni inventar platos; si el presupuesto no llega, alternativa más barata u otro restaurante. Gustos y alergias solo con su permiso, y el restaurante no recibe su perfil: solo el pedido y las alergias necesarias.
- Tiempo estimado y total completo antes de confirmar, con gastos de envío si los hay. Sin sorpresas.
- **Confirmación explícita antes de pagar**: resumen en llano y sí del cliente. Sin sí no hay pedido ni cobro; nunca pago en silencio.
- Pago por pasarela certificada o en el local; ni Muse ni KANTADO ven ni guardan la tarjeta.
- Código corto de recogida y **seguimiento en su propio Muse**: recibido, preparando, casi listo, listo, sin tener que preguntar.
- **Aviso de cuándo salir**: Muse cruza el tiempo real de cocina con lo que tarda el cliente en llegar y le dice «sal en 5 minutos, tu pedido sale a las 14:20». Si cocina se retrasa, retrasa la salida y avisa antes. Ni esperar en la puerta ni comida fría. Retrasos e incidencias también por ahí.
- Privacidad: el restaurante solo recibe pedido, alias de recogida, alergias y contacto necesario para ese pedido. No historial, no ubicación continua, no conversaciones. Preferencias y fidelización solo con consentimiento.
- Cancelación, devolución y reclamación desde el mismo Muse, con reglas claras antes de pagar.
- **MCP/API de cliente separado** del MCP/API de empleado, del MCP de gerente y del de desarrollo/QA: solo carta pública, disponibilidad, precios, tiempos y su pedido. Nada de caja, personal, costes ni otros clientes.

Cuándo: después del MVP que vende en quiosco/TPV/cocina, sobre la API de pedidos online. No prometerlo hasta tener pago online validado, restaurantes reales en la nube y reglas de cancelación/devolución probadas.

### 2 ter. Muse para empleados

Ángel (2026-12-27): Muse también con los empleados. Cada empleado habla con su Muse y gestiona solo lo suyo, sin papel en la pared ni llamadas al encargado para lo básico.

- **Turnos**: próximo turno, semana completa, local, estación, descansos, vacaciones y ausencias. Aviso si el cuadro cambia.
- **Cambios con aprobación**: pedir cambio, intercambio, ausencia o vacaciones; no se aplica solo. Aprueba encargado/gerente y queda auditado quién pidió, quién aprobó y resultado. Antes de enviar, aviso si rompe descanso, exceso de horas o deja estación descubierta.
- **Fichaje**: entrada, salida y pausas con PIN/QR personal, registro horario España, también offline. Aviso de salida olvidada y corrección con motivo aprobada; nada de reescribir horas en silencio.
- **Estación**: dónde le toca hoy, tareas de apertura/cierre y cambio de estación en el turno registrado.
- **Formación**: guías por puesto, práctica sin tocar caja/cocina real, APPCC, alérgenos y manipulador con caducidades. Registra completado; no certifica.
- **Incidencias**: falta, retraso, avería, falta de género, accidente o problema con cliente, con foto si ayuda; llega al encargado y se cierra con registro.
- **Horas**: fichadas día/semana/mes, diferencia contra cuadro y exportación de su registro. Sin prometer nómina ni convenio.
- **Avisos**: turno mañana, cambio aprobado/rechazado, fichaje olvidado, formación que caduca y mensajes del encargado. Sin vigilancia: nada de ubicación continua fuera del turno ni conversaciones privadas.
- **Solo lo suyo**: no ve sueldo/horas de compañeros, caja, márgenes, costes, clientes ni otros locales salvo rol/turno que lo exija.
- **MCP/API de empleado separado** de cliente, gerente y desarrollo/QA, identidad por persona/tenant/local, límites en código y auditoría de peticiones, aprobaciones, correcciones e incidencias.

Cuándo: MVP turnos, fichaje, estación, horas y avisos sobre el módulo de personal; después formación guiada completa. No prometer nóminas, convenio ni certificación de formación.

### 3. Carta viva con 86 automático por stock

«86» en cocina es «se ha acabado». Cuando el stock de un ingrediente o plato llega a cero, el plato desaparece solo del quiosco, la web, el QR y el comandero, en todos los canales a la vez. Al reponer, vuelve solo o con un toque.

- Evita vender lo que no hay, que es el error que más enfada.
- Aviso al encargado antes de llegar a cero: «quedan 3 raciones de croquetas».
- El 86 manual sigue existiendo para lo que la cocina decida.

### 4. Cocina que ordena por tiempo real y hora prometida

La cocina no trabaja solo por orden de llegada. Cada plato tiene su tiempo real de preparación aprendido del servicio, y cada pedido su hora prometida al cliente. La pantalla ordena por qué hay que empezar ahora para cumplir todas las horas prometidas, por estación.

- Semáforo por pedido: en tiempo, justo, tarde.
- Si un pedido va a llegar tarde, avisa antes a sala y al cliente, no después.
- Los tiempos se aprenden del local, no de una tabla inventada.

### 5. Recogida con código y pantalla

Cada pedido de recogida tiene código corto y pantalla de estado como en las cadenas: preparando, listo, entregado. El cliente mira la pantalla, no pregunta. Entrega confirmando el código para no dar el pedido a otro.

### 6. Precio llano por local

Modelo, no función: un precio por local, publicado, sin peaje por pantalla, módulo ni pedido propio. La nube y el soporte se cobran; el código es abierto y quien quiera local se lo monta. La comisión de tarjeta y de plataformas de delivery son de terceros y se dicen claras, sin esconderlas en el precio.

### 7. Salida con datos

El restaurante se puede ir cuando quiera con todo: carta, clientes, ventas, facturas, personal y stock exportables en formatos abiertos, y autoalojamiento con el mismo código AGPL. Sin rehenes. Esto vende confianza, sobre todo contra proveedores que cobran por salir.

### 8. Modo corte de internet visible

Cuando se cae internet, cada puesto lo dice en grande y en llano: «Sin internet. Puedes seguir vendiendo. Se sincronizará solo». Y enseña cuántos pedidos están pendientes de sincronizar. Al volver la conexión, sincroniza sin perder ni duplicar, y lo confirma en pantalla. Nada de descubrir el corte al cerrar caja.

### 9. Caja ciega y arqueo

Al cerrar turno, quien cuenta el dinero no ve lo que el sistema espera. Cuenta, introduce la cantidad y solo entonces KANTADO enseña la diferencia. Así el arqueo no se ajusta a la cifra esperada. Diferencias con responsable, turno y registro.

### 10. Anti-robo: anulaciones y descuentos auditados

Anular una línea, borrar un pedido cobrado, aplicar descuento o abrir cajón sin venta piden PIN y motivo, y quedan registrados con quién, cuándo, cuánto y qué había antes. Informe de anulaciones y descuentos por empleado y turno para el gerente, también preguntable por Muse: «¿quién anuló más esta semana?».

### 11. Accesibilidad del quiosco: idiomas y alérgenos

Quiosco usable por cualquiera: **español e inglés desde el MVP** y estructura para más idiomas sin tocar negocio —catálogos de interfaz y nombre/descripción/alérgenos por idioma, español de reserva, revisión humana de alérgenos—, letra grande, contraste, fotos claras, alérgenos visibles antes de pagar y aviso al pedir un plato con alérgeno declarado. Idioma por cliente en quiosco/online/ticket; cocina siempre en idioma del equipo. Moneda, zona horaria, formato de fecha/número e impuestos por país/local, España primero sin hardcodear España. Sin cuenta obligatoria para pedir.

### 12. API abierta (lectura en MVP)

API documentada para leer ventas, carta y pedidos, para gestoría, web propia y herramientas del restaurante. Escritura completa después, con claves por tenant y permisos. La API es parte del producto abierto, no un extra de pago escondido.

### 13. Copias y restauración probada

Copia automática de los datos del tenant y prueba periódica de restauración en un entorno de prueba: la copia vale solo si restaura. Aviso al gerente si la última copia buena es vieja. En local, copia en el propio equipo y opción de copia externa cifrada.

### 14. Personal: cuadro, fichaje y estaciones

Ángel (2026-12-27): «tambien mola el tema pesonal, entrada y salidas cuadro, estaciones etc». Detalle completo en el README, sección «Personal: cuadro, fichaje y estaciones». En resumen:

- **Cuadro visual** por día, semana y local, consolidado de cadena: arrastrar turnos, copiar semana, huecos sin cubrir en rojo, vacaciones y ausencias en el mismo cuadro, y el empleado ve su turno y pide cambios desde el móvil con aprobación registrada.
- **Entradas, salidas y pausas** con PIN o QR, conforme al registro horario en España, también sin internet. Correcciones con motivo y auditoría; olvido de salida avisado, no cerrado en silencio.
- **Quién está ahora y en qué estación**: cocina, barra, sala, quiosco, caja y reparto, con cambios de estación durante el turno registrados. Cocina y comandas saben qué estaciones tienen gente.
- **Alertas**: falta, retraso, exceso de horas, descanso corto entre turnos y estación descubierta en hora punta. También preguntable por Muse.
- **Coste laboral en vivo contra ventas**, por local y consolidado, con informe de cierre de turno. Sin prometer nóminas completas.
- **Exportar registro horario** por empleado, local y periodo para gestoría e inspección.

MVP: cuadro, fichaje, quién está dónde, alertas básicas, coste en vivo y exportación. Después: turnos propuestos según previsión de ventas, con el gerente confirmando siempre.

### 15. APPCC e ISO: registros que se hacen solos de lo fácil que es hacerlos

Ángel (2026-12-27) preguntó si hay ISO que regule la hostelería. Lo obligatorio en España es el APPCC y la higiene alimentaria; la ISO es voluntaria. Detalle completo en el README, sección «APPCC e ISO». En resumen:

- **Temperaturas** de cámaras, congeladores, vitrinas y conservación, con rango seguro, aviso fuera de rango, responsable y hora. Manual rápido en MVP; sondas/sensores después, sin inventar datos sin sensor.
- **Limpieza** por zona y turno, quién y cuándo, foto opcional, y lo no hecho en rojo antes del cierre.
- **Trazabilidad de lotes y proveedores**: entrada con proveedor, lote, caducidad y albarán en foto; del plato vendido al lote usado, y ante alerta sanitaria, qué lotes, platos y fechas están afectados.
- **Alérgenos** por plato e ingrediente en quiosco, QR y online, con aviso de revisar si cambia proveedor o receta.
- **Incidencias y acciones correctoras**: qué pasó, producto afectado, decisión, responsable y comprobación de cierre. Incidencia sin acción correctora = abierta y visible.
- **Formación de manipulador** y renovaciones enlazadas con personal, con avisos de caducidad.
- Correcciones con motivo y auditoría, también sin internet, y exportación para inspección o auditor.
- **Preparación, no certificación**: registros alineados con ISO 22000 (inocuidad), ISO 9001 (calidad), UNE 167012 (hostelería en España) y Q Calidad Turística (ICTE). Certifica una entidad externa tras auditar el restaurante real; KANTADO no promete el sello.

MVP: registros manuales rápidos y exportación. Después: sensores automáticos, alertas sanitarias por lote y panel de preparación de auditoría.

## Después: cuando el MVP ya vende

### 14. Aviso al cliente por WhatsApp

«Tu pedido está listo» y avisos de reserva por WhatsApp, con consentimiento del cliente y plantillas claras. Ojo: WhatsApp Business tiene coste por conversación y reglas de Meta; se cobra o se limita, no se promete gratis para siempre.

### 15. Reservas con control de no-show

Reserva con recordatorio, confirmación con un toque y, si el local quiere, señal o tarjeta de garantía para grupos y horas punta. Historial de no-show por cliente para decidir con datos, no a ojo. Liberar la mesa automáticamente si no confirman.

### 16. Fidelización sin app: puntos y sellos

Puntos y ofertas con el número de teléfono, QR en el ticket, tarjeta física con QR o su propio Muse, sin instalar app ni crear cuenta con contraseña, y solo con consentimiento RGPD revocable. El cliente se identifica en quiosco, TPV u online y suma. **Puntos** por euro o **sellos** por visita/producto («el décimo café gratis»), a elegir por el restaurante, con saldo, caducidad, qué suma y qué se canjea visibles antes de sumar. Canje como descuento auditado en ticket; antifraude contra sumar dos veces el mismo ticket o canjear sin identificarse; ajuste manual de saldo con quién y por qué. Campañas simples: «vuelve esta semana y el postre va por la casa», con coste medido. Después del MVP que vende, con modelo preparado desde el diseño.

### 16 bis. Tarjetas regalo, vales y cupones

Tres modelos distintos, un solo gesto al canjear: escanear o teclear código. **Tarjeta regalo**: importe vendido, código único no adivinable, saldo parcial, caducidad configurable, movimientos auditados y devolución solo con permiso/motivo; fiscalidad validada con gestoría antes de venderla en producción. **Vales**: devolución, invitación o interno, con tipo, importe/producto, caducidad, locales donde vale y quién lo emitió; sin cambio en dinero salvo regla expresa. **Cupones**: código único o campaña con fechas, locales, canales, mínimo, productos incluidos/excluidos, usos totales y por cliente y combinación con otras ofertas; cupón quemado en servidor, también offline idempotente con conflicto visible si se usa dos veces sin internet. Después del MVP, datos preparados.

### 16 ter. Promociones, descuentos, propina y redondeo

Motor en código del servidor: **2x1**, segunda unidad al 50 %, **menú del día**, **happy hour**, porcentaje/importe, producto gratis y **precio por canal, local y horario**, con fechas, horas, locales, canales, productos, mínimo, combinación y prioridad escrita si chocan. Precio final con ahorro enseñado antes de pagar; si caduca mientras pide, recálculo y reconfirmación. **Descuento manual** con límite por rol, PIN de encargado/gerente por encima, motivo obligatorio y auditoría de quién/cuándo/cuánto/líneas/antes-después, con informe por empleado y turno. **Propina** libre o sugerida sin empujar, cero visible, separada de la venta y reparto configurable sin decidir nómina. **Redondeo** único en servidor en céntimos enteros: líneas, descuento repartido y total cuadran exactos en el ticket. MVP básico; campañas finas después.

### 17. Escandallo vivo con foto de factura de proveedor

Foto o PDF de la factura del proveedor y KANTADO propone precios nuevos por ingrediente. El dueño confirma y el escandallo de cada plato se recalcula: qué platos ganan, cuáles pierden y cuánto. Aviso cuando un plato cae bajo el margen mínimo.

### 18. Compra sugerida

Con ventas, stock, escandallos y previsión, KANTADO propone el pedido al proveedor: qué, cuánto y para cuándo, sin pasarse de lo que se tira. El encargado revisa y envía. Nada de compra automática sin humano.

### 19. Turnos según previsión (sobre el módulo de personal)

Con el cuadro, el fichaje y las estaciones del MVP ya funcionando, la previsión de ventas por día y franja propone turnos y avisa de personal de más o de menos antes del servicio. El gerente decide y confirma; KANTADO no impone turnos ni sustituye el convenio ni la ley de registro horario.

### 20. Formación de empleados en la app

Modo práctica con pedidos de mentira que no tocan caja ni cocina real, y guías cortas por puesto dentro de la app: camarero, cocina, caja. La persona nueva practica sin miedo y el encargado ve quién ha completado qué.

### 21. Drive-thru / ventanilla

Canal ventanilla para locales con coche o recogida rápida: pedido, pago, código, pantalla de estado y tiempos por coche. Solo donde el local lo tenga; no es para todos ni se promete sin hardware y espacio reales.

### 22. Cocina central de cadena

Para cadenas pequeñas: la cocina central prepara y reparte a los locales, con pedidos internos, stock en tránsito y coste por local. Carta común con precios por local y producción planificada según previsión de cada local.

### 23. Marketplace de módulos open source

Módulos de la comunidad con licencia clara: delivery, contabilidad, reservas, hardware concreto. Revisión básica de seguridad y compatibilidad antes de listarlos, y cada módulo dice quién lo mantiene. Lo que entre en el núcleo sigue AGPL; ningún módulo puede cerrar datos del restaurante.

### 24. Hardware barato certificado por nosotros

Lista corta de hardware probado por nosotros: Raspberry puente, impresoras térmicas, tablets, pantallas y datáfonos certificados por USB que sabemos que funcionan con KANTADO, con guía de compra e instalación. Certificado quiere decir probado en un restaurante real, no una pegatina.

### 25. Soporte por Muse con diagnóstico

El gerente describe el fallo a Muse y Muse mira el diagnóstico del puesto: conexión, impresora, datáfono, última sincronización, errores recientes, con permiso del restaurante y sin ver datos de clientes que no hagan falta. Resuelve lo simple, y si hace falta humano, pasa el caso con el diagnóstico ya hecho.

## Qué no prometer

- Nube gratis para siempre, WhatsApp gratis o IA gratis en producción: tienen coste real.
- VERI*FACTU o TicketBAI antes de validarlos con gestoría y pruebas reales.
- Pago con tarjeta sin terminal certificado y proveedor real conectado.
- Nóminas completas, repartidores propios ni compatibilidad con cualquier impresora o datáfono.
- Previsiones exactas: la IA propone con datos del local y el humano confirma.
- Producción sin un restaurante real probándolo en servicio, con corte de internet incluido.
- Invisibilidad ni trucos fiscales: todo cobro deja registro y la salida con datos es para el dueño, no para esconder ventas.
- Certificación ISO 22000, ISO 9001, UNE 167012 ni Q Calidad Turística: KANTADO prepara registros y trazabilidad; certifica una entidad externa tras auditar el restaurante real.

## Orden sugerido

Orden exacto de programación del MVP en un ordenador, cada paso tocable y con tests:

1. Base Next.js única + Docker Compose + MongoDB replica set + CI gratuita + restaurante ficticio de prueba.
2. Tenant/local/usuarios/permisos con aislamiento probado; idioma ES/EN, moneda, zona horaria e impuestos por local.
3. Carta/precios ES/EN con foto y alérgenos; precio por canal/local/horario, menú del día, happy hour y 2x1 básico en servidor, en céntimos.
4. Pedido idempotente, código de recogida y cocina por estación con hora prometida y SSE.
5. Quiosco con cobro simulado y TPV con mesas/cuenta partida, descuento manual con permiso/motivo/auditoría, propina, redondeo exacto, ticket y caja ciega/arqueo.
6. Offline por puesto sin duplicar, agente impresora/datáfono simulado y estado de sincronización visible.
7. Stock básico con receta simple, 86 automático y merma con motivo; personal básico con cuadro, fichaje, estaciones y coste en vivo.
8. Admin/informes mínimos, cierre diario, exportación con datos y copias con restauración probada.
9. Pedidos online propio y API de lectura; después MCP/API Muse cliente, empleado y gerente separados.
10. Validación externa antes de producción: datáfono/pasarela reales, VERI*FACTU AEAT/gestoría, Raspberry/impresora y restaurante real. Después del MVP: fidelidad puntos/sellos, tarjeta regalo, vales/cupones, más idiomas, WhatsApp, reservas/no-show, escandallo vivo, compra sugerida, turnos por previsión, formación y soporte por Muse; cadena y ecosistema al final.

## Auditoría de operación completa (2026-12-27)

Ángel preguntó si cubrimos todas las necesidades: recetas, proveedores, ingredientes, etc. Respuesta honesta: en papel, tras esta auditoría, sí el mapa completo; construido, aún no. Huecos que faltaban detallados y añadidos:

### Cocina y coste: recetas, ingredientes y escandallos

- **Ingredientes** con unidad de compra y de uso, merma de limpieza, alérgenos, caducidad y stock mínimo por local.
- **Recetas y subrecetas**: plato, preparación previa y salsa base con cantidades, rendimiento, tiempo, estación y foto de emplatado.
- **Escandallo** por plato y menú: coste, margen, precio recomendado y aviso bajo margen. Cambia ingrediente o proveedor y se recalcula.
- **Producción**: lista de preparación del día según previsión y reservas, cantidades a producir, etiquetas con fecha/hora y caducidad.
- MVP: ingredientes, receta simple, escandallo y descuento de stock al vender. Después: subrecetas, producción y cocina central.

### Proveedores, compras y recepción

- **Proveedores**: contacto, días de reparto, pedido mínimo, precios pactados y productos que sirve cada uno.
- **Compras**: propuesta por stock/previsión, pedido por WhatsApp/email/PDF, comparación de precios y aprobación del gerente.
- **Recepción**: albarán en foto, cantidades y precios contra pedido, diferencias, lote y caducidad a APPCC, entrada a stock.
- **Facturas de proveedor**: foto/PDF, vencimientos, pagos pendientes y exportación a gestoría. Sin prometer contabilidad completa.
- MVP: proveedores, entrada manual con lote/caducidad y aviso de stock bajo. Después: compra sugerida y factura en foto.

### Stock, mermas e inventario

- Stock por local y almacén, traspasos entre locales, inventario contado con móvil y diferencias auditadas.
- **Mermas** con motivo: caducado, roto, error cocina, invitación, consumo personal. Coste de merma por día y plato.
- Caducidades próximas en rojo y sugerencia de usar antes lo que caduca primero.
- MVP: stock, inventario y merma con motivo. Después: traspasos y previsión fina.

### Sala, mesas y reservas

- Plano de mesas, unir/dividir, traspasar mesa, cuenta por persona, propina y pago partido.
- Reservas, lista de espera, grupos/eventos con menú cerrado y señal. MVP: mesas y cuenta partida. Después: reservas/no-show y eventos.

### Canales de venta y delivery

- Quiosco, TPV, comandero, QR mesa, online propio, teléfono/voz y ventanilla comparten carta, stock y cocina.
- Delivery propio con zonas, mínimo, gasto envío y repartidor; integración Glovo/Uber/Just Eat después, con comisión visible por pedido.
- MVP: quiosco/TPV/comandero/online propio. Después: QR, agregadores y reparto.

### Caja, pagos y fiscal

- Apertura/cierre, caja ciega, arqueo, fondo, retiradas, propinas por empleado/turno/bote separadas de la venta, vales, tarjetas regalo, cupones, descuentos con permiso/motivo, invitaciones y devoluciones auditadas; redondeo en céntimos que cuadra línea, descuento y total.
- Pago efectivo, tarjeta datáfono USB, Bizum/online después; factura a cliente/empresa, ticket, IVA por canal y VERI*FACTU validado.
- MVP: caja, arqueo, ticket, propina, descuento manual auditado, promociones básicas y registro fiscal preparado. Después: factura empresa, fidelidad puntos/sellos, tarjeta regalo, vales/cupones de campaña y Bizum.

### Clientes e informes

- Cliente con teléfono, alergias, preferencias, historial, idioma, puntos/sellos sin app, tarjeta regalo/vale/cupón y consentimiento RGPD revocable. Sin vender datos.
- Informes: ventas por hora/canal/plato/local, margen, coste personal, mermas, anulaciones, stock, proveedores y cierre diario para gestoría.
- MVP: informes básicos y exportación. Después: fidelización y previsión.

### Hardware, seguridad y datos

- Impresoras por estación, cajón, báscula, etiquetas, pantalla cliente/recogida, lector QR y datáfono certificado USB.
- Roles/PIN, tenant aislado, auditoría, copias probadas, exportación total, RGPD, cifrado en tránsito y permisos por local.
- MVP: impresora, cajón, roles, copias y exportación. Después: báscula/etiquetas y hardware certificado.

### Lo que queda fuera o no se promete

Nóminas completas, contabilidad completa, repartidores propios como flota, certificación ISO/APPCC, fiscal/pago sin validar, compatibilidad con todo hardware y producción sin restaurante real.
