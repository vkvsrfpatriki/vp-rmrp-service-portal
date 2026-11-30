import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const portal = new URL('./vp-exam/', root);
const forms = new URL('./vp_raport_offline/', root);
const output = new URL('./dist/copy/', root);
const blanki = new URL('./blanki/', output);
const configuredApi = (process.env.VP_API_BASE || '').trim();
let apiBase = '';
if (configuredApi) {
  const url = new URL(configuredApi);
  if (url.protocol !== 'https:' || url.href !== url.origin + '/' ||
      url.hostname === 'vp-exam-api.reflektpro8.workers.dev') {
    throw new Error('VP_API_BASE должен содержать HTTPS-адрес отдельного сервера ВП без пути.');
  }
  apiBase = url.origin;
}
const apiExpression = JSON.stringify(apiBase);

await mkdir(blanki, { recursive:true });
for (const entry of await readdir(portal, { withFileTypes:true })) {
  if (entry.name === 'assets' || entry.name === 'report' || (entry.isFile() && /\.(html|css|js|json)$/.test(entry.name))) {
    await cp(new URL(entry.name,portal),new URL(entry.name,output),{recursive:true});
  }
}
for (const entry of await readdir(forms, { withFileTypes:true })) {
  if (['assets','fonts','vendor'].includes(entry.name) || (entry.isFile() && /\.(html|css|js|svg|png|webp)$/.test(entry.name))) {
    await cp(new URL(entry.name,forms),new URL(entry.name,blanki),{recursive:true});
  }
}

const replace = async (name, transform, base=output) => {
  const path=new URL(name,base);
  await writeFile(path,transform(await readFile(path,'utf8')));
};
const sharedToken = 'vp_rmrp_portal_token';
const revision = process.env.GITHUB_SHA?.slice(0, 12) || (apiBase ? 'online' : 'offline');
const versionScripts = (html) => html.replace(/(src="(?:config|app|eco)\.js)(?:\?[^"]*)?"/g, '$1?v=' + revision + '"');
await replace('index.html',text=>versionScripts(text).replace('href="https://reflektpro.github.io/vp-raport-offline/" target="_blank" rel="noopener noreferrer"','href="blanki/"'));
await replace('app.js',text=>text.replaceAll('vpexam_token',sharedToken));
await replace('eco.js',text=>text.replaceAll('vpexam_token',sharedToken)
  .replace('на сайте (https://reflektpro.github.io/vp-raport-offline/)','в портале ВП'),blanki);

await writeFile(new URL('config.js',output),`window.VP_CONFIG = {
  API_BASE: ${apiExpression},
  REPORTS_URL: new URL('blanki/otchet.html', location.href).href,
  HEARTBEAT_SEC: 15,
  PAUSE_ON_HIDDEN: true
};
`);

await replace('config.js',text=>{
  const documentConfig=text.slice(text.indexOf('window.VP_CONFIG ='));
  if (!documentConfig.startsWith('window.VP_CONFIG =')) throw new Error('Не найдена конфигурация бланков.');
  return `window.VP_ECO_CONFIG = {
  API_BASE: ${apiExpression},
  EXAM_URL: new URL('../', location.href).href,
  REPORTS_URL: 'otchet.html'
};
` + documentConfig;
},blanki);
await replace('app.js', text => text
  .replace("  const qs = new URLSearchParams(location.search);", "  if (!CFG.API_BASE) { window.addEventListener('hashchange', () => render()); render(); return; }\n  const qs = new URLSearchParams(location.search);")
  .replace("  let msg = '';", "  if (!CFG.API_BASE) {\n    setView('<section class=\"stage login\"><p class=\"kicker\">Главное управление Военной полиции</p><h1>ГУ ВП — портал</h1><p class=\"lead\">На GitHub Pages доступны бланки документов и справочник повышения.</p><div class=\"acts\"><a class=\"act\" href=\"blanki/\">Открыть бланки</a><a class=\"act\" href=\"../#/promo\">Нормы повышения</a></div><p class=\"login-note\">Вход через Discord, отправка отчётов и экзамены требуют подключения сервера.</p></section>');\n    return;\n  }\n  let msg = '';")
);
for (const name of await readdir(blanki)) {
  if (name.endsWith('.html')) await replace(name,versionScripts,blanki);
}
await replace('eco.js', text => text
  .replace('const online = /^https?:$/.test(location.protocol);','const online = Boolean(E.API_BASE) && /^https?:$/.test(location.protocol);')
  .replace('    const h = {}; const t = token();','    if (!online) throw Object.assign(new Error("В этой версии доступно заполнение и скачивание бланков."), { network: true });\n    const h = {}; const t = token();')
  .replace('Вход и отправка работают только в портале ВП, не из файла на диске.','В этой версии доступно заполнение и скачивание бланков.')
  .replace('class="eco-df">${me ?','class="eco-df">${!online ? "" : me ?')
  .replace(': `<button type="button" class="eco-in">Войти через Discord</button>`;', ': online ? `<button type="button" class="eco-in">Войти через Discord</button>` : "";')
  .replace('if (code) {','if (code && online) {'), blanki);
await writeFile(new URL('.nojekyll',output),'');
