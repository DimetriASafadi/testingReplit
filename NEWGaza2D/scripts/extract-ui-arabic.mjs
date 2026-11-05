// Offline translation coverage inventory; generated output is not shipped.
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve('src'), terms=new Set();
function walk(dir){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const p=path.join(dir,e.name);
    if(e.isDirectory())walk(p);
    else if(e.name.endsWith('.ts')&&!/i18n|translations/.test(e.name)){
      const s=fs.readFileSync(p,'utf8');
      for(const m of s.matchAll(/[\u0600-\u06ff][\u0600-\u06ff\s0-9٪%،؛؟.!…:()\-–+×/]*[\u0600-\u06ff؟!….)]|[\u0600-\u06ff]+/gu)){
        const t=m[0].trim().replace(/\s+/g,' ');
        if(t&&!/^([\u0600-\u06ff])$/.test(t))terms.add(t);
      }
    }
  }
}
walk(root);
const out=path.resolve('../generated-artifacts/ui-arabic.json');
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,JSON.stringify([...terms].sort(),null,2));
console.log(terms.size,out);
