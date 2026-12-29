import {Tree} from '@dgreenheck/ez-tree';
window.grow=(preset,over,seed)=>{const t=new Tree();t.loadPreset(preset);const o=t.options;o.seed=seed;
 const set=(a,b)=>{for(const k in b){if(b[k]&&typeof b[k]=='object')set(a[k],b[k]);else a[k]=b[k]}};set(o,over);t.generate();
 return{b:{p:[...t.branches.verts],u:[...t.branches.uvs],n:[...t.branches.normals],i:[...t.branches.indices]},l:{p:[...t.leaves.verts],u:[...t.leaves.uvs],n:[...t.leaves.normals],i:[...t.leaves.indices]}}};
window.ready=1;
