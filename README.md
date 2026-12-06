# Simulador de exámenes

Importa PDFs con solucionario y practica preguntas de tipo test, verdadero o falso y desarrollo. El estudio conserva el orden original. El examen mezcla las preguntas e incluye ambos tipos cuando están disponibles.

## Empezar

1. Instala Node.js 22 o posterior si aún no lo tienes.
2. En Windows, abre **Abrir_simulador.cmd**. En otros sistemas, ejecuta `node local.mjs` y abre `http://127.0.0.1:8765/`.
3. Añade tus PDFs o descarga las dos plantillas de Ciencia de Datos en **Plantillas de importación**.

Los PDFs se procesan localmente. El banco y el progreso se guardan en el navegador, sin enviarse a un servidor externo. La nota automática solo evalúa las preguntas de tipo test.

Para ejecutar las comprobaciones con los ejemplos incluidos: `node verify.mjs` y `node verify-exam.mjs`.
