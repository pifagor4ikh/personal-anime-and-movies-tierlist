function unique(rows) {
  const map = new Map()
  for (const row of rows) {
    const title = row.name.normalize('NFKC').toLowerCase().replaceAll('ё','е')
      .trim().replace(/\s+/gu,' ')
    const key = row.type + '\n' + title
    map.set(key, map.has(key) ? null : row)
  }
  return map
}

export function compareRatings(mine, theirs) {
  const other = unique(theirs)
  const pairs = []
  let matches = 0
  for (const [key, a] of unique(mine)) {
    const b = other.get(key)
    if (!a || !b) continue
    if (a.grade === b.grade) matches++
    pairs.push({name:a.name, type:a.type, mine:a.grade, theirs:b.grade})
  }
  pairs.sort((a,b) => Number(a.mine===a.theirs)-Number(b.mine===b.theirs))
  return {pairs,matches,percent:pairs.length ? Math.round(100*matches/pairs.length) : null}
}
