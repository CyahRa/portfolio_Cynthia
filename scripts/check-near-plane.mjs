import assert from 'node:assert/strict';
import {clipNearPlane} from '../public/atelier/clipNearPlane.js';
const inside=[[-1,-1,1,2,0,0],[1,-1,1,2,1,0],[0,1,1,2,.5,1]];
assert.deepEqual(clipNearPlane(inside,1),inside);
assert.equal(clipNearPlane(inside.map(v=>[...v.slice(0,3),.2,...v.slice(4)]),1).length,0);
const crossing=[inside[0],[1,-1,-1,0,1,0],inside[2]],quad=clipNearPlane(crossing,1);
assert.equal(quad.length,4);
assert.ok(quad.every(v=>v[3]>=1&&v.every(Number.isFinite)));
assert.deepEqual(quad[1],[0,-1,0,1,.5,0]);
assert.deepEqual(quad[2],[.5,0,0,1,.75,.5]);
// A single visible vertex produces one clipped triangle with finite projection.
const one=clipNearPlane([inside[0],[1,-1,-1,0,1,0],[0,1,-1,0,.5,1]],1);
assert.equal(one.length,3);assert.ok(one.every(v=>v[3]>=1));
console.log('Near-plane clipping: inside, outside, crossing quad, UVs and single vertex passed.');
