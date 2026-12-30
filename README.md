# Горы: тема и лимиты для Claude Code

Над полем ввода Claude Code появляется полоса с панорамой Кавказских хребтов и чеченскими башнями вдали, а под ней лимиты 5h и 7d: сколько израсходовано и через сколько сброс. Ночью, при тёмной теме VS Code, панорама меняется на звёздное небо.

К моду прилагается тема для VS Code «Горы» с ночным вариантом «Горы · Ночь».

## Мод

В терминальной сессии Claude Code введи в поле ввода:

```
/plugin install gory --marketplace DerWaldgang/claude-mountains-token-limit-plugin
```

Нажми `y`, чтобы добавить маркетплейс, затем выбери, для кого ставить мод.

Из обычного терминала:

```
claude plugin install gory --marketplace DerWaldgang/claude-mountains-token-limit-plugin
```

Панорама рисуется в расширении VS Code, в терминале остаются только лимиты. Лимиты появляются после первого ответа Claude. Команда `/gory` прячет и возвращает картинку.

## Тема VS Code

Скачай `gory-theme.vsix` из [Releases](https://github.com/DerWaldgang/claude-mountains-token-limit-plugin/releases/latest) и поставь:

```
code --install-extension gory-theme.vsix
```

Затем нажми `Cmd+K`, `Cmd+T` и выбери «Горы» или «Горы · Ночь».

## Разработка

- `node art/generate.mjs day|night <файл.svg>` рисует панораму, `node art/generate.mjs ts hooks/panorama.ts` пересобирает обе строки для мода.
- `node theme/build.mjs theme/themes` собирает обе темы из палитр.
- `claude plugin validate .` и `claude plugin test .` проверяют мод.
