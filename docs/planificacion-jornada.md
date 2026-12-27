# Planificación de jornada KANTADO

Pantalla real: **`/planificacion`** (también enlazada desde inicio y personal).

Jornada por defecto **12:00-23:30**, últimos pedidos **23:10**. Editable por dueño, gerente o encargado en cada tenant/local. La simulación 3D usa la planificación guardada en el tenant simulación; no mezcla tareas con el restaurante demo principal.

## Qué lleva

- Apertura, fichaje, mise en place, APPCC, caja, sala y baños.
- Proveedor, reposición, pre-pico comida/cena y refuerzos.
- Descansos escalonados y cambio de turno.
- Limpieza continua de mesas, cubos, baños, derrames y sala.
- Caducidades, aceite, stock final y pedido para mañana.
- Últimos pedidos, cierre cocina/sala, basura al contenedor, arqueo caja y APPCC cierre.
- Cada tarea: hora, duración, categoría, responsable, estado y confirmación.
- Empleado confirma solo sus tareas: **Empiezo / Hecha / Incidencia**. Encargado, gerente y dueño pueden confirmar cualquiera de su local.
- Editar, añadir o cancelar tareas y cambiar horario/supuestos deja auditoría con quién y qué cambió.
- Incidencias abiertas/resueltas con gravedad y auditoría: derrame, baño sucio, nevera caliente, aceite, quiosco, etc.

## Operación del día

En la misma pantalla:

- Alertas de espera/cola por estación, stock mínimo, tareas vencidas e incidencias.
- Previsión por hora de demanda y personal según curva comida/cena y turnos guardados; recomienda refuerzo o descansos/limpieza.
- Stock bajo mínimo y sugerencia de pedido a proveedor; crea tarea revisable, no envía nada al proveedor sin revisión.
- Rentabilidad del día: ventas, IVA, coste comida %, comisiones, personal por turnos/coste hora, alquiler, energía y consumibles por hora. Supuestos editables, no datos reales hasta meter costes del local.
- Cierre: tareas, pedidos abiertos, incidencias, stock bajo, caja abierta y si se puede cerrar limpio.

## Simulación 12:00-23:30

La demo 3D corre la jornada completa con picos de comida y cena, valle, turnos/refuerzos, descansos, reposición, APPCC, limpieza, basura, caja, stock final y cierre. Velocidades 1×, 10×, 30×, 120× y 300×. A 300× la jornada tarda unos 138 segundos reales.

El log completo se descarga en **MD, CSV y JSON** con hora real de jornada, planificación, eventos, colas, cuellos de botella, caja, stock final, recomendaciones y rentabilidad del día.

## Pendiente no viable todavía, sin humo

- Sensores reales de temperatura, aceite, cubos o baños: hoy son tareas/incidencias manuales y simulación; faltan sensores y hardware.
- Pedido automático a proveedor con envío real: hoy sugiere cantidades y crea tarea; falta proveedor, precios, formato de pedido y confirmación comercial.
- Previsión fina por clima, eventos, festivos o histórico largo: hoy curva comida/cena + base editable + turnos; falta histórico real suficiente.
- Nómina/convenio completo: coste personal es supuesto por hora y turnos; no sustituye gestoría.
- Cierre fiscal/pago real: VERI*FACTU, datáfono certificado y pasarela siguen pendientes de validación externa.
