'use strict';
const $=id=>document.getElementById(id);
const {parse,signature,shuffled,options,examGrade,balanced,withStudyModel}=Quiz;
const baseKey = 'simulador-pdf-v1';
const subjectsKey = baseKey + ':subjects';
const activeSubjectKey = baseKey + ':active-subject';
let subjects = [{id:'default', name:'General'}];
let activeSubject = 'default';
let key, historyKey, mistakeKey, progressKey;
let bank = [], history = [], saved = {}, mistakes = new Set();
let round = [], wrong = [], at = 0, hits = 0, answered = false, busy = false;
let studyRandom = false;
let mode = 'practice', examSet = [], marks = [], showingHistory = false;

function readStored(storageKey, fallback) {
 try { return JSON.parse(localStorage.getItem(storageKey)) ?? fallback; }
 catch { return fallback; }
}

const storedSubjects = readStored(subjectsKey, []);
if (Array.isArray(storedSubjects)) {
 subjects.push(...storedSubjects.filter(subject => subject && /^\d+$/.test(subject.id) && typeof subject.name === 'string'));
}

function loadSubject(id) {
 activeSubject = subjects.some(subject => subject.id === id) ? id : 'default';
 key = activeSubject === 'default' ? baseKey : baseKey + ':subject:' + activeSubject;
 historyKey = key + '-history';
 mistakeKey = key + '-mistakes';
 progressKey = key + '-progress';
 bank = readStored(key, []).map(withStudyModel).flatMap(question => {
  const sources = questionSources(question);
  if (!question.sources || !sources.length) return [question];
  const {sources: legacySources, ...entry} = question;
  return [...new Set(legacySources)].map(source => ({...entry, source}));
 });
 history = readStored(historyKey, []);
 saved = readStored(progressKey, {});
 reconcileSavedSessions();
 mistakes = new Set(readStored(mistakeKey, []));
 resetAttempt();
 try {
  if (history.length && localStorage.getItem(mistakeKey + '-cumulative') === null) {
   remember(history.flatMap(entry => entry.round.map((q, i) => [q, entry.marks[i]])));
   localStorage.setItem(mistakeKey + '-cumulative', '1');
  }
 } catch {}
}

function resetAttempt() {
 round = []; wrong = []; marks = []; examSet = [];
 at = 0; hits = 0; answered = false;
 mode = 'practice'; studyRandom = false; showingHistory = false;
}

function persistProgress(){
 try{localStorage.setItem(progressKey,JSON.stringify(saved))}catch{$('storage').hidden=false}
}
function reconcileSavedSessions(){
 const sources = new Set(bank.flatMap(questionSources));
 const stillInBank = question => {
  const names = questionSources(question);
  return !names.length || names.some(name => sources.has(name));
 };
 let changed = false;
 const practice = saved.practice;
 if (practice && !practice.round.every(stillInBank)) {
  const remaining = practice.round.map((question,index) => ({question,index})).filter(({question}) => stillInBank(question));
  if (remaining.length) {
   const nextIndex = remaining.findIndex(({index}) => index >= practice.at);
   saved.practice = {
    ...practice,
    round: remaining.map(({question}) => question),
    choices: remaining.map(({index}) => practice.choices[index]),
    at: nextIndex < 0 ? remaining.length - 1 : nextIndex
   };
  } else {
   delete saved.practice;
  }
  changed = true;
 }
 if (saved.exam && !saved.exam.round.every(stillInBank)) {
  delete saved.exam;
  changed = true;
 }
 if (changed) persistProgress();
}
function saveProgress(){
 if(!round.length||at>=round.length||showingHistory)return;
 refreshQuestionProgress();
 saved[mode]={round,at,...(mode==='practice'?{random:studyRandom}:{}),choices:round.map((q,i)=>marks[i]?.kind ? marks[i] : marks[i] ? q.displayed.indexOf(marks[i]) : marks[i]===null?-2:-1)};
 persistProgress();syncResume();
}
function syncResume(){
 $('resumeRow').hidden=!saved.practice&&!saved.exam;
 for(const [type,id,label] of [['practice','resumePractice','Retomar estudio'],['exam','resumeExam','Retomar examen']]){
  const entry=saved[type];$(id).hidden=!entry;$(id).disabled=busy;
  if(entry)$(id).textContent=label+' · '+(entry.at+1)+' de '+entry.round.length;
 }
}
function resume(type){
 resetQuestionSearch();
 const entry=saved[type];if(!entry||busy)return;
 mode=type;studyRandom=type==='practice'&&Boolean(entry.random);showingHistory=false;round=entry.round.map(withStudyModel);at=entry.at;
 marks=entry.choices.map((choice,i)=>choice&&typeof choice==='object'?choice:choice>=0?round[i].displayed[choice]:choice===-2?null:undefined);
 hits=marks.filter(op=>op?.ok).length;
 wrong=round.filter((q,i)=>q.kind!=='written'&&marks[i]&&!marks[i].ok);
 if(mode==='exam')examSet=round;
 screen('test');showQuestion();
}
function remember(items){
 for(const [q,op] of items){
  if(!op||op.ok||q.kind==='written')continue;
  const id=signature(q);
  mistakes.add(id);
 }
 try{localStorage.setItem(mistakeKey,JSON.stringify([...mistakes]))}catch{$('storage').hidden=false}
}
function orderedBank(){return [...bank]}
function pendingMistakes(){return orderedBank().filter(q=>mistakes.has(signature(q)))}
function save(){try{localStorage.setItem(key,JSON.stringify(bank));$('storage').hidden=true}catch{$('storage').hidden=false}}
function hasGeneralData() {
 if (activeSubject === 'default') {
  return Boolean(bank.length || history.length || mistakes.size || saved.practice || saved.exam);
 }
 const progress = readStored(baseKey + '-progress', {});
 return Boolean(readStored(baseKey, []).length || readStored(baseKey + '-history', []).length ||
  readStored(baseKey + '-mistakes', []).length || progress.practice || progress.exam);
}
function hasSelectedSubject() {
 return activeSubject !== 'default' || hasGeneralData();
}
function update(){$('subject').disabled=busy||!subjects.some(subject=>subject.id!=='default'||hasGeneralData());$('newSubject').disabled=busy;$('deleteSubject').hidden=!hasSelectedSubject();$('deleteSubject').disabled=busy;syncPdfSources();syncStudy();syncExam();syncResume();const n=bank.length;$('status').textContent=busy?'Leyendo PDFs…':n?n+' '+(n===1?'pregunta disponible.':'preguntas disponibles.'):hasSelectedSubject()?'Aún no has añadido preguntas.':'Crea una asignatura para empezar.';$('clear').hidden=!(n||history.length||mistakes.size||saved.practice||saved.exam);$('clear').disabled=busy;$('pick').disabled=busy||!hasSelectedSubject()}
function syncExam(){
 const {tests,written}=examPools();
 const mixed=tests.length>0&&written.length>0;
 const initialWritten=written.length?(mixed?Math.min(5,written.length):Math.min(30,written.length)):0;
 const initialTest=Math.min(tests.length,30-initialWritten);
 for(const [id,max,initial] of [['examTestCount',tests.length,initialTest],['examWrittenCount',written.length,initialWritten]]){
  const input=$(id);input.min=max?1:0;input.max=max;input.disabled=busy||!max;
  if(!input.dataset?.edited)input.value=String(initial);
  else if(Number(input.value)>max)input.value=String(max);
  else if(max&&Number(input.value)<1)input.value='1';
 }
 updateExamHint();
 const n=pendingMistakes().length;
 $('studyMistakes').disabled=busy||!n;
 $('studyMistakes').textContent=n?'Repasar fallos ('+n+')':'Repasar fallos';
}
function screen(id){for(const x of ['setup','test','end'])$(x).hidden=x!==id}
function report(s,error){const li=document.createElement('li');li.textContent=s;li.classList.toggle('error',error);$('results').prepend(li);$('details').hidden=false;if(error)$('details').open=true}
function replacePdfQuestions(source, questions){
 const first = bank.findIndex(question => question.source === source);
 if (first < 0) {
  bank.push(...questions.map(withSource));
 } else {
  bank = bank.filter(question => question.source !== source);
  bank.splice(first, 0, ...questions.map(withSource));
 }
 function withSource(question){
  const topic = question.topic || source.match(/(?:^|[_ -])(?:UD|Tema[_ -]?)(\d+)(?!\d)/i)?.[1] || '';
  return {...question, source, topic};
 }
}
async function ingest(files){
 if(busy||!files.length||!hasSelectedSubject())return;
 busy=true;update();
 try{
 const {readPdf}=await import('./reader.mjs');
 for(const f of files){
  try{
   if(!/\.pdf$/i.test(f.name))throw new Error('selecciona un archivo PDF.');
   const raw=await readPdf(await f.arrayBuffer());
   const {questions,skipped}=parse(raw);
   if(!questions.length)report(f.name+' · No se encontraron preguntas con respuesta. Comprueba que el PDF tiene texto seleccionable y un solucionario.',true);
   else {
    replacePdfQuestions(f.name, questions);
    report(f.name+' · '+questions.length+' preguntas importadas'+(skipped?' · '+skipped+' sin respuesta identificada':''),Boolean(skipped));
   }
  }catch(e){report(f.name+' · '+(e.name==='PasswordException'?'El archivo está protegido con contraseña.':'No se pudo leer el archivo.'),true)}
 }
 save();
 }catch{report('No se pudo iniciar el lector de PDF. Si abriste el HTML directamente, usa el enlace del simulador o el lanzador local.',true)}
 finally{busy=false;update()}
}
function begin(pool,count=pool.length,random=false){
 resetQuestionSearch();
 if(!pool.length||!count)return;
 if(saved.practice&&!confirm('Hay una sesión de estudio pendiente. ¿Quieres sustituirla por una nueva?'))return;
 const last = saved.studyShuffle || {options:{},questions:[]};
 const indices = new Map(bank.map((item,index)=>[item,index]));
 const indexOf = item => indices.get(item) ?? item.studyIndex ?? -1;
 const order = random ? shuffled(pool) : [...pool];
 // Evita repetir la secuencia completa de la última ronda, si hay alternativa.
 if(random && order.slice(0,count).map(indexOf).join(',') === last.questions.join(',')){
  if(order.length>1){
   const j=1+Math.floor(Math.random()*(order.length-1));
   [order[0],order[j]]=[order[j],order[0]];
  }
 }
 mode='practice';studyRandom=random;showingHistory=false;
 round=order.slice(0,count).map(item=>{
  const studyIndex=indexOf(item);
  const displayed=options(item.o,last.options[studyIndex]);
  if(studyIndex>=0)last.options[studyIndex]=displayed.map(option=>item.o.indexOf(option));
  return {...item,studyIndex,displayed};
 });
 last.questions=round.map(indexOf);
 saved.studyShuffle=last;
 wrong=[];marks=[];at=hits=0;screen('test');showQuestion();
}
function syncStudy(){
 const pool = questionsFrom('studySource');
 const count = pool.filter(question => question.kind !== 'written').length;
 const developmentCount = pool.length - count;
 const developmentButton = $('studyDevelopment');
 developmentButton.hidden = !developmentCount;
 developmentButton.disabled = busy || !developmentCount;
 const length = $('length');
 for (const option of length.options) {
  option.disabled = option.value !== 'all' && Number(option.value) > count;
 }
 if (length.value !== 'all' && Number(length.value) > count) length.value = 'all';
 $('start').disabled = $('startRandom').disabled = busy || !count;
}
function full(random=false){
 const pool = questionsFrom('studySource').filter(question => question.kind !== 'written');
 begin(pool, $('length').value === 'all' ? pool.length : Number($('length').value),random);
}
function questionSources(question){
 return question.sources || (question.source ? [question.source] : []);
}
function selectedSources(select) {
 const selected = Array.from(select.selectedOptions || [], option => option.value);
 return (selected.length ? selected : [select.value]).filter(value => value.startsWith('pdf:'));
}
function syncPdfSources(){
 const counts = new Map();
 for (const question of bank) {
  for (const name of new Set(questionSources(question))) counts.set(name, (counts.get(name) || 0) + 1);
 }
 const names = [...counts.keys()];
 syncRemovePdfs(counts);
 const entries = [['all', 'Todo el banco'], ...names.map(name => ['pdf:' + name, name])];
 for (const id of ['studySource', 'examSource']) {
  const select = $(id);
  const current = new Set(selectedSources(select));
  const hasSelection = entries.some(([value]) => current.has(value));
  select.replaceChildren();
  for (const [value, label] of entries) {
   const option = document.createElement('option');
   option.value = value;
   option.textContent = label;
   option.selected = hasSelection ? current.has(value) : value === 'all';
   select.append(option);
  }
  if (!hasSelection) select.value = 'all';
  select.disabled = busy || !names.length;
 }
}
function syncRemovePdfs(counts) {
 const list = $('removePdfList');
 list.replaceChildren();
 $('removePdfs').hidden = !counts.size;
 if (!counts.size) $('removePdfs').open = false;
 for (const [name, count] of counts) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = name;
  input.disabled = busy;
  label.append(input, name + ' · ' + count + (count === 1 ? ' pregunta' : ' preguntas'));
  list.append(label);
 }
 $('removeSelectedPdfs').disabled = true;
}

$('removePdfList').onchange = () => {
 $('removeSelectedPdfs').disabled = busy || !$('removePdfList').querySelector('input:checked');
};

$('removeSelectedPdfs').onclick = () => {
 if (busy) return;
 const names = new Set(Array.from($('removePdfList').querySelectorAll('input:checked'), input => input.value));
 const remaining = bank.filter(question => !questionSources(question).some(name => names.has(name)));
 const count = bank.length - remaining.length;
 if (!count || !confirm('¿Quitar del banco las preguntas de estos PDFs?\n\n' + [...names].join('\n') +
  '\n\nPreguntas que se quitarán: ' + count + '. Se conservará el historial. El estudio pendiente se ajustará y los exámenes pendientes que incluyan estos PDFs se descartarán.')) return;
 try {
  localStorage.setItem(key, JSON.stringify(remaining));
 } catch {
  alert('No se pudo guardar el banco tras eliminar los PDFs.');
  return;
 }
 bank = remaining;
 reconcileSavedSessions();
 $('removePdfs').open = false;
 report('PDFs eliminados del banco: ' + [...names].join(', ') + '.', false);
 renderSubjects();
 update();
};

function questionsFrom(id){
 const sources = new Set(selectedSources($(id)).map(value => value.slice(4)));
 return sources.size ? bank.filter(question => questionSources(question).some(source => sources.has(source))) : bank;
}
function examPools(){
 const pool = questionsFrom('examSource');
 return {tests:pool.filter(q=>q.kind!=='written'),written:pool.filter(q=>q.kind==='written')};
}
function updateExamHint(){
 const {tests,written}=examPools(), counts=examCounts();
 $('examHint').textContent=tests.length+' de tipo test y '+written.length+' de desarrollo disponibles. '+(!counts&&bank.length?'Elige al menos una pregunta de cada tipo disponible, sin superar el banco.':tests.length&&written.length?'Se incluye al menos una de cada tipo. La nota automática solo cuenta las de tipo test.':written.length?'Corrige el desarrollo comparándolo con las respuestas modelo.':tests.length?'La nota se calcula al entregar.':'Añade un PDF para preparar un examen.');
 $('exam').disabled=busy||!counts;
}
function examCounts(){
 const {tests,written}=examPools(), t=Number($('examTestCount').value), w=Number($('examWrittenCount').value);
 return Number.isInteger(t)&&Number.isInteger(w)&&t>=(tests.length?1:0)&&w>=(written.length?1:0)&&t<=tests.length&&w<=written.length&&t+w>0?[t,w]:null;
}
function startExam(repeat){
 resetQuestionSearch();
 if(saved.exam&&!confirm('Hay un examen pendiente. ¿Quieres sustituirlo?'))return;
 if(!repeat){
  const counts=examCounts();if(!counts){update();return}
  const {tests,written}=examPools();
  examSet=shuffled([...balanced(tests,counts[0]),...balanced(written,counts[1])]).map(item=>({...item,displayed:options(item.o)}));
 }
 if(!examSet.length)return;
 mode='exam';showingHistory=false;round=examSet;marks=[];wrong=[];at=hits=0;screen('test');showQuestion();
}
function renderHistory(){
 $('clearHistory').hidden=!history.length;
 $('historyItems').replaceChildren();
 if(!history.length){const li=document.createElement('li');li.textContent='Todavía no hay exámenes terminados.';$('historyItems').append(li);return}
 for(const entry of history){
  const li=document.createElement('li'), b=document.createElement('button');
  b.textContent=new Date(entry.date).toLocaleString('es-ES')+' · '+formatGrade(entry.hits,entry.misses,scored(entry.round));
  b.onclick=()=>{
   showingHistory=true;mode='exam';round=examSet=entry.round.map(withStudyModel);marks=entry.marks;hits=entry.hits;wrong=round.filter((q,i)=>q.kind!=='written'&&marks[i]&&!marks[i].ok);finish();
  };
  li.append(b);$('historyItems').append(li);
 }
}
function scored(items){return items.filter(q=>q.kind!=='written').length}
function formatGrade(h,m,n){return n?examGrade(h,m,n).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' / 10':'Sin nota automática'}
function finish(){
 if(!showingHistory){delete saved[mode];persistProgress();syncResume()}
 screen('end');const exam=mode==='exam';
 $('again').hidden=$('retry').hidden=exam;$('review').hidden=$('repeatExam').hidden=$('newExam').hidden=!exam;
 $('review').open=false;$('reviewItems').replaceChildren();
 $('retry').disabled=!wrong.length;
 if(exam){

  $('total').textContent=formatGrade(hits,wrong.length,scored(round));
  $('summary').textContent=hits+' aciertos · '+wrong.length+' fallos · '+(scored(round)-hits-wrong.length)+' en blanco. Cada fallo resta 0,33 puntos antes de convertir la puntuación a una nota sobre 10. Las preguntas en blanco no restan.'+(scored(round)<round.length?' Desarrollo: '+marks.filter(m=>m?.kind==='written').length+' de '+(round.length-scored(round))+' respondidas. Compara tus respuestas con el modelo en la corrección.':'');
  if(!showingHistory){
   remember(round.map((q,i)=>[q,marks[i]]));
   history.unshift({date:Date.now(),round,marks,hits,misses:wrong.length});
   try{localStorage.setItem(historyKey,JSON.stringify(history))}catch{$('summary').textContent+=' El navegador no pudo guardar este intento.'}
   renderHistory();
  }
  round.forEach((q,i)=>{
   const li=document.createElement('li'), correct=q.kind==='matching'?matchingSolution(q):q.displayed.filter(x=>x.ok).map(x=>x.t).join(' · '), picked=marks[i];
   const p=document.createElement('div'), remark=document.createElement('div');
   p.textContent=q.q;if(q.kind==='written'){p.className='question-review-text';remark.className='writtenReview';remark.textContent='Tu respuesta: '+(picked?.t||'En blanco')+(q.model?(q.modelSource==='study'?'\nRespuesta modelo de estudio: ':'\nRespuesta modelo: ')+q.model:'\nEl PDF no incluye una respuesta modelo.');li.append(p,remark);$('reviewItems').append(li);return}remark.className=!picked?'muted':picked.ok?'right':'wrong';
   remark.textContent=!picked?'En blanco. Correcta: '+correct:picked.ok?'Correcto: '+correct:'Incorrecto. Marcaste: '+picked.t+' · Correcta: '+correct;
   li.append(p,remark);$('reviewItems').append(li);
  });
 }else{
  $('total').textContent=scored(round)?hits+' de '+scored(round)+' correctas · '+Math.round(100*hits/scored(round))+' % · '+(scored(round)-hits-wrong.length)+' en blanco':'Repaso de desarrollo completado';
  $('summary').textContent=(studyRandom?'Preguntas en orden aleatorio.':'Preguntas en el orden original del PDF.')+' Las opciones se barajan en cada ronda, salvo si dependen de su posición.';
 }
 $('total').focus();
}
function recount(){
 hits=marks.filter(op=>op?.ok).length;
 wrong=round.filter((q,i)=>q.kind!=='written'&&marks[i]&&!marks[i].ok);
}
function showSpecial(item, index, $){
 let answered;
 const written=item.kind==='written', prior=marks[index], f=$('feedback'), next=$('next'), host=$('options'), model=item.model;
 $('blank').hidden=true;
 const setNext=()=>{
  next.textContent=index+1===round.length?(mode==='exam'?'Entregar examen':'Ver resultado'):'Siguiente pregunta';
 };
 if(written){
  const area=document.createElement('textarea');area.setAttribute('aria-label','Tu respuesta de desarrollo');
  area.placeholder='Escribe tu respuesta aquí';area.value=prior?.t||'';host.append(area);
  function reveal(){f.className='question-feedback muted';f.textContent=model?(item.modelSource==='study'?'Respuesta modelo de estudio: ':'Respuesta modelo: ')+model:'El PDF no incluye una respuesta modelo.';f.hidden=false;setNext()}
  answered=!!prior;
  if(mode==='practice'){
   const button=document.createElement('button');button.textContent='Comprobar con la respuesta modelo';if(model)host.append(button);
   if(prior?.revealed)reveal();else if(prior&&!model)setNext();
   area.oninput=()=>{
    marks[index]=area.value.trim()?{kind:'written',t:area.value,revealed:!f.hidden}:null;
    answered=!!marks[index];if(answered&&!model)setNext();saveProgress();
   };
   button.onclick=()=>{reveal();if(marks[index])marks[index].revealed=true;saveProgress()};
  }else{
   if(answered)setNext();
   area.oninput=()=>{
    marks[index]=area.value.trim()?{kind:'written',t:area.value}:null;
    answered=!!marks[index];if(answered)setNext();else next.textContent=index+1===round.length?'Entregar sin responder':'Siguiente sin responder';saveProgress();
   };
  }
  return;
 }
 const list=item.displayed, selected=new Set(prior?.indices||[]);
 const tip=document.createElement('p');tip.textContent='Selecciona todas las opciones correctas.';host.append(tip);
 const buttons=list.map((op,i)=>{
  const b=document.createElement('button');b.className='option';b.textContent=String.fromCharCode(65+i)+') '+op.t;
  b.setAttribute('aria-pressed',String(selected.has(i)));host.append(b);
  b.onclick=()=>{if(selected.has(i))selected.delete(i);else selected.add(i);refresh(true)};return b;
 });
 const submit=document.createElement('button');submit.textContent='Comprobar selección';
 if(mode==='practice')host.append(submit);
 let checked=Boolean(prior?.checked);
 function refresh(changed=false){
  if(changed)checked=false;
  buttons.forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(selected.has(i)));
   b.classList.toggle('right',checked&&list[i].ok);
   b.classList.toggle('wrong',checked&&selected.has(i)&&!list[i].ok);
  });
  const indices=[...selected];
  const ok=list.every((op,i)=>op.ok===selected.has(i));
  marks[index]=indices.length?{kind:'multi',indices,t:indices.map(i=>list[i].t).join(' · '),ok,checked}:null;
  answered=indices.length>0;recount();submit.disabled=!answered;
  if(answered)setNext();else next.textContent=index+1===round.length?(mode==='exam'?'Entregar sin responder':'Ver resultado sin responder'):'Siguiente sin responder';
  f.hidden=!checked;
  if(checked){f.className='question-feedback '+(ok?'good':'bad');f.textContent=(ok?'¡Correcto! ':'Incorrecto. ')+list.filter(op=>op.ok).map(op=>op.t).join(' · ')}
  saveProgress();
 }
 submit.onclick=()=>{checked=true;refresh();remember([[item,marks[index]]])};
 refresh();
}
function matchingSolution(item) {
 return item.prompts.map((prompt, index) => (index + 1) + '. ' + item.o[prompt.answer].t).join(' · ');
}
function showMatching(item, index, $) {
 let answered;
 const prior = marks[index], feedback = $('feedback'), next = $('next'), host = $('options');
 $('blank').hidden = true;
 const selects = item.prompts.map((prompt, index) => {
  const label = document.createElement('label');
  label.className = 'matching-pair';
  const description = document.createElement('span');
  description.textContent = (index + 1) + '. ' + prompt.text;
  const select = document.createElement('select');
  const empty = document.createElement('option');
  empty.value = '';empty.textContent = 'Elige un concepto';
  select.append(empty);
  item.displayed.forEach(choice => {
   const option = document.createElement('option');
   option.value = String(choice.index);option.textContent = choice.t;
   select.append(option);
  });
  select.value = prior?.choices[index] ?? '';
  label.append(description,select);host.append(label);
  return select;
 });
 const check = document.createElement('button');
 check.textContent = 'Comprobar emparejamiento';
 if (mode === 'practice') host.append(check);
 function saveMatching(checked) {
  const choices = selects.map(select => select.value);
  const used = new Set(choices.filter(Boolean));
  answered = used.size > 0;
  check.disabled = used.size !== selects.length;
  const ok = item.prompts.every((prompt, index) => choices[index] === String(prompt.answer));
  const summary = choices.map((choice, index) => (index + 1) + '. ' + (choice === '' ? 'En blanco' : item.o[Number(choice)].t)).join(' · ');
  marks[index] = answered ? {kind:'matching',choices,ok,t:summary,checked} : null;
  recount();
  if (answered) next.textContent = at + 1 === round.length ? (mode === 'exam' ? 'Entregar examen' : 'Ver resultado') : 'Siguiente pregunta';
  else next.textContent = at + 1 === round.length ? (mode === 'exam' ? 'Entregar sin responder' : 'Ver resultado sin responder') : 'Siguiente sin responder';
  feedback.hidden = !checked;
  if (checked) {
   feedback.className = 'question-feedback ' + (ok ? 'good' : 'bad');
   feedback.textContent = (ok ? '¡Correcto! ' : 'Solución. ') + matchingSolution(item);
  }
  saveProgress();
 }
 selects.forEach(select => { select.onchange = () => saveMatching(false); });
 check.onclick = () => { saveMatching(true); remember([[item,marks[index]]]); };
 saveMatching(Boolean(prior?.checked));
}
function renderQuestionText(item, $) {
 const heading = $('question');
 const body = $('questionBody');
 body.replaceChildren();
 body.hidden = item.kind !== 'written';
 if (body.hidden) {
  heading.textContent = item.q;
  return;
 }

 const lines = item.q.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
 let title = 'Pregunta de desarrollo';
 if (/^Caso de Negocio\b/i.test(lines[0] || '')) {
  const opening = lines.findIndex(line => /^(?:Una|Un|La|El)\s/.test(line));
  if (opening > 0) title = lines.splice(0, opening).join(' ');
 } else if (lines.length > 1 && lines[0].length <= 72 && !/[?.:]$/.test(lines[0]) && !/^[¿¡]/.test(lines[0])) {
  title = lines.shift();
 }
 heading.textContent = title;

 function appendText(tag, text, className) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  body.append(element);
  return element;
 }
 let paragraph = [];
 let list = null;
 const flush = () => {
  if (paragraph.length) appendText('p', paragraph.join(' '));
  paragraph = [];
 };
 for (const line of lines) {
  const label = /^(Pregunta|Sugerencia|Ayuda):\s*(.*)$/i.exec(line);
  if (label) {
   flush();
   appendText('h3',label[1]);
   if (label[2]) paragraph.push(label[2]);
   if (/^Sugerencia$/i.test(label[1])) list = document.createElement('ul');
  } else if (list && /^¿/.test(line) && /\?$/.test(line)) {
   flush();
   const item = document.createElement('li');
   item.textContent = line;
   list.append(item);
  } else {
   if (/^(Para ello|Actualmente|La empresa|Suponga|No se evalúa)\b/i.test(line)) flush();
   paragraph.push(line);
  }
 }
 flush();
 if (list) body.append(list);
}
function renderCard(index, $){
 const item = round[index];
 renderQuestionText(item, $);$('options').replaceChildren();$('feedback').hidden=$('next').hidden=true;
 $('next').hidden=false;
 $('next').textContent=index+1===round.length?(mode==='exam'?'Entregar sin responder':'Ver resultado sin responder'):'Siguiente sin responder';
 const displayed=item.displayed||options(item.o);
 $('previous').hidden=false;$('previous').disabled=at===0;
 if(item.kind==='matching'){showMatching(item,index,$);return}
 if(item.kind==='written'||item.kind==='multi'){showSpecial(item,index,$);return}
 const prior=marks[index];
 $('blank').hidden=mode!=='exam'||!prior;
 $('blank').onclick=()=>{marks[index]=null;recount();renderCard(index,$);refreshQuestionProgress()};
 function lockExam(selected){
  $('progress').value=index+1;
  $('blank').hidden=false;
  [...$('options').children].forEach((el,j)=>{
   el.setAttribute('aria-pressed',String(j===selected));
   el.style.outline=j===selected?'2px solid #1748c6':'';
  });
  $('next').textContent=index+1===round.length?'Entregar examen':'Siguiente pregunta';$('next').hidden=false;
 }
 function reveal(op, selected){
  [...$('options').children].forEach((el,j)=>{el.classList.toggle('right',displayed[j].ok);el.classList.toggle('wrong',!displayed[j].ok&&j===selected);el.setAttribute('aria-pressed',String(j===selected))});
  const correct=displayed.findIndex(x=>x.ok), f=$('feedback');f.className='question-feedback '+(op.ok?'good':'bad');f.hidden=false;
  f.textContent=(op.ok?'¡Correcto! ':'Incorrecto. ')+String.fromCharCode(65+correct)+') '+displayed[correct].t;
  if(item.note){const note=document.createElement('div');note.className='small';note.textContent='Nota del PDF (letras originales). '+item.note;f.append(note)}
  $('next').textContent=index+1===round.length?'Ver resultado':'Siguiente pregunta';$('next').hidden=false;
 }
 displayed.forEach((op,i)=>{
  const b=document.createElement('button');b.className='option';const letter=document.createElement('span');letter.className='letter';letter.textContent=String.fromCharCode(65+i);
  const label=document.createElement('span');label.textContent=op.t;b.append(letter,label);$('options').append(b);
  b.onclick=()=>{
   marks[index]=op;recount();

   if(mode==='exam'){
    marks[index]=op;lockExam(i);saveProgress();return;
   }
   $('score').textContent=hits+' aciertos';$('progress').value=index+1;
   marks[index]=op;remember([[item,op]]);saveProgress();reveal(op,i);
  };
 });
 if(prior){if(mode==='exam')lockExam(displayed.indexOf(prior));else reveal(prior,displayed.indexOf(prior));}
 saveProgress();

}

const pageCardPrefixes = ['secondary','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];
const pageSizes = [1,2,5,10];
const pageSizeKey = baseKey + ':page-size';
const pageSizeControl = $('pageSize');
const savedPageSize = readStored(pageSizeKey,5);
let questionsPerPage = pageSizes.includes(savedPageSize) ? savedPageSize : 5;
pageSizeControl.value = String(questionsPerPage);
pageSizeControl.onchange = () => {
 const chosen = Number(pageSizeControl.value);
 if (!pageSizes.includes(chosen)) return;
 questionsPerPage = chosen;
 try { localStorage.setItem(pageSizeKey,JSON.stringify(chosen)); }
 catch { $('storage').hidden = false; }
 if (at < round.length) {
  showQuestion();
  pageSizeControl.focus();
 }
};
const cardControls = new Set(['question','questionBody','options','feedback','blank','next']);
function refreshQuestionProgress() {
 $('progress').value = marks.filter(Boolean).length;
 $('score').textContent = mode === 'exam' ? 'Modo examen' : round.every(q => q.kind === 'written') ? 'Desarrollo' : hits + ' aciertos';
}
function showQuestion() {
 const page = Math.floor(at / questionsPerPage);
 const first = page * questionsPerPage;
 const last = Math.ceil(round.length / questionsPerPage) - 1;
 $('count').textContent = 'Pregunta ' + (at + 1) + ' de ' + round.length;
 const pageText = 'Página ' + (page + 1) + ' de ' + (last + 1);
 for (const suffix of ['', 'Bottom']) {
  $('pageLabel' + suffix).textContent = pageText;
  $('firstPage' + suffix).disabled = $('previousPage' + suffix).disabled = page === 0;
  $('lastPage' + suffix).disabled = $('nextPage' + suffix).disabled = page === last;
 }
 $('finishRound').hidden = page !== last;
 $('finishRound').textContent = mode === 'exam' ? 'Entregar examen' : 'Ver resultado';
 $('previous').disabled=at===0;
 $('progress').max=round.length;
 const indices = [];
 for (let index = first; index < Math.min(first + questionsPerPage, round.length); index++) {
  if (index !== at) indices.push(index);
 }
 $('primaryQuestion').style.order = String(at - first);
 $('primaryNumber').textContent = 'Pregunta ' + (at + 1);
 pageCardPrefixes.forEach((prefix, slot) => {
  const index = indices[slot];
  const card = $(prefix + 'Question');
  card.hidden = index === undefined;
  if (card.hidden) return;
  card.style.order = String(index - first);
  $(prefix + 'Number').textContent = 'Pregunta ' + (index + 1);
  renderCard(index, id => cardControls.has(id) ? $(prefix + '-' + id) : $(id));
 });
 renderCard(at,$);
 refreshQuestionProgress();
 saveProgress();
 $('question').focus();
}
function goToQuestion(index) {
 if (index < 0 || index >= round.length) return;
 if (mode === 'practice' && ['multi','matching'].includes(round[at].kind)) remember([[round[at], marks[at]]]);
 at = index;
 showQuestion();
}
function submitRound(){
 marks = round.map((question,index) => marks[index] ?? null);
 if (mode === 'practice') remember(round.map((question,index) => [question,marks[index]]));
 recount();
 finish();
}
$('previous').onclick=()=>goToQuestion(at - 1);
$('next').onclick=()=>{if(at + 1 < round.length) goToQuestion(at + 1);else submitRound()};
for (const suffix of ['', 'Bottom']) {
 $('firstPage' + suffix).onclick = () => goToQuestion(0);
 $('previousPage' + suffix).onclick = () => goToQuestion((Math.floor(at/questionsPerPage)-1)*questionsPerPage);
 $('nextPage' + suffix).onclick = () => goToQuestion((Math.floor(at/questionsPerPage)+1)*questionsPerPage);
 $('lastPage' + suffix).onclick = () => goToQuestion(Math.floor((round.length-1)/questionsPerPage)*questionsPerPage);
}
$('finishRound').onclick=submitRound;
function resetQuestionSearch(){
 $('searchQuestion').value='';$('questionMatches').replaceChildren();
}
const searchText = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
$('searchQuestion').oninput = () => {
 const query = searchText($('searchQuestion').value);
 const results = $('questionMatches');
 results.replaceChildren();
 if (!query) return;
 const found = round.flatMap((question,index) => {
  const searchable = [question.q,...question.o.map(option=>option.t),...(question.prompts||[]).map(prompt=>prompt.text)].join(' ');
  return String(index+1)===query || searchText(searchable).includes(query) ? [{question,index}] : [];
 });
 if (!found.length) {results.textContent = 'No se encontraron preguntas.';return}
 for (const {question,index} of found.slice(0,20)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = (index+1) + '. ' + question.q.replace(/\s+/g,' ').slice(0,115);
  button.onclick = () => { $('searchQuestion').value='';results.replaceChildren();goToQuestion(index); };
  results.append(button);
 }
 if (found.length>20) {
  const hint=document.createElement('p');hint.textContent='Mostrando 20 de '+found.length+' resultados. Afina la búsqueda para ver más.';results.append(hint);
 }
};
$('exam').onclick=$('newExam').onclick=()=>startExam(false);
$('repeatExam').onclick=()=>startExam(true);
$('start').onclick=()=>full(false);
$('startRandom').onclick=()=>full(true);
$('again').onclick=()=>full(studyRandom);
$('retry').onclick=()=>begin(wrong,wrong.length,studyRandom);
$('resumePractice').onclick=()=>resume('practice');
$('resumeExam').onclick=()=>resume('exam');
$('studyMistakes').onclick=()=>begin(pendingMistakes());
$('studyDevelopment').onclick=()=>begin(questionsFrom('studySource').filter(question=>question.kind==='written'));
$('back').onclick=()=>{screen('setup');update();$('start').focus()};
$('leave').onclick=()=>{if(confirm('¿Volver al banco? Podrás retomar la sesión desde donde la dejes.'))$('back').click()};
$('clear').onclick=()=>{
 if (busy || !confirm('¿Vaciar el banco, el historial, los fallos y las sesiones pendientes de esta asignatura?')) return;
 clearSubjectData(true);
};
$('clearHistory').onclick=()=>{
 if(!confirm('¿Vaciar el historial de exámenes? El banco de preguntas se conservará.'))return;
 try{localStorage.removeItem(historyKey)}catch{alert('No se pudo vaciar el historial guardado.');return}
 history=[];renderHistory();
};
function clearSubjectData(includeBank) {
 const keys = [historyKey, mistakeKey, mistakeKey + '-cumulative', progressKey];
 if (includeBank) keys.push(key);
 try {
  for (const storageKey of keys) localStorage.removeItem(storageKey);
 } catch {
  alert('No se pudo borrar el contenido guardado.');
  return false;
 }
 if (includeBank) {
  bank = [];
  clearImportResults();
 }
 history = []; mistakes = new Set(); saved = {};
 resetAttempt();
 renderSubjects();
 renderHistory();
 update();
 return true;
}
$('clearProgress').onclick=()=>{
 if (!confirm('¿Borrar todos los exámenes guardados, los fallos y las sesiones pendientes de esta asignatura? El banco se conservará.')) return;
 clearSubjectData(false);
};
function clearImportResults() {
 $('results').replaceChildren();
 $('details').hidden = true;
 $('details').open = false;
}
function renderSubjects() {
 const select = $('subject');
 select.replaceChildren();
 const available = subjects.filter(subject => subject.id !== 'default' || hasGeneralData());
 if (!hasSelectedSubject()) {
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Selecciona o crea una asignatura';
  placeholder.disabled = true;
  select.append(placeholder);
 }
 for (const subject of available) {
  const option = document.createElement('option');
  option.value = subject.id;
  option.textContent = subject.name;
  select.append(option);
 }
 select.value = hasSelectedSubject() ? activeSubject : '';
}
function switchSubject(id) {
 if (busy) return;
 try { localStorage.setItem(activeSubjectKey, JSON.stringify(id)); }
 catch { alert('No se pudo guardar la asignatura seleccionada.'); renderSubjects(); return; }
 $('storage').hidden = true;
 loadSubject(id);
 clearImportResults();
 $('studySource').value = 'all';
 $('examSource').value = 'all';
 for (const input of [$('examTestCount'), $('examWrittenCount')]) {
  if (input.dataset) delete input.dataset.edited;
 }
 $('history').open = false;
 renderSubjects();
 renderHistory();
 update();
}
$('subject').onchange = () => switchSubject($('subject').value);
$('deleteSubject').onclick = () => {
 if (busy || !hasSelectedSubject()) return;
 const subject = subjects.find(entry => entry.id === activeSubject);
 if (!confirm('¿Eliminar «' + subject.name + '» y todas sus preguntas, exámenes, fallos y sesiones pendientes? Esta acción es permanente.')) return;
 if (!clearSubjectData(true)) return;
 if (subject.id !== 'default') {
  const remaining = subjects.filter(entry => entry.id !== subject.id);
  try { localStorage.setItem(subjectsKey, JSON.stringify(remaining.slice(1))); }
  catch { alert('Se vació el banco, pero no se pudo quitar la asignatura del selector.'); return; }
  subjects = remaining;
 }
 switchSubject(hasGeneralData() ? 'default' : (subjects[1]?.id ?? 'default'));
};
$('newSubject').onclick = () => {
 if (busy) return;
 const name = prompt('Nombre de la nueva asignatura', '')?.trim();
 if (!name) return;
 if (subjects.some(subject => subject.name.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'))) {
  alert('Ya existe una asignatura con ese nombre.');
  return;
 }
 const id = String(1 + Math.max(0, ...subjects.slice(1).map(subject => Number(subject.id))));
 const subject = {id, name};
 try { localStorage.setItem(subjectsKey, JSON.stringify([...subjects.slice(1), subject])); }
 catch { alert('No se pudo guardar la asignatura.'); return; }
 subjects.push(subject);
 switchSubject(id);
};
$('pick').onclick=()=>$('files').click();
$('files').onchange=e=>{const files=[...e.target.files];e.target.value='';ingest(files)};
for(const event of ['dragenter','dragover','dragleave','drop'])$('drop').addEventListener(event,e=>{e.preventDefault();$('drop').classList.toggle('active',event==='dragenter'||event==='dragover');if(event==='drop')ingest([...e.dataTransfer.files])});
$('studySource').onchange=syncStudy;
$('examSource').onchange=syncExam;
for(const id of ['examTestCount','examWrittenCount'])$(id).oninput=()=>{$(id).dataset.edited='1';updateExamHint()};
loadSubject(readStored(activeSubjectKey, 'default'));
if (!hasSelectedSubject() && subjects.length > 1) loadSubject(subjects[1].id);
renderSubjects();
update();
renderHistory();
