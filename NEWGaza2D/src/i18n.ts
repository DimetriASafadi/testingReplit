import english from './translations.en.json';
export type Language='ar'|'en';
const KEY='newgaza2d-language';
let language:Language='ar';
try{if(typeof localStorage!=='undefined'&&localStorage.getItem(KEY)==='en')language='en';}catch{/* The chooser reports blocked storage. */}
export const currentLanguage=()=>language;
export function setLanguage(value:Language):boolean{
  language=value;
  if(typeof document!=='undefined'){
    document.documentElement.lang=value;
    document.documentElement.dir=value==='ar'?'rtl':'ltr';
  }
  try{localStorage.setItem(KEY,value);return true;}catch{return false;}
}
const dictionary:Record<string,string>={...english,
  'دوران مجاني كل 3 ساعات.':'A free spin every 3 hours.',
  'إعلانات الدولاب المتبقية':'Wheel ads remaining',
  'تتجدد كل 24 ساعة':'Renews every 24 hours',
  'انتهت إعلانات الدولاب اليومية؛ يتجدد الدوران المجاني كل 3 ساعات.':'Daily wheel ads are exhausted; free spins still renew every 3 hours.',
  'مكافأة إنجاز المشاريع':'Project completion reward',
  'لوحظ تغيير في ساعة الهاتف. تم تجاهل فرق الوقت غير الموثوق؛ تقدمك محفوظ والعدادات مستمرة.':'A device clock change was detected. The untrusted difference was ignored; your progress is safe and timers keep running.',
  'تم تحديث حفظ الوقت. سيُحتسب الغياب القادم تلقائيًا دون الحاجة لترك اللعبة مفتوحة.':'Time saving was updated. Future time away will count automatically without keeping the game open.',
  'تعذر التحقق من مدة الغياب. استؤنفت العدادات من آخر وقت محفوظ دون حذف تقدمك.':'Your time away could not be verified. Timers resumed from the last saved time without deleting your progress.',
  'اختر أي حي للبداية. يُثبت اختيارك بعد تأكيد مستوى الصعوبة.':'Choose any starting district. Your choice is saved when you confirm its difficulty.',
  'مقفل. أكمل الحي المتاح أولًا لمتابعة مسار الإعمار.':'Locked. Finish the available district to continue reconstruction.',
  'اختر حي البداية بحرية. بعد إنجازه نعود إلى أول حي غير منجز، ثم نكمل الأحياء حسب الترتيب.':'Choose any first district. After finishing it, return to the first unfinished district and continue in order.',
  'اختر مستوى الصعوبة لبدء إعمار الحي':'Choose a difficulty to start rebuilding the district',
  'وحدة حديد':'iron units','وحدة خشب':'wood units','وحدة إسمنت':'cement units','حظ أوفر':'Better luck next time',
  'المتبقي للدخل':'Income countdown','قيد التجهيز':'Preparing',
  'مدد البناء والمشاريع والرصف الأساسية تزيد حسب الصعوبة.':'Base construction, project and paving durations increase with difficulty.',
  'مدد البناء والمشاريع والرصف الجديدة مفعّلة.':'The new construction, project and paving durations are active.',
  'المدة الأساسية 30 دقيقة للمراحل مجتمعة وتزيد حسب الصعوبة.':'The base work duration is 30 minutes across all stages and increases with difficulty.',
  'تكلفة الشارع الكامل':'Full-street cost','تُحسب الأجزاء غير المنجزة فقط بنسبة عددها.':'Only the proportional share of unfinished segments is charged.',
  'الزيتون':'Al-Zeitoun','الشجاعية':'Shujaiya','التفاح':'Al-Tuffah','الدرج':'Al-Daraj',
  'البلدة القديمة':'Old City','الصبرة':'Al-Sabra','تل الهوى':'Tel Al-Hawa','الرمال':'Al-Rimal',
  'النصر':'Al-Nasr','الشيخ رضوان':'Sheikh Radwan','الشاطئ':'Al-Shati','الكرامة':'Al-Karama',
  'من السهل':'of Easy','من الدخل الأساسي.':'of base income.','بمستوى':'difficulty:',
  'مدرسة':'School','مستشفى':'Hospital','مسجد':'Mosque','كنيسة':'Church','بلدية':'Municipality',
  'سارية العلم':'Flag monument','ساكن':'residents','مبنى':'building','نقطة':'points',
  'نقاط خدمات عامة':'Public service points',
  'نقطة خدمات':'service points',
  'الخدمات: 10 نقاط بعد الاكتمال، بحد أقصى 40 نقطة لكل نوع. الهدف 100 نقطة.':'Services: +10 points after completion, capped at 40 per type. Target: 100 points.',
  'الهدف ثابت: 100 نقطة خدمات. كل مبنى خدمة مكتمل يضيف 10 نقاط، بحد أقصى 40 نقطة لكل نوع. نوّع بين 3 أنواع على الأقل؛ لا تُفرض مدرسة أو مستشفى أو دار عبادة بعينها.':'Fixed target: 100 service points. Each completed service building adds 10, capped at 40 per type. Use at least 3 types; no specific school, hospital or place of worship is required.',
  'الخدمات: مدرسة، مستشفى، مسجد، كنيسة، بلدية، محطة مياه، سارية العلم، ومبنيا الأمن ومركز الخدمات من المشاريع. السارية تُحسب مرة واحدة فقط.':'Eligible: schools, hospitals, mosques, churches, municipality, water treatment, the flag monument, plus the security and service-center projects. The flag counts only once.',
  'جميع أهداف الاحتياجات ثابتة؛ لا ترتفع بزيادة عدد السكان أو المباني السكنية.':'All needs have fixed targets; population and housing counts never increase demand.',
  'جوهرة':'gem','جواهر':'gems','عملة':'coins','من':'of','س':'h','د':'m','ث':'s',
  'مواد البناء':'Building materials','غير مطلوبة':'Not required',
  'حراثة وتسوية الأرض':'Tilling and levelling','غرس وزراعة':'Planting','نمو وتجهيز المحصول':'Growing and crop preparation',
};
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// Longest phrases first. Compile once, not once per frame or per UI node.
const phrases=Object.keys(dictionary).sort((a,b)=>b.length-a.length);
const matcher=new RegExp(`(?<![\\u0621-\\u065f\\u066e-\\u06d3])(?:${phrases.map(s=>escape(s).replace(/ /g,'\\s+')).join('|')})(?![\\u0621-\\u065f\\u066e-\\u06d3])`,'gu');
export function t(text:string):string{
  if(language==='ar'||! /[\u0600-\u06ff]/u.test(text))return text;
  return text.replace(matcher,key=>dictionary[key.replace(/\s+/g,' ')]??key).replace(/٪/g,'%').replace(/،/g,',').replace(/؛/g,';').replace(/؟/g,'?');
}
/** Translate only newly prepared UI, never scan the scene/game DOM every frame.
 * Saves, URLs, IDs, input values, scripts, and original logo art remain intact. */
export function localizeTree(root:ParentNode):void{
  if(language!=='en')return;
  const nodes=document.createTreeWalker(root as Node,NodeFilter.SHOW_TEXT);
  for(let node=nodes.nextNode();node;node=nodes.nextNode()){
    const parent=node.parentElement;
    if(parent?.closest('script,style,textarea,[data-no-translate]'))continue;
    node.nodeValue=t(node.nodeValue??'');
  }
  const els=[...(root instanceof Element?[root]:[]),...Array.from(root.querySelectorAll('[aria-label],[aria-valuetext],[title],[alt],[placeholder]'))];
  for(const el of els)for(const name of ['aria-label','aria-valuetext','title','alt','placeholder']){
    const value=el.getAttribute(name);if(value)el.setAttribute(name,t(value));
  }
}
export function hasLanguageChoice():boolean{
  try{return ['ar','en'].includes(localStorage.getItem(KEY)??'');}catch{return false;}
}
export function chooseLanguage():Promise<void>{
  return new Promise(resolve=>{
    const overlay=document.createElement('section');
    overlay.className='language-choice';overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','اللغة / Language');
    overlay.innerHTML='<div class="language-card"><h1 dir="rtl">اختر اللغة</h1><h2 dir="ltr">Choose your language</h2><p dir="rtl">يمكنك اللعب دون اتصال باللغتين</p><p dir="ltr">Both languages work offline</p><div><button type="button" lang="ar" dir="rtl" data-lang="ar">العربية</button><button type="button" lang="en" dir="ltr" data-lang="en">English</button></div><small role="status"></small></div>';
    document.body.append(overlay);
    for(const btn of Array.from(overlay.querySelectorAll<HTMLButtonElement>('button'))){
      btn.onclick=()=>{
        const saved=setLanguage(btn.dataset.lang as Language);
        if(!saved){
          overlay.querySelector('small')!.textContent=language==='en'?'Storage is blocked. This choice applies for this session only.':'التخزين محظور. سيُطبق الاختيار لهذه الجلسة فقط.';
          window.setTimeout(()=>{overlay.remove();resolve();},1800);
        }else{overlay.remove();resolve();}
      };
    }
    overlay.querySelector('button')?.focus();
  });
}
