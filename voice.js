// Sesle giriş. Tarayıcı destekliyorsa doğrudan dinler; iPhone'da ana ekrandan açılan uygulamalarda
// Apple buna izin vermediği için klavyenin mikrofonu kullanılır.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const iosApp = navigator.standalone === true;
export const canListen = () => Boolean(SR) && !iosApp && !localStorage.getItem('mt-klavye');

let active = null;
export const stop = () => active?.stop();
export const cancel = () => { const r = active; active = null; r?.abort(); };

export function listen({ onText, onEnd, onFail }) {
  cancel();
  const r = new SR();
  let text = '', failed = false;
  Object.assign(r, { lang: 'tr-TR', interimResults: true, continuous: false, maxAlternatives: 1 });
  r.onresult = (e) => { if (active === r) { text = [...e.results].map((x) => x[0].transcript).join(' ').trim(); onText(text); } };
  r.onerror = (e) => {
    if (active !== r) return;
    failed = true;
    if (e.error === 'service-not-allowed' || e.error === 'language-not-supported') localStorage.setItem('mt-klavye', '1');
    onFail({
      'not-allowed': 'Mikrofon izni kapalı. Tarayıcı ayarından izin ver ya da klavyedeki mikrofona dokun.',
      'no-speech': 'Ses duyulmadı. Mikrofona yeniden dokun.',
      network: 'Ses tanıma için internet gerekiyor. Yazarak da girebilirsin.',
      'audio-capture': 'Mikrofon bulunamadı. Yazarak da girebilirsin.',
    }[e.error] ?? 'Bu telefonda klavyedeki mikrofona dokunup konuş.');
  };
  r.onend = () => { if (active !== r) return; active = null; if (!failed) onEnd(text); };
  active = r;
  try { r.start(); } catch { active = null; onFail('Ses tanıma başlamadı. Klavyedeki mikrofonu dene.'); }
}
