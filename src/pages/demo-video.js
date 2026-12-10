// Gameplay videos on the project pages. The page shows its own picture with a paper play button;
// Bilibili's player is a heavy page of its own, so it loads only once someone presses play, and
// then starts straight away.
const PLAYER = 'https://player.bilibili.com/player.html';

for (const button of document.querySelectorAll('.demo-play[data-bvid]')) {
  button.addEventListener('click', () => {
    const params = new URLSearchParams({ isOutside: 'true', bvid: button.dataset.bvid, p: '1', autoplay: '1', danmaku: '0', high_quality: '1' });
    const player = document.createElement('iframe');
    player.src = `${PLAYER}?${params}`;
    player.title = button.dataset.title;
    player.allow = 'autoplay; fullscreen; picture-in-picture';
    player.allowFullscreen = true;
    player.referrerPolicy = 'no-referrer';
    button.replaceWith(player);
    player.focus();
  }, { once: true });
}
