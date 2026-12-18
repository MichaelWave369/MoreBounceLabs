// Metadata-only boundary. No network, storage, playable URLs or authority.
const LIMIT=5000;
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const PROVIDERS=new Set(["suno","soundcloud"]);
const VISIBILITY=new Set(["public","private","unlisted"]);
/** @param {unknown} ok @param {string} message @returns {asserts ok} */
function assert(ok,message){if(!ok)throw new Error(message);}
/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
/** @param {string[]} values */
const unique=values=>[...new Set(values)].sort();
/** @param {unknown} value */
function text(value,max=160){
  if(typeof value!=="string")return null;
  const s=value.trim();
  return s&&s.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(s)?s:null;
}
/** @param {unknown} values @returns {string[]} */
function identifiers(values){
  if(values===undefined)return [];
  assert(Array.isArray(values)&&values.length<=64&&values.every(v=>typeof v==="string"&&ID.test(v)),"Invalid collection identifiers.");
  return unique(values);
}
/** @param {unknown} values */
function genreList(values){
  return Array.isArray(values)&&values.length<=32?unique(values.map(x=>text(x,48)).filter(x=>x!==null)):[];
}
/** @param {unknown} value */
function parsed(value){
  if(typeof value!=="string"||value.length>512)return null;
  try{
    const u=new URL(value);
    return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash?u:null;
  }catch{return null;}
}
/** @param {unknown} value @param {string} provider @param {string} id */
function source(value,provider,id){
  const u=parsed(value);
  if(!u)return null;
  if(provider==="suno")return u.hostname==="suno.com"&&u.pathname==="/song/"+id?u.href:null;
  return u.hostname==="soundcloud.com"&&/^\/[a-z0-9_-]+\/[a-z0-9_-]+\/?$/i.test(u.pathname)&&!u.pathname.startsWith("/you/")?u.href:null;
}
/** @param {unknown} value @param {string} provider */
function artwork(value,provider){
  const u=parsed(value);
  if(!u)return null;
  const allowed=provider==="suno"?["cdn1.suno.ai","cdn2.suno.ai"]:["i1.sndcdn.com"];
  const path=provider==="suno"?/^\/image(?:_large)?_[0-9a-f-]{36}\.(?:jpeg|jpg|png|webp)$/i:/^\/artworks-[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i;
  return allowed.includes(u.hostname)&&path.test(u.pathname)?u.href:null;
}

/** @param {string} provider @param {unknown} row */
export function normalizeTrack(provider,row){
  assert(PROVIDERS.has(provider)&&record(row),"Invalid catalog track.");
  const id=provider==="suno"&&typeof row.id==="string"?row.id.toLowerCase():row.id;
  const pattern=provider==="suno"?UUID:ID;
  assert(typeof id==="string"&&pattern.test(id),"Invalid catalog track identity.");
  const title=text(row.title);
  assert(title,"Invalid catalog track title.");
  const url=source(row.sourceUrl,provider,id);
  return {
    key:provider+":"+id,provider,id,title,artist:text(row.artist),
    durationSeconds:typeof row.durationSeconds==="number"&&Number.isFinite(row.durationSeconds)&&row.durationSeconds>0&&row.durationSeconds<=86400?row.durationSeconds:null,
    visibility:typeof row.visibility==="string"&&VISIBILITY.has(row.visibility)?row.visibility:"unknown",
    artwork:artwork(row.artwork,provider),sourceUrl:url,
    albumIds:identifiers(row.albumIds),playlistIds:identifiers(row.playlistIds),
    model:text(row.model,80),genres:genreList(row.genres),playbackEligibility:"unqualified"
  };
}

/** @param {unknown} clip */
export function normalizeSunoClip(clip){
  assert(record(clip)&&clip.status==="complete","Only completed Suno clips may be indexed.");
  const m=record(clip.metadata)?clip.metadata:{};
  return normalizeTrack("suno",{
    id:clip.id,title:clip.title,artist:clip.display_name??clip.handle,durationSeconds:clip.duration??m.duration,
    visibility:clip.visibility,sourceUrl:clip.song_url,artwork:clip.cover_image_url,model:m.model??clip.model,
    genres:Array.isArray(m.genres)?m.genres:undefined
  });
}
/** @param {unknown} value @returns {value is string | null} */
function cursor(value){return value===null||(typeof value==="string"&&value===text(value,512));}
/** @param {number} now */
function verifyTime(now){assert(Number.isSafeInteger(now)&&now>=0,"Invalid catalog clock.");}
/** @param {unknown} value @param {number} now */
function backoff(value,now){
  const retry=typeof value==="string"?value.trim():"";
  if(/^\d+$/.test(retry)){
    const seconds=Number(retry);
    assert(Number.isSafeInteger(seconds)&&seconds<=Math.floor((Number.MAX_SAFE_INTEGER-now)/1000),"Retry-After exceeds the safe clock range.");
    return Math.max(1000,seconds*1000);
  }
  const date=/^[A-Z][a-z]{2}, /.test(retry)?Date.parse(retry):NaN;
  return Number.isFinite(date)?Math.max(1000,date-now):60000;
}
/** @param {unknown} values @param {RegExp} pattern @returns {Set<string>} */
function approvalSet(values,pattern){
  assert(Array.isArray(values)&&values.length<=LIMIT&&values.every(v=>typeof v==="string"&&pattern.test(v)),"Invalid publication selection.");
  return new Set(values);
}

// One instance per provider/scope in private memory. Apply only pages from a
// trusted caller's single view, without persisting the provider cursor.
/** @param {string} provider */
export function createCatalogSync(provider){
  assert(PROVIDERS.has(provider),"Unsupported catalog provider.");
  /** @typedef {ReturnType<typeof normalizeTrack>} Track */
  /** @type {Map<string, Track>} */
  let committed=new Map();
  /** @type {{mode:"snapshot"|"delta",cursor:string|null,retryAt:number,seen:Set<string>,observations:Map<string,Track|null>} | null} */
  let pending=null;
  let generation=0,ready=false;
  /** @param {number} run @param {string | null} requestedCursor @param {number} now */
  const get=(run,requestedCursor,now)=>{
    verifyTime(now);
    assert(pending&&run===generation&&cursor(requestedCursor)&&requestedCursor===pending.cursor,"Stale catalog page.");
    return pending;
  };
  return Object.freeze({
    /** @param {{mode?: "snapshot" | "delta"}} [options] */
    begin({mode="snapshot"}={}){
      assert(!pending,"A catalog scan is already pending.");
      assert(mode==="snapshot"||(mode==="delta"&&ready),"Delta requires a completed catalog baseline.");
      generation++;ready=false;
      pending={mode,cursor:null,retryAt:0,seen:new Set(),observations:new Map()};
      return {run:generation,cursor:null};
    },
    /** @param {number} run */
    abort(run){
      assert(pending&&run===generation,"Stale catalog scan.");
      pending=null;
    },
    /** @param {{run:number,cursor:string|null,retryAfter?:string,now:number}} input */
    limit({run,cursor:requestedCursor,retryAfter,now}){
      const p=get(run,requestedCursor,now),at=now+backoff(retryAfter,now);
      assert(Number.isSafeInteger(at),"Retry-After exceeds the safe clock range.");
      p.retryAt=Math.max(p.retryAt,at);
      return {state:"rate-limited",retryAt:p.retryAt};
    },
    /** @param {{run:number,cursor:string|null,nextCursor:string|null,items:unknown[],removedIds?:string[],now:number}} input */
    page({run,cursor:requestedCursor,nextCursor,items,removedIds=[],now}){
      const p=get(run,requestedCursor,now);
      assert(now>=p.retryAt,"Catalog retry is not due.");
      assert(cursor(nextCursor)&&(nextCursor===null||(nextCursor!==requestedCursor&&!p.seen.has(nextCursor))),"Invalid or looping catalog cursor.");
      assert(p.seen.size<200,"Catalog page limit exceeded.");
      assert(Array.isArray(items)&&Array.isArray(removedIds)&&items.length+removedIds.length<=50,"Invalid catalog page size.");
      assert(p.mode==="delta"||removedIds.length===0,"Tombstones require a delta scan.");
      const observations=new Map(p.observations);
      for(const item of items){
        const row=normalizeTrack(provider,item);
        if(observations.has(row.key))assert(JSON.stringify(observations.get(row.key))===JSON.stringify(row),"Conflicting duplicate catalog observation.");
        observations.set(row.key,row);
      }
      for(const id of removedIds){
        const pattern=provider==="suno"?UUID:ID;
        assert(typeof id==="string"&&pattern.test(id),"Invalid catalog tombstone.");
        const key=provider+":"+(provider==="suno"?id.toLowerCase():id);
        assert(!observations.has(key)||observations.get(key)===null,"Conflicting duplicate catalog observation.");
        observations.set(key,null);
      }
      assert(observations.size<=LIMIT,"Catalog row limit exceeded.");
      if(nextCursor!==null){
        p.seen.add(nextCursor);p.cursor=nextCursor;p.observations=observations;p.retryAt=0;
        return {state:"more",cursor:nextCursor};
      }
      const rows=p.mode==="delta"?new Map(committed):new Map();
      for(const [k,row] of observations){
        if(row===null)rows.delete(k);
        else rows.set(k,row);
      }
      assert(rows.size<=LIMIT,"Catalog row limit exceeded.");
      let inserted=0,updated=0,unchanged=0;
      for(const [k,row] of rows){
        if(!committed.has(k))inserted++;
        else if(JSON.stringify(committed.get(k))===JSON.stringify(row))unchanged++;
        else updated++;
      }
      const removed=[...committed.keys()].filter(k=>!rows.has(k)).length;
      committed=rows;pending=null;ready=true;
      return {state:"complete",inserted,updated,unchanged,removed};
    },
    // "Removed" above means absent from this private snapshot; never a write
    // to the remote provider or deletion from the curated MoreBounce catalog.
    internalRecords(){return structuredClone([...committed.values()]);},
    /** @param {{trackKeys?:string[],albumIds?:string[],playlistIds?:string[]}} [selection] */
    publicPreview({trackKeys=[],albumIds=[],playlistIds=[]}={}){
      assert(ready&&!pending,"Finish the scan before previewing a public projection.");
      const tracks=approvalSet(trackKeys,/^(?:suno|soundcloud):[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/);
      const albums=approvalSet(albumIds,ID),playlists=approvalSet(playlistIds,ID);
      const out=[];
      for(const row of committed.values()){
        if(row.visibility!=="public"||!row.sourceUrl||!tracks.has(row.key))continue;
        out.push({...row,albumIds:row.albumIds.filter(x=>albums.has(x)),playlistIds:row.playlistIds.filter(x=>playlists.has(x))});
      }
      return structuredClone(out.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0));
    }
  });
}
