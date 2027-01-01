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

import {compareWithPosters} from './ratings.mjs'
test('Переводы по ID, разные экранизации и повторы',()=>{
  const a = {...film('Во все тяжкие','S','Сериал'), media:'tv:169'}
  const b = {...a, name:'Breaking Bad'}
  assert.equal(compareRatings([a],[b]).percent,100)
  assert.equal(compareRatings([a,b],[b]).percent,null)
  assert.equal(compareRatings([{...film('Дюна'),media:'Q1'}],[{...film('Дюна'),media:'Q2'}]).percent,null)
  assert.equal(compareRatings([film('Дюна')],[{...film('Дюна'),media:'Q2'}]).percent,100)
})
test('Старые карточки с разными названиями требуют точного совпадения постеров',async()=>{
  const a={...film('Дюна'),size:15}
  const b={...film('Dune'),size:15,media:'Q2'}
  const compare=(other,pic)=>compareWithPosters([a],[other],()=> 'a',()=>pic,()=>true)
  assert.equal((await compare(b,'a')).percent,100)
  assert.equal((await compare(b,'b')).percent,null)
  assert.equal((await compare({...b,size:12},'a')).percent,null)
})
