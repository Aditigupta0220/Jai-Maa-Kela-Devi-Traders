document.addEventListener('DOMContentLoaded', () => {
  const deleteForms = document.querySelectorAll('.delete-product-form');
  deleteForms.forEach(form => {
    form.addEventListener('submit', event => {
      const name = form.getAttribute('data-product-name') || 'this product';
      if (!window.confirm(`Are you sure you want to delete "${name}"?`)) {
        event.preventDefault();
      }
    });
  });
});
