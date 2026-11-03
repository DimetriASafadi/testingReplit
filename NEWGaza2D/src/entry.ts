import './performance-diagnostics';
import { bootError, bootMessage, startBootScreen } from './boot-screen';
// Keep startup failures visible even if importing Phaser/the game fails.
startBootScreen();
let loaded = false;
function startupError(text: string) {
  bootError(text);
}
bootMessage('تحميل محرك اللعبة…');
const waiting=window.setTimeout(()=>{
  if(!loaded)startupError('تأخر تحميل محرك اللعبة. تحقق من اتصال المعاينة ثم أعد المحاولة؛ لن يُحذف حفظك.');
},45000);
void import('./main').then(()=>{loaded=true;clearTimeout(waiting);}).catch(reason=>{
  clearTimeout(waiting);console.error('Game startup failed',reason);
  startupError('تعذر تشغيل اللعبة. '+(reason instanceof Error?reason.message:String(reason)));
});
