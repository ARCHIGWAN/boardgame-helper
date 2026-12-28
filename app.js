// 모든 화면이 함께 쓰는 파일. 서비스 워커(sw.js)를 켠다.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('sw.js', document.currentScript.src), { updateViaCache: 'none' });
}
