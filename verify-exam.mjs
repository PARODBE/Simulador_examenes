import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const ids=new Map();
class El{
 style={}; children=[]; options=[]; selectedOptions=[]; value='all'; classList={add(){},toggle(){}};
 prepend(...nodes){this.children.unshift(...nodes)} append(...nodes){this.children.push(...nodes)} replaceChildren(){this.children=[]}
 addEventListener(){} setAttribute(){} focus(){}
}
const el=id=>{if(!ids.has(id))ids.set(id,new El());return ids.get(id)};
const data=Array.from({length:50},(_,i)=>({q:'Pregunta '+i,o:[{t:'Correcta',ok:true},{t:'Incorrecta',ok:false}]}));
const persisted=new Map();const ctx=vm.createContext({confirm:()=>true,document:{getElementById:el,createElement:()=>new El()},localStorage:{getItem:k=>persisted.get(k)??(k==='simulador-pdf-v1'?JSON.stringify(data):null),setItem:(k,v)=>persisted.set(k,v),removeItem:k=>persisted.delete(k)}});
for(const f of ['quiz.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),ctx);
assert.equal(el('exam').disabled,false);el('exam').onclick();
function take(good,bad){
 const seen=[];
 for(let i=0;i<30;i++){
  const opts=el('options').children;
  seen.push([el('question').textContent,...opts.map(x=>x.children[1].textContent)]);
  opts.find(x=>x.children[1].textContent===(i<good?'Correcta':'Incorrecta')).onclick();
  assert.equal(el('feedback').hidden,true);el('next').onclick();
 }
 assert.equal(new Set(seen.map(x=>x[0])).size,30);
 assert.equal(el('reviewItems').children.length,30);
 assert.equal(el('total').textContent,bad);
 return seen;
}
const first=take(24,'7,34 / 10');el('repeatExam').onclick();assert.deepEqual(first,take(30,'10,00 / 10'));
el('newExam').onclick();assert.notDeepEqual(first,take(0,'0,00 / 10'));
el('start').onclick();el('options').children[0].onclick();assert.equal(el('feedback').hidden,false);
console.log('Examen, nota, repetición exacta, nuevo examen y práctica: OK');


assert.equal(JSON.parse(persisted.get('simulador-pdf-v1-history')).length,3);
el('historyItems').children[2].children[0].onclick();
assert.equal(el('total').textContent,'7,34 / 10');
assert.equal(JSON.parse(persisted.get('simulador-pdf-v1-history')).length,3);
el('start').onclick();assert.equal(el('question').textContent,'Pregunta 0');
const orderedOptions=el('options').children.map(x=>x.children[1].textContent);
el('options').children.find(x=>x.children[1].textContent==='Correcta').onclick();el('next').onclick();
assert.equal(el('question').textContent,'Pregunta 1');el('previous').onclick();
assert.equal(el('question').textContent,'Pregunta 0');assert.equal(el('feedback').hidden,false);
const balance=vm.runInContext('Quiz.balanced(Array.from({length:80},(_,i)=>({topic:String(i%4)})),30)',ctx);
for(let i=0;i<4;i++)assert.ok([7,8].includes(balance.filter(x=>x.topic===String(i)).length));
assert.deepEqual(el('options').children.map(x=>x.children[1].textContent),orderedOptions);
el('start').onclick();
assert.equal(el('question').textContent,'Pregunta 0');
assert.notDeepEqual(el('options').children.map(x=>x.children[1].textContent),orderedOptions);
const originalOrder=vm.runInContext('bank.map(q=>q.q).join("|")',ctx);
el('startRandom').onclick();
const randomOrder=vm.runInContext('round.map(q=>q.q).join("|")',ctx);
assert.notEqual(randomOrder,originalOrder);
assert.equal(vm.runInContext('new Set(round.map(q=>q.q)).size',ctx),50);
const randomOptions=vm.runInContext('JSON.stringify(Object.fromEntries(round.map(q=>[q.q,q.displayed.map(o=>o.t)])))',ctx);
el('startRandom').onclick();
assert.notEqual(vm.runInContext('round.map(q=>q.q).join("|")',ctx),randomOrder);
const newRandomOptions=JSON.parse(vm.runInContext('JSON.stringify(Object.fromEntries(round.map(q=>[q.q,q.displayed.map(o=>o.t)])))',ctx));
for(const [question,order] of Object.entries(JSON.parse(randomOptions)))assert.notDeepEqual(newRandomOptions[question],order);
assert.equal(vm.runInContext('Quiz.options([{t:"Uno"},{t:"Todas las anteriores"}],[0,1])[1].t',ctx),'Todas las anteriores');
console.log('Historial, navegación, orden de estudio, aleatorización sin repetir y balance: OK');

el('exam').onclick();
assert.equal(el('next').textContent,'Siguiente sin responder');el('next').onclick();
for(let i=1;i<30;i++){
 el('options').children.find(x=>x.children[1].textContent==='Correcta').onclick();el('next').onclick();
}
assert.match(el('summary').textContent,/1 en blanco/);
assert.equal(el('total').textContent,'9,67 / 10');
assert.match(el('reviewItems').children[0].children[1].textContent,/^En blanco/);
el('clearHistory').onclick();assert.equal(persisted.has('simulador-pdf-v1-history'),false);
assert.equal(el('clearHistory').hidden,true);assert.equal(el('exam').disabled,false);
vm.runInContext("bank[0].topic='3'; bank[1].topic='1'; bank[2].topic='2';",ctx);
el('start').onclick();assert.equal(el('question').textContent,'Pregunta 0');
el('options').children[0].onclick();el('next').onclick();assert.equal(el('question').textContent,'Pregunta 1');
console.log('Preguntas en blanco, borrado del historial y orden por unidad: OK');

vm.runInContext('mistakes.clear();update()',ctx);
assert.equal(el('studyMistakes').disabled,true);
el('start').onclick();const reviewTarget=el('question').textContent;
el('options').children.find(x=>x.children[1].textContent==='Incorrecta').onclick();
el('back').onclick();assert.equal(el('studyMistakes').textContent,'Repasar fallos (1)');
el('studyMistakes').onclick();assert.equal(el('question').textContent,reviewTarget);
el('options').children.find(x=>x.children[1].textContent==='Correcta').onclick();
el('back').onclick();assert.equal(el('studyMistakes').textContent,'Repasar fallos (1)');
assert.equal(JSON.parse(persisted.get('simulador-pdf-v1-mistakes')).length,1);
el('studyMistakes').onclick();assert.equal(el('question').textContent,reviewTarget);
el('options').children.find(x=>x.children[1].textContent==='Incorrecta').onclick();
el('back').onclick();assert.equal(el('studyMistakes').textContent,'Repasar fallos (1)');
console.log('Repaso desde el banco y acumulación sin duplicados: OK');

el('start').onclick();el('options').children[0].onclick();el('next').onclick();
const studyQuestion=el('question').textContent;el('back').onclick();
el('exam').onclick();el('next').onclick();
const examQuestion=el('question').textContent;
const examOptions=el('options').children.map(x=>x.children[1].textContent);
el('options').children.find(x=>x.children[1].textContent==='Correcta').onclick();
const reboot=vm.createContext({confirm:()=>true,document:{getElementById:el,createElement:()=>new El()},localStorage:{getItem:k=>persisted.get(k)??(k==='simulador-pdf-v1'?JSON.stringify(data):null),setItem:(k,v)=>persisted.set(k,v),removeItem:k=>persisted.delete(k)}});
for(const f of ['quiz.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),reboot);
el('resumePractice').onclick();assert.equal(el('question').textContent,studyQuestion);
el('back').onclick();el('resumeExam').onclick();
assert.equal(el('question').textContent,examQuestion);
assert.deepEqual(el('options').children.map(x=>x.children[1].textContent),examOptions);
assert.equal(el('options').children.some(x=>x.style.outline),true);
assert.equal(el('feedback').hidden,true);
el('next').onclick();
for(let i=2;i<30;i++)el('next').onclick();
assert.match(el('summary').textContent,/1 aciertos.*29 en blanco/);
assert.equal(el('resumeExam').hidden,true);
assert.equal(el('resumePractice').hidden,false);
console.log('Reanudación de estudio y examen tras recargar, con orden y respuestas: OK');


el('exam').onclick();
const choose=t=>el('options').children.find(x=>x.children[1].textContent===t).onclick();
choose('Incorrecta');el('next').onclick();el('previous').onclick();choose('Correcta');
assert.equal(el('feedback').hidden,true);
el('blank').onclick();assert.equal(el('next').textContent,'Siguiente sin responder');
choose('Correcta');el('next').onclick();
for(let i=1;i<30;i++)el('next').onclick();
assert.match(el('summary').textContent,/1 aciertos.*0 fallos.*29 en blanco/);
el('back').onclick();el('clearProgress').onclick();
for(const suffix of ['history','mistakes','progress'])assert.equal(persisted.has('simulador-pdf-v1-'+suffix),false);
assert.equal(el('resumePractice').hidden,true);assert.equal(el('exam').disabled,false);
console.log('Cambios de respuesta, volver atrás, dejar en blanco y borrar todo el progreso: OK');

el('start').onclick();const skippedQuestion=el('question').textContent;
assert.equal(el('next').textContent,'Siguiente sin responder');el('next').onclick();
assert.notEqual(el('question').textContent,skippedQuestion);el('previous').onclick();
assert.equal(el('question').textContent,skippedQuestion);assert.equal(el('feedback').hidden,true);
el('next').onclick();
for(let i=1;i<50;i++)el('next').onclick();
assert.match(el('total').textContent,/50 en blanco/);
console.log('Saltar y volver en el estudio sin registrar fallos: OK');


const {readPdf}=await import('./dist/reader.mjs');
const example=ctx.Quiz.parse(await readPdf(fs.readFileSync('dist/Examen_tipo_Ciencia_de_Datos.pdf')));
assert.equal(example.skipped,0);assert.equal(example.questions.length,14);
assert.equal(example.questions.filter(q=>q.kind==='written').length,3);
assert.equal(example.questions.filter(q=>q.kind==='multi').length,2);
assert.equal(example.questions.filter(q=>q.o.length===2).length,3);
assert.equal(example.questions[6].o[3].t,'La tasa de falsos positivos');
vm.runInContext('delete saved.practice;delete saved.exam',reboot);
reboot.example=example.questions;
vm.runInContext('bank=example;update()',reboot);
el('examTestCount').value='2';el('examWrittenCount').value='2';
el('exam').onclick();let writtenCount=0,testCount=0;
for(let i=0;i<4;i++){
 const opts=el('options').children;
 if(opts[0].placeholder){writtenCount++;opts[0].value='Respuesta libre';opts[0].oninput();assert.equal(el('feedback').hidden,true)}
 else {testCount++;if(opts[0].textContent==='Selecciona todas las opciones correctas.'){for(const b of opts.slice(1,3))b.onclick()}else opts[0].onclick()}
 el('next').onclick();
}
assert.deepEqual([testCount,writtenCount],[2,2]);
assert.equal(el('reviewItems').children.filter(li=>li.children[1].textContent.includes('Respuesta modelo')).length,2);
vm.runInContext("begin([example[5],example[2]])",reboot);
const area=el('options').children[0];area.value='Mi explicación';area.oninput();
el('options').children[1].onclick();assert.match(el('feedback').textContent,/Respuesta modelo/);
el('next').onclick();
const multi=el('options').children;
for(const [i,option] of Array.from(vm.runInContext('round[at].displayed',reboot)).entries())if(option.ok)multi[i+1].onclick();
multi.at(-1).onclick();
assert.match(el('feedback').textContent,/Correcto/);
console.log('Ejemplo PDF y examen mixto con desarrollo, respuesta múltiple y V/F: OK');

vm.runInContext('bank=example;update()',reboot);
assert.equal(Number(el('examWrittenCount').value),3);
el('examWrittenCount').value='0';vm.runInContext('updateExamHint()',reboot);
assert.equal(el('exam').disabled,true);
el('examWrittenCount').value='1';vm.runInContext('updateExamHint()',reboot);
assert.equal(el('exam').disabled,false);
vm.runInContext("bank=example.filter(q=>q.kind==='written');update()",reboot);
assert.equal(Number(el('examTestCount').value),0);
assert.equal(el('exam').disabled,false);
vm.runInContext("bank=example.filter(q=>q.kind!=='written');update()",reboot);
assert.equal(Number(el('examWrittenCount').value),0);
assert.equal(el('exam').disabled,false);
console.log('Banco mixto exige ambos tipos; bancos de un solo tipo admitidos: OK');

vm.runInContext("bank=example.map((q,i)=>({...q,source:i<5?'primero.pdf':'segundo.pdf',...(i===0?{sources:['primero.pdf','segundo.pdf']}:{})}));update()",reboot);
assert.equal(el('examSource').children.length,3);
el('examSource').value='pdf:primero.pdf';el('examSource').onchange();
assert.equal(Number(el('examTestCount').max),5);
assert.equal(Number(el('examWrittenCount').max),0);
el('exam').onclick();
assert.equal(vm.runInContext("round.every(q=>questionSources(q).includes('primero.pdf'))",reboot),true);
vm.runInContext('delete saved.exam',reboot);
el('examSource').value='pdf:segundo.pdf';el('examSource').onchange();
assert.equal(Number(el('examTestCount').max),7);
assert.equal(Number(el('examWrittenCount').max),3);
el('examSource').value='all';el('examSource').onchange();
assert.equal(Number(el('examTestCount').max),11);
console.log('Examen por PDF, preguntas compartidas y banco completo: OK');

vm.runInContext("alert = message => { throw Error(message) }; prompt = () => 'Álgebra';",reboot);
el('subject').value='default';
el('subject').onchange();
vm.runInContext("bank=example;save(); saved={exam:{at:0,round:example}};persistProgress();update()",reboot);
el('newSubject').onclick();
assert.equal(el('subject').children[1].textContent,'Álgebra');
assert.equal(vm.runInContext('bank.length',reboot),0);
assert.equal(el('resumeExam').hidden,true);
vm.runInContext("bank=example.slice(0,2);save();saved={practice:{at:0,round:bank}};persistProgress();update()",reboot);
el('clear').onclick();
assert.equal(vm.runInContext('bank.length',reboot),0);
assert.equal(el('resumePractice').hidden,true);
assert.equal(persisted.has('simulador-pdf-v1:subject:1-progress'),false);
el('subject').value='default';
el('subject').onchange();
assert.equal(vm.runInContext('bank.length',reboot),14);
assert.equal(el('resumeExam').hidden,false);
assert.equal(persisted.has('simulador-pdf-v1-progress'),true);
console.log('Asignaturas independientes y vaciado completo del banco activo: OK');

vm.runInContext("bank=[];replacePdfQuestions('uno.pdf',[example[0],example[0]]);replacePdfQuestions('dos.pdf',[example[0]]);update()",reboot);
assert.equal(vm.runInContext('bank.length',reboot),3);
el('examSource').value='pdf:uno.pdf';el('examSource').onchange();
assert.equal(Number(el('examTestCount').max),2);
vm.runInContext("replacePdfQuestions('uno.pdf',[example[0],example[0]])",reboot);
assert.equal(vm.runInContext('bank.length',reboot),3);
console.log('Preguntas repetidas conservadas en el mismo PDF y entre PDFs: OK');

vm.runInContext("bank=[];history=[];mistakes.clear();saved={};renderSubjects();update()",reboot);
assert.equal(el('pick').disabled,true);
assert.equal(el('subject').children.some(o=>o.textContent==='General'),false);
el('subject').value='1';el('subject').onchange();
assert.equal(el('pick').disabled,false);
console.log('General vacío oculto y carga disponible al elegir asignatura: OK');

vm.runInContext("bank=[];replacePdfQuestions('primero.pdf',[example[0],example[1]]);replacePdfQuestions('segundo.pdf',[example[2]]);update()",reboot);
el('studySource').value='pdf:primero.pdf';
el('length').value='10';
el('studySource').onchange();
assert.equal(el('length').value,'all');
el('start').onclick();
assert.equal(vm.runInContext("round.map(q=>q.q).join('|')",reboot),example.questions.slice(0,2).map(q=>q.q).join('|'));
assert.equal(el('examSource').value,'all');
console.log('Estudio por PDF en orden, independiente del examen: OK');

const pairing={kind:'matching',q:'Empareja',o:[{t:'Uno',index:0},{t:'Dos',index:1}],prompts:[{text:'Primero',answer:0},{text:'Segundo',answer:1}]};
reboot.pairing=pairing;
vm.runInContext("delete saved.practice;begin([pairing])",reboot);
const pairControls=el('options').children;
for(const [row,value] of [[0,'0'],[1,'1']]){
 const select=pairControls[row].children[1];
 select.value=value;
 select.onchange();
}
pairControls[2].onclick();
assert.match(el('feedback').textContent,/¡Correcto!/);
console.log('Emparejamiento completo corregido como ejercicio: OK');

vm.runInContext("alert = message => { throw Error(message) }; prompt = () => 'Temporal'; confirm = () => true;",reboot);
el('newSubject').onclick();
const deletedId=el('subject').value;
vm.runInContext("bank=[pairing];save();saved={exam:{at:0,round:bank}};persistProgress();update()",reboot);
vm.runInContext('confirm = () => false',reboot);
el('deleteSubject').onclick();
assert.equal(el('subject').value,deletedId);
vm.runInContext('confirm = () => true',reboot);
el('deleteSubject').onclick();
assert.equal(el('subject').children.some(o=>o.value===deletedId),false);
assert.equal(persisted.has('simulador-pdf-v1:subject:'+deletedId),false);
assert.equal(persisted.has('simulador-pdf-v1:subject:'+deletedId+'-progress'),false);
assert.equal(persisted.has('simulador-pdf-v1'),true);
console.log('Eliminar asignatura con confirmación y bancos independientes: OK');


// Comprueba la reanudación y el nuevo barajado con un navegador simulado independiente.
const randomIds=new Map(), randomEl=id=>{if(!randomIds.has(id))randomIds.set(id,new El());return randomIds.get(id)};
const randomStore=new Map();
const newRandomContext=()=>{
 const c=vm.createContext({confirm:()=>true,document:{getElementById:randomEl,createElement:()=>new El()},localStorage:{getItem:k=>randomStore.get(k)??(k==='simulador-pdf-v1'?JSON.stringify(data):null),setItem:(k,v)=>randomStore.set(k,v),removeItem:k=>randomStore.delete(k)}});
 for(const f of ['quiz.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
 return c;
};
let randomCtx=newRandomContext();
randomEl('startRandom').onclick();
const orderBefore=vm.runInContext('JSON.stringify(round.map(q=>[q.q,q.displayed.map(o=>o.t)]))',randomCtx);
randomEl('options').children.find(x=>x.children[1].textContent==='Correcta').onclick();
randomCtx=newRandomContext();
randomEl('resumePractice').onclick();
assert.equal(vm.runInContext('studyRandom',randomCtx),true);
assert.equal(vm.runInContext('JSON.stringify(round.map(q=>[q.q,q.displayed.map(o=>o.t)]))',randomCtx),orderBefore);
assert.match(randomEl('feedback').textContent,/¡Correcto!/);
randomEl('startRandom').onclick();
const orderAfter=JSON.parse(vm.runInContext('JSON.stringify(round.map(q=>[q.q,q.displayed.map(o=>o.t)]))',randomCtx));
assert.notDeepEqual(orderAfter.map(row=>row[0]),JSON.parse(orderBefore).map(row=>row[0]));
const previousOrders=Object.fromEntries(JSON.parse(orderBefore));
for(const [question,order] of orderAfter)assert.notDeepEqual(order,previousOrders[question]);
console.log('Modo aleatorio conservado al retomar y nuevo orden tras recargar: OK');

vm.runInContext("bank=[example[0],pairing,example[5]];delete saved.practice;update()",reboot);
el('start').onclick();
assert.equal(vm.runInContext('round.length',reboot),2);
el('studyDevelopment').onclick();
assert.equal(vm.runInContext("round.length===1 && round[0].kind==='written'",reboot),true);
console.log('Estudio separado para desarrollo: OK');

vm.runInContext("delete saved.practice;begin([{kind:'written',o:[],q:'Caso de Negocio 01: Tiendas de ropa\\nUna cadena quiere mejorar sus campañas.\\nPregunta: Plantea un proyecto.\\nSugerencia: Explica tus decisiones.\\n¿Qué datos necesitas?'}])",reboot);
assert.equal(el('question').textContent,'Caso de Negocio 01: Tiendas de ropa');
assert.equal(el('questionBody').hidden,false);
assert.ok(el('questionBody').children.some(node=>node.textContent==='Plantea un proyecto.'));
assert.ok(el('questionBody').children.some(node=>node.children.some(child=>child.textContent==='¿Qué datos necesitas?')));
assert.equal(el('score').textContent,'Desarrollo');
console.log('Caso de desarrollo con título, párrafos e indicaciones: OK');

vm.runInContext("bank=example.slice(0,9).map((q,i)=>({...q,source:(i===2?'tres':i%2===0?'uno':'dos')+'.pdf'}));delete saved.practice;update()",reboot);
el('studySource').selectedOptions=[{value:'pdf:uno.pdf'},{value:'pdf:dos.pdf'}];
el('length').value='all';
el('start').onclick();
assert.equal(vm.runInContext("round.map(q=>q.source).join(',')",reboot),'uno.pdf,dos.pdf,dos.pdf,uno.pdf,uno.pdf,dos.pdf,uno.pdf');
assert.equal(el('secondaryQuestion').hidden,false);
assert.equal(el('secondary-question').textContent,example.questions[1].q);
el('secondary-options').children[0].onclick();
assert.equal(vm.runInContext('Boolean(marks[1])',reboot),true);
assert.equal(el('progress').value,1);
assert.equal(el('fifthQuestion').hidden,false);
assert.equal(el('fifthNumber').textContent,'Pregunta 5');
el('lastPage').onclick();
assert.equal(el('primaryNumber').textContent,'Pregunta 6');
assert.equal(el('pageLabel').textContent,'Página 2 de 2');
assert.equal(el('secondaryQuestion').hidden,false);
assert.equal(el('thirdQuestion').hidden,true);
el('firstPage').onclick();
assert.equal(el('pageLabel').textContent,'Página 1 de 2');
el('searchQuestion').value='3';
el('searchQuestion').oninput();
assert.equal(el('questionMatches').children.length,1);
el('questionMatches').children[0].onclick();
assert.equal(vm.runInContext('at',reboot),2);
assert.equal(vm.runInContext('Boolean(marks[1])',reboot),true);
console.log('Selección de varios PDF, cinco preguntas por página y búsqueda con respuestas conservadas: OK');

vm.runInContext("delete saved.practice;begin(Array(5).fill(example[0]))",reboot);
for (const prefix of ['', 'secondary-', 'third-', 'fourth-', 'fifth-']) {
 const options=el(prefix+'options').children;
 options.find(button=>button.children[1].textContent===example.questions[0].o.find(option=>option.ok).t).onclick();
 assert.equal(el(prefix+'feedback').className,'question-feedback good');
 options.find(button=>button.children[1].textContent===example.questions[0].o.find(option=>!option.ok).t).onclick();
 assert.equal(el(prefix+'feedback').className,'question-feedback bad');
}
console.log('Recuadros verde y rojo en las cinco preguntas de la página: OK');

vm.runInContext("delete saved.practice;begin(Array(7).fill(example[0]))",reboot);
assert.equal(el('firstPageBottom').disabled,true);
el('nextPageBottom').onclick();
assert.equal(el('pageLabelBottom').textContent,'Página 2 de 2');
assert.equal(el('nextPageBottom').disabled,true);
assert.equal(el('finishRound').hidden,false);
el('firstPageBottom').onclick();
assert.equal(el('pageLabelBottom').textContent,'Página 1 de 2');
assert.equal(el('finishRound').hidden,true);
el('lastPageBottom').onclick();
el('finishRound').onclick();
assert.match(el('total').textContent,/7 en blanco/);
console.log('Navegación inferior sincronizada y resultado accesible en la última página: OK');

vm.runInContext("delete saved.practice;begin(Array(12).fill(example[0]))",reboot);
el('options').children[0].onclick();
el('pageSize').value='10';el('pageSize').onchange();
assert.equal(el('tenthNumber').textContent,'Pregunta 10');
assert.equal(el('pageLabel').textContent,'Página 1 de 2');
assert.equal(persisted.get('simulador-pdf-v1:page-size'),'10');
el('nextPageBottom').onclick();
assert.equal(el('primaryNumber').textContent,'Pregunta 11');
el('pageSize').value='1';el('pageSize').onchange();
assert.equal(el('pageLabelBottom').textContent,'Página 11 de 12');
assert.equal(el('secondaryQuestion').hidden,true);
el('firstPage').onclick();
assert.equal(el('feedback').hidden,false);
assert.ok(vm.runInContext('Boolean(marks[0])',reboot));
console.log('Tamaño de página configurable, persistente y con respuestas conservadas: OK');

vm.runInContext(`
 bank = [
  {...example[0],source:'A.pdf',sources:['A.pdf']},
  {...example[0],source:'B.pdf',sources:['B.pdf']},
  {...example[0],source:'C.pdf',sources:['C.pdf']}
 ];
 update();
`,reboot);
const pdfCheckboxes = el('removePdfList').children.map(label => label.children[0]);
assert.deepEqual(pdfCheckboxes.map(input => input.value), ['A.pdf','B.pdf','C.pdf']);
pdfCheckboxes[0].checked = pdfCheckboxes[2].checked = true;
el('removePdfList').querySelectorAll = () => pdfCheckboxes.filter(input => input.checked);
el('removePdfList').querySelector = () => el('removePdfList').querySelectorAll()[0];
el('removePdfList').onchange();
assert.equal(el('removeSelectedPdfs').disabled,false);
const activeBankKey = vm.runInContext('key',reboot);
const activeProgressKey = vm.runInContext('progressKey',reboot);
vm.runInContext(`
 saved.practice = {round:bank,at:0,choices:[1,0,-1]};
 saved.exam = {round:bank,at:0,choices:[1,0,-1]};
 persistProgress();
`,reboot);
const previousStorage = new Map(persisted);
reboot.confirm = () => false;
el('removeSelectedPdfs').onclick();
assert.deepEqual(persisted,previousStorage);
reboot.confirm = () => true;
el('removeSelectedPdfs').onclick();
assert.deepEqual(JSON.parse(persisted.get(activeBankKey)).map(q => q.source),['B.pdf']);
assert.deepEqual(el('studySource').children.map(option => option.value),['all','pdf:B.pdf']);
const adjusted = JSON.parse(persisted.get(activeProgressKey));
assert.deepEqual(adjusted.practice.round.map(q => q.source),['B.pdf']);
assert.deepEqual(adjusted.practice.choices,[0]);
assert.equal(adjusted.practice.at,0);
assert.equal(adjusted.exam,undefined);
previousStorage.set(activeBankKey,persisted.get(activeBankKey));
previousStorage.set(activeProgressKey,persisted.get(activeProgressKey));
assert.deepEqual(persisted,previousStorage);
console.log('Selective PDF deletion, cancellation and preservation of other stored data: OK');

persisted.set(activeProgressKey,JSON.stringify({
 practice:{round:[{source:'A.pdf'}],at:0,choices:[0]},
 exam:{round:[{source:'B.pdf'}],at:0,choices:[-1]}
}));
vm.runInContext('loadSubject(activeSubject);update()',reboot);
assert.equal(el('resumePractice').hidden,true);
assert.equal(el('resumeExam').hidden,false);
assert.equal(JSON.parse(persisted.get(activeProgressKey)).practice,undefined);
console.log('Resumption drops deleted PDFs on removal and reload: OK');
