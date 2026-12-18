// What kind of device a quizmaster logs in with: as far as the browser tells us.
// No IP address or location. iPhones only say "iPhone", and a pc never tells its brand or name.

const SAMSUNG_S = { 0: 'S22', 1: 'S23', 2: 'S24', 3: 'S25', 4: 'S26' };
function friendlyModel(code) {
  if (!code) return '';
  let m;
  if ((m = /^SM-S9(\d)/.exec(code)) && SAMSUNG_S[m[1]]) return `Samsung Galaxy ${SAMSUNG_S[m[1]]}${/^SM-S9\d8/.test(code) ? ' Ultra' : ''} (${code})`;
  if ((m = /^SM-G99/.exec(code))) return `Samsung Galaxy S21 (${code})`;
  if ((m = /^SM-G98/.exec(code))) return `Samsung Galaxy S20 (${code})`;
  if ((m = /^SM-A(\d)(\d)\d/.exec(code))) return `Samsung Galaxy A${m[1]}${m[2]} (${code})`;
  if ((m = /^SM-F9\d/.exec(code))) return `Samsung Galaxy Z Fold (${code})`;
  if ((m = /^SM-F7\d/.exec(code))) return `Samsung Galaxy Z Flip (${code})`;
  if ((m = /^SM-[XT]\d/.exec(code))) return `Samsung Galaxy Tab (${code})`;
  if (/^SM-/.test(code)) return `Samsung (${code})`;
  return code; // e.g. "Pixel 8", "moto g54"
}

export async function deviceInfo() {
  const ua = navigator.userAgent || '';
  const d = navigator.userAgentData;
  let hi = {};
  try { if (d && d.getHighEntropyValues) hi = await d.getHighEntropyValues(['platformVersion', 'model', 'fullVersionList']); } catch { /* not allowed */ }
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1; // iPad in desktop mode
  // operating system
  let os = 'Onbekend';
  if (/Windows/.test(ua)) {
    os = hi.platformVersion ? (parseInt(hi.platformVersion, 10) >= 13 ? 'Windows 11' : 'Windows 10') : 'Windows';
  } else if (/Android/.test(ua)) {
    const v = hi.platformVersion ? hi.platformVersion.split('.')[0] : (ua.match(/Android (\d+)/) || [])[1];
    os = 'Android' + (v ? ' ' + v : '');
  } else if (/iPhone|iPad|iPod/.test(ua) || touchMac) {
    const v = (ua.match(/OS (\d+)_/) || ua.match(/Version\/(\d+)/) || [])[1];
    os = (/iPad/.test(ua) || touchMac ? 'iPadOS' : 'iOS') + (v ? ' ' + v : '');
  } else if (/Macintosh/.test(ua)) os = 'macOS';
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Linux/.test(ua)) os = 'Linux';
  // browser
  const tests = [['Edge', /Edg(?:A|iOS)?\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]];
  let br = 'Onbekend';
  for (const [name, re] of tests) { const m = re.exec(ua); if (m) { br = `${name} ${m[1]}`; break; } }
  // kind of device and model
  let type = 'pc';
  if (/iPhone|iPod/.test(ua) || (/Android/.test(ua) && /Mobile/.test(ua))) type = 'phone';
  else if (/iPad/.test(ua) || touchMac || /Android/.test(ua)) type = 'tablet';
  let model = '';
  if (/iPhone/.test(ua)) model = 'iPhone';
  else if (/iPad/.test(ua) || touchMac) model = 'iPad';
  else if (/Android/.test(ua)) {
    const code = hi.model || ((ua.match(/Android [^;)]*; ([^;)]+?)(?: Build|\))/) || [])[1] || '');
    model = friendlyModel(code === 'K' ? '' : code.trim());
  }
  const scr = `${screen.width}×${screen.height}`;
  return { type, os, br, model, scr };
}

export const TYPE_ICON = { phone: '📱', tablet: '📱', pc: '💻' };
export const TYPE_NAME = { phone: 'Telefoon', tablet: 'Tablet', pc: 'Computer' };
export const deviceLabel = v => [v.model || TYPE_NAME[v.type] || '', v.os].filter(Boolean).join(' · ');
