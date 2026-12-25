// Stable identifiers, one catalogue, independent single-device tables.
export const EXTRA_META=Object.freeze([
{id:'five',title:'5 секунд',subtitle:'Назови три вещи',color:'#d6aa59',wood:'#604322',world:{x:-2,y:-1}},
{id:'spy',title:'Шпион',subtitle:'Найди того, кто не знает место',color:'#81b9ae',wood:'#274944',world:{x:-1,y:-2}},
{id:'croc',title:'Крокодил',subtitle:'Покажи без слов',color:'#e0a57b',wood:'#683f47',world:{x:1,y:-2}},
{id:'who',title:'Кто из нас?',subtitle:'Выбираем из компании',color:'#89b68c',wood:'#354f37',world:{x:2,y:-1}},
{id:'truths',title:'Две правды и ложь',subtitle:'Найди выдумку',color:'#bfa2d5',wood:'#4d3e61',world:{x:2,y:1}},
{id:'twenty',title:'20 вопросов',subtitle:'Угадай загаданное',color:'#91b8e3',wood:'#35466b',world:{x:1,y:2}},
{id:'assoc',title:'Ассоциации',subtitle:'Цепочка слов',color:'#a9c286',wood:'#3e5637',world:{x:-1,y:2}},
{id:'choice',title:'Что бы ты выбрал?',subtitle:'Два необычных варианта',color:'#e6ab74',wood:'#704b2d',world:{x:-2,y:1}}
].map(item=>Object.freeze({...item,scene:`./assets/extra/${item.id}.svg`,icon:`./assets/extra/${item.id}-icon.svg`,view:`extra-${item.id}`,openAction:`open-${item.id}`})));
export const extraMeta=id=>EXTRA_META.find(item=>item.id===id)||null;
export const extraIdForView=view=>EXTRA_META.find(item=>item.view===view)?.id||null;
export const isExtraView=view=>Boolean(extraIdForView(view));
