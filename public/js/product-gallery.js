document.addEventListener('DOMContentLoaded', () => {
  const mainImage = document.getElementById('mainProductImage');
  const thumbnails = document.querySelectorAll('.product-thumb');

  if (!mainImage || thumbnails.length === 0) {
    return;
  }

  thumbnails.forEach(thumb => {
    thumb.addEventListener('click', () => {
      const nextSrc = thumb.getAttribute('data-image-url');
      if (!nextSrc) return;

      mainImage.setAttribute('src', nextSrc);

      thumbnails.forEach(btn => btn.classList.remove('border-primary'));
      thumb.classList.add('border-primary');
    });
  });
});
