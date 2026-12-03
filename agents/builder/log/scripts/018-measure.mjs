import { createClient } from '@supabase/supabase-js'
const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const cols='name_display,year_id,games,goals,assists,gk_clean_sheets,cards_yellow,nationality,teams_played_for'
const all=[]; let o=0
while(true){const {data,error}=await c.from('player_seasons').select(cols).range(o,o+999); if(error){console.log(error);break} if(!data.length)break; all.push(...data); if(data.length<1000)break; o+=1000}
console.log('rows',all.length,'raw bytes',JSON.stringify(all).length)
const names=new Set(all.map(r=>r.name_display)); console.log('players',names.size)
// compact rows: [nameIdx, startYear, g, go, a, yc, cs, natIdx, teamIdx]
const nl=[...names], ni=new Map(nl.map((n,i)=>[n,i])); const nats=[],natI=new Map(),teams=[],tI=new Map()
const idx=(arr,m,v)=>{if(!m.has(v)){m.set(v,arr.length);arr.push(v)}return m.get(v)}
const rows=all.map(r=>[ni.get(r.name_display),parseInt(String(r.year_id).slice(0,4))||0,+r.games||0,+r.goals||0,+r.assists||0,+r.cards_yellow||0,+r.gk_clean_sheets||0,idx(nats,natI,r.nationality||''),idx(teams,tI,r.teams_played_for||'')])
console.log('compact bytes',JSON.stringify({nl,nats,teams,rows}).length)
