import './performance-diagnostics';
import { bootError, bootMessage, startBootScreen } from './boot-screen';
import { chooseLanguage, hasLanguageChoice, setLanguage, currentLanguage, t } from './i18n';
import './language-choice.css';
import { initializeGameClock } from './clock-start';
// Keep startup failures visible even if importing Phaser/the game fails.
startBootScreen();
let loaded = false;
function startupError(text: string) {
  bootError(text);
}
async function launch(){
  if(!hasLanguageChoice())await chooseLanguage();
  else setLanguage(currentLanguage());
  bootMessage(t('تحميل محرك اللعبة…'));
  const waiting=window.setTimeout(()=>{
    if(!loaded)startupError(t('تأخر تحميل محرك اللعبة. تحقق من اتصال المعاينة ثم أعد المحاولة؛ لن يُحذف حفظك.'));
  },45000);
  try{await initializeGameClock();await import('./main');loaded=true;clearTimeout(waiting);}
  catch(reason){
    clearTimeout(waiting);console.error('Game startup failed',reason);
    startupError(t('تعذر تشغيل اللعبة. ')+(reason instanceof Error?t(reason.message):String(reason)));
  }
}
void launch();
