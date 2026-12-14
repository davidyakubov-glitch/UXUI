# StudySpace — Design-to-Code (этап 7)

Рабочее веб-приложение по макетам Figma «StudySpace — UI Kit & Design».
Стек: HTML + CSS + JavaScript без фреймворков и сборки. Это осознанный выбор: проект открывается по ссылке, его легко показать и проверить.

## Как запустить
Откройте `index.html` в браузере: сервер и сборка не нужны. При желании можно через локальный сервер:

```
python -m http.server 8000
```

Демо-вход: любой адрес `@university.kz` и пароль от 6 символов. Адрес `admin@university.kz` открывает панель администратора.

## Структура
| Файл | Что внутри |
|---|---|
| `css/tokens.css` | Дизайн-токены из Figma Variables: цвета (Light/Dark через `light-dark()`), отступы, радиусы, типографика, тени. Имена совпадают с WEB code syntax переменных: `color/bg/page` → `--color-bg-page` |
| `css/app.css` | Компоненты UI Kit: Button, Input, Dropdown, Checkbox, Toggle, Badge, Chip, Tab, Alert, Room Card, Time Slot, Modal, Top Bar, Tab Bar — и раскладки 12 экранов |
| `js/data.js` | Демо-данные: 10 помещений, иконки (тот же набор, что в Figma), правила из ТЗ |
| `js/app.js` | Роутинг по `#hash`, состояние и бизнес-логика |

## Соответствие Figma → код
| Figma | Код |
|---|---|
| Collection «Color», режимы Light / Dark | `light-dark()` в `tokens.css` + `data-theme` на `<html>` |
| Spacing & Radius | `--spacing-*`, `--radius-*` |
| Text styles (Display … Overline) | `--text-*` (shorthand `font`) |
| Effect styles | `--shadow-sm/md/lg`, `--focus-ring` |
| Переменная `isLoggedIn` | `S.user !== null`, защита страниц в `render()` |
| `activeBookings` + условие `< 2` | `activeCount()`, кнопка «Забронировать» показывает модалку или предупреждение о лимите |
| `selectedSlot`, `slotDuration` | `S.sel.a / S.sel.b`, итог «14:00 – 15:30 · 1,5 часа» |
| `showModal` | `confirmBooking()` / `closeModal()` |
| `tabActive / tabPast` | `S.tab` (Активные / Прошедшие / Отменённые) |
| `isDark` + Set variable mode | тумблер «Тёмная тема» в профиле |

## Реализованные правила ТЗ
- Слоты по 30 минут, 08:00–21:00, бронь до 3 часов подряд, на 7 дней вперёд
- Не больше 2 активных броней
- Check-in открывается за 10 минут до начала и длится 15 минут после
- Счётчик неявок, блокировка после 3
- Прошедшее время скрыто, занятые слоты недоступны
- Администратор закрывает помещение — оно сразу пропадает из свободных у студентов

## Адаптивность и доступность
- Desktop 1440 → планшет → телефон 375: на телефоне нижний таб-бар и закреплённая панель брони
- Фокус-кольцо из токена `Focus/Ring`, области нажатия от 44 px, `aria-pressed` / `aria-selected` / `role="dialog"`, закрытие модалки по Esc
- `prefers-reduced-motion` отключает анимации

Время берётся реальное. Вне часов работы (до 08:00 и после 20:30) показывается демо-время 10:40, чтобы статусы помещений были наглядны.
