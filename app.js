'use strict';
const message = '我要申請';
const selectedModel = document.querySelector('#chosen');
const notice = document.querySelector('#notice');
const copyButton = document.querySelector('#copy');
const contact = document.querySelector('#contact');
let timeout;

function announce(text) {
  clearTimeout(timeout);
  notice.textContent = text;
  notice.classList.add('visible');
  timeout = setTimeout(() => notice.classList.remove('visible'), 1900);
}

function syncSelection() {
  const value = document.querySelector('input[name="model"]:checked').value;
  selectedModel.textContent = 'iPhone ' + value;
  document.querySelector('#series').textContent = selectedModel.textContent;
  contact.setAttribute('aria-label', '加入 LINE 諮詢 iPhone ' + value);
}
window.addEventListener('pageshow', syncSelection);
document.querySelector('.models').addEventListener('change', syncSelection);

copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(message);
  } catch {
    const scratch = document.createElement('textarea');
    scratch.value = message;
    scratch.readOnly = true;
    scratch.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.append(scratch);
    scratch.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    scratch.remove();
    copyButton.focus({preventScroll:true});
    if (!copied) {
      const dialog = document.querySelector('#manual');
      dialog.showModal();
      dialog.querySelector('input').select();
      return;
    }
  }
  announce('已複製「我要申請」');
});

const faq = document.querySelector('#faq');
document.querySelector('.questions').addEventListener('click', () => {
  if (!faq.querySelector('[open]')) faq.querySelector('details').open = true;
});

// Read the existing deployment config. The anchor still works if tracking is blocked.
const config=window.IPHONE_LOAN_CONFIG||{};
const metaPixelId=String(config.metaPixelId||'').trim();
const metaPixelEnabled=location.protocol==='https:'&&/^\d{5,25}$/.test(metaPixelId);
if(metaPixelEnabled){
  if(!window.fbq){const fbq=window.fbq=function(){fbq.callMethod?fbq.callMethod.apply(fbq,arguments):fbq.queue.push(arguments)};if(!window._fbq)window._fbq=fbq;fbq.push=fbq;fbq.loaded=true;fbq.version='2.0';fbq.queue=[];const script=document.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';document.head.appendChild(script);}
  window.fbq('init',metaPixelId);
  window.fbq('trackSingle',metaPixelId,'PageView');
}
function trackLineContact(){
  if(metaPixelEnabled&&typeof window.fbq==='function'){
    try{window.fbq('trackSingle',metaPixelId,'Contact')}catch(error){/* Tracking must never prevent opening LINE. */}
  }
}
try {
  const url = new URL(config.lineUrl);
  if (url.protocol === 'https:' && ['line.me', 'lin.ee'].includes(url.hostname)) contact.href = url.href;
} catch { /* Keep the static LINE destination. */ }
contact.addEventListener('click', trackLineContact);
