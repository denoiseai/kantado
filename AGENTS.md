# AGENTS.md — KANTADO

Reglas para quien trabaje en este repositorio, persona o IA.

1. Lee este fichero y `PROGRESS.md` antes de empezar. Actualiza `PROGRESS.md` en el mismo cambio con lo hecho y lo que queda.
2. Nada de copiar código, textos, imágenes ni marca de Burger King ni de ninguna cadena. Inspiración de flujo sí, copia no.
3. Base open source: antes de usar código ajeno, licencia por escrito en el commit y compatibilidad con vender el producto. AGPL/GPL obligan a publicar cambios si se ofrece como servicio; tenerlo en cuenta antes, no después.
4. España primero: IVA, alérgenos, ticket, VERI*FACTU y protección de datos desde el diseño, no como parche.
5. Todo web con Next.js: una sola aplicación web, PWA instalable, con rutas por puesto (`/kiosko`, `/tpv`, `/cocina`, `/pedidos`, `/personal`, `/admin`). Nada de apps nativas separadas sin decisión expresa de Ángel.
6. Nube principal con copia local en cada puesto: la nube es el sistema principal y cada puesto guarda copia local para vender e imprimir sin internet. Quiosco, TPV y cocina no pueden parar porque se caiga la red. Al volver la conexión, sincroniza solo, sin perder ni duplicar pedidos.
12. Modelo open source AGPL-3.0 con monetización por servicio: nube alojada, soporte, instalación y actualizaciones. Quien quiera local se lo monta; no cerrar el código ni meter funciones de pago ocultas en el repo.
13. Hardware por unidad: módulo barato tipo Raspberry Pi Zero 2 W como puente de impresora térmica USB por estación. Datáfono siempre terminal certificado por USB al TPV o a la Raspberry: KANTADO manda el importe y el terminal cobra. Nunca procesar tarjetas nosotros.
7. Dinero exacto: precios e IVA en céntimos enteros, nunca decimales flotantes. Cada cobro deja registro.
8. Lenguaje llano en pantalla: el cliente y el camarero no tienen que aprender jerga.
9. Tests antes de dar por hecho: carta, pedido, pago simulado, cocina, caja y fiscal. Decir qué se probó en local y qué falta ver en hardware real.
10. CI dentro de lo gratuito. Sin presupuesto para minutos de pago.
11. No prometer producción sin restaurante real probándolo, pago real certificado y fiscal validado.
14. Ahora mismo todo se desarrolla y prueba en un solo ordenador, sin hardware aún. La arquitectura se prepara para nube/local y puentes Raspberry, sin bloquear el MVP por el hardware.
15. Servidor multitenant: cada restaurante/local es un tenant aislado, datos separados por tenant, un restaurante puede tener varios locales y roles por tenant. En local de un solo restaurante funciona igual con un tenant. Ningún tenant ve datos de otro; tests de aislamiento obligatorios.
16. Varios restaurantes: una cuenta/cadena con varios restaurantes/locales, carta y precios por local o compartidos, personal por local, informes por local y consolidados.
17. IA útil, sin adorno: carta desde foto, pedidos por voz/teléfono, previsión de ventas/stock/personal, avisos de mermas y platos que pierden, reservas y clientes. IA local con OpenCode en el ordenador/servidor del local por defecto, sin mandar datos fuera ni depender de la nube; opción nube para quien pague alojamiento. Revisión humana antes de cambiar carta, precios o pedidos. La IA no bloquea el MVP.
18. Diferenciador MCP de gerente: KANTADO se puede manejar desde Muse por MCP en lenguaje natural, con permisos por rol, por tenant y por local. Cada cambio deja registro/auditoría: quién lo pidió, cuándo, qué cambió y valor anterior. Confirmación explícita del gerente antes de tocar precios, carta, personal o dinero. El MCP de desarrollo/QA y el MCP de gerente van separados, sin mezclar permisos ni herramientas. Producción nunca depende de tokens gratuitos: OpenCode sirve para desarrollar; el restaurante usa IA local o servicio pagado y estable.
19. Onboarding por Muse: la puesta en marcha se hace hablando con Muse, no con formularios eternos. Entrevista al dueño, carta en foto/PDF y fotos de platos, logo y local (Muse ordena, recorta, empareja con cada plato para quiosco/online y propone descripciones y alérgenos, con revisión humana plato a plato), mesas y estaciones, personal con roles/PIN/turnos, impuestos y preparación fiscal, prueba de impresoras por puente Raspberry y datáfono certificado USB, y pedido de prueba completo de quiosco/TPV a cocina con ticket y código de recogida. Revisión humana y confirmación explícita del dueño antes de activar: sin su sí no se vende. Cada paso deja registro de qué se configuró y quién lo confirmó. No prometer alta fiscal VERI*FACTU ni pago real sin validación externa; dejar claro qué falta firmar o validar fuera.
