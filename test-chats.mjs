import {reset,say,aiCount} from './test-harness.mjs';
const C={mixed:['vai jacket ase?','jacket er dam koto, kapor ki?','delivery charge koto?','Black L 1 ta nibo'],delivery:['delivery charge?','ঢাকার বাইরে ডেলিভারি খরচ কত','what is the delivery cost?','kobe delivery pabo?'],bn:['আসসালামু আলাইকুম','জ্যাকেট আছে?','জ্যাকেটের কাপড় কী?','দাম অনেক বেশি','ডেলিভারি চার্জ কত?','Black M ১টা নিবো'],
 banglish:['vai jacket ase?','eta ki kapor er?','jacket er dam onek beshi','aro kom hobe na?','thak lagbe na'],
 english:['Hi, do you have a jacket?','What is the fabric of the jacket?','That is too expensive','Is there any discount?','How much is delivery?','I want Black L'],
 outside:['bhaiya material ta kemon hobe','does it keep you warm in cold weather?','is this thing any good quality wise','hoodie er quality kemon','How is the hoodie fabric?','jacket er dam koto, kapor ki?']};
for(const[k,l]of Object.entries(C)){reset();console.log('\n##',k);for(const m of l){const r=await say(m);console.log('C:',m,'\n  U:',r.out.replace(/\n/g,' / ')||'(nothing)','\n  log:',r.why.slice(0,170),r.err?'ERR '+r.err:'')}}
console.log('AI calls tried:',aiCount());
