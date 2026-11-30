# Observatory Live — архитектура главной страницы

Статус: валидированные решения. Назначение: самодостаточные инструкции Codex для реализации `/`. Требования MUST/«обязательно» являются инвариантами. Примеры имён данных и интерфейсов не фиксируют конкретные backend endpoints или библиотеку карты.

Approved editorial amendment (2026-11-27, ADR-037): apply the shared static editorial registry to normalized public rows before rendering/serializing the shared dataset. Keep the database name intact; optional displayName, locationDetail and cameraLabel supply existing card/map presentation. The same projection is used by account favourites. Explicit editorial names bypass legacy compact-name shortening. Review metadata and full editorial descriptions do not enter the map snapshot. PostgreSQL still owns catalogue membership and functional fields. See [editorial contract](EDITORIAL_CONTENT.md).

## 1. Документ и маршруты

Главная `/` — один полностью prerendered semantic Astro HTML-документ. Смысловой контент всех секций присутствует в первоначальном HTML; скролл не создаёт секции и карточки.

```text
/ — общий layout + persistent star-field + один navigation deck вне scroll root
└── main
    ├── section#home          Hero
    ├── section#explore       React map island + textual observatory navigation
    └── section#observatories ObservatoryGrid(all public observatories)
```

- Использовать один основной `h1`, логическую иерархию заголовков, именованные секции и семантические ссылки.
- `/#explore` и `/#observatories` — фрагменты главной, не самостоятельные страницы.
- Отдельный маршрут `/observatories` не требуется.
- Каждая обсерватория имеет crawlable ссылку `/observatories/[slug]` в prerendered HTML.
- Без JavaScript доступны Hero text, native scrolling, anchors, textual navigation, gallery и detail links.
- Интерактивные карта и управление избранным — progressive enhancement поверх пригодного к использованию каталога.

## 2. Скролл, размеры и навигация

CSS Scroll Snap создаёт ощущение отдельных экранов, сохраняя нативный browser scroll. Не перехватывать wheel/touch/keyboard events ради переключения секций. Не вводить отдельный принудительный вертикальный scroll container для gallery.

- Hero и Explore могут занимать примерно один доступный viewport.
- Секции используют `min-block-size`, а не фиксированный `height`/`block-size`. Контент, увеличение текста и gallery могут увеличивать высоту секции.
- Gallery свободно растёт на любое число строк; весь её контент должен быть достижим обычным скроллом.
- Snap не должен удерживать пользователя на границе секции или перескакивать через длинную gallery. Базовый подход — мягкий `proximity`; при необходимости ослаблять/отключать snap для условий, в которых он мешает доступу к контенту.
- Учитывать динамическую высоту мобильного viewport; viewport units не должны обрезать контент.

Общий scroll contract зафиксирован в ADR-022 и NAVIGATION_ARCHITECTURE.md:

- Viewport-height Grid shell (`100vh`, затем `100dvh`) выделяет auto-строку deck и `minmax(0, 1fr)` для main.
- `main` — единственная нативная прокручиваемая область, с `min-block-size: 0`, доступным именем, клавиатурным скроллом и skip link.
- Deck находится вне main, сверху при wide/square и снизу при portrait; реальная высота строки резервируется автоматически, без fixed overlay, примерного spacer и JS-измерения.
- Safe areas учитываются один раз в shell. Размер Hero/Explore ориентируется на оставшееся доступное пространство; секции могут расти.
- При недостаточной высоте проверенный CSS height fallback переключает shell на обычную общую прокрутку документа, сохраняя placement и логичный focus order. Два scroll root одновременно не допускаются.
- Scroll snap `proximity` относится только к главной и активному scroll root; detail/account его не наследуют.
- `scroll-padding-block` активного root и `scroll-margin-block` targets согласовать без удвоения высоты deck. Прямые anchors, history/back и no-JS обязаны работать в обоих режимах.
- Gallery не получает отдельный вертикальный scroll container; весь контент достижим при zoom, крупном тексте и смене placement.

## 3. Фон и Hero

- Persistent local star-field background принадлежит общему layout и сохраняется на всей длине страницы.
- Planet/moon/satellite assets принадлежат только Hero и прокручиваются вместе с ним. Они не становятся глобальным fixed foreground.
- Hero строится на fluid layout/CSS Grid с адаптивными ограничениями размеров. Запрещена композиция, зависящая от magic absolute pixels.
- Локальное позиционирование декоративных элементов допустимо только внутри адаптивной композиции, без перекрытия текста и controls.
- Декоративные изображения не участвуют в accessibility tree и не перехватывают pointer events.

## 4. Данные и происхождение

Данные разделены на три независимых слоя.

| Слой | Источник | Состав и назначение |
| --- | --- | --- |
| Stable public catalogue | Backend/PostgreSQL на build | `id`, `slug`, `name`, `location`, `country`, latitude/longitude, preview, known feed types |
| Public cached enrichment | Уже существующий backend cache | Например live status, cloud cover, checkedAt/last updated; другие поля — только заранее нормализованные |
| Personal state | Текущая authenticated session | Набор favourite observatory IDs; не часть публичного build snapshot |

Во время Astro build получить минимальный стабильный dataset всех public observatories и latest available snapshot cached enrichment. Доступность enrichment не является условием отображения обсерватории. Не включать приватные/session данные в общий prerendered HTML.

Один логический dataset встраивается в HTML безопасной сериализацией и используется и картой, и grid. На build он формирует готовый HTML карточек/ссылок, а в браузере доступен enhancement layer. Не выполнять повторный запрос каталога только ради координат карты.

Рекомендуемая форма контракта (имена адаптируются к проекту):

```ts
type Observatory = {
  id: string;
  slug: string;
  name: string;
  location: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  preview: { src: string; alt: string; width?: number; height?: number; credit?: string; sourceUrl?: string; licenseUrl?: string } | null;
  cameraLabel?: string;
  knownFeedTypes: string[];
  enrichment: CachedEnrichment | null;
};

type CachedEnrichment = {
  liveStatus: 'live' | 'offline' | 'unknown';
  cloudCover: number | null;
  checkedAt: string | null;
  // Возможны нормализованные дополнительные поля и отдельные timestamps.
};
```

Точный набор normalized enrichment fields и freshness policy задаются backend domain contract. Не придумывать TTL на frontend. Known feed types описывают наличие источника, а не его текущую доступность/live status.

## 5. Data flow

```text
Build:
PostgreSQL public catalogue + latest available existing cache
  → backend build dataset
  → Astro prerender
      → Hero + section headings + textual list + complete grid HTML
      → embedded public dataset

Browser near Explore:
embedded dataset → React map island hydration → map library → tiles

Browser near Gallery:
one aggregate backend cache read for all catalogue observatories
  → normalized response keyed by observatory ID
  → compare enrichment fields with current snapshot
  → patch changed enrichment fields only

Personal enhancement:
session + aggregate favourite IDs → shared personal state → heart controls
heart action → authenticated mutation → optimistic update → commit/rollback
```

При приближении к gallery выполнить один aggregate request текущего cached state всех обсерваторий каталога. Повторные intersection events и одновременные consumers не должны создавать дублирующие запросы. Одновременные consumers используют общий запрос. После первой загрузки статусы обновляются одним aggregate cache-only read раз в минуту в видимой вкладке; при ошибках интервал растёт до 15 минут. Возврат из history cache обновляет статусы сразу. Запросы не выполняются в скрытой вкладке и не создаются отдельно для каждой карточки.

- Запрос читает существующий cache; он сам не запускает N provider API calls, в том числе на cache miss/stale.
- Обновление provider cache выполняется отдельным backend процессом, независимо от открытия главной.
- Менять только enrichment fields, чьи значения изменились; не пересоздавать весь каталог/DOM, не сбрасывать focus, heart state, map state или порядок карточек.
- Timestamp/freshness indicator обновляются, если изменились соответствующие значения.
- Отсутствующее поле в частичном ответе не считать автоматически `null` или `offline`: backend должен различать «не передано» и «значение отсутствует».
- Ответ сопоставлять по стабильному `id`; неизвестные IDs не добавляют карточки без stable data. Изменения состава каталога требуют обновления prerendered dataset.
- Favourite state загружать агрегированно, без per-card requests. Допустим отдельный session/favorites request; позднее возможно объединение при явном разделении public и personal data и корректной приватности кэширования.
- Пока personal state не определён, не выдавать неподтверждённое пустое сердце за достоверное состояние. Pending/loading state должен быть различим.

## 6. Карта и textual fallback

Карта — React island, гидратируемый near viewport через `client:visible` с `rootMargin` или эквивалентный механизм. Размер rootMargin — tuning параметр, не отдельное продуктовое решение.

- Initial Hero load не загружает map JS, map library и tiles. Если Explore уже находится в зоне near viewport, загрузка карты допускается по этому условию.
- Map component использует embedded dataset; отдельный запрос координат запрещён.
- Проверять фактическое разделение bundles: обычный eager import не должен протащить библиотеку карты в initial page resources.
- SSR markup секции/контейнера/fallback существует до hydration; работоспособная интерактивная карта до JS не требуется.
- Textual observatory navigation обязательна, prerendered и содержит обычные detail links.
- Narrow layout: географический указатель под картой, раскрываемый нативным summary без JavaScript.
- Wide layout: list toggle/dropdown. Предпочтителен нативный disclosure (`details`/`summary`), пригодный без JavaScript; custom variant обязан иметь рабочую no-JS альтернативу.
- Не прятать fallback за действием, которое требует успешной загрузки карты.
- Ошибка hydration, library или tiles оставляет список, gallery и ссылки доступными.
- Обсерватория с отсутствующими/некорректными координатами остаётся в списке и gallery; не создавать ложный marker.

## 7. Component boundaries

| Компонент/слой | Ответственность | Не принадлежит ему |
| --- | --- | --- |
| Home Astro document | Prerender, sections, headings, metadata, embedded data, composition | Provider API calls в браузере |
| Shared page layout | Star-field, один navigation deck, auto-строки shell и safe areas | Hero-only foreground assets |
| Hero | Текст, локальная fluid/grid композиция | Карта, gallery fetching |
| Explore / textual list | Семантический контейнер карты и detail navigation | Зависимость ссылок от hydration |
| React map island | Deferred hydration, markers из переданных данных, map interaction | Повторное получение координат |
| ObservatoryGrid | Presentation коллекции, переданной снаружи, responsive layout, empty state | Fetch, выбор all/favorites, session ownership |
| ObservatoryCard | Одинаковая presentation stable/enrichment данных и heart control | Fetch, provider requests, знание текущей страницы |
| Page controller / shared state | Aggregate cache/favorites reads, diff updates, callbacks, mutations | Дублирование card layout |
| Account favorites owner | Передача filtered collection и восстановление её при rollback | Отдельные FavoriteCard/FavoriteGrid |

`ObservatoryGrid` и `ObservatoryCard` переиспользуются на `/` и `/account#favorites`. На главной внешний owner передаёт все public observatories; на account — только favorites. Card получает данные, personal state и action callbacks извне. Fetch внутри Grid/Card запрещён. Конкретный способ соединения Astro markup с интерактивными controls может меняться, если prerendered HTML и границы сохраняются.

## 8. Избранное и обязательный returnTo

Во всех списках один и тот же heart control `♡/♥` расположен в углу preview. Не вкладывать button в ссылку, охватывающую всю карточку. Доступное имя описывает действие и обсерваторию; состояние выражается не только формой/цветом, но и `aria-pressed` либо эквивалентной корректной семантикой.

Authenticated flow:

1. Сохранить предыдущее состояние и начать mutation через shared controller.
2. Оптимистично обновить сердце во всех отображениях этой обсерватории.
3. На homepage карточка остаётся на месте.
4. На account-grid допускается оптимистично убрать карточку из favorites.
5. При успехе согласовать состояние с backend; при ошибке восстановить предыдущее heart state и удалённую карточку, сообщить об ошибке доступным способом.

Защититься от быстрых повторных нажатий/ответов не по порядку: сериализация или блокировка pending action на ID либо эквивалентное управление версиями. Не допускать устаревшему aggregate favorites response перезаписать более свежую mutation.

Anonymous flow:

1. Клик ведёт на `/account`; не показывать фиктивное успешное сохранение.
2. ОБЯЗАТЕЛЬНО сохранить `returnTo`: исходный внутренний pathname, query (если есть) и hash.
3. Отдельно сохранить pending context: observatory ID и желаемое действие (например, add), чтобы не потерять намерение после login/register.
4. Пронести returnTo/context через весь login/register flow, включая redirects. Fragment не отправляется серверу автоматически; захватить его в браузере и явно сериализовать/сохранить.
5. После успешного login/register вернуть пользователя к исходной странице/якорю и продолжить действие/контекст. Pending favourite применяется как желаемое состояние, не как слепой toggle: уже сохранённая обсерватория не должна удалиться.
6. После подтверждённого завершения очистить pending action; ошибки не должны приводить к бесконечным redirect/replay.

`returnTo` принимает только разрешённый same-origin внутренний маршрут; отклонять внешние/protocol-relative адреса. Для невалидного/недоступного назначения использовать безопасный внутренний fallback. Если обсерватория исчезла или стала непубличной, сообщить об этом и не повторять mutation бесконечно. Отмена/ошибка авторизации не считается выполнением favourite action.

Без JS favourite enhancement может быть недоступен. Не оставлять активную на вид неработающую кнопку: показывать честное недоступное состояние или ссылку на account, сохраняя usability каталога.

## 9. Cache semantics

- `unknown != offline`. Отсутствие cache, timeout и ошибка refresh не доказывают offline.
- Явное cached `offline` допустимо показывать как последнее известное состояние с правильной freshness маркировкой.
- Stale snapshot остаётся stale; время получения frontend response не заменяет provider `checkedAt`.
- Не выдавать старое состояние за «live сейчас». Подписывать его как последнее известное, показывать время проверки и stale indicator согласно backend policy.
- При отсутствии enrichment показывать stable data и нейтральное «нет данных»/unknown. Не подставлять `0%` cloud cover и другие ложные значения.
- `checkedAt`/last updated должны иметь определённую контрактом семантику. Если поля получены в разное время, не скрывать это за ложной общей свежестью.
- Ошибка aggregate refresh сохраняет build/current snapshot; она не стирает карточки и не превращает всё в offline.

## 10. Loading / resource priority

| Ресурс | Когда | Приоритет / ограничение |
| --- | --- | --- |
| Semantic HTML, essential CSS | Initial document | Достаточно для полного core catalogue |
| Видимые Hero assets | Initial viewport | Immediate; не lazy-load видимые ключевые assets |
| Local star-field | Общий layout | Лёгкий локальный фон, сохраняется на всей странице |
| Embedded catalogue/cache snapshot | Initial HTML | Один общий public dataset; без personal state |
| Images below fold | При приближении | `loading="lazy"`, размеры/aspect-ratio для ограничения layout shift |
| Map JS + library | Near Explore | Deferred island; не eager resource Hero |
| Map tiles | После запуска карты | Не prefetch с Hero |
| Current cached enrichment | Near gallery | Один aggregate backend cache read |
| Session/favourite IDs | Инициализация personal enhancement | Aggregate, дедупликация, без N+1 |
| Favourite mutation | User intent / возобновлённый pending intent | Authenticated, optimistic + rollback |
| iframe / video player | На главной никогда | Только detail page после user intent |

## 11. Accessibility и reduced motion

- Сохранить keyboard navigation, видимый focus, skip link к main и логичный DOM/tab order.
- Anchors — настоящие ссылки; переход и focus не должны оказываться под navigation deck.
- Textual list предоставляет эквивалентный путь к detail pages без взаимодействия с картой.
- Controls карты имеют доступные имена; карта не создаёт keyboard trap и не мешает нативному прокручиванию страницы.
- Изменения favourite/error объявлять через подходящий status/live region без массового озвучивания всего grid.
- После удаления focused card на account переводить focus на логичный соседний элемент или empty-state heading; rollback не должен терять доступ к восстановленной карточке.
- Изображения имеют смысловой alt или пустой alt, если декоративны; цвет не является единственным носителем live/stale/favourite состояния.
- При `prefers-reduced-motion: reduce` отключать необязательные анимации/параллакс, использовать мгновенные anchor transitions и ослаблять/отключать snap, если он создаёт принудительное движение.
- Zoom, крупный текст, узкий экран и длинные названия не обрезают контент. Min-size не превращается в ограничение максимальной высоты.

## 12. Failure / degradation и edge cases

| Сценарий | Обязательное поведение |
| --- | --- |
| JavaScript выключен/не загрузился | Hero, scroll, anchors, textual list, gallery и detail links работают |
| Нет cached enrichment | Stable карточки видны; unknown/no data, без provider fan-out |
| Cache stale | Last known values + stale/time indicator; не ложная свежесть |
| Aggregate cache request failed | Сохранить snapshot, не блокировать catalogue; допустим явный retry |
| Map library/hydration/tiles failed | Доступен textual fallback и gallery; ошибка не ломает страницу |
| Anonymous favourite | Account flow сохраняет returnTo с hash и pending context; возврат после login/register |
| Favourite mutation failed | Rollback сердца и account collection; доступное сообщение об ошибке |
| Session истекла | Согласовать auth state, не показывать неподтверждённый успех; сохранить контекст для входа |
| Длинная gallery | Секция растёт; snap/deck не делают строки недостижимыми |
| Deck сверху/снизу | Auto-строки shell, safe areas и anchor offsets активного scroll root согласованы |
| Прямой вход по `/#observatories` | Target существует сразу; lazy triggers работают без предварительного скролла от Hero |
| Wide list закрыт без JS | Его можно открыть нативно; ссылки остаются доступны |
| Нет public observatories/favorites | Семантический empty state; остальные секции/навигация не ломаются |
| Preview отсутствует/сломано | Стабильный placeholder, название и detail link сохраняются |
| Быстрые heart clicks/старые ответы | Нет инверсии результата и перезаписи нового состояния старым |
| Build cache snapshot недоступен | Допускается stable catalogue без enrichment; отсутствие cache не оправдывает provider calls |
| Stable build catalogue недоступен | Явная ошибка build или явно принятый проектом last-known dataset; не публиковать молча ложный пустой каталог |

## 13. Implementation invariants / acceptance checks

1. View-source содержит все три section IDs, весь public grid, textual list и обычные detail links до hydration.
2. При выключенном JS core catalogue и anchor navigation пригодны к использованию на narrow/wide layout.
3. Hero-only initial viewport не вызывает загрузку map library/tiles до near-Explore trigger.
4. Карта не запрашивает координаты повторно; карта и grid используют один embedded catalogue.
5. Near-gallery trigger вызывает один aggregate public cache read, независимо от числа карточек.
6. Backend trace подтверждает, что этот read не инициирует provider fan-out при fresh/stale/missing cache.
7. Favorites загружаются aggregate; Grid/Card не содержат fetch.
8. Cache refresh обновляет только изменённые enrichment values; focus, card identity и personal state сохраняются.
9. Unknown, offline, stale и missing различимы; timestamps не заменяются временем клиентского запроса.
10. Anonymous favourite проходит login И register, возвращает к исходному anchor и сохраняет intended action без повторного toggle.
11. Failed mutation откатывает homepage heart и account card removal; быстрые клики не создают гонки.
12. Long gallery, zoom, narrow screen и оба deck placement не скрывают контент/anchor targets.
13. Homepage не содержит iframe/video players и не загружает их ресурсы.
14. Reduced motion исключает необязательное движение; карта и favourites не являются условием доступа к detail pages.

## 14. Do not

- Не заменять semantic prerendered page клиентским app shell.
- Не создавать секции/основной catalogue лениво при скролле и не виртуализировать их так, чтобы исчезал initial semantic HTML.
- Не перехватывать wheel для полноэкранного переключения.
- Не фиксировать высоту секций и не обрезать длинную gallery.
- Не дублировать navigation deck и не хардкодить отступы под один placement.
- Не делать Hero foreground assets глобальными fixed overlays.
- Не добавлять per-card catalogue/cache/favourite fetch или provider calls при открытии главной.
- Не трактовать cache miss/error/unknown как offline и не маскировать stale как свежий ответ.
- Не встраивать session/favourite state в публичный build artifact.
- Не создавать отдельные HomeObservatoryGrid/FavoriteGrid или варианты Card с расходящейся логикой.
- Не терять returnTo/hash/pending context при login/register и не принимать произвольный внешний returnTo.
- Не скрывать единственную textual navigation за JavaScript-only control.
- Не добавлять homepage iframe/players, eager map resources или обязательный отдельный `/observatories` route.

### Card presentation update — 2026-11-25

Shared home/favorites cards show one aggregate broadcast badge over the preview, the existing favorite control, a local country flag before its name, concise source characteristics, and compact weather. A curated camera label takes precedence over characteristics inferred from source titles. Curated previews include visible attribution and a license link. Generic camera suffixes and explicitly comma-separated locations are moved out of the compact heading; the full original name remains on detail pages and in the link accessible name. Card metadata and source titles/providers/types arrive in the aggregate catalogue/favorites read; there are no per-card reads. Unsupported or missing status is unknown. Fresh live takes priority, then scheduled; offline requires all supported sources to be freshly confirmed offline. Stale live is not current live; detailed check timestamps remain in the badge tooltip.

Cloud bands: 0–20 clear sky; >20–40 mostly clear; >40–70 partly obscured; >70–100 overcast. Missing cloud cover is unknown. This is a cloud-cover classification, not a claim about overall observing quality. Weather freshness shows Updated N min ago / Updating weather… / Cached data · N min ago / Weather unavailable. Retrieval age and model time stay distinct. Native weather disclosure retains humidity, wind and labelled timestamps with Riga dates, including date boundaries.

### Map presentation update — 2026-11-25

Map controls use a left vertical zoom/world-view group and a right Unlock map / Lock map toggle with a scrolling explanation. Single markers have a 34px visual and clusters 42px, both inside 44px hit targets. Selected markers use an accent fill and ring, synchronized with the selector and panel. Markers have accessible names and open their location popup on activation. The side panel reuses card identity/flag formatting, with country, name, coordinates, detail link and picker, without weather duplication. In the wide layout, the panel matches the map height. The side panel and country index share the translucent background used on the observatory detail page. The country index uses native disclosure with counts.

Use integer raster zoom levels and a single bounded world without horizontal tile repetition. Match the map background to the filtered ocean; the local vector atlas is a fallback only until remote tiles arrive, not a second partially overlapping base map.

## Preview credit amendment (2026-11-30)

Curated preview JSON requires HTTPS image/source URLs and descriptive alt text. Author credit and license URL are optional; supplied values remain validated. Render a corner credit only when an author/credit is supplied, and render a license link only when supplied. No generic corner label is shown on missing/failed images. Explicit `fit: contain` preserves photographs whose source terms prohibit cropping. Source selection and provenance: [catalogue previews](CATALOGUE_PREVIEWS.md).
