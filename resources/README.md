# Tarkov.dev assets

These files are downloaded by `npm run assets:download`.

- `maps/regular.json`: regular-mode map data from the [Tarkov.dev JSON API](https://json.tarkov.dev/regular/maps).
- `maps/catalog.json` and `maps/svg/`: map catalog and SVG backgrounds from the [Tarkov.dev project](https://github.com/the-hideout/tarkov-dev) and its `assets.tarkov.dev` CDN.
- `icons/items.json`, `icons/items.ko.json`, `icons/items/`, and `images/items/`: item data, Korean-localized item names, icons, and base images from the Tarkov.dev JSON API and its asset links. The localized catalog is requested from the `_ko` endpoint and copied into the app catalog as `nameKo` alongside the original `name`.
- `hideout.json`: hideout stations, upgrade item costs, and module requirements from the [Tarkov.dev hideout API](https://json.tarkov.dev/regular/hideout).
- `crafts.json`: hideout craft recipes from the [Tarkov.dev crafts API](https://json.tarkov.dev/regular/crafts), used to label craftable ammunition.
- `quests/quest-required-items.json`: compact quest hand-in, find, and placement item requirements generated from the local PvE and PvP task snapshots.
- `quests/tarkovdev-localizations.json`: PvP and PvE task names and objectives in English and Korean from Tarkov.dev, used by the quest translation comparison panel.

The API is community maintained. See [Tarkov.dev API documentation](https://tarkov.dev/api) for data sources and credits. `npm run assets:download -- --pve` fetches PvE map and item data instead.
