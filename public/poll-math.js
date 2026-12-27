export function percent(votes,total){
 return total>0?Math.max(0,Math.min(100,votes/total*100)):0;
}
export function percentLabel(votes,total){
 return percent(votes,total).toFixed(1).replace(/\.0$/,'')+'%';
}
export function leaderText(q){
 if(!q.total)return 'Hali ovoz yo‘q';
 const maximum=Math.max(...q.options.map(o=>o.votes));
 const leaders=q.options.filter(o=>o.votes===maximum);
 return leaders.length===1?'Yetakchi: '+leaders[0].label+' · '+percentLabel(maximum,q.total):'Teng natija: '+leaders.length+' ta variant';
}
