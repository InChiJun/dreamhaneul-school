/* =========================================================
   greeting.js - 인사말 페이지: 교장 목사님 / 이사장 전환
   주소의 ?who=chairman 으로 이사장님 인사말을 바로 열 수 있다.
   ========================================================= */

(() => {
  'use strict';

  const buttons = [...document.querySelectorAll('#greeting-tabs button')];

  function show(key) {
    buttons.forEach((b) => {
      const on = b.dataset.key === key;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
      document.getElementById('greeting-' + b.dataset.key).hidden = !on;
    });
  }

  buttons.forEach((b) => b.addEventListener('click', () => {
    show(b.dataset.key);
    history.replaceState(null, '', b.dataset.key === 'chairman' ? 'greeting.html?who=chairman' : 'greeting.html');
  }));

  if (new URLSearchParams(location.search).get('who') === 'chairman') show('chairman');
})();
