/** Shared between server and client code. */
export const LANG_COOKIE = 'garago_lang';
export const TOKEN_KEY = 'garago_token';
/** sessionStorage key holding the Telegram Mini App initData captured at launch. */
export const TG_INIT_KEY = 'garago_tg_init';

/**
 * Runs before React: remembers the Telegram Mini App launch data (it is only in the first URL's hash)
 * and marks <html data-tg="1"> so the site header and footer are hidden without a flash.
 * Mirrors the decoding of telegram-web-app.js ("+" means a space).
 */
export const TELEGRAM_BOOT_SCRIPT = `(function(){try{var s=window.sessionStorage;var m=/[#&]tgWebAppData=([^&]*)/.exec(location.hash||'');if(m){s.setItem('${TG_INIT_KEY}',decodeURIComponent(m[1].replace(/\\+/g,'%20')));}if(s.getItem('${TG_INIT_KEY}')){document.documentElement.setAttribute('data-tg','1');}}catch(e){}})();`;
