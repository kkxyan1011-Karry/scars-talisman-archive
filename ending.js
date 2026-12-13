
(() => {
  const page=document.querySelector('.ending-page');
  const bandage=page.querySelector('.ending-bandage');
  const picture=bandage.querySelector('img');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let hover;
  bandage.addEventListener('pointerenter',event=>{
    if(reduced.matches || event.pointerType==='touch') return;
    hover?.cancel();
    hover=picture.animate([
      {transform:'none'},
      {transform:'rotate(4deg)',offset:.26},
      {transform:'rotate(-2.8deg)',offset:.57},
      {transform:'rotate(.8deg)',offset:.78},
      {transform:'none'},
    ],{duration:680,easing:'ease-out',id:'ending-bandage-sway'});
  });
  page.addEventListener('site:leave',()=>hover?.cancel());
  page.querySelector('.ending-return').addEventListener('click',event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showPage(1,true,true);
  });
})();
