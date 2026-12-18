/* 拍照参考删除自动同步：所有打开本站的设备共用同一份删除记录，无需输入任何码。
   只同步照片编号；合并规则为并集（只增不减），与一键删除、无撤销的交互一致。 */
(function(){
  var NS="photo-ref-52d65033f881d293", KEY="e6881225bfb24967177407b69ce4898cc16f31cd43eebd27fc38462e82e86a7e";
  var URL="https://mantledb.sh/v2/"+NS+"/deleted";
  var IDRE=/^[A-Za-z0-9._-]{1,80}$/;
  function clean(a){var s={},o=[];if(Array.isArray(a))for(var i=0;i<a.length&&o.length<5000;i++){var v=a[i];if(typeof v==="string"&&IDRE.test(v)&&!s[v]){s[v]=1;o.push(v);}}return o;}
  function readLocal(){var all=[];["photoRefDeleted"].forEach(function(k){try{all=all.concat(JSON.parse(localStorage.getItem(k)||"[]"));}catch(e){}});return clean(all);}
  function writeLocal(ids){var v=JSON.stringify(ids);var changed=false;
    ["photoRefDeleted"].forEach(function(k){try{if(localStorage.getItem(k)!==v){localStorage.setItem(k,v);changed=true;}}catch(e){}});
    return changed;}
  function union(a,b){return clean(a.concat(b));}
  function same(a,b){if(a.length!==b.length)return false;var s={};a.forEach(function(x){s[x]=1;});return b.every(function(x){return s[x];});}
  try{localStorage.removeItem("photoRefPair");localStorage.removeItem("photoRefPairCache");}catch(e){}
  var remote=null,busy=false,lastLocal=readLocal();
  function applyRemote(ids){
    var merged=union(readLocal(),ids);
    var before=readLocal();
    if(writeLocal(merged)&&!same(before,merged)){
      try{window.dispatchEvent(new StorageEvent("storage",{key:"photoRefDeleted",newValue:JSON.stringify(merged)}));}catch(e){}
      /* muse.html 是静态卡片页，靠刷新重排计数；入口页靠上面的 storage 事件即时更新 */
      if(document.querySelector("article.card")&&!document.getElementById("studio")){
        var guard="photoRefSyncReload:"+merged.slice().sort().join(",");
        try{if(sessionStorage.getItem(guard)!=="1"){sessionStorage.setItem(guard,"1");location.reload();}}catch(e){}
      }
    }
    lastLocal=merged;
    return merged;
  }
  function pull(){
    if(busy||document.hidden)return;busy=true;
    fetch(URL,{headers:{"X-Mantle-Key":KEY},cache:"no-store",referrerPolicy:"no-referrer"})
    .then(function(r){if(r.status===404)return{ids:[]};if(!r.ok)throw new Error(r.status);return r.json();})
    .then(function(d){remote=clean(d&&d.ids);var merged=applyRemote(remote);
      if(!same(merged,remote))push(merged);})
    .catch(function(){})
    .then(function(){busy=false;});
  }
  function push(ids){
    fetch(URL,{method:"POST",headers:{"Content-Type":"application/json","X-Mantle-Key":KEY},
      body:JSON.stringify({ids:ids,updated:Date.now()}),cache:"no-store",referrerPolicy:"no-referrer",keepalive:true})
    .then(function(r){if(r.ok)remote=ids;})
    .catch(function(){});
  }
  /* 本机新删除出现后立刻上传（轮询 localStorage，兼容入口与 muse.html 两种删除实现） */
  setInterval(function(){
    var cur=readLocal();
    if(!same(cur,lastLocal)){lastLocal=cur;var merged=remote?union(cur,remote):cur;
      if(remote&&!same(merged,remote))push(merged);else if(!remote)push(merged);}
  },1200);
  pull();
  setInterval(pull,20000);
  window.addEventListener("focus",pull);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)pull();});
})();
