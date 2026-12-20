(function(g){
const num=/^(\d+)[.)]\s*(\S.*)$/u, opt=/^([A-H])[.)]\s*(\S.*)$/iu, section=/^(?:soluciones(?:\s*$|\s*[—–:-])|(?:plantilla|tabla|clave) de respuestas|respuestas correctas\s*$|aclaraciones del solucionario|respuestas\s*$|solucionario\s*$)/iu;
const noise=/^(?:[•●]+|(?:página\s+)?\d+(?:\s*\/\s*\d+)?|(?:cloud computing|arquitectura de computadores|estructuras de datos y análisis de algoritmos)\s+\d+|capturas\.?\s+tema\s+\d+(?:\s*[.·:–—-].*)?|ingeniería web(?:\s+i)?\s*[·|—].*|(?:tema|unidad(?: didáctica)?|bloque)\s+(?:\d+|[IVX]+)(?:\s*$|\s*[·—:–-].*)|examen tipo test.*)$/iu;
function parseFlat(raw){
 const lines=raw.replace(/\u000c/g,'\n').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 let cut=lines.findIndex((s,i)=>i>0&&section.test(s)); if(cut<0)cut=lines.length;
 const qs=[], answers={}, notes={}; let q, field, topic="";
 for(const s of lines.slice(0,cut)){
  let m=s.match(/^respuesta(?: correcta)?\s*[:–-]\s*([A-H])\b(?:[).:\s–-]+(.*))?$/i);
  if(q&&m){answers[q.n]=m[1].toUpperCase(); if(m[2]&&m[2]!==q.options[answers[q.n]])notes[q.n]=m[2];field=null;continue}
  const heading=s.match(/^(?:tema|unidad(?: didáctica)?)\s+(\d+)(?:\s*$|\s*[·—:–.-]|\s+\(continuación\))/iu) || s.match(/^Bloque\s+[IVX]+\s*[·—:–-]\s*Unidad(?: Didáctica)?\s+(\d+)/iu); if(heading){topic=heading[1];continue}
  m=s.match(num);
  if(m){q={n:+m[1],question:m[2].replace(/^\[(?:Desarrollo|Múltiple|V\/F)\]\s*/i,''),kind:/^\[Desarrollo\]/i.test(m[2])?'written':/^\[Múltiple\]/i.test(m[2])?'multi':/^\[V\/F\]/i.test(m[2])?'vf':'',options:{},topic}; qs.push(q);field='question';continue}
  if(!q||noise.test(s))continue;
  m=s.replace(/^(?:[•●]|\[\s*\]|☐)\s*/u,'').match(opt);
  if(m){field=m[1].toUpperCase();q.options[field]=m[2];continue}
  if(field==='question')q.question+=' '+s;
  else if(field)q.options[field]+=' '+s;
 }
 const keys=lines.slice(cut), models={}; let note=0, model=0;
 for(let i=0;i<keys.length;i++){
  const s=keys[i], typed=s.match(/^(\d+)[.):]\s*\[(Desarrollo|Múltiple|V\/F)\]\s*(.*)$/i);
  if(typed){
   model=0;note=0;
   const [,id,kind,value]=typed;
   if(/^desarrollo$/i.test(kind)){model=+id;models[id]=value;}
   else if(/^v\/f$/i.test(kind)){const v=value.replace(/\.$/,'').trim();if(/^(?:V|F|Verdadero|Falso)$/i.test(v))answers[id]=/^v/i.test(v)?'A':'B';}
   else if(/^[A-H](?:\s*[,;+]\s*[A-H])+\.?$/i.test(value))answers[id]=value.toUpperCase().match(/[A-H]/g);
   continue;
  }
  if(model&& !/^\d+[.):]\s/.test(s)&&!section.test(s)&&!noise.test(s)){models[model]+=' '+s;continue}
  model=0;
  const n=s.match(/^(\d+)\*:\s+(.+)/);
  if(n){note=+n[1];notes[note]=n[2];continue}
  if(section.test(s)||noise.test(s))note=0;
  if(note){notes[note]+=' '+s;continue}
  if(/^\d+[.)]?$/.test(s)){
   const a=keys[i+1]?.match(/^([A-H])\*?$/i);
   if(a){answers[parseInt(s)]=a[1].toUpperCase();i++;continue}
  }
  for(const a of s.matchAll(/(?:^|\s)(\d+)\s*[.):\-]?\s*([A-H])\*?(?=\s+\d|\s*$|[;,])/gi))answers[+a[1]]=a[2].toUpperCase();
 }
 const candidates=qs.filter(x=>x.kind||Object.keys(x.options).length>=2);
 const questions=candidates.flatMap(x=>{
  if(x.kind==='written')return models[x.n]?.trim()?[{q:x.question,o:[],kind:'written',model:models[x.n].trim(),topic:x.topic}]:[];
  const opts=x.kind==='vf'?{A:'Verdadero',B:'Falso'}:x.options;
  const valid=[].concat(answers[x.n]||[]);
  if(Object.keys(opts).length<2||!valid.length||!valid.every(k=>opts[k])||(x.kind==='multi'&&new Set(valid).size<2))return [];
  return [{q:x.question,o:Object.entries(opts).map(([k,t])=>({t,ok:valid.includes(k)})),note:notes[x.n]||'',topic:x.topic,...(x.kind==='multi'?{kind:'multi'}:{})}];
 });
 return {questions,skipped:candidates.length-questions.length};
}
function parseAnswerSheet(raw){
 const headings=/^\s*HOJA DE RESPUESTAS\s*$([\s\S]*?)^\s*PREGUNTAS RESUELTAS\s*$/im.exec(raw);
 if(!headings)return null;
 const answers=new Map();
 for(const [,number,letter] of headings[1].matchAll(/^\s*(\d+)(?=\s)[\s\S]*?\b([A-D])\s+(?:Cuestionario\b|Presentación\s*\()/gm)){
  const id=Number(number);
  answers.set(id,answers.has(id)?null:letter);
 }
 const unit=raw.match(/^Unidad\s+(\d+)\s*$/im);
 const result={questions:[],skipped:0};
 const body=raw.slice(headings.index+headings[0].length);
 const entries=[...body.matchAll(/^\s*Pregunta\s+(\d+)\.\s+([^\n]+)([\s\S]*?)(?=^\s*Pregunta\s+\d+\.\s|(?![\s\S]))/gm)];
 for(const [,id,question,tail] of entries){
  const block=tail.split('\f')[0].trim();
  const lines=block.split(/\r?\n/).map(line=>line.trim());
  const explanation=lines.findIndex(line=>/^Explicación\s*:/i.test(line));
  const content=explanation<0?lines:lines.slice(0,explanation);
  const normalized=content.map(line=>line.replace(/^([A-D])\s+(\S.*)$/,'$1) $2'));
  const correct=answers.get(Number(id));
  const parsed=parseFlat([id+'. '+question,...normalized,'Soluciones',correct?id+'. '+correct:''].join('\n'));
  if(!parsed.questions.length){result.skipped++;continue}
  const item=parsed.questions[0];
  const note=explanation<0?[]:lines.slice(explanation);
  const source=note.findIndex(line=>/^Fuente\s*:/i.test(line));
  item.note=note.slice(0,source<0?undefined:source).join(' ').replace(/^Explicación\s*:\s*/i,'');
  item.topic=unit?.[1]||'';
  result.questions.push(item);
 }
 return result;
}
function questionId(text) {
 let hash=2166136261;
 const normalized=text.normalize('NFC').replace(/\s+/g,' ').trim();
 for (const char of normalized) hash=Math.imul(hash^char.codePointAt(0),16777619);
 return normalized.length+':'+(hash>>>0);
}
const studyModels = {
 "1482:1122730181": "Plantearía una segmentación de clientes para personalizar campañas y mejorar satisfacción. Usaría datos del CRM y compras históricas, con un identificador de cliente, fecha, importe, categoría y descuento. Limpiaría duplicados, devoluciones y faltantes. Crearía variables de recencia, frecuencia, gasto y sensibilidad a promociones, las escalaría y probaría K-Means. Validaría los segmentos con silueta, estabilidad y utilidad para marketing. Entregaría perfiles, recomendaciones y un panel. Antes de desplegar, haría una prueba A/B y mediría conversión, margen incremental y satisfacción. En producción monitorizaría cambios en los segmentos. El equipo incluiría a marketing, ingeniería de datos, ciencia de datos y privacidad.",
 "162:3179285192": "La clasificación es supervisada: aprende de ejemplos con una etiqueta y predice una clase para casos nuevos, como fraude o no fraude. La agrupación es no supervisada: descubre grupos por similitud sin etiquetas previas, como segmentos de clientes según su comportamiento de compra.",
 "118:4126932926": "El análisis univariado estudia una sola variable, como la distribución de los importes de compra. El bivariado examina dos, como el descuento y las ventas. El multivariado analiza varias a la vez, como ventas, precio, temporada y promoción, para estudiar su relación conjunta.",
 "142:4266167378": "El análisis exploratorio de datos (EDA) usa resúmenes y visualizaciones para entender el conjunto de datos antes de modelar. Revisa tipos, faltantes, duplicados, distribuciones, valores atípicos y relaciones. Ayuda a detectar problemas, formular hipótesis y elegir transformaciones o modelos adecuados.",
 "656:3973348654": "Estadística y probabilidad para evaluar incertidumbre y modelos. Programación y SQL para extraer y transformar datos de forma reproducible. Visualización y comunicación para explicar hallazgos y límites. Conocimiento del negocio para traducir objetivos a métricas. Ingeniería de datos y despliegue para mantener la solución en producción. Ética y privacidad para gestionar riesgos. Trabajo en equipo para coordinar las decisiones.",
 "148:3962308080": "Un valor atípico se aleja del patrón esperado. Puede detectarse con gráficos, reglas del dominio o límites como Q1 − 1,5 × RIC y Q3 + 1,5 × RIC. Primero investiga su causa. Un error verificable se corrige. Si no puede corregirse, puede tratarse como faltante. Un extremo real puede conservarse y analizarse con métodos robustos. Documenta el criterio y comprueba su impacto.",
 "200:2576106086": "Separa las características de la etiqueta y divide los datos en entrenamiento y prueba antes de ajustar transformaciones. Estratifica si procede o respeta el orden temporal. Ajusta la imputación y el escalado numérico en entrenamiento. Usa one-hot para variables nominales y codificación ordinal si hay orden real. Trata el desequilibrio solo en entrenamiento y aplica las mismas transformaciones al conjunto de prueba.",
 "804:4145734864": "Separa X e y en entrenamiento y prueba. Ajusta el preprocesamiento con entrenamiento y añade una columna de unos para el intercepto. Inicializa los coeficientes beta. En cada iteración, calcula predicción = X beta, error = predicción − y y gradiente = 2 X transpuesta por error dividido por el número de ejemplos. Actualiza beta restando la tasa de aprendizaje por el gradiente hasta converger. Predice en prueba, calcula MAE, RMSE o R² y revisa los residuos frente a un modelo de referencia.",
 "154:2597635671": "La regresión logística binaria estima la probabilidad de una clase aplicando una sigmoide a una combinación lineal de variables. Ajusta sus parámetros minimizando la pérdida logarítmica y selecciona el umbral en validación. En prueba evalúa según el objetivo con precisión, recall, F1, ROC-AUC o PR-AUC. La matriz de confusión cruza clase real y predicha y cuenta verdaderos positivos, falsos positivos, verdaderos negativos y falsos negativos.",
 "141:3925076934": "Imputa faltantes y revisa los extremos. Estandariza las numéricas para equilibrar sus escalas. Si las categorías nominales aportan valor, codifícalas con one-hot y evalúa su influencia en la distancia euclídea. Si las categorías tienen mucho peso, considera k-prototypes o una distancia adecuada para datos mixtos.",
 "155:2664533020": "Comprueba el significado del campo, las unidades y el valor en origen. Corrige los datos que puedas verificar, por ejemplo recalculando la edad a partir de la fecha de nacimiento. Marca como faltantes los demás valores fuera de rango y decide si los imputas o excluyes según el objetivo. Después valida de nuevo el rango y documenta los cambios.",
 "225:80026151": "Con un 30 % de faltantes en una columna clave, investiga si la ausencia sigue un patrón y recupera datos en origen si es viable. Si no, prueba una imputación ajustada solo en entrenamiento y considera un indicador de ausencia. Compara en validación los resultados con y sin la variable y comprueba posibles sesgos por subgrupos.",
 "132:1718570655": "Con un 40 % de ingresos faltantes comprueba si la ausencia depende del grupo, la fuente o el propio nivel de ingresos. Intenta recuperar datos fiables. Si debes imputar, prueba la mediana como referencia o por grupos con tamaño suficiente, junto con un indicador de ausencia. Ajusta solo en entrenamiento y compara con un modelo que prescinda del ingreso. En informes descriptivos comunica la proporción de faltantes.",
 "150:1584965986": "Una visualización convierte resultados en comparaciones que permiten priorizar acciones. Por ejemplo, un gráfico de retención por cohorte ayuda a localizar cuándo se pierden más clientes. Incluye unidades, periodo, base de comparación e incertidumbre cuando corresponda. Distingue lo que muestran los datos de las conclusiones causales que exigen evidencia adicional."
};
function withStudyModel(question) {
 if (question.kind !== 'written' || question.model) return question;
 const model = studyModels[questionId(question.q)];
 return model ? {...question, model, modelSource:'study'} : question;
}
function parseStudyWorkbook(raw){
 const text=raw.replace(/^Cuaderno de Repaso[^\n]*Page \d+ of \d+\s*$/gim,'').replace(/\f/g,'\n');
 const sections=text.split(/^Parte (?:I|II|III)\..*$|^Anexo\. Solucionario.*$/gm);
 if(sections.length!==5||!/^Respuestas de la Parte I \(Tipo Test\)/m.test(sections[4]))return null;
 const [,test,matching,development,appendix]=sections;
 const [testKey,matchingKey]=appendix.split(/^Respuestas de la Parte II.*$/m);
 if(!matchingKey)return null;
 const keys=[...testKey.matchAll(/\b(\d+)\s+([a-d](?:\s*,\s*[a-d])*)(?=\s+\d|\s*—|\s*$)/gim)];
 const multiple=new Set(keys.filter(m=>m[2].includes(',')).map(m=>m[1]));
 const marked=test.replace(/^(\d+)\.\s*/gm,(original,id)=>multiple.has(id)?id+'. [Múltiple] ':original);
 const answerLines=keys.map(([,id,answer])=>id+'. '+(multiple.has(id)?'[Múltiple] ':'')+answer.toUpperCase());
 const result=parseFlat(marked+'\nSoluciones\n'+answerLines.join('\n'));
 for(const [,id,title,block] of matching.matchAll(/^Ejercicio (\d+)\. ([^\n]+)\n([\s\S]*?)(?=^Ejercicio \d+\.|(?![\s\S]))/gm)){
  const rows=[...block.replace(/^Columna A.*$/gm,'').matchAll(/^\s*\d+\.\s+([\s\S]*?)^([A-E])\.\s+([\s\S]*?)(?=^\s*\d+\.\s|(?![\s\S]))/gm)];
  const answerBlock=matchingKey.match(new RegExp('Ejercicio '+id+' \\([^)]*\\): ([\\s\\S]*?)(?=Ejercicio \\d+|$)'))?.[1]||'';
  const pairs=new Map([...answerBlock.matchAll(/([1-5])-([A-E])\b/g)].map(([,number,letter])=>[Number(number),letter]));
  if(!rows.length||rows.length!==pairs.size){result.skipped++;continue}
  const choiceIndex=new Map(rows.map(([, ,letter],i)=>[letter,i]));
  const prompts=rows.map(([,description],i)=>({text:description.replace(/\s+/g,' ').trim(),answer:choiceIndex.get(pairs.get(i+1))}));
  if(prompts.some(prompt=>prompt.answer===undefined)){result.skipped++;continue}
  const o=rows.map(([, , ,label],index)=>({t:label.replace(/\s+/g,' ').trim(),index}));
  result.questions.push({q:'Ejercicio '+id+'. '+title,kind:'matching',prompts,o,topic:''});
 }
 for(const [,id,question] of development.matchAll(/^\s*(\d+)\.\s+([\s\S]*?)(?=^\s*\d+\.\s+|(?![\s\S]))/gm)){
  result.questions.push(withStudyModel({q:question.trim(),kind:'written',model:'',o:[],topic:''}));
 }
 return result;
}
function parse(raw){
 const workbook=parseStudyWorkbook(raw);
 if(workbook)return workbook;
 const answerSheet=parseAnswerSheet(raw);
 if(answerSheet)return answerSheet;
 const lines=raw.replace(/\u000c/g,'\n').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const solutionIndex=lines.findIndex(s=>/^Respuestas de todos los temas$/i.test(s));
 if(solutionIndex<0)return parseFlat(raw);
 const body=lines.slice(0,solutionIndex), key=lines.slice(solutionIndex+1);
 // Resolve this composite questionnaire by headings, never by number across blocks.
 const header=(a,re,start=0)=>a.findIndex((s,i)=>i>=start&&re.test(s));
 const word=header(body,/^Tema 3\. Cuestionario$/i);
 const vendors=header(body,/^Cuestionario de Cloud Computing$/i,word+1);
 const devops=header(body,/^Cuestionario:\s*CI\/CD, DevOps y contenedores$/i,vendors+1);
 const kWord=header(key,/^Tema 3\s*[-–—]\s*documento Word$/i);
 const kVendors=header(key,/^Tema 3\s*[-–—]\s*cuestionario de proveedores$/i,kWord+1);
 const kDevops=header(key,/^Tema 4\s*[-–—]\s*CI\/CD/i,kVendors+1);
 if(!(word>0&&vendors>word&&devops>vendors&&kWord>0&&kVendors>kWord&&kDevops>kVendors))return parseFlat(raw);
 const ordering=header(body,/^Ordena cronológicamente/i,word+1);
 const firstAgile=header(body,/^¿Qué metodología ágil asociada a DevOps/i,ordering+1);
 const clean=s=>!/^Cuestionario(?: único -| - CI\/CD| \(continuación\)| de Cloud Computing \d+\s*\/)/i.test(s)
   && !/^Tema\s+\d+\s*\(continuación\)$/i.test(s);
 const combined={questions:[],skipped:0};
 function add(block, answerLines, topic, vf=false){
  const pairs=[...answerLines.join(' ').matchAll(/\b(\d+)\s*[-–—.)]\s*([A-HVF])\b/gi)];
  const keys=pairs.map((m)=>m[1]+'. '+(vf?({V:'A',F:'B'}[m[2].toUpperCase()]||''):m[2])).join('\n');
  const result=parseFlat(block.filter(clean).join('\n')+'\nSoluciones\n'+keys);
  combined.questions.push(...result.questions.map(q=>({...q,topic:topic||q.topic})));combined.skipped+=result.skipped;
 }
 const wordKey=key.slice(kWord+1,kVendors);
 add(body.slice(0,word),key.slice(0,kWord));
 if(ordering>word)add(body.slice(word+1,ordering),wordKey.filter(x=>/^Opción múltiple inicial/i.test(x)),'3');
 const firstVF=header(body,/^1\. Grady Booch/i,ordering+1);
 if(firstVF>ordering&&firstAgile>firstVF){
  const block=[];
  for(const m of body.slice(firstVF,firstAgile).join(' ').matchAll(/(?:^|\s)(\d+)\. (.+?)\s+V\/F:\s*_+/gi))block.push(m[1]+'. '+m[2],'A) Verdadero','B) Falso');
  add(block,wordKey.filter(x=>/^Verdadero\/Falso/i.test(x)),'3',true);
 }
 if(firstAgile>ordering)add(['1. '+body[firstAgile],...body.slice(firstAgile+1,vendors)],wordKey.filter(x=>/^Test de Scrum/i.test(x)),'3');
 add(body.slice(vendors+1,devops),key.slice(kVendors+1,kDevops),'3');
 add(body.slice(devops+1),key.slice(kDevops+1),'4');
 return combined;
}
function shuffled(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function options(a,previous){if(a.some(x=>/\b(?:todas|todos|ningun[ao])\s+(?:las\s+|los\s+)?(?:anteriores|(?:otras\s+)?opciones)|\b(?:opciones?|respuestas?)\s+[A-H]\s*(?:y|o|,|\+)\s*[A-H]\b|^[A-H]\s*(?:y|o|,|\+)\s*[A-H]\b|\b(?:primera|segunda|tercera|cuarta)\s+opci[oó]n/iu.test(x.t)))return [...a];
 const result=shuffled(a);
 if(result.length>1&&previous?.length===result.length&&result.every((option,i)=>a.indexOf(option)===previous[i])){
  const i=Math.floor(Math.random()*result.length);
  const j=(i+1+Math.floor(Math.random()*(result.length-1)))%result.length;
  [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}
function signature(x){const norm=v=>v.normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim().replace(/\.$/,'');return JSON.stringify([norm(x.q),x.kind==='written'?['written',norm(x.model||'')]:x.kind==='matching'?['matching',x.prompts.map(p=>[norm(p.text),norm(x.o[p.answer].t)])]:x.o.map(o=>[norm(o.t),o.ok]).sort()])}
function examGrade(hits,misses,n=30){return n?Math.max(0,Math.min(10,(100*hits-33*misses)/(10*n))):null}
function balanced(pool,n){
 const groups=new Map();
 for(const q of pool){const k=q.topic||q.source||'';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(q)}
 const queues=[...groups.values()].map(shuffled), selected=[];
 while(selected.length<Math.min(n,pool.length)){
  for(const q of shuffled(queues.filter(q=>q.length))){selected.push(q.pop());if(selected.length===n)break}
 }
 return shuffled(selected);
}
g.Quiz={parse,shuffled,options,signature,examGrade,balanced,withStudyModel};
})(globalThis);
