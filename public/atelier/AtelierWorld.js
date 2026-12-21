import * as THREE from 'three';

// Original geometry and colour studies in the apartment.
export function createAtelierWorld({room,assemble,tagModel,reduced}) {
  const root=new THREE.Group(); room.add(root);
  const materials={};
  const material=(color,glow=0)=>materials[color+glow] ||= new THREE.MeshStandardMaterial({color,roughness:.48,metalness:.08,emissive:color,emissiveIntensity:glow});
  function mesh(geometry,color,position,parent=root,glow=0){const o=new THREE.Mesh(geometry,material(color,glow));o.position.set(...position);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
  const arch=new THREE.Shape();arch.moveTo(-1.65,0);arch.lineTo(1.65,0);arch.lineTo(1.65,1.55);arch.absarc(0,1.55,1.65,0,Math.PI,false);arch.lineTo(-1.65,0);
  const alcove=mesh(new THREE.ExtrudeGeometry(arch,{depth:.035,bevelEnabled:false,curveSegments:22}),'#c8a276',[-2.1,0,-4.28]);assemble(alcove,1.1,.3,0);
  const tvAlcove=mesh(new THREE.BoxGeometry(2.9,3.22,.04),'#efe3d0',[-3.96,1.61,1.45]);tvAlcove.rotation.y=Math.PI/2;assemble(tvAlcove,1.25,.3,0);
  const halo=mesh(new THREE.CircleGeometry(1.05,48),'#f0d9ae',[-3.91,2.02,1.45],root,.35);halo.rotation.y=Math.PI/2;assemble(halo,1.45,.2,0);
  const mobile=new THREE.Group();root.add(mobile);mobile.position.set(.4,2.72,-.25);
  const rings=['#b08d57','#c8a276','#33302c'].map((color,i)=>{const ring=mesh(new THREE.TorusGeometry(.27+i*.10,.055,9,40),color,[(i-1)*.68,i%2*.18,0],mobile);ring.rotation.set(i*.3,i*.7,.3);mesh(new THREE.CylinderGeometry(.006,.006,.62,6),'#6b5d4f',[(i-1)*.68,.63+i%2*.18,0],mobile);return ring;});assemble(mobile,3.6,.6,.08);
  return {update(time,progress,gallery){mobile.position.y=2.72+gallery*3;if(!reduced){rings.forEach((r,i)=>{r.rotation.y=i*.7+Math.sin(time*.35+i)*.23;});}}};
}
