import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compareRatings} from './ratings.mjs'

const film = (name,grade='S',type='Фильм') => ({name,grade,type})
test('Совпадения считаются только для общих работ одного типа',()=>{
  const result = compareRatings(
    [film('  Ёлки '),film('Дюна'),film('Фарго'),film('Чужой')],
    [film('елки'),film('Дюна','B'),film('Фарго','S','Сериал')])
  assert.equal(result.percent,50)
  assert.equal(result.matches,1)
  assert.equal(result.pairs[0].mine,'S')
  assert.equal(result.pairs[0].theirs,'B')
})
test('Нет общей выборки при повторах на любой стороне',()=>{
  const a = film('Дюна')
  assert.equal(compareRatings([a,a],[a]).percent,null)
  assert.equal(compareRatings([a],[a,a]).percent,null)
  assert.equal(compareRatings([],[a]).percent,null)
})
