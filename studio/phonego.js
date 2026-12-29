// A phone (not a search engine's crawler) goes to studio/phone.html, or with "Open in studio" of an example straight to the
// Player; "?desktop" opens the studio anyway. A file of its own, before anything else of the page (no script stands in the page).
if (/Android.+Mobile|iPhone|iPod/.test(navigator.userAgent) && !/bot|crawler|spider|Lighthouse/i.test(navigator.userAgent) && !/[?&]desktop\b/.test(location.search)) { const m = /[?&]open=example(?:\/|%2F)([\w-]+)/.exec(location.search); location.replace(m ? 'player.html?demo=' + m[1] : 'phone.html' + location.search); };
