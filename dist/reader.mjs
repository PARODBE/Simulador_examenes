import {getDocument,GlobalWorkerOptions} from './pdf.min.mjs';
GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href;
export async function readPdf(data){
 const loading=getDocument({data:new Uint8Array(data),useSystemFonts:true,isEvalSupported:false});
 try{
  const pdf=await loading.promise, pages=[];
  for(let i=1;i<=pdf.numPages;i++){
   const page=await pdf.getPage(i), {items}=await page.getTextContent();
   let lines=[], line='', last=null;
   for(const item of items){
    if(!('str' in item))continue;
    const [, , , , x,y]=item.transform;
    if(last && (Math.abs(last.y-y)>2.5 || x<last.x-2 || x-last.end>Math.max(14,item.height*2))) {
     if(line.trim())lines.push(line);line='';last=null;
    }
    if(item.str){
     if(last && x-last.end>1.5 && !line.endsWith(' '))line+=' ';
     line+=item.str;
    }
    last={x,y,end:x+item.width};
    if(item.hasEOL){if(line.trim())lines.push(line);line='';last=null}
   }
   if(line.trim())lines.push(line);
   pages.push(lines.join('\n'));page.cleanup();
  }
  return pages.join('\n\f\n');
 } finally {await loading.destroy()}
}
