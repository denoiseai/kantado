# AGENTS.md — KANTADO

Reglas para quien trabaje en este repositorio, persona o IA.

1. Lee este fichero y `PROGRESS.md` antes de empezar. Actualiza `PROGRESS.md` en el mismo cambio con lo hecho y lo que queda.
2. Nada de copiar código, textos, imágenes ni marca de Burger King ni de ninguna cadena. Inspiración de flujo sí, copia no.
3. Base open source: antes de usar código ajeno, licencia por escrito en el commit y compatibilidad con vender el producto. AGPL/GPL obligan a publicar cambios si se ofrece como servicio; tenerlo en cuenta antes, no después.
4. España primero: IVA, alérgenos, ticket, VERI*FACTU y protección de datos desde el diseño, no como parche.
5. Todo web con Next.js: una sola aplicación web, PWA instalable, con rutas por puesto (`/kiosko`, `/tpv`, `/cocina`, `/pedidos`, `/personal`, `/admin`). Nada de apps nativas separadas sin decisión expresa de Ángel.
6. Funciona sin internet en el local: la app corre en el restaurante, base de datos local primero, y quiosco, TPV y cocina no pueden parar porque se caiga la red. Lo online sincroniza cuando vuelve, sin perder ni duplicar pedidos.
7. Dinero exacto: precios e IVA en céntimos enteros, nunca decimales flotantes. Cada cobro deja registro.
8. Lenguaje llano en pantalla: el cliente y el camarero no tienen que aprender jerga.
9. Tests antes de dar por hecho: carta, pedido, pago simulado, cocina, caja y fiscal. Decir qué se probó en local y qué falta ver en hardware real.
10. CI dentro de lo gratuito. Sin presupuesto para minutos de pago.
11. No prometer producción sin restaurante real probándolo, pago real certificado y fiscal validado.
