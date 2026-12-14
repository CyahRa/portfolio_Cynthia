import * as THREE from 'three';
const stops=[0,1/3,2/3,1],names=['overview','salon','chambre','bureau'],up=new THREE.Vector3(0,1,0);
const shots={
 about:{zone:'salon',position:[.35,1.72,3.65],target:[-3.65,1.97,1.45],width:3.6},
 parcours:{zone:'chambre',position:[.10,1.75,-.15],target:[1.85,2.45,-4.30],width:3.9},
 projects:{zone:'bureau',position:[-.55,1.68,-.75],target:[-2.1,1.50,-3.52],width:2.4},
 skills:{zone:'bureau',position:[.25,1.55,-1.3],target:[-.68,.62,-3.8],width:1.9},
 cv:{zone:'bureau',position:[-.45,1.8,-1.35],target:[-1.28,1.0,-2.83],width:1.65},
 contact:{zone:'bureau',position:[-.55,1.65,-1.45],target:[-1.52,1.18,-3.25],width:1.55}
};
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export class RoomTour{
 constructor(reduced){this.reduced=reduced;this.progress=0;this.goal=0;this.lastInput=0;this.position=new THREE.Vector3();this.target=new THREE.Vector3();this.right=new THREE.Vector3();this.parallax=new THREE.Vector2();this.shot=null;this.shotMix=0;this.shotPosition=new THREE.Vector3();this.shotTarget=new THREE.Vector3();
  // Regard libre : décalage de la tête (radians) par rapport à l'axe de la visite.
  this.yaw=0;this.pitch=0;this.yawGoal=0;this.pitchGoal=0;this.aim=new THREE.Vector3();this.axis=new THREE.Vector3();
  RoomTour.instance=this;}
 layout(overview,look,aspect,mobile,fov){this.aspect=aspect;this.mobile=mobile;this.fov=fov;const positions=[overview.clone(),new THREE.Vector3(.35,1.72,3.65),new THREE.Vector3(.10,1.75,-.15),new THREE.Vector3(-.55,1.68,-.75)],targets=[look.clone(),new THREE.Vector3(-3.65,1.97,1.45),new THREE.Vector3(1.85,2.45,-4.30),new THREE.Vector3(-2.1,1.5,-3.52)];this.cameraPath=new THREE.CatmullRomCurve3(positions,false,'centripetal');this.lookPath=new THREE.CatmullRomCurve3(targets,false,'centripetal');this.cameraPath.getPoint(this.progress,this.position);this.lookPath.getPoint(this.progress,this.target);if(this.shot)this.setShot(this.shot);}
 setShot(id){const s=shots[id];this.shot=id;this.shotPosition.fromArray(s.position);this.shotTarget.fromArray(s.target);if(this.mobile&&['skills','cv','contact'].includes(id))this.shotPosition.sub(this.shotTarget).multiplyScalar(1.15).add(this.shotTarget);}
 focusObject(id){if(!shots[id])return;this.focus(shots[id].zone);this.setShot(id);}
 release(){this.shot=null;}
 // Le regard se recentre dès que la visite se déplace vers une nouvelle étape.
 recenter(){this.yaw=wrapAngle(this.yaw);this.yawGoal=0;this.pitchGoal=0;}
 // Tourne la tête : dYaw > 0 regarde vers la gauche, dPitch > 0 regarde vers le haut.
 look(dYaw,dPitch){this.yawGoal+=dYaw;this.pitchGoal=THREE.MathUtils.clamp(this.pitchGoal+dPitch,-.95,1.05);}
 get canLook(){return this.progress>.22||this.shotMix>.5;}
 travel(pixels){this.release();this.recenter();this.goal=THREE.MathUtils.clamp(this.goal+pixels/3600,0,1);this.lastInput=performance.now();}
 focus(zone){const i=names.indexOf(zone);if(i<0)return;this.release();this.recenter();this.goal=stops[i];this.lastInput=performance.now();}
 step(direction){this.release();this.recenter();const next=direction>0?stops.find(p=>p>this.goal+.035):[...stops].reverse().find(p=>p<this.goal-.035);this.goal=next??(direction>0?1:0);this.lastInput=performance.now();}
 get zone(){return names[Math.round(this.progress*3)];}get moving(){return Math.abs(this.goal-this.progress)>.0001||Math.abs(this.shotMix-(this.shot?1:0))>.001;}
 update(dt,now,mouse){if(now-this.lastInput>550&&!this.shot){const near=stops.reduce((a,b)=>Math.abs(b-this.goal)<Math.abs(a-this.goal)?b:a);if(Math.abs(near-this.goal)<.038)this.goal=near;}const speed=this.reduced?1:1-Math.exp(-dt*2.7);this.progress=THREE.MathUtils.lerp(this.progress,this.goal,speed);if(Math.abs(this.progress-this.goal)<.00003)this.progress=this.goal;this.cameraPath.getPoint(this.progress,this.position);this.lookPath.getPoint(this.progress,this.target);this.shotMix=THREE.MathUtils.lerp(this.shotMix,this.shot?1:0,speed);this.position.lerp(this.shotPosition,this.shotMix);this.target.lerp(this.shotTarget,this.shotMix);if(this.reduced)this.parallax.set(0,0);else this.parallax.lerp(mouse,speed);this.right.copy(this.position).sub(this.target).cross(up).normalize();const depth=THREE.MathUtils.lerp(.32,.045,Math.max(this.progress,this.shotMix));this.position.addScaledVector(this.right,-this.parallax.x*depth);this.position.y-=this.parallax.y*depth*.42;this.target.addScaledVector(this.right,this.parallax.x*.035);
  // Regard libre appliqué en dernier, autour de la position de la caméra.
  const k=this.reduced?1:1-Math.exp(-dt*9);this.yaw+=(this.yawGoal-this.yaw)*k;this.pitch+=(this.pitchGoal-this.pitch)*k;
  const inside=Math.max(THREE.MathUtils.smoothstep(this.progress,.12,.3),this.shotMix);
  if(inside>.0005&&(Math.abs(this.yaw)>1e-4||Math.abs(this.pitch)>1e-4)){this.aim.copy(this.target).sub(this.position);const length=this.aim.length();this.aim.applyAxisAngle(up,this.yaw*inside);this.axis.copy(this.aim).cross(up).normalize();this.aim.applyAxisAngle(this.axis,this.pitch*inside);this.target.copy(this.position).addScaledVector(this.aim,length);}
 }
}
RoomTour.instance=null;
