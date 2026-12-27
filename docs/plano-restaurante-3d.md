# Plano del restaurante 3D de KANTADO

Ángel pidió rehacer el restaurante mirando planos reales de comida rápida /
hamburguesería. No se copia el plano, la marca ni el código de ninguna cadena:
se toman los principios de flujo que se repiten en los planos y guías
consultados y se dibuja una planta propia para la simulación.

## Fuentes consultadas (2026-12-27)

- Hamburguesería fast-casual con cocina abierta, 210 m² y 56 plazas: entrada,
  mostrador de pedido, quioscos al final de la cola, recogida numerada separada,
  línea visible tras cristal con plancha/parrilla/freidora bajo campana, raíl de
  ingredientes y pase; mercancía por puerta trasera a almacén con cámara,
  congelador y preparación; lavado junto a cocina.
  https://wobistro.com/venues/fast-casual-burger-restaurant/
- Diseño de cocina industrial: recepción por puerta trasera, almacenamiento,
  preparación, cocción bajo campana, emplatado/pase y servicio, siempre hacia
  delante y sin retroceder; en servicio rápido la última estación entrega
  directamente en recogida.
  https://www.tableview.com/es/blog/diseno-de-cocina-industrial/
- Cocina de comidas rápidas: recepción/almacenamiento cerca de la entrada de
  servicio, preparación fría, cocción con plancha/parrilla/freidora bajo
  campana y armado/despacho frente a la entrega, sin cruces.
  https://industriaselmanantial.info/blog/equipos-para-comidas-rapidas
- Restaurante de comida rápida: recorrido cliente entrada → pedido en
  mostrador/quiosco → pago → espera → recogida → sala o salida → bandejas y
  residuos; separar pedido de recogida; cocina en línea almacén → preparación
  → cocción → montaje → expedición; delivery sin interferir con sala.
  https://gesforma.es/restaurante-de-comida-rapida/
- Apertura de comida rápida en España: separar cocina, montaje/entrega, sala y
  almacén; pensar la circulación de pedidos, recogida de plataformas y
  reparto; campana, recepción de mercancía, cámara, aseos y residuos/aceite.
  https://lexpress-franchise.com/es/articulos/abrir-restaurante-comida-rapida/

## Planta elegida

Local rectangular de 24 × 17 m en la simulación. Norte = fondo de producción,
sur = entrada y sala, oeste = pedido, este = recogida.

```text
FONDO / NORTE
[Puerta proveedor] [Cámara][Congelador][Almacén seco] [Preparación]
                   [Parrilla][Fritos] bajo campana [Montaje frío]
                   [Carriles dispensador]        [Lavado][Descanso]
                         pasillo de cocina / pasillo trasero
[Puerta personal] [TPV caja] [carriles/pase] [Recogida][Online] [Puerta personal]
[Quioscos + colas]        espera junto a mostrador       [Bebidas/Salsas]
[Entrada]              SALA: 11 mesas con pasillos anchos        [WC]
[Contenedor] [Cubos + bandejas junto a salida]
FRENTE / SUR
```

## Flujos sin cruces

- **Cliente:** entra al suroeste, pide en quiosco o caja al oeste, espera junto
  al mostrador o sentado, recoge al este, se sirve la bebida en la pared este,
  come en sala y deja bandeja/restos junto a la salida.
- **Comida:** proveedor por puerta trasera → cámara/almacén → preparación →
  parrilla/fritos → montaje → carriles etiquetados → montador TPV → recogida.
  Nunca vuelve hacia atrás ni cruza la sala.
- **Personal:** cocina por pasillo de cocina y pasillo trasero; TPV se mueve
  por detrás del mostrador entre caja, carriles y recogida; sala entra a
  producción solo por puertas de personal de los extremos del mostrador.
- **Rider:** puerta lateral este y estantería online junto a recogida, sin
  atravesar colas de sala.
- **Residuos:** cubos y devolución de bandejas junto a salida; sala lleva las
  bolsas al contenedor oeste por el pasillo frontal.

## Medidas de simulación

- Mesas separadas 3,0 m entre columnas y 2,7 m entre filas, con pasillos
  marcados en el suelo.
- Mostrador continuo que separa cliente y producción; cristal bajo para ver la
  cocina abierta sin entrar en ella.
- Bebidas y salsas fuera de cocina, entre recogida y sala.
- WC accesible en esquina de sala; lavado y descanso al fondo este, fuera del
  flujo de comida.
- Coordenadas y reglas comprobables en `src/lib/demo3d-layout.ts`, con tests en
  `src/lib/demo3d-layout.test.ts`.

La simulación mantiene pedidos reales en el tenant simulación, personal
polivalente, stock, basura, monitores, carriles con etiquetas y registro
descargable. La confirmación visual final sigue siendo verla en el móvil.
