const filters = document.querySelector('.filters');
const volumes = Array.from(document.querySelectorAll('.volume'));
const filterStatus = document.querySelector('#filter-result');

filters.hidden = false;
filters.addEventListener('click', (event) => {
  const choice = event.target.closest('button[data-filter]');
  if (!choice) return;
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === choice));
  }
  for (const volume of volumes) {
    volume.hidden = choice.dataset.filter !== 'all' && volume.dataset.kind !== choice.dataset.filter;
  }
  const count = volumes.filter((volume) => !volume.hidden).length;
  filterStatus.textContent = `${choice.textContent}、${count}巻を表示しています。`;
});

const illustrations = [
  { image: '01', caption: '夜の茶屋', alt: '夜の茶屋と、のれんの奥のばく' },
  { image: '03', caption: '囲炉裏を囲んで', alt: '囲炉裏の前で塩むすびを差し出す謙信' },
  { image: '09', caption: '夜明けののれん', alt: '誰もいない茶屋で、のれんを掛け直すばく' }
];
const art = document.querySelector('#hero-art');
const caption = document.querySelector('#plate-caption');
const plates = document.querySelector('.plates');
const plateButtons = Array.from(plates.querySelectorAll('button'));

plates.hidden = false;
plateButtons.forEach((button, index) => {
  button.addEventListener('click', () => {
    const illustration = illustrations[index];
    art.src = 'assets/art/vol-1-' + illustration.image + '.jpg';
    art.alt = illustration.alt;
    caption.replaceChildren('一の巻より', document.createElement('span'), illustration.caption);
    for (const item of plateButtons) {
      item.setAttribute('aria-pressed', String(item === button));
    }
  });
});

const guide = document.querySelector('.guide');
document.addEventListener('click', (event) => {
  if (!guide.contains(event.target)) guide.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && guide.open) {
    guide.open = false;
    guide.querySelector('summary').focus();
  }
});
