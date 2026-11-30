# Observatory Live — архитектура страницы отдельной обсерватории

Статус: архитектурный контракт для реализации в Codex.
Назначение файла в проекте: `docs/OBSERVATORY_DETAIL_ARCHITECTURE.md`.

Approved editorial amendment (2026-11-27, ADR-037): after successful core validation, resolve optional frontend JSON by the core slug. Editorial displayName/description override public name/metadata/About presentation; optional locationDetail and streamDescription populate the existing location and stream text. Database fields remain required core/fallback data. No editorial entry creates a route or changes 404/503 or visibility behaviour. See [editorial contract and workflow](EDITORIAL_CONTENT.md). This amendment takes precedence over the core-only metadata wording below.

Документ самодостаточен. Он фиксирует поведение шаблона, границы данных и требования к реализации. Точные размеры, брейкпоинты, названия внутренних API и мелкое разбиение компонентов выбираются при работе с проектом.

## 1. Маршрут и режим рендеринга

- Публичный маршрут: `/observatories/[slug]`.
- Файл Astro: `src/pages/observatories/[slug].astro`.
- Один шаблон обслуживает все обсерватории.
- Использовать runtime/on-demand rendering. Страницы обсерваторий не пререндерить и не перечислять через `getStaticPaths`.
- Явно указать `export const prerender = false` в маршруте. Подключить совместимый с окружением SSR adapter.
- Не переводить весь сайт на runtime исключительно ради этого маршрута: главная может оставаться статической.
- Наличие slug в актуальных core data должно позволять открыть страницу без пересборки сайта.

On-demand rendering не означает, что каждый внешний API необходимо опрашивать до отправки HTML. На критическом пути находятся только обязательные core data.

## 2. Обязательные core data

Источник истины — PostgreSQL через серверный Node backend/service layer. Браузер не обращается к PostgreSQL и не получает секреты подключения. При отдельном backend Astro использует его серверный API; при совместном runtime допустим вызов серверного сервисного слоя без лишнего HTTP-перехода.

Минимальный нормализованный контракт core data:

```ts
type ObservatoryCore = {
  id: string;
  slug: string;
  name: string;
  description: string;
  location: {
    country: string;
    region?: string;
    latitude: number;
    longitude: number;
    timeZone?: string;
  };
  visual?: { src: string; alt: string; width?: number; height?: number };
  officialUrl?: string;
  feeds: Array<{
    id: string;
    title: string;
    provider: string;
    type: 'video' | 'image' | 'external';
    sourceUrl: string;
    embedRef?: string;
  }>;
};
```

Это ориентир для границы данных, а не требование немедленно мигрировать схему БД. Согласовать типы с существующим проектом. Optional visual не делает отсутствие картинки ошибкой страницы. Пустой список feeds — допустимое состояние «Источники пока не добавлены».

Список известных feeds относится к core data; текущая доступность каждого feed — к enrichment. Core query не должна внутри себя ожидать провайдеров погоды или трансляций.

До начала отправки успешного ответа:

1. Проверить и нормализовать slug по правилам проекта.
2. Получить обязательные данные с ограниченным timeout.
3. Проверить контракт и определить HTTP-статус.
4. Сформировать HTML и metadata либо page-level error.

## 3. Page-level errors

| Ситуация | Ответ |
| --- | --- |
| Некорректный slug или подтвержденное отсутствие опубликованной записи | HTTP 404, страница «Обсерватория не найдена» |
| PostgreSQL/Node backend недоступен, timeout или обязательные данные нельзя надежно получить/валидировать | HTTP 503, страница временной недоступности |
| Core получены, но enrichment завершился ошибкой | HTTP 200, локальное состояние затронутого блока |

Не превращать сбой БД в 404: отсутствие записи и невозможность проверить ее существование — разные ситуации. Не выдавать error HTML с HTTP 200 и не перенаправлять на универсальный error URL вместо корректного статуса исходного запроса.

Error page использует общий layout и навигацию. Для 404 дать ссылку на каталог; для 503 — понятное объяснение, повторную загрузку и путь назад. `Retry-After` задавать только при обоснованном времени повторной попытки. Ошибки не кэшировать как успешные документы. Технические подробности, секреты и stack trace оставлять в серверных логах; пользователю при необходимости показывать безопасный идентификатор ошибки.

## 4. Enrichment и локальные состояния

Независимые дополнительные источники:

- conditions/weather;
- stream/provider status, отдельно для каждого feed;
- session и favourite state текущего пользователя.

Каждый блок имеет собственное состояние. Сбой одного блока не сбрасывает остальные и не заменяет страницу ошибкой.

| Состояние | Значение и отображение |
| --- | --- |
| `loading` | Идет запрос; компактный placeholder с зарезервированным местом |
| `success` | Получен валидный результат; показать данные и время наблюдения, если применимо |
| `stale` | Есть ранее полученные данные за пределами срока свежести; показать с явной отметкой времени и устаревания |
| `unavailable` | Получение данных сейчас невозможно и пригодного результата нет; локальное сообщение и повторная попытка |
| `unknown` | Значение еще не установлено либо источник не дает достоверного ответа; не подменять отрицательным результатом |

Состояние загрузки отделять от предметного значения:

```ts
type ResourceState<T> = {
  state: 'loading' | 'success' | 'stale' | 'unavailable' | 'unknown';
  data?: T;
  observedAt?: string;
  fetchedAt?: string;
};
type StreamStatus = 'online' | 'offline' | 'unknown';
```

`success` означает успешное получение ответа, а не обязательно online. `offline` допустим только при явном достоверном подтверждении с учетом свежести. Timeout, ошибка провайдера, отсутствие статуса и устаревший ответ не доказывают offline. Старый online также не показывать как подтвержденный текущий live.

Известные feeds остаются в HTML и доступны пользователю при `unknown`, `unavailable` и `stale`. Не фильтровать их по результатам status API. Сбой status API не запрещает явную попытку открыть player или официальный источник.

Для погоды показывать единицы, источник и время самого наблюдения, когда оно известно. Время получения ответа не выдавать за время измерения. Не заменять пропуски нулями.

Для session различать authenticated, anonymous и unknown. Ошибка проверки сессии не означает, что пользователь вышел. Для favourite различать true, false и unknown; неизвестное состояние не показывать как «не в избранном». При смене сессии удалять старое персональное состояние. Не сохранять устаревший favourite между пользователями. Ошибка мутации остается локальной; optimistic update, если используется, должен откатываться. Backend проверяет авторизацию и защиту мутаций независимо от UI.

## 5. Поток данных и быстрый HTML

```text
GET /observatories/[slug]
  → Astro: проверка slug
  → Node core service → PostgreSQL
      → not found → HTTP 404
      → core failure → HTTP 503
      → valid core → HTTP 200 + stable HTML + runtime metadata
                        ├─ название, описание, местоположение
                        ├─ основной visual / facade
                        ├─ известные feeds и ссылки
                        └─ локальные placeholders

После получения HTML, независимо друг от друга:
  conditions → first-party endpoint → weather provider/cache
  feed status → first-party endpoint → provider/cache
  session/favourite → authenticated first-party endpoint

Инициализация страницы (первый поддерживаемый feed) или выбор другого feed:
  → загрузка player SDK / iframe / media
  → локальный player success или локальная ошибка
```

Базовый путь реализации — быстрый Astro SSR core и небольшие клиентские контроллеры для enrichment через first-party endpoints. Не выполнять `await` внешних live API во frontmatter страницы или в обычных дочерних SSR-компонентах, если это задерживает core HTML. `Promise.allSettled` внутри того же критического SSR-пути само по себе проблему не решает.

Server islands (`server:defer`) допустимы как альтернативная граница отложенного enrichment, если совместимы с версией Astro и deployment. Не требуются по умолчанию; не дублировать один источник одновременно server island и клиентским fetch без причины. Streaming сам по себе не освобождает от ожиданий, внесенных до отдачи core.

Backend endpoints ограничивают timeout, валидируют ответы, защищают ключи провайдеров, используют разумные TTL и дедупликацию. Свежесть задается отдельно для каждого источника; polling включать только при реальной необходимости, с backoff и остановкой в неактивной вкладке. Не создавать бесконечный быстрый retry loop. Поздний ответ для предыдущего slug/feed/session не должен перезаписывать текущий UI.

Персональные ответы не попадaют в общий CDN/cache. Общий HTML не должен содержать чужое session/favourite state. Если добавляется кэш core, его политика и допустимая давность явно согласуются; не вводить неоговоренную подмену core failure устаревшей копией.

## 6. Media: открытие при заходе на страницу

В исходном HTML отображать легкий placeholder. После инициализации клиентского контроллера автоматически открыть первый поддерживаемый video feed: загрузить SDK и iframe, не ожидая status API. Если подходящего feed нет, оставить placeholder и ссылки на источники.

Автоматическое открытие не запускает воспроизведение: сохранять `autoplay=0` и стандартные controls YouTube. Не перемещать фокус при автоматическом открытии или его ошибке. Отдельных кнопок открытия/закрытия и сообщения о готовности нет. Другие источники доступны обычными ссылками. Даты погоды доступны через компактную всплывающую подсказку.

В каталоге и карточках SDK, iframe и media не загружать. Без JavaScript доступны обычные ссылки на источники.

Ошибка embed, запрет воспроизведения или ограничения провайдера остаются внутри media-блока. Предложить перезагрузку страницы и ссылку на официальный источник. При смене feed или уходе со страницы освободить предыдущий player. Валидировать разрешенные URL/провайдеры; не вставлять произвольный HTML из базы или API.

## 7. Responsive layout: один DOM

Страница использует общий site layout и общую навигацию. Общий контракт ADR-022: нативный scroll в main внутри Grid shell с auto-строкой deck; при недостаточной высоте — общий document-scroll fallback. Одновременно активен один scroll root. Здесь нет CSS Scroll Snap, включая унаследованные стили главной и вложенные snap-контейнеры.

Семантическая последовательность DOM:

1. Breadcrumbs и заголовок с краткой информацией и favourite control.
2. Media/main visual.
3. Conditions.
4. Известные feeds и их локальные статусы.
5. Дополнительное описание, сведения и ссылки.

### Vertical / portrait

Линейный поток сверху вниз. Блоки занимают доступную ширину, контент определяет высоту. Приоритет — чтение, просмотр основного visual и удобные действия.

### Landscape / wide

CSS Grid приблизительно `2fr / 1fr`: media/main visual слева, conditions/feeds справа. Выбирать wide layout по достаточному доступному пространству; одного landscape orientation недостаточно для маленького телефона.

Конкретные grid areas, высоты, gap, breakpoint и место второстепенного текста определить при реализации на реальном контенте по принципам простоты и оптимизации. Стартовый ориентир колонок — `minmax(0, 2fr) minmax(0, 1fr)`, а не обязательная финальная схема.

Основные блоки желательно видеть вместе на широком экране, но это не жесткое требование в один viewport. Не обрезать контент и не ограничивать высоту содержимого `100vh`: viewport-shell допускается только с прокручиваемым main и height fallback. Длинные названия, список feeds, увеличение шрифта и короткое окно допускают обычную прокрутку.

Не создавать отдельные mobile/desktop деревья DOM или два player. Не менять логический порядок чтения и фокуса ради визуальной перестановки. Не использовать JS viewport detection там, где достаточно CSS.

## 8. Границы компонентов

Предлагаемые границы, адаптируемые к существующей структуре проекта:

| Компонент / модуль | Ответственность |
| --- | --- |
| `[slug].astro` | Core orchestration, HTTP status, выбор success/error view, metadata |
| `SiteLayout.astro` | Общая навигация, document shell, skip link |
| `ObservatoryHeader.astro` | H1, местоположение, краткое описание |
| `ObservatoryMedia.astro` | Facade и минимальный контроллер активации player |
| `ConditionsPanel.astro` | Семантический контейнер и локальный enrichment controller |
| `FeedsList.astro` | SSR-список известных feeds, ссылки и места для статусов |
| `FavouriteControl` | Изолированные session/favourite состояния и действие |
| `ObservatoryError.astro` | Представление 404/503 в общем layout |
| Серверные services/endpoints | Доступ к core и независимым enrichment источникам |

Astro — базовый слой для HTML. Простая кнопка, fetch и обновление статуса могут работать через небольшой script; React не нужен автоматически. React island оправдан для существующего React-компонента проекта или интерактивного блока с достаточно сложным связанным состоянием. Не гидратировать всю страницу ради favourite или player. Если выбран React, его hydration не должна запускать third-party player до действия пользователя. Карта с главной не является обязательной частью detail page.

## 9. Accessibility и progressive enhancement

- Семантические `header`, `nav`, `main`, `section`, один H1 и последовательные заголовки; skip link к main.
- Настоящие `button` для действий и `a` для переходов, доступные имена, заметный focus и полноценная клавиатурная работа.
- Не кодировать status только цветом. Обозначать unknown и stale словами.
- Локальные async-изменения объявлять кратко через подходящий `role="status"` / `aria-live="polite"`; не озвучивать каждый polling tick. `aria-busy` ограничивать обновляемой областью.
- При замене facade сохранить предсказуемый фокус, задать iframe title. Для подтвержденного favourite использовать корректный `aria-pressed`; неизвестное значение не объявлять false.
- Для meaningful visual предоставить alt; для декоративного — пустой alt. Соблюдать контраст и `prefers-reduced-motion`.
- Проверить reflow и zoom: без горизонтальной прокрутки документа на узком экране, без перекрытия действий и текста.
- Без JavaScript доступны core, описание, известные feeds и обычные ссылки. Для live-блоков остается честное сообщение о недоступности обновления; facade не должен оставлять заведомо неработающую кнопку единственным способом перейти к источнику.

## 10. SEO и runtime metadata

Title, description, canonical и social metadata формируются на сервере из проверенных core data при запросе и находятся в начальном HTML. Не ожидать live API для metadata и не оставлять основное описание до hydration.

- Title: название обсерватории + Observatory Live.
- Canonical: доверенный настроенный origin и канонический slug; не произвольный request host.
- Description: понятное стабильное описание, без обещаний текущего online.
- Open Graph image: доступный стабильный visual, если он существует.
- Breadcrumbs согласованы с навигацией сайта.
- Структурированные данные добавлять только при подходящем типе и подтвержденных полях. Не объявлять LiveBroadcast по одному факту существования feed.
- 404/503 имеют соответствующий HTTP status и `noindex`; успешная detail page индексируема согласно политике проекта.

Runtime route может быть включен в sitemap из каталога опубликованных core records; sitemap не требует пререндеринга страниц.

## 11. Производительность и наблюдаемость

Резервировать размеры visual/player и достаточное место для локальных состояний, чтобы уменьшить скачки layout. Первый значимый visual загружать по его реальной видимости, остальные изображения — лениво. Не включать тяжелые пакеты player в стартовый bundle.

Отдельно измерять задержку core/TTFB, ошибки core и ошибки каждого enrichment источника. Отказ погоды должен быть виден в диагностике как отказ погоды, а не как недоступность всей страницы. Не логировать cookies, токены и персональные данные без необходимости.

## 12. Инварианты и приемка для Codex

1. Маршрут работает on demand, без prerender и списка `getStaticPaths`.
2. До определения core result не фиксируется успешный HTTP status.
3. Подтвержденное отсутствие записи дает 404; недоступность core дает 503.
4. Начальный успешный HTML содержит название, описание и известные feeds без клиентского fetch core.
5. Медленный или упавший weather/status/session API не задерживает core HTML и не меняет HTTP 200 на ошибку страницы.
6. Enrichment блоки обновляются независимо, с конечными timeout и локальными ошибками.
7. `unknown != offline`; старый status имеет явную отметку давности.
8. Known feeds не исчезают при отказе status provider; source link и явная попытка запуска доступны.
9. На detail первый поддерживаемый плеер открывается автоматически без autoplay и переноса фокуса; в каталоге запросов к player SDK, iframe и media нет.
10. Один DOM обслуживает portrait и wide layout; одновременно не создаются два player.
11. Wide layout ориентируется на 2fr/1fr; рост контента сохраняет обычную прокрутку. CSS Scroll Snap отсутствует, включая унаследованные site styles.
12. Неизвестные session/favourite не становятся anonymous/false по умолчанию; персональные данные не смешиваются между пользователями.
13. Ошибка player остается локальной и имеет fallback-ссылку.
14. Metadata и canonical доступны в серверном HTML; error responses не являются soft 404.
15. Клавиатура, screen-reader announcements, no-JS fallback, длинный контент и zoom остаются работоспособными.

Проверять отказоустойчивость через контролируемые ответы: core not found, core timeout, медленная погода, недоступный status provider, stale status, unknown session, ошибка favourite mutation и ошибка embed. В network trace проверить автоматическое открытие на detail и отсутствие player-запросов в каталоге. Для layout проверить узкий portrait, широкий landscape и короткое широкое окно с длинным списком feeds.

## 13. Технические ссылки

Проектные решения выше являются контрактом Observatory Live. Синтаксис Astro сверять с установленной версией и официальной документацией:

- [Astro: on-demand rendering](https://docs.astro.build/en/guides/on-demand-rendering/) — adapter и отключение prerender для маршрута.
- [Astro: server islands](https://docs.astro.build/en/guides/server-islands/) — необязательный механизм отложенного серверного enrichment.


## Recurring programme amendment (2026-11-29, ADR-038)

A validated YouTube `recurring:<slug>` feed identifies a stable physical programme. Initial SSR renders its programme, editorial content and channel-directory link without a session player. The existing streams enhancement may supply an optional verified `videoId` from StreamCache. Only fresh successful live/embeddable status creates a player; expiry, offline, scheduled, stale, unavailable or ambiguous resolution removes it. Current source links follow the verified video while fresh, then return to the directory. A recurring detail periodically rereads the backend cache; provider calls remain deduplicated and quota-bounded in the backend. The static catalogue never initializes a player.
