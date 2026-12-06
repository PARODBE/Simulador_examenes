import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import './dist/quiz.js';
import {readPdf} from './dist/reader.mjs';
for(const [file,count,written] of [
 ['Ejemplo_Ciencia_de_Datos_Tipo_Test.pdf',11,0],
 ['Ejemplo_Ciencia_de_Datos_Desarrollo.pdf',3,3],
 ['Examen_tipo_Ciencia_de_Datos.pdf',14,3]
]){
 const raw=await readPdf(await fs.readFile(new URL('./dist/'+file,import.meta.url)));
 const result=Quiz.parse(raw);
 assert.equal(result.questions.length,count,file);
 assert.equal(result.questions.filter(q=>q.kind==='written').length,written,file);
 assert.equal(result.skipped,0,file);
 console.log(file+': '+count+' preguntas verificadas');
}
