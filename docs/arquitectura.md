# Arquitectura de servidor y nube — KANTADO

Ángel (2026-12-27): «falta especificar el servidor y el sistema en la nube no?». Sí, faltaba. Este documento lo especifica: qué corre dónde, con qué, cuánto cuesta y qué queda por decidir. Sin humo y sin bloquear el MVP, que se desarrolla y prueba en un solo ordenador.

Principio que manda sobre todo lo demás: **el restaurante vende aunque se caiga internet, aunque se caiga la nube y aunque se caiga un puesto**. La nube es el sistema principal para datos, cadena e informes; el servicio en el local nunca depende de ella para cobrar una comanda.

## 1. Piezas del sistema

| Pieza | Dónde corre | Para qué |
|---|---|---|
| App web Next.js (PWA) | Nube y copia local en cada puesto | Quiosco, TPV/comandero, cocina, pedidos, personal, admin, calidad |
| Servidor KANTADO (API) | Nube (VPS UE) o local | Reglas de negocio, pedidos, caja, fiscal, informes, MCP de gerente |
| PostgreSQL | Junto al servidor | Datos de todos los tenants, con aislamiento |
| Cola de trabajos | Junto al servidor | Correo, WhatsApp, fiscal, informes, copias, IA |
| Tiempo real | Servidor → puestos | Cocina, recogida, quién está dónde, estado de pedidos |
| Archivos (fotos) | Almacén de objetos UE o disco local | Fotos de platos, carta, albaranes, facturas, APPCC |
| Agente local | Raspberry Pi Zero 2 W por estación | Impresora térmica USB y datáfono certificado USB |
| IA local OpenCode | Ordenador/servidor del local | Carta desde foto, previsión, avisos; datos sin salir |
| MCP gerente | Junto al servidor | Manejar KANTADO desde Muse con permisos y auditoría |

En un solo ordenador (desarrollo y MVP) todo esto son procesos locales: Next.js, PostgreSQL o SQLite de desarrollo, cola en el mismo proceso y agente simulado que imprime en pantalla o en PDF. La arquitectura no obliga a tener nube para empezar.

## 2. Servidor: Next.js

- **Una aplicación Next.js** con rutas por puesto (`/kiosko`, `/tpv`, `/cocina`, `/pedidos`, `/personal`, `/admin`, `/calidad`) y API en el mismo proyecto. Sin microservicios: un solo despliegue, fácil de montar en local y barato en nube.
- **PWA instalable** en quiosco, tablet de cocina, TPV y móvil del camarero. La PWA guarda carta, mesas, personal y cola de operaciones para trabajar sin internet.
- **API con reglas en el servidor**: precios, IVA, descuentos, anulaciones, stock y fiscal se calculan y validan en servidor, nunca se fía del navegador. Dinero en céntimos enteros.
- **Roles y PIN por tenant y local**: cada puesto entra con su rol; el servidor comprueba permiso en cada operación, también las que llegan por MCP.
- **Auditoría en el servidor**: cada cambio serio deja quién, cuándo, qué y valor anterior. Sin registro no se ejecuta.

Alternativa considerada: servidor separado (NestJS/Fastify) + front Next.js. Se descarta para empezar: dos despliegues, más coste y más lío. Si el tiempo real o la carga lo piden, se separa después sin cambiar la app de los puestos.

## 3. Base de datos: PostgreSQL multitenant

- **PostgreSQL** como única base principal, en nube y en instalación local seria. SQLite solo para desarrollo en un ordenador y para la copia local de cada puesto.
- **Multitenant en una sola base**, con `tenant_id` y `local_id` en cada tabla de negocio. Aislamiento doble:
  1. La API filtra siempre por tenant/local del usuario autenticado; ningún parámetro del cliente puede cambiar de tenant.
  2. Row Level Security de PostgreSQL como segunda barrera: aunque una consulta se despiste, la base no devuelve filas de otro tenant.
- **Tests de aislamiento obligatorios**: tenant A no ve, no toca y no adivina datos de tenant B; cadena ve sus locales y solo los suyos.
- **Cadena y locales**: tenant = cuenta/cadena; local = restaurante físico. Carta y precios compartidos o por local; personal, caja, stock y APPCC por local; informes por local y consolidados.
- **Historial que no se reescribe**: pedidos, cobros, fichaje, APPCC y fiscal son registros con correcciones auditadas, no filas que se editan en silencio.
- **Migraciones versionadas** en el repo; actualizar la nube y una instalación local es el mismo procedimiento.

Alternativas: una base por tenant (aislamiento máximo, coste y mantenimiento por restaurante; solo si un cliente grande lo exige y lo paga) y MySQL/MariaDB (válida, pero PostgreSQL da RLS y mejor trabajo con JSON y colas).

## 4. Nube: VPS en la UE, barato para empezar

- **Un VPS en la UE** (Hetzner u equivalente europeo) con **Docker Compose**: Next.js, PostgreSQL, cola, tiempo real y proxy HTTPS con certificados automáticos. Nada de Kubernetes para empezar: caro de operar y no hace falta.
- Datos en la **UE** por RGPD y latencia: restaurantes en España, servidor en Europa.
- **Escalar por pasos**: VPS pequeño → VPS mayor → separar PostgreSQL → segundo servidor de app tras balanceador. Cada paso solo cuando las métricas lo pidan.
- **Instalación local igual que la nube**: el mismo Docker Compose en un mini PC o Pi 5 del restaurante, con un tenant. Quien se lo monta, usa el mismo sistema; quien paga nube, no toca nada.
- **Actualizaciones**: imagen versionada, despliegue con vuelta atrás a la versión anterior si algo falla, y aviso en horas sin servicio, nunca en plena comida.

Coste orientativo de arranque: VPS UE pequeño unos 5-15 €/mes para los primeros restaurantes, más copias y dominio. Es coste nuestro de servicio, no por restaurante: con varios locales en el mismo VPS, el coste de nube por local baja a pocos euros o menos. Precio al restaurante: llano por local y mes, sin peaje por pantalla ni por pedido propio; el margen está en nube, soporte, instalación y actualizaciones, como manda el modelo AGPL.

## 5. Dominios por restaurante

- Cada restaurante con su dirección: `nombre.kantado.app` o dominio propio (`pedidos.surestaurante.es`) apuntando al mismo servidor. El servidor sabe el tenant por el dominio.
- Carta pública y pedidos online en esa dirección, con su logo, fotos y colores. Quiosco, TPV y cocina entran por la misma dirección con su PIN.
- HTTPS automático por dominio; dominio propio del restaurante con instrucciones simples y verificación antes de activar.
- En local sin internet, los puestos usan la copia local y la dirección interna del local; al volver la red, misma app, mismos datos.

## 6. Copias de seguridad y restauración

- **Copia diaria automática** de PostgreSQL y archivos, guardada fuera del VPS, en almacenamiento UE, cifrada. Retención mínima 30 días.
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

- **Cola en PostgreSQL** para empezar (sin Redis obligatorio): trabajos con reintentos y registro de error.
- Trabajos: enviar correo y WhatsApp, remisión fiscal VERI*FACTU, generar informes y exportaciones, copias, procesar fotos, previsiones IA y avisos al gerente.
- Pedido online que entra en hora punta no espera al correo de confirmación: primero cocina, después avisos.
- Trabajo que falla queda visible con causa y botón de reintentar; nada de fallos en silencio, sobre todo fiscal y cobros.

Alternativa después: Redis/BullMQ si la cola en PostgreSQL se queda corta. No antes.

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
- Aislamiento multitenant en API y RLS en PostgreSQL, con tests. Roles por tenant/local y confirmación para precios, carta, personal y dinero, también por MCP.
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
- PostgreSQL multitenant con `tenant_id`/`local_id`, RLS y tests de aislamiento.
- Docker Compose en VPS UE para nube y mismo Compose para local.
- Offline con copia y cola por puesto, UUID idempotente y estado visible.
- Agente Raspberry por estación para impresora; datáfono certificado USB.
- Cola en PostgreSQL, tiempo real WebSocket/SSE, archivos S3 UE o disco local.
- Copias cifradas fuera del servidor y restauración probada.

**Alternativas si hace falta, no antes**

- Separar servidor API o tiempo real si la carga lo pide.
- Redis para cola/tiempo real si PostgreSQL se queda corto.
- Base por tenant para cliente grande que lo exija y pague.
- Kubernetes o nube gestionada cara solo con volumen que lo justifique.
- Sensores APPCC automáticos y hardware certificado por nosotros después del MVP.

**Por decidir con prueba real**

- Proveedor VPS y de correo/WhatsApp concretos, con precio cerrado.
- Datáfono certificado concreto y protocolo USB.
- Pasarela de pago online y su comisión en España.
- Si la copia local del puesto usa SQLite o IndexedDB según navegador del quiosco.

## 17. MVP en un ordenador

Nada de esto bloquea empezar: en un ordenador corre Next.js con PostgreSQL local o SQLite de desarrollo, un tenant, un local, carta de prueba, agente y datáfono simulados, cola en el mismo proceso y archivos en disco. Quiosco + TPV + cocina vendiendo en local es la primera prueba; la nube multitenant se enciende cuando haya segundo restaurante o primer cliente de pago.
