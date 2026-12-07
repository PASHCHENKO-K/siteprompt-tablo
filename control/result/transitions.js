if (location.protocol === 'http:' || location.protocol === 'https:') {
  const optIn = document.createElement('style');
  optIn.textContent = '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }';
  document.head.append(optIn);
}
