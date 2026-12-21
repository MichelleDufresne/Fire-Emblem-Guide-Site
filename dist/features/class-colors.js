import {classes} from '../data.js';

const palette=['#63758e','#a97532','#3976a1','#36856b','#8057a2','#33878d','#ac596c','#8a7630','#5968aa','#996245','#52844f','#955b98','#337a88','#aa694e','#7c668f','#427d73'];
const byId=new Map(), byName=new Map();
for(const job of classes){
  const key=job.id.replace(/下馬$/,'');
  if(!byId.has(key))byId.set(key,palette[byId.size%palette.length]);
  byName.set(job.en.toLowerCase(),byId.get(key));
}
function colorForName(name){
  if(!name)return '#718295';
  let hash=0;
  for(const char of name)hash=(hash*31+char.codePointAt(0))>>>0;
  return palette[hash%palette.length];
}
export function classColor(id,custom=''){
  return id?byId.get(id.replace(/下馬$/,'')):colorForName(custom.trim().toLowerCase());
}
export function namedClassColor(name){
  const key=name.toLowerCase();
  return byName.get(key)||colorForName(key);
}
