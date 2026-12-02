// Placeholder JS for interactivity
document.addEventListener('DOMContentLoaded', function(){
  // Toggle mobile nav
  const menuButton = document.getElementById('menuButton');
  const mobileNav = document.getElementById('mobileNavigation');
  if(menuButton && mobileNav){
    menuButton.addEventListener('click', ()=>{
      mobileNav.style.display = mobileNav.style.display === 'block' ? '' : 'block';
    });
  }
});
