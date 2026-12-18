const profile = {
  name: "刘铄懿 · Ex花期雨季",
  role: "游戏制作者",
  school: "浙江传媒学院",
  grade: "2026 级学生",
  major: "数字媒体技术（中芬合作）",
  email: "813171797@qq.com",
  bilibili: "https://space.bilibili.com/1298493701?spm_id_from=333.1007.0.0",
  resume: ""
}
// devPlatform 为开发平台，completed 为确认过的完成时间。留空时隐藏。
// 游戏发布页和下载页的地址集中在 links.js。
const games = [
  {
    started:"7 月", subtitle:"Island Holiday",
    title:"跳岛假日", type:"3D 平台跳跃", engine:"虚幻引擎 5.8.1", devPlatform:"Windows", completed:"2026 年 8 月中旬", status:"可游玩",
    intro:"我的第一款虚幻引擎游戏。椰树间的木桥、弹床和齿轮组成了一条海岛赛道。每次起跳前，既要看落点，也要看机关的节奏。",
    notes:[["操作","WASD 移动，空格跳跃。"],["挑战时长","简单模式约 10–20 分钟，困难模式约 30–40 分钟。"]],
    images:["assets/island/poster.png",...[1,2,3,4].map(n=>"assets/island/shot-"+n+".jpg")],
    captions:["跳岛假日 · 宣传图","木桥起跑","摆球之间","弹床起跳","独木桥挑战"],
    video:"assets/island/trailer.mp4?v=seabreeze", platform:releaseLinks.island.page,
    downloads:[
      {label:"标准版",url:releaseLinks.island.standard},
      {label:"简单版",url:releaseLinks.island.easy}
    ]
  },
  {
    started:"9 月末", subtitle:"Lion’s Awakening",
    title:"狮醒山门", type:"2D 横版动作", engine:"团结引擎 2022.3.62t16", devPlatform:"Windows", completed:"2026 年 10 月底", status:"可游玩",
    intro:"操控一只披着舞狮头的小骑士，穿过幽蓝的地下遗迹。遇到敌人时，可以迎面啃咬，也可以跃到它头顶，向下咬住再借力弹起，越过下一排尖刺。",
    notes:[["探索","沿途收集冲刺、下蹲和下咬能力，寻找通过吊桥、重门与灼热地面的办法。"],["操作","A、D 移动，空格跳跃，J 或鼠标左键啃咬。获得下咬能力后，在空中按住 S 再攻击。"]],
    images:["assets/lion/poster.png",...[1,2,3,4,5,6].map(n=>'assets/lion/shot-'+n+'.jpg')],
    captions:["狮醒山门 · 月下守护者","遗迹初遇","空中冲刺","穿越尖刺阵","灼热平台","避开狮魂的火焰","狮魂现身"],
    video:"assets/lion/trailer.mp4", platform:releaseLinks.lion.page,
    downloads:[{label:"Windows 版",url:releaseLinks.lion.windows}]
  },
  {
    started:"12 月初", subtitle:"The Journey",
    title:"征途", type:"第一人称叙事", engine:"虚幻引擎 5.8.1", devPlatform:"Windows", completed:"", status:"开发中",
    intro:"父亲给他取名“瀚文”，盼他做个读书人。十二岁的唐瀚文却最怕坐下来写字。大火烧毁村庄的那天，一名路过的红军战士递给他一份干粮。瀚文从家门口站起来，跟上了队伍。",
    notes:[["故事视角","你将透过瀚文的双眼，走上长征路。他一心想上前线，领到的第一份差事却是做宣传。那个曾经最怕写字的孩子，渐渐想把一路遇见的人都记下来。可每次写到家乡，他的笔就停住了。"],["开发进度","第一人称原型正在搭建中，人物故事和关卡仍在设计。"]],
    images:[], video:"", platform:releaseLinks.march.page
  },
  {
    started:"12 月初",
    title:"尼尔：残响回廊", subtitle:"NieR:Re[frain]", type:"俯视角弹幕 Roguelike", engine:"Unity 6 (6000.6.12f1)", devPlatform:"Windows", completed:"", status:"开发中", team:"两人合作开发",
    intro:"我和一位伙伴共同开发的《尼尔：机械纪元》非官方同人作品。每局生成一张由九个房间组成的地图。清空一个房间后，从三项强化中挑选一项，再决定下一扇门通往哪里。",
    notes:[["战斗","从 2B、9S 和 A2 中选择角色，在远程攻击与近身连击之间切换。近战也能击碎弹幕，为自己打开一条路。"],["开发进度","角色选择、随机房间、战斗和强化已经可以连续体验。场景仍处于白盒阶段，画面为开发中原型。"]],
    images:["assets/refrain/preview_combat.jpg","assets/refrain/selection.png","assets/refrain/preview_gameplay.jpg","assets/refrain/preview_upgrade.jpg"],
    captions:["A2 · 战斗原型","角色选择","9S · 战斗原型","清房后的三选一强化"],
    video:"", platform:releaseLinks.refrain.page
  }
]
