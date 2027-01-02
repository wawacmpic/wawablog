(() => {
  'use strict';
  // Jianxi's first-party SDK, scoped to the public, top-level blog.
  if (location.origin !== 'https://blog.wxl.pw' || self !== top ||
      !window.crypto?.getRandomValues || !window.fetch || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  const site = 'wawacmblog';
  const dest = 'https://analytics.wawacm.com/collect';
  const global = window.WanStats ||= Object.create(null);
  if (Object.hasOwn(global,site) || !/^[a-z0-9][a-z0-9_-]{2,47}$/.test(site)) return;
  const allowed = ['article_open', 'article_end', 'search'];
  const labels = ['google','bing','newsletter','email','organic','social','cpc','wawacm','wechat','qq','weibo','telegram'];
  const sections = ['/', '/archives', '/categories', '/tags', '/about', '/page', '/404'];
  // Project route names are allowlisted in Jianxi. Group later additions under /post.
  const articles = [
    "/post/adminer-ppcf-545x-q33p-pdo-pgsql-nul-libpq-engine-rce",
    "/post/anacron-cve-2026-159651-4096-lock-handshake-revert-residue",
    "/post/announcement-20220127",
    "/post/ash-133554-nil-actor-filtercheck-anonymous-bypass",
    "/post/audio-repair",
    "/post/blksecdiscard-zero-length-pagecache-cve-2026-143665-4kn",
    "/post/blue-screen",
    "/post/bluez-sdp-two-pass-serializer-heap-overflow-cve-2026-159595",
    "/post/cacti-logout-exempt-any-page-anonymous-poller-rce",
    "/post/cacti-nginx-pathinfo-logout-exempt-anonymous-admin",
    "/post/codefever-cve-2026-160227-totp-reset-default-session-key-gateway-token",
    "/post/confusedtcp-cve-2026-157840-ipv6-placeholder-127-0-0-6-forged-icmpv4-rtable",
    "/post/cua-cve-2026-161349-newline-debugfs-quote-oci-ext4-script",
    "/post/cve-2026-157642-ipv6-reasm-transport-header-8byte",
    "/post/cyrus-imap-blobid-guid-stack-overflow",
    "/post/dirty-wrap-cve-2026-145930-ktls-pagecache-4051",
    "/post/disable-updates",
    "/post/facilemanager-cve-2026-159443-6-0-11-add-path-bypass-backtick",
    "/post/forgejo-159194-revision-expression-variants",
    "/post/forgejo-cve-2026-159194-describe-base-prt-secrets",
    "/post/gitea-28-5-0-pull-request-target-describe-base",
    "/post/glibc-cve-2026-136270-output-charset-utf7-nul-format-string-lpe",
    "/post/grafana-cve-2026-142621-groupby-recursive-cte-race",
    "/post/halo2shell-cve-2026-160777-halopsa-slack-import-sqllookup-system",
    "/post/haproxy-h2-nego-ff-pending-rst-stream",
    "/post/haproxy-ocsp-client-cert-heap-overflow-cve-2026-159626",
    "/post/iobit-uninstaller",
    "/post/ja3-drift-ja4-http2-cross-layer-fingerprint",
    "/post/kamailio-imc-inv-callback-256-stack-buffers-cve-2026-159625",
    "/post/kamal-proxy-path-prefix-unnormalized-cve-2026-162296",
    "/post/kestra-1326-management-endpoint-anonymous-worker",
    "/post/kotori-cve-2026-160222-from-eval-400-echo-influxdb-mqtt",
    "/post/maloja-cacheimages-mt19937-session-key-cve-2026-160823",
    "/post/memos-160951-cel-filter-fold-placeholder-shift",
    "/post/meteor-requestlogintokenforuser-selector-expr-oracle",
    "/post/mojo-useragent-null-host-cookie-reuse-160437-160436",
    "/post/n8n-buffer-slab-65600-agentoptions-openssl-dso-25019",
    "/post/nasa-cryptolib-base64-uint16-wrap-memcpy-residual",
    "/post/nemesiis-cve-2026-142748-iis-aspnet-rce",
    "/post/netbird-0760-debug-bundle-etc-shadow",
    "/post/network-repair",
    "/post/nginx-tls13-keepalive-saved-write-handler-cve-2026-141128",
    "/post/nginx-ui-debug-request-replay-api-read-token",
    "/post/node-forge-161164-misplaced-base64-equals-ca-true",
    "/post/nodejs-26-jsonparse-cve-2026-143945-handle-scope-uaf",
    "/post/opendcim-ldap-debug-password-default-2602",
    "/post/opendcim-template-import-data-uri-extension-php-write",
    "/post/openpanel-js-template-sandbox-4th-escape",
    "/post/openssl-ccm-aad-split-nonce-truncation-3510",
    "/post/openwrt-uhttpd-ubus-list-null-cookie-19-round-chain",
    "/post/pacemaker-redis-ra-cve-2026-162399-info-newline-bash-arithmetic-root",
    "/post/parse-server-beforefind-postgres-ne-null-skip",
    "/post/pendlock-approval-gate-env-keying",
    "/post/projectdiscovery-ci-xargs-pathspec-filename-split",
    "/post/proxmox-console-spiceterm-int-wrap-cve-2026-157312-asan",
    "/post/ravada-login-openid-forged-headers-language-eval-rce",
    "/post/rdiffweb-160913-fstat-symlink-cross-user-backup",
    "/post/reinstall-system",
    "/post/repair-system",
    "/post/samba-cve-2026-125632-svcctl-heap-lab",
    "/post/samba-svcctl-cve-2026-125632-ntowf-priming",
    "/post/smb3-aes128-gmac-nonce-reuse-cve-2026-126983",
    "/post/strapi-dragdrop-sort-index-admin-reset-token",
    "/post/testlink-160967-installnewdb-password-php-injection",
    "/post/use-after-rebirth-cve-2026-143204-143466-socket-uapi-probe",
    "/post/vim-160591-modeline-keycode-let-sandbox-bypass",
    "/post/vps-routes",
    "/post/win10-advanced-reset",
    "/post/win10-reset",
    "/post/wolfssl-x509-verify-cert-fail-open-candidate-retry-5-9-2-5-9-4-5-9-6"
];
  let path, observer, searched = false;
  const key = 'wan:'+site, pending=[];
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
  let ok = true, last, state, timer, pulse, active=0, retrying=0, failed=0, generation=0;
  const can = () => ok && navigator.doNotTrack !== '1' && window.doNotTrack !== '1' && !navigator.globalPrivacyControl;
  function visit() {
    const now=Date.now();
    if (!state) try {state=JSON.parse(sessionStorage.getItem(key));} catch {}
    const valid=v=>typeof v==='string' && /^[a-f0-9]{32}$/.test(v);
    if (!state || !valid(state.v) || !Number.isSafeInteger(state.created) || now-state.created>=86400000 || now<state.created) state={created:now,v:id()};
    if (!valid(state.s) || !(state.created<=state.start && state.start<=state.t && state.t<=now) || now-state.t>=1800000 || now-state.start>=1800000) {state.s=id();state.start=now;}
    state.t=now;
    try {sessionStorage.setItem(key,JSON.stringify(state));} catch {}
    return {session:state.s, visitor:state.v};
  }
  function send(events,attempt=0,epoch=generation) {
    if (epoch!==generation || !can() || !events.length) return;
    if (active>=4) {failed+=events.length;return;}
    const controller = new AbortController(), stop=setTimeout(()=>controller.abort(),7000);
    active++;
    fetch(dest,{method:'POST',body:JSON.stringify({site,consent:false,events}),
      headers:{'Content-Type':'text/plain;charset=UTF-8'},signal:controller.signal,referrerPolicy:'no-referrer',
      keepalive:true,credentials:'omit',redirect:'error',cache:'no-store'})
      .then(r=>{if (r.status===429||r.status>=500) throw Error();if (!r.ok) failed+=events.length;})
      .catch(()=>{if (epoch!==generation) return;
        if (attempt<2 && can() && retrying<4) {retrying++;setTimeout(()=>{retrying--;send(events,attempt+1,epoch);},800*3**attempt+Math.random()*250);}
        else failed+=events.length;}).finally(()=>{clearTimeout(stop);active--;});
  }
  function flush() {
    clearTimeout(timer);timer=0;
    if (active>=4) {failed+=pending.length;pending.length=0;return;}
    send(pending.splice(0,16));
  }
  function emit(kind,values={}) {
    if (!can()) return false;
    const e={id:id(),...visit(),at:Math.floor(Date.now()/1000),kind,path,props:{},
      screen:innerWidth<480?'xs':innerWidth<768?'sm':innerWidth<1024?'md':innerWidth<1440?'lg':'xl'};
    if (kind==='pageview') {
      try {const h=new URL(document.referrer).hostname;
        if (h!==location.hostname && /^(?:[a-z0-9-]{1,32}\.){1,3}[a-z]{2,18}$/.test(h) && !/[0-9]{6}|[a-f0-9]{14}/.test(h)) {
          const parts=h.split('.');
          e.ref=parts.slice(/\.(?:co|com|org|net|gov)\.[a-z]{2}$/.test(h)?-3:-2).join('.');
        }} catch {}
      const query=new URLSearchParams(location.search);
      for (const k of ['source','medium','campaign']) {const v=query.get('utm_'+k);if (labels.includes(v)) e[k]=v;}
    }
    pending.push(e);if (pending.length>=12) flush();else timer ||= setTimeout(flush,350);
    return true;
  }
  function view() {
    if (!can()) return;
    const current=location.pathname;
    const route = document.querySelector('#main [data-route]')?.dataset.route;
    if (!route) return;
    const article = route === '/post' || route.startsWith('/post/');
    if (!article && !sections.includes(route)) return;
    path = article && !articles.includes(route) ? '/post' : route;
    if (last===current) return;
    last=current;
    observer?.disconnect();
    clearInterval(pulse);
    if (!emit('pageview')) return;
    if (article) {
      emit('article_open');
      const end = document.querySelector('.article .post > footer');
      if (end && window.IntersectionObserver) {
        observer = new IntersectionObserver(entries => {
          if (current !== last || !end.isConnected) return;
          if (!entries.some(entry => entry.isIntersecting)) return;
          observer.disconnect();
          emit('article_end');
        });
        observer.observe(end);
      }
    }
    pulse=setInterval(()=>{if (!document.hidden) emit('pulse');},60000);
  }
  global[site]={
    event:(name,p)=>allowed.includes(name) && emit(name,p),
    page:view,flush,stats:()=>({failed,queued:pending.length}),
    consent:value=>{
      ok=value===true;
      if (ok) {view();}
      else {generation++;clearInterval(pulse);clearTimeout(timer);timer=0;last=state=null;pending.length=0;try{sessionStorage.removeItem(key);}catch{}}
    }
  };
  addEventListener('pjax:success',view);
  document.addEventListener('journal:search-close', () => {searched=false;});
  document.addEventListener('input', e => {
    if (e.target.matches('#search .search-input') && e.target.value.trim() && !searched) searched=emit('search');
  });
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if (document.hidden) flush();});
  view();
})();
