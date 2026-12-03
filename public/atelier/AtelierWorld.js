import * as THREE from 'three';

// Original geometry, colour studies and a luminous thread through the apartment.
export function createAtelierWorld({room,assemble,tagModel,reduced}) {
  const root=new THREE.Group(); room.add(root);
  const materials={};
  const material=(color,glow=0)=>materials[color+glow] ||= new THREE.MeshStandardMaterial({color,roughness:.48,metalness:.08,emissive:color,emissiveIntensity:glow});
  function mesh(geometry,color,position,parent=root,glow=0){const o=new THREE.Mesh(geometry,material(color,glow));o.position.set(...position);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
  const arch=new THREE.Shape();arch.moveTo(-1.65,0);arch.lineTo(1.65,0);arch.lineTo(1.65,1.55);arch.absarc(0,1.55,1.65,0,Math.PI,false);arch.lineTo(-1.65,0);
  const alcove=mesh(new THREE.ExtrudeGeometry(arch,{depth:.035,bevelEnabled:false,curveSegments:22}),'#dc8065',[-2.1,0,-4.28]);assemble(alcove,1.1,.3,0);
  const tvAlcove=mesh(new THREE.BoxGeometry(2.9,3.22,.04),'#74669f',[-3.96,1.61,1.45]);tvAlcove.rotation.y=Math.PI/2;assemble(tvAlcove,1.25,.3,0);
  const halo=mesh(new THREE.CircleGeometry(1.05,48),'#b2a1cf',[-3.91,2.02,1.45]);halo.rotation.y=Math.PI/2;assemble(halo,1.45,.2,0);
  ['#ef896f','#e7b958','#9c91c5'].forEach((color,i)=>{const p=mesh(new THREE.SphereGeometry(.30,18,12),color,[1.12,.66,.72+i*.72]);p.scale.set(.42,1,1);p.rotation.z=-.20;assemble(p,2.7+i*.12,.45,.12);});
  const sculpture=new THREE.Group();root.add(sculpture);sculpture.position.set(-.85,.58,1.45);
  mesh(new THREE.CylinderGeometry(.24,.26,.07,32),'#eadac7',[0,0,0],sculpture);
  const coralRing=mesh(new THREE.TorusGeometry(.23,.065,10,36),'#eb896e',[0,.28,0],sculpture);coralRing.rotation.y=.3;
  mesh(new THREE.SphereGeometry(.14,18,12),'#7587b2',[0,.65,0],sculpture);tagModel(sculpture,'section','bureau','projects');assemble(sculpture,3.7,.45,.1);
  const mobile=new THREE.Group();root.add(mobile);mobile.position.set(.4,2.72,-.25);
  const rings=['#e7ab53','#e98573','#9a91c6'].map((color,i)=>{const ring=mesh(new THREE.TorusGeometry(.27+i*.10,.055,9,40),color,[(i-1)*.68,i%2*.18,0],mobile);ring.rotation.set(i*.3,i*.7,.3);mesh(new THREE.CylinderGeometry(.006,.006,.62,6),'#476873',[(i-1)*.68,.63+i%2*.18,0],mobile);return ring;});assemble(mobile,3.6,.6,.08);
  const route=new THREE.CatmullRomCurve3([new THREE.Vector3(.15,.043,5.2),new THREE.Vector3(.15,.043,3.6),new THREE.Vector3(.05,.043,2.35),new THREE.Vector3(.10,.043,.3),new THREE.Vector3(-.35,.043,-1.5),new THREE.Vector3(-1.65,.043,-2.1)]);
  const thread=mesh(new THREE.TubeGeometry(route,90,.015,5,false),'#f3bd75',[0,0,0],root,.5);assemble(thread,4,.05,0);
  const traveller=mesh(new THREE.SphereGeometry(.055,12,8),'#ffe5ae',[.15,.07,5.2],root,.85);assemble(traveller,4.3,.1,0);
  const ring=mesh(new THREE.TorusGeometry(.38,.013,6,48),'#ffd2a1',[-2.1,.045,-2.35],root,.5);ring.rotation.x=-Math.PI/2;assemble(ring,4.4,.05,0);
  return {update(time,progress,gallery){mobile.position.y=2.72+gallery*3;if(!reduced){rings.forEach((r,i)=>{r.rotation.y=i*.7+Math.sin(time*.35+i)*.23;});coralRing.rotation.y=.3+Math.sin(time*.4)*.09;}route.getPoint(THREE.MathUtils.clamp(progress,0,1),traveller.position);traveller.position.y=.075;traveller.scale.setScalar(reduced?1:1+Math.sin(time*2.5)*.18);ring.scale.setScalar(1+gallery*.28);}};
}
