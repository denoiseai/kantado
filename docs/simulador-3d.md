# Simulador 3D de KANTADO

Demo pública: **https://kantado.vercel.app/demo-3d**

El simulador sirve para probar el software como si fuera un videojuego: clientes y grupos entran, piden en quiosco o caja, cocina prepara por estaciones, el montador TPV monta la bandeja desde los carriles, el cliente recoge, se pone la bebida, come en mesa, tira los restos y sale. Jornada completa **12:00-23:30** con tiempos reales y velocidad elegible (1×, 10×, 30×, 120× o 300×).

No es solo decoración. La idea es ver dónde se atasca un restaurante antes de abrirlo o de cambiar personal, mesas, carta o disposición.

## Jornada y planificación

Apertura y mise en place a las 12:00, pico de comida, valle con descansos/reposición, preparación de cena, pico de cena, últimos pedidos 23:10 y cierre 23:30. Cada tarea tiene hora, responsable, categoría y estado en panel y log: apertura, APPCC, caja, proveedor, limpieza continua, baños, caducidades, aceite, basura, stock final, arqueo y cierre.

La planificación no es solo simulación: está en la app real en **`/planificacion`**, editable por tenant/local, con confirmación del empleado y auditoría. La demo usa las tareas guardadas en el tenant simulación y las confirma allí al avanzar. Detalle en [`planificacion-jornada.md`](planificacion-jornada.md).

## Qué se simula

- **Arranque con empleados**: al cargar no hay clientes. El equipo ya está fichado en pedidos TPV, parrilla, montaje, fritos y sala/limpieza.
- **Clientes y grupos**: parejas y familias entran juntos, hacen un pedido para el grupo, esperan sentados si hay mesa y comen juntos. También hay pedidos online con rider y cliente en silla de ruedas con mesa accesible.
- **Estaciones**: pedidos TPV, parrilla, montaje de hamburguesas, fritos y sala. El personal es polivalente: ayuda donde hay cola sin dejar un puesto crítico con cola.
- **Cocina con detalle**: la carne entra en parrilla por pedido con etiqueta, cambia de color, echa humo y se retira; el montaje pone pan, salsa, lechuga/tomate, queso —o sin queso si hay alergia—, carne, tapa, caja y etiqueta.
- **Dispensador con carriles**: cocina deja cajas etiquetadas en carriles por tipo. Cada etiqueta lleva código, producto, modificaciones y posición de menú `1/2`, `2/2`. El montador de pedidos TPV coge de los carriles, añade servilletas/salsas, monta la bandeja, llama el código y entrega.
- **Monitores**: monitor de cocina con comandas, estaciones y cuenta atrás; monitor de recogida con `PREPARANDO` y `LISTO · ACÉRCATE`.
- **Sala**: 11 mesas de 2, 4 y 6 plazas, ocupación, mesas sucias que no se reutilizan hasta limpiarlas, bebidas de autoservicio fuera de cocina, cubos orgánico/envases/papel, mueble de bandejas y baños.
- **Suministros**: almacén, cámara y congelador al fondo; stock en puesto y almacén que baja al cocinar; reposición desde almacén; proveedor por puerta trasera; caducidades, mermas, APPCC, aceite de fritos, hielo, vasos, salsas y servilletas.
- **Incidencias**: derrame en sala, quiosco averiado, nevera fuera de rango, descansos, arqueo de caja y alergias.

## Plano

Planta propia de 24 × 17 m, pensada desde planos y guías reales de comida rápida sin copiar marca ni plano de cadena. Detalle y fuentes en [`plano-restaurante-3d.md`](plano-restaurante-3d.md).

- Entrada y quioscos al suroeste; caja al oeste del mostrador.
- Recogida y online al este, separados del pedido.
- Bebidas y salsas en pared este, fuera de cocina.
- Sala delante con mesas y pasillos anchos; cubos y bandejas junto a la salida; WC accesible en esquina.
- Cocina abierta lineal al fondo tras cristal bajo: proveedor → cámara/congelador/almacén → preparación → parrilla/fritos → montaje → carriles → pase/recogida.
- Lavado y descanso al fondo este, fuera del flujo de comida.
- Flujos sin cruces: cliente entrada → pedido → espera → recogida → bebidas → mesa → cubos → salida; comida almacén → preparación → parrilla/fritos → montaje → carriles → recogida.

## Tenant real de simulación

La demo 3D crea pedidos reales en un tenant aislado de Mongo:

- Tenant/local: `tenant-simulacion` / `local-simulacion`.
- Separado del tenant demo principal: no mezcla pedidos, carta, stock, caja ni personal.
- Pago simulado etiquetado. Sin dinero real.
- La cocina real puede ver esos pedidos entrando como cocina de simulación (PIN `2222`) o como admin de simulación (`admin@simulacion.kantado.local` / `kantado123`, solo demo ficticia).
- El reset solo puede hacerlo el admin de simulación/demo y solo borra ese tenant. Al reiniciar, ventas y entregados de la sesión vuelven a cero.

Ventas y entregados del panel son **de la sesión actual** y se cuentan una sola vez por pedido. No son el histórico acumulado del tenant.

## Rentabilidad

El panel incluye rentabilidad de la sesión para responder a «¿esto gana o pierde con sueldos y todo?».

Calcula:

- Ventas sin IVA.
- Coste de ingredientes por receta.
- Mermas: porcentaje sobre ingredientes + coste por kg de merma registrada.
- Comisiones de tarjeta y online.
- Personal: horas fichadas de la simulación × coste empresa por hora y persona.
- Alquiler, energía y consumibles por hora.
- Margen bruto en euros y porcentaje.
- Resultado de la sesión, resultado por hora y proyección a día completo.
- Punto de equilibrio en pedidos/hora frente al ritmo actual.

Todos los supuestos son **visibles y editables** en el panel: IVA, personas fichadas, coste empresa/hora, alquiler/hora, energía/hora, consumibles/hora, merma, comisiones, horas/día y coste de receta por producto. Son supuestos de simulación, no datos reales de ningún restaurante. Cambiarlos cambia el resultado al momento y queda registrado en el log descargable.

## Registro descargable

Botones **Descargar MD / CSV / JSON** y **Copiar resumen**.

El registro incluye hora simulada, tipo y evento de cliente, pedido, estación, empleado, stock, basura y mesa; resumen de ventas, entregados, espera media, colas por estación, cuellos de botella, recomendaciones de personal, rentabilidad con sus supuestos y auditoría/pedidos reales del tenant simulación.

Sirve para comparar escenarios: mismo restaurante con 4 o 5 personas, otra carta, más mesas o modo hora punta, y ver qué cambia en espera, colas y resultado.

## Cómo probar

1. Abre https://kantado.vercel.app/demo-3d en móvil o escritorio.
2. Deja que entren clientes o pulsa **Nuevo cliente**.
3. Prueba modos **Tranquilo / Normal / Hora punta** y velocidades **1× / 10× / 30× / 120× / 300×**. A 300×, la jornada completa tarda unos 138 segundos. A 1× los tiempos son reales: la carne tarda 3:30 en parrilla.
4. Cambia cámara: automática, general, quiosco, cocina o recogida. Arrastra para girar.
5. En móvil el panel arranca plegado para no tapar la escena; ábrelo con **Ver panel**.
6. Edita supuestos de rentabilidad y mira resultado/hora y punto de equilibrio.
7. Al cerrar, descarga el log completo de la jornada en MD, CSV o JSON: hora real, tareas, eventos, caja, stock final, cuellos de botella y rentabilidad del día.
8. Para ver el pedido en la cocina real, entra en `/cocina` como cocina de simulación con PIN `2222` mientras la demo crea pedidos.

En local:

```bash
npm install
npm run dev
# http://localhost:3000/demo-3d
npm test
npm run typecheck
npm run build
```

Sin `MONGODB_URI`, la app usa memoria local para probar rápido. Con Mongo, la demo usa el tenant simulación aislado.

## Límites honestos

- Es una simulación para probar flujo, capacidad y rentabilidad con supuestos. No sustituye probar en un restaurante real con personal, hardware y clientes reales.
- Pago simulado: no hay cobro real, datáfono certificado ni pasarela validada en esta demo.
- Fiscal no validado: VERI*FACTU, ticket y remisión a AEAT no se prometen hasta validar con AEAT, certificado y gestoría.
- Rentabilidad depende de los supuestos editables. Sin costes reales de recetas, sueldos, alquiler y energía del local, el resultado es una estimación para decidir, no una cuenta cerrada.
- Mongo Atlas M0 gratuito no soporta transacciones multi-documento: la demo usa escrituras secuenciales idempotentes con CAS y compensación. Dinero real exige replica set con transacciones.
- La animación WebGL se verifica en navegador/móvil real; los tests cubren lógica, tiempos, stock, grupos, plano, tenant y rentabilidad, no cada píxel.
