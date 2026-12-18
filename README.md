# 小小西游

国风水墨卡牌放置游戏：76位护法、8人阵容、荡妖50关、试炼塔、周Boss、异步论道、共享大厅（无房间号，起昵称即入厅）。

## 技术
- 前端：`public/` 静态页（原生 JS，战斗飞扑特效）
- 后端：Cloudflare Pages Functions `functions/api/` + D1（players/battles/feedbacks）
- 仙玉纯游戏内产出，无充值、无收款码

## 部署
Cloudflare Pages 连接本仓库，构建输出目录 `public`，绑定 D1 数据库为 `DB`。
