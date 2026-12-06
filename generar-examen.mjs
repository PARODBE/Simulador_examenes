import fs from 'node:fs';
const items=[
 ['¿Qué conjunto se utiliza para estimar el rendimiento final de un modelo?', ['El de entrenamiento','El de prueba','El de validación usado para ajustar el modelo','El que tenga más filas'],'B'],
 ['¿Qué estadístico suele ser más robusto frente a valores extremos?', ['Media','Varianza','Mediana','Rango'],'C'],
 ['[Múltiple] ¿Qué dos acciones ayudan a prevenir la fuga de datos?', ['Separar entrenamiento y prueba antes de ajustar transformaciones','Ajustar el escalador con todos los datos','Ajustar la imputación solo con el conjunto de entrenamiento','Elegir variables mirando los resultados del conjunto de prueba'],'[Múltiple] A, C'],
 ['[V/F] Correlación entre dos variables no implica, por sí sola, causalidad.',[],'[V/F] Verdadero'],
 ['¿Qué método es de aprendizaje no supervisado?', ['Regresión lineal','Regresión logística','Árbol de decisión supervisado','K-means'],'D'],
 ['[Desarrollo] Explica qué es el sobreajuste y propone dos formas de reducirlo.',[],'[Desarrollo] El modelo aprende patrones y ruido del entrenamiento que no generalizan. Se puede reducir aplicando regularización y limitando la complejidad del modelo. La validación ayuda a comprobar si las medidas funcionan.'],
 ['¿Qué mide el recall de la clase positiva?', ['La proporción de positivos reales que se detectan','La proporción de predicciones positivas que son correctas','La proporción de predicciones totales correctas','La tasa de falsos positivos'],'A'],
 ['[Múltiple] ¿Qué dos visualizaciones pueden mostrar la distribución de una variable numérica?', ['Un mapa de carreteras','Un histograma','Un diagrama de caja','Un diagrama de red'],'[Múltiple] B, C'],
 ['[V/F] Si solo el 1 % de los casos es positivo, un modelo que siempre predice negativo puede acertar el 99 % de los casos.',[],'[V/F] Verdadero'],
 ['¿Cómo conviene separar datos para evaluar una predicción de ventas futuras?', ['Mezclando al azar todos los meses','Usando meses futuros para entrenar','Entrenando con meses anteriores y probando con meses posteriores','Usando exactamente los mismos meses para entrenar y probar'],'C'],
 ['[Desarrollo] En un detector de fraude, explica cuándo priorizarías el recall y qué coste puede tener.',[],'[Desarrollo] Priorizaría el recall si dejar escapar fraudes resulta especialmente costoso. Detectar más fraudes puede generar más falsas alertas, lo que aumenta la carga de revisión y puede molestar a clientes legítimos.'],
 ['¿Cuál es un ejemplo de variable categórica nominal?', ['Edad','Temperatura','Número de visitas','País de residencia'],'D'],
 ['[V/F] Es correcto ajustar el preprocesamiento con el conjunto de prueba antes de evaluar el modelo.',[],'[V/F] Falso'],
 ['[Desarrollo] Describe un plan breve para tratar valores ausentes sin contaminar la evaluación.',[],'[Desarrollo] Primero separaría entrenamiento y prueba. Analizaría los valores ausentes en entrenamiento y elegiría una estrategia, por ejemplo imputar con la mediana. Ajustaría la estrategia solo en entrenamiento y aplicaría esa misma transformación a prueba.']
];
const esc=s=>s.replace(/[\\()]/g,'\\$&');
function wrap(s,n=84){const out=[];let line='';for(const w of s.split(' ')){if(line&&line.length+w.length+1>n){out.push(line);line=''}line+=(line?' ':'')+w}return [...out,line]}
function page(title,sub){
 let y=760,body='0.08 0.17 0.29 rg';
 function line(t,size=11,font='F1',x=47){body+='\nBT /'+font+' '+size+' Tf 1 0 0 1 '+x+' '+y+' Tm ('+esc(t)+') Tj ET';y-=size+4}
 const add=(t,size=11,font='F1',x=47)=>{for(const l of wrap(t,size===11?87:104))line(l,size,font,x)};
 line(title,25,'F2');line(sub,12);y-=19;
 return {add,gap:n=>y-=n,end:()=>body};
}
function question(p,item,i){p.add((i+1)+'. '+item[0],11,'F2');item[1].forEach((o,j)=>p.add(String.fromCharCode(65+j)+') '+o,11,'F1',57));p.gap(6)}
function writePdf(name,pages){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 pages.forEach((p,i)=>{
  const stream=p.end();
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(6+2*i)+' 0 R >>','<< /Length '+Buffer.byteLength(stream,'latin1')+' >>\nstream\n'+stream+'\nendstream');
 });
 let pdf='%PDF-1.4\n',offsets=[0];
 objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
 const xref=pdf.length;
 pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 fs.writeFileSync('dist/'+name,Buffer.from(pdf,'latin1'));
}
const tests=items.filter(q=>q[1].length||q[0].startsWith('[V/F]'));
const written=items.filter(q=>q[0].startsWith('[Desarrollo]'));
const a=page('Ciencia de Datos | Tipo test','Plantilla de importación | 11 preguntas');
a.add('Exporta un PDF con texto seleccionable y numeración continua.');
a.add('Escribe cada opción en su propia línea. Usa [Múltiple] o [V/F] cuando corresponda.');
a.add('En Soluciones, repite el número y la etiqueta. Separa por comas las letras correctas.');
a.gap(10);a.add('Tema 1 - Fundamentos y evaluación',13,'F2');
tests.slice(0,6).forEach((q,i)=>question(a,q,i));
const b=page('Examen tipo test de Ciencia de Datos','Página 2');
b.add('Tema 2 - Visualización y modelos',13,'F2');
tests.slice(6).forEach((q,i)=>question(b,q,i+6));
const c=page('Soluciones','Clave de respuestas de tipo test');
tests.forEach((q,i)=>{c.add((i+1)+'. '+q[2]);c.gap(7)});
writePdf('Ejemplo_Ciencia_de_Datos_Tipo_Test.pdf',[a,b,c]);
const d=page('Ciencia de Datos | Desarrollo','Plantilla de importación | 3 preguntas');
d.add('Exporta un PDF con texto seleccionable y numera las preguntas.');
d.add('Escribe [Desarrollo] delante de cada enunciado.');
d.add('En Soluciones, repite el número y [Desarrollo] antes de la respuesta modelo.');
d.gap(15);
written.forEach((q,i)=>question(d,q,i));
const e=page('Soluciones','Respuestas modelo de desarrollo');
written.forEach((q,i)=>{e.add((i+1)+'. '+q[2]);e.gap(14)});
writePdf('Ejemplo_Ciencia_de_Datos_Desarrollo.pdf',[d,e]);
