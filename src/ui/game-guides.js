// Fixed editorial copy, never player input. Native details/summary works with touch,
// keyboard and screen readers; no new setting, route, telemetry or persistence.
const guides = {
  alias: {
    steps: [
      ['Выберите формат', 'Команды, пары или дуэль.'],
      ['Объясните слово', 'Не называйте его, однокоренные слова или перевод.'],
      ['Отметьте ответ', 'Угадали — вправо или зелёная кнопка (+1). Пропуск — влево (в классике −1).'],
      ['Победа', 'Достигните цели. Доиграйте круг: кто набрал больше очков, тот победил.']
    ],
    details: [
      ['Форматы', 'В командах объясняют своим. Пары: ведущий меняется по кругу, очко получает угадавший. Дуэль: команды загадывают друг другу.'],
      ['Общий перехват', 'В командной игре на очки: на 25%, 50% и 75% цели все команды могут угадывать пять карточек без таймера. В своих правилах перехваты можно выключить.'],
      ['Свои правила', 'Можно ограничить партию числом кругов вместо очков. «Задания на ход» добавляют особые условия каждый раз или через ход.'],
      ['После сигнала', 'Дообъясните последнее слово. Спорные отметки можно исправить в итогах хода, а в конце раунда — до перехода дальше. Серия верных ответов не даёт дополнительных очков.'],
      ['Ничья', 'Вас ждёт решающее слово или дополнительный круг — в зависимости от формата и правил.']
    ]
  },
  tod: {
    steps: [
      ['Выберите игрока', 'Крутите колесо или передавайте ход по кругу.'],
      ['Сделайте выбор', '«Правда» — ответьте на вопрос. «Действие» — выполните задание. Если не хотите, возьмите другую карту.'],
      ['Передайте ход', 'Нажмите «Выполнено», когда закончите.']
    ],
    details: [
      ['Замена', '«Другая карта» заменит вопрос или задание. «Штрафной фант» предложит короткое задание вместо карты. Фант тоже можно заменить или пропустить.'],
      ['Таймер', 'Если нужен отсчёт, нажмите на таймер 5:00. Повторное нажатие ставит его на паузу.'],
      ['Колода и игроки', 'Выберите колоду: «Разогрев», «Весело» или «Жарко 18+». В каждой есть вопросы и задания. Список игроков — в «Компании», свои карточки — в «+ Свои».']
    ]
  },
  never: {
    steps: [
      ['Прочитайте фразу', 'Один игрок читает вслух карточку «Я никогда не…».'],
      ['Поднимите руку', 'Если с вами такое было, поднимите руку. Если нет, оставьте её опущенной.'],
      ['Перейдите дальше', 'Отметьте число поднятых рук кнопками − и +. Затем нажмите «Следующая карта».']
    ],
    details: [
      ['Рассказчик', 'Нажмите «Кто расскажет?» и отметьте тех, кто поднял руку и хочет рассказать. Игра выберет одного из них. Если руки подняли все, выбирать имена не нужно.'],
      ['Темы', 'Выберите «Компания», «Жизненно», «18+» или «Все темы». Собственные фразы добавляются через «+ Свои».']
    ]
  },
  danetki: {
    steps: [
      ['Выберите ведущего', 'Ведущий читает историю вслух и смотрит разгадку втайне от остальных.'],
      ['Задавайте вопросы', 'Узнайте, что случилось. Ведущий отвечает только «да», «нет» или «неважно».'],
      ['Закройте дело', 'Когда восстановите историю, нажмите «Разгадали».']
    ],
    details: [
      ['Подсказки', 'Если зашли в тупик, нажмите «Подсказка». К каждому делу есть две подсказки.'],
      ['Разгадка', 'Передайте телефон ведущему. Он нажимает «Показать разгадку», читает ответ и выбирает «Скрыть разгадку», прежде чем вернуть телефон.'],
      ['Пропуск', 'Можно пропустить дело после подтверждения. В этой колоде оно не повторится.']
    ]
  }
};

// Only intrinsically overlong Russian tokens may break in narrow large-type
// columns. Spans preserve exact textContent (including policy and game text),
// punctuation and spaces; the browser renders a natural hyphen when needed.
const longRussianToken=/[А-Яа-яЁё]{9,}/;
const tokens=text=>String(text).split(/(\s+)/);
const escapeText=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const naturalTextHtml=text=>tokens(text).map(token=>longRussianToken.test(token)?`<span class="natural-token">${escapeText(token)}</span>`:escapeText(token)).join('');
export function wrapNaturalTextNodes(root){
  const walker=root.ownerDocument.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const nodes=[];while(walker.nextNode())if(longRussianToken.test(walker.currentNode.textContent)&&!walker.currentNode.parentElement?.closest('code,.natural-token'))nodes.push(walker.currentNode);
  for(const node of nodes){const frag=root.ownerDocument.createDocumentFragment();for(const token of tokens(node.textContent)){if(longRussianToken.test(token)){const span=root.ownerDocument.createElement('span');span.className='natural-token';span.textContent=token;frag.append(span);}else frag.append(root.ownerDocument.createTextNode(token));}node.replaceWith(frag);}
}

export function renderGameGuide(game) {
  const {steps, details} = guides[game];
  return `<div class="game-guide"><ol class="guide-steps">${steps.map(([title,copy])=>`<li><strong>${naturalTextHtml(title)}</strong><span>${naturalTextHtml(copy)}</span></li>`).join('')}</ol>
    <details class="guide-extra"><summary>Подробнее</summary><dl>${details.map(([title,copy])=>`<dt>${naturalTextHtml(title)}</dt><dd>${naturalTextHtml(copy)}</dd>`).join('')}</dl></details></div>`;
}
