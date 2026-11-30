'use strict';

// Kwoty są w groszach, a indeksy odpowiadają nominałom 5, 10, 20, 50 i 100 gr.
function distributeStartingChips(amounts,stock){
 const units=amounts.map(amount=>Math.floor(amount/10));
 const oddFive=amounts.map(amount=>(amount%10)/5);
 const sum=values=>values.reduce((total,value)=>total+value,0);
 const pairsAvailable=Math.floor((stock[0]-sum(oddFive))/2);
 if(pairsAvailable<0)return null;

 const smallUnits=pairsAvailable+stock[1];
 const smallValue=smallUnits+stock[2]*2;
 const totalUnits=sum(units);
 const maxHundreds=Math.min(stock[4],sum(units.map(value=>Math.floor(value/10))));
 const maxFifties=Math.min(stock[3],sum(units.map(value=>Math.floor(value/5))));
 const width=maxFifties+1;
 const size=(maxHundreds+1)*width;
 const oddPenalty=100000000;
 const moves=[];
 let scores=new Float64Array(size).fill(Infinity);
 scores[0]=0;

 // Dobierz żetony 1 zł i 50 gr wspólnie dla całego stołu.
 // Przy tym samym zużyciu zachowaj układ wymagający najmniej końcówek po 10 gr.
 for(const value of units){
  const combinations=[];
  for(let hundreds=0;hundreds<=maxHundreds&&hundreds*10<=value;hundreds++){
   for(let fifties=0;fifties<=maxFifties&&hundreds*10+fifties*5<=value;fifties++){
    const highValue=hundreds*10+fifties*5;
    const odd=(value-highValue)%2;
    // W miarę możliwości około 60% wartości zostaje w nominałach 5–20 gr.
    combinations.push({hundreds,fifties,cost:odd*oddPenalty+(highValue*5-value*2)**2});
   }
  }
  const next=new Float64Array(size).fill(Infinity);
  const used=new Int16Array(size).fill(-1);
  for(let index=0;index<size;index++){
   if(!Number.isFinite(scores[index]))continue;
   const hundreds=Math.floor(index/width),fifties=index%width;
   for(let i=0;i<combinations.length;i++){
    const option=combinations[i];
    if(hundreds+option.hundreds>maxHundreds||fifties+option.fifties>maxFifties)continue;
    const target=index+option.hundreds*width+option.fifties;
    const score=scores[index]+option.cost;
    if(score<next[target]){next[target]=score;used[target]=i;}
   }
  }
  moves.push({combinations,used});
  scores=next;
 }

 let best=-1,bestDistance=Infinity,bestPenalty=Infinity;
 for(let i=0;i<size;i++){
  if(!Number.isFinite(scores[i]))continue;
  const hundreds=Math.floor(i/width),fifties=i%width;
  const highValue=hundreds*10+fifties*5;
  const remainder=totalUnits-highValue;
  const requiredUnits=Math.floor(scores[i]/oddPenalty);
  if(remainder>smallValue||requiredUnits>smallUnits)continue;
  const distance=Math.abs(highValue*5-totalUnits*2);
  const penalty=scores[i]%oddPenalty;
  if(distance<bestDistance||(distance===bestDistance&&penalty<bestPenalty)){
   best=i;bestDistance=distance;bestPenalty=penalty;
  }
 }
 if(best<0)return null;

 const stacks=amounts.map(()=>[0,0,0,0,0]);
 for(let i=moves.length-1;i>=0;i--){
  const {combinations,used}=moves[i];
  const {hundreds,fifties}=combinations[used[best]];
  stacks[i][3]=fifties;stacks[i][4]=hundreds;
  best-=hundreds*width+fifties;
 }
 const remaining=stacks.map((stack,i)=>units[i]-stack[3]*5-stack[4]*10);
 const remainingTotal=sum(remaining);
 const twentyCapacity=remaining.map(value=>Math.floor(value/2));
 const minTwenties=Math.max(0,Math.ceil((remainingTotal-smallUnits)/2));
 const maxTwenties=Math.min(stock[2],sum(twentyCapacity));
 const twenties=splitChipPackets(Math.min(maxTwenties,Math.max(minTwenties,Math.round(remainingTotal/3))),twentyCapacity);
 const tenUnits=remaining.map((value,i)=>value-twenties[i]*2);
 const tenTotal=sum(tenUnits);
 const minPairs=Math.max(0,tenTotal-stock[1]);
 const maxPairs=Math.min(tenTotal,pairsAvailable);
 const pairs=splitChipPackets(Math.min(maxPairs,Math.max(minPairs,Math.round(tenTotal/2))),tenUnits);
 return stacks.map(([, , , fifties,hundreds],i)=>[
  oddFive[i]+pairs[i]*2,tenUnits[i]-pairs[i],twenties[i],fifties,hundreds
 ]);
}

function splitChipPackets(quantity,capacities){
 const assigned=capacities.map(()=>0);
 while(quantity>0){
  let best=-1;
  for(let i=0;i<capacities.length;i++){
   if(assigned[i]===capacities[i])continue;
   if(best<0||(assigned[i]+0.5)*capacities[best]<(assigned[best]+0.5)*capacities[i])best=i;
  }
  assigned[best]++;
  quantity--;
 }
 return assigned;
}
