// The Google / Microsoft storage sign-in finish page's script (google-connected.html).
(function () {
  try {
    var look = localStorage.getItem('kalvoe.appearance');
    if (look === 'light' || (look === 'system' && !matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.setAttribute('data-theme', 'light');
  } catch (e) { /* stays dark */ }
  var CLAIM_KEY = 'survey-sheet-sync-claim';
  var RESULT_KEY = 'survey-sheet-sync-claim-result';
  var params = new URLSearchParams(location.search);
  var provider = params.get('provider') === 'msgraph' ? 'msgraph' : 'google';
  var company = provider === 'google' ? 'Google' : 'Microsoft';
  var result = params.get('result') || 'connected';
  var code = (new URLSearchParams(location.hash.replace(/^#/, ''))).get('code') || '';
  if (result === 'finish' && !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) result = 'failed';
  // Plot's desktop app opens this page in the person's own browser and waits
  // at an address on this computer (desktop/browserSignIn.cjs). It gets the code,
  // or the refusal, and sends a refusal back here (&told=1) to be explained.
  var back = params.get('app') === 'desktop' && !params.has('told') && /^(\d{4,5})-([a-f0-9]{24})$/.exec(params.get('back') || '');
  if (back) {
    location.replace('http://127.0.0.1:' + back[1] + '/' + back[2] + '?provider=' + provider + '&result=' + encodeURIComponent(result)
      + (result === 'finish' ? '&code=' + encodeURIComponent(code) : '&next=' + encodeURIComponent(location.origin + location.pathname + location.search + '&told=1')));
    return;
  }
  var $ = function (id) { return document.getElementById(id); };
  function say(title, text, state) {
    $('title').textContent = title;
    $('text').textContent = text;
    $('box').className = state || '';
  }
  var copy = {
    connected: [company + ' is connected', 'You can close this tab and go back to Plot.', 'ok'],
    cancelled: [company + ' was not connected', 'You stopped before saying yes. Close this tab and try again.', 'bad'],
    no_access: [company + ' was not connected', 'Plot needs permission to open your files and stay signed in. If your company blocks new apps, ask your IT team to allow it.', 'bad'],
    expired: ['That link ran out', 'Close this tab and press Connect ' + company + ' again.', 'bad'],
    not_configured: ['Not set up yet', company + ' is not set up on this server yet.', 'bad'],
    personal: ['That is a personal account', 'Use the work or school Microsoft account your company gives you.', 'bad'],
    failed: ['Something went wrong', company + ' did not finish connecting. Close this tab and try again.', 'bad']
  };
  if (result !== 'finish') {
    if (provider === 'google' && result !== 'connected') {
      try { localStorage.setItem(RESULT_KEY, JSON.stringify({ provider: provider, cancelled: true, result: copy[result] ? result : 'failed', at: Date.now() })); } catch (e) { /* storage off */ }
    }
    var c = copy[result] || copy.failed;
    say(c[0], c[1], c[2]);
    if (result === 'connected') setTimeout(function () { try { window.close(); } catch (e) { /* stays open */ } }, 1500);
    return;
  }
  try { localStorage.setItem(CLAIM_KEY, JSON.stringify({ provider: provider, code: code, at: Date.now() })); } catch (e) { /* the code is shown below */ }
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* stays */ }
  var GOOD_FOR_MS = 10 * 60 * 1000;
  var loadedAt = Date.now();
  var until = '';
  try { until = new Date(loadedAt + GOOD_FOR_MS).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { until = ''; }
  $('code').textContent = code;
  $('codeHow').textContent = provider === 'msgraph'
    ? 'Started in another browser or on another device? There, in Plot, press “Enter its code” where it asks you to connect Microsoft, and type this code.'
    : 'Go back to the Plot tab where you pressed Connect Google Drive.';
  $('codeUntil').textContent = until ? 'The code works until ' + until + '.' : 'The code works for 10 minutes.';
  try { localStorage.removeItem(RESULT_KEY); } catch (e) { /* an older ending stays unread */ }
  say('Finishing up', 'Connecting ' + company + ' to Plot…', 'working');
  var settled = false;
  var refused = false;
  var waited = false;
  var timer = 0;
  function claimResult() {
    try {
      var r = JSON.parse(localStorage.getItem(RESULT_KEY) || 'null');
      return r && r.provider === provider && r.at >= loadedAt - 1000 ? r : null;
    } catch (e) { return null; }
  }
  function done() {
    if (settled) return;
    settled = true;
    clearInterval(timer);
    $('codeBox').hidden = true;
    say(company + ' is connected', 'You can close this tab and go back to Plot.', 'ok');
    setTimeout(function () { try { window.close(); } catch (e) { /* stays open */ } }, 1500);
  }
  // Plot in this browser could not use the code: it is signed in to a
  // different account than the one that started this. The code still works
  // where the sign-in was started.
  function refuse() {
    if (settled || refused) return;
    refused = true;
    say('Not connected in this browser', 'Plot here is signed in to a different account than the one that started this sign-in.', 'bad');
    $('codeBox').hidden = false;
  }
  // No page waits for ever: when the code has run out, say so and stop.
  function ranOut() {
    settled = true;
    clearInterval(timer);
    $('codeBox').hidden = true;
    say('This sign-in ran out', 'Go back to Plot and press Connect ' + company + ' again.', 'bad');
  }
  function codeGone() {
    var r = claimResult();
    if (r && !r.ok) refuse(); else done();
  }
  window.addEventListener('storage', function (event) {
    if (event.key === CLAIM_KEY && !event.newValue) codeGone();
  });
  // Also look now and then, for browsers that skip the event.
  timer = setInterval(function () {
    if (settled) return;
    if (Date.now() - loadedAt > GOOD_FOR_MS) { ranOut(); return; }
    var left = null;
    try { left = localStorage.getItem(CLAIM_KEY); } catch (e) { left = 'unknown'; }
    if (!left) { codeGone(); return; }
    if (!waited && !refused && Date.now() - loadedAt > 20000) {
      waited = true;
      say('Go back to Plot', 'Plot finishes connecting ' + company + ' when you return to the tab where you pressed Connect.', 'working');
      $('codeBox').hidden = false;
    }
  }, 1000);
})();
