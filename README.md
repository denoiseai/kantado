# KANTADO

Software de restaurante tipo cadena de comida rápida, hecho sobre base open source y sin copiar código ni marca de ninguna cadena.

## Visión

Que un restaurante pequeño tenga lo que tiene una cadena grande: el cliente pide y paga solo, la cocina ve la comanda al instante, el empleado cobra sin fricción y el dueño sabe qué vende, qué gasta y qué le queda.

## Tecnología: todo web con Next.js

Decisión de Ángel (2026-12-27): todo se hace web, con **Next.js**. Una sola aplicación web, no una app distinta por puesto. Cada puesto es una ruta/pantalla de la misma app, con su rol y su PIN:

1. **Quiosco de autopedido** (`/kiosko`): carta con fotos, menús, extras, alérgenos, pago con tarjeta y código de recogida.
2. **TPV y comandero** (`/tpv`): caja, mesas, cobro partido, comandero móvil para camareros.
3. **Pantalla de cocina** (`/cocina`): comandas por estación, tiempos, marcar listo, semáforo de espera.
4. **Pedidos online** (`/pedidos`): web propia sin comisiones, recoger o domicilio, pago online, entra solo en cocina.
5. **Personal** (`/personal`): empleados, roles y PIN, turnos, fichaje de entrada y salida conforme al registro horario en España, vacaciones y ausencias, ventas por empleado y coste laboral por turno. Sin nóminas completas en la primera fase.
6. **Administración** (`/admin`): carta, precios, IVA, inventario, escandallos, caja e informes.
7. **Fiscal España** (módulo interno): VERI*FACTU, registros, QR y remisión a la AEAT.

**PWA instalable**: la misma web se instala como app en quiosco, tablet de cocina, TPV y móvil del camarero, sin tiendas de aplicaciones.

**Nube principal, copia local en cada puesto**: la nube es el sistema principal. Cada puesto (quiosco, TPV, cocina, comandero) guarda copia local para vender e imprimir sin internet. Quiosco, TPV y cocina no paran porque se caiga la red. Al volver la conexión, sincroniza solo, sin perder ni duplicar pedidos.

## Servidor multitenant

El servidor es **multitenant**: cada restaurante/local es un tenant aislado, con sus datos separados. Un restaurante puede tener varios locales bajo su tenant. Los roles y PIN son por tenant. En instalación local de un solo restaurante funciona igual, con un único tenant.

Seguridad: ningún tenant ve datos de otro. El aislamiento entre tenants se prueba con tests, no se da por hecho.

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

## Ideas diferenciadoras

Ángel (2026-12-27): «pues todo lo que se te ocurra». Mapa completo en [`docs/ideas.md`](docs/ideas.md), sin humo y con prioridad MVP/después.

En el **MVP**: gerente por Muse/MCP, onboarding por fotos, carta viva con 86 automático por stock, cocina ordenada por tiempo real de preparación y hora prometida, recogida con código y pantalla, precio llano por local, salida con datos, modo corte de internet visible, caja ciega y arqueo, anti-robo con anulaciones y descuentos auditados, quiosco accesible con idiomas y alérgenos, API abierta de lectura y copias con restauración probada.

**Después**: aviso al cliente por WhatsApp, reservas con control de no-show, fidelización sin app, escandallo vivo desde foto de factura de proveedor, compra sugerida, turnos según previsión con coste laboral en vivo, formación de empleados en la app, drive-thru/ventanilla, cocina central de cadena, marketplace de módulos open source, API completa, hardware barato certificado por nosotros y soporte por Muse con diagnóstico.

No se promete nube ni WhatsApp gratis para siempre, fiscal o pago sin validar, nóminas completas, repartidores propios ni producción sin restaurante real probándolo.

## Modelo: open source con nube de pago

KANTADO es open source bajo AGPL-3.0. La monetización está en el servicio: nube alojada, soporte, instalación y actualizaciones. Quien quiera ponérselo en local, se lo monta él; quien quiera cero líos, paga la nube.

## Hardware por unidad

- **Impresoras**: módulo barato por estación, tipo Raspberry Pi Zero 2 W, como puente de la impresora térmica USB. Recibe la comanda por red local e imprime en cocina, barra o caja.
- **Datáfono**: terminal certificado conectado por USB al TPV o a la Raspberry. KANTADO manda el importe y el terminal cobra la tarjeta. La seguridad del pago la pone el terminal certificado, no KANTADO.

### Por decidir

- Base de datos: motor en nube, copia local en cada puesto y cómo sincronizan sin duplicar.
- Datáfono: proveedor certificado concreto y su protocolo USB.

## Base open source a evaluar

- TPV con VERI*FACTU pensado para España: https://github.com/sinanod/TPV
- OrderRestro, AGPL-3.0: https://orderrestro.nodedr.com/es
- Floreant POS, clásico local sin nube.
- Odoo Community, TPV dentro de ERP completo.
- uniCenta oPOS, GPL3.

Antes de copiar una línea: licencia, actividad del proyecto, VERI*FACTU real y coste de adaptarlo. Lo que se aproveche se cita con su licencia.

## Orden de construcción

1. Quiosco + cocina + TPV en local, con carta de prueba.
2. Pago y código de recogida.
3. Inventario y escandallos.
4. Pedidos online.
5. VERI*FACTU y puesta en un restaurante real.

## Reglas

Ver `AGENTS.md`. Progreso en `PROGRESS.md`.

## Licencia

KANTADO es software libre bajo la GNU Affero General Public License v3.0 (AGPL-3.0). Texto completo en [`LICENSE`](LICENSE). Quien lo ofrezca como servicio en red debe publicar el código fuente de su versión modificada.
