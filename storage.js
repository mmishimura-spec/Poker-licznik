'use strict';

async function openPokerStore(initialSnapshot,{restore=false}={}){
 const database=await new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(Error('Przeglądarka nie udostępnia IndexedDB.'));return;}
  const request=indexedDB.open('poker-licznik',1);
  let blocked=false;
  request.onupgradeneeded=()=>request.result.createObjectStore('snapshot');
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>{
   blocked=true;
   reject(Error('Zamknij inne okna Poker Licznik i spróbuj ponownie.'));
  };
  request.onsuccess=()=>{
   if(blocked){request.result.close();return;}
   resolve(request.result);
  };
 });
 database.onversionchange=()=>database.close();

 // Odczyt wersji i wszystkie zapisy są częścią tej samej transakcji.
 function transaction(run){
  return new Promise((resolve,reject)=>{
   let tx;
   try{tx=database.transaction('snapshot','readwrite',{durability:'strict'});}
   catch(error){
    if(!(error instanceof TypeError))throw error;
    tx=database.transaction('snapshot','readwrite');
   }
   const store=tx.objectStore('snapshot');
   let result, failure;
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(failure||tx.error||Error('Zapis został przerwany.'));
   const revision=store.get('revision');
   revision.onsuccess=()=>{
    try{result=run(store,revision.result);}
    catch(error){failure=error;tx.abort();}
   };
  });
 }

 const snapshot=await transaction((store,revision)=>{
  if(revision===undefined||restore){
   const snapshot=initialSnapshot();
   const nextRevision=revision===undefined?0:revision+1;
   for(const [key,value] of Object.entries(snapshot))store.put(value,key);
   store.put(nextRevision,'revision');
   return {...snapshot,revision:nextRevision};
  }
  const current={revision};
  for(const key of ['data','history','roster']){
   const request=store.get(key);
   request.onsuccess=()=>{
    if(request.result===undefined){store.transaction.abort();return;}
    current[key]=request.result;
   };
  }
  return current;
 }).catch(error=>{
  database.close();
  throw error;
 });

 function write(revision,changes){
  return transaction((store,storedRevision)=>{
   if(storedRevision!==revision){
    const error=Error('Dane zmieniły się w innym oknie. Wczytaj aktualny zapis, aby kontynuować.');
    error.name='StaleSnapshotError';
    throw error;
   }
   const nextRevision=revision+1;
   for(const [key,value] of Object.entries(changes))store.put(value,key);
   store.put(nextRevision,'revision');
   return nextRevision;
  });
 }
 return {snapshot,write,close:()=>database.close()};
}
