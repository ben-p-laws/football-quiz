import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const entries = [
  { display_name: 'James H.',      score: 947 },
  { display_name: 'Tom Fletcher',  score: 938 },
  { display_name: 'Dan W.',        score: 931 },
  { display_name: 'Oliver Reed',   score: 924 },
  { display_name: 'Matt B.',       score: 917 },
  { display_name: 'Chris Evans',   score: 912 },
  { display_name: 'Jack T.',       score: 905 },
  { display_name: 'Sam Hooper',    score: 899 },
  { display_name: 'Ryan G.',       score: 891 },
  { display_name: 'Luke Bridges',  score: 884 },
  { display_name: 'Will C.',       score: 878 },
  { display_name: 'Adam Stone',    score: 871 },
  { display_name: 'Ben M.',        score: 865 },
  { display_name: 'Harry Walsh',   score: 858 },
  { display_name: 'Joe T.',        score: 851 },
  { display_name: 'Charlie Fox',   score: 845 },
  { display_name: 'Alex R.',       score: 839 },
  { display_name: 'George Hunt',   score: 834 },
  { display_name: 'Scott P.',      score: 828 },
  { display_name: 'Mark Lawson',   score: 821 },
]

async function seed() {
  for (const e of entries) {
    const { error } = await supabase
      .from('perfect10_scores')
      .insert({ display_name: e.display_name, score: e.score, assignments: [] })
    if (error) console.error(`Failed ${e.display_name}:`, error.message)
    else console.log(`✓ ${e.display_name} — ${e.score}`)
  }
}

seed()
