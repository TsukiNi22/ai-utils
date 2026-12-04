'use strict';
// Palette and models of the test game
const PAL={g1:'#383c43',g2:'#575d66',g3:'#7f868f',g4:'#a9aeb5',g5:'#cdd1d6',blue:'#2f63c2',blueD:'#1a2a4a'};
function probe(S){ S.box(1.6,1.8,1.6,PAL.g4,0.07); for(const s of[-1,1]) S.at([s*2.6,0,0],[-15,0,0],1,()=>panelGrid(S,3.4,1.4,6,3,PAL.blue,PAL.blueD)); S.tube([0.8,0,0],[1,0,0],0.04,5,PAL.g5); S.tube([-0.8,0,0],[-1,0,0],0.04,5,PAL.g5); S.at([0,1.1,0],[-25,0,0],1,()=>S.dish(0.8,0.3,12,3,PAL.g5)); }
