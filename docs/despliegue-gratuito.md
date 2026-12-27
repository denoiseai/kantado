# Despliegue gratuito de la demo KANTADO

Ángel (2026-12-27): «El mvp vamos a hacer el deploy en algún sitio gratuito».

## Decisión

- **Primera opción: Vercel Hobby**, gratis y sin tarjeta para uso personal/demo. Next.js entra directo desde el repo `denoiseai/kantado`, sin tocar los sitios de Netlify del libro ni de Kubiks y sin gastar créditos de la landing del libro.
- **Sin `MONGODB_URI`, la demo usa memoria local del servidor**: restaurante ficticio, cobro simulado y aviso demo. Los datos se reinician cuando la plataforma recicla la instancia; vale para tocarla, no para producción.
- **Mongo real después**: MongoDB Atlas M0 gratuito o Mongo en el VPS UE, poniendo `MONGODB_URI` como variable secreta en la plataforma. Nunca en el repo.
- **Mongo conectado 2026-12-27**: integración nativa Vercel↔Atlas M0 gratuito, `MONGODB_URI` secreta en producción; la carta carga desde Mongo y todos los puestos ven lo mismo.
- **Límite M0**: el plan gratuito no soporta transacciones multidocumento. La demo escribe secuencial e idempotente (CAS por versión, índices únicos, compensación si algo falla a mitad). Para dinero real hace falta Atlas de pago o Mongo propio en replica set con transacciones; ver `docs/arquitectura.md`.
- **`SESSION_SECRET` obligatorio en producción**: variable secreta larga y aleatoria en Vercel; sin ella la app no firma sesiones. Nunca en el repo ni en chat.
- Netlify descartado para esta demo: comparte créditos con la landing del libro.
- Render free queda como alternativa con `render.yaml`: duerme sin uso y la primera carga tarda; por eso Vercel primero.

## Pasos de Ángel, una vez

1. Conectar Vercel a Muse con el enlace que le pase Muse, o entrar en vercel.com con GitHub.
2. Importar el repo `denoiseai/kantado`, framework Next.js, sin variables de entorno.
3. Deploy. La demo queda en `https://kantado-*.vercel.app`.

Con Vercel conectado a Muse, el despliegue y las siguientes versiones los hace Muse desde aquí.

## Avisos honestos

- Demo pública con restaurante ficticio: PIN y claves demo visibles a propósito para poder tocarla. Nada de datos reales, dinero real ni VERI*FACTU.
- Plan gratuito: límites de uso y sin garantía. Producción irá a la nube KANTADO en VPS UE.
