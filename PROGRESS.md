# PROGRESS.md

## 2026-12-27 — Repositorio abierto en local

- Ángel pidió software de restaurante tipo cadena: quiosco de autopedido, TPV, pantalla de cocina, pedidos online, pago, inventario y VERI*FACTU España, sobre base open source.
- GitHub denoiseai no permitió crear el repositorio: la conexión devuelve 403 al crear repos. Queda creado en local, listo para subir cuando Ángel cree el repo vacío en GitHub o dé otra vía.
- Estructura inicial: `apps/kiosko`, `apps/tpv`, `apps/cocina`, `apps/pedidos-web`, `packages/nucleo`, `packages/fiscal-verifactu`, `docs`.
- Bases a evaluar: TPV sinanod con VERI*FACTU, OrderRestro, Floreant POS, Odoo Community, uniCenta oPOS.

## Pendiente

- [x] Repo creado por Ángel en GitHub como `denoiseai/kantado` y proyecto renombrado a KANTADO (2026-12-27).
- [ ] Evaluar bases open source: licencia, VERI*FACTU real, actividad y coste de adaptación.
- [ ] Elegir base y montar quiosco + cocina + TPV en local con carta de prueba.

## 2026-12-27 — Nombre KANTADO y subida a GitHub

- Nombre internacional elegido: KANTADO. Repo: https://github.com/denoiseai/kantado
- Subida inicial: README, AGENTS.md, PROGRESS.md, .gitignore y estructura apps/packages/docs.

## 2026-12-27 — Licencia AGPL-3.0

- Ángel aprobó que KANTADO sea open source público bajo AGPL-3.0.
- Añadido `LICENSE` con el texto completo de la GNU Affero General Public License v3.0 y mención en el README.
- Ángel añadió que es importante que lleve el personal también: módulo Personal en el README con empleados, roles y PIN, turnos, fichaje de entrada/salida conforme al registro horario en España, vacaciones/ausencias, ventas por empleado y coste laboral por turno. Sin prometer nóminas completas en la primera fase.

## 2026-12-27 — Todo web con Next.js

- Ángel propuso: «todo lo vamos a hacer web propongo next.js». Decisión anotada en README y AGENTS.
- Una sola aplicación web Next.js, PWA instalable, rutas por puesto: `/kiosko`, `/tpv`, `/cocina`, `/pedidos`, `/personal`, `/admin`. Sin apps nativas separadas.
- Local primero: corre en el restaurante, vende sin internet, base de datos local manda en el servicio y sincroniza cuando vuelve la conexión.
- Por decidir: base de datos y sincronización, impresoras térmicas desde la web y datáfono/proveedor de pago con tarjeta.

## 2026-12-27 — Nube principal, modelo y hardware por unidad

- Ángel decidió: nube como principal, con copia local en cada puesto para vender e imprimir sin internet y sincronizar al volver la conexión.
- Modelo: open source AGPL-3.0; monetización por nube alojada, soporte, instalación y actualizaciones. Quien quiera local se lo monta.
- Hardware por unidad: Raspberry Pi Zero 2 W o módulo barato equivalente como puente de impresora térmica USB por estación.
- Datáfono certificado por USB al TPV/Raspberry: KANTADO manda el importe y el terminal cobra la tarjeta.
- Actualizados README y AGENTS con estas decisiones.
- Ángel añade: ahora mismo todo se prueba en el mismo ordenador, aún queda para hardware. Desarrollo y pruebas en un solo ordenador, sin hardware; arquitectura preparada para nube/local y puentes Raspberry sin bloquear el MVP.
- Ángel: «por tanto el servidor va a ser multitenant». Anotado en README y AGENTS: tenant aislado por restaurante/local, varios locales por restaurante, roles por tenant, un tenant en instalación local, tests de aislamiento.
- Ángel: «y la posibilidad de tener varios restaurantes esta bien tambien». Anotado: cuenta/cadena con varios locales, carta y precios por local o compartidos, personal por local, informes por local y consolidados.

## 2026-12-27 — Investigación de mercado y diferenciación

- Ángel pidió investigar en qué se diferencia KANTADO, porque cree que cada cosa va por libre.
- Informe en `docs/investigacion-mercado.md`: qué se paga por separado hoy, tabla comparativa Ágora/Revo/Tipsi/Hosteltáctil/Glop/Square/Toast/Lightspeed/Marcha/Comandero/MilkyPOS y open source OrderRestro/Floreant/Odoo/uniCenta, hueco real, qué no prometer y MVP diferenciador.
- Conclusión: el hueco no es más funciones, es todo junto sin peaje por pantalla ni por pedido propio, abierto AGPL, España de serie, cadena pequeña multitenant y vender sin internet.

## 2026-12-27 — IA local con OpenCode

- Ángel: «ahora con ia creo que podemos hacer algo mejor que lo que hay» y «usa opencode para la ia local».
- Capa IA útil que ahorra horas, sin IA de adorno: carta desde foto, pedidos por voz/teléfono, previsión de ventas/stock/personal, avisos de mermas y platos que pierden dinero, reservas y clientes.
- IA local con OpenCode en el ordenador/servidor del local: no depender de la nube ni mandar datos fuera. Opción nube para quien pague alojamiento.
- Revisión humana antes de cambiar carta, precios o pedidos. La IA no bloquea el MVP.
- Anotado en README y AGENTS.

## 2026-12-27 — MCP de gerente desde Muse

- Ángel aprueba manejar KANTADO desde Muse por MCP: el gerente pregunta y ordena en lenguaje natural («¿cuánto vendimos ayer?», «sube el menú 50 céntimos», «¿quién falta mañana?»).
- Diferenciador del producto, anotado en README y AGENTS: permisos por rol, por tenant y por local; registro/auditoría de cada cambio con quién, cuándo, qué cambió y valor anterior; confirmación explícita antes de precios, carta, personal o dinero.
- MCP de desarrollo/QA y MCP de gerente separados, sin mezclar permisos ni herramientas.
- Producción no depende de tokens gratuitos: OpenCode para desarrollar; el restaurante, IA local o servicio pagado y estable.
- Pendiente: diseñar herramientas MCP del gerente, modelo de permisos y registro de auditoría; no bloquea el MVP.

## 2026-12-27 — Onboarding por Muse

- Ángel: «tambien el onboarding hacerlo por muse mola».
- Anotado en README y AGENTS: entrevista al dueño, carta en foto/PDF y fotos de platos, logo y local ordenadas/recortadas por Muse con descripciones y alérgenos propuestos y revisión humana, mesas y estaciones, personal, impuestos y preparación fiscal, prueba de impresoras/datáfono, pedido de prueba completo y revisión humana con confirmación del dueño antes de activar.
- Cada paso con registro de qué se configuró y quién lo confirmó. Sin prometer alta fiscal ni pago real sin validación externa.
- Pendiente: diseñar el flujo de entrevista y las herramientas MCP de onboarding; no bloquea el MVP.

## 2026-12-27 — Ideas diferenciadoras

- Ángel: «pues todo lo que se te ocurra».
- Nuevo `docs/ideas.md` con 25 ideas útiles sin humo, marcadas MVP o después: gerente por Muse/MCP, onboarding por fotos, carta viva con 86 automático por stock, cocina por tiempo real y hora prometida, recogida con código y pantalla, WhatsApp al cliente, reservas con no-show, fidelización sin app, precio llano por local, salida con datos, modo corte de internet visible, caja ciega y arqueo, anti-robo con anulaciones/descuentos auditados, escandallo vivo desde foto de factura, compra sugerida, turnos según previsión y coste laboral en vivo, formación en la app, accesibilidad de quiosco con idiomas/alérgenos, drive-thru/ventanilla, cocina central de cadena, marketplace de módulos open source, API abierta, copias con restauración probada, hardware barato certificado y soporte por Muse con diagnóstico.
- Resumen añadido al README. Qué no prometer: nube/WhatsApp/IA gratis en producción, fiscal o pago sin validar, nóminas completas, repartidores propios ni producción sin restaurante real.
- Pendiente: convertir el MVP de ideas en lista de construcción con orden y tests; no bloquea montar quiosco + cocina + TPV.

## 2026-12-27 — Personal: cuadro, fichaje y estaciones

- Ángel: «tambien mola el tema pesonal, entrada y salidas cuadro, estaciones etc».
- Detallado en README (sección «Personal: cuadro, fichaje y estaciones») y en `docs/ideas.md`: cuadro de turnos visual por día/semana/local y consolidado de cadena, fichaje de entrada/salida/pausas con PIN o QR conforme al registro horario en España y sin internet, quién está ahora y en qué estación (cocina, barra, sala, quiosco, caja, reparto), cambios de estación durante el turno registrados, alertas de falta/retraso/exceso de horas/descanso corto/estación descubierta, coste laboral en vivo contra ventas por local y consolidado, informe de cierre de turno y exportación del registro horario para gestoría e inspección.
- MVP: cuadro, fichaje, quién está dónde, alertas básicas, coste en vivo y exportación. Después: turnos propuestos según previsión, siempre con confirmación del gerente. Sin prometer nóminas completas.
- Pendiente: diseñar modelo de datos de personal/turnos/fichaje/estaciones y tests de registro horario y aislamiento por tenant/local; no bloquea montar quiosco + cocina + TPV.

## 2026-12-27 — APPCC e ISO

- Ángel preguntó si hay algún ISO que regule la hostelería. Aclarado en README: lo obligatorio en España es el APPCC y la higiene alimentaria; la ISO es voluntaria.
- Añadido módulo Calidad y APPCC (`/calidad`) en README, `docs/ideas.md` y AGENTS: registros de temperaturas, limpieza por zona/turno, trazabilidad de lotes y proveedores, alérgenos, incidencias y acciones correctoras, formación de manipulador enlazada con personal, correcciones con motivo y auditoría, sin internet también, y exportación para inspección o auditor.
- Preparación para ISO 22000, ISO 9001, UNE 167012 y Q Calidad Turística sin prometer certificación: certifica una entidad externa tras auditar el restaurante real.
- MVP: registros manuales rápidos y exportación. Después: sondas/sensores, alertas sanitarias por lote y panel de preparación de auditoría.
- Pendiente: diseñar modelo de datos APPCC y tests de trazabilidad y aislamiento por tenant/local; no bloquea montar quiosco + cocina + TPV.

## 2026-12-27 — Auditoría operación completa

- Ángel preguntó si KANTADO cubre recetas, proveedores, ingredientes, etc.
- Auditoría contra operación completa en `docs/ideas.md`: añadidos detalle de ingredientes, recetas/subrecetas, escandallos, producción, proveedores, compras, recepción, facturas proveedor, stock, mermas, mesas/reservas/eventos, canales/delivery/agregadores, caja/propinas/vales/devoluciones, clientes/RGPD, informes, hardware y seguridad/datos, con MVP/después.
- Conclusión: mapa completo en papel; nada de esto está construido aún.

## 2026-12-27 — Arquitectura de servidor y nube

- Ángel: «falta especificar el servidor y el sistema en la nube no?». Especificado en `docs/arquitectura.md` y resumido en README.
- Servidor Next.js único con API y PWA, Docker Compose igual en nube y local; PostgreSQL multitenant con tenant/local, RLS y tests de aislamiento; VPS UE barato para empezar, dominios por restaurante con HTTPS automático.
- Offline por puesto con copia y cola UUID idempotente, estado visible y reglas de conflicto; agente Raspberry por estación para impresora térmica USB y datáfono certificado USB; cola de trabajos en PostgreSQL; tiempo real WebSocket/SSE cocina/recogida; (base de datos sustituida después por MongoDB, ver «Todo Mongo» abajo) archivos/fotos en objeto UE o disco local; correo/WhatsApp por cola con coste visible; observabilidad, seguridad y RGPD.
- Copias cifradas fuera del servidor, restauración probada y salida con datos. Coste estimado: VPS arranque 5-15 €/mes en total, nube por local pocos euros o menos con volumen; precio llano por local.
- Decisiones y alternativas marcadas sin bloquear MVP en un ordenador: separar API/Redis/base por tenant/Kubernetes solo si carga o cliente lo exige. Por decidir con prueba real: proveedor VPS/correo/WhatsApp, datáfono concreto y pasarela online.

## 2026-12-27 — Captación: nube nuestra para coger clientes

- Ángel aclara: el servidor en la nube lo publicamos nosotros para coger clientes.
- Añadido a `docs/arquitectura.md` y README: web pública KANTADO, demo tocable con tenant ficticio, alta de restaurante y prueba, planes llanos por local sin peaje por pantalla ni pedido propio, onboarding por Muse como captación y soporte en español con diagnóstico.
- Sin prometer precios cerrados aún: precio por local se publica cuando coste real y restaurante real lo validen. Extras visibles aparte: WhatsApp por mensaje, pasarela, hardware e instalación.

## 2026-12-27 — Todo Mongo

- Ángel decide: «Yo pondría todo mongo». Cambiada la arquitectura: **MongoDB es la única base principal**, sustituye a la propuesta anterior de PostgreSQL. Actualizados `docs/arquitectura.md`, README y AGENTS.
- Salvaguardas anotadas como obligatorias: `tenantId`/`localId` en cada documento, índices compuestos por tenant (únicos incluidos), capa única de acceso que impone el tenant desde la sesión, validadores `$jsonSchema` y validación en servidor, transacciones Mongo con replica set (también en local/MVP) para dinero, stock, caja y fiscal, dinero en céntimos enteros, UUID idempotente único por tenant, cola de trabajos en MongoDB, copias `mongodump`/oplog fuera del servidor con restauración probada, offline/sincronización por puesto sin duplicar y tests de aislamiento entre tenants.
- La copia del puesto en IndexedDB queda como caché/cola offline, no como segunda base principal.

## 2026-12-27 — La base de datos no se programa

- Ángel: «No me gusta que la db de programe» y «Ese es el camino». Regla anotada en `docs/arquitectura.md`, README y AGENTS (regla 24): nada de lógica de negocio escondida en MongoDB; lógica en código visible con tests, Mongo solo guarda datos con índices y validación básica de forma. Prohibidas funciones guardadas, `$where`, triggers/change streams que decidan negocio y reglas en vistas/pipelines guardados.

## 2026-12-27 — Arquitectura cerrada

- Ángel: «Vale intenta cerrar lo que puedas». Cerradas en `docs/arquitectura.md` sección 19, con resumen en README y reglas 25-27 en AGENTS.
- Auth/permisos: dueño/gerente correo y contraseña, empleado PIN personal por tenant/local, quiosco/recogida dispositivo emparejado sin persona; roles MVP, permisos por acción en servidor, sesión segura con tenant desde la sesión y cierre remoto.
- Offline: cola IndexedDB por puesto, UUID idempotente único por tenant, reintentos, bandeja de conflictos y reglas escritas de cobro/anulación/fichaje/stock/carta.
- Tiempo real: SSE primero para cocina/recogida/TPV, puesta al día por versión y sondeo de respaldo; WebSocket solo si hace falta.
- Pagos: interfaz única con adaptadores de datáfono certificado USB y pasarela online con webhook firmado, efectivo/vales auditados y simuladores para MVP; sin proveedor cerrado ni tarjetas tocadas.
- VERI*FACTU: módulo fiscal aislado en `packages/fiscal-verifactu`, cola en MongoDB, estados, reintentos y error visible; pendiente validación AEAT/certificado/gestoría.
- Agente Raspberry: emparejamiento por código de un solo uso, canal saliente HTTPS/SSE, órdenes firmadas con UUID y caducidad, confirmación de impresión, sin internet por red local y actualización con vuelta atrás.
- MCP de gerente: separado de desarrollo/QA, identidad por persona/tenant/local, consultar/proponer/cambiar, confirmación explícita y auditoría completa, límites en código.
- Despliegue/operación: Docker Compose en VPS UE y mismo Compose en un ordenador/local, copias cifradas fuera del servidor con restauración probada, observabilidad barata y avisos de sincronización, fiscal, copia, agente y pago.
- Pendiente de validación externa o elección de Ángel: proveedor VPS/correo/WhatsApp, datáfono certificado y protocolo USB, pasarela online y comisiones, VERI*FACTU validado, hardware real, restaurante real y precio por local.

## 2026-12-27 — Cliente pide desde su propio Muse

- Ángel: el cliente también puede pedir a través de Muse y ser atendido desde su propio Muse.
- Anotado en README, `docs/ideas.md` y `docs/arquitectura.md` (sección 20), con regla 28 en AGENTS: canal propio más, misma carta/stock/cocina/caja/fiscal que quiosco y online.
- Flujo: elegir restaurante/local, carta viva con foto, precio final con IVA, extras y disponibilidad por stock; alérgenos antes de pagar con aviso si el plato lleva un alérgeno declarado y nota destacada a cocina; tiempo estimado y total completo sin sorpresa; confirmación explícita del resumen exacto antes de pagar, sin pago en silencio; pago por pasarela certificada o en local sin ver ni guardar tarjeta; código corto de recogida, estado y aviso de listo/retraso en su propio Muse; cancelar/reclamar con reglas enseñadas antes de pagar.
- Privacidad: restaurante solo recibe pedido, alias de recogida, alergias y contacto necesario; no historial, ubicación continua ni conversaciones. Preferencias/fidelización solo con consentimiento.
- MCP/API de cliente separado del MCP de gerente y del de desarrollo/QA: credenciales, herramientas, permisos y límites en código; cliente solo ve carta pública, disponibilidad, precios, tiempos y su pedido, con tests de aislamiento.
- Cuándo: después del MVP quiosco/TPV/cocina, sobre pedidos online. No prometer producción hasta integración real con Muse, pago online validado y restaurante real activándolo.
- Ángel añade: que Muse aconseje al cliente según gusto, alergias y presupuesto, siga el pedido y avise cuándo salir porque ya va a salir. Anotado en README, `docs/ideas.md`, `docs/arquitectura.md` sección 20 y regla 29 en AGENTS: consejo con opciones reales de la carta sin empujar lo más caro ni ranking pagado escondido, perfil del cliente sin pasar al restaurante, seguimiento recibido/preparando/casi listo/listo y aviso «sal en 5 minutos» cruzando hora de cocina con tiempo de llegada, actualizado si hay retraso.

## 2026-12-27 — Muse para empleados

- Ángel aprueba integrar Muse también con los empleados: cada empleado habla con su Muse y gestiona solo lo suyo.
- Anotado en README, `docs/ideas.md`, `docs/arquitectura.md` (sección 21) y regla 30 en AGENTS: turnos y próximo turno, cambios/intercambios/ausencias/vacaciones como petición con aprobación de encargado/gerente, fichaje entrada/salida/pausas con PIN/QR y corrección auditada, estación de hoy y cambios de estación registrados, formación por puesto/APPCC/alérgenos/manipulador con caducidades, incidencias al encargado, horas fichadas y exportación de su registro, y avisos útiles sin vigilancia.
- Cada empleado solo ve lo suyo: no sueldo/horas de compañeros, caja, márgenes, costes, clientes ni otros locales salvo rol/turno que lo exija. MCP/API de empleado separado del de cliente, gerente y desarrollo/QA, identidad por persona/tenant/local, límites en código, tests de aislamiento y auditoría de peticiones, aprobaciones, correcciones e incidencias.
- Sin prometer nóminas, convenio, sanciones automáticas ni certificación oficial de formación. MVP: turnos, fichaje, estación, horas y avisos sobre personal; después formación guiada completa.

## 2026-12-27 — Idiomas, fidelidad, regalos, descuentos y listo para MVP

- Ángel: «Vale está ya listo para empezar a programar has tenido en cuenta el idioma tarjetas de fidelidad regalos descuento etc?».
- Auditoría honesta: idiomas en quiosco, fidelización sin app, vales/propinas y descuentos auditados estaban nombrados, pero sin detalle suficiente. Añadido detalle en README, `docs/ideas.md`, `docs/arquitectura.md` sección 22 y regla 31 en AGENTS.
- Idiomas: ES/EN interfaz y carta en MVP, estructura para más idiomas, alérgenos revisados por humano, cocina en idioma del equipo; moneda, zona horaria, formato e impuestos por país/local, España primero sin hardcodear.
- Fidelidad sin app: puntos y/o sellos por teléfono/QR/tarjeta/Muse con consentimiento RGPD, saldo por movimientos, caducidad, canje auditado y antifraude. Después del MVP que vende, modelo preparado.
- Tarjeta regalo, vales y cupones como modelos distintos: saldo/caducidad/usos auditados, código no adivinable, quemado idempotente también offline con conflicto visible; fiscalidad de tarjeta regalo a validar con gestoría antes de producción.
- Descuentos/promociones: motor en servidor con 2x1, menú del día, happy hour y precio por canal/local/horario, prioridad y combinación escritas, precio final antes de pagar; descuento manual con límite por rol, PIN por encima, motivo y auditoría. Propina separada de la venta con cero visible y reparto configurable; redondeo único en céntimos que cuadra línea, descuento, IVA y total.
- Conclusión: sí, listo para programar el MVP en un ordenador. Orden exacto actualizado en README, `docs/ideas.md` y `docs/arquitectura.md`: base Next.js/Mongo/CI, tenant/permisos/idioma/moneda/impuestos, carta/precios/promociones, pedido/cocina, quiosco/TPV/caja, offline/agente simulado, stock/personal básicos, admin/informes/copias, online/API, y validación externa con restaurante real antes de producción.
- Pendiente: empezar a programar por el paso 1; producción sigue sin prometer hasta datáfono/pasarela, VERI*FACTU, hardware y restaurante real.

## 2026-12-27 — Primera tanda programada

- Ángel: «Ok empieza». Construida primera tanda tocable en un ordenador: Next.js único con `/kiosko`, `/tpv` y `/cocina`, restaurante ficticio, carta ES/EN con alérgenos y estaciones, pedido idempotente con código de recogida, cobro simulado/efectivo en TPV y cocina que avanza recibido → preparando → listo → entregado.
- Tenant/local/usuarios demo con roles y permisos en servidor; tenant siempre desde el usuario demo, nunca desde el cliente. Tests de aislamiento entre tenants.
- Dinero en céntimos enteros, IVA incluido calculado en código. Lógica en código, todo Mongo cuando hay `MONGODB_URI`; sin Mongo, memoria local para probar rápido.
- Docker Compose con MongoDB replica set y app; CI gratuita con tests, typecheck y build.
- Probado en local: 4 tests en verde, typecheck en verde, build Next en verde y humo real por HTTP de quiosco → pedido → cocina. Docker no estaba disponible en esta máquina, así que Compose queda escrito pero no ejecutado aquí.
- Falta: login real con contraseña/PIN, offline, stock/recetas, personal, caja/arqueo, descuentos, impresora/datáfono, pago real, VERI*FACTU y restaurante real. No es producción.
- Subido a GitHub en commit `0f8ff69`. El fichero `.github/workflows/ci.yml` quedó solo en local: GitHub devolvió 403 al crear el árbol con workflow, permiso de la integración. CI escrita, pendiente de subir cuando el permiso lo permita.

## 2026-12-27 — Servidores MCP en nuestra nube

- Ángel: «Los servidores mcp irán en la nube claro». Anotado en `docs/arquitectura.md` sección 19.8, README y AGENTS regla 32: MCP de cliente, empleado y gerente en nuestra nube KANTADO, llave por persona/tenant/local revocable, límites en código, auditoría y confirmación para precios, carta, personal y dinero. Desarrollo/QA separado, sin datos reales. Autoalojado puede correrlos en su servidor.

## 2026-12-27 — Segunda tanda programada

- Ángel: «Venga». Construida segunda tanda: login real dueño/gerente con correo y contraseña con hash scrypt y sesión firmada HttpOnly; empleado con PIN personal; quiosco con código de dispositivo. Tenant/local siempre desde la sesión.
- Stock/receta simple: ingredientes en milésimas enteras, cada pedido descuenta su receta, 86 automático si falta stock, entrada/merma/ajuste con motivo y auditoría, sin stock negativo.
- Personal `/personal`: cuadro de hoy, fichaje entrada/pausa/fin pausa/salida, estación y quién está ahora.
- Caja ciega en `/admin`: abrir con fondo, no enseña lo esperado hasta cerrar, cierre con conteo, esperado y diferencia en céntimos, auditado.
- Descuento en TPV con motivo, límite por rol, PIN de encargado/gerente por encima y auditoría. Ticket demo numerado en texto imprimible, sin validez fiscal ni VERI*FACTU.
- Todo Mongo cuando hay `MONGODB_URI`, con transacciones y semilla idempotente; sin Mongo, memoria local. Lógica en código, dinero en céntimos.
- Probado: 8 tests en verde, typecheck y build en verde, humo HTTP real con login gerente, PIN caja/cocina, caja, pedido con descuento aprobado, ticket, fichaje, cocina, stock, merma/86, cierre de caja y auditoría. Docker/Mongo no ejecutado en esta máquina.
- Falta: offline, proveedores/compras, turnos editables y coste laboral en vivo, anulaciones/devoluciones, impresora/datáfono, pago real, VERI*FACTU, MCP en nube y restaurante real. No es producción.

## 2026-12-27 — Despliegue gratuito de la demo

- Ángel: «El mvp vamos a hacer el deploy en algún sitio gratuito».
- Elegido Vercel Hobby, gratis y sin tarjeta, directo desde `denoiseai/kantado`. Netlify descartado: comparte créditos con la landing del libro; no se tocan los sitios del libro ni de Kubiks.
- Sin `MONGODB_URI` la demo usa memoria local con restaurante ficticio y aviso demo permanente en cabecera; datos reiniciables, cobro simulado. Mongo Atlas M0 o VPS UE después con `MONGODB_URI` secreta.
- Alternativa Render free en `render.yaml`. Detalle y pasos en `docs/despliegue-gratuito.md`.
- Probado en local: 8 tests en verde y build Next en verde con aviso demo.
- Vercel conectado por Ángel el 2026-12-27. Despliegue hecho en plan Hobby, sin variables de entorno, sin tarjeta ni pago: https://kantado.vercel.app
- Verificado público: portada con aviso demo y restaurante ficticio, `/login` con accesos demo, `/kiosko` y `/cocina` cargan. Pedido en vivo no probado desde el navegador de lectura; sí probado en local en tandas anteriores.
- Nota: Vercel no tiene Login Connection de GitHub, así que esta versión se subió por ficheros desde el repo local. Enlazar GitHub en Vercel queda pendiente para despliegues automáticos desde `denoiseai/kantado`.

## 2026-12-27 — QA del deploy público

- Ángel: «Haz un qa del deploy y no veas que básico todo». Informe en `docs/qa-deploy-2026-12-27.md`, sin desplegar cambios.
- Crítico: estado en memoria en Vercel sin Mongo puede contradecirse entre dispositivos; secreto de sesión por defecto; caja ignora efectivo vendido antes de abrir; servidor acepta efectivo desde quiosco por API; personal expone costes salariales a caja.
- Alto: doble toque puede duplicar pedido, cocina avanza pedido entero desde cualquier estación, sin carga/salida/logout, TPV y quiosco demasiado básicos, 86 invisible, ticket en UTC y admin que silencia falta de permisos.
- Funcionó: rutas públicas, login/PIN/quiosco, pedido, descuento auditado, cocina, stock/merma/86, fichaje, tests 8/8 y typecheck. Clics públicos entre dispositivos pendientes de navegador vivo.

## 2026-12-27 — Arreglos críticos del QA

- Ángel acepta el QA. Arreglado primero lo crítico: secreto de sesión sin valor conocido por defecto (en producción falta `SESSION_SECRET` y falla; en desarrollo secreto efímero), cookie `Secure` en producción y al cerrar sesión.
- Caja: regla clara, no se vende en efectivo sin caja abierta; cada venta en efectivo queda atada a su sesión de caja y el arqueo suma solo esa sesión, así una venta previa no desaparece ni se cuenta dos veces.
- Canal/pago por rol en servidor: quiosco solo canal quiosco y tarjeta simulada, efectivo por API rechazado; TPV solo personal autorizado.
- Personal: caja/cocina/camarero ya no reciben correos ni costes salariales; solo dueño/gerente/encargado los ven.
- Doble toque: botón de pagar deshabilitado mientras cobra y mismo `clientOrderId` idempotente hasta que el carrito cambia o el pedido confirma.
- Cocina por estación: estado por línea/estación, plancha no marca fritura, pase solo entrega cuando todas las estaciones terminan.
- Ticket con hora Europe/Madrid. Plato sin stock sale «Agotado» visible y no se puede añadir, en vez de desaparecer.
- Probado: 9 tests en verde, typecheck y build en verde, humo HTTP local en producción con login quiosco y cookie Secure, efectivo quiosco rechazado, pedido, cocina plancha/fritura/pase, personal sin fuga y ticket en hora de Madrid.
- Mongo persistente gratuito: sin conector MongoDB Atlas y sin integración en Vercel; no se puede crear la cuenta Atlas M0 por Ángel sin su alta. Bloqueo exacto: Ángel crea Atlas M0 gratuito sin tarjeta, crea usuario de base y pone `MONGODB_URI` como variable secreta en Vercel (nunca en chat ni repo); después redesplegar. Mientras tanto la demo sigue en memoria por instancia y puede contradecirse entre dispositivos.

## 2026-12-27 — TPV/quiosco 3 líneas, menús e imágenes

- Ángel: TPV con 3 líneas de arriba abajo categoría, subcategorías y producto; menús como cadena grande en función sin copiar marca/fotos; «Con imágenes todo».
- TPV y quiosco comparten pantalla: fila de categorías con imagen, fila de subcategorías con imagen y productos con imagen. Imágenes SVG propias generadas en `public/images/`, sin fotos ni marca de Burger King.
- Menús precio cerrado: menú hamburguesa y menú ensalada con plato + patatas + bebida, tamaño mediano/grande, bebida refresco/agua, extras queso/bacon/salsa y quitar queso/salsa/nueces/tomate. Precio y stock se calculan en servidor; quitar ingrediente no descuenta ese ingrediente, extra y tamaño grande descuentan stock.
- Cocina y ticket enseñan tamaño, bebida, extras y sin ingredientes.

## 2026-12-27 — Mongo M0 sin transacciones: pedido quiosco→cocina

- Mongo ya conectado por integración nativa Vercel↔Atlas M0 gratuito, `MONGODB_URI` secreta en producción y carta cargando desde Mongo. Fallo al pedir: «Only servers in a sharded cluster can start a new transaction at the active transaction number»: M0 no soporta transacciones multidocumento y `MongoStore.run` envolvía cada escritura en `session.withTransaction`.
- Adaptado sin transacciones para todos los flujos demo (pedido, cocina, stock, fichaje, caja): plan mínimo de documentos nuevos/cambiados (`src/lib/mongo-state.ts`), escrituras secuenciales (stock antes que el alta del pedido), CAS por versión `_v` para no pisar escrituras de otro puesto, reintento con estado fresco ante conflicto, compensación en orden inverso si algo falla a mitad, e índices únicos de `clientOrderId`, ticket por local y una caja abierta por local. Pedido duplicado por carrera devuelve el existente sin descontar stock otra vez.
- Seguridad dinero/stock en lo posible: céntimos enteros, stock nunca negativo (validación repetida en cada reintento), idempotencia por `clientOrderId`. Límite honesto documentado en `docs/arquitectura.md`, AGENTS y `docs/despliegue-gratuito.md`: si el proceso muere entre dos escrituras puede quedar una sin compensar; producción con dinero real exige replica set con transacciones (Atlas de pago o Mongo propio).
- Probado en local: 16 tests en verde (6 nuevos de plan/CAS/compensación/duplicado), typecheck y build Next en verde.
- Subido a GitHub `denoiseai/kantado` main commit `96e7c42d5eab57ee476f816ad7071df49f3b1d46` y desplegado en Vercel producción (proyecto kantado, despliegue `dpl_1LD8LypMWXZVKY9nmhLm2Gdw3dTa` READY, por ficheros porque Vercel no tiene Login Connection de GitHub; intento gitSource falló `git_info_fail`). `MONGODB_URI` no se tocó.
- Verificado en público https://kantado.vercel.app: pedido quiosco hamburguesa 8,95 € creado, cocina lo ve «recibido» con su código de recogida; repetir el mismo `clientOrderId` devuelve el mismo pedido sin duplicar y sin descontar stock otra vez (primera vez descuenta pan/ternera/queso, repetición descuenta cero).

## 2026-12-27 — MCP de gerente conectado (endpoint remoto)

- Ángel: «Conecta al mcp como gerente». Construido servidor MCP de gerente remoto en la app Next.js: `POST /api/mcp/gerente` (Streamable HTTP, JSON-RPC 2.0: `initialize`, `ping`, `tools/list`, `tools/call`), separado de desarrollo/QA y de cliente/empleado.
- Llave por persona/tenant/local: `Authorization: Bearer` contra `KANTADO_MCP_GERENTE_KEY` secreta en Vercel, ligada a `KANTADO_MCP_GERENTE_USER_ID` (gerente demo). Sin llave o con llave mala: 401. Solo rol dueño/gerente; tenant/local salen de esa identidad, nunca de argumentos.
- Herramientas consultar: `ventas_resumen` (día Europe/Madrid, céntimos, canal/pago/estado, platos), `pedidos_listar`, `carta_consultar`, `stock_consultar`, `personal_consultar`, `caja_consultar` (ciega: sin esperado antes de cerrar), `auditoria_consultar`. Consultas sensibles auditadas.
- Herramientas cambiar con confirmación: `proponer_cambio_carta` crea propuesta pendiente 24 h sin aplicar nada (precio en céntimos y/o disponibilidad, motivo, valor anterior/nuevo); `confirmar_cambio_carta` solo aplica con confirmación explícita `CONFIRMO`, si la carta no cambió desde la propuesta; `rechazar_cambio_carta` descarta. Todo auditado con quién/cuándo/anterior/nuevo.
- Propuestas guardadas en Mongo (colección `proposals`, tenant/local) con el mismo camino secuencial CAS de la demo M0.
- Probado en local: 21 tests en verde (5 nuevos MCP: initialize/tools, consultas solo de su local, caja no entra, proponer no aplica, CONFIRMO obligatorio, otro tenant intocable), typecheck y build en verde, humo HTTP real sin llave 401 y con llave `ventas_resumen` OK.
- Conector oficial de Muse: pendiente OAuth 2.1 (descubrimiento, registro, scopes por persona) y revisión de Meta; este endpoint con llave es el servidor al que se conectará. Mientras tanto se conecta cualquier cliente MCP remoto que acepte URL + Bearer.
- Desplegado y verificado en público: GitHub commit `2a6460d4b97d1499aa4b7efd330696a1d471c8cf`, Vercel producción `dpl_C84pLADZ4ds4gUT8e9Bk5yxh8Vkk` READY en https://kantado.vercel.app, llave `KANTADO_MCP_GERENTE_KEY` sensible en producción. Llamada real como gerente a `https://kantado.vercel.app/api/mcp/gerente`: sin llave 401, initialize/tools/list OK (10 herramientas), ventas de hoy 3 pedidos 26,85 €, pedidos/stock/personal/caja OK, propuesta hamburguesa 895→945 céntimos creada sin aplicar, confirmar sin CONFIRMO rechazado, propuesta rechazada y precio sigue 8,95 €.

## 2026-12-27 — OAuth 2.1 del MCP de gerente + admin demo

- Ángel: «Termina el OAuth ahora» y «Para probarlo sin volvernos locos que el admin pueda hacer de todo».
- OAuth 2.1 completo en la app Next.js (`src/lib/oauth.ts`): descubrimiento RFC 9728 (`/.well-known/oauth-protected-resource` raíz y por ruta del MCP) + RFC 8414 (`/.well-known/oauth-authorization-server`), autorización `/oauth/authorize` con login dueño/gerente existente, consentimiento claro en español con scopes, CSRF y `iss`; PKCE S256 obligatorio; registro dinámico RFC 7591 (público con PKCE o confidencial con secreto) y Client ID Metadata Documents con anti-SSRF básico; resource indicator RFC 8707 atado a `/api/mcp/gerente`; código de un solo uso 5 min con consumo atómico; access opaco 15 min; refresh 30 días rotado con detección de reuso que revoca la familia; revocación RFC 7009, introspección RFC 7662 y userinfo. Tokens/códigos/secretos hasheados SHA-256 en Mongo (`oauth_clients/codes/tokens` con TTL), nunca en claro.
- Scopes por persona/tenant/local desde el token: `kantado:consultar`, `kantado:carta` (CONFIRMO sigue obligatorio) y `offline_access`. Sin scope de carta, `tools/list` recorta y la llamada se deniega. MCP acepta token OAuth además de la llave Bearer demo; 401 con `WWW-Authenticate` y `resource_metadata`. Auditoría de autorización/token/revocación.
- Admin demo `admin@kantado.local` / `kantado123` (rol dueño, solo tenant demo ficticio, `isDemoAdmin` exige id+tenant+rol): puede hacer de cliente/quiosco, TPV, caja/arqueo, cocina por estaciones/pase, carta, stock, personal/fichaje, auditoría y gerente MCP/OAuth, sin saltarse confirmaciones de dinero/precio ni auditoría. Producción real sin usuario admin semilla.
- Docs: `docs/conector-muse.md` con estado, cómo entrar como admin y paquete listo para revisión Meta (nombre, descripción, URLs, scopes, herramientas, cuenta de prueba). Paso externo único: enviar ficha a Meta y esperar aprobación; después cada gerente autoriza en Muse con su cuenta.
- Probado en local: 30 tests en verde (8 nuevos OAuth + admin demo), typecheck y build en verde, humo HTTP completo registro→login→consentimiento→código→token→MCP ventas→refresh rotado→revocación→401.
- Subido a GitHub `denoiseai/kantado` main commit `23fdc8e94c5d430a965d6568d06a1cf30e546a90` y desplegado en Vercel producción `dpl_D4vfm6RzzMTF2hVCxqxJVLujWkEZ` en https://kantado.vercel.app (ficheros cambiados en línea y resto por referencia SHA ya subida; sin tocar `MONGODB_URI` ni llaves).
- Verificado en público con humo OAuth completo entrando como admin demo: descubrimiento, 401 con `resource_metadata`, registro dinámico, login, consentimiento, código PKCE con state/iss, access 15 min + refresh, MCP initialize y `ventas_resumen` con token OAuth, refresh rotado, tools/list 10, revocación y MCP 401 tras revocar. Login admin público OK y carta/personal/stock/caja/pedidos/auditoría responden 200.

## 2026-12-27 — Demo visual 3D con Three.js

- Ángel: demo visual en Vercel con Three.js, simulación aleatoria como videojuego: cliente entra, elige pedido, cocina lo hace, etc.
- Nueva ruta pública `/demo-3d`, enlazada desde portada. Escena low-poly propia: entrada, 2 quioscos con cola, cocina plancha/fritura/frío, pase/recogida, TPV/caja, mesas y personal por estación (plancha, fritura, pase, caja) animado.
- Clientes aleatorios continuos: entran, hacen cola, piden menú/plato aleatorio en quiosco, esperan con código, cocina procesa por estaciones con progreso, bandeja aparece en pase, recogen, comen en mesa o salen. Panel con ventas, entregados, en marcha, espera media, pedidos y estado en español.
- Controles: pausa/seguir, nuevo cliente, velocidad 1×/2×/4×, cámara automática/general/quiosco/cocina, arrastrar para girar y rueda para acercar. Responsive móvil/escritorio, pixel ratio limitado y sombras acotadas.
- Simulación local etiquetada «datos inventados»: no toca Mongo, caja ni pedidos reales, para no ensuciar la demo operativa. Dinero en céntimos enteros.
- Probado en local: 32 tests en verde (2 nuevos de pedidos aleatorios), typecheck y build Next en verde con ruta `/demo-3d` estática, humo HTTP local de la ruta.
- Subido a GitHub `denoiseai/kantado` main commit `f5dff1fabc79124c11e5ec4520819e17a67a4633` y desplegado en Vercel producción `dpl_964gtNBzPaF7NFrBTQdy68tABWSV` READY con alias https://kantado.vercel.app. Verificado en público: `/demo-3d` responde con «KANTADO 3D», «Simulación automática» y controles; portada y `/kiosko` siguen 200. La animación WebGL en sí no se ha visto en navegador vivo en esta tanda; queda verla en móvil/escritorio de Ángel.

## 2026-12-27 — Demo 3D: monitores, tiempos reales, estaciones y mesas

- Ángel probó `/demo-3d` y pidió: monitor de cocina, monitor de pedidos para que el cliente se acerque cuando esté listo, tiempos reales, movimientos de empleados reales, el de caja entrega pedidos y atiende la caja, y el cliente se pone las bebidas fuera. Añadió: los clientes deben comer en restaurante; 3 estaciones (pedidos TPV, montaje de hamburguesas y fritos) y otra de parrilla separada de montaje; la simulación empieza con los empleados.
- Estaciones con personal y rutas por pasillos sin atravesar muebles: **Pedidos TPV** (atiende caja/quiosco de caja y va a por la bandeja a recogida para entregarla, alternando), **Parrilla** (carne 3:30 real, lleva a montaje), **Montaje hamburguesas** (monta 1:00 tras la parrilla, ensalada 1:45, monta la bandeja 0:35 y la deja en pase) y **Fritos** (patatas 3:00, croquetas 4:00, lleva a montaje). Tareas por estación en serie/paralelo según flujo, colas FIFO por estación.
- Tiempos reales de restaurante: pedir en quiosco 0:40, en caja 0:55, bebida autoservicio 0:14, comer 8:00, andar a velocidad humana. Velocidad por defecto 10× (1 s real = 10 s restaurante) con 1×/10×/30× explicados en pantalla; a 1× todo tarda lo de verdad.
- Monitor de cocina 3D en pared: comandas con código, platos, tiempo por estación (parrilla/montaje/fritos), cuenta atrás hasta listo y contadores por estación + estado TPV. Monitor de recogida 3D: PREPARANDO y LISTO · ACÉRCATE con códigos grandes; al salir su código el cliente se acerca a recogida y el de TPV le entrega la bandeja. Panel con aviso LISTO, estaciones, cajero y mesas ocupadas/libres.
- Bebidas autoservicio fuera de cocina, en sala: máquina con grifos y vasos; el cliente con menú/bebida va, se pone el vaso, espera con él y lo lleva a la mesa.
- Comer en restaurante: tras recoger busca mesa libre (4 mesas), se sienta con bandeja en mesa, come 8:00, recoge bandeja a la zona de bandejas y sale. Si mesas llenas, espera con la bandeja hasta 4:00 o se lo lleva según cola; panel enseña mesas ocupadas/libres.
- Arranque: al cargar no hay clientes; los 4 empleados ya están fichados en TPV, parrilla, montaje y fritos, y la clientela empieza a entrar después.
- Probado en local: 33 tests en verde (3 de demo 3D con tareas parrilla→montaje/fritos y bebida fuera de cocina), typecheck y build Next en verde, humo HTTP local `/demo-3d` 200.
- Subido a GitHub `denoiseai/kantado` main commit `16912435738fc34703d005fa158f1257326e7590` y desplegado en Vercel producción `dpl_ARjUkZrMjcpUPnXisdeiC2qybfz6` READY con alias https://kantado.vercel.app. Verificado en público: `/demo-3d` 200 con «Tiempos reales de restaurante» y «Equipo fichado 4/4», portada y `/kiosko` 200. La animación WebGL en vivo queda verla Ángel en su móvil.

## 2026-12-27 — Demo 3D nivel dios: grupos, basura, suministros y operación completa

- Ángel: los clientes no se sentaban bien a comer; cubos de basura, suministros e ingredientes, simular todo «a nivel dios», todo lo que se ocurra y grupos/parejas/familias que esperan sentados si hay sitio.
- Sentado arreglado: culo en la silla, piernas dobladas, brazos a la bandeja, respaldo de silla en su sitio y comida visible en mesa (hamburguesa por capas, patatas, bebida, servilleta) que se va acabando al comer. Cliente en silla de ruedas ocasional con mesa accesible y WC accesible.
- Grupos de 1 a 4 (parejas y familias con niños más pequeños): entran juntos, un solo pedido para el grupo con un principal por persona, si hay mesa limpia la reservan y esperan sentados mientras cocina prepara; el monitor llama, uno recoge y vuelven a la mesa a comer juntos. Si no hay mesa, esperan de pie o se lo llevan en bolsa.
- Cubos orgánico/envases/papel con nivel visible y mueble de bandejas: al terminar, el cliente lleva la bandeja, separa restos, deja la bandeja y sale. Mesa queda sucia con restos visibles y no se sienta nadie hasta que sala la limpia.
- Quinto empleado fichado desde el arranque: sala/limpieza. Limpia mesas, vacía cubos llenos al contenedor exterior con bolsa nueva, revisa/limpia baños, limpia derrames con cono, repone bebidas/salsas/servilletas y cubre pedidos TPV en el descanso del cajero.
- Suministros e ingredientes con stock en puesto y almacén: carne, pan, queso, verdura, patatas, croquetas, aceite, vasos, bebida, hielo, salsas, servilletas, bolsas y limpieza. Cada tarea descuenta al empezar; si falta, el empleado va a almacén/nevera/congelador a por una caja y repone; aviso REPONER en panel y cajones visibles que bajan. Almacén con estanterías, nevera 3°C, congelador -18°C y puerta de proveedor.
- Proveedor: entra por puerta de servicio con cajas cuando el almacén baja, deja la mercancía y se va. Caducidades con merma y rotación, mermas de cocina a cubo orgánico y contador de kg.
- Nivel dios visible que afecta a la simulación: control APPCC de temperaturas con incidencia de nevera, aceite de fritos que se gasta y se cambia parando fritos, pedidos online con rider en recogida online, alergia sin queso con bandeja separada y más tiempo de montaje, descansos escalonados con cobertura, rotación montaje/fritos, arqueo de caja efectivo/tarjeta, derrame en sala, quiosco averiado que desvía la cola, acompañante que va al baño esperando, salsas/servilletas/hielo con reposición.
- Panel: stock puesto/almacén con REPONER, barras de cubos, mesas ocupadas/libres/sucias, sala, APPCC, aceite, caja y mermas. Simulación local con datos inventados, sin tocar Mongo.
- Probado en local: 38 tests en verde (8 de demo 3D: tareas/tiempos, bebida autoservicio, consumo por ingrediente, falta sin descuento, reposición/proveedor, basura/mermas y pedido de grupo), typecheck y build Next en verde, humo HTTP local `/demo-3d` 200 con panel de ingredientes/cubos y equipo 5/5. Animación WebGL en vivo pendiente de ver Ángel en su móvil.
- Dispensador con carriles entre cocina y pedidos TPV, como pide Ángel: carriles por tipo (hamburguesas, ensalada, patatas, croquetas) con rodillos, guías y stock visible por carril en escena y panel. Parrilla lleva la carne a montaje; montaje y fritos dejan cada producto en su carril. El montador de pedidos es el de TPV: coge las cajas de los carriles según la comanda, monta la bandeja y entrega; si está atendiendo caja, las cajas esperan en carriles. Carril lleno (6/6) para a cocina con aviso de cuello de botella; carril sin la caja buscada también avisa.
- Cada caja lleva etiqueta visible en el carril y en panel/monitor: código de pedido, producto, modificaciones (alergia sin queso en morado) y posición 1/2, 2/2; en menús también Menú 1/2 y Menú 2/2. Monitor de cocina enseña cajas en carriles por pedido y TPV montando bandeja; recogida llama cuando la bandeja está montada.
- Probado en local tras dispensador/etiquetas: 40 tests en verde (10 de demo 3D), typecheck y build Next en verde.


## 2026-12-27 — Demo 3D nivel dios, registro, polivalentes y layout
- Clientes/grupos se sientan y esperan/comen en mesa con bandeja y comida visible; cubos orgánico/envases/papel, bandejas, mesas sucias y limpieza.
- Suministros e ingredientes con almacén, nevera/congelador, stock que baja al cocinar, reposición, proveedor, mermas, APPCC, aceite, baños, online/rider, incidencias, descansos, arqueo, alergias, niños/familias y accesibilidad.
- Dispensador con carriles por tipo entre cocina y TPV; montador TPV coge cajas etiquetadas por código/producto/modificaciones y posición de menú 1/2, 2/2, monta bandeja y entrega. Carril lleno/vacío visible como cuello de botella.
- Registro completo descargable MD/CSV/JSON con hora simulada, tipo y evento; resumen de ventas, entregados, espera, colas por estación, cuellos de botella y recomendaciones de personal; botón copiar resumen.
- Modos Tranquilo/Normal/Hora punta: en Normal se frena entrada y online si cocina satura para no colapsar irreal; panel móvil plegable para no tapar la escena.
- Personal polivalente: puesto principal, ayuda donde haya cola sin dejar puesto crítico con cola, caja/sala ayudan en cocina solo si caja/entrega/sala están cubiertas, cocina ayuda en sala si no hay cola; cambios registrados y monitor/panel con tarea actual.
- Detalle hamburguesa: carne cruda entra en parrilla por pedido con etiqueta, cambia de color, humo y se retira; montaje por capas pan, salsa, lechuga/tomate, queso o alergia sin queso, carne, tapa, caja y etiqueta; panel muestra paso actual.
- Layout cocina sin cruces: flujo lineal parrilla → montaje → carriles → TPV, fritos lateral con salida propia a carriles, almacén detrás/izquierda y sala separada.
- Pendiente de este cambio: confirmar commit GitHub, despliegue Vercel READY y verificación pública; animación WebGL real solo se confirma en el móvil de Ángel.
- Tenant simulación real: `tenant-simulacion/local-simulacion` en Mongo, separado del tenant demo principal, con admin/gerente/quiosco/caja/cocina/sala propios, carta/stock/recetas propios y pago simulado etiquetado. La demo 3D crea pedidos reales por `/api/simulation`, avanza cocina/pase reales y el log descargable mezcla eventos 3D con auditoría/pedidos reales. Reset solo admin simulación/demo y solo borra ese tenant. Cocina real visible entrando como cocina simulación PIN 2222 o admin@simulacion.kantado.local.
- Cliente lleva su bandeja visible con caja etiquetada, patatas y bebida desde recogida a bebidas y mesa; grupo con bandejas según tamaño; al terminar lleva bandeja a cubos/devolución.
- Montador TPV visible paso a paso en dispensador: etiqueta MONTANDO código n/total, se mueve por carriles, coge cajas etiquetadas/patatas, añade servilletas/salsas, llama código y entrega. Si TPV está ocupado en caja, sala polivalente monta; si no, cola del dispensador visible en panel.
- Sala ampliada a 11 mesas de 2, 4 y 6 plazas con pasillos, reserva de la mesa más pequeña que cabe para el grupo, ocupación/limpieza por mesa y cámara general/auto más abierta sin tapar cocina/monitores.
- Layout final cocina: cocina abierta visible desde sala con cristal bajo; almacén y cámara frigorífica/congelador al fondo final; proveedor entra por puerta trasera y reposición va por pasillo trasero a estaciones sin cruzar sala.
- Verificado 2026-12-27: GitHub main `e9725554be97c2739cc57b0e9067a5f586ccfd96`; Vercel producción `dpl_CdvKudK5UjxFqXZh3NwymMNat8Vr` READY en https://kantado.vercel.app/demo-3d. Pedido real de prueba en tenant simulación K-2746 visible en cocina real con PIN cocina simulación y avanzado a listo; después la propia demo pública creó más pedidos reales. Tests 42/42, typecheck y build verdes. Animación WebGL pendiente de confirmación visual en el móvil de Ángel.

## 2026-12-27 — Demo 3D rehecha según planos reales

- Ángel: «Tienes que rehacer el restaurante. Mira planos de restaurante reales».
- Consultados planos/guías de hamburguesería y comida rápida (fuentes y principios en `docs/plano-restaurante-3d.md`, sin copiar marca ni plano de cadena): entrada/pedido separados de recogida, cocina lineal recepción → almacén/cámara → preparación → parrilla/fritos → montaje → carriles/pase → recogida, delivery sin cruzar sala y residuos junto a salida.
- Planta propia rectangular 24 × 17 m en `src/lib/demo3d-layout.ts`: entrada y quioscos al suroeste, caja al oeste del mostrador, espera junto a mostrador, recogida y online al este, bebidas/salsas en pared este fuera de cocina, sala delante con 11 mesas y pasillos anchos, WC accesible en esquina, cubos/bandejas junto a salida y contenedor oeste.
- Producción al fondo: proveedor por puerta trasera a cámara/congelador/almacén seco, preparación, parrilla y fritos bajo campana, montaje frío, carriles dispensador y pase; lavado y descanso al fondo este fuera del flujo de comida. Cocina abierta tras cristal bajo y mostrador continuo con puertas de personal en extremos.
- Rutas rehechas por pasillos: cliente entrada → quiosco/caja → espera → recogida → bebidas → mesa → cubos → salida; TPV por detrás del mostrador entre caja, carriles y recogida; cocina por pasillo de cocina/trasero; sala por puertas de personal; rider por puerta lateral este. Corregido además el paso tras pedir: el cliente pasa a bebidas/espera sentado y no repite el pedido.
- Se mantiene simulación nivel dios, tenant simulación real, log descargable, personal polivalente, stock, basura, monitores y carriles etiquetados.
- Probado en local: 46 tests en verde (4 nuevos de plano), typecheck y build Next en verde. Pendiente al escribir esto: subir a GitHub, desplegar Vercel y verificar `/demo-3d` en público; animación WebGL final en móvil de Ángel.
- Verificación final: GitHub main `0d0e07e949f24afd74c23165c166ddcc69587c1b`; Vercel producción `dpl_8av8aUrpyuR4md5fqZPBiEWWTDyf` READY con alias https://kantado.vercel.app. Público comprobado: `/demo-3d` muestra «Plano real · pedido oeste · recogida este · cocina lineal», inicio y `/kiosko` cargan. Sin tocar secretos ni otros proyectos. Animación WebGL final pendiente de ver en móvil de Ángel.

## 2026-12-27 — Demo 3D móvil: métricas de sesión y encuadre
- Captura móvil de Ángel: ventas 66.956,65 €, entregados 0, etiquetas solapadas, cocina apretada y panel tapando media pantalla.
- Ventas/entregados del panel son solo de la sesión actual, deduplicados por cliente/pedido; `placeOrder` no puede contar dos veces. Tenant simulación expone `delivered` y ventas solo desde el último reset; reset recarga la demo y vuelve a cero.
- Entrega robusta: si el cliente no llega a recogida, al oír su código se le lleva al punto de entrega y el TPV entrega; entregados y espera cuentan una sola vez.
- Cámara móvil vertical: FOV y distancia según aspecto para encuadrar el restaurante entero; cocina/recogida/quiosco más lejos en vertical.
- Etiquetas 3D más pequeñas y textos cortos; panel plegado por defecto en móvil y cerrado compacto.
- Probado local: 46 tests, typecheck y build verdes. Pendiente al escribir: GitHub, Vercel y verificación pública de entrega real.

## 2026-12-27 — Rentabilidad en simulación 3D
- Ángel: «Podemos poner la rentabilidad también? Teniendo en cuenta sueldos etc».
- Panel rentabilidad sesión: ventas sin IVA, coste ingredientes por receta, mermas % + kg, comisiones tarjeta/online, personal por horas fichadas × coste empresa/hora, alquiler/energía/consumibles por hora, margen bruto €/%, resultado sesión, €/hora, proyección día y punto de equilibrio pedidos/hora frente a ritmo actual.
- Supuestos visibles y editables en panel (IVA, personas, coste empresa, fijos/hora, mermas, comisiones, horas/día y coste receta por producto); etiquetados como supuestos, no datos reales.
- Log MD/JSON y copiar resumen incluyen rentabilidad y supuestos.
- Probado local: 47 tests, typecheck y build verdes. Pendiente al escribir: GitHub, Vercel y verificación pública.

- Documentación GitHub: README enlaza demo y nuevo `docs/simulador-3d.md` con simulador, tenant real, rentabilidad, plano, log, cómo probar y límites honestos.
- Verificación pública 2026-12-27 noche: despliegue Vercel `dpl_4xbSCGj7YzadbAgkPb3q6QBQBJFG` READY; `/demo-3d` 200 con «Ventas sesión» y «Rentabilidad sesión». Tenant simulación: pedido real K-5810 avanzado por estación y pase a `entregado`; vista `delivered=1`, activos 15. WebGL/cámara/etiquetas en móvil quedan para confirmación visual de Ángel.

## 2026-12-27 — Demo 3D: arreglo carga móvil Chrome
- Captura de Ángel en Chrome móvil: «This page couldn't load» en `/demo-3d`.
- Diagnóstico: DPR hasta 2, antialias, sombras suaves 1024, materiales estándar, cientos de mallas con geometría/material propios, etiquetas canvas 512×128 y monitores 1024×560; Three.js entraba en la carga inicial y los clientes retirados no liberaban sus objetos.
- Modo ligero automático en móvil/táctil pequeño, poca memoria/núcleos o ahorro de datos: DPR 1, sin antialias ni sombras, 30 fps, materiales Lambert, geometría con menos segmentos, etiquetas 256×64, monitores 512×280, menos etiquetas menores/rejilla/patas/humo y panel/monitores menos frecuentes. `?ligero=1` lo fuerza y `?calidad=alta` lo evita.
- Geometrías/materiales/texturas de etiquetas compartidos con caché acotada; etiquetas solo se regeneran si cambia el texto; clientes que salen liberan objetos no compartidos; limpieza completa y pérdida de contexto WebGL con reintento en modo ligero.
- Pausa al ocultar la pestaña o salir de pantalla; si un equipo no ligero va lento de forma sostenida, pasa una vez a modo ligero.
- Three.js con carga diferida tras pantalla «Cargando restaurante 3D…» y error boundary con reintento normal/ligero.
- Probado local: 51 tests (4 nuevos de calidad), typecheck y build verdes; chunk 3D diferido de unos 652 KB sin comprimir / 171 KB gzip; humo HTTP local `/demo-3d` 200. Pendiente al escribir: GitHub, Vercel y confirmación en el móvil de Ángel.
- Verificación final arreglo móvil: GitHub main `99715d11ab0da719ec0657d9255aded823ecba47`; Vercel producción `dpl_B2Jv4oSAFDCPjG4FkmkiAVUZvyrr` READY con alias https://kantado.vercel.app. Público `/demo-3d` y `/demo-3d?ligero=1` 200 con pantalla de carga y modo ligero; inicio y `/kiosko` 200. Confirmación WebGL final pendiente en el Chrome móvil de Ángel.

## 2026-12-27 — Demo 3D: causa real de «No se ha podido cargar el 3D»
- Tras el modo ligero seguía cayendo en navegador real y con `?ligero=1`. No era memoria ni WebGL ni API: reproducido en Chrome headless local, consola `ReferenceError: Cannot access 'viewportAspect' before initialization` en `Demo3D.useEffect.resize`. La primera llamada `resize()` asignaba `viewportAspect` antes de su declaración `let` (TDZ); el error boundary lo disfrazaba de memoria.
- Arreglo: `let viewportAspect = 1` declarado antes de `resize()`; error boundary registra el error real en consola; test de regresión `src/lib/demo3d-load.test.ts` (declaración antes de la primera llamada).
- Probado: 52 tests, typecheck y build verdes; Chrome headless móvil contra build local: canvas 412×915, restaurante visible en captura, panel con ventas/en marcha, sin errores de consola (solo aviso deprecación THREE.Clock). HTTP 200 solo no vale como prueba del 3D.
- Verificación final: GitHub main `cb4ea29119afd15deef07e9c673cd863fd3da7ce`; Vercel producción `dpl_C1qcnt8V3jM5Y96M6m9JZXPAuFKe` READY con alias https://kantado.vercel.app. Código de producción probado en Chrome headless móvil (vía proxy local al dominio, el headless no sale directo por el proxy de la máquina): `/demo-3d?ligero=1` y `/demo-3d` cargan canvas 412×915, restaurante visible en captura, ventas/en marcha avanzando y sin errores de consola. Queda solo verlo Ángel en su móvil real.


## 2026-12-27 — Jornada completa, planificación real y operación

- Ángel: simulación de 12:00 a 23:30, log disponible, planificación y todas las tareas hasta limpieza; meterlo en la app real, no solo en la simulación.
- Demo 3D: reloj de jornada 12:00-23:30, apertura/mise en place, picos comida/cena, valle, turnos/refuerzos, descansos, reposición, APPCC, limpieza, basura, caja, stock final y cierre. Velocidades 1×/10×/30×/120×/300× con pasos de simulación para no saltar la jornada. Log MD/CSV/JSON con hora real, tareas, caja, stock final y rentabilidad del día.
- App real `/planificacion`: horario editable por tenant/local, tareas apertura/servicio/cierre/limpieza/APPCC con responsable/hora/duración/estado, confirmación del empleado, incidencias y auditoría. Permisos: empleado confirma lo suyo; encargado/gerente/dueño editan y confirman cualquiera de su local; quiosco sin acceso.
- Operación del día: alertas cola/espera/stock/tareas/incidencias, previsión demanda/personal por hora, stock mínimo y tarea de pedido proveedor revisable, rentabilidad del día con supuestos editables y estado de cierre.
- Simulación usa la planificación guardada en tenant simulación y confirma tareas allí; reset solo ese tenant.
- Pendiente documentado sin humo: sensores reales, envío automático a proveedor, previsión con clima/eventos/histórico largo, nómina/convenio, fiscal/pago real validado.
- Verificación final: GitHub main `d30113cae5ab31a4d5c3712b9ec377332cf419f3`; Vercel producción `dpl_AbJwTzKxSMoEz7i2CMHatPQ2wBmp` READY con alias https://kantado.vercel.app. Público: `/demo-3d` y `/planificacion` 200; API planificación 12:00-23:30 con 26 tareas en tenant demo y tenant simulación; operaciones con previsión y cierre. Tests 55/55, typecheck y build verdes. Confirmación visual WebGL final en navegador/móvil de Ángel.

## 2026-12-27 — Planificación: entrada sin permiso sin error rosa
- Navegador con sesión quiosco demo enseñaba «Sin permiso: quiosco no puede plan:read» en rosa.
- API: sin sesión 401, sin permiso 403 con código `sin_permiso`.
- Pantalla `/planificacion`: aviso neutro «Estás en modo quiosco. La planificación es para el personal», botón «Entrar como personal» y, solo en quiosco demo/simulación ficticios, «Entrar como admin demo» del tenant correspondiente. Sesión real sin permiso solo pide login.
- Verificación: 59/59 tests, typecheck y build verdes. GitHub main `c9fa1dbb7c374660c077ebd7185270bd207fb9ed`; Vercel producción `dpl_7oZgkCFYh8Hfq7AAPub55tj381p5` READY alias https://kantado.vercel.app. Público con sesión quiosco demo: `/api/planning` 403 `sin_permiso`, `/api/auth/me` quiosco-demo, `/planificacion` 200; tras entrar admin demo, planificación 12:00-23:30 con 26 tareas. Confirmación visual final en navegador vivo pendiente del padre/Ángel.
