function unique(rows, keyOf) {
  const map = new Map()
  for (const row of rows) {
    const key = keyOf(row)
    if (key) map.set(key, map.has(key) ? null : row)
  }
  return map
}
const title = a => a.type + '\n' + a.name.normalize('NFKC').toLowerCase()
  .replaceAll('ё','е').trim().replace(/\s+/gu,' ')
const media = a => a.media
const poster = a => a.size && a.type + ':' + a.size

function match(mine, theirs) {
  const left = unique(mine, media), right = unique(theirs, media)
  const pairs = []
  const used = new Set()
  function pair(a,b) {
    used.add(a)
    used.add(b)
    pairs.push([a,b])
  }
  for (const [id,a] of left) {
    const b = right.get(id)
    if (a && b) pair(a,b)
  }
  function candidates(keyOf, visit) {
    const from = unique(mine,keyOf), to = unique(theirs,keyOf)
    for (const [key,a] of from) {
      const b = to.get(key)
      if (!a || !b || used.has(a) || used.has(b) || (a.media && b.media)) continue
      if ((a.media && !left.get(a.media)) || (b.media && !right.get(b.media))) continue
      visit(a,b)
    }
  }
  candidates(title,pair)
  return {pairs,candidates,pair}
}

export function compareRatings(mine, theirs) {
  return score(match(mine, theirs).pairs)
}

// Size is only a prefilter. Never infer identity from file size alone.
export async function compareWithPosters(mine,theirs,readMine,readOther,active) {
  const result = match(mine,theirs)
  const pending = []
  result.candidates(poster,(a,b) => pending.push([a,b]))
  for (let i=0; i<pending.length && active(); i+=4) {
    await Promise.all(pending.slice(i,i+4).map(async ([a,b]) => {
      try {
        const [x,y] = await Promise.all([readMine(a),readOther(b)])
        if (x && x === y) result.pair(a,b)
      } catch { /* Missing posters do not invalidate other matches. */ }
    }))
  }
  return score(result.pairs)
}

function score(rows) {
  const pairs = []
  let matches = 0
  for (const [a,b] of rows) {
    if (a.grade === b.grade) matches++
    pairs.push({name:a.name, type:a.type, mine:a.grade, theirs:b.grade})
  }
  pairs.sort((a,b) => Number(a.mine===a.theirs)-Number(b.mine===b.theirs))
  return {pairs,matches,percent:pairs.length ? Math.round(100*matches/pairs.length) : null}
}
