const portraits = [
  ['Лунный кот','ab91ff','514699',
   '<path fill="#252444" d="M17 117Q15 89 32 83Q13 78 19 50L17 21Q19 14 42 32Q53 29 62 32Q85 12 86 23L82 50Q89 76 70 84Q85 91 85 117Z"/><path fill="#fd9fab" d="M23 27L35 35 25 43M79 27L68 35 78 43"/><path fill="#ffd991" d="M55 35a7 7 0 1 0 3 10Q47 47 55 35"/><path fill="#ad91ff" d="M25 79Q49 91 77 79L73 91 41 96 24 90Z"/><circle cx="50" cy="93" r="5" fill="#ffcf72"/>',
   'acf2bd','<path d="M44 69Q48 73 50 68Q53 73 57 69" fill="none" stroke="#fff1d2" stroke-width="2"/>'],
  ['Призрак','ffb1bc','c85f98',
   '<path fill="#ffebfa" d="M13 95Q25 82 22 56C19 9 84 8 80 57Q79 77 91 92L72 88 60 101 43 90 26 100Z"/><path fill="#fff" d="M24 49Q30 19 57 25Q36 27 24 49"/><path fill="#55325c" d="M31 34L29 13 43 23 54 9 61 24 75 15 71 36Q52 29 31 34"/><path fill="#ffce6c" d="M33 31L32 19 44 28 54 15 60 29 71 21 68 33Z"/>',
   '422946','<ellipse cx="50" cy="69" rx="4" ry="6" fill="#422946"/>'],
  ['Полярная лиса','74dfeb','3387b6',
   '<path fill="#eefaff" d="M8 106L28 79 15 59 13 15Q30 18 42 33H58Q73 15 87 15L85 59 72 79 92 106Z"/><path fill="#a2cde1" d="M19 23L35 35 23 46M81 23L65 35 77 46M10 58Q49 62 50 77Q53 63 91 58L72 81 50 90 28 81Z"/><path fill="#234260" d="M17 102L30 79 50 92 71 79 84 102"/>',
   '183452','<path fill="#183452" d="M44 67Q50 64 56 67L50 73Z"/>'],
  ['Космонавт','859bff','423792',
   '<path fill="#fff0d4" d="M10 110Q11 86 29 81A36 36 0 1 1 71 81Q89 84 90 110Z"/><rect x="17" y="33" width="66" height="48" rx="22" fill="#343464"/><path d="M26 50Q32 37 47 39" stroke="#979fee" stroke-width="5" stroke-linecap="round" fill="none"/><path stroke="#e48360" stroke-width="6" d="M25 84Q50 94 75 84"/>',
   '8bfff6','<path fill="#ffe49a" d="M74 29L77 37 85 40 77 42 74 51 71 42 63 40 71 37Z"/>'],
  ['Лесной маг','ffc77c','de6b6d',
   '<path fill="#42335f" d="M5 108L30 76Q12 53 24 35L56 2 79 17 61 19 77 37Q87 59 70 76L95 108Z"/><ellipse cx="50" cy="60" rx="28" ry="24" fill="#241f42"/><path fill="#7460af" d="M7 45L33 32 69 32 94 45Q53 55 7 45"/><path fill="#ffd185" d="M31 31L38 23 66 23 71 32Z"/><path fill="#8373c1" d="M18 86L33 76 50 88 70 75 83 86 49 98Z"/>',
   'ffda72','<path fill="#ffda72" d="M50 82L56 91 50 99 44 91Z"/>'],
  ['Панда','a7ead1','469d94',
   '<g fill="#28263b"><circle cx="25" cy="31" r="15"/><circle cx="75" cy="31" r="15"/><circle cx="50" cy="105" r="34"/></g><ellipse cx="50" cy="55" rx="36" ry="33" fill="#fff6e6"/><path stroke="#28263b" stroke-width="22" stroke-linecap="round" d="M36 53l-5 9M64 53l5 9"/><path d="M28 82Q50 94 72 82L69 96 50 92 31 96Z" fill="#ea756f"/>',
   'ffffff','<path fill="#28263b" d="M44 67Q50 63 56 67L50 73Z"/>'],
  ['Рыжий лис','fae192','dd7283',
   '<path fill="#ed6a38" d="M18 106L32 82 7 60 17 53 14 15 43 34H57L86 15 83 53 93 60 68 82 82 106Z"/><path fill="#522e43" d="M21 25L36 36 25 43M79 25L64 36 75 43"/><path fill="#fff2d6" d="M10 61Q41 58 50 69Q59 58 90 61L67 83 50 97 33 83Z"/>',
   '42233a','<path fill="#42233a" d="M44 65H56Q50 77 44 65"/>'],
  ['Робот','a2c2ff','7955cb',
   '<path stroke="#313360" stroke-width="5" d="M50 14V32M9 55H91"/><circle cx="50" cy="16" r="6" fill="#ff906f"/><rect x="24" y="78" width="52" height="30" rx="14" fill="#ffad63"/><rect x="14" y="29" width="72" height="54" rx="16" fill="#ffda98"/><rect x="20" y="38" width="60" height="39" rx="12" fill="#2a3050"/><path stroke="#ffeeca" stroke-width="4" d="M36 90H64"/>',
   '77ffe4','<path d="M45 67H55" stroke="#77ffe4" stroke-width="3" stroke-linecap="round"/>']
]

export const names = portraits.map(p=>p[0])
const icons = portraits.map(([,top,bottom,body,eyes,detail]) => {
  const gaze = [34,66].map(x =>
    '<ellipse cx="'+x+'" cy="56" rx="5" ry="7" fill="#'+eyes+'"/>'+
    '<circle cx="'+(x+1)+'" cy="54" r="1.7" fill="white"/>'+
    '<ellipse cx="'+(x===34?28:72)+'" cy="66" rx="5" ry="2" fill="#ff8892" opacity=".65"/>'
  ).join('')
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'+
    '<linearGradient id="bg" x2=".4" y2="1"><stop stop-color="#'+top+'"/><stop offset="1" stop-color="#'+bottom+'"/></linearGradient>'+
    '<rect width="100" height="100" fill="url(#bg)"/><circle cx="50" cy="55" r="41" fill="#fff" opacity=".12"/>'+
    body+gaze+detail+'<path fill="white" d="M11 41l2 5 5 2-5 2-2 5-2-5-5-2 5-2ZM84 68l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/></svg>')
})

export function avatarURL({avatar,avatarPng}) {
  if (typeof avatarPng==='string' && avatarPng.startsWith('data:image/png;base64,iVBORw0KGgo')) return avatarPng
  return icons[avatar] || icons[0]
}

export async function cropPNG(file) {
  if (file.size > 10*1024*1024) throw Error()
  const header = new DataView(await file.slice(0,24).arrayBuffer())
  if (header.getUint32(0)!==0x89504e47 || header.getUint32(4)!==0x0d0a1a0a ||
      header.getUint32(16)*header.getUint32(20)>25000000) throw Error()
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 192
    const {width:w,height:h} = bitmap
    const side = Math.min(w,h)
    canvas.getContext('2d').drawImage(bitmap,(w-side)/2,(h-side)/2,side,side,0,0,192,192)
    return canvas.toDataURL('image/png')
  } finally { bitmap.close() }
}
