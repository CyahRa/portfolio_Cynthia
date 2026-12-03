import * as THREE from 'three';
import {clipNearPlane} from './clipNearPlane.js';

// A lightweight compatibility renderer: the same geometry and interactions,
// rasterized with Canvas 2D when the device cannot create a WebGL context.
// It intentionally omits normal maps, real-time shadows and metallic reflections.
export class CanvasSceneRenderer {
  constructor(){
    this.domElement=document.createElement('canvas');this.ctx=this.domElement.getContext('2d',{alpha:false});
    this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>1};this.ratio=1;this.lastFrame=0;
    this.vp=new THREE.Matrix4();this.mvp=new THREE.Matrix4();this.normalMatrix=new THREE.Matrix3();
    this.normal=new THREE.Vector3();this.sun=new THREE.Vector3(-.45,.75,.5).normalize();
    this.isCompatibilityRenderer=true;this.textureCache=new WeakMap();
  }
  setPixelRatio(){this.ratio=1;}
  setSize(w,h){this.width=w;this.height=h;this.domElement.width=w;this.domElement.height=h;this.rw=Math.round(w*.82);this.rh=Math.round(h*.82);this.frame=document.createElement("canvas");this.frame.width=this.rw;this.frame.height=this.rh;this.frameCtx=this.frame.getContext("2d");this.imageData=this.frameCtx.createImageData(this.rw,this.rh);this.depth=new Float32Array(this.rw*this.rh);}
  render(scene,camera){
    const now=performance.now();if(now-this.lastFrame<65)return;this.lastFrame=now;
    const ctx=this.ctx,w=this.rw,h=this.rh;scene.updateMatrixWorld();camera.updateMatrixWorld();
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.fillStyle=scene.background?.getStyle()||'#eae7df';ctx.fillRect(0,0,w,h);
    const triangles=[];const frameMaterials=new WeakMap();const mvp=this.mvp,nm=this.normalMatrix;
    scene.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.geometry.parameters?.width===200)return;
      const geom=mesh.geometry,pos=geom.attributes.position;if(!pos)return;
      const normal=geom.attributes.normal,uv=geom.attributes.uv,index=geom.index;
      mvp.multiplyMatrices(this.vp,mesh.matrixWorld);nm.getNormalMatrix(mesh.matrixWorld);const e=mvp.elements;
      const count=pos.count,coords=new Float64Array(count*4);
      for(let i=0;i<count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),q=e[3]*x+e[7]*y+e[11]*z+e[15];
        coords[i*4]=(e[0]*x+e[4]*y+e[8]*z+e[12])/q*w*.5+w*.5;
        coords[i*4+1]=-(e[1]*x+e[5]*y+e[9]*z+e[13])/q*h*.5+h*.5;
        coords[i*4+2]=(e[2]*x+e[6]*y+e[10]*z+e[14])/q;coords[i*4+3]=q;
      }
      const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      const groups=geom.groups.length?geom.groups:[{start:0,count:index?index.count:count,materialIndex:0}];
      for(const group of groups){const material=materials[group.materialIndex]||materials[0];if(!material||!material.visible||material.opacity<.03)continue;
        for(let j=group.start;j<group.start+group.count;j+=3){
          const a=index?index.getX(j):j,b=index?index.getX(j+1):j+1,c=index?index.getX(j+2):j+2;
          const ai=a*4,bi=b*4,ci=c*4;
          const near=camera.near+.0001;
          if(coords[ai+3]<near||coords[bi+3]<near||coords[ci+3]<near){
            // Interior cameras cross the floor's large triangles. Clipping them
            // preserves the visible floor instead of dropping the whole surface.
            if(coords[ai+3]<near&&coords[bi+3]<near&&coords[ci+3]<near)continue;
            const vertices=[a,b,c].map(id=>{
              const x=pos.getX(id),y=pos.getY(id),z=pos.getZ(id);
              return [e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14],e[3]*x+e[7]*y+e[11]*z+e[15],uv?uv.getX(id):0,uv?uv.getY(id):0];
            });
            const clipped=clipNearPlane(vertices,near);
            let light=1;
            if(!material.isMeshBasicMaterial&&normal){this.normal.set((normal.getX(a)+normal.getX(b)+normal.getX(c))/3,(normal.getY(a)+normal.getY(b)+normal.getY(c))/3,(normal.getZ(a)+normal.getZ(b)+normal.getZ(c))/3).applyMatrix3(nm).normalize();light=.62+.38*Math.max(0,this.normal.dot(this.sun));if(material.emissiveIntensity)light=Math.min(1,light+material.emissiveIntensity*.3);}
            for(let k=1;k<clipped.length-1;k++){
              const v=[clipped[0],clipped[k],clipped[k+1]],project=v.map(p=>[p[0]/p[3]*w*.5+w*.5,-p[1]/p[3]*h*.5+h*.5,p[2]/p[3]]);
              const [[ax,ay,za],[bx,by,zb],[cx,cy,zc]]=project,cross=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
              if(material.side!==THREE.DoubleSide&&cross>=0)continue;
              if(Math.abs(cross)<.05||Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>w||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>h)continue;
              triangles.push({ax,ay,bx,by,cx,cy,z:(za+zb+zc)/3,material,light,qa:v[0][3],qb:v[1][3],qc:v[2][3],za,zb,zc,uv:uv?[v[0][4],v[0][5],v[1][4],v[1][5],v[2][4],v[2][5]]:null});
            }
            continue;
          }
          const ax=coords[ai],ay=coords[ai+1],bx=coords[bi],by=coords[bi+1],cx=coords[ci],cy=coords[ci+1];
          const cross=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
          if(material.side!==THREE.DoubleSide&&cross>=0)continue;
          if(Math.abs(cross)<.05||Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>w||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>h)continue;
          let light=1;
          if(!material.isMeshBasicMaterial&&normal){this.normal.set((normal.getX(a)+normal.getX(b)+normal.getX(c))/3,(normal.getY(a)+normal.getY(b)+normal.getY(c))/3,(normal.getZ(a)+normal.getZ(b)+normal.getZ(c))/3).applyMatrix3(nm).normalize();light=.62+.38*Math.max(0,this.normal.dot(this.sun));if(material.emissiveIntensity)light=Math.min(1,light+material.emissiveIntensity*.3);}
          triangles.push({ax,ay,bx,by,cx,cy,z:(coords[ai+2]+coords[bi+2]+coords[ci+2])/3,material,light,qa:coords[ai+3],qb:coords[bi+3],qc:coords[ci+3],za:coords[ai+2],zb:coords[bi+2],zc:coords[ci+2],uv:uv?[uv.getX(a),uv.getY(a),uv.getX(b),uv.getY(b),uv.getX(c),uv.getY(c)]:null});
        }
      }
    });
    triangles.sort((a,b)=>((a.material.transparent?1:0)-(b.material.transparent?1:0)) || b.z-a.z);
    const pixels=this.imageData.data,depth=this.depth;depth.fill(Infinity);
    const bg=scene.background.clone().convertLinearToSRGB();
    for(let i=0;i<pixels.length;i+=4){pixels[i]=bg.r*255;pixels[i+1]=bg.g*255;pixels[i+2]=bg.b*255;pixels[i+3]=255;}
    for(const t of triangles){
      const m=t.material;if(!frameMaterials.has(m))frameMaterials.set(m,m.color.clone().convertLinearToSRGB());const color=frameMaterials.get(m),alpha=m.opacity??1;
      let texture=null;const img=m.map?.image;
      if(img&&t.uv&&img.width&&img.height){
        if(!this.textureCache.has(img)||this.textureCache.get(img).version!==m.map.version){
          const tc=document.createElement('canvas');tc.width=img.width;tc.height=img.height;const tx=tc.getContext('2d',{willReadFrequently:true});tx.drawImage(img,0,0);
          this.textureCache.set(img,{pixels:tx.getImageData(0,0,tc.width,tc.height).data,w:tc.width,h:tc.height,version:m.map.version});
        }
        texture=this.textureCache.get(img);
      }
      const minx=Math.max(0,Math.floor(Math.min(t.ax,t.bx,t.cx))),maxx=Math.min(w-1,Math.ceil(Math.max(t.ax,t.bx,t.cx))),miny=Math.max(0,Math.floor(Math.min(t.ay,t.by,t.cy))),maxy=Math.min(h-1,Math.ceil(Math.max(t.ay,t.by,t.cy)));
      const denominator=(t.by-t.cy)*(t.ax-t.cx)+(t.cx-t.bx)*(t.ay-t.cy);
      if(Math.abs(denominator)<.001)continue;
      const inv=1/denominator,light=t.light,baseR=color.r*255,baseG=color.g*255,baseB=color.b*255;
      const u=t.uv||[0,0,0,0,0,0],ia=1/t.qa,ib=1/t.qb,ic=1/t.qc;
      const ua=u[0]*ia,va=u[1]*ia,ub=u[2]*ib,vb=u[3]*ib,uc=u[4]*ic,vc=u[5]*ic;
      for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){
        const l1=((t.by-t.cy)*(x+.5-t.cx)+(t.cx-t.bx)*(y+.5-t.cy))*inv;
        const l2=((t.cy-t.ay)*(x+.5-t.cx)+(t.ax-t.cx)*(y+.5-t.cy))*inv;const l3=1-l1-l2;
        if(l1<-.0002||l2<-.0002||l3<-.0002)continue;
        const z=l1*t.za+l2*t.zb+l3*t.zc,di=y*w+x;if(z>depth[di]+.0000001)continue;
        let r=baseR,g=baseG,b=baseB,a=alpha;
        if(texture){
          const q=l1*ia+l2*ib+l3*ic;let tu=(l1*ua+l2*ub+l3*uc)/q,tv=(l1*va+l2*vb+l3*vc)/q;
          if(m.map.flipY)tv=1-tv;
          if(m.map.wrapS===THREE.RepeatWrapping)tu=((tu%1)+1)%1;
          if(m.map.wrapT===THREE.RepeatWrapping)tv=((tv%1)+1)%1;
          const px=Math.max(0,Math.min(texture.w-1,Math.floor(tu*(texture.w-1)))),py=Math.max(0,Math.min(texture.h-1,Math.floor(tv*(texture.h-1))));const ti=(py*texture.w+px)*4;
          r=texture.pixels[ti]*color.r;g=texture.pixels[ti+1]*color.g;b=texture.pixels[ti+2]*color.b;a*=texture.pixels[ti+3]/255;
        }
        if(a<.01)continue;const pi=di*4;
        pixels[pi]=r*light*a+pixels[pi]*(1-a);pixels[pi+1]=g*light*a+pixels[pi+1]*(1-a);pixels[pi+2]=b*light*a+pixels[pi+2]*(1-a);
        if(!m.transparent||a>.98)depth[di]=z;
      }
    }
    this.frameCtx.putImageData(this.imageData,0,0);ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.drawImage(this.frame,0,0,this.width,this.height);
  }
}
