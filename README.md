# KANTADO

Software de restaurante tipo cadena de comida rápida, hecho sobre base open source y sin copiar código ni marca de ninguna cadena.

## Visión

Que un restaurante pequeño tenga lo que tiene una cadena grande: el cliente pide y paga solo, la cocina ve la comanda al instante, el empleado cobra sin fricción y el dueño sabe qué vende, qué gasta y qué le queda.

## Módulos

1. **Quiosco de autopedido** (`apps/kiosko`): carta con fotos, menús, extras, alérgenos, pago con tarjeta y código de recogida.
2. **TPV y comandero** (`apps/tpv`): caja, mesas, cobro partido, comandero móvil para camareros, funciona sin internet.
3. **Pantalla de cocina** (`apps/cocina`): comandas por estación, tiempos, marcar listo, semáforo de espera.
4. **Pedidos online** (`apps/pedidos-web`): web propia sin comisiones, recoger o domicilio, pago online, entra solo en cocina.
5. **Núcleo** (`packages/nucleo`): carta, precios, IVA, pedidos, inventario, escandallos, caja e informes.
6. **Fiscal España** (`packages/fiscal-verifactu`): VERI*FACTU, registros, QR y remisión a la AEAT.
7. **Personal** (`apps/personal`): empleados, roles y PIN, turnos, fichaje de entrada y salida conforme al registro horario en España, vacaciones y ausencias, ventas por empleado y coste laboral por turno. Sin nóminas completas en la primera fase.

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
