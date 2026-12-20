# Simulador de exámenes

Importa PDFs con solucionario y practica preguntas de tipo test, verdadero o falso y desarrollo. El estudio permite elegir el orden original o aleatorio y baraja las opciones en cada ronda. El examen mezcla las preguntas e incluye ambos tipos cuando están disponibles.

## Empezar

1. Instala Node.js 22 o posterior si aún no lo tienes.
2. En Windows, abre **Abrir_simulador.cmd**. En otros sistemas, ejecuta `node local.mjs` y abre `http://127.0.0.1:8765/`.
3. Añade tus PDFs o descarga las dos plantillas de Ciencia de Datos en **Plantillas de importación**.

Los PDFs se procesan localmente. El banco y el progreso se guardan en el navegador, sin enviarse a un servidor externo. La nota automática solo evalúa las preguntas de tipo test.

Para ejecutar las comprobaciones con los ejemplos incluidos: `node verify.mjs` y `node verify-exam.mjs`.

## Asignaturas

Usa **Nueva asignatura** para crear un banco independiente. El selector **Asignatura** cambia el banco, el historial, los fallos y las sesiones pendientes. **General** solo aparece si contiene preguntas o progreso de versiones anteriores.

**Vaciar banco** borra las preguntas y todo el progreso de la asignatura seleccionada.

## Elegir las preguntas de estudio y examen

En **Preguntas de**, elige **Todo el banco** o un PDF concreto. La selección de estudio y la de examen son independientes. **Estudiar banco** conserva el orden de las preguntas del PDF seleccionado; **Estudiar aleatorio** mezcla también las preguntas antes de elegir la cantidad solicitada. En ambos modos se barajan las opciones y se evita repetir su última disposición (excepto las que dependen de la posición, como «Todas las anteriores»). Retomar estudio mantiene el orden y las respuestas de la sesión pendiente. El banco conserva todas las apariciones de una pregunta, incluso si se repite dentro de un PDF o entre varios PDF. Al volver a importar un archivo con el mismo nombre, se actualizan las preguntas de ese archivo.

## Formato de los PDFs

Puedes importar un PDF **solo de tipo test**, **solo de desarrollo** o **mixto**. El PDF debe tener texto seleccionable. Numera las preguntas de forma continua dentro de cada archivo y añade una sección titulada **Soluciones** al final. Usa los mismos números en el cuestionario y en el solucionario.

| Tipo | En el enunciado | En el solucionario |
| --- | --- | --- |
| Una respuesta correcta | Sin prefijo. Escribe cada opción en su propia línea, como `A)`, `B)`, `C)` y `D)`. | `1. C` |
| Varias respuestas correctas | `[Múltiple]` después del número. Escribe cada opción en su propia línea. | `2. [Múltiple] A, C` |
| Verdadero o falso | `[V/F]` después del número. No hace falta escribir las opciones. | `3. [V/F] Falso` |
| Desarrollo | `[Desarrollo]` después del número. No incluyas opciones. | `4. [Desarrollo] Texto de la respuesta modelo.` |

También puedes escribir verdadero o falso como una pregunta sin prefijo con las opciones `A) Verdadero` y `B) Falso`, y dar la letra correcta en el solucionario.

### Ejemplo de contenido

```text
1. ¿Qué medida es más robusta frente a valores extremos?
A) Media
B) Varianza
C) Mediana
D) Rango

2. [Múltiple] ¿Qué dos gráficos muestran la distribución de una variable numérica?
A) Histograma
B) Mapa de carreteras
C) Diagrama de caja
D) Diagrama de red

3. [V/F] La correlación implica causalidad.

4. [Desarrollo] Explica qué es el sobreajuste.

Soluciones
1. C
2. [Múltiple] A, C
3. [V/F] Falso
4. [Desarrollo] Ocurre cuando el modelo aprende patrones o ruido del
entrenamiento que no se mantienen en datos nuevos.
```

No uses un PDF escaneado sin texto ni indiques la respuesta correcta solo con color o subrayado. Después de cargarlo, abre **Ver importaciones** para comprobar cuántas preguntas entraron.

Puedes usar las plantillas de Ciencia de Datos como referencia, una de [tipo test](dist/Ejemplo_Ciencia_de_Datos_Tipo_Test.pdf) y otra de [desarrollo](dist/Ejemplo_Ciencia_de_Datos_Desarrollo.pdf).
