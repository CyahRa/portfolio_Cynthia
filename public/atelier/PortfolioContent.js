export const palette = ['#e89b83','#a9a0d4','#91c9c5','#e7c16e','#94b6d6','#dba9c4'];
export const assetURL = path => new URL(`./assets/portfolio/${path}`, import.meta.url).href;
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safeURL(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:'#';}catch{return '#';}}
export async function loadPortfolio(){const r=await fetch(new URL('./assets/portfolio/content.json',import.meta.url));if(!r.ok)throw new Error('Contenu indisponible');return r.json();}
export function drawImageFit(ctx,img,x,y,w,h,cover=false){const scale=(cover?Math.max:Math.min)(w/img.width,h/img.height),iw=img.width*scale,ih=img.height*scale;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);ctx.restore();}
export function createArtwork(project,index){
  const canvas=document.createElement('canvas');canvas.width=800;canvas.height=1040;const c=canvas.getContext('2d'),img=new Image();
  function draw(){c.fillStyle=palette[index%palette.length];c.fillRect(0,0,800,1040);c.fillStyle='#14261d';c.font='bold 19px Arial';c.fillText(project.categories.join(' / ').toUpperCase(),36,58);c.fillStyle='#f7f8f3';c.fillRect(28,92,744,710);if(img.complete&&img.naturalWidth)drawImageFit(c,img,42,106,716,682);c.fillStyle='#213c31';c.font='bold 43px Arial';let line='',y=882;for(const word of project.title.split(' ')){if(c.measureText(line+word).width>720){c.fillText(line,36,y);line='';y+=53;}line+=word+' ';}c.fillText(line,36,y);c.font='bold 18px Arial';c.fillStyle='#14261d';c.fillText(project.technologies.slice(0,4).join(' · ').slice(0,75),36,1000);}
  draw();img.src=assetURL(project.image);const ready=img.decode().then(draw).catch(()=>{});return {canvas,ready};
}
