# Arquitectura de servidor y nube — KANTADO

Ángel (2026-12-27): «falta especificar el servidor y el sistema en la nube no?». Sí, faltaba. Este documento lo especifica: qué corre dónde, con qué, cuánto cuesta y qué queda por decidir. Sin humo y sin bloquear el MVP, que se desarrolla y prueba en un solo ordenador.

Principio que manda sobre todo lo demás: **el restaurante vende aunque se caiga internet, aunque se caiga la nube y aunque se caiga un puesto**. La nube es el sistema principal para datos, cadena e informes; el servicio en el local nunca depende de ella para cobrar una comanda.

## 1. Piezas del sistema

| Pieza | Dónde corre | Para qué |
|---|---|---|
| App web Next.js (PWA) | Nube y copia local en cada puesto | Quiosco, TPV/comandero, cocina, pedidos, personal, admin, calidad |
| Servidor KANTADO (API) | Nube (VPS UE) o local | Reglas de negocio, pedidos, caja, fiscal, informes, MCP de gerente |
| MongoDB | Junto al servidor | Única base principal: datos de todos los tenants, con aislamiento |
| Cola de trabajos | Junto al servidor | Correo, WhatsApp, fiscal, informes, copias, IA |
| Tiempo real | Servidor → puestos | Cocina, recogida, quién está dónde, estado de pedidos |
| Archivos (fotos) | Almacén de objetos UE o disco local | Fotos de platos, carta, albaranes, facturas, APPCC |
| Agente local | Raspberry Pi Zero 2 W por estación | Impresora térmica USB y datáfono certificado USB |
| IA local OpenCode | Ordenador/servidor del local | Carta desde foto, previsión, avisos; datos sin salir |
| MCP gerente | **En nuestra nube** | Manejar KANTADO desde Muse con permisos y auditoría |
| MCP/API cliente | **En nuestra nube**, superficie pública separada | Que el cliente pida desde su propio Muse: carta, alérgenos, tiempo, pago, recogida y aviso de listo |
| MCP/API empleado | **En nuestra nube**, superficie privada por persona | Que cada empleado vea y gestione solo lo suyo: turnos, cambios, fichaje, estación, formación, incidencias, horas y avisos |

En un solo ordenador (desarrollo y MVP) todo esto son procesos locales: Next.js, MongoDB local en Docker como replica set de un nodo, cola en el mismo proceso y agente simulado que imprime en pantalla o en PDF. La arquitectura no obliga a tener nube para empezar.

## 2. Servidor: Next.js

- **Una aplicación Next.js** con rutas por puesto (`/kiosko`, `/tpv`, `/cocina`, `/pedidos`, `/personal`, `/admin`, `/calidad`) y API en el mismo proyecto. Sin microservicios: un solo despliegue, fácil de montar en local y barato en nube.
- **PWA instalable** en quiosco, tablet de cocina, TPV y móvil del camarero. La PWA guarda carta, mesas, personal y cola de operaciones para trabajar sin internet.
- **API con reglas en el servidor**: precios, IVA, descuentos, anulaciones, stock y fiscal se calculan y validan en servidor, nunca se fía del navegador. Dinero en céntimos enteros.
- **Roles y PIN por tenant y local**: cada puesto entra con su rol; el servidor comprueba permiso en cada operación, también las que llegan por MCP.
- **Auditoría en el servidor**: cada cambio serio deja quién, cuándo, qué y valor anterior. Sin registro no se ejecuta.

Alternativa considerada: servidor separado (NestJS/Fastify) + front Next.js. Se descarta para empezar: dos despliegues, más coste y más lío. Si el tiempo real o la carga lo piden, se separa después sin cambiar la app de los puestos.

## 3. Base de datos: MongoDB, todo Mongo

Decisión de Ángel (2026-12-27): «Yo pondría todo mongo». **MongoDB es la única base de datos principal**, en nube y en instalación local. Nada de PostgreSQL ni de segunda base para dinero o stock. La copia que guarda cada puesto en el navegador (IndexedDB) es caché y cola offline del puesto, no otra base principal: al sincronizar, manda MongoDB.

Mongo encaja con carta, menús, modificadores, pedidos y documentos que cambian por local. Pero dinero, stock y multitenant no se dejan a la flexibilidad: se ponen salvaguardas obligatorias desde el primer día.

### Salvaguardas obligatorias

- **Multitenant en cada documento**: todo documento de negocio lleva `tenantId` y, cuando es de un restaurante concreto, `localId`. Sin excepción: carta, pedidos, cobros, stock, personal, fichaje, APPCC, fiscal, archivos y auditoría. Lo compartido por cadena lleva `tenantId` y lista de locales o `localId: null` explícito, nunca ausente por despiste.
- **Índices compuestos que empiezan por tenant**: por ejemplo `{ tenantId: 1, localId: 1, estado: 1, creadoEn: -1 }`. Los índices únicos también incluyen tenant: `{ tenantId: 1, localId: 1, codigo: 1 }` único, para que dos restaurantes puedan tener el mismo código sin chocarse y uno no pueda pisar al otro.
- **Aislamiento sin RLS**: MongoDB no tiene Row Level Security como PostgreSQL, así que el aislamiento lo impone una única capa de acceso a datos en el servidor. Esa capa añade `tenantId`/`localId` desde la sesión autenticada a cada consulta y escritura; ningún parámetro del cliente puede cambiar de tenant. Prohibido consultar colecciones de negocio fuera de esa capa. **Tests de aislamiento obligatorios**: tenant A no ve, no toca, no borra y no adivina datos de tenant B, ni por API, ni por MCP, ni por identificador directo; la cadena ve sus locales y solo los suyos.
- **Validación básica de forma en la base, lógica en código**: validadores `$jsonSchema` solo para forma (campos obligatorios, tipos y rangos obvios). Las reglas de negocio —precios, IVA, descuentos, stock, permisos, fiscal, qué estado puede seguir a cuál— viven en código visible del servidor, con tests, nunca escondidas en la base. Esquemas y migraciones versionados en el repo; actualizar nube y local es el mismo procedimiento.
- **Dinero en céntimos enteros**: precios, IVA, descuentos, propinas y cobros como enteros de céntimos (`precioCentimos`), nunca decimales flotantes. Cantidades de ingredientes en unidades enteras mínimas (gramos, mililitros, unidades). Cada cobro deja registro y el total se recalcula en servidor.
- **Transacciones Mongo para lo que no puede quedar a medias (producción)**: cobrar un pedido, descontar stock, cerrar caja, anular con auditoría y registrar fiscal deben ir en transacción multidocumento, con MongoDB como **replica set** y `writeConcern: majority`.
- **Demo en Atlas M0 gratuito (2026-12-27)**: M0 no soporta transacciones multidocumento (`Only servers in a sharded cluster can start a new transaction...`), así que la demo escribe secuencial e idempotente sin transacción: plan mínimo de documentos cambiados, CAS por versión `_v` (si otro puesto tocó el documento no se pisa, se reintenta con estado fresco), índices únicos de `clientOrderId`, ticket por local y una caja abierta por local, y compensación en orden inverso si una escritura falla a mitad. Límite honesto: si el proceso muere entre dos escrituras puede quedar una sin compensar; vale para demo con cobro simulado, no para dinero real. Producción: Atlas de pago o Mongo propio en replica set con transacciones.
- **Actualizaciones atómicas e idempotencia**: cada operación lleva UUID único con índice único por tenant, así reintentar no duplica pedidos ni cobros; el stock nunca queda negativo porque la validación se repite en cada reintento con estado fresco.
- **Historial que no se reescribe**: pedidos, cobros, fichaje, APPCC y fiscal son documentos con correcciones auditadas, no documentos que se editan en silencio.
- **Cadena y locales**: tenant = cuenta/cadena; local = restaurante físico. Carta y precios compartidos o por local; personal, caja, stock y APPCC por local; informes por local y consolidados con agregaciones siempre filtradas por `tenantId`.

### La base de datos no se programa

Ángel (2026-12-27): «No me gusta que la db de programe» y «Ese es el camino». Regla de KANTADO: **nada de lógica de negocio escondida en MongoDB**.

- MongoDB solo guarda datos, con índices y validación básica de forma (`$jsonSchema`: campos, tipos, rangos obvios).
- Prohibido: funciones JavaScript guardadas en la base, `$where`, triggers o change streams que decidan negocio por su cuenta, pipelines de agregación guardados como vistas con reglas dentro y cualquier cálculo de precio, IVA, stock o fiscal hecho dentro de la base.
- Las consultas y agregaciones que hagan falta se escriben en código del repo, se revisan y llevan tests como el resto. Los change streams, si se usan, solo avisan («ha cambiado esto»); quien decide qué hacer es el código del servidor.
- Motivo en llano: lo que está en código se lee, se prueba y se corrige. Lo escondido en la base nadie lo ve hasta que rompe en un restaurante un viernes por la noche.

Alternativa considerada y descartada por Ángel: PostgreSQL multitenant con RLS. Daba aislamiento en la propia base y transacciones relacionales; a cambio, carta/pedidos flexibles costaban más. Con todo Mongo, el precio es disciplina: capa única de acceso, validadores, índices compuestos y tests de aislamiento no son opcionales. Una base Mongo por tenant solo si un cliente grande lo exige y lo paga.

## 4. Nube: VPS en la UE, barato para empezar

- **Un VPS en la UE** (Hetzner u equivalente europeo) con **Docker Compose**: Next.js, MongoDB (replica set), cola, tiempo real y proxy HTTPS con certificados automáticos. Nada de Kubernetes para empezar: caro de operar y no hace falta.
- Datos en la **UE** por RGPD y latencia: restaurantes en España, servidor en Europa.
- **Escalar por pasos**: VPS pequeño → VPS mayor → replica set MongoDB de tres nodos → segundo servidor de app tras balanceador. Sharding por `tenantId` solo si un volumen enorme lo pide, no antes. Cada paso solo cuando las métricas lo pidan.
- **Instalación local igual que la nube**: el mismo Docker Compose en un mini PC o Pi 5 del restaurante, con un tenant. Quien se lo monta, usa el mismo sistema; quien paga nube, no toca nada.
- **Actualizaciones**: imagen versionada, despliegue con vuelta atrás a la versión anterior si algo falla, y aviso en horas sin servicio, nunca en plena comida.

Coste orientativo de arranque: VPS UE pequeño unos 5-15 €/mes para los primeros restaurantes, más copias y dominio. Es coste nuestro de servicio, no por restaurante: con varios locales en el mismo VPS, el coste de nube por local baja a pocos euros o menos. Precio al restaurante: llano por local y mes, sin peaje por pantalla ni por pedido propio; el margen está en nube, soporte, instalación y actualizaciones, como manda el modelo AGPL.

## 5. Dominios por restaurante

- Cada restaurante con su dirección: `nombre.kantado.app` o dominio propio (`pedidos.surestaurante.es`) apuntando al mismo servidor. El servidor sabe el tenant por el dominio.
- Carta pública y pedidos online en esa dirección, con su logo, fotos y colores. Quiosco, TPV y cocina entran por la misma dirección con su PIN.
- HTTPS automático por dominio; dominio propio del restaurante con instrucciones simples y verificación antes de activar.
- En local sin internet, los puestos usan la copia local y la dirección interna del local; al volver la red, misma app, mismos datos.

## 6. Copias de seguridad y restauración

- **Copia diaria automática** de MongoDB (`mongodump` o copia del volumen con el oplog para volver a un momento concreto) y archivos, guardada fuera del VPS, en almacenamiento UE, cifrada. Retención mínima 30 días.
- **Copia antes de cada actualización** y antes de migraciones.
- **Restauración probada**, no prometida: ensayo periódico de restaurar en un servidor vacío y comprobar que un restaurante entra, ve su carta y cobra un pedido de prueba. Copia sin restauración probada no es copia.
- **Salida con datos**: el restaurante exporta carta, clientes, ventas, personal, registro horario y APPCC en formatos abiertos, y puede llevarse una copia completa para autoalojarse. Sin rehenes.
- En instalación local, copia a disco externo o a la nube si el restaurante quiere; aviso visible si la copia lleva días sin hacerse.

## 7. Sincronización offline de puestos

Cada puesto (quiosco, TPV, comandero, cocina) guarda copia local y una **cola de operaciones** con identificador único:

1. Sin internet, el puesto sigue vendiendo, cobrando en efectivo o datáfono USB, imprimiendo por su agente local y fichando personal.
2. Cada operación (pedido, cobro, anulación, fichaje, temperatura APPCC) nace con UUID y hora del puesto; se aplica en local al instante y queda en cola.
3. Al volver la conexión, la cola sube en orden; el servidor acepta cada UUID una sola vez. Reintentar no duplica pedidos ni cobros.
4. Lo que baja del servidor (carta, precios, personal, pedidos online) se aplica con versión: si el puesto tenía algo más nuevo sin subir, no se pisa en silencio; conflicto visible al encargado con qué ganó y por qué.
5. Estado visible en cada puesto: «en línea», «sin internet, vendiendo en local, N operaciones por subir». Nada de fingir que todo va bien.

Reglas de conflicto simples y escritas: el cobro ya hecho manda sobre el precio nuevo; la anulación auditada manda sobre el pedido abierto; el fichaje guarda hora real del puesto aunque suba tarde. Stock y escandallo se recalculan al sincronizar, con mermas y diferencias visibles, no ajustadas a escondidas.

## 8. Agente local: Raspberry, impresora y datáfono

- **Agente KANTADO** ligero en Raspberry Pi Zero 2 W o módulo barato equivalente, uno por estación (cocina, barra, caja). Recibe comandas por red local, imprime en térmica USB y confirma impresión o error.
- Si la impresora falla o se queda sin papel, aviso en TPV y cocina y reimpresión en otra estación; la comanda no se pierde porque falle una impresora.
- **Datáfono certificado por USB** al TPV o a la Raspberry: KANTADO manda importe y referencia, el terminal cobra y devuelve resultado. Nunca vemos ni guardamos la tarjeta.
- El agente se actualiza solo, se identifica con clave por local/estación y no acepta órdenes de fuera de la red del restaurante sin pasar por el servidor.
- En desarrollo, agente simulado: imprime en pantalla/PDF y datáfono simulado que aprueba o rechaza. El MVP no espera hardware.

## 9. Colas de pedidos y trabajos

- **Cola en MongoDB** para empezar (sin Redis obligatorio): colección de trabajos reclamados con actualización atómica (`findOneAndUpdate`), reintentos y registro de error. Cada trabajo lleva `tenantId`/`localId`.
- Trabajos: enviar correo y WhatsApp, remisión fiscal VERI*FACTU, generar informes y exportaciones, copias, procesar fotos, previsiones IA y avisos al gerente.
- Pedido online que entra en hora punta no espera al correo de confirmación: primero cocina, después avisos.
- Trabajo que falla queda visible con causa y botón de reintentar; nada de fallos en silencio, sobre todo fiscal y cobros.

Alternativa después: Redis/BullMQ si la cola en MongoDB se queda corta. No antes.

## 10. Tiempo real en cocina y recogida

- **WebSocket o SSE** del servidor a los puestos: pedido nuevo suena en cocina al instante, estado listo llega a recogida y TPV, quién está en cada estación se actualiza en vivo.
- Sin internet, tiempo real dentro del local por la red interna y la copia de cada puesto; al volver la nube, se reconcilia.
- Pantalla de recogida con código y estado, sin datos personales del cliente a la vista de todo el local.
- Si el tiempo real cae, los puestos refrescan por sondeo corto y enseñan aviso; cocina nunca se queda ciega sin decirlo.

## 11. Archivos y fotos

- Fotos de platos, logo, carta en PDF/foto, albaranes, facturas de proveedor y fotos APPCC en **almacén de objetos compatible S3 en la UE** o disco del servidor local, según instalación.
- Cada archivo con tenant/local, tipo y quién lo subió; direcciones firmadas y caducables, nunca carpeta pública con todo.
- Versiones reducidas para quiosco y online generadas en cola; la foto original se guarda para reimprimir carta o revisar una factura.
- Límites por tenant y limpieza de temporales; el coste de fotos por local es céntimos si se reducen bien.

## 12. Correo y WhatsApp

- **Correo transaccional** por proveedor europeo o SMTP del restaurante: confirmación de pedido, factura, registro horario a gestoría, avisos de copia fallida.
- **WhatsApp al cliente** (pedido listo, reserva, fidelización) por proveedor oficial de WhatsApp Business, con coste por mensaje repercutido y visible; nunca gratis prometido ni números personales del dueño.
- Plantillas por tenant e idioma, consentimiento y baja registrados (RGPD). Sin consentimiento no hay marketing.
- Todo envío pasa por cola con reintentos; si WhatsApp cae, el pedido sigue y el aviso queda pendiente o se sustituye por pantalla de recogida.

## 13. Observabilidad y soporte

- **Salud del sistema**: servidor, base de datos, cola, tiempo real y agentes locales con estado visible para nosotros y resumen llano para el gerente («todo bien», «cocina sin internet desde las 13:42»).
- **Errores y métricas**: registro estructurado sin datos personales innecesarios, alertas si un local deja de sincronizar, si la cola fiscal se atasca o si una copia falla.
- **Soporte por Muse con diagnóstico**: con permiso del gerente, Muse lee estado y errores del local y propone arreglo; cada acción queda auditada como el resto del MCP.
- Panel nuestro de servicio: tenants, locales, versión, última sincronización y copias, sin ver contenido del restaurante salvo permiso expreso de soporte.

## 14. Seguridad

- HTTPS en todo, contraseñas con hash fuerte, PIN de puesto con límite de intentos y bloqueo, sesiones caducables y cierre remoto de un puesto robado.
- Aislamiento multitenant en la capa única de acceso a MongoDB (`tenantId`/`localId` desde la sesión, índices compuestos, validadores de esquema), con tests obligatorios de que un tenant no ve ni toca datos de otro. Roles por tenant/local y confirmación para precios, carta, personal y dinero, también por MCP.
- Secretos fuera del repo, claves por agente local y por integración, rotación posible sin parar el restaurante.
- RGPD: datos en UE, minimización, consentimientos, exportación y borrado, registro de accesos a datos personales y contrato de encargado para la nube alojada.
- Pago: datáfono certificado y pasarela online certificada; KANTADO no procesa ni guarda tarjetas.
- Copias cifradas y restauración probada; actualización con vuelta atrás; dependencias revisadas y CI gratuita en cada cambio.

## 15. Coste estimado de nube por local

Orden de magnitud, para decidir precio llano por local sin perder dinero:

| Concepto | Arranque (pocos locales) | Con volumen |
|---|---|---|
| VPS UE + Docker | 5-15 €/mes en total | Se reparte entre locales |
| Copias y archivos UE | 1-5 €/mes en total | Céntimos por local |
| Dominio y HTTPS | Dominio nuestro incluido; propio del restaurante aparte | Igual |
| Correo transaccional | Casi cero al principio | Céntimos por local |
| WhatsApp | Por mensaje, repercutido | Por mensaje, repercutido |
| Pago online/tarjeta | Comisión del proveedor, visible | Comisión del proveedor, visible |
| IA | Local OpenCode: coste del ordenador del local | Nube solo si se contrata |

Conclusión: la nube por local cuesta pocos euros o menos cuando hay varios restaurantes en el mismo servidor. El precio al restaurante se pone por servicio completo (nube, soporte, instalación, actualizaciones), no por pantalla ni por pedido propio, y se publica llano.

## 16. Decisiones y alternativas

**Decidido**

- Next.js único, PWA, API en el mismo proyecto.
- MongoDB como única base principal, multitenant con `tenantId`/`localId` en cada documento, índices compuestos, validadores de esquema, transacciones para dinero/stock en producción (demo M0: secuencial idempotente con CAS y compensación), dinero en céntimos enteros y tests de aislamiento.
- Docker Compose en VPS UE para nube y mismo Compose para local.
- Offline con copia y cola por puesto, UUID idempotente y estado visible.
- Agente Raspberry por estación para impresora; datáfono certificado USB.
- Cola en MongoDB, tiempo real WebSocket/SSE (change streams de MongoDB pueden alimentar avisos internos), archivos S3 UE o disco local.
- Copias cifradas fuera del servidor y restauración probada.

**Alternativas si hace falta, no antes**

- Separar servidor API o tiempo real si la carga lo pide.
- Redis para cola/tiempo real si MongoDB se queda corto.
- Base por tenant para cliente grande que lo exija y pague.
- Kubernetes o nube gestionada cara solo con volumen que lo justifique.
- Sensores APPCC automáticos y hardware certificado por nosotros después del MVP.

**Por decidir con prueba real**

- Proveedor VPS y de correo/WhatsApp concretos, con precio cerrado.
- Datáfono certificado concreto y protocolo USB.
- Pasarela de pago online y su comisión en España.

El resto de decisiones de arquitectura quedan cerradas en la sección 19: auth/PIN/sesiones, offline y conflictos, tiempo real SSE, adaptadores de pago, módulo VERI*FACTU aislado, protocolo del agente Raspberry, MCP de gerente y despliegue/copias/observabilidad.

## 17. MVP en un ordenador

Nada de esto bloquea empezar: en un ordenador corre Next.js con MongoDB local en Docker como replica set de un nodo, un tenant, un local, carta de prueba, agente y datáfono simulados, cola en el mismo proceso y archivos en disco. Quiosco + TPV + cocina vendiendo en local es la primera prueba; la nube multitenant se enciende cuando haya segundo restaurante o primer cliente de pago.

## 18. Captación: la nube la publicamos nosotros para coger clientes

Ángel (2026-12-27) aclara: el servidor en la nube lo publicamos nosotros para coger clientes. KANTADO no es solo código open source que cada uno se monta: es también un servicio nuestro, alojado por nosotros, pensado para captar restaurantes. Quien quiera local se lo monta; quien quiera cero líos entra por nuestra nube. La captación forma parte de la arquitectura, no es un cartel pegado después.

### Web pública KANTADO

- Web pública en nuestro dominio principal: qué es KANTADO en lenguaje llano, para quién es (restaurante pequeño y cadena pequeña), qué incluye todo junto y en qué se diferencia sin peaje por pantalla ni por pedido propio.
- Páginas por tipo de local si ayudan a captar: bar, restaurante, comida rápida, cadena pequeña. Sin humo, sin prometer producción, fiscal o pago que aún no estén validados con restaurante real.
- Precio orientativo por local cuando esté decidido; **sin prometer precios cerrados aún**. Mientras tanto: «precio llano por local, sin peaje por pantalla» y llamada a demo/prueba.
- Formulario corto de contacto/demo: nombre, local, ciudad, teléfono o correo y qué usa hoy. Nada de pedir datos sensibles ni tarjeta para hablar.
- La web pública vive en el mismo Next.js o como sitio estático enlazado, separada de los tenants: ningún visitante ve datos de restaurantes.

### Demo que se toca, no vídeo

- **Demo pública con restaurante de ejemplo**: carta de prueba, quiosco, TPV, cocina y recogida funcionando en el navegador, con datos ficticios y reinicio periódico.
- El visitante hace un pedido completo como cliente y lo ve llegar a cocina como empleado. Eso vende más que una lista de funciones.
- Demo guiada por Muse opcional: «prueba a pedir un menú y míralo en cocina», sin tocar datos reales de nadie.
- Tenant demo aislado, sin pago real, sin fiscal real y con aviso claro de que es demostración.

### Alta de restaurante y prueba

- **Alta en línea**: cuenta, primer local, dominio `nombre.kantado.app`, rol gerente y PIN inicial. El tenant nace aislado desde el primer minuto.
- **Periodo de prueba** con carta de ejemplo o con su carta importada por onboarding; límites claros de prueba (sin pago real/fiscal real hasta validar) y qué pasa al terminar: contratar, exportar datos o borrar.
- Sin tarjeta para probar si decidimos captar así; si se pide, decirlo antes y por qué. Nada de prueba que se convierte en cobro sorpresa.
- Recordatorios de prueba por correo/WhatsApp solo con consentimiento, pocos y útiles: terminar carta, hacer pedido de prueba, hablar con nosotros.

### Planes por local

- **Plan por local y mes**, precio llano publicado cuando esté cerrado. Todo junto en el plan: quiosco, TPV/comandero, cocina, pedidos propios, personal, APPCC e informes. Sin peaje por pantalla ni comisión por pedido propio.
- Cadena: precio por local con consolidado incluido; locales extra suman de forma previsible, sin módulo de centralización aparte.
- Extras que sí pueden ir aparte y visibles: WhatsApp por mensaje, comisión de pasarela, hardware, instalación presencial y soporte prioritario.
- Sin prometer precios cerrados aún: primero coste real de nube/soporte con primeros clientes y restaurante real probándolo; después precio publicado y estable.

### Onboarding por Muse como captación

- El alta no termina en un formulario: **Muse hace el onboarding** hablando con el dueño, importa carta y fotos de platos, crea mesas/estaciones/personal, prepara impuestos y deja pedido de prueba hecho, con revisión humana antes de activar.
- Esto es argumento de venta: «en una tarde, hablando, tu restaurante queda listo». Solo se promete cuando el flujo esté probado con restaurante real.
- Si el dueño se atasca, soporte humano o por Muse con diagnóstico y permiso; cada paso queda registrado.

### Soporte que retiene

- Soporte en español, en lenguaje llano, con estado del local visible para diagnosticar sin pedir capturas eternas.
- Niveles claros: ayuda en la app/Muse, correo/WhatsApp en horario publicado y urgencia si no puede vender.
- Actualizaciones, copias y restauración incluidas en la nube alojada; el restaurante no mantiene servidor.
- Salida limpia si se va: exporta sus datos y puede autoalojarse por AGPL. Captar sin rehenes retiene mejor que encerrar.

### Medir captación sin espiar

- Medir visitas a web pública, demos empezadas, altas, pruebas activadas y restaurantes que pagan, por canal, con analítica respetuosa y consentimiento.
- Nada de vender datos ni rastrear clientes de los restaurantes para captar. Los datos de cada tenant son suyos.

## 19. Decisiones cerradas (2026-12-27)

Ángel: «Vale intenta cerrar lo que puedas». Se cierran las decisiones de arquitectura que se pueden cerrar sin hardware, sin proveedor contratado y sin validación externa. Criterio: simple, barato, todo Mongo, lógica en código visible con tests, Next.js único, multitenant, nube nuestra open source AGPL y MVP en un solo ordenador. Lo que no se puede cerrar sin prueba real queda marcado al final, sin humo.

### 19.1 Entrada, roles, PIN y sesiones

- **Tres entradas, no una para todo**:
  1. **Dueño/gerente**: correo y contraseña fuerte, con segundo factor opcional al principio y obligatorio para quien administre la nube nuestra. Entra a `/admin`, personal, informes, carta, precios y MCP de gerente.
  2. **Empleado en puesto**: PIN personal de 4-6 dígitos por tenant/local, ligado a una persona, no PIN compartido de tienda. Sirve para TPV, comandero, cocina, fichaje y APPCC. Cada acción queda a su nombre.
  3. **Quiosco y pantalla de recogida**: dispositivo emparejado al local con código de un solo uso; no tiene persona ni PIN de empleado. Solo puede pedir, pagar con datáfono y enseñar código de recogida. No ve caja, personal ni informes.
- **Roles cerrados para el MVP**: `dueno`, `gerente`, `encargado`, `camarero`, `cocina`, `caja` y `quiosco`. Una persona puede tener rol distinto por local de la cadena. Permisos por acción en código del servidor (cobrar, anular, descontar, cambiar precio, tocar personal, ver informes), no solo ocultar botones.
- **Sesión en servidor**: cookie segura `HttpOnly`, `Secure`, `SameSite=Lax`, caducidad corta en puesto (turno) y más larga en admin con cierre remoto. El `tenantId` y los `localId` permitidos salen **siempre de la sesión**, nunca de un parámetro que mande el navegador, el MCP o el agente.
- **PIN con freno**: hash fuerte del PIN, límite de intentos, espera creciente y bloqueo temporal; cambio de PIN por gerente con registro. PIN nunca en texto plano ni en logs.
- **Puesto robado o empleado que se va**: gerente cierra sesiones del puesto/persona al instante; el PIN deja de valer sin tocar a los demás.
- Sin internet, el puesto usa la sesión y roles ya descargados para seguir vendiendo y fichando; al sincronizar, el servidor valida cada operación contra el rol que tenía la persona. Operación sin permiso no entra: queda visible al encargado, no se aplica en silencio.

### 19.2 Offline: cola idempotente y conflictos

- **Cola por puesto en IndexedDB**: cada operación nace con `uuid`, `tenantId`, `localId`, puesto, persona/rol, hora del puesto, tipo y datos. Se aplica en local al instante para no parar el servicio y queda `pendiente` hasta que el servidor confirma.
- **Servidor idempotente**: índice único `{ tenantId: 1, uuid: 1 }` en operaciones. Subir dos veces la misma operación devuelve «ya estaba», no duplica pedido, cobro, fichaje ni temperatura.
- **Orden y reintento**: la cola sube en orden por puesto, con reintento y espera creciente. Una operación rechazada por regla de negocio no bloquea las siguientes para siempre: queda en bandeja de conflictos del encargado con causa en llano.
- **Lo que baja lleva versión**: carta, precios, personal, mesas y estaciones bajan con `version` y hora. Si el puesto tenía cambios sin subir, no se pisan en silencio.
- **Conflictos con regla escrita**, decididos en código y probados:
  - Cobro ya hecho manda: precio nuevo no reescribe un ticket cobrado.
  - Anulación auditada manda sobre pedido abierto; pedido ya servido no se anula sin encargado.
  - Fichaje guarda hora real del puesto aunque suba tarde; corrección posterior con motivo.
  - Stock se recalcula al sincronizar; diferencia se enseña como merma/descuadre, no se ajusta escondida.
  - Dos puestos venden el último plato sin internet: ambos pedidos valen, stock queda negativo visible y cocina decide; no se pierde una venta cobrada por un contador.
  - Carta/precios: gana la última versión confirmada por gerente; el puesto sin sincronizar vende con la carta que tenía y el ticket guarda qué precio cobró.
- **Estado visible**: «en línea», «sin internet, vendiendo en local, N por subir», «N conflictos por revisar». Nada de fingir que todo va bien.

### 19.3 Tiempo real de cocina: SSE primero

- **Decisión: Server-Sent Events (SSE)** del servidor a cocina, recogida, TPV y comandero. Es más simple y barato que WebSocket para nuestro caso, porque el servidor avisa y el puesto responde por API normal. WebSocket solo si un día hace falta ida y vuelta constante.
- Eventos por tenant/local y estación: pedido nuevo, cambio de estado, listo, anulado, estación sin gente y aviso de sincronización. Cada evento lleva `uuid` y versión; si un puesto pierde eventos, al reconectar pide «desde la última versión» y se pone al día. Sondeo corto de respaldo si SSE cae, con aviso visible.
- En un ordenador y sin internet, el mismo mecanismo corre en local; cocina no depende de la nube para ver comandas del propio local.
- Los change streams de MongoDB, si se usan, solo avisan de que algo cambió; quien decide el evento y el permiso es el código del servidor. La base no se programa.

### 19.4 Pagos: adaptadores, sin proveedor cerrado

- **Interfaz única de pago en código**: `crearCobro`, `confirmar`, `anular`, `devolver` y `estado`, con importe en céntimos, referencia del pedido y resultado auditado. Detrás, adaptadores intercambiables; cambiar de proveedor no toca quiosco, TPV ni cocina.
- **Datáfono USB**: adaptador por terminal certificado. KANTADO manda importe y referencia por el agente local; el terminal cobra y devuelve aprobado/rechazado. Nunca vemos, guardamos ni tocamos la tarjeta. Sin internet, el datáfono decide según su contrato con el banco; KANTADO registra el resultado que devuelva.
- **Pago online**: pasarela certificada con página alojada o elementos del proveedor; webhook firmado confirma el cobro y es idempotente por referencia. Pedido online no entra a cocina como pagado hasta confirmación del proveedor, salvo recogida con pago en local marcada como tal.
- **Efectivo y otros**: efectivo con arqueo, vale, invitación y cuenta de empresa como métodos registrados con permiso y auditoría. Devolución solo con rol encargado o superior y motivo.
- **Simuladores para MVP**: datáfono simulado y pasarela simulada que aprueban, rechazan y tardan, para probar quiosco/TPV/cocina en un ordenador sin dinero real.
- Pendiente de elección de Ángel con prueba real: proveedor de datáfono certificado y su protocolo USB, pasarela online y comisiones en España. Sin eso no se promete pago real.

### 19.5 VERI*FACTU: módulo aislado, pendiente de validación

- **Módulo fiscal aislado** en `packages/fiscal-verifactu`: recibe el ticket ya cerrado desde el núcleo y produce registro, QR y remisión; no decide precios, IVA ni cobros. Si la norma cambia, se toca el módulo, no todo KANTADO.
- Cada registro fiscal nace una vez, con UUID, hash/encadenado que exija la norma, estado (`pendiente`, `enviado`, `aceptado`, `error`) y reintentos por cola en MongoDB. Error fiscal visible al gerente con causa y botón de reintentar; nunca en silencio.
- Ticket y factura guardan copia de lo emitido: reimprimir no crea otro registro fiscal.
- **No se promete VERI*FACTU en producción** hasta validarlo contra la AEAT/entorno de pruebas, certificado del restaurante y gestoría. TicketBAI y otros territorios, adaptador fiscal aparte si hace falta, no parche en el núcleo.

### 19.6 Agente Raspberry: protocolo firmado

- **Agente ligero** en Raspberry Pi Zero 2 W o equivalente, uno por estación: impresora térmica USB y, si toca, datáfono USB. En MVP, agente simulado en el mismo ordenador que imprime en pantalla/PDF.
- **Emparejamiento**: el gerente crea la estación en KANTADO y mete en la Raspberry un código de un solo uso; el agente genera su clave, queda ligado a tenant/local/estación y el código muere. Sin emparejar, no imprime ni cobra.
- **Canal**: HTTPS para órdenes y SSE/WebSocket saliente del agente para recibir trabajo, siempre iniciado por el agente; nada de abrir puertos en el restaurante. Cada orden lleva `uuid`, caducidad corta y firma del servidor; el agente confirma `impreso`, `error` o `sin papel` con el mismo `uuid`. Reintentar no imprime dos veces la misma comanda salvo reimpresión pedida por una persona y registrada.
- **Sin internet**: el agente sigue recibiendo de los puestos por red local con órdenes firmadas por el servidor local/puesto autorizado y cola propia; al volver, confirma lo hecho. Si una impresora falla, aviso en TPV/cocina y reimpresión en otra estación.
- **Actualización**: imagen/paquete versionado, actualización en hora sin servicio, vuelta atrás si el agente no arranca y estado visible en admin. Clave de agente revocable por gerente si se pierde la Raspberry.

### 19.7 MCP de gerente: permisos, auditoría y confirmación

- **MCP de gerente separado** del MCP de desarrollo/QA: herramientas distintas, credenciales distintas y ningún acceso a código, servidor ni otros tenants.
- **Identidad real**: cada conexión MCP actúa como una persona concreta de un tenant, con sus locales y rol. El `tenantId` sale de esa identidad, nunca de lo que pida el modelo en lenguaje natural.
- **Tres niveles de herramienta**:
  1. **Consultar** (ventas, quién falta, stock, estado): libre para el rol, con registro de consulta sensible.
  2. **Proponer** (carta desde foto, cuadro, compra sugerida): crea borrador; no aplica nada hasta confirmación humana.
  3. **Cambiar** (precios, carta publicada, personal, dinero, fiscal): exige confirmación explícita del gerente enseñando antes qué cambia, valor anterior y valor nuevo. Sin confirmación, no se ejecuta.
- **Auditoría completa**: quién lo pidió, desde dónde, cuándo, herramienta, datos de entrada resumidos sin secretos, valor anterior, valor nuevo y resultado. Sin registro no hay cambio. La auditoría no se edita ni se borra desde el MCP.
- **Límites duros en código**, no en el prompt: el MCP no puede saltarse permisos, tenant, confirmación ni reglas de dinero/stock/fiscal aunque el modelo lo pida muy convencido. Herramientas de borrado masivo y de pago no existen en el MCP de gerente.
- Onboarding por Muse usa las mismas reglas: borrador, revisión plato a plato y confirmación del dueño antes de activar.

### 19.8 Despliegue, copias, observabilidad y avisos

- **Despliegue**: Docker Compose en VPS UE para la nube nuestra y el mismo Compose en local. Servicios: Next.js, MongoDB replica set, proxy HTTPS con certificados automáticos y cola dentro del proceso al principio. Imagen versionada; despliegue fuera de horas de servicio, copia previa y vuelta atrás a la versión anterior si la salud falla.
- **Un ordenador ahora**: el mismo Compose en local, un tenant, un local, agente y pagos simulados. Nada de Kubernetes, Redis ni microservicios hasta que las métricas lo pidan.
- **Copias**: diaria automática de MongoDB y archivos, cifrada y fuera del servidor, retención mínima 30 días, copia antes de actualizar/migrar y **restauración probada** periódica en servidor vacío. Aviso visible si una copia falla o lleva días sin hacerse.
- **Observabilidad barata**: registro estructurado sin datos personales innecesarios, métricas básicas (peticiones, errores, cola, sincronización por local, agentes vivos, copias) y panel de salud en llano para gerente y para nosotros. Sin herramienta cara al principio; logs y métricas del propio Compose y aviso externo simple.
- **Avisos que importan**: local sin sincronizar en hora de servicio, cola fiscal atascada, copia fallida, agente/impresora caída, errores repetidos de pago y disco casi lleno. Aviso a nosotros y resumen al gerente; nada de ruido por cada cosa menor.
- **Seguridad operativa**: secretos fuera del repo, claves por agente e integración revocables, dependencias revisadas, CI gratuita en cada cambio y actualización de seguridad sin esperar a la siguiente función.

### 19.9 Cerrado y pendiente

**Cerrado**

- Entrada dueño/gerente con correo y contraseña; empleado con PIN personal por tenant/local; quiosco/recogida como dispositivo emparejado sin persona. Roles MVP y permisos por acción en servidor. Sesión segura con tenant desde la sesión y cierre remoto.
- Offline con cola IndexedDB por puesto, UUID idempotente único por tenant, reintentos, bandeja de conflictos y reglas de conflicto escritas.
- Tiempo real SSE primero, con puesta al día por versión y sondeo de respaldo; WebSocket solo si hace falta.
- Pagos por adaptadores: datáfono certificado USB, pasarela online con webhook firmado, efectivo/vales auditados y simuladores para MVP. Sin proveedor cerrado.
- VERI*FACTU como módulo fiscal aislado con cola, estados, reintentos y error visible.
- Agente Raspberry emparejado por código de un solo uso, canal saliente HTTPS/SSE, órdenes firmadas con UUID y caducidad, confirmación de impresión y actualización con vuelta atrás.
- MCP de gerente separado, identidad por persona/tenant/local, consultar/proponer/cambiar, confirmación explícita y auditoría completa, con límites en código.
- Despliegue Docker Compose en VPS UE y mismo Compose en local/un ordenador, copias cifradas con restauración probada, observabilidad barata y avisos de sincronización, fiscal, copia, agente y pago.

**Pendiente de validación externa o elección de Ángel**

- Proveedor VPS, correo y WhatsApp concretos, con precio cerrado y contrato.
- Datáfono certificado concreto, protocolo USB real y contrato con banco/proveedor.
- Pasarela de pago online, comisiones y condiciones en España.
- VERI*FACTU validado contra AEAT/entorno de pruebas, certificado del restaurante y gestoría; TicketBAI si se vende donde aplique.
- Hardware real probado: Raspberry, impresora térmica, quiosco/tablet y datáfono en un restaurante de verdad.
- Precio llano por local publicado, cuando coste real y primer restaurante lo validen.
- Restaurante real probando el servicio completo antes de prometer producción.

### 19.8 Servidores MCP en nuestra nube (Ángel, 2026-12-27)

Ángel: «Los servidores mcp irán en la nube claro». Los MCP de **cliente, empleado y gerente** corren en **nuestra nube KANTADO**, no en el ordenador del restaurante ni en el Muse de cada persona: Muse se conecta a nuestra nube y nuestra nube habla con el servidor KANTADO del tenant. Cada conexión lleva **llave por persona, tenant y local**, revocable al instante; el tenant sale de la llave, nunca de lo que pida el modelo. Límites duros en código, auditoría completa y confirmación explícita para precios, carta, personal y dinero. El MCP de **desarrollo/QA** va separado, sin datos reales ni llaves de restaurantes. Quien se autoaloje KANTADO puede correr sus MCP en su servidor con el mismo código abierto; en el servicio que vendemos, van en nuestra nube.

## 20. Cliente desde su propio Muse: MCP/API de cliente

Ángel (2026-12-27): «Crees que podemos hacer que un cliente pida también a través de Muse y será atienda a través de su propio museo». Sí: el cliente habla con su propio Muse y su Muse pide a KANTADO. Es un canal más, como quiosco, QR u online propio, con la misma carta, stock, cocina, caja y fiscal. No es un sistema paralelo.

### 20.1 Superficies MCP/API separadas

- **MCP/API de cliente**: pública y limitada. Solo restaurantes/locales que acepten pedidos por Muse, carta pública, alérgenos, disponibilidad, precios finales, tiempos estimados, crear pedido, pagar, estado, código de recogida, cancelar según reglas y reclamar.
- **MCP/API de empleado**: privado por persona/tenant/local, solo para lo suyo (sección 21).
- **MCP de gerente**: privado por persona/tenant/local, para manejar el restaurante (sección 19.7).
- **MCP de desarrollo/QA**: para construir y probar KANTADO, sin datos reales de clientes ni restaurantes.

Credenciales, herramientas, permisos y límites de velocidad separados. Un token de cliente nunca sirve para gerente; una herramienta de cliente no existe en el MCP de gerente y al revés. Los límites van en código del servidor, no en el prompt: aunque el modelo pida otra cosa, el servidor solo ejecuta operaciones de cliente sobre el tenant/local elegido y el pedido de ese cliente.

### 20.2 Flujo de pedido

1. **Descubrir**: restaurantes KANTADO cercanos o buscados, solo si el local ha activado el canal Muse. Horario, canales (recogida, mesa, domicilio si existe), tiempo estimado y pedido mínimo antes de empezar. Ubicación del cliente solo si él la comparte para buscar; no se guarda ubicación continua.
2. **Carta**: foto, descripción, precio final con IVA en céntimos, extras, menús, alérgenos por plato y disponibilidad viva por stock/86. La carta que ve Muse es la misma que quiosco y online, con versión: si cambia mientras pide, KANTADO recalcula y Muse vuelve a enseñar diferencias.
3. **Alérgenos**: pregunta por alergias si no están guardadas con consentimiento. Plato con alérgeno declarado = aviso claro y confirmación expresa. La alergia viaja en la comanda destacada a cocina y queda en el pedido; nunca se promete «sin trazas» si el local no lo garantiza.
3 bis. **Consejo según gusto, alergias y presupuesto**: el consejo lo da el Muse del cliente con lo que sabe de él —gustos, alergias y presupuesto— sobre datos reales que devuelve KANTADO: carta, alérgenos, precio final, disponibilidad y tiempo. KANTADO no recibe el perfil de gustos ni el presupuesto como dato guardado: solo la consulta necesaria para responder (por ejemplo, platos sin un alérgeno y hasta un precio) y, al final, el pedido elegido con las alergias necesarias para cocinarlo. Nada de ranking pagado escondido: si un restaurante paga por destacar, se dice claro. El servidor valida que todo plato aconsejado existe, está disponible y cuesta lo que se enseñó.
4. **Carrito y total**: platos, extras, notas, hora pedida, tiempo estimado, total con IVA y gastos de envío si los hay. El servidor recalcula precios, IVA, descuentos y disponibilidad; nunca se fía del total que diga el modelo.
5. **Confirmación antes de pagar**: KANTADO devuelve un resumen cerrado con identificador y caducidad corta. El cliente confirma en su Muse ese resumen exacto. Sin confirmación registrada no se crea pedido pagado ni se cobra. Si cambia precio, plato, hora o total, resumen nuevo y confirmación nueva.
6. **Pago**: pasarela certificada del restaurante con página/elementos del proveedor, o pago en local si el local lo permite. Ni Muse ni KANTADO ven ni guardan tarjeta. Webhook firmado e idempotente confirma; pedido no entra a cocina como pagado hasta confirmación, salvo pago en local marcado como tal.
7. **Cocina y recogida**: pedido entra en cocina por estación con canal «Muse», código corto de recogida y estado (`recibido`, `preparando`, `listo`, `entregado`, `cancelado`). Entrega confirmando código.
8. **Seguimiento y aviso de cuándo salir**: KANTADO avisa al Muse del cliente por el canal de retorno acordado (webhook/notificación de la integración) en cada cambio de estado: recibido, preparando, casi listo, listo, y también retraso, rechazo, cancelación o incidencia. Cada aviso lleva hora estimada de salida actualizada según cocina real. El Muse del cliente cruza esa hora con lo que tarda en llegar —a pie o en coche, solo si el cliente comparte cómo va y desde dónde, sin guardar ubicación continua en KANTADO— y le avisa cuándo salir para llegar justo: «sal en 5 minutos, tu pedido sale a las 14:20». Si cocina se retrasa, la hora de salida se mueve y se avisa antes. Si el canal de retorno falla, estado consultable por código y aviso alternativo solo con consentimiento (correo/WhatsApp).
9. **Cancelar/reclamar**: reglas del local enseñadas antes de pagar (hasta cuándo, devolución completa o parcial). Cancelación y devolución por la misma pasarela, idempotentes y auditadas; reclamación llega al restaurante sin exponer conversaciones privadas.

### 20.3 Privacidad y datos

- El restaurante recibe lo mínimo: pedido, alias/nombre de recogida, alergias declaradas, hora y contacto solo si hace falta para ese pedido o entrega.
- No recibe historial del cliente en otros restaurantes, conversaciones con su Muse, ubicación continua ni datos de pago.
- Preferencias, alergias guardadas, fidelización y marketing solo con consentimiento separado y revocable. Sin consentimiento, datos del pedido y conservación fiscal/legal mínima.
- Cada pedido lleva `tenantId`, `localId`, canal `muse-cliente`, identificador de cliente pseudónimo por tenant y UUID idempotente. Tests de aislamiento: un cliente no ve pedidos de otro, un tenant no ve clientes/pedidos de otro y el MCP de cliente no alcanza caja, personal, costes ni stock interno.
- Registro de accesos y auditoría de confirmación, pago, cancelación y devolución sin guardar secretos ni tarjeta. RGPD: exportación y borrado del cliente compatibles con obligación fiscal.

### 20.4 Límites y qué no prometer

- No prometer canal Muse en producción hasta tener integración real con Muse probada, pago online validado, restaurantes reales activándolo y reglas de cancelación/devolución cerradas con gestoría.
- Sin internet en el restaurante, los pedidos Muse ya aceptados siguen en cocina por copia local; pedidos nuevos desde fuera necesitan nube o servidor alcanzable. Si el local está sin conexión, Muse dice «no acepta pedidos ahora» en vez de prometer.
- Tiempo estimado es estimación del local según cocina real, no garantía; si se retrasa, aviso antes de la hora prometida.
- Comisión: pedido propio por Muse sin peaje por pedido de KANTADO, como el resto de canales propios; coste de pasarela y, si un día existe, coste de integración se dicen claros antes de activar el canal.

## 21. Muse para empleados: MCP/API de empleado

Ángel (2026-12-27) aprueba integrar Muse también con los empleados. Cada empleado habla con su Muse para ver y gestionar solo lo suyo: turnos, cambios con aprobación, fichaje, estación, formación, incidencias, horas y avisos. No es un panel de gerente recortado ni vigilancia: es su libreta de trabajo hablando.

### 21.1 Identidad y superficie separada

- **MCP/API de empleado separado** del MCP/API de cliente, del MCP de gerente y del MCP de desarrollo/QA: credenciales, herramientas, permisos y límites de velocidad propios. Un token de empleado nunca sirve para cliente ni gerente.
- **Identidad real por persona**: cada conexión actúa como un empleado concreto de un tenant, con sus locales y rol. `tenantId`, `localId` y `empleadoId` salen de la identidad autenticada, nunca de lo que pida el modelo. El servidor impone el filtro en la capa única de acceso a MongoDB.
- **Cada empleado solo ve lo suyo**: sus turnos, fichajes, horas, formación, peticiones, incidencias y avisos. No ve sueldo, horas ni datos personales de compañeros, caja, ventas, márgenes, costes, stock interno, clientes ni otros locales, salvo datos mínimos de servicio que su rol/turno exija (por ejemplo, quién cubre su estación al intercambiar, sin datos sensibles).
- Límites en código del servidor, no en el prompt: aunque el modelo pida otra cosa, solo se ejecutan operaciones de empleado sobre su propio registro. Tests de aislamiento: empleado A no ve ni toca turnos, fichajes u horas de B; tenant A no ve empleados de B; MCP de empleado no alcanza caja, carta publicada, precios, personal ajeno ni fiscal.

### 21.2 Qué puede hacer

1. **Consultar turnos**: próximo turno, cuadro del día/semana, local, estación, rol, descansos, vacaciones y ausencias aprobadas. Solo su cuadro; el cuadro completo del local lo ve encargado/gerente, no cada empleado por Muse.
2. **Pedir cambios con aprobación**: cambio de turno, intercambio con compañero, ausencia o vacaciones. Nace como petición `pendiente` con motivo opcional; no cambia el cuadro. Aprueba o rechaza encargado/gerente desde KANTADO o MCP de gerente, con registro. En intercambio, el otro empleado confirma antes de la aprobación final. El servidor valida descanso entre turnos, exceso de horas, estación descubierta y solapes; si hay conflicto, lo enseña antes de enviar y no lo esconde.
3. **Fichaje**: entrada, salida y pausas con PIN o QR personal en puesto/móvil autorizado, también offline con cola UUID idempotente. Muse avisa de salida olvidada y ayuda a pedir corrección con motivo; la corrección la aprueba encargado/gerente y queda auditada con valor anterior. Nadie reescribe horas en silencio, tampoco por Muse.
4. **Estación**: estación asignada hoy, tareas de apertura/cierre y cambio de estación durante el turno con registro de quién, cuándo, de dónde a dónde. Cocina, barra, sala, quiosco, caja y reparto saben quién está dónde sin enseñar datos personales innecesarios.
5. **Formación**: guías cortas por puesto, modo práctica sin tocar caja ni cocina real, APPCC/higiene, alérgenos, manipulador de alimentos y caducidades. Muse guía y registra completado con fecha; no certifica formación oficial ni sustituye al formador/entidad cuando la norma lo exija.
6. **Incidencias**: falta, retraso, avería, falta de género, accidente o problema con cliente, con foto opcional. Llega al encargado con empleado, local, estación y hora; estados `abierta`, `en curso`, `cerrada`, con quién la cerró y cómo. Incidencia de salud/accidente sigue el procedimiento del restaurante; Muse no da diagnóstico ni decide aptitud laboral.
7. **Horas**: horas fichadas día/semana/mes, diferencia contra cuadro, descansos y exportación de su registro horario en formato abierto. Sin prometer nómina, convenio ni cálculo salarial: eso lo valida empresa/gestoría.
8. **Avisos**: turno próximo, cambio de cuadro, petición aprobada/rechazada, fichaje olvidado, formación que caduca, estación que le afecta y mensajes del encargado. Pocos y útiles, con horas de silencio configurables salvo urgencia de servicio. Nada de ubicación continua fuera del turno, lectura de conversaciones privadas ni control encubierto.

### 21.3 Auditoría y privacidad

- **Auditoría completa**: petición de cambio, intercambio, aprobación/rechazo, fichaje y corrección, cambio de estación, formación completada, incidencia y aviso serio dejan quién, cuándo, tenant/local, valor anterior, valor nuevo y resultado. Sin registro no se aplica el cambio.
- Datos laborales mínimos y RGPD: el empleado puede ver y exportar lo suyo; conservación del registro horario según obligación legal; borrado compatible con esa obligación. El gerente no ve conversaciones privadas del empleado con su Muse, solo peticiones e incidencias que el empleado envía a KANTADO.
- Baja o cambio de local: se revocan credenciales MCP/API y PIN al instante, sin tocar a los demás. Sesiones caducables y cierre remoto como el resto de puestos.
- Sin internet en el local, fichaje y estación siguen en el puesto con cola offline; consultas y peticiones desde fuera necesitan servidor alcanzable y Muse lo dice claro en vez de prometer.

### 21.4 Qué no prometer

- Nóminas completas, interpretación del convenio, sanciones automáticas ni decisiones laborales por IA: Muse informa y tramita peticiones; decide una persona responsable.
- Certificación oficial de formación/manipulador: KANTADO registra y avisa caducidades; certifica quien corresponda.
- Producción hasta probar con empleados reales, registro horario revisado con gestoría y permisos/aislamiento probados.

## 22. Idiomas, moneda/impuestos, promociones, fidelidad y regalos

Ángel (2026-12-27) pregunta si está listo para programar y si se tuvo en cuenta idioma, tarjetas de fidelidad, regalos y descuentos. Auditoría: idiomas, fidelización sin app y descuentos auditados estaban nombrados, pero faltaba el detalle para programar sin rehacer pedidos/caja. Se cierra así; lógica siempre en código del servidor con tests, Mongo solo guarda datos.

### 22.1 Idiomas, moneda e impuestos por país

- **ES/EN en MVP**: catálogos de interfaz por idioma y campos por idioma en carta/categoría/plato/extra/menú/alérgeno (`nombre.es`, `nombre.en`, descripción y alérgenos), con idioma principal del local como reserva y aviso en admin de traducciones que faltan. Añadir idioma = catálogo + campos, sin tocar reglas de negocio. Traducción automática solo como borrador revisado por humano; alérgenos nunca publicados sin revisión.
- Idioma elegido por cliente en quiosco/online/Muse y guardado en el pedido para ticket/avisos; puestos de equipo en idioma del equipo; comanda de cocina siempre en idioma del equipo con notas del cliente tal cual y alergias destacadas.
- **Local con país, moneda ISO, zona horaria, locale y perfil fiscal**: tipos de impuesto por categoría de producto y canal, precio con impuesto incluido o no, redondeo y datos de ticket por país. España primero (IVA y módulo VERI*FACTU aislado), sin constantes españolas en el núcleo. Importes en céntimos enteros de la moneda del local; sin conversión propia de moneda.

### 22.2 Motor de precios y promociones

- Precio resuelto en servidor por tenant/local/canal/horario: precio base, precio por local, por canal (sala/quiosco/online/delivery/Muse) y por franja (menú del día, happy hour), con vigencia y prioridad escrita. El carrito guarda versión de carta y precio aplicado por línea; si cambia antes de pagar, recálculo y reconfirmación.
- Promociones como reglas en código sobre datos configurables: 2x1, segunda unidad, porcentaje, importe, producto gratis, menú cerrado y mínimo de compra; alcance por producto/categoría/menú, locales, canales, fechas/horas, usos y combinación. Orden de aplicación determinista y probado: precio por horario/canal, promoción de línea, promoción de pedido, cupón/vale, puntos, tarjeta regalo como medio de pago, propina al final fuera de la venta.
- Reparto del descuento entre líneas en céntimos enteros sin perder ni crear céntimos; IVA recalculado por línea tras descuento según perfil fiscal; ticket e informes enseñan promoción, ahorro y total exacto.
- **Descuento manual** no es promoción: permiso por rol con límites por tenant, PIN de encargado/gerente por encima del límite, motivo de lista o texto, auditoría con antes/después y anulación solo como movimiento contrario auditado, nunca borrado.

### 22.3 Fidelidad, tarjeta regalo, vales y cupones

- **Cliente fidelidad** opcional por tenant/cadena: identificación por teléfono verificado, QR de ticket, tarjeta QR o Muse, consentimiento RGPD separado para fidelidad y para marketing, baja y exportación. Saldo de **puntos** y/o **sellos** como libro de movimientos inmutable (ganar, canjear, caducar, ajuste con motivo), nunca un número editable sin rastro; idempotencia por ticket para no sumar dos veces, también offline.
- **Tarjeta regalo** como pasivo: venta, código con secreto no adivinable guardado con hash, saldo por movimientos, canje parcial, caducidad, bloqueo por robo con permiso y auditoría; no cuenta como venta de comida al venderla ni al canjearla dos veces, fiscalidad a validar con gestoría por país antes de producción.
- **Vale** emitido por devolución/invitación/interno con tipo, importe o producto, caducidad, alcance y emisor; **cupón** de campaña o código único con reglas de uso. Estados y quemado idempotente en servidor; uso offline permitido solo con riesgo escrito y conflicto en bandeja del encargado si se duplica.
- Informes separados: coste de promociones, puntos emitidos/canjeados/caducados, saldo vivo de tarjetas regalo y vales, cupones usados y descuento manual por empleado/motivo. Todo por tenant/local/canal y exportable.

### 22.4 Propina y redondeo

- Propina como línea separada no venta, con sugerencias configurables y cero visible; asignación a empleado/turno/bote según regla del local y exportación para gestoría, sin cálculo de nómina. Devolución de propina auditada con el cobro.
- Redondeo único en servidor: mitad hacia arriba en céntimos salvo perfil fiscal que diga otra cosa, aplicado al resolver precio/descuento/IVA por línea y comprobado contra total; tests de céntimo en 2x1, porcentaje, cupón, puntos, cuenta partida y pago partido.

### 22.5 Listo para MVP y orden exacto

Sí, listo para programar el MVP en un ordenador: decisiones de producto/arquitectura cerradas para vender simulado en local; producción sigue pendiente de datáfono/pasarela, VERI*FACTU, hardware y restaurante real. Orden exacto:

1. Base Next.js + Docker Compose + MongoDB replica set + CI gratuita + semilla de restaurante ficticio.
2. Tenant/local/usuarios/roles/PIN con tests de aislamiento; idioma ES/EN, moneda, zona horaria e impuestos por local.
3. Carta ES/EN, alérgenos, precios por canal/local/horario y motor básico de promociones (menú del día, happy hour, 2x1) en céntimos con tests de redondeo.
4. Pedido idempotente, código de recogida, cocina por estación/hora prometida y SSE.
5. Quiosco cobro simulado; TPV mesas/cuenta partida, descuento manual con permiso/motivo/auditoría, propina, ticket, caja ciega/arqueo.
6. Offline/cola por puesto, agente impresora/datáfono simulado y sincronización visible sin duplicar.
7. Stock/receta simple/86/merma con motivo; personal cuadro/fichaje/estaciones/coste en vivo.
8. Admin/informes mínimos, cierre/exportación y copias con restauración probada.
9. Online propio y API de lectura; después MCP/API Muse cliente/empleado/gerente.
10. Validación externa y restaurante real antes de producción; fidelidad completa, tarjeta regalo, vales/cupones y más idiomas después del MVP que vende.

