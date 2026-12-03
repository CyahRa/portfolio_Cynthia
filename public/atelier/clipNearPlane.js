// Clip a triangle in homogeneous camera space before perspective division.
// Each vertex is [clipX, clipY, clipZ, clipW, u, v]. UVs are interpolated
// here, then perspective-corrected by the rasterizer as usual.
export function clipNearPlane(vertices, near) {
  const polygon=[];
  for(let i=0;i<vertices.length;i++){
    const current=vertices[i],previous=vertices[(i+vertices.length-1)%vertices.length];
    const inside=current[3]>=near,wasInside=previous[3]>=near;
    if(inside!==wasInside){
      const t=(near-previous[3])/(current[3]-previous[3]);
      polygon.push(previous.map((v,k)=>v+(current[k]-v)*t));
    }
    if(inside)polygon.push(current);
  }
  return polygon;
}
